import React, { useState } from "react";
import { theme } from "../lib/theme";
import FileDrop from "../components/FileDrop";
import ModuleShell from "../components/ModuleShell";
import { smallBtn, primaryBtn } from "../components/ui";
import { genererEmailFiscal } from "../lib/api";

export default function Email() {
  const [file, setFile] = useState(null);
  const [factureJointe, setFactureJointe] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [copiedObjet, setCopiedObjet] = useState(false);
  const [copiedCorps, setCopiedCorps] = useState(false);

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

  const onGenerer = async () => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const d = await genererEmailFiscal(file, factureJointe);
      setResult(d);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const copier = async (texte, which) => {
    try {
      await navigator.clipboard.writeText(texte);
      if (which === "objet") {
        setCopiedObjet(true);
        setTimeout(() => setCopiedObjet(false), 2000);
      } else {
        setCopiedCorps(true);
        setTimeout(() => setCopiedCorps(false), 2000);
      }
    } catch {
      setError("Impossible de copier automatiquement. Sélectionnez le texte manuellement.");
    }
  };

  const reset = () => {
    setFile(null);
    setResult(null);
    setError("");
    setFactureJointe(false);
  };

  const fmt = (n) =>
    n == null
      ? "—"
      : Math.abs(n).toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 0 });

  return (
    <ModuleShell
      titre="Génération du message client"
      intro="Déposez la déclaration fiscale du client. Le message est généré automatiquement selon le solde (remboursement, reste à payer…), prêt à copier-coller dans Outlook."
      largeur={880}
      onReset={(file || result) ? reset : null}
    >
        <FileDrop file={file} accept=".pdf,application/pdf" invite="Glissez la déclaration PDF ici" onFile={pickFile} />

        {error && (
          <div style={{ marginTop: 18, padding: "12px 16px", borderRadius: theme.radius, background: theme.redSoft, border: `1px solid ${theme.red}`, color: theme.red, fontSize: 14 }}>
            {error}
          </div>
        )}

        {/* Option facture + bouton */}
        {file && (
          <div style={{ marginTop: 20 }}>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 9,
                cursor: "pointer",
                fontSize: 13.5,
                color: theme.text,
                userSelect: "none",
                marginBottom: 16,
              }}
            >
              <span
                onClick={() => setFactureJointe((v) => !v)}
                style={{
                  width: 19,
                  height: 19,
                  borderRadius: theme.radius,
                  border: `1.5px solid ${factureJointe ? theme.accent : theme.borderStrong}`,
                  background: factureJointe ? theme.accent : "transparent",
                  color: theme.ink,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 13,
                  fontWeight: 800,
                }}
              >
                {factureJointe ? "✓" : ""}
              </span>
              Une facture MY EXPERTISE COMPTABLE est jointe à l'envoi
            </label>
            <button onClick={onGenerer} disabled={busy} style={primaryBtn(busy)}>
              {busy ? "Génération…" : "Générer l'email"}
            </button>
          </div>
        )}

        {/* Résultat */}
        {result && (
          <div style={{ marginTop: 28 }}>
            {/* Récap */}
            <div
              style={{
                padding: "14px 18px",
                borderRadius: theme.radius,
                background: theme.surfaceSoft,
                border: `1px solid ${theme.border}`,
                fontSize: 13.5,
                marginBottom: 20,
                color: theme.textMuted,
                lineHeight: 1.7,
              }}
            >
              <strong style={{ color: theme.text }}>{result.nom_client}</strong> · {result.cas_libelle}
              <br />
              Impôt : {fmt(result.montant_impot)} € · Solde : {fmt(result.solde)} €{" "}
              {result.solde != null && result.solde < 0 ? "(à rembourser)" : result.solde > 0 ? "(à payer)" : ""}
            </div>

            {/* Objet */}
            <div style={{ marginBottom: 20 }}>
              <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: theme.textMuted }}>Objet</span>
                <button onClick={() => copier(result.objet, "objet")} style={{ ...smallBtn(), marginLeft: "auto" }}>
                  {copiedObjet ? "✓ Copié" : "Copier"}
                </button>
              </div>
              <input
                value={result.objet}
                readOnly
                style={{
                  width: "100%",
                  padding: "11px 14px",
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

            {/* Corps */}
            <div>
              <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: theme.textMuted }}>Corps du message</span>
                <button onClick={() => copier(result.corps, "corps")} style={{ ...smallBtn(), marginLeft: "auto" }}>
                  {copiedCorps ? "✓ Copié" : "Copier"}
                </button>
              </div>
              <textarea
                value={result.corps}
                readOnly
                style={{
                  width: "100%",
                  minHeight: 340,
                  padding: "16px",
                  borderRadius: theme.radius,
                  border: `1px solid ${theme.border}`,
                  background: theme.surface,
                  color: theme.text,
                  fontSize: 14,
                  fontFamily: theme.font,
                  lineHeight: 1.6,
                  outline: "none",
                  resize: "vertical",
                }}
              />
            </div>

            {/* Rappel pièces jointes */}
            <div
              style={{
                marginTop: 16,
                padding: "12px 16px",
                borderRadius: theme.radius,
                background: theme.accentSoft,
                border: `1px solid ${theme.accent}`,
                fontSize: 13,
                color: theme.textMuted,
                lineHeight: 1.6,
              }}
            >
              <strong style={{ color: theme.accentText }}>Pensez à joindre dans Outlook :</strong> le rapport de calcul,
              les CERFAS{factureJointe ? ", et la facture du cabinet" : ""}.
            </div>
          </div>
        )}
    </ModuleShell>
  );
}
