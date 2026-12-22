import React, { useState, useMemo } from "react";
import { theme } from "../lib/theme";
import FileDrop from "../components/FileDrop";
import ModuleShell from "../components/ModuleShell";
import { SectionTitle, DateField, smallBtn, primaryBtn, td } from "../components/ui";
import { parseElectrip, downloadElectripCsv } from "../lib/api";

export default function Electrip() {
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState(null); // { lignes, nb_total, date_min, date_max }

  // Sélection : Set des index cochés
  const [selected, setSelected] = useState(new Set());
  // Filtre par plage de dates (ISO yyyy-mm-dd)
  const [dateDebut, setDateDebut] = useState("");
  const [dateFin, setDateFin] = useState("");
  // Solde initial saisi
  const [soldeInitial, setSoldeInitial] = useState("0");

  const pickFile = (f) => {
    if (!f) return;
    if (!f.name.toLowerCase().endsWith(".csv")) {
      setError("Le fichier doit être un CSV.");
      return;
    }
    setError("");
    setData(null);
    setFile(f);
  };

  const onParse = async () => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const d = await parseElectrip(file);
      setData(d);
      setDateDebut(d.date_min || "");
      setDateFin(d.date_max || "");
      // Tout sélectionné par défaut
      setSelected(new Set(d.lignes.map((l) => l.index)));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  // Lignes visibles après filtre par plage de dates
  const lignesFiltrees = useMemo(() => {
    if (!data) return [];
    return data.lignes.filter((l) => {
      if (!l.date_iso) return true; // lignes sans date : toujours visibles
      if (dateDebut && l.date_iso < dateDebut) return false;
      if (dateFin && l.date_iso > dateFin) return false;
      return true;
    });
  }, [data, dateDebut, dateFin]);

  // Lignes réellement exportées : visibles ET cochées
  const indicesExportes = useMemo(
    () => lignesFiltrees.filter((l) => selected.has(l.index)).map((l) => l.index),
    [lignesFiltrees, selected]
  );

  // Calcul du solde en direct
  const soldeCalc = useMemo(() => {
    const init = parseFloat((soldeInitial || "0").replace(",", ".")) || 0;
    const lignesExp = lignesFiltrees.filter((l) => selected.has(l.index));
    const somme = lignesExp.reduce((acc, l) => acc + (l.montant_num || 0), 0);
    return {
      init,
      somme: Math.round(somme * 100) / 100,
      final: Math.round((init + somme) * 100) / 100,
      nb: lignesExp.length,
    };
  }, [soldeInitial, lignesFiltrees, selected]);

  const toggle = (index) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const checkAllVisible = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      lignesFiltrees.forEach((l) => next.add(l.index));
      return next;
    });
  };

  const uncheckAllVisible = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      lignesFiltrees.forEach((l) => next.delete(l.index));
      return next;
    });
  };

  const onDownload = async () => {
    if (indicesExportes.length === 0) return;
    setBusy(true);
    setError("");
    try {
      const blob = await downloadElectripCsv(file, indicesExportes);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "electrip_retraite.csv";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setFile(null);
    setData(null);
    setSelected(new Set());
    setError("");
    setSoldeInitial("0");
  };

  const fmt = (n) =>
    n == null
      ? ""
      : n.toLocaleString("fr-FR", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });

  return (
    <ModuleShell
      titre="Retraitement CSV bancaire"
      intro="Déposez l'export CSV. Sélectionnez les lignes par période et une à une, vérifiez le solde, puis téléchargez le CSV retraité (séparateur ;)."
      largeur={960}
      onReset={(file || data) ? reset : null}
    >
        <FileDrop file={file} accept=".csv,text/csv" invite="Glissez votre export CSV ici" onFile={pickFile} />

        {error && (
          <div
            style={{
              marginTop: 18,
              padding: "12px 16px",
              borderRadius: theme.radius,
              background: theme.redSoft,
              border: `1px solid ${theme.red}`,
              color: theme.red,
              fontSize: 14,
            }}
          >
            {error}
          </div>
        )}

        {/* Bouton charger */}
        {file && !data && (
          <button onClick={onParse} disabled={busy} style={primaryBtn(busy, { marginTop: 20 })}>
            {busy ? "Lecture du CSV…" : "Charger le fichier"}
          </button>
        )}

        {/* Zone de travail */}
        {data && (
          <div style={{ marginTop: 28 }}>
            {/* Filtre par dates */}
            <SectionTitle n="1" title="Filtrer par plage de dates" />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <DateField label="Date de début" value={dateDebut} onChange={setDateDebut} />
              <DateField label="Date de fin" value={dateFin} onChange={setDateFin} />
            </div>
            <div style={{ fontSize: 12.5, color: theme.textDim, marginTop: 8 }}>
              {lignesFiltrees.length} ligne(s) dans la plage · {data.nb_total} au total
            </div>

            {/* Sélection */}
            <div style={{ marginTop: 28 }}>
              <SectionTitle n="2" title="Sélectionner les lignes à exporter" />
              <div style={{ display: "flex", gap: 10, marginBottom: 14 }}>
                <button onClick={checkAllVisible} style={smallBtn({ padding: "7px 12px", fontSize: 12.5 })}>
                  ☑ Tout cocher
                </button>
                <button onClick={uncheckAllVisible} style={smallBtn({ padding: "7px 12px", fontSize: 12.5 })}>
                  ☐ Tout décocher
                </button>
                <div
                  style={{
                    marginLeft: "auto",
                    fontSize: 13,
                    color: theme.accentText,
                    fontWeight: 600,
                    alignSelf: "center",
                  }}
                >
                  {indicesExportes.length} sélectionnée(s)
                </div>
              </div>

              <div
                style={{
                  border: `1px solid ${theme.border}`,
                  borderRadius: theme.radius,
                  overflow: "hidden",
                }}
              >
                <div style={{ maxHeight: 380, overflowY: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                    <thead>
                      <tr>
                        {["", "Date", "Libellé", "Montant"].map((h, i) => (
                          <th
                            key={i}
                            style={{
                              textAlign: i === 3 ? "right" : "left",
                              padding: "10px 12px",
                              position: "sticky",
                              top: 0,
                              background: theme.surface,
                              color: theme.textDim,
                              fontWeight: 600,
                              fontSize: 11.5,
                              textTransform: "uppercase",
                              letterSpacing: "0.5px",
                              borderBottom: `1px solid ${theme.border}`,
                              width: i === 0 ? 44 : undefined,
                            }}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {lignesFiltrees.map((l) => {
                        const checked = selected.has(l.index);
                        return (
                          <tr
                            key={l.index}
                            onClick={() => toggle(l.index)}
                            style={{
                              cursor: "pointer",
                              background: checked ? theme.accentSoft : "transparent",
                            }}
                          >
                            <td style={td()}>
                              <span
                                style={{
                                  display: "inline-flex",
                                  width: 18,
                                  height: 18,
                                  borderRadius: theme.radius,
                                  border: `1.5px solid ${
                                    checked ? theme.accent : theme.borderStrong
                                  }`,
                                  background: checked ? theme.accent : "transparent",
                                  color: theme.ink,
                                  alignItems: "center",
                                  justifyContent: "center",
                                  fontSize: 12,
                                  fontWeight: 800,
                                }}
                              >
                                {checked ? "✓" : ""}
                              </span>
                            </td>
                            <td style={td()}>{l.date}</td>
                            <td style={{ ...td(), color: theme.textMuted }}>{l.lib}</td>
                            <td
                              style={{
                                ...td(),
                                textAlign: "right",
                                color: l.montant_num < 0 ? theme.red : theme.accentText,
                                fontVariantNumeric: "tabular-nums",
                              }}
                            >
                              {l.montant}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Vérification du solde */}
            <div style={{ marginTop: 28 }}>
              <SectionTitle n="3" title="Vérification du solde" />
              <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 16 }}>
                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: 12,
                      color: theme.textDim,
                      marginBottom: 6,
                    }}
                  >
                    Solde initial en compta (€)
                  </label>
                  <input
                    value={soldeInitial}
                    onChange={(e) => setSoldeInitial(e.target.value)}
                    style={{
                      width: "100%",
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
                </div>
                <div
                  style={{
                    padding: "14px 18px",
                    borderRadius: theme.radius,
                    background: theme.surfaceSoft,
                    border: `1px solid ${theme.border}`,
                    fontSize: 14,
                    lineHeight: 1.9,
                    color: theme.textMuted,
                  }}
                >
                  Solde initial : <strong style={{ color: theme.text }}>{fmt(soldeCalc.init)} €</strong>
                  <br />+ Somme des {soldeCalc.nb} mouvements sélectionnés :{" "}
                  <strong style={{ color: theme.text }}>{fmt(soldeCalc.somme)} €</strong>
                  <br />={" "}
                  <strong style={{ color: theme.accentText, fontSize: 15 }}>
                    Solde final : {fmt(soldeCalc.final)} €
                  </strong>
                </div>
              </div>
            </div>

            {/* Téléchargement */}
            <div style={{ marginTop: 28 }}>
              <SectionTitle n="4" title="Générer le fichier" />
              {indicesExportes.length === 0 ? (
                <div
                  style={{
                    padding: "12px 16px",
                    borderRadius: theme.radius,
                    background: theme.warnSoft, border: `1px solid ${theme.warn}`, color: theme.warn,
                    fontSize: 14,
                  }}
                >
                  Aucune ligne sélectionnée. Cochez au moins une ligne.
                </div>
              ) : (
                <button onClick={onDownload} disabled={busy} style={primaryBtn(busy, { marginTop: 20 })}>
                  {busy
                    ? "Génération…"
                    : `⬇ Télécharger le CSV (${indicesExportes.length} ligne(s))`}
                </button>
              )}
              <div style={{ fontSize: 12, color: theme.textDim, marginTop: 10 }}>
                Format : valeur_date;Lib;montant_transaction · séparateur point-virgule
              </div>
            </div>
          </div>
        )}
    </ModuleShell>
  );
}
