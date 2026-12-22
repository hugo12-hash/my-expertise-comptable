import React, { useState, useRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { theme } from "../lib/theme";
import AnimatedBackground from "../components/AnimatedBackground";
import { SectionTitle, DateField, navBtn, smallBtn, primaryBtn, td } from "../components/ui";
import { parseElectrip, downloadElectripCsv } from "../lib/api";

export default function Electrip() {
  const navigate = useNavigate();
  const fileRef = useRef(null);
  const [file, setFile] = useState(null);
  const [dragOver, setDragOver] = useState(false);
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
    <div
      style={{
        minHeight: "100vh",
        background: theme.bg,
        fontFamily: theme.font,
        color: theme.text,
      }}
    >
      <AnimatedBackground />
      <div
        style={{
          position: "relative",
          zIndex: 1,
          maxWidth: 960,
          margin: "0 auto",
          padding: "40px 28px 80px",
        }}
      >
        {/* Nav */}
        <div style={{ display: "flex", gap: 14, marginBottom: 36 }}>
          <button onClick={() => navigate("/")} style={navBtn()}>
            ← Accueil
          </button>
          {(file || data) && (
            <button onClick={reset} style={navBtn()}>
              ↻ Réinitialiser
            </button>
          )}
        </div>

        {/* Title */}
        <div style={{ marginBottom: 32 }}>
          <div
            style={{
              fontSize: 11.5,
              letterSpacing: "2px",
              textTransform: "uppercase",
              color: theme.accent,
              marginBottom: 12,
              fontWeight: 600,
            }}
          >
            Module · Banque Electrip
          </div>
          <h1 style={{ fontSize: 30, fontWeight: 700, letterSpacing: "-1px", margin: 0 }}>
            Retraitement CSV bancaire
          </h1>
          <p style={{ color: theme.textMuted, fontSize: 15, marginTop: 12, lineHeight: 1.55 }}>
            Déposez l'export CSV. Sélectionnez les lignes par période et une à une,
            vérifiez le solde, puis téléchargez le CSV retraité (séparateur ;).
          </p>
        </div>

        {/* Drop zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            pickFile(e.dataTransfer.files[0]);
          }}
          onClick={() => fileRef.current?.click()}
          style={{
            border: `1.5px dashed ${dragOver ? theme.accent : "rgba(255,255,255,0.15)"}`,
            borderRadius: 16,
            padding: "44px 24px",
            textAlign: "center",
            cursor: "pointer",
            background: dragOver ? "rgba(255,182,39,0.06)" : "rgba(255,255,255,0.05)",
            backdropFilter: theme.glassBlur,
            WebkitBackdropFilter: theme.glassBlur,
            transition: "all 0.2s",
          }}
        >
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            hidden
            onChange={(e) => pickFile(e.target.files[0])}
          />
          <div style={{ fontSize: 30, marginBottom: 10 }}>⬆</div>
          <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 4 }}>
            {file ? file.name : "Glissez votre CSV ici"}
          </div>
          <div style={{ fontSize: 13, color: theme.textDim }}>
            {file
              ? `${(file.size / 1024).toFixed(1)} Ko · cliquez pour changer`
              : "ou cliquez pour parcourir"}
          </div>
        </div>

        {error && (
          <div
            style={{
              marginTop: 18,
              padding: "12px 16px",
              borderRadius: 10,
              background: "rgba(255,107,107,0.1)",
              border: "1px solid rgba(255,107,107,0.3)",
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
                    color: theme.accent,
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
                  borderRadius: 12,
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
                              background: "#141416",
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
                              background: checked ? "rgba(255,182,39,0.04)" : "transparent",
                            }}
                          >
                            <td style={td()}>
                              <span
                                style={{
                                  display: "inline-flex",
                                  width: 18,
                                  height: 18,
                                  borderRadius: 5,
                                  border: `1.5px solid ${
                                    checked ? theme.accent : "rgba(255,255,255,0.2)"
                                  }`,
                                  background: checked ? theme.accent : "transparent",
                                  color: "#1A1205",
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
                                color: l.montant_num < 0 ? theme.red : theme.green,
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
                      borderRadius: 9,
                      border: `1px solid ${theme.border}`,
                      background: "rgba(0,0,0,0.3)",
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
                    borderRadius: 12,
                    background: "rgba(255,255,255,0.05)",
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
                  <strong style={{ color: theme.accent, fontSize: 15 }}>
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
                    borderRadius: 10,
                    background: "rgba(255,182,39,0.08)",
                    border: "1px solid rgba(255,182,39,0.3)",
                    color: theme.accent,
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
      </div>
    </div>
  );
}
