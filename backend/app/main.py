import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.api.deps import settings_provider
from app.api.v1.health import router as health_router
from app.api.v1.router import api_router
from app.core.config import Settings, get_settings
from app.core.logging import configure_logging
from app.services.audit import AuditUnavailable

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings = get_settings()
    configure_logging(settings)
    logger.info("Starting %s in %s mode", settings.app_name, settings.app_env)
    yield
    logger.info("Stopping %s", settings.app_name)


def create_app(settings: Settings | None = None) -> FastAPI:
    resolved_settings = settings or get_settings()

    app = FastAPI(
        title=f"{resolved_settings.app_name} API",
        version="0.1.0",
        description="Manage encrypted, versioned secrets and their audit records.",
        lifespan=lifespan,
    )

    @app.exception_handler(AuditUnavailable)
    async def audit_error(request: Request, exc: AuditUnavailable):
        return JSONResponse(status_code=503, content={"detail": "Audit service unavailable"})

    @app.exception_handler(RequestValidationError)
    async def validation_error(request: Request, exc: RequestValidationError):
        # FastAPI's default response includes rejected input, including credentials.
        errors = [{"loc": e["loc"], "type": e["type"], "msg": e["msg"]} for e in exc.errors()]
        return JSONResponse(status_code=422, content={"detail": errors})

    @app.middleware("http")
    async def check_origin(request: Request, call_next):
        origin = request.headers.get("origin")
        if (
            request.method not in {"GET", "HEAD", "OPTIONS"}
            and origin
            and origin != resolved_settings.frontend_url.rstrip("/")
        ):
            return JSONResponse(status_code=403, content={"detail": "Origin not allowed"})
        return await call_next(request)

    from slowapi.errors import RateLimitExceeded
    from slowapi.middleware import SlowAPIMiddleware

    from app.security.limiter import limiter

    app.state.limiter = limiter
    app.add_middleware(SlowAPIMiddleware)

    @app.exception_handler(RateLimitExceeded)
    async def rate_limit_handler(request, exc):
        from fastapi.responses import JSONResponse

        return JSONResponse(status_code=429, content={"detail": "Rate limit exceeded"})

    # Security Middlewares
    from fastapi.middleware.cors import CORSMiddleware

    from app.security.middleware import SecurityHeadersMiddleware

    app.add_middleware(SecurityHeadersMiddleware)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=[resolved_settings.frontend_url],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(health_router, include_in_schema=False)
    app.include_router(api_router, prefix=resolved_settings.api_v1_prefix)
    app.dependency_overrides[settings_provider] = lambda: resolved_settings
    return app


app = create_app()
