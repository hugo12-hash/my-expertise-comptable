"""
Module Points en suspens — traitement de l'export CSV du logiciel comptable.

Lit l'export, filtre les écritures non lettrées (justificatifs manquants),
groupe par section (Achats / Ventes / Compte d'attente) puis par compte,
et génère le texte des points en suspens à copier-coller.
"""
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

SECTION_ACHATS = "ACHATS"
SECTION_VENTES = "VENTES"
SECTION_ATTENTE = "COMPTE D'ATTENTE"
ORDRE_SECTIONS = [SECTION_ACHATS, SECTION_VENTES, SECTION_ATTENTE]


def _classer_section(compte: str) -> str:
    if not compte:
        return SECTION_ATTENTE
    c = compte.strip().upper()
    if c.startswith("F"):
        return SECTION_ACHATS
    if c.startswith("C"):
        return SECTION_VENTES
    return SECTION_ATTENTE


def _est_lettre(val) -> bool:
    if val is None or pd.isna(val):
        return False
    return str(val).strip() != ""


def construire_donnees(df_source: pd.DataFrame) -> Dict:
    manquantes = [c for c in COLONNES_REQUISES if c not in df_source.columns]
    if manquantes:
        raise ValueError(
            f"Colonnes manquantes dans l'export : {', '.join(manquantes)}"
        )

    a_lettrage = COL_LETTRAGE in df_source.columns
    a_libelle = COL_LIB_ECRITURE in df_source.columns

    lignes = []
    for idx, row in df_source.iterrows():
        compte = str(row[COL_COMPTE]).strip() if not pd.isna(row[COL_COMPTE]) else ""
        if not compte:
            continue
        if a_lettrage and _est_lettre(row[COL_LETTRAGE]):
            continue

        debit = parse_montant(row[COL_DEBIT])
        credit = parse_montant(row[COL_CREDIT])
        montant = debit if debit != 0 else credit
        if montant == 0:
            continue

        dt = parse_date(row[COL_DATE])
        lignes.append({
            "index": int(idx),
            "compte": compte,
            "libelle_compte": (
                str(row[COL_LIB_COMPTE]).strip()
                if not pd.isna(row[COL_LIB_COMPTE]) else ""
            ),
            "journal": (
                str(row[COL_JOURNAL]).strip()
                if not pd.isna(row[COL_JOURNAL]) else ""
            ),
            "date": dt.strftime("%d/%m/%Y") if dt else "",
            "date_iso": dt.strftime("%Y-%m-%d") if dt else None,
            "piece": str(row[COL_PIECE]).strip() if not pd.isna(row[COL_PIECE]) else "",
            "libelle_ecriture": (
                str(row[COL_LIB_ECRITURE]).strip()
                if a_libelle and not pd.isna(row[COL_LIB_ECRITURE]) else ""
            ),
            "montant": round(montant, 2),
            "section": _classer_section(compte),
        })

    journaux = sorted({l["journal"] for l in lignes if l["journal"]})
    dates_iso = [l["date_iso"] for l in lignes if l["date_iso"]]
    return {
        "lignes": lignes,
        "journaux": journaux,
        "date_min": min(dates_iso) if dates_iso else None,
        "date_max": max(dates_iso) if dates_iso else None,
        "nb_total": len(lignes),
    }


def _fmt_montant(m: float) -> str:
    s = f"{abs(m):,.2f}".replace(",", " ").replace(".", ",")
    return f"{s} €"


def _tronquer_libelle(libelle: str, longueur: int = 25) -> str:
    """
    Raccourcit un libellé à `longueur` caractères, en ajoutant « … » s'il
    dépasse. Renvoie une chaîne vide si le libellé est vide.
    """
    if not libelle:
        return ""
    lib = libelle.strip()
    if len(lib) <= longueur:
        return lib
    return lib[:longueur].rstrip() + "…"


