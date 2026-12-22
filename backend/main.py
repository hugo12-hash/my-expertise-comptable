"""
MY Expertise Comptable — API backend (FastAPI).

Assemble les routes des modules et sert le frontend React compilé.
"""
from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

import auth
from routes import electrip, email, points, releves, tva

app = FastAPI(title="MY Expertise Comptable API")

for module in (auth, releves, electrip, points, email, tva):
    app.include_router(module.router)


@app.get("/api/health")
async def health():
    return {"status": "ok"}


# En production, le Dockerfile copie le build React dans ./static.
_static_dir = Path(__file__).parent / "static"
if _static_dir.exists():
    app.mount("/", StaticFiles(directory=_static_dir, html=True), name="static")
