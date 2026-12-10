"""Case and Evidence report endpoints."""

from datetime import datetime
from json import loads
from pathlib import Path
from typing import cast

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, UploadFile

from app.dependencies import CurrentUser, get_current_user
from app.schemas.items import ItemCreate, ItemKind, ItemResponse
from app.schemas.items import ItemStatus
from app.schemas.public import PublicCampusStats, PublicItemSummary
from app.services.repository import repository
from app.services.storage import ImageValidationError, private_storage
from app.agents.orchestrator import orchestrator

router = APIRouter(tags=["items"])


@router.get("/public/items", response_model=list[PublicItemSummary])
def list_public_items() -> list[PublicItemSummary]:
    """List active public item summaries without descriptions or private clues."""
    items = sorted(repository.all_items(), key=lambda item: item.created_at, reverse=True)
    return [
        PublicItemSummary(
            id=item.id,
            kind=item.kind,
            case_number=item.case_number,
            title=item.title,
            category=item.category,
            zone_id=item.zone_id,
            status=item.status,
            created_at=item.created_at,
            held_at_desk=item.held_at_desk,
        )
        for item in items
        if item.status not in {ItemStatus.CLOSED, ItemStatus.RETURNED}
    ][:100]


@router.get("/public/stats", response_model=PublicCampusStats)
def public_campus_stats() -> PublicCampusStats:
    """Return campus aggregates only; never expose member or claim records."""
    items = repository.all_items()
    active_items = [
        item
        for item in items
        if item.status not in {ItemStatus.CLOSED, ItemStatus.RETURNED}
    ]
    active_leads = sum(
        lead.status.value not in {"dismissed", "rejected"}
        for lead in orchestrator.store.all_leads()
    )
    return PublicCampusStats(
        total_cases=sum(item.kind == ItemKind.CASE for item in active_items),
        total_evidence=sum(item.kind == ItemKind.EVIDENCE for item in active_items),
        cases_closed=sum(
            item.kind == ItemKind.CASE
            and item.status in {ItemStatus.CLOSED, ItemStatus.RETURNED}
            for item in items
        ),
        active_leads=active_leads,
        avg_hours_to_return=0,
    )


async def _create_report(
    background_tasks: BackgroundTasks,
    kind: ItemKind,
    user: CurrentUser,
    title: str,
    user_description: str,
    category: str,
    zone_id: str,
    location_note: str | None,
    private_details: str | None,
    held_at_desk: bool,
    lost_from: datetime | None,
    lost_to: datetime | None,
    found_at: datetime | None,
    photos: list[UploadFile],
) -> ItemResponse:
    """Validate photo uploads and save the safe item projection."""
    item_input = ItemCreate(
        kind=kind,
        title=title,
        user_description=user_description,
        category=category,
        zone_id=zone_id,
        location_note=location_note,
        private_details=private_details,
        held_at_desk=held_at_desk,
        lost_from=lost_from,
        lost_to=lost_to,
        found_at=found_at,
    )
    if len(photos) > 3:
        raise HTTPException(status_code=422, detail="Upload at most 3 photos")
    normalized_photos: list[bytes] = []
    for photo in photos:
        data = await photo.read(private_storage.max_bytes + 1)
        try:
            normalized_photos.append(
                private_storage.normalize(photo.content_type or "", data)
            )
        except ImageValidationError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
    item = repository.create(item_input, user.uid)
    for image_data in normalized_photos:
        private_storage.add(item.id, image_data)
    orchestrator.schedule(background_tasks, item, item_input, user.uid, normalized_photos)
    return item


@router.post("/cases", response_model=ItemResponse, status_code=201)
async def create_case(
    background_tasks: BackgroundTasks,
    title: str = Form(...),
    user_description: str = Form(...),
    category: str = Form(...),
    zone_id: str = Form(...),
    location_note: str | None = Form(default=None),
    private_details: str | None = Form(default=None),
    lost_from: datetime | None = Form(default=None),
    lost_to: datetime | None = Form(default=None),
    photo: list[UploadFile] | None = File(default=None),
    user: CurrentUser = Depends(get_current_user),
) -> ItemResponse:
    """Create a lost-item Case for the authenticated member."""
    return await _create_report(
        background_tasks, ItemKind.CASE, user, title, user_description, category, zone_id,
        location_note, private_details, False, lost_from, lost_to, None, photo or [],
    )


@router.post("/evidence", response_model=ItemResponse, status_code=201)
async def create_evidence(
    background_tasks: BackgroundTasks,
    title: str = Form(...),
    user_description: str = Form(...),
    category: str = Form(...),
    zone_id: str = Form(...),
    location_note: str | None = Form(default=None),
    private_details: str | None = Form(default=None),
    held_at_desk: bool = Form(default=False),
    found_at: datetime | None = Form(default=None),
    photo: UploadFile = File(...),
    user: CurrentUser = Depends(get_current_user),
) -> ItemResponse:
    """Create a found-item Evidence report with at least one photograph."""
    return await _create_report(
        background_tasks, ItemKind.EVIDENCE, user, title, user_description, category, zone_id,
        location_note, private_details, held_at_desk, None, None, found_at, [photo],
    )


@router.get("/me/items", response_model=list[ItemResponse])
def list_my_items(user: CurrentUser = Depends(get_current_user)) -> list[ItemResponse]:
    """List the current reporter's items."""
    return repository.list_for_reporter(user.uid)


@router.get("/items/{item_id}", response_model=ItemResponse)
def get_item(
    item_id: str,
    user: CurrentUser = Depends(get_current_user),
) -> ItemResponse:
    """Read a safe item representation without private verification detail."""
    del user
    item = repository.get(item_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Item not found")
    return item


@router.get("/zones")
def get_zones() -> list[dict[str, object]]:
    """Return the configured campus location zones."""
    zone_file = Path(__file__).resolve().parents[3] / "config" / "campus_zones.json"
    data = loads(zone_file.read_text(encoding="utf-8"))
    return cast(list[dict[str, object]], data)
