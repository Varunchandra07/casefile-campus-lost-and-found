"""FastAPI application factory and health route."""

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.events import router as events_router
from app.api.assistant import router as assistant_router
from app.api.admin import router as admin_router
from app.api.claims import router as claims_router
from app.api.handovers import router as handovers_router
from app.api.items import router as items_router
from app.api.leads import router as leads_router
from app.api.notifications import router as notifications_router
from app.config import get_settings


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
    application.include_router(items_router, prefix="/api/v1")
    application.include_router(events_router, prefix="/api/v1")
    application.include_router(assistant_router, prefix="/api/v1")
    application.include_router(leads_router, prefix="/api/v1")
    application.include_router(claims_router, prefix="/api/v1")
    application.include_router(handovers_router, prefix="/api/v1")
    application.include_router(admin_router, prefix="/api/v1")
    application.include_router(notifications_router, prefix="/api/v1")

    @application.exception_handler(HTTPException)
    async def http_error_handler(
        request: Request, error: HTTPException
    ) -> JSONResponse:
        """Return API errors in a consistent, client-safe envelope."""
        del request
        detail = error.detail
        message = detail if isinstance(detail, str) else "The request could not be completed."
        return JSONResponse(
            status_code=error.status_code,
            content={"error": {"code": "request_error", "message": message}},
        )

    @application.exception_handler(RequestValidationError)
    async def validation_error_handler(
        request: Request, error: RequestValidationError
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

    @application.get("/health", tags=["health"])
    @application.get("/api/v1/health", tags=["health"])
    async def health() -> dict[str, str]:
        """Report API process health without external service dependencies."""
        return {"status": "ok", "service": "casefile-api"}

    return application


app = create_app()
