"""
Module 4 — Génération d'email fiscal (.eml) à partir de PDF clients.

Étapes principales :
1. Extraction des montants depuis le PDF d'avis d'imposition (déclaration)
   - "Montant net à payer"
   - "Estimation du montant net à payer après imputations"
2. Extraction du nom du client depuis le nom de fichier
3. Détection automatique du cas (remboursement / équilibré / petit / gros reste)
4. Construction du corps de l'email selon le cas
5. Génération d'un fichier .eml standard avec pièces jointes
"""
import io
import re
from typing import Dict, List, Optional, Tuple

import pdfplumber

# ---------- Constantes ----------
SEUIL_GROS_RESTE = 500.0  # euros, > 500€ => régul 4 derniers mois

# Mots-clés (en minuscules) pour identifier les types de fichiers
KEYWORDS_DECLARATION = ['version client', 'edition client', 'édition client',
                        'declaration', 'déclaration']
KEYWORDS_CERFA = ['cerfa']
KEYWORDS_FACTURE = ['facture']

# Regex pour repérer un nombre (entier ou décimal, avec séparateur espace pour milliers)
# Capte aussi le signe négatif
NUMBER_RE = re.compile(r'-?\d{1,3}(?:[\s\u00a0]\d{3})*(?:[,.]\d+)?|-?\d+(?:[,.]\d+)?')


# ---------- Extraction depuis le PDF ----------
def parse_montant(s: str) -> Optional[float]:
    """Convertit '3 177' ou '-1 530' ou '1 552,50' en float."""
    if not s:
        return None
    cleaned = s.replace(' ', '').replace('\u00a0', '').replace(',', '.')
    try:
        return float(cleaned)
    except (ValueError, TypeError):
        return None


def _trouver_montant_par_position(pdf, label: str, exclure_si_contient: Optional[List[str]] = None) -> Tuple[Optional[float], Optional[str]]:
    """
    Cherche une ligne contenant `label` dans le PDF, et retourne le 1er nombre
    qui se trouve à droite du label (= Montant N, la 1ère colonne du tableau).

    Cette méthode utilise les positions spatiales (X,Y) plutôt que le parsing
    de texte brut, ce qui évite les ambiguïtés avec les nombres séparés par
    des espaces (ex: "-188 122" qui pourrait être lu comme -188122 sinon).

    Args:
        pdf: objet pdfplumber.PDF ouvert
        label: texte du label à trouver (ex: "Montant net à payer")
        exclure_si_contient: liste de mots qui, si présents sur la ligne,
                             font ignorer cette occurrence (ex: ["Estimation"])

    Returns:
        (valeur, texte_ligne) ou (None, None) si non trouvé
    """
    label_words = label.split()
    exclure_si_contient = exclure_si_contient or []

    for page in pdf.pages:
        words = page.extract_words()
        if not words:
            continue

        # Grouper les mots par ligne (même Y, tolérance 3px)
        lines = {}
        for w in words:
            y = round(w['top'])
            key = None
            for existing_y in lines:
                if abs(existing_y - y) <= 3:
                    key = existing_y
                    break
            if key is None:
                key = y
            lines.setdefault(key, []).append(w)

        # Pour chaque ligne, chercher la séquence de mots du label
        for line_words in lines.values():
            line_words.sort(key=lambda w: w['x0'])
            texts = [w['text'] for w in line_words]

            # Vérifier que les mots du label apparaissent dans l'ordre
            idx_label = _find_subsequence(texts, label_words)
            if idx_label is None:
                continue

            # Vérifier les exclusions
            line_text = ' '.join(texts)
            if any(excl in line_text for excl in exclure_si_contient):
                continue

            # Trouver le 1er nombre après la fin du label
            # On reconstitue les nombres avec espaces de milliers :
            # "3" + "177" très proches (<15px) = "3177"
            # Mais "3" + "082" éloignés (>30px) = 2 colonnes différentes
            end_label_idx = idx_label + len(label_words)
            i = end_label_idx
            while i < len(line_words):
                txt = line_words[i]['text']
                # Un nombre seul : entier ou décimal, avec signe optionnel
                if re.match(r'^-?\d+([,.]\d+)?$', txt):
                    # Reconstituer un éventuel nombre à plusieurs morceaux
                    # (ex: "3" + "177" séparés par un espace milliers)
                    nombre_str = txt
                    j = i + 1
                    while j < len(line_words):
                        next_txt = line_words[j]['text']
                        # Le suivant doit être 3 chiffres exactement (séparateur milliers)
                        if not re.match(r'^\d{3}$', next_txt):
                            break
                        # Et très proche horizontalement (gap < 15px)
                        gap = line_words[j]['x0'] - line_words[j - 1]['x1']
                        if gap >= 15:
                            break
                        nombre_str += next_txt
                        j += 1
                    val = parse_montant(nombre_str)
                    if val is not None:
                        return val, line_text
                i += 1

    return None, None


