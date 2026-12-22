import React, { useState } from "react";
import { theme } from "../lib/theme";
import FileDrop from "../components/FileDrop";
import ModuleShell from "../components/ModuleShell";
import { primaryBtn, td } from "../components/ui";
import { extractReleves, downloadRelevesExcel } from "../lib/api";

export default function Releves() {
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [compteBanque, setCompteBanque] = useState("51200000");
  const [compteContrepartie, setCompteContrepartie] = useState("47100000");
  const [forceAi, setForceAi] = useState(false);
  const [forceImage, setForceImage] = useState(false);
  const [geminiKey, setGeminiKey] = useState("");

  const pickFile = (f) => {
    if (!f) return;
    if (!f.name.toLowerCase().endsWith(".pdf")) {
      setError("Le fichier doit être un PDF.");
      return;
    }
    setError("");
    setResult(null);
    setFile(f);
  };

  const onExtract = async () => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const data = await extractReleves(file, { forceAi, forceImage, geminiKey });
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const onDownload = async () => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const blob = await downloadRelevesExcel(
        file,
        compteBanque,
        compteContrepartie,
        { forceAi, forceImage, geminiKey }
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "ecritures_banque.xlsx";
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
    setResult(null);
    setError("");
  };

  return (
    <ModuleShell
      titre="Relevé bancaire → Excel comptable"
      intro="Déposez un PDF. L'outil détecte la banque, extrait les lignes et génère un Excel avec contrepartie 471."
      largeur={880}
      onReset={(file || result) ? reset : null}
    >
        <FileDrop file={file} accept=".pdf,application/pdf" invite="Glissez votre relevé PDF ici" onFile={pickFile} />

        {/* Options */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 14,
            marginTop: 18,
          }}
        >
          <Field
            label="Compte banque (512)"
            value={compteBanque}
            onChange={setCompteBanque}
          />
          <Field
            label="Compte contrepartie (471)"
            value={compteContrepartie}
            onChange={setCompteContrepartie}
          />
        </div>

        {/* Options d'extraction avancées (IA / OCR) */}
        <div
          style={{
            marginTop: 18,
            padding: "16px 18px",
            borderRadius: theme.radius,
            background: theme.surfaceSoft,
            border: `1px solid ${theme.border}`,
          }}
        >
          <div
            style={{
              fontSize: 12.5,
              fontWeight: 600,
              color: theme.textMuted,
              marginBottom: 12,
            }}
          >
            Options d'extraction
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 18 }}>
            <Checkbox
              label="Forcer l'IA (Gemini)"
              checked={forceAi}
              onChange={setForceAi}
            />
            <Checkbox
              label="Forcer OCR / image"
              checked={forceImage}
              onChange={setForceImage}
            />
          </div>
          <div
            style={{
              fontSize: 12,
              color: theme.textDim,
              marginTop: 10,
              lineHeight: 1.5,
            }}
          >
            {forceAi && forceImage
              ? "L'IA recevra les pages converties en images (PDF natif aplati)."
              : forceAi
              ? "L'IA Gemini lira le PDF brut."
              : forceImage
              ? "Le PDF sera aplati en image puis lu par OCR (Tesseract)."
              : "Par défaut : extraction rapide par positions, bascule automatique si nécessaire."}
          </div>

          {forceAi && (
            <div style={{ marginTop: 14 }}>
              <Field
                label="Clé API Gemini (laisser vide pour utiliser celle du serveur)"
                value={geminiKey}
                onChange={setGeminiKey}
                placeholder="AIza…"
                type="password"
              />
            </div>
          )}
        </div>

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

        {/* Action: extract */}
        {file && !result && (
          <button
            onClick={onExtract}
            disabled={busy}
            style={primaryBtn(busy, { marginTop: 24, padding: "14px" })}
          >
            {busy ? "Extraction en cours…" : "Lancer l'extraction"}
          </button>
        )}

        {/* Results */}
        {result && (
          <Results
            result={result}
            onDownload={onDownload}
            busy={busy}
          />
        )}
    </ModuleShell>
  );
}

