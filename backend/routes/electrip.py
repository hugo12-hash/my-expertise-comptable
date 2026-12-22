"""Routes du module Banque Electrip."""
import io

import pandas as pd
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import StreamingResponse

from auth import verify_auth
from modules import electrip_processor

router = APIRouter(dependencies=[Depends(verify_auth)])


@router.post("/api/electrip/parse")
async def electrip_parse(
    file: UploadFile = File(...),
):
    """
    Reçoit un CSV Banque Electrip, le retraite (colonnes, date JJMMAAAA, Lib),
    et renvoie toutes les lignes en JSON pour l'affichage et la sélection.
    """
    if not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Le fichier doit être un CSV.")

    csv_bytes = await file.read()
    try:
        df_source = electrip_processor.lire_csv(csv_bytes)
        manquantes = [
            c for c in electrip_processor.COLONNES_REQUISES
            if c not in df_source.columns
        ]
        if manquantes:
            raise HTTPException(
                status_code=400,
                detail=f"Colonnes manquantes dans le CSV : {', '.join(manquantes)}.",
            )
        df = electrip_processor.construire_dataframe(df_source)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur de lecture du CSV : {e}") from e

    # Construire la liste des lignes pour le frontend.
    # On expose un index, la date (JJMMAAAA), une date ISO (pour le filtre),
    # le libellé, le montant (chaîne source) et le montant numérique.
    lignes = []
    for idx, row in df.iterrows():
        dt = row["_dt"]
        lignes.append({
            "index": int(idx),
            "date": row["valeur_date"],           # JJMMAAAA
            "date_iso": dt.strftime("%Y-%m-%d") if pd.notna(dt) else None,
            "lib": row["Lib"],
            "montant": row["montant_transaction"],  # chaîne source
            "montant_num": float(row["_montant_num"]),
        })

    # Bornes de dates pour initialiser le filtre côté frontend
    dates_iso = [l["date_iso"] for l in lignes if l["date_iso"]]
    date_min = min(dates_iso) if dates_iso else None
    date_max = max(dates_iso) if dates_iso else None

    return {
        "lignes": lignes,
        "nb_total": len(lignes),
        "date_min": date_min,
        "date_max": date_max,
    }


@router.post("/api/electrip/csv")
async def electrip_csv(
    file: UploadFile = File(...),
    indices: str = Form(""),
):
    """
    Reçoit le CSV original + la liste des index de lignes sélectionnées,
    et renvoie le CSV retraité (séparateur ;) prêt à importer.

    `indices` est une chaîne d'index séparés par des virgules (ex: "0,1,5,8").
    """
    csv_bytes = await file.read()
    try:
        df_source = electrip_processor.lire_csv(csv_bytes)
        df = electrip_processor.construire_dataframe(df_source)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur de lecture du CSV : {e}") from e

    # Filtrer sur les index sélectionnés
    if indices.strip():
        try:
            selected = [int(x) for x in indices.split(",") if x.strip() != ""]
        except ValueError:
            raise HTTPException(status_code=400, detail="Liste d'index invalide.") from None
        df_selection = df[df.index.isin(selected)].reset_index(drop=True)
    else:
        raise HTTPException(status_code=400, detail="Aucune ligne sélectionnée.")

    try:
        csv_out = electrip_processor.generer_csv_sortie(df_selection)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur de génération du CSV : {e}") from e

    return StreamingResponse(
        io.BytesIO(csv_out),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=electrip_retraite.csv"},
    )
