"""
Module TVA clients — dus clients par taux de TVA à une date d'arrêté.

À partir de l'export du grand livre (CSV ACD, lettrées ET non lettrées), retrouve
ce que chaque client doit encore à la date choisie, puis ventile ce reste dû par
taux de TVA grâce aux lignes 70x / 44571 de chaque facture.

Python pur, aucune dépendance à l'UI. Tous les montants sont calculés en centimes.
"""
import calendar
import re
import unicodedata
from collections import defaultdict
from datetime import datetime
from typing import Dict, List, Optional

import pandas as pd

from modules.export_acd import (
    COL_COMPTE,
    COL_CREDIT,
    COL_DATE,
    COL_DEBIT,
    COL_JOURNAL,
    COL_LETTRAGE,
    COL_LIB_COMPTE,
    COL_LIB_ECRITURE,
    COL_PIECE,
    COLONNES_REQUISES,
    parse_date,
    parse_montant,
)

TAUX_CONNUS = [20.0, 10.0, 8.5, 5.5, 2.1]
# Écart admis pour rapprocher une facture d'un règlement presque identique.
ECART_MAX_CENTS = 1000
ECART_MAX_PART = 0.01


def _texte(val) -> str:
    return "" if val is None or pd.isna(val) else str(val).strip()


def _cle_taux(taux: float) -> str:
    """20.0 -> "20", 5.5 -> "5.5"."""
    return f"{taux:g}"


def _est_client(compte: str) -> bool:
    return compte.upper().startswith("C") or compte.startswith("411")


def _mots(libelle: str) -> set:
    """Mots significatifs d'un libellé (sans accents, 4 lettres au moins)."""
    s = unicodedata.normalize("NFKD", libelle).encode("ascii", "ignore").decode()
    vides = {"MONSIEUR", "MADAME", "FACTURE", "DEVIS", "ACOMPTE", "ACCOMPTE",
             "INST", "VIREMENT", "CHEQUE", "CLIENT", "CLIENTS"}
    # Le « S » final est retiré pour rapprocher singulier et pluriel.
    return {m.rstrip("S") for m in re.findall(r"[A-Z]{4,}", s.upper()) if m not in vides}


def _repartir(total: int, poids: Dict[str, int]) -> Dict[str, int]:
    """Répartit `total` au prorata des poids ; le dernier reçoit l'arrondi."""
    somme = sum(poids.values())
    cles = sorted(poids, key=lambda k: abs(poids[k]))
    res, cumul = {}, 0
    for k in cles[:-1]:
        res[k] = round(total * poids[k] / somme)
        cumul += res[k]
    res[cles[-1]] = total - cumul
    return res


# ---------- Lecture ----------
def _lire_lignes(df: pd.DataFrame) -> List[Dict]:
    manquantes = [
        c for c in COLONNES_REQUISES + [COL_LETTRAGE, COL_LIB_ECRITURE]
        if c not in df.columns
    ]
    if manquantes:
        raise ValueError(f"Colonnes manquantes dans l'export : {', '.join(manquantes)}")

    lignes = []
    for i, r in enumerate(df.to_dict("records")):
        compte = _texte(r[COL_COMPTE])
        dt = parse_date(r[COL_DATE])
        montant = round((parse_montant(r[COL_DEBIT]) - parse_montant(r[COL_CREDIT])) * 100)
        if not compte or montant == 0:
            continue
        if dt is None:
            raise ValueError(f"Date illisible à la ligne {i + 2} de l'export.")
        lignes.append({
            "id": i, "compte": compte, "intitule": _texte(r[COL_LIB_COMPTE]),
            "journal": _texte(r[COL_JOURNAL]), "dt": dt, "piece": _texte(r[COL_PIECE]),
            "libelle": _texte(r[COL_LIB_ECRITURE]), "m": montant,
            "lettre": _texte(r[COL_LETTRAGE]),
        })
    return lignes


def _date_arrete_defaut(date_max: datetime) -> datetime:
    """Dernière fin de mois couverte par l'export."""
    fin = calendar.monthrange(date_max.year, date_max.month)[1]
    if date_max.day == fin:
        return date_max
    an, mois = (date_max.year, date_max.month - 1) if date_max.month > 1 else (date_max.year - 1, 12)
    return datetime(an, mois, calendar.monthrange(an, mois)[1])


# ---------- Ventilation d'une facture par taux ----------
def _cle_piece(l: Dict):
    return (l["journal"], l["dt"], l["piece"])