function Results({ result, onDownload, busy }) {
  const { transactions, metadata, totaux, verification } = result;
  const fmt = (n) =>
    n == null
      ? ""
      : n.toLocaleString("fr-FR", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });

  return (
    <div style={{ marginTop: 28 }}>
      {/* Summary banner */}
      <div
        style={{
          padding: "14px 18px",
          borderRadius: theme.radius,
          background: theme.accentSoft,
          border: `1px solid ${theme.accent}`,
          color: theme.accentText,
          fontSize: 14,
          marginBottom: 20,
        }}
      >
        ✓ <strong>{totaux.nb} transactions extraites</strong> · Banque :{" "}
        {metadata.banque_detectee || "non détectée"}
        {metadata.method ? ` · Méthode : ${metadata.method}` : ""}
      </div>

      {/* Vérification du solde (si disponible) */}
      {verification && Object.keys(verification).length > 0 && (
        <div
          style={{
            padding: "14px 18px",
            borderRadius: theme.radius,
            background: verification.solde_ok
              ? theme.accentSoft
              : theme.warnSoft,
            border: `1px solid ${
              verification.solde_ok
                ? theme.accent
                : theme.warn
            }`,
            fontSize: 13.5,
            marginBottom: 20,
            color: theme.textMuted,
            lineHeight: 1.7,
          }}
        >
          <div
            style={{
              fontWeight: 600,
              color: verification.solde_ok ? theme.accentText : theme.accent,
              marginBottom: 6,
            }}
          >
            {verification.solde_ok
              ? "✓ Vérification du solde : cohérent"
              : "⚠ Vérification du solde : écart détecté"}
          </div>
          Écart débit : {fmt(verification.ecart_debit)} € · Écart crédit :{" "}
          {fmt(verification.ecart_credit)} €
          {verification.nouveau_solde_calcule != null && (
            <>
              <br />
              Nouveau solde calculé : {fmt(verification.nouveau_solde_calcule)} €
              {verification.nouveau_solde_releve != null &&
                ` · sur le relevé : ${fmt(verification.nouveau_solde_releve)} €`}
            </>
          )}
        </div>
      )}

      {/* Totals */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 14,
          marginBottom: 24,
        }}
      >
        <Stat label="Total débits" value={`${fmt(totaux.debit)} €`} />
        <Stat label="Total crédits" value={`${fmt(totaux.credit)} €`} />
      </div>

      {/* Preview table */}
      <div
        style={{
          border: `1px solid ${theme.border}`,
          borderRadius: theme.radius,
          overflow: "hidden",
          marginBottom: 24,
        }}
      >
        <div
          style={{
            maxHeight: 320,
            overflowY: "auto",
          }}
        >
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontSize: 13,
            }}
          >
            <thead>
              <tr>
                {["Date", "Libellé", "Débit", "Crédit"].map((h, i) => (
                  <th
                    key={h}
                    style={{
                      textAlign: i >= 2 ? "right" : "left",
                      padding: "10px 14px",
                      position: "sticky",
                      top: 0,
                      background: theme.surface,
                      color: theme.textDim,
                      fontWeight: 600,
                      fontSize: 11.5,
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                      borderBottom: `1px solid ${theme.border}`,
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {transactions.map((t, i) => (
                <tr key={i}>
                  <td style={td({ padding: "9px 14px", color: theme.text })}>{t.date}</td>
                  <td style={{ ...td({ padding: "9px 14px", color: theme.text }), color: theme.textMuted }}>
                    {t.libelle}
                  </td>
                  <td style={{ ...td({ padding: "9px 14px", color: theme.text }), textAlign: "right" }}>
                    {t.debit ? fmt(t.debit) : ""}
                  </td>
                  <td style={{ ...td({ padding: "9px 14px", color: theme.text }), textAlign: "right" }}>
                    {t.credit ? fmt(t.credit) : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <button onClick={onDownload} disabled={busy} style={primaryBtn(busy, { marginTop: 24, padding: "14px" })}>
        {busy ? "Génération…" : "⬇ Télécharger l'Excel comptable"}
      </button>
    </div>
  );
}

// ── Small UI helpers ──
function Field({ label, value, onChange, placeholder = "", type = "text" }) {
  return (
    <div>
      <label
        style={{
          display: "block",
          fontSize: 12,
          color: theme.textDim,
          marginBottom: 6,
        }}
      >
        {label}
      </label>
      <input
        value={value}
        type={type}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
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
  );
}

function Checkbox({ label, checked, onChange }) {
  return (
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
        onClick={() => onChange(!checked)}
        style={{
          width: 20,
          height: 20,
          borderRadius: theme.radius,
          border: `1.5px solid ${checked ? theme.accent : theme.borderStrong}`,
          background: checked ? theme.accent : "transparent",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: theme.ink,
          fontSize: 13,
          fontWeight: 800,
          transition: "all 0.15s",
        }}
      >
        {checked ? "✓" : ""}
      </span>
      {label}
    </label>
  );
}

function Stat({ label, value }) {
  return (
    <div
      style={{
        padding: "16px 18px",
        borderRadius: theme.radius,
        background: theme.surface,
        border: `1px solid ${theme.border}`,
      }}
    >
      <div style={{ fontSize: 12, color: theme.textDim, marginBottom: 6 }}>
        {label}
      </div>
      <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: "-0.5px" }}>
        {value}
      </div>
    </div>
  );
}
