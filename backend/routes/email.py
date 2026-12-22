"""Routes du module Email fiscal."""
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile

from auth import verify_auth
from modules import email_fiscal

router = APIRouter(dependencies=[Depends(verify_auth)])


@router.post("/api/email/generer")
async def email_generer(
    file: UploadFile = File(...),
    facture_jointe: bool = Form(False),
):
    """
    Reçoit le PDF de déclaration fiscale, extrait les montants et infos client,
    détecte le cas (remboursement / reste à payer / équilibré) et renvoie
    l'objet + le corps de l'email à copier-coller.
    """
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Le fichier doit être un PDF.")

    pdf_bytes = await file.read()
    try:
        res = email_fiscal.extraire_montants(pdf_bytes)
        nom = email_fiscal.extraire_nom_client(file.filename)
        civilite = email_fiscal.extraire_civilite(pdf_bytes)
        cas = email_fiscal.detecter_cas(res.get("solde"))
        objet = email_fiscal.construire_objet(nom)
        corps = email_fiscal.construire_corps_email(
            civilite, nom,
            res.get("montant_impot"), res.get("solde"),
            cas, facture_jointe,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur de génération : {e}") from e

    return {
        "objet": objet,
        "corps": corps,
        "nom_client": nom,
        "civilite": civilite,
        "montant_impot": res.get("montant_impot"),
        "solde": res.get("solde"),
        "cas": cas,
        "cas_libelle": email_fiscal.LIBELLE_CAS.get(cas, cas),
    }
