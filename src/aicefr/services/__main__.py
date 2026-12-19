"""Start the configured service in the shared container image."""

import os

import uvicorn


def main() -> None:
    service = os.environ.get("AICEFR_SERVICE")
    if service not in {"core", "web", "speech"}:
        raise SystemExit("Set AICEFR_SERVICE to core, web, or speech")
    uvicorn.run(
        f"aicefr.services.{service}.app:create_app",
        factory=True,
        host=os.environ.get("AICEFR_BIND_HOST", "127.0.0.1"),
        port=8000,
        proxy_headers=True,
        timeout_graceful_shutdown=5,
    )


if __name__ == "__main__":
    main()
