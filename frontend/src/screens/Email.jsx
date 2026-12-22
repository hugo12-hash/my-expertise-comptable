import React, { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { theme } from "../lib/theme";
import AnimatedBackground from "../components/AnimatedBackground";
import { navBtn, smallBtn, primaryBtn } from "../components/ui";
import { genererEmailFiscal } from "../lib/api";

export default function Email() {
  const navigate = useNavigate();
  const fileRef = useRef(null);
  const [file, setFile] = useState(null);
  const [dragOver, setDragOver] = useState(false);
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
    <div style={{ minHeight: "100vh", background: theme.bg, fontFamily: theme.font, color: theme.text }}>
      <AnimatedBackground />
      <div style={{ position: "relative", zIndex: 1, maxWidth: 880, margin: "0 auto", padding: "40px 28px 80px" }}>
        {/* Nav */}
        <div style={{ display: "flex", gap: 14, marginBottom: 36 }}>
          <button onClick={() => navigate("/")} style={navBtn()}>← Accueil</button>
          {(file || result) && <button onClick={reset} style={navBtn()}>↻ Réinitialiser</button>}
        </div>

        {/* Title */}
        <div style={{ marginBottom: 32 }}>
          <div style={{ fontSize: 11.5, letterSpacing: "2px", textTransform: "uppercase", color: theme.accent, marginBottom: 12, fontWeight: 600 }}>
            Module · Email fiscal
          </div>
          <h1 style={{ fontSize: 30, fontWeight: 700, letterSpacing: "-1px", margin: 0 }}>
            Génération du message client
          </h1>
          <p style={{ color: theme.textMuted, fontSize: 15, marginTop: 12, lineHeight: 1.55 }}>
            Déposez la déclaration fiscale du client. Le message est généré automatiquement
            selon le solde (remboursement, reste à payer…), prêt à copier-coller dans Outlook.
          </p>
        </div>

        {/* Drop zone */}
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => { e.preventDefault(); setDragOver(false); pickFile(e.dataTransfer.files[0]); }}
          onClick={() => fileRef.current?.click()}
          style={{
            border: `1.5px dashed ${dragOver ? theme.accent : "rgba(255,255,255,0.15)"}`,
            borderRadius: 16,
            padding: "40px 24px",
            textAlign: "center",
            cursor: "pointer",
            background: dragOver ? "rgba(255,182,39,0.06)" : "rgba(255,255,255,0.05)",
            backdropFilter: theme.glassBlur,
            WebkitBackdropFilter: theme.glassBlur,
            transition: "all 0.2s",
          }}
        >
          <input ref={fileRef} type="file" accept=".pdf,application/pdf" hidden onChange={(e) => pickFile(e.target.files[0])} />
          <div style={{ fontSize: 28, marginBottom: 10 }}>⬆</div>
          <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 4 }}>
            {file ? file.name : "Glissez la déclaration PDF ici"}
          </div>
          <div style={{ fontSize: 13, color: theme.textDim }}>
            {file ? `${(file.size / 1024).toFixed(1)} Ko · cliquez pour changer` : "ou cliquez pour parcourir"}
          </div>
        </div>

        {error && (
          <div style={{ marginTop: 18, padding: "12px 16px", borderRadius: 10, background: "rgba(255,107,107,0.1)", border: "1px solid rgba(255,107,107,0.3)", color: theme.red, fontSize: 14 }}>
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
                  borderRadius: 5,
                  border: `1.5px solid ${factureJointe ? theme.accent : "rgba(255,255,255,0.22)"}`,
                  background: factureJointe ? theme.accent : "transparent",
                  color: "#1A1205",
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
                borderRadius: 12,
                background: "rgba(255,255,255,0.05)",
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
                  borderRadius: 9,
                  border: `1px solid ${theme.border}`,
                  background: "rgba(0,0,0,0.4)",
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
                  borderRadius: 12,
                  border: `1px solid ${theme.border}`,
                  background: "rgba(0,0,0,0.4)",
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
                borderRadius: 10,
                background: "rgba(255,182,39,0.06)",
                border: "1px solid rgba(255,182,39,0.2)",
                fontSize: 13,
                color: theme.textMuted,
                lineHeight: 1.6,
              }}
            >
              <strong style={{ color: theme.accent }}>Pensez à joindre dans Outlook :</strong> le rapport de calcul,
              les CERFAS{factureJointe ? ", et la facture du cabinet" : ""}.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
