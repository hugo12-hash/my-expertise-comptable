"""Routes du module Relevés bancaires."""
import os

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import StreamingResponse

from auth import verify_auth
from modules.excel_generator import generate_excel
from modules.pdf_extractor import extract_solde_info, extract_transactions, verifier_solde

router = APIRouter(dependencies=[Depends(verify_auth)])


def _get_gemini_key(user_key: str = "") -> str:
    """
    Renvoie la clé Gemini à utiliser :
    - priorité à la clé saisie par l'utilisateur dans l'écran,
    - sinon la clé fixe configurée en secret du Space (GEMINI_API_KEY).
    """
    if user_key and user_key.strip():
        return user_key.strip()
    return os.environ.get("GEMINI_API_KEY", "")


@router.post("/api/releves/extract")
async def releves_extract(
    file: UploadFile = File(...),
    force_ai: bool = Form(False),
    force_image: bool = Form(False),
    gemini_key: str = Form(""),
):
    """
    Reçoit un PDF de relevé bancaire, extrait les transactions,
    renvoie la liste + métadonnées + vérification du solde (JSON) pour l'aperçu.

    Options :
    - force_ai : forcer l'extraction par IA Gemini
    - force_image : forcer le passage par image (OCR, ou IA sur image si combiné)
    - gemini_key : clé Gemini saisie par l'utilisateur (sinon secret du Space)
    """
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Le fichier doit être un PDF.")

    pdf_bytes = await file.read()
    api_key = _get_gemini_key(gemini_key)

    # Si l'utilisateur force l'IA mais qu'aucune clé n'est disponible
    if force_ai and not api_key:
        raise HTTPException(
            status_code=400,
            detail="Aucune clé Gemini disponible. Saisissez une clé ou configurez le secret GEMINI_API_KEY.",
        )

    try:
        transactions, metadata = extract_transactions(
            pdf_bytes,
            gemini_api_key=api_key or None,
            force_ai=force_ai,
            force_image=force_image,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur d'extraction : {e}") from e

    # Extraction des soldes du relevé + vérification
    solde_info = {}
    verification = {}
    try:
        solde_info = extract_solde_info(pdf_bytes)
        if solde_info:
            verification = verifier_solde(transactions, solde_info)
    except Exception:
        # La vérification de solde est un bonus : si elle échoue, on n'interrompt pas
        pass

    total_debit = sum(t.get("debit") or 0 for t in transactions)
    total_credit = sum(t.get("credit") or 0 for t in transactions)

    return {
        "transactions": transactions,
        "metadata": metadata,
        "totaux": {
            "debit": round(total_debit, 2),
            "credit": round(total_credit, 2),
            "nb": len(transactions),
        },
        "solde_info": solde_info,
        "verification": verification,
    }


@router.post("/api/releves/excel")
async def releves_excel(
    file: UploadFile = File(...),
    compte_banque: str = Form("51200000"),
    compte_contrepartie: str = Form("47100000"),
    force_ai: bool = Form(False),
    force_image: bool = Form(False),
    gemini_key: str = Form(""),
):
    """
    Reçoit un PDF, extrait (avec les mêmes options que /extract),
    génère l'Excel comptable et le renvoie en téléchargement.
    """
    pdf_bytes = await file.read()
    api_key = _get_gemini_key(gemini_key)

    if force_ai and not api_key:
        raise HTTPException(
            status_code=400,
            detail="Aucune clé Gemini disponible. Saisissez une clé ou configurez le secret GEMINI_API_KEY.",
        )

    try:
        transactions, _ = extract_transactions(
            pdf_bytes,
            gemini_api_key=api_key or None,
            force_ai=force_ai,
            force_image=force_image,
        )
        excel_io = generate_excel(transactions, compte_banque, compte_contrepartie)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur de génération : {e}") from e

    filename = "ecritures_banque.xlsx"
    return StreamingResponse(
        excel_io,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )
