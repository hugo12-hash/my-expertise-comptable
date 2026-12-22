"""Tests du module TVA clients (données fictives). Lancer : cd backend && python -m pytest"""
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).parent.parent))
from modules import export_acd, tva_clients  # noqa: E402

ENTETE = ("Compte;Libellé compte;Journal;Date écriture;Pièce;Libellé écriture;"
          "Débit euro;Crédit euro;Lettrage N\n")


def _fr(x):
    return f"{x:.2f}".replace(".", ",")


def vente(compte, intitule, date, piece, nom, ht10=0.0, ht20=0.0, lettre=""):
    t10, t20 = round(ht10 * 0.10, 2), round(ht20 * 0.20, 2)
    l = [f"{compte};{intitule};VE;{date};{piece};{nom};{_fr(ht10 + ht20 + t10 + t20)};0;{lettre}"]
    for c, lib, m in (("70610000", "VENTES 10%", ht10), ("70620000", "VENTES 20%", ht20),
                      ("44571100", "TVA COLLECTEE 10%", t10), ("44571200", "TVA COLLECTEE 20%", t20)):
        if m:
            l.append(f"{c};{lib};VE;{date};{piece};{nom};0;{_fr(m)};")
    return l


def reglement(compte, intitule, date, nom, montant, lettre="", piece=""):
    return [f"{compte};{intitule};BQ;{date};{piece};{nom};0;{montant};{lettre}",
            f"51200000;BANQUE;BQ;{date};{piece};{nom};{montant};0;"]


def dus(lignes, date=None):
    csv = (ENTETE + "\n".join(lignes) + "\n").encode("latin-1")
    return tva_clients.construire_dus(export_acd.lire_csv(csv), date)


def test_facture_deux_taux():
    r = dus(vente("CA", "CLIENTS A", "30/11/2026", "1", "ALPHA", 100, 50))
    v = r["lignes"][0]["ventilation"]
    assert (v["10"]["ht"], v["20"]["ht"]) == (100, 50)
    assert r["date_arrete"] == "2026-11-30"


def test_paiement_partiel_au_prorata():
    r = dus(vente("CDEL", "DELTA", "01/11/2026", "1", "DELTA", 100, 50)
            + reglement("CDEL", "DELTA", "30/11/2026", "DELTA", "85,00", piece="CHQ1"))
    (l,) = r["lignes"]
    assert l["partielle"] and l["ttc"] == 85
    assert (l["ventilation"]["10"]["ht"], l["ventilation"]["20"]["ht"]) == (50, 25)


def test_facture_lettree_payee_apres_arrete_reste_due():
    ecritures = (vente("CA", "CLIENTS A", "20/11/2026", "1", "ALPHA", 100, lettre="A")
                 + reglement("CA", "CLIENTS A", "05/12/2026", "ALPHA", "110,00", "A"))
    assert dus(ecritures, "2026-11-30")["lignes"][0]["ttc"] == 110
    assert dus(ecritures, "2026-12-31")["lignes"] == []


def test_reglement_exact_non_lettre():
    r = dus(vente("CA", "CLIENTS A", "01/11/2026", "1", "ALPHA", 100)
            + reglement("CA", "CLIENTS A", "30/11/2026", "AUTRE NOM", "110,00"))
    assert r["lignes"] == []


def test_acompte_et_trop_percu_ont_un_taux_a_choisir():
    r = dus(vente("CA", "CLIENTS A", "01/11/2026", "1", "ALPHA", 100)
            + reglement("CA", "CLIENTS A", "02/11/2026", "ALPHA", "113,00")
            + reglement("CATT", "ATT", "30/11/2026", "INCONNU", "500,00", piece="77"))
    assert [(l["nature"], l["ttc"], l["ventilation"]) for l in r["lignes"]] == [
        ("trop_percu", -3, None), ("acompte", -500, None)]


def test_a_nouveau_sans_taux():
    a_nouveau = ["CP;CLIENTS P;AN;01/01/2026;9;28/12/2025 -VE- PI;235,50;0;"]
    r = dus(a_nouveau + vente("CA", "CLIENTS A", "31/01/2026", "1", "ALPHA", 10))
    l = next(l for l in r["lignes"] if l["compte"] == "CP")
    assert l["nature"] == "facture_n1" and l["ventilation"] is None


def test_export_sans_tva_refuse():
    with pytest.raises(ValueError, match="44571"):
        dus(["CA;CLIENTS A;VE;01/11/2026;1;ALPHA;110,00;0;"])
