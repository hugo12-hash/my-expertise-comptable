"""
Lecture de l'export grand livre d'ACD (CSV), commune aux modules qui l'utilisent.
"""
import io
from datetime import datetime
from typing import Optional

import pandas as pd

COL_COMPTE = "Compte"
COL_LIB_COMPTE = "Libellé compte"
COL_JOURNAL = "Journal"
COL_DATE = "Date écriture"
COL_PIECE = "Pièce"
COL_LIB_ECRITURE = "Libellé écriture"
COL_DEBIT = "Débit euro"
COL_CREDIT = "Crédit euro"
COL_LETTRAGE = "Lettrage N"

COLONNES_REQUISES = [
    COL_COMPTE, COL_LIB_COMPTE, COL_JOURNAL, COL_DATE,
    COL_PIECE, COL_DEBIT, COL_CREDIT,
]


def lire_csv(csv_bytes: bytes) -> pd.DataFrame:
    """Lit l'export CSV en gérant les encodages (souvent latin-1 / ISO-8859)."""
    for encoding in ["latin-1", "cp1252", "utf-8-sig", "utf-8"]:
        try:
            return pd.read_csv(
                io.BytesIO(csv_bytes), sep=";", encoding=encoding, dtype=str
            )
        except (UnicodeDecodeError, pd.errors.ParserError):
            continue
    return pd.read_csv(
        io.BytesIO(csv_bytes), sep=";", encoding="latin-1",
        dtype=str, on_bad_lines="skip",
    )


def parse_montant(val) -> float:
    if val is None or pd.isna(val) or str(val).strip() == "":
        return 0.0
    txt = str(val).strip().replace(" ", "").replace("\u00a0", "").replace(",", ".")
    try:
        return float(txt)
    except ValueError:
        return 0.0


def parse_date(val) -> Optional[datetime]:
    if val is None or pd.isna(val) or str(val).strip() == "":
        return None
    s = str(val).strip()
    for fmt in ("%d/%m/%Y", "%d/%m/%y", "%Y-%m-%d"):
        try:
            return datetime.strptime(s, fmt)
        except ValueError:
            continue
    return None