def _taux_des_comptes(pieces: Dict, lignes: List[Dict]) -> Dict[str, float]:
    """
    Taux de chaque compte 44571 / 70 : lu dans l'intitulé (« ... 10% »), sinon
    déduit des pièces qui n'ont qu'un compte de TVA et un compte de produit.
    """
    taux = {}
    for l in lignes:
        c = l["compte"]
        if c in taux or not (c.startswith("44571") or c.startswith("70")):
            continue
        m = re.search(r"(\d+(?:[.,]\d+)?)\s*%", l["intitule"])
        if m and float(m.group(1).replace(",", ".")) in TAUX_CONNUS:
            taux[c] = float(m.group(1).replace(",", "."))

    votes = defaultdict(lambda: defaultdict(int))
    for p in pieces.values():
        tva = defaultdict(int)
        ht = defaultdict(int)
        for l in p:
            if l["compte"].startswith("44571"):
                tva[l["compte"]] += l["m"]
            elif l["compte"].startswith("7"):
                ht[l["compte"]] += l["m"]
        if len(tva) == 1 and len(ht) == 1:
            (ct, vt), (ch, vh) = next(iter(tva.items())), next(iter(ht.items()))
            for t in TAUX_CONNUS:
                if vh and abs(vt - vh * t / 100) <= 2:
                    votes[ct][t] += 1
                    votes[ch][t] += 1
    for c, v in votes.items():
        # Un compte de produit utilisé à plusieurs taux ne désigne aucun taux.
        if c not in taux and (c.startswith("44571") or len(v) == 1):
            taux[c] = max(v, key=v.get)
    return taux


def _ventiler_piece(piece: List[Dict], taux: Dict[str, float]) -> Optional[Dict[str, int]]:
    """
    TTC par taux de la pièce (en centimes, signe client), ou None si impossible.
    """
    ht, tva = defaultdict(int), defaultdict(int)
    ht_sans_taux = 0
    total = 0
    for l in piece:
        c = l["compte"]
        if _est_client(c):
            total += l["m"]
        elif c.startswith("44571"):
            if c not in taux:
                return None
            tva[taux[c]] -= l["m"]
        elif c in taux:
            ht[taux[c]] -= l["m"]
        elif c.startswith("7"):
            ht_sans_taux -= l["m"]
        else:
            # Banque, débours... : ce n'est pas une simple facture de vente.
            return None
    if not ht and not tva and not ht_sans_taux:
        return None

    # Produits dont le compte n'indique pas le taux : déduits de la TVA.
    if ht_sans_taux:
        for t, v in tva.items():
            if t not in ht:
                ht[t] = round(v / (t / 100))
                ht_sans_taux -= ht[t]
        if abs(ht_sans_taux) <= 10 and ht:
            ht[max(ht, key=lambda t: abs(ht[t]))] += ht_sans_taux
        elif ht_sans_taux:
            ht[0.0] += ht_sans_taux

    # Cohérence TVA / HT : au-delà de quelques centimes, on ne devine pas.
    for t in set(ht) | set(tva):
        if abs(tva[t] - ht[t] * t / 100) > 10:
            return None
    ttc = {_cle_taux(t): ht[t] + tva[t] for t in set(ht) | set(tva) if ht[t] + tva[t]}
    if not ttc or sum(ttc.values()) != total or total == 0:
        return None
    return ttc


# ---------- Rapprochement factures / règlements ----------
def _imputer(factures: List[Dict], credits: List[Dict], individuel: bool) -> None:
    """
    Impute les règlements sur les factures (modifie « reste » et « regle »).
    Ordre : montant identique, même nom, montant presque identique, puis, pour un
    compte propre à un seul client, la facture la plus ancienne.
    """
    def imputer(f, c):
        x = min(f["reste"], -c["reste"])
        f["reste"] -= x
        f["regle"] += x
        c["reste"] += x
        c["facture"] = f

    def ouvertes():
        return [f for f in factures if f["reste"] > 0]

    for c in credits:
        egales = [f for f in ouvertes() if f["reste"] == -c["reste"]]
        if egales:
            noms = _mots(c["libelle"])
            imputer(min(egales, key=lambda f: (
                -len(noms & _mots(f["libelle"])), abs((f["dt"] - c["dt"]).days))), c)

    for c in credits:
        if c["reste"] >= 0:
            continue
        noms = _mots(c["libelle"])
        proches = [f for f in ouvertes() if noms & _mots(f["libelle"])]
        proches.sort(key=lambda f: (-len(noms & _mots(f["libelle"])), f["dt"]))
        for f in proches:
            if c["reste"] < 0:
                imputer(f, c)

    for c in credits:
        # « facture » déjà connue : l'excédent est un trop-perçu, pas un autre règlement.
        if c["reste"] >= 0 or c.get("facture"):
            continue
        x = -c["reste"]
        proches = [
            f for f in ouvertes()
            if abs(f["reste"] - x) <= min(ECART_MAX_CENTS, ECART_MAX_PART * x)
        ]
        if len(proches) == 1:
            imputer(proches[0], c)

    if individuel:
        for c in credits:
            for f in sorted(ouvertes(), key=lambda f: f["dt"]):
                if c["reste"] < 0:
                    imputer(f, c)


