"""Firestore vector persistence and nearest-neighbour query adapter."""

from typing import cast

from app.services.intelligence_store import AnalyzedItem


class FirestoreVectorIndex:
    """Persist safe report vectors and query the closest fifty candidates."""

    def __init__(self, project_id: str = "") -> None:
        self.project_id = project_id or None
        self._client: object | None = None

    def _client_instance(self) -> object:
        """Initialize Firestore lazily so mock mode does not need credentials."""
        if self._client is None:
            from google.cloud import firestore

            self._client = firestore.Client(project=self.project_id)
        return self._client

    def upsert(self, analyzed: AnalyzedItem) -> None:
        """Save vector search fields without private verification data or photos."""
        from google.cloud.firestore_v1.vector import Vector

        item = analyzed.work_item
        client = self._client_instance()
        collection = getattr(client, "collection")
        collection("items").document(item.item_id).set(
            {
                "id": item.item_id,
                "case_number": item.case_number,
                "reporter_uid": item.reporter_uid,
                "kind": item.kind,
                "category": item.category,
                "status": "open",
                "title": item.title,
                "public_description": analyzed.intake.public_description,
                "attributes": analyzed.intake.attributes.model_dump(mode="json"),
                "zone_id": item.zone_id,
                "zone_point": item.zone_point,
                "lost_from": item.lost_from,
                "lost_to": item.lost_to,
                "found_at": item.found_at,
                "created_at": item.created_at,
                "embedding": Vector(analyzed.embedding),
            },
            merge=True,
        )

    def nearest_item_ids(self, embedding: list[float], limit: int = 50) -> set[str]:
        """Return item ids ordered by Firestore COSINE vector distance."""
        from google.cloud.firestore_v1.base_vector_query import DistanceMeasure
        from google.cloud.firestore_v1.vector import Vector

        client = self._client_instance()
        collection = getattr(client, "collection")
        query = collection("items").find_nearest(
            vector_field="embedding",
            query_vector=Vector(embedding),
            limit=limit,
            distance_measure=DistanceMeasure.COSINE,
        )
        return {
            str(document.id)
            for document in cast(list[object], query.get())
            if getattr(document, "id", None)
        }