def _find_subsequence(haystack: List[str], needle: List[str]) -> Optional[int]:
    """Cherche la position de la sous-séquence needle dans haystack."""
    n_needle = len(needle)
    for i in range(len(haystack) - n_needle + 1):
        if haystack[i:i + n_needle] == needle:
            return i
    return None


def extraire_montants(pdf_bytes: bytes) -> Dict:
    """
    Extrait les 2 montants clés du PDF d'avis d'imposition.

    Gère 3 cas de figure :
    - Cas 1 : "Estimation du montant net à payer après imputations" → solde positif (à payer)
    - Cas 2 : "Estimation du montant net à restituer après imputations" → solde négatif (remboursement)
    - Cas 3 : Aucune ligne "Estimation" (pas de prélèvement à la source) → solde = montant net à payer

    Utilise l'extraction par POSITIONS SPATIALES pour récupérer fiablement le
    1er nombre (= colonne Montant N) sans confondre avec les milliers ou les
    colonnes voisines.

    Returns:
        {
            'montant_impot': float ou None,  # Montant net à payer
            'solde': float ou None,           # Solde final (négatif = remboursement)
            'lines_found': dict,              # Pour debug : lignes trouvées
        }
    """
    result = {
        'montant_impot': None,
        'solde': None,
        'lines_found': {},
    }

    try:
        with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf:
            # 1. Montant net à payer (ligne du tableau, exclure les lignes
            # "Estimation de l'impôt sur le revenu net à payer" et
            # "Estimation du montant net à payer après imputations")
            val, line = _trouver_montant_par_position(
                pdf,
                'Montant net à payer',
                exclure_si_contient=['Estimation', 'impôt sur le revenu'],
            )
            if val is not None:
                result['montant_impot'] = val
                result['lines_found']['montant_impot'] = line

            # 2a. CAS 1 — "Estimation du montant net à payer après imputations"
            val, line = _trouver_montant_par_position(
                pdf,
                'Estimation du montant net à payer après imputations',
            )
            if val is not None:
                result['solde'] = val
                result['lines_found']['solde'] = line

            # 2b. CAS 2 — "Estimation du montant net à restituer après imputations"
            if result['solde'] is None:
                val, line = _trouver_montant_par_position(
                    pdf,
                    'Estimation du montant net à restituer après imputations',
                )
                if val is not None:
                    # "À restituer" → on s'assure que c'est négatif (remboursement)
                    result['solde'] = val if val < 0 else -val
                    result['lines_found']['solde'] = line

    except Exception as e:
        result['error'] = f"Lecture PDF impossible : {e}"
        return result

    # CAS 3 — Pas de ligne "Estimation" (typique ANDRIEUX : pas de prélèvement à la source)
    if result['solde'] is None and result['montant_impot'] is not None:
        result['solde'] = result['montant_impot']
        result['lines_found']['solde'] = (
            f"(pas de ligne 'Estimation' trouvée, "
            f"solde = montant net à payer = {result['montant_impot']})"
        )

    return result


def extraire_nom_client(filename: str) -> str:
    """
    Extrait le nom du client depuis le nom de fichier.
    Convention : 'NOM CLIENT - reste du nom (version client).pdf' ou avec underscores.
    """
    if not filename:
        return ""

    # Remplacer les underscores par des espaces
    base = filename.replace('_', ' ')
    # Retirer l'extension
    base = re.sub(r'\.[a-z]+$', '', base, flags=re.IGNORECASE).strip()
    # Tout ce qui est avant " - " (séparateur principal)
    if ' - ' in base:
        nom = base.split(' - ')[0].strip()
    else:
        nom = base.strip()
    # Nettoyer les doubles espaces
    nom = re.sub(r'\s+', ' ', nom)
    return nom