def generer_texte(
    lignes_selectionnees: List[Dict],
    demandes_libres: Optional[List[str]] = None,
    inclure_libelle: bool = False,
    longueur_libelle: int = 25,
) -> str:
    demandes_libres = demandes_libres or []

    sections = {}
    for ligne in lignes_selectionnees:
        sec = ligne.get("section", SECTION_ATTENTE)
        compte_label = ligne.get("libelle_compte") or ligne.get("compte", "")
        sections.setdefault(sec, {}).setdefault(compte_label, []).append(ligne)

    blocs = []
    for sec in ORDRE_SECTIONS:
        if sec not in sections:
            continue
        # Chaque section : un titre, puis un bloc par compte séparé d'une ligne vide.
        blocs_comptes = []
        for compte_label in sorted(sections[sec].keys()):
            lignes_compte = sections[sec][compte_label]
            lignes_compte.sort(key=lambda l: l.get("date_iso") or "")

            lignes_du_compte = []
            if len(lignes_compte) == 1:
                l = lignes_compte[0]
                lib = (
                    _tronquer_libelle(l.get("libelle_ecriture", ""), longueur_libelle)
                    if inclure_libelle else ""
                )
                lib_part = f" – {lib}" if lib else ""
                if sec == SECTION_VENTES and l.get("piece"):
                    lignes_du_compte.append(
                        f"• {compte_label} : {l['date']}{lib_part} – N°{l['piece']} : {_fmt_montant(l['montant'])}"
                    )
                else:
                    lignes_du_compte.append(
                        f"• {compte_label} : {l['date']}{lib_part} : {_fmt_montant(l['montant'])}"
                    )
            else:
                lignes_du_compte.append(f"• {compte_label} :")
                for l in lignes_compte:
                    lib = (
                        _tronquer_libelle(l.get("libelle_ecriture", ""), longueur_libelle)
                        if inclure_libelle else ""
                    )
                    lib_part = f" – {lib}" if lib else ""
                    if sec == SECTION_VENTES and l.get("piece"):
                        lignes_du_compte.append(
                            f"    – {l['date']}{lib_part} – N°{l['piece']} : {_fmt_montant(l['montant'])}"
                        )
                    else:
                        lignes_du_compte.append(
                            f"    – {l['date']}{lib_part} : {_fmt_montant(l['montant'])}"
                        )
            blocs_comptes.append("\n".join(lignes_du_compte))

        # Titre + ligne vide + comptes séparés par une ligne vide
        section_texte = f"--- {sec} ---\n\n" + "\n\n".join(blocs_comptes)
        blocs.append(section_texte)

    demandes_propres = [d.strip() for d in demandes_libres if d and d.strip()]
    if demandes_propres:
        bloc_libre = ["--- AUTRES DEMANDES ---", ""]
        for d in demandes_propres:
            bloc_libre.append(f"• {d}")
        blocs.append("\n".join(bloc_libre))

    # Une ligne vide entre chaque grande section
    return "\n\n".join(blocs)


# Icône logique par section (le frontend choisit le pictogramme correspondant).
SECTION_ICONE = {
    SECTION_ACHATS: "achats",
    SECTION_VENTES: "ventes",
    SECTION_ATTENTE: "attente",
}


def construire_structure(
    lignes_selectionnees: List[Dict],
    demandes_libres: Optional[List[str]] = None,
    inclure_libelle: bool = False,
    longueur_libelle: int = 25,
) -> Dict:
    """
    Construit une représentation structurée (sections → comptes → lignes) des
    points en suspens, destinée à un affichage en cartes côté frontend.

    Même regroupement et même tri que `generer_texte`, mais renvoie des données
    plutôt qu'un texte. Chaque ligne expose le montant brut ET formaté, la pièce,
    et le libellé (déjà tronqué si `inclure_libelle`).
    """
    demandes_libres = demandes_libres or []

    sections = {}
    for ligne in lignes_selectionnees:
        sec = ligne.get("section", SECTION_ATTENTE)
        compte_label = ligne.get("libelle_compte") or ligne.get("compte", "")
        sections.setdefault(sec, {}).setdefault(compte_label, []).append(ligne)

    sections_out = []
    for sec in ORDRE_SECTIONS:
        if sec not in sections:
            continue
        comptes_out = []
        for compte_label in sorted(sections[sec].keys()):
            lignes_compte = sections[sec][compte_label]
            lignes_compte.sort(key=lambda l: l.get("date_iso") or "")
            lignes_out = []
            for l in lignes_compte:
                lib = (
                    _tronquer_libelle(l.get("libelle_ecriture", ""), longueur_libelle)
                    if inclure_libelle else ""
                )
                montant = l.get("montant", 0) or 0
                lignes_out.append({
                    "index": l.get("index"),
                    "date": l.get("date", ""),
                    "date_iso": l.get("date_iso"),
                    "libelle": lib,
                    "piece": l.get("piece", "") if sec == SECTION_VENTES else "",
                    "montant": round(montant, 2),
                    "montant_fmt": _fmt_montant(montant),
                })
            comptes_out.append({"label": compte_label, "lignes": lignes_out})
        sections_out.append({
            "nom": sec,
            "icone": SECTION_ICONE.get(sec, "attente"),
            "comptes": comptes_out,
        })

    demandes_propres = [d.strip() for d in demandes_libres if d and d.strip()]
    return {"sections": sections_out, "demandes": demandes_propres}


