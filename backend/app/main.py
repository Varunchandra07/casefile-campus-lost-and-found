"""FastAPI application factory and health route."""

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from typing import cast

from app.api.admin import router as admin_router
from app.api.assistant import router as assistant_router
from app.api.claims import router as claims_router
from app.api.events import router as events_router
from app.api.handovers import router as handovers_router
from app.api.items import router as items_router
from app.api.leads import router as leads_router
from app.api.notifications import router as notifications_router
from app.config import get_settings


async def http_error_handler(request: Request, error: Exception) -> JSONResponse:
    """Return API errors in a consistent, client-safe envelope."""
    del request
    http_error = cast(HTTPException, error)
    detail = http_error.detail
    message = detail if isinstance(detail, str) else "The request could not be completed."
    return JSONResponse(
        status_code=http_error.status_code,
        content={"error": {"code": "request_error", "message": message}},
    )


async def validation_error_handler(
    request: Request, error: Exception
) -> JSONResponse:
    """Hide request internals while making validation failures clear."""
    del request, error
    return JSONResponse(
        status_code=422,
        content={
            "error": {
                "code": "validation_error",
                "message": "Check the report fields and uploaded photos.",
            }
        },
    )


async def health() -> dict[str, str]:
    """Report API process health without external service dependencies."""
    return {"status": "ok", "service": "casefile-api"}


def create_app() -> FastAPI:
    """Create the CaseFile API with environment-driven configuration."""
    settings = get_settings()
    application = FastAPI(title="CaseFile API", version="0.1.0")
    application.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.frontend_origin],
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )
    application.add_exception_handler(HTTPException, http_error_handler)
    application.add_exception_handler(RequestValidationError, validation_error_handler)
    for router in (
        items_router,
        events_router,
        assistant_router,
        leads_router,
        claims_router,
        handovers_router,
        admin_router,
        notifications_router,
    ):
        application.include_router(router, prefix="/api/v1")
    application.add_api_route("/health", health, tags=["health"])
    application.add_api_route("/api/v1/health", health, tags=["health"])
    return application


app = create_app()
