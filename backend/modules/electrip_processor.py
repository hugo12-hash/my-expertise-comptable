"""
Traitement du CSV de relevé bancaire BANQUE ELECTRIP.

Transforme un export CSV brut en CSV retraité (séparateur ';') prêt à
importer dans un logiciel de banque.

Sortie : valeur_date;Lib;montant_transaction
- valeur_date : format JJMMAAAA
- Lib         : nom_contrepartie + espace + libelle
- montant_transaction : identique au fichier source (point décimal conservé)
"""
import io
import re
from datetime import datetime
from typing import Optional

import pandas as pd

# Colonnes requises dans le CSV source
COLONNES_REQUISES = ['valeur_date', 'nom_contrepartie', 'libelle', 'montant_transaction']

# Colonnes du CSV de sortie
COLONNES_SORTIE = ['valeur_date', 'Lib', 'montant_transaction']


def lire_csv(csv_bytes: bytes) -> pd.DataFrame:
    """Lit le CSV source en gérant les encodages courants."""
    for encoding in ['utf-8', 'utf-8-sig', 'latin-1', 'cp1252']:
        try:
            return pd.read_csv(io.BytesIO(csv_bytes), encoding=encoding, dtype=str)
        except UnicodeDecodeError:
            continue
    return pd.read_csv(io.BytesIO(csv_bytes), encoding='utf-8',
                       encoding_errors='replace', dtype=str)


def _parse_date_source(date_str) -> Optional[datetime]:
    """
    Convertit '22-05-2026 12:43:04' (ou '22/05/2026') en objet datetime.
    Retourne None si non reconnu.
    """
    if pd.isna(date_str) or not str(date_str).strip():
        return None
    s = str(date_str).strip()
    # Garder la partie date (avant l'espace) si présente
    if ' ' in s:
        s = s.split(' ')[0]
    # Normaliser les séparateurs
    s = s.replace('/', '-').replace('.', '-')
    m = re.match(r'^(\d{1,2})-(\d{1,2})-(\d{2,4})$', s)
    if not m:
        return None
    d, mo, y = m.groups()
    if len(y) == 2:
        y = '20' + y
    try:
        return datetime(int(y), int(mo), int(d))
    except ValueError:
        return None


def date_to_ddmmyyyy(dt: Optional[datetime]) -> str:
    """Convertit un datetime en chaîne JJMMAAAA."""
    if dt is None:
        return ''
    return dt.strftime('%d%m%Y')


def construire_dataframe(df_source: pd.DataFrame) -> pd.DataFrame:
    """
    Construit le DataFrame de travail avec :
    - _dt          : datetime parsé (pour le tri et le filtre par date)
    - valeur_date  : format JJMMAAAA
    - Lib          : concaténation nom_contrepartie + ' ' + libelle
    - montant_transaction : identique au source
    - _montant_num : version float du montant (pour le calcul de solde)
    """
    colonnes_manquantes = [c for c in COLONNES_REQUISES if c not in df_source.columns]
    if colonnes_manquantes:
        raise ValueError(
            f"Colonnes manquantes dans le CSV : {', '.join(colonnes_manquantes)}. "
            f"Colonnes attendues : {', '.join(COLONNES_REQUISES)}"
        )

    df = df_source[COLONNES_REQUISES].copy()

    # Parser la date source -> datetime
    df['_dt'] = df['valeur_date'].apply(_parse_date_source)

    # valeur_date au format JJMMAAAA
    df['valeur_date'] = df['_dt'].apply(date_to_ddmmyyyy)

    # Nettoyer les champs texte
    df['nom_contrepartie'] = df['nom_contrepartie'].fillna('').astype(str).str.strip()
    df['libelle'] = df['libelle'].fillna('').astype(str).str.strip()

    # Lib = nom_contrepartie + ' ' + libelle
    df['Lib'] = (df['nom_contrepartie'] + ' ' + df['libelle']).str.strip()
    df['Lib'] = df['Lib'].apply(lambda x: re.sub(r'\s+', ' ', x))

    # Montant identique au source (on garde la chaîne d'origine)
    df['montant_transaction'] = df['montant_transaction'].fillna('').astype(str).str.strip()

    # Version numérique du montant pour les calculs de solde
    df['_montant_num'] = df['montant_transaction'].apply(_montant_to_float)

    # Trier par date croissante (les lignes sans date vont à la fin)
    df = df.sort_values(by='_dt', na_position='last').reset_index(drop=True)

    return df


def _montant_to_float(s) -> float:
    """Convertit un montant ('-13.5', '1234,56') en float pour le calcul."""
    if pd.isna(s) or str(s).strip() == '':
        return 0.0
    txt = str(s).strip().replace(' ', '').replace(',', '.')
    try:
        return float(txt)
    except (ValueError, TypeError):
        return 0.0


def generer_csv_sortie(df_selection: pd.DataFrame) -> bytes:
    """
    Génère le CSV de sortie (séparateur ';') à partir des lignes sélectionnées.
    Colonnes : valeur_date;Lib;montant_transaction
    Encodage UTF-8 avec BOM (utf-8-sig) pour une bonne lecture sous Windows/Excel.
    """
    df_out = df_selection[COLONNES_SORTIE].copy()
    buffer = io.StringIO()
    df_out.to_csv(buffer, sep=';', index=False)
    return buffer.getvalue().encode('utf-8-sig')
