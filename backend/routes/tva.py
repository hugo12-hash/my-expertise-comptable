"""Routes du module TVA clients."""
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile

from auth import verify_auth
from modules import tva_clients
from modules.export_acd import lire_csv

router = APIRouter(dependencies=[Depends(verify_auth)])


@router.post("/api/tva/parse")
async def tva_parse(
    file: UploadFile = File(...),
    date_arrete: str = Form(""),
):
    """
    Reçoit l'export du grand livre et renvoie les dus clients ventilés par taux
    de TVA à la date d'arrêté (AAAA-MM-JJ ; par défaut la dernière fin de mois).
    """
    if not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Le fichier doit être un CSV.")

    csv_bytes = await file.read()
    try:
        df = lire_csv(csv_bytes)
        return tva_clients.construire_dus(df, date_arrete or None)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur de lecture du CSV : {e}") from e