def _esc(txt: str) -> str:
    """Échappe le HTML (sécurité + rendu correct des & < >)."""
    return (
        str(txt)
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
    )


# Couleurs de marque (en dur ici car un email doit avoir des styles inline ;
# il ne peut pas lire le thème React).
_HTML_ACCENT = "#C8791A"      # ambre lisible sur fond clair (contraste suffisant)
_HTML_ACCENT_BG = "#FBF1DF"   # fond de bandeau de section
_HTML_TEXT = "#22252B"
_HTML_MUTED = "#6B6F76"
_HTML_BORDER = "#E6E3DC"


def generer_html(structure: Dict) -> str:
    """
    Génère un email HTML mis en forme (styles inline, compatible Outlook/Gmail)
    à partir de la structure. Pensé pour un copier-coller direct dans la
    messagerie : fond clair, accents ambre, montants alignés à droite.
    """
    sections = structure.get("sections", [])
    demandes = structure.get("demandes", [])

    parts = [
        f'<div style="font-family:Arial,Helvetica,sans-serif;color:{_HTML_TEXT};'
        f'font-size:14px;line-height:1.55;max-width:640px;">',
        '<p style="margin:0 0 16px;">Bonjour,</p>',
        '<p style="margin:0 0 20px;">Afin de finaliser votre dossier, '
        'merci de bien vouloir nous transmettre les justificatifs suivants :</p>',
    ]

    def _ligne_html(l: Dict, avec_label: str = "") -> str:
        # Colonne gauche : (label compte) date – libellé – N°pièce ; droite : montant
        gauche = []
        if avec_label:
            gauche.append(f'<strong>{_esc(avec_label)}</strong>')
        if l.get("date"):
            gauche.append(_esc(l["date"]))
        if l.get("libelle"):
            gauche.append(_esc(l["libelle"]))
        if l.get("piece"):
            gauche.append(f'N°{_esc(l["piece"])}')
        texte_gauche = " – ".join(gauche)
        return (
            '<tr>'
            f'<td style="padding:5px 0;border-bottom:1px solid {_HTML_BORDER};'
            f'vertical-align:top;">{texte_gauche}</td>'
            f'<td style="padding:5px 0 5px 16px;border-bottom:1px solid {_HTML_BORDER};'
            f'text-align:right;white-space:nowrap;vertical-align:top;'
            f'font-variant-numeric:tabular-nums;">{_esc(l["montant_fmt"])}</td>'
            '</tr>'
        )

    for sec in sections:
        parts.append(
            f'<div style="background:{_HTML_ACCENT_BG};color:{_HTML_ACCENT};'
            f'font-weight:bold;font-size:13px;letter-spacing:0.5px;'
            f'padding:7px 12px;border-radius:6px;margin:18px 0 8px;">'
            f'{_esc(sec["nom"])}</div>'
        )
        parts.append('<table style="width:100%;border-collapse:collapse;">')
        for compte in sec.get("comptes", []):
            lignes = compte.get("lignes", [])
            if len(lignes) == 1:
                parts.append(_ligne_html(lignes[0], avec_label=compte["label"]))
            else:
                parts.append(
                    '<tr><td colspan="2" style="padding:8px 0 2px;'
                    f'font-weight:bold;">{_esc(compte["label"])}</td></tr>'
                )
                for l in lignes:
                    parts.append(_ligne_html(l))
        parts.append('</table>')

    if demandes:
        parts.append(
            f'<div style="background:#F0EFEA;color:{_HTML_TEXT};'
            f'font-weight:bold;font-size:13px;letter-spacing:0.5px;'
            f'padding:7px 12px;border-radius:6px;margin:18px 0 8px;">'
            f'AUTRES DEMANDES</div>'
        )
        parts.append('<ul style="margin:0 0 8px;padding-left:20px;">')
        for d in demandes:
            parts.append(f'<li style="padding:2px 0;">{_esc(d)}</li>')
        parts.append('</ul>')

    parts.append(
        '<p style="margin:20px 0 0;">En vous remerciant par avance, '
        'nous restons à votre disposition.</p>'
    )
    parts.append('</div>')
    return "".join(parts)


