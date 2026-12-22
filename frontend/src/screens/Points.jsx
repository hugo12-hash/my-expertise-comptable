import React, { useState, useMemo } from "react";
import { theme } from "../lib/theme";
import FileDrop from "../components/FileDrop";
import ModuleShell from "../components/ModuleShell";
import { SectionTitle, DateField, smallBtn, primaryBtn } from "../components/ui";
import { parsePoints, genererPoints, downloadChecklistPoints } from "../lib/api";

const ORDRE_SECTIONS = ["ACHATS", "VENTES", "COMPTE D'ATTENTE"];

export default function Points() {
  const [file, setFile] = useState(null);
  const [showHelp, setShowHelp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);

  // Sélection : Set d'index de lignes cochées
  const [selected, setSelected] = useState(new Set());
  // Comptes dépliés : Set de clés "section||compte"
  const [expanded, setExpanded] = useState(new Set());
  // Filtres
  const [dateDebut, setDateDebut] = useState("");
  const [dateFin, setDateFin] = useState("");
  const [journauxActifs, setJournauxActifs] = useState(new Set());
  // Options libellé
  const [inclureLibelle, setInclureLibelle] = useState(false);
  const [longueurLibelle, setLongueurLibelle] = useState(25);
  // Demandes libres
  const [demandes, setDemandes] = useState([]);
  const [nouvelleDemande, setNouvelleDemande] = useState("");
  // Résultat : objet { texte, html, structure }
  const [result, setResult] = useState(null);
  const [viewMode, setViewMode] = useState("cartes"); // "cartes" | "texte"
  const [copied, setCopied] = useState(false);
  const [copiedHtml, setCopiedHtml] = useState(false);
  const [copiedSection, setCopiedSection] = useState(null);
  // Corrections faites depuis l'aperçu : { [index]: { libelle_ecriture, montant } }
  const [overrides, setOverrides] = useState({});
  // Ligne en cours d'édition dans l'aperçu
  const [editing, setEditing] = useState(null);
  const [editLib, setEditLib] = useState("");
  const [editMnt, setEditMnt] = useState("");
  // Checklist client (option 2)
  const [clientNom, setClientNom] = useState("");
  const [cabinetEmail, setCabinetEmail] = useState("");

  const pickFile = (f) => {
    if (!f) return;
    if (!f.name.toLowerCase().endsWith(".csv")) {
      setError("Le fichier doit être un CSV.");
      return;
    }
    setError("");
    setData(null);
    setResult(null);
    setFile(f);
  };

  const onParse = async () => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const d = await parsePoints(file);
      setData(d);
      setDateDebut(d.date_min || "");
      setDateFin(d.date_max || "");
      setJournauxActifs(new Set(d.journaux));
      // Tout sélectionné par défaut
      setSelected(new Set(d.lignes.map((l) => l.index)));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  // Lignes après filtres (dates + journaux)
  const lignesFiltrees = useMemo(() => {
    if (!data) return [];
    return data.lignes.filter((l) => {
      if (journauxActifs.size > 0 && !journauxActifs.has(l.journal)) return false;
      if (l.date_iso) {
        if (dateDebut && l.date_iso < dateDebut) return false;
        if (dateFin && l.date_iso > dateFin) return false;
      }
      return true;
    });
  }, [data, dateDebut, dateFin, journauxActifs]);

  // Arborescence : section -> compte -> lignes
  const arbre = useMemo(() => {
    const tree = {};
    for (const l of lignesFiltrees) {
      const sec = l.section || "COMPTE D'ATTENTE";
      const compte = l.libelle_compte || l.compte;
      if (!tree[sec]) tree[sec] = {};
      if (!tree[sec][compte]) tree[sec][compte] = [];
      tree[sec][compte].push(l);
    }
    return tree;
  }, [lignesFiltrees]);

  // Lignes sélectionnées ET visibles (pour la génération)
  const lignesExportees = useMemo(
    () => lignesFiltrees.filter((l) => selected.has(l.index)),
    [lignesFiltrees, selected]
  );

  const toggleLine = (index) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(index) ? next.delete(index) : next.add(index);
      return next;
    });
  };

  const toggleCompte = (lignes) => {
    const indices = lignes.map((l) => l.index);
    const allChecked = indices.every((i) => selected.has(i));
    setSelected((prev) => {
      const next = new Set(prev);
      if (allChecked) indices.forEach((i) => next.delete(i));
      else indices.forEach((i) => next.add(i));
      return next;
    });
  };

  const toggleSection = (comptes) => {
    const indices = Object.values(comptes).flat().map((l) => l.index);
    const allChecked = indices.every((i) => selected.has(i));
    setSelected((prev) => {
      const next = new Set(prev);
      if (allChecked) indices.forEach((i) => next.delete(i));
      else indices.forEach((i) => next.add(i));
      return next;
    });
  };

  const toggleExpand = (key) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  };

  const toggleJournal = (j) => {
    setJournauxActifs((prev) => {
      const next = new Set(prev);
      next.has(j) ? next.delete(j) : next.add(j);
      return next;
    });
  };

  const ajouterDemande = () => {
    const v = nouvelleDemande.trim();
    if (!v) return;
    setDemandes((prev) => [...prev, v]);
    setNouvelleDemande("");
  };

  const supprimerDemande = (i) => {
    setDemandes((prev) => prev.filter((_, idx) => idx !== i));
  };

  // Applique une éventuelle correction (libellé / montant) faite dans l'aperçu.
  const appliquerOverride = (l) => {
    const o = overrides[l.index];
    return o ? { ...l, ...o } : l;
  };

  // (Re)génère le résultat à partir d'une liste de lignes explicite.
  const regenerer = async (lignesPayload) => {
    if (lignesPayload.length === 0 && demandes.length === 0) {
      setResult(null);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const d = await genererPoints(lignesPayload, demandes, {
        inclureLibelle,
        longueurLibelle,
      });
      setResult(d);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const onGenerer = () => regenerer(lignesExportees.map(appliquerOverride));

  // Retire une ligne directement depuis l'aperçu (la décoche aussi dans l'arbre).
  const retirerLigne = (index) => {
    const next = new Set(selected);
    next.delete(index);
    setSelected(next);
    if (editing === index) setEditing(null);
    const payload = lignesExportees
      .filter((l) => l.index !== index)
      .map(appliquerOverride);
    regenerer(payload);
  };

  const demarrerEdition = (ligne) => {
    setEditing(ligne.index);
    setEditLib(ligne.libelle || "");
    setEditMnt(
      Math.abs(ligne.montant).toLocaleString("fr-FR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    );
  };

  const enregistrerEdition = (index) => {
    const montantNum =
      parseFloat(String(editMnt).replace(/\s/g, "").replace(",", ".")) || 0;
    const nouvelOverride = {
      ...overrides,
      [index]: { libelle_ecriture: editLib, montant: montantNum },
    };
    setOverrides(nouvelOverride);
    setEditing(null);
    const payload = lignesExportees.map((l) => {
      if (l.index === index) return { ...l, ...nouvelOverride[index] };
      return appliquerOverride(l);
    });
    regenerer(payload);
  };

  // Copie le texte brut (rendu monospace).
  const copier = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.texte);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Impossible de copier automatiquement. Sélectionnez le texte manuellement.");
    }
  };

  // Copie l'email mis en forme (HTML) → collage direct dans Outlook/Gmail.
  const copierHtml = async () => {
    if (!result) return;
    try {
      const item = new ClipboardItem({
        "text/html": new Blob([result.html], { type: "text/html" }),
        "text/plain": new Blob([result.texte], { type: "text/plain" }),
      });
      await navigator.clipboard.write([item]);
      setCopiedHtml(true);
      setTimeout(() => setCopiedHtml(false), 2000);
    } catch {
      setError(
        "Copie du format impossible sur ce navigateur. Utilisez « Copier le texte »."
      );
    }
  };

  // Texte d'une seule section (pour la copie par bloc).
  const sectionToText = (sec) => {
    const lignes = [`--- ${sec.nom} ---`, ""];
    for (const c of sec.comptes) {
      if (c.lignes.length === 1) {
        const l = c.lignes[0];
        const lib = l.libelle ? ` – ${l.libelle}` : "";
        const piece = l.piece ? ` – N°${l.piece}` : "";
        lignes.push(`• ${c.label} : ${l.date}${lib}${piece} : ${l.montant_fmt}`);
      } else {
        lignes.push(`• ${c.label} :`);
        for (const l of c.lignes) {
          const lib = l.libelle ? ` – ${l.libelle}` : "";
          const piece = l.piece ? ` – N°${l.piece}` : "";
          lignes.push(`    – ${l.date}${lib}${piece} : ${l.montant_fmt}`);
        }
      }
      lignes.push("");
    }
    return lignes.join("\n").trim();
  };

  const copierSection = async (sec) => {
    try {
      await navigator.clipboard.writeText(sectionToText(sec));
      setCopiedSection(sec.nom);
      setTimeout(() => setCopiedSection(null), 2000);
    } catch {
      setError("Impossible de copier cette section.");
    }
  };

  // Télécharge la checklist HTML autonome à joindre au mail client.
  const telechargerChecklist = async () => {
    setBusy(true);
    setError("");
    try {
      const blob = await downloadChecklistPoints(
        lignesExportees.map(appliquerOverride),
        demandes,
        {
          inclureLibelle,
          longueurLibelle,
          client: clientNom,
          cabinetEmail,
        }
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = clientNom
        ? `points_en_suspens_${clientNom.replace(/[^\w-]+/g, "_")}.html`
        : "points_en_suspens.html";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const SECTION_ICONE = { achats: "🛒", ventes: "💶", attente: "⏳" };

  const reset = () => {
    setFile(null);
    setData(null);
    setSelected(new Set());
    setExpanded(new Set());
    setDemandes([]);
    setResult(null);
    setOverrides({});
    setEditing(null);
    setError("");
  };

  const fmtMontant = (m) =>
    `${Math.abs(m)
      .toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

  // Compte le nombre de lignes cochées dans un groupe
  const countChecked = (lignes) => lignes.filter((l) => selected.has(l.index)).length;

  return (
    <ModuleShell
      titre="Justificatifs manquants"
      intro="Déposez l'export comptable. Filtrez, sélectionnez les écritures concernées, ajoutez vos demandes, puis générez la liste à envoyer au client."
      largeur={980}
      onReset={(file || data) ? reset : null}
      aide={
        <button onClick={() => setShowHelp(true)} style={smallBtn()}>Comment exporter les données ?</button>
      }
    >
        <FileDrop file={file} accept=".csv,text/csv" invite="Glissez votre export CSV ici" onFile={pickFile} />

        {error && (
          <div style={{ marginTop: 18, padding: "12px 16px", borderRadius: theme.radius, background: theme.redSoft, border: `1px solid ${theme.red}`, color: theme.red, fontSize: 14 }}>
            {error}
          </div>
        )}

        {file && !data && (
          <button onClick={onParse} disabled={busy} style={primaryBtn(busy, { marginTop: 16 })}>
            {busy ? "Lecture en cours…" : "Charger le fichier"}
          </button>
        )}

        {/* Zone de travail */}
        {data && (
          <div style={{ marginTop: 28 }}>
            {/* Filtres */}
            <SectionTitle n="1" title="Filtres" />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 14 }}>
              <DateField label="Du" value={dateDebut} onChange={setDateDebut} />
              <DateField label="Au" value={dateFin} onChange={setDateFin} />
            </div>
            <div style={{ fontSize: 12, color: theme.textDim, marginBottom: 8 }}>Journaux</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {data.journaux.map((j) => {
                const on = journauxActifs.has(j);
                return (
                  <button
                    key={j}
                    onClick={() => toggleJournal(j)}
                    style={{
                      padding: "7px 14px",
                      borderRadius: theme.radius,
                      border: `1px solid ${on ? theme.accent : theme.border}`,
                      background: on ? theme.accentSoft : "transparent",
                      color: on ? theme.accentText : theme.textDim,
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: "pointer",
                      fontFamily: theme.font,
                    }}
                  >
                    {on ? "✓ " : ""}{j}
                  </button>
                );
              })}
            </div>

            {/* Option : ajouter le libellé */}
            <div style={{ marginTop: 16 }}>
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 9,
                  cursor: "pointer",
                  fontSize: 13.5,
                  color: theme.text,
                  userSelect: "none",
                }}
              >
                <span
                  onClick={() => setInclureLibelle((v) => !v)}
                  style={{
                    width: 19,
                    height: 19,
                    borderRadius: theme.radius,
                    border: `1.5px solid ${inclureLibelle ? theme.accent : theme.borderStrong}`,
                    background: inclureLibelle ? theme.accent : "transparent",
                    color: theme.ink,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 13,
                    fontWeight: 800,
                  }}
                >
                  {inclureLibelle ? "✓" : ""}
                </span>
                Ajouter le libellé des opérations
              </label>

              {inclureLibelle && (
                <div
                  style={{
                    marginTop: 12,
                    display: "flex",
                    alignItems: "center",
                    gap: 14,
                    padding: "12px 16px",
                    borderRadius: theme.radius,
                    background: theme.surfaceSoft,
                    border: `1px solid ${theme.border}`,
                    maxWidth: 420,
                  }}
                >
                  <span style={{ fontSize: 12.5, color: theme.textDim, whiteSpace: "nowrap" }}>
                    Longueur
                  </span>
                  <input
                    type="range"
                    min={10}
                    max={60}
                    step={1}
                    value={longueurLibelle}
                    onChange={(e) => setLongueurLibelle(Number(e.target.value))}
                    style={{ flex: 1, accentColor: theme.accent }}
                  />
                  <span
                    style={{
                      fontSize: 13,
                      fontWeight: 600,
                      color: theme.accentText,
                      minWidth: 64,
                      textAlign: "right",
                    }}
                  >
                    {longueurLibelle} car.
                  </span>
                </div>
              )}
            </div>

            {/* Arborescence */}
            <div style={{ marginTop: 28 }}>
              <SectionTitle n="2" title="Sélectionner les écritures" />
              <div style={{ fontSize: 12.5, color: theme.textDim, marginBottom: 14 }}>
                {lignesExportees.length} ligne(s) sélectionnée(s) sur {lignesFiltrees.length} affichée(s)
              </div>

              {ORDRE_SECTIONS.filter((s) => arbre[s]).map((sec) => {
                const comptes = arbre[sec];
                const allLines = Object.values(comptes).flat();
                const checkedCount = countChecked(allLines);
                const secChecked = checkedCount === allLines.length && allLines.length > 0;
                const secPartial = checkedCount > 0 && !secChecked;
                return (
                  <div key={sec} style={{ marginBottom: 18 }}>
                    {/* Section header */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        padding: "10px 14px",
                        borderRadius: theme.radius,
                        background: theme.accentSoft,
                        border: `1px solid ${theme.accent}`,
                      }}
                    >
                      <CheckBox
                        checked={secChecked}
                        partial={secPartial}
                        onClick={() => toggleSection(comptes)}
                      />
                      <span style={{ fontSize: 13.5, fontWeight: 700, letterSpacing: "0.5px", color: theme.accentText }}>
                        {sec}
                      </span>
                      <span style={{ fontSize: 12, color: theme.textDim, marginLeft: "auto" }}>
                        {checkedCount}/{allLines.length}
                      </span>
                    </div>

                    {/* Comptes */}
                    <div style={{ marginTop: 6, paddingLeft: 8 }}>
                      {Object.keys(comptes).sort().map((compte) => {
                        const lignes = comptes[compte];
                        const key = `${sec}||${compte}`;
                        const isExp = expanded.has(key);
                        const cChecked = countChecked(lignes);
                        const compteChecked = cChecked === lignes.length;
                        const comptePartial = cChecked > 0 && !compteChecked;
                        return (
                          <div key={key} style={{ marginBottom: 4 }}>
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 10,
                                padding: "8px 12px",
                                borderRadius: theme.radius,
                                background: theme.surfaceSoft,
                                border: `1px solid ${theme.border}`,
                              }}
                            >
                              <CheckBox
                                checked={compteChecked}
                                partial={comptePartial}
                                onClick={() => toggleCompte(lignes)}
                              />
                              <span
                                onClick={() => toggleExpand(key)}
                                style={{ fontSize: 13.5, fontWeight: 600, cursor: "pointer", flex: 1 }}
                              >
                                {compte}
                              </span>
                              <span style={{ fontSize: 11.5, color: theme.textDim }}>
                                {cChecked}/{lignes.length}
                              </span>
                              <span
                                onClick={() => toggleExpand(key)}
                                style={{ cursor: "pointer", color: theme.textDim, fontSize: 12, width: 16, textAlign: "center", transform: isExp ? "rotate(90deg)" : "none", transition: "transform 0.15s" }}
                              >
                                ▶
                              </span>
                            </div>

                            {/* Lignes */}
                            {isExp && (
                              <div style={{ paddingLeft: 32, marginTop: 2 }}>
                                {lignes
                                  .slice()
                                  .sort((a, b) => (a.date_iso || "").localeCompare(b.date_iso || ""))
                                  .map((l) => {
                                    const on = selected.has(l.index);
                                    return (
                                      <div
                                        key={l.index}
                                        onClick={() => toggleLine(l.index)}
                                        style={{
                                          display: "flex",
                                          alignItems: "center",
                                          gap: 10,
                                          padding: "6px 12px",
                                          borderRadius: theme.radius,
                                          cursor: "pointer",
                                          background: on ? theme.accentSoft : "transparent",
                                          fontSize: 13,
                                        }}
                                      >
                                        <CheckBox checked={on} onClick={() => toggleLine(l.index)} small />
                                        <span style={{ color: theme.textMuted, width: 88, flexShrink: 0 }}>{l.date}</span>
                                        <span style={{ color: theme.textDim, fontSize: 11, width: 32, flexShrink: 0 }}>{l.journal}</span>
                                        <span
                                          title={l.libelle_ecriture}
                                          style={{
                                            color: theme.textDim,
                                            fontSize: 12,
                                            flex: 1,
                                            overflow: "hidden",
                                            textOverflow: "ellipsis",
                                            whiteSpace: "nowrap",
                                            minWidth: 0,
                                          }}
                                        >
                                          {l.libelle_ecriture || "—"}
                                        </span>
                                        <span
                                          style={{
                                            marginLeft: 8,
                                            flexShrink: 0,
                                            fontVariantNumeric: "tabular-nums",
                                            color: theme.text,
                                          }}
                                        >
                                          {fmtMontant(l.montant)}
                                        </span>
                                      </div>
                                    );
                                  })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Demandes libres */}
            <div style={{ marginTop: 28 }}>
              <SectionTitle n="3" title="Demandes supplémentaires" />
              <div style={{ display: "flex", gap: 10 }}>
                <input
                  value={nouvelleDemande}
                  onChange={(e) => setNouvelleDemande(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && ajouterDemande()}
                  placeholder="Ex : Facture FREE de janvier"
                  style={{
                    flex: 1,
                    padding: "10px 12px",
                    borderRadius: theme.radius,
                    border: `1px solid ${theme.border}`,
                    background: theme.surface,
                    color: theme.text,
                    fontSize: 14,
                    outline: "none",
                    fontFamily: theme.font,
                  }}
                />
                <button onClick={ajouterDemande} style={smallBtn({ padding: "9px 14px" })}>+ Ajouter</button>
              </div>
              {demandes.length > 0 && (
                <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 6 }}>
                  {demandes.map((d, i) => (
                    <div
                      key={i}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        padding: "8px 12px",
                        borderRadius: theme.radius,
                        background: theme.surfaceSoft,
                        border: `1px solid ${theme.border}`,
                        fontSize: 13.5,
                      }}
                    >
                      <span style={{ flex: 1, color: theme.textMuted }}>{d}</span>
                      <span
                        onClick={() => supprimerDemande(i)}
                        style={{ cursor: "pointer", color: theme.red, fontSize: 16 }}
                      >
                        ×
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Génération */}
            <div style={{ marginTop: 28 }}>
              <SectionTitle n="4" title="Générer la liste" />
              <button onClick={onGenerer} disabled={busy} style={primaryBtn(busy, { marginTop: 16 })}>
                {busy ? "Génération…" : "Générer les points en suspens"}
              </button>
            </div>

            {/* Résultat */}
            {result && (
              <div style={{ marginTop: 24 }}>
                <style>{`
                  .psl-row .psl-act { opacity: 0; transition: opacity .15s; }
                  .psl-row:hover .psl-act { opacity: 1; }
                  .psl-row:hover { background: ${theme.accentSoft}; }
                `}</style>

                {/* Barre d'actions */}
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 14, fontWeight: 600 }}>Aperçu</span>

                  {/* Bascule Cartes / Texte brut */}
                  <div style={{ display: "flex", gap: 2, padding: 3, borderRadius: theme.radius, background: theme.surfaceSoft, border: `1px solid ${theme.border}` }}>
                    {[["cartes", "Cartes"], ["texte", "Texte brut"]].map(([mode, label]) => (
                      <button
                        key={mode}
                        onClick={() => setViewMode(mode)}
                        style={{
                          padding: "5px 12px",
                          borderRadius: theme.radius,
                          border: "none",
                          background: viewMode === mode ? theme.accentSoft : "transparent",
                          color: viewMode === mode ? theme.accentText : theme.textDim,
                          fontSize: 12.5,
                          fontWeight: 600,
                          cursor: "pointer",
                          fontFamily: theme.font,
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div style={{ display: "flex", gap: 8, marginLeft: "auto" }}>
                    <button onClick={copier} style={smallBtn({ padding: "9px 14px" })}>
                      {copied ? "✓ Copié" : "Copier le texte"}
                    </button>
                    <button
                      onClick={copierHtml}
                      style={{
                        ...smallBtn({ padding: "9px 14px" }),
                        border: "none",
                        background: theme.ink,
                        color: theme.onInk,
                        fontWeight: 700,
                      }}
                    >
                      {copiedHtml ? "✓ Copié" : "Copier l'email mis en forme"}
                    </button>
                  </div>
                </div>

                {/* Vue Cartes */}
                {viewMode === "cartes" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {result.structure.sections.map((sec) => (
                      <React.Fragment key={sec.nom}>
                        {/* Bandeau de section */}
                        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 14px", borderRadius: theme.radius, background: theme.accentSoft, border: `1px solid ${theme.accent}`, marginTop: 6 }}>
                          <span aria-hidden="true">{SECTION_ICONE[sec.icone] || ""}</span>
                          <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: "0.4px", color: theme.accentText }}>
                            {sec.nom}
                          </span>
                          <span
                            onClick={() => copierSection(sec)}
                            title="Copier cette section"
                            style={{ marginLeft: "auto", fontSize: 12, color: theme.textDim, cursor: "pointer" }}
                          >
                            {copiedSection === sec.nom ? "✓ Copié" : "⧉ Copier"}
                          </span>
                        </div>

                        {/* Comptes */}
                        {sec.comptes.map((compte) => (
                          <div key={compte.label} style={{ borderRadius: theme.radius, background: theme.surface, border: `1px solid ${theme.border}`, overflow: "hidden" }}>
                            {compte.lignes.length > 1 && (
                              <div style={{ padding: "10px 14px 4px", fontSize: 13, fontWeight: 600 }}>
                                {compte.label}
                              </div>
                            )}
                            {compte.lignes.map((l, i) => (
                              <div
                                key={l.index}
                                className="psl-row"
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 12,
                                  padding: "9px 14px",
                                  fontSize: 13,
                                  borderTop: i > 0 ? `1px solid ${theme.border}` : "none",
                                }}
                              >
                                {editing === l.index ? (
                                  <div style={{ display: "flex", alignItems: "center", gap: 8, flex: 1, flexWrap: "wrap" }}>
                                    <input
                                      value={editLib}
                                      onChange={(e) => setEditLib(e.target.value)}
                                      placeholder="Libellé"
                                      style={editInput(1)}
                                    />
                                    <input
                                      value={editMnt}
                                      onChange={(e) => setEditMnt(e.target.value)}
                                      placeholder="Montant"
                                      style={editInput(0, 110)}
                                    />
                                    <button onClick={() => enregistrerEdition(l.index)} style={miniBtn(true)}>OK</button>
                                    <button onClick={() => setEditing(null)} style={miniBtn(false)}>Annuler</button>
                                  </div>
                                ) : (
                                  <>
                                    {compte.lignes.length === 1 && (
                                      <span style={{ fontWeight: 600, flexShrink: 0 }}>{compte.label}</span>
                                    )}
                                    <span style={{ color: theme.textMuted, width: 84, flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>{l.date}</span>
                                    {l.libelle && (
                                      <span title={l.libelle} style={{ color: theme.textDim, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                        {l.libelle}
                                      </span>
                                    )}
                                    {l.piece && (
                                      <span style={{ fontSize: 11, padding: "2px 7px", borderRadius: theme.radius, background: theme.accentSoft, color: theme.accentText, flexShrink: 0 }}>
                                        N°{l.piece}
                                      </span>
                                    )}
                                    <span className="psl-act" style={{ display: "flex", gap: 10, marginLeft: l.libelle ? 0 : "auto", flexShrink: 0 }}>
                                      <span onClick={() => demarrerEdition(l)} title="Éditer" style={{ cursor: "pointer", color: theme.textDim }}>✎</span>
                                      <span onClick={() => retirerLigne(l.index)} title="Retirer" style={{ cursor: "pointer", color: theme.red }}>×</span>
                                    </span>
                                    <span style={{ marginLeft: 8, flexShrink: 0, fontVariantNumeric: "tabular-nums", color: theme.text, minWidth: 92, textAlign: "right" }}>
                                      {l.montant_fmt}
                                    </span>
                                  </>
                                )}
                              </div>
                            ))}
                          </div>
                        ))}
                      </React.Fragment>
                    ))}

                    {/* Autres demandes */}
                    {result.structure.demandes.length > 0 && (
                      <>
                        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 14px", borderRadius: theme.radius, background: theme.surfaceSoft, border: `1px solid ${theme.borderStrong}`, marginTop: 6 }}>
                          <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: "0.4px", color: theme.textMuted }}>
                            AUTRES DEMANDES
                          </span>
                        </div>
                        {result.structure.demandes.map((d, i) => (
                          <div key={i} style={{ borderRadius: theme.radius, background: theme.surface, border: `1px solid ${theme.border}`, padding: "11px 14px", fontSize: 13, color: theme.textMuted }}>
                            {d}
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                )}

                {/* Vue Texte brut */}
                {viewMode === "texte" && (
                  <textarea
                    value={result.texte}
                    readOnly
                    style={{
                      width: "100%",
                      minHeight: 320,
                      padding: "16px",
                      borderRadius: theme.radius,
                      border: `1px solid ${theme.border}`,
                      background: theme.surface,
                      color: theme.text,
                      fontSize: 13.5,
                      fontFamily: "ui-monospace, monospace",
                      lineHeight: 1.6,
                      outline: "none",
                      resize: "vertical",
                    }}
                  />
                )}

                {/* Checklist interactive à joindre au mail */}
                <div
                  style={{
                    marginTop: 22,
                    padding: "16px 18px",
                    borderRadius: theme.radius,
                    background: theme.surface,
                    border: `1px solid ${theme.border}`,
                  }}
                >
                  <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 4 }}>
                    Checklist interactive (à joindre au mail)
                  </div>
                  <div style={{ fontSize: 12.5, color: theme.textDim, marginBottom: 14, lineHeight: 1.5 }}>
                    Un fichier HTML que le client ouvre : il coche « Fourni / Non concerné »,
                    ajoute des notes, puis prépare sa réponse par email.
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 14 }}>
                    <div>
                      <label style={{ display: "block", fontSize: 12, color: theme.textDim, marginBottom: 6 }}>
                        Nom du dossier (facultatif)
                      </label>
                      <input
                        value={clientNom}
                        onChange={(e) => setClientNom(e.target.value)}
                        placeholder="Ex : Dupont SARL"
                        style={editInput(0, "100%")}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: 12, color: theme.textDim, marginBottom: 6 }}>
                        Email du cabinet (réponse du client)
                      </label>
                      <input
                        value={cabinetEmail}
                        onChange={(e) => setCabinetEmail(e.target.value)}
                        placeholder="compta@cabinet.fr"
                        style={editInput(0, "100%")}
                      />
                    </div>
                  </div>
                  <button onClick={telechargerChecklist} disabled={busy} style={smallBtn({ padding: "9px 14px" })}>
                    {busy ? "Génération…" : "⬇ Télécharger la checklist (.html)"}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      {/* Modale : aide à l'export */}
      {showHelp && (
        <div
          onClick={() => setShowHelp(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 50,
            background: theme.overlay,
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "center",
            padding: "40px 20px",
            overflowY: "auto",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: 640,
              width: "100%",
              borderRadius: theme.radius,
              background: theme.surface,
              border: `1px solid ${theme.borderStrong}`,
              boxShadow: theme.shadow,
              overflow: "hidden",
            }}
          >
            {/* En-tête */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "18px 22px",
                borderBottom: `1px solid ${theme.border}`,
              }}
            >
              <span style={{ fontSize: 16, fontWeight: 700 }}>
                Comment exporter les données depuis ACD
              </span>
              <span
                onClick={() => setShowHelp(false)}
                style={{
                  cursor: "pointer",
                  fontSize: 22,
                  color: theme.textDim,
                  lineHeight: 1,
                  padding: "0 4px",
                }}
              >
                ×
              </span>
            </div>

            {/* Corps */}
            <div style={{ padding: "22px" }}>
              <ol
                style={{
                  margin: 0,
                  paddingLeft: 0,
                  listStyle: "none",
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                }}
              >
                {[
                  <>Ouvrez le logiciel <strong>ACD</strong></>,
                  <>Menu <strong>Outils</strong></>,
                  <><strong>Exportation</strong></>,
                  <><strong>Grand Livre ASCII</strong></>,
                  <>Recopiez les paramétrages de la capture ci-dessous</>,
                  <>Cliquez sur <strong>OK</strong></>,
                ].map((etape, i) => (
                  <li key={i} style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                    <span
                      style={{
                        flexShrink: 0,
                        width: 24,
                        height: 24,
                        borderRadius: theme.radius,
                        background: theme.accentSoft,
                        border: `1px solid ${theme.accent}`,
                        color: theme.accentText,
                        fontSize: 12.5,
                        fontWeight: 700,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {i + 1}
                    </span>
                    <span style={{ fontSize: 14.5, color: theme.text, lineHeight: 1.5, paddingTop: 1 }}>
                      {etape}
                    </span>
                  </li>
                ))}
              </ol>

              {/* Capture */}
              <div
                style={{
                  marginTop: 20,
                  borderRadius: theme.radius,
                  overflow: "hidden",
                  border: `1px solid ${theme.border}`,
                }}
              >
                <img
                  src="/export-acd.png"
                  alt="Paramétrages de l'export grand-livre ACD"
                  style={{ width: "100%", display: "block" }}
                />
              </div>
              <p style={{ fontSize: 12.5, color: theme.textDim, marginTop: 10, lineHeight: 1.5 }}>
                Points clés : tous les journaux, Clients (C), Fournisseurs (F),
                Généraux 471… · période souhaitée · « Sans les écritures lettrées »
                · délimiteur « Point-virgule ».
              </p>

              <button
                onClick={() => setShowHelp(false)}
                style={{
                  marginTop: 20,
                  width: "100%",
                  padding: "12px",
                  borderRadius: theme.radius,
                  border: "none",
                  background: theme.ink,
                  color: theme.onInk,
                  fontWeight: 700,
                  fontSize: 14,
                  cursor: "pointer",
                  fontFamily: theme.font,
                }}
              >
                J'ai compris
              </button>
            </div>
          </div>
        </div>
      )}
    </ModuleShell>
  );
}

function CheckBox({ checked, partial, onClick, small }) {
  const size = small ? 16 : 19;
  return (
    <span
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      style={{
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: theme.radius,
        border: `1.5px solid ${checked || partial ? theme.accent : theme.borderStrong}`,
        background: checked ? theme.accent : partial ? theme.accentSoft : "transparent",
        color: theme.ink,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: small ? 11 : 13,
        fontWeight: 800,
        cursor: "pointer",
      }}
    >
      {checked ? "✓" : partial ? "–" : ""}
    </span>
  );
}

function editInput(flex, width) {
  return {
    flex: flex ? 1 : "none",
    width: width || "auto",
    minWidth: flex ? 120 : undefined,
    padding: "6px 10px",
    borderRadius: theme.radius,
    border: `1px solid ${theme.borderStrong}`,
    background: theme.surface,
    color: theme.text,
    fontSize: 13,
    outline: "none",
    fontFamily: theme.font,
  };
}

function miniBtn(primary) {
  return {
    padding: "6px 11px",
    borderRadius: theme.radius,
    border: primary ? "none" : `1px solid ${theme.border}`,
    background: primary ? theme.accent : theme.surfaceSoft,
    color: primary ? theme.ink : theme.textMuted,
    fontSize: 12.5,
    fontWeight: 600,
    cursor: "pointer",
    fontFamily: theme.font,
    whiteSpace: "nowrap",
  };
}
