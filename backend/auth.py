"""Authentification par mot de passe unique (variable APP_PASSWORD)."""
import hashlib
import hmac
import os

from fastapi import APIRouter, Form, Header, HTTPException

router = APIRouter()

_AUTH_SALT = "my-expertise-comptable-2026"


def _get_password() -> str:
    return os.environ.get("APP_PASSWORD", "")


def _compute_token(password: str) -> str:
    return hashlib.sha256((password + _AUTH_SALT).encode("utf-8")).hexdigest()[:32]


def _identiques(a: str, b: str) -> bool:
    # En octets : compare_digest refuse les chaînes accentuées.
    return hmac.compare_digest(a.encode("utf-8"), b.encode("utf-8"))


def verify_auth(x_auth_token: str = Header(default="")) -> None:
    """
    Vérifie le jeton envoyé par le frontend dans l'en-tête X-Auth-Token.
    Si aucun mot de passe n'est configuré (dev local), l'accès est ouvert.
    """
    expected = _get_password()
    if expected and not _identiques(x_auth_token, _compute_token(expected)):
        raise HTTPException(status_code=401, detail="Non autorisé")


@router.post("/api/login")
async def login(password: str = Form(...)):
    """Vérifie le mot de passe et renvoie le jeton à garder côté client."""
    expected = _get_password()
    if not expected:
        return {"ok": True, "token": "", "auth_required": False}
    if _identiques(password, expected):
        return {"ok": True, "token": _compute_token(expected), "auth_required": True}
    raise HTTPException(status_code=401, detail="Mot de passe incorrect")


@router.get("/api/auth-status")
async def auth_status():
    """Indique au frontend si un mot de passe est requis."""
    return {"auth_required": bool(_get_password())}
