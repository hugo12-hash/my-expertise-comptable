import React, { useState } from "react";
import { theme } from "../lib/theme";
import { login } from "../lib/api";
import { Logo } from "../components/Header";
import { Message, champ, primaryBtn } from "../components/ui";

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
    <div className="page connexion">
      <form onSubmit={submit} className="connexion__carte">
        <Logo />
        <label style={{ display: "block", margin: "36px 0 14px", fontSize: 13, color: theme.textMuted }}>
          Mot de passe du cabinet
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
            style={champ({ display: "block", width: "100%", marginTop: 8, padding: "13px 14px", fontSize: 15 })}
          />
        </label>
        {error && <Message ton="erreur" style={{ margin: "0 0 14px" }}>{error}</Message>}
        <button type="submit" disabled={busy || !password} style={primaryBtn(busy || !password)}>
          {busy ? "Connexion…" : "Se connecter"}
        </button>
      </form>
    </div>
  );
}