def _esc_attr(txt: str) -> str:
    """Échappe pour un attribut HTML entre guillemets doubles."""
    return _esc(txt).replace('"', "&quot;")


# Gabarit du document checklist : CSS + JS inline, aucune dépendance externe,
# fonctionne hors-ligne quand le client ouvre le fichier joint.
_CHECKLIST_TEMPLATE = """<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Points en suspens__TITRE_SUFFIXE__</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; background: #14161C; color: #F4F1EA;
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    line-height: 1.5; padding: 0 0 120px; }
  .wrap { max-width: 760px; margin: 0 auto; padding: 32px 20px; }
  .head { margin-bottom: 8px; }
  .kicker { font-size: 11.5px; letter-spacing: 2px; text-transform: uppercase;
    color: #FFB627; font-weight: 600; margin-bottom: 10px; }
  h1 { font-size: 27px; font-weight: 700; letter-spacing: -0.5px; margin: 0 0 6px; }
  .sub { color: #B4AFA6; font-size: 14.5px; margin: 0 0 4px; }
  .intro { color: #B4AFA6; font-size: 14px; margin: 18px 0 22px; }
  .progress-wrap { position: sticky; top: 0; background: #14161C;
    padding: 14px 0 12px; z-index: 5; }
  .progress-bar { height: 8px; border-radius: 999px; background: rgba(255,255,255,0.08);
    overflow: hidden; }
  .progress-fill { height: 100%; width: 0%; border-radius: 999px;
    background: linear-gradient(90deg, #FFD460, #FFB627 60%, #FF5420);
    transition: width .3s; }
  .progress-label { font-size: 12.5px; color: #8B8780; margin-top: 8px; }
  .section-title { font-size: 13px; font-weight: 700; letter-spacing: 0.5px;
    color: #FFB627; background: rgba(255,182,39,0.07);
    border: 1px solid rgba(255,182,39,0.18); border-radius: 10px;
    padding: 9px 14px; margin: 22px 0 10px; }
  .item { background: rgba(255,255,255,0.055); border: 1px solid rgba(255,255,255,0.10);
    border-radius: 12px; padding: 14px 16px; margin-bottom: 10px; transition: border-color .2s; }
  .item[data-state="fourni"] { border-color: rgba(61,214,140,0.5); background: rgba(61,214,140,0.06); }
  .item[data-state="nc"] { opacity: .55; }
  .item-main { display: flex; align-items: baseline; gap: 12px; }
  .item-text { flex: 1; font-size: 14.5px; }
  .item-amount { font-variant-numeric: tabular-nums; font-weight: 600; white-space: nowrap; }
  .controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 12px; }
  .st { padding: 7px 14px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.14);
    background: transparent; color: #B4AFA6; font-size: 13px; font-weight: 600;
    cursor: pointer; font-family: inherit; }
  .st.on-fourni { background: #3DD68C; border-color: #3DD68C; color: #06321F; }
  .st.on-nc { background: rgba(255,255,255,0.16); border-color: rgba(255,255,255,0.25); color: #F4F1EA; }
  .note { flex: 1; min-width: 160px; padding: 8px 11px; border-radius: 8px;
    border: 1px solid rgba(255,255,255,0.14); background: rgba(0,0,0,0.3);
    color: #F4F1EA; font-size: 13px; font-family: inherit; outline: none; }
  .bar { position: fixed; left: 0; right: 0; bottom: 0; background: #0F1115;
    border-top: 1px solid rgba(255,255,255,0.12); padding: 14px 20px;
    display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }
  .btn { padding: 12px 20px; border-radius: 10px; border: none; font-size: 14px;
    font-weight: 700; cursor: pointer; font-family: inherit; }
  .btn-primary { background: linear-gradient(135deg, #FFD460, #FFB627 45%, #FF5420);
    color: #1A1205; }
  .btn-ghost { background: rgba(255,255,255,0.06); color: #F4F1EA;
    border: 1px solid rgba(255,255,255,0.14); }
  .toast { position: fixed; top: 16px; left: 50%; transform: translateX(-50%);
    background: #3DD68C; color: #06321F; padding: 10px 18px; border-radius: 9px;
    font-weight: 600; font-size: 13.5px; opacity: 0; transition: opacity .25s;
    pointer-events: none; }
  .toast.show { opacity: 1; }
</style>
</head>
<body>
  <div class="toast" id="toast"></div>
  <div class="wrap">
    <div class="head">
      <div class="kicker">MY Expertise Comptable</div>
      <h1>Justificatifs à nous transmettre</h1>
      <p class="sub">__CLIENT_LIGNE__Document du __DATE__</p>
    </div>
    <p class="intro">Pour chaque élément ci-dessous, indiquez où vous en êtes :
      « Fourni » si vous joignez le justificatif à votre réponse, « Non concerné »
      si la demande ne s'applique pas. Vous pouvez ajouter une précision.
      Cliquez ensuite sur « Préparer ma réponse » en bas de page.</p>

    <div class="progress-wrap">
      <div class="progress-bar"><div class="progress-fill" id="fill"></div></div>
      <div class="progress-label" id="plabel"></div>
    </div>

    __ITEMS__
  </div>

  <div class="bar">
    <button class="btn btn-ghost" onclick="copierRecap()">Copier le récapitulatif</button>
    <button class="btn btn-primary" onclick="envoyer()">Préparer ma réponse</button>
  </div>

<script>
  var CABINET_EMAIL = "__CABINET_EMAIL__";
  var CLIENT = "__CLIENT_JS__";

  function setState(btn, state) {
    var item = btn.closest('.item');
    var current = item.getAttribute('data-state') || '';
    var newState = (current === state) ? '' : state;
    item.setAttribute('data-state', newState);
    var btns = item.querySelectorAll('.st');
    btns[0].classList.toggle('on-fourni', newState === 'fourni');
    btns[1].classList.toggle('on-nc', newState === 'nc');
    updateProgress();
  }

  function updateProgress() {
    var items = document.querySelectorAll('.item');
    var traites = 0;
    items.forEach(function(it){ if (it.getAttribute('data-state')) traites++; });
    var pct = items.length ? Math.round(traites / items.length * 100) : 0;
    document.getElementById('fill').style.width = pct + '%';
    document.getElementById('plabel').textContent =
      traites + ' / ' + items.length + ' éléments traités';
  }

  function construireRecap() {
    var fournis = [], nc = [], attente = [];
    document.querySelectorAll('.item').forEach(function(it){
      var label = it.getAttribute('data-label');
      var note = it.querySelector('.note').value.trim();
      var ligne = label + (note ? ' (' + note + ')' : '');
      var st = it.getAttribute('data-state');
      if (st === 'fourni') fournis.push(ligne);
      else if (st === 'nc') nc.push(ligne);
      else attente.push(ligne);
    });
    var out = [];
    if (CLIENT) out.push('Dossier : ' + CLIENT);
    out.push('Récapitulatif des points en suspens', '');
    if (fournis.length) { out.push('JUSTIFICATIFS FOURNIS (joints) :');
      fournis.forEach(function(l){ out.push('  - ' + l); }); out.push(''); }
    if (nc.length) { out.push('NON CONCERNÉS :');
      nc.forEach(function(l){ out.push('  - ' + l); }); out.push(''); }
    if (attente.length) { out.push('ENCORE À FOURNIR :');
      attente.forEach(function(l){ out.push('  - ' + l); }); out.push(''); }
    return out.join('\\n').trim();
  }

  function toast(msg) {
    var t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('show');
    setTimeout(function(){ t.classList.remove('show'); }, 2200);
  }

  function copierRecap() {
    var txt = construireRecap();
    if (navigator.clipboard) {
      navigator.clipboard.writeText(txt).then(
        function(){ toast('Récapitulatif copié'); },
        function(){ alert(txt); }
      );
    } else { alert(txt); }
  }

  function envoyer() {
    var sujet = 'Points en suspens' + (CLIENT ? ' - ' + CLIENT : '');
    var corps = construireRecap();
    var lien = 'mailto:' + encodeURIComponent(CABINET_EMAIL) +
      '?subject=' + encodeURIComponent(sujet) +
      '&body=' + encodeURIComponent(corps);
    window.location.href = lien;
  }

  updateProgress();
</script>
</body>
</html>"""