# ---------- Identification des fichiers déposés ----------
# ---------- Détection du cas ----------
def detecter_cas(solde: Optional[float]) -> str:
    """
    Retourne le cas selon le solde.
    - 'remboursement' : solde < 0
    - 'equilibre'     : solde == 0 (ou très proche)
    - 'petit_reste'   : 0 < solde < SEUIL_GROS_RESTE
    - 'gros_reste'    : solde >= SEUIL_GROS_RESTE
    - 'inconnu'       : solde None
    """
    if solde is None:
        return 'inconnu'
    if solde < -0.5:
        return 'remboursement'
    if abs(solde) < 0.5:
        return 'equilibre'
    if solde < SEUIL_GROS_RESTE:
        return 'petit_reste'
    return 'gros_reste'


LIBELLE_CAS = {
    'remboursement': '🟢 Remboursement',
    'equilibre': '⚪ Équilibré (rien à régler)',
    'petit_reste': '🟡 Petit reste à payer (< 500 €)',
    'gros_reste': '🟠 Gros reste à payer (≥ 500 €)',
    'inconnu': '❓ Inconnu (montants non extraits)',
}


# ---------- Construction du corps d'email ----------
def construire_corps_email(
    civilite: str,
    nom_client: str,
    montant_impot: Optional[float],
    solde: Optional[float],
    cas: str,
    facture_jointe: bool,
) -> str:
    """
    Construit le corps de l'email selon le cas détecté.
    """
    # Formatage des montants
    def fmt(val):
        if val is None:
            return "—"
        # Format français : 3 177 €
        return f"{abs(val):,.0f}".replace(',', ' ')

    montant_impot_str = fmt(montant_impot)
    solde_str = fmt(solde)

    # Phrase principale sur le solde, selon le cas
    if cas == 'remboursement':
        phrase_solde = (
            f"Cette année votre impôt total est de {montant_impot_str} € et "
            f"le montant à vous rembourser est de {solde_str} €. "
            f"Vous percevrez le remboursement du trop versé à compter du mois de septembre 2026."
        )
    elif cas == 'equilibre':
        phrase_solde = (
            f"Cette année votre impôt total est de {montant_impot_str} € et "
            f"vous n'avez rien à régler."
        )
    elif cas == 'petit_reste':
        phrase_solde = (
            f"Cette année votre impôt total est de {montant_impot_str} € et "
            f"le solde restant à payer est de {solde_str} €. "
            f"Ce dernier sera appelé à partir du mois de septembre 2026."
        )
    elif cas == 'gros_reste':
        phrase_solde = (
            f"Cette année votre impôt total est de {montant_impot_str} € et "
            f"le solde restant à payer est de {solde_str} €. "
            f"Ce dernier sera appelé sur les quatre derniers mois de l'année 2026."
        )
    else:  # inconnu
        phrase_solde = (
            f"Cette année votre impôt total est de {montant_impot_str} € et "
            f"le solde restant à payer est de {solde_str} €."
        )

    # Liste des pièces jointes (mention dans le texte)
    lignes_pj = [
        "   * Le rapport détaillant le calcul de votre impôt 2026 ;",
        "   * Vos CERFAS 2025 que nous avons déposé pour votre compte auprès des Impôts ;",
    ]
    if facture_jointe:
        lignes_pj.append("   * La facture MY EXPERTISE COMPTABLE")

    # Texte final
    corps = f"""{civilite}

Conformément à notre accord, vous trouverez ci-joint votre déclaration sur vos revenus 2025 que nous avons établi pour votre compte.

{phrase_solde}

Vous trouverez au sein de ce courriel :
{chr(10).join(lignes_pj)}

L'ensemble du cabinet MY EXPERTISE COMPTABLE vous remercie de la confiance accordée,

Cordialement"""

    return corps


def construire_objet(nom_client: str) -> str:
    """Construit le sujet de l'email."""
    return f"{nom_client} - Votre déclaration sur les revenus 2025"


# ---------- Extraction de la civilité depuis le PDF ----------
def extraire_civilite(pdf_bytes: bytes) -> str:
    """
    Extrait la civilité (Monsieur / Madame) depuis la première page du PDF.
    Renvoie 'Madame, Monsieur' par défaut si rien n'est trouvé.
    """
    try:
        with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf:
            txt = pdf.pages[0].extract_text() or ""
    except Exception:
        return "Madame, Monsieur"

    m = re.search(r'\b(Monsieur|Madame|Mademoiselle)\b', txt)
    if m:
        return m.group(1)
    return "Madame, Monsieur"
