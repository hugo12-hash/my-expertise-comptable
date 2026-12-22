import React, { useState } from "react";
import { theme, brandGradient } from "../lib/theme";
import { login } from "../lib/api";

export default function Login({ onSuccess }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(password);
      onSuccess();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: theme.bg,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: theme.font,
        padding: 20,
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 380,
          background: theme.surface,
          border: `1px solid ${theme.border}`,
          borderRadius: 18,
          padding: "40px 32px",
          backdropFilter: "blur(12px)",
        }}
      >
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: 13,
            background: brandGradient,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontWeight: 800,
            fontSize: 17,
            color: "#1A1205",
            margin: "0 auto 24px",
          }}
        >
          MY
        </div>
        <h1
          style={{
            color: theme.text,
            fontSize: 20,
            fontWeight: 600,
            textAlign: "center",
            margin: "0 0 6px",
          }}
        >
          Accès sécurisé
        </h1>
        <p
          style={{
            color: theme.textDim,
            fontSize: 13.5,
            textAlign: "center",
            margin: "0 0 28px",
          }}
        >
          Entrez le mot de passe pour accéder à la plateforme
        </p>

        <form onSubmit={submit}>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mot de passe"
            autoFocus
            style={{
              width: "100%",
              padding: "12px 14px",
              borderRadius: 10,
              border: `1px solid ${theme.border}`,
              background: "rgba(0,0,0,0.3)",
              color: theme.text,
              fontSize: 14,
              outline: "none",
              marginBottom: 14,
              fontFamily: theme.font,
            }}
          />
          {error && (
            <div
              style={{
                color: theme.red,
                fontSize: 13,
                marginBottom: 14,
                textAlign: "center",
              }}
            >
              {error}
            </div>
          )}
          <button
            type="submit"
            disabled={busy || !password}
            style={{
              width: "100%",
              padding: "12px",
              borderRadius: 10,
              border: "none",
              background: busy ? theme.textDim : brandGradient,
              color: "#1A1205",
              fontWeight: 700,
              fontSize: 14,
              cursor: busy || !password ? "default" : "pointer",
              opacity: !password ? 0.5 : 1,
              fontFamily: theme.font,
            }}
          >
            {busy ? "Connexion…" : "Se connecter"}
          </button>
        </form>
      </div>
    </div>
  );
}