def generer_checklist(
    structure: Dict,
    client: str = "",
    cabinet_email: str = "",
) -> str:
    """
    Génère un document HTML autonome (checklist interactive) à joindre au mail
    client. Le client coche « Fourni » / « Non concerné », ajoute des notes, puis
    prépare sa réponse (email pré-rempli vers le cabinet ou copie du récap).
    """
    sections = structure.get("sections", [])
    demandes = structure.get("demandes", [])

    def _item_html(label: str, montant_fmt: str = "") -> str:
        montant_div = (
            f'<div class="item-amount">{_esc(montant_fmt)}</div>'
            if montant_fmt else ""
        )
        return (
            f'<div class="item" data-state="" data-label="{_esc_attr(label)}">'
            '<div class="item-main">'
            f'<div class="item-text">{_esc(label)}</div>{montant_div}'
            '</div>'
            '<div class="controls">'
            '<button class="st" onclick="setState(this,\'fourni\')">Fourni</button>'
            '<button class="st" onclick="setState(this,\'nc\')">Non concerné</button>'
            '<input class="note" placeholder="Précision (facultatif)">'
            '</div></div>'
        )

    blocs = []
    for sec in sections:
        blocs.append(f'<div class="section-title">{_esc(sec["nom"])}</div>')
        for compte in sec.get("comptes", []):
            for l in compte.get("lignes", []):
                bouts = [compte["label"], l.get("date", "")]
                if l.get("libelle"):
                    bouts.append(l["libelle"])
                if l.get("piece"):
                    bouts.append(f'N°{l["piece"]}')
                label = " – ".join([b for b in bouts if b])
                blocs.append(_item_html(label, l.get("montant_fmt", "")))

    if demandes:
        blocs.append('<div class="section-title">AUTRES DEMANDES</div>')
        for d in demandes:
            blocs.append(_item_html(d))

    items_html = "\n".join(blocs)

    client = (client or "").strip()
    client_ligne = f"Dossier : {_esc(client)} · " if client else ""
    titre_suffixe = f" - {_esc(client)}" if client else ""
    date_str = datetime.now().strftime("%d/%m/%Y")

    return (
        _CHECKLIST_TEMPLATE
        .replace("__ITEMS__", items_html)
        .replace("__CLIENT_LIGNE__", client_ligne)
        .replace("__TITRE_SUFFIXE__", titre_suffixe)
        .replace("__DATE__", date_str)
        .replace("__CABINET_EMAIL__", _esc_attr(cabinet_email or ""))
        .replace("__CLIENT_JS__", _esc_attr(client).replace("'", "\\'"))
    )


def generer_resultat(
    lignes_selectionnees: List[Dict],
    demandes_libres: Optional[List[str]] = None,
    inclure_libelle: bool = False,
    longueur_libelle: int = 25,
) -> Dict:
    """
    Point d'entrée unique : renvoie à la fois le texte brut, la version HTML
    (email mis en forme) et la structure (pour l'affichage en cartes).
    """
    texte = generer_texte(
        lignes_selectionnees, demandes_libres,
        inclure_libelle=inclure_libelle, longueur_libelle=longueur_libelle,
    )
    structure = construire_structure(
        lignes_selectionnees, demandes_libres,
        inclure_libelle=inclure_libelle, longueur_libelle=longueur_libelle,
    )
    html = generer_html(structure)
    return {"texte": texte, "html": html, "structure": structure}
