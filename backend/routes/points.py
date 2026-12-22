"""Routes du module Points en suspens."""
import io

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import StreamingResponse

from auth import verify_auth
from modules import points_suspens
from modules.export_acd import lire_csv

router = APIRouter(dependencies=[Depends(verify_auth)])


@router.post("/api/points/parse")
async def points_parse(
    file: UploadFile = File(...),
):
    """
    Reçoit l'export CSV du logiciel comptable, filtre les écritures non lettrées,
    et renvoie les lignes (avec section + compte) + métadonnées pour l'affichage.
    """
    if not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Le fichier doit être un CSV.")

    csv_bytes = await file.read()
    try:
        df = lire_csv(csv_bytes)
        data = points_suspens.construire_donnees(df)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur de lecture du CSV : {e}") from e

    return data


@router.post("/api/points/generer")
async def points_generer(
    payload: dict,
):
    """
    Reçoit les lignes sélectionnées + d'éventuelles demandes libres,
    et renvoie le texte des points en suspens à copier-coller.

    payload attendu :
    {
        "lignes": [ {...}, {...} ],          # lignes sélectionnées (objets complets)
        "demandes_libres": ["...", "..."]    # optionnel
    }
    """
    lignes = payload.get("lignes", [])
    demandes = payload.get("demandes_libres", [])
    inclure_libelle = bool(payload.get("inclure_libelle", False))
    longueur_libelle = int(payload.get("longueur_libelle", 25) or 25)
    if not lignes and not demandes:
        raise HTTPException(
            status_code=400,
            detail="Aucune ligne sélectionnée et aucune demande libre.",
        )

    try:
        resultat = points_suspens.generer_resultat(
            lignes, demandes,
            inclure_libelle=inclure_libelle,
            longueur_libelle=longueur_libelle,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur de génération : {e}") from e

    # resultat = {"texte": ..., "html": ..., "structure": {...}}
    return resultat


@router.post("/api/points/checklist")
async def points_checklist(
    payload: dict,
):
    """
    Génère une checklist HTML autonome (à joindre au mail client) à partir des
    lignes sélectionnées + demandes libres. Renvoie le fichier en téléchargement.

    payload = {
        "lignes": [...], "demandes_libres": [...],
        "inclure_libelle": bool, "longueur_libelle": int,
        "client": "Nom du dossier", "cabinet_email": "compta@cabinet.fr"
    }
    """
    lignes = payload.get("lignes", [])
    demandes = payload.get("demandes_libres", [])
    inclure_libelle = bool(payload.get("inclure_libelle", False))
    longueur_libelle = int(payload.get("longueur_libelle", 25) or 25)
    client = str(payload.get("client", "") or "")
    cabinet_email = str(payload.get("cabinet_email", "") or "")

    if not lignes and not demandes:
        raise HTTPException(
            status_code=400,
            detail="Aucune ligne sélectionnée et aucune demande libre.",
        )

    try:
        structure = points_suspens.construire_structure(
            lignes, demandes,
            inclure_libelle=inclure_libelle,
            longueur_libelle=longueur_libelle,
        )
        html = points_suspens.generer_checklist(
            structure, client=client, cabinet_email=cabinet_email,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur de génération : {e}") from e

    return StreamingResponse(
        io.BytesIO(html.encode("utf-8")),
        media_type="text/html",
        headers={"Content-Disposition": "attachment; filename=points_en_suspens.html"},
    )
