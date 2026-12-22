"""
MY Expertise Comptable — API backend (FastAPI).

Assemble les routes des modules et sert le frontend React compilé.
"""
from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException

import auth
from routes import electrip, email, points, releves, tva

app = FastAPI(title="MY Expertise Comptable API")

for module in (auth, releves, electrip, points, email, tva):
    app.include_router(module.router)


@app.get("/api/health")
async def health():
    return {"status": "ok"}


class Frontend(StaticFiles):
    """Sert le build React ; une adresse d'écran (/tva...) renvoie index.html."""

    async def get_response(self, path, scope):
        try:
            return await super().get_response(path, scope)
        except HTTPException as e:
            if e.status_code == 404 and not path.startswith("api") and "." not in path:
                return await super().get_response("index.html", scope)
            raise


# En production, le Dockerfile copie le build React dans ./static.
_static_dir = Path(__file__).parent / "static"
if _static_dir.exists():
    app.mount("/", Frontend(directory=_static_dir, html=True), name="static")