# ---------- Point d'entrée ----------
def construire_dus(df: pd.DataFrame, date_arrete: Optional[str] = None) -> Dict:
    """
    Renvoie les lignes encore dues par les clients à la date d'arrêté.

    Chaque ligne porte « ttc » (reste dû, signé) et « ventilation » :
    {taux: {"ht", "tva", "ttc"}}, ou None quand le taux doit être choisi
    (acompte, trop-perçu, facture de l'exercice précédent...).
    """
    toutes = _lire_lignes(df)
    if not any(_est_client(l["compte"]) for l in toutes):
        raise ValueError("Aucun compte client (C...) dans l'export.")
    if not any(l["compte"].startswith("44571") for l in toutes):
        raise ValueError(
            "Les comptes 44571 (TVA collectée) sont absents de l'export. "
            "Refaites-le avec tous les comptes généraux."
        )

    date_max = max(l["dt"] for l in toutes)
    if date_arrete:
        arrete = datetime.strptime(date_arrete, "%Y-%m-%d")
    else:
        arrete = _date_arrete_defaut(date_max)

    pieces = defaultdict(list)
    for l in toutes:
        if l["piece"] and l["journal"] != "AN":
            pieces[_cle_piece(l)].append(l)
    taux = _taux_des_comptes(pieces, toutes)

    comptes = defaultdict(list)
    for l in toutes:
        if _est_client(l["compte"]) and l["dt"] <= arrete:
            comptes[l["compte"]].append(l)

    resultat, soldes = [], []
    for compte in sorted(comptes):
        lignes = comptes[compte]
        intitule = lignes[0]["intitule"]
        # « CLIENTS A » regroupe plusieurs clients ; « ATT » est une attente.
        individuel = not re.match(r"^(CLIENTS?\b|ATT|DIVERS)", intitule.upper())

        # Un lettrage soldé à la date d'arrêté disparaît ; si le règlement est
        # postérieur, la facture était encore due et reste dans son groupe.
        groupes = defaultdict(list)
        for l in lignes:
            groupes[l["lettre"]].append(l)

        lignes_compte = []
        for lettre, g in groupes.items():
            if lettre and sum(l["m"] for l in g) == 0:
                continue
            factures, credits = [], []
            for l in g:
                piece = pieces.get(_cle_piece(l), []) if l["piece"] and l["journal"] != "AN" else []
                e = {**l, "reste": l["m"], "regle": 0, "ttc_piece": _ventiler_piece(piece, taux)}
                e["est_piece"] = any(
                    x["compte"].startswith(("70", "44571")) for x in piece
                )
                (factures if l["m"] > 0 else credits).append(e)
            credits.sort(key=lambda c: c["dt"])
            _imputer(factures, credits, individuel or bool(lettre))
            lignes_compte += [e for e in factures + credits if e["reste"]]

        for e in sorted(lignes_compte, key=lambda e: (e["dt"], e["id"])):
            if e["m"] > 0:
                if e["journal"] == "AN":
                    nature = "facture_n1"
                elif e["est_piece"]:
                    nature = "facture"
                else:
                    nature = "autre"
            elif e["est_piece"]:
                nature = "avoir"
            elif e.get("facture"):
                nature = "trop_percu"
            else:
                nature = "acompte"

            ventilation = None
            if e["ttc_piece"]:
                ventilation = {}
                for t, ttc in _repartir(e["reste"], e["ttc_piece"]).items():
                    ht = round(ttc / (1 + float(t) / 100))
                    ventilation[t] = {
                        "ttc": ttc / 100, "ht": ht / 100, "tva": (ttc - ht) / 100,
                    }
            resultat.append({
                "id": e["id"], "compte": compte, "intitule": intitule,
                "date": e["dt"].strftime("%d/%m/%Y"), "piece": e["piece"],
                "libelle": e["libelle"], "nature": nature,
                "partielle": e["m"] > 0 and e["regle"] > 0,
                "montant_origine": e["m"] / 100, "regle": e["regle"] / 100,
                "ttc": e["reste"] / 100, "ventilation": ventilation,
            })
        soldes.append({
            "compte": compte, "intitule": intitule,
            "solde": sum(l["m"] for l in lignes) / 100,
        })

    # Contrôle interne : le détail doit toujours redonner le solde du compte.
    detail = defaultdict(int)
    for l in resultat:
        detail[l["compte"]] += round(l["ttc"] * 100)
    for s in soldes:
        if detail[s["compte"]] != round(s["solde"] * 100):
            raise RuntimeError(f"Le détail du compte {s['compte']} ne redonne pas son solde.")

    alertes = []
    if not any(l["lettre"] for l in toutes if _est_client(l["compte"])):
        alertes.append(
            "Aucune écriture client lettrée dans l'export. Choisissez « Toutes les "
            "écritures (lettrées et non lettrées) » pour que les dus soient justes."
        )
    if arrete > date_max:
        alertes.append(
            f"L'export s'arrête au {date_max:%d/%m/%Y}, avant la date d'arrêté."
        )

    ouverts = {l["compte"] for l in resultat}
    return {
        "date_arrete": arrete.strftime("%Y-%m-%d"),
        "date_max": date_max.strftime("%Y-%m-%d"),
        "comptes": [s for s in soldes if s["compte"] in ouverts],
        "lignes": resultat,
        "alertes": alertes,
    }
