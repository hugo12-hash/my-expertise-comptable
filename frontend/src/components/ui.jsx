// Éléments d'interface partagés par les écrans. Les styles acceptent des
// surcharges : primaryBtn(busy, { marginTop: 24 }).
import React from "react";
import { theme } from "../lib/theme";

export function SectionTitle({ n, title }) {
  return (
    <h2 style={{ fontFamily: theme.fontTitle, fontSize: 20, fontWeight: 700, letterSpacing: "-0.3px", margin: "0 0 14px" }}>
      <span style={{ color: theme.accentText }}>{n}.</span> {title}
    </h2>
  );
}

export function Message({ ton = "info", style = {}, children }) {
  const tons = {
    info: [theme.accentSoft, theme.accentText],
    warn: [theme.warnSoft, theme.warn],
    erreur: [theme.redSoft, theme.red],
  };
  const [background, color] = tons[ton];
  return (
    <div
      role={ton === "erreur" ? "alert" : "status"}
      style={{ marginTop: 14, padding: "11px 16px", borderRadius: theme.radius, background, color, fontSize: 14, lineHeight: 1.5, ...style }}
    >
      {children}
    </div>
  );
}

export function DateField({ label, value, onChange }) {
  return (
    <label style={{ display: "block", fontSize: 13, color: theme.textDim }}>
      {label}
      <input
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={champ({ display: "block", width: "100%", marginTop: 6, padding: "10px 12px", fontSize: 14 })}
      />
    </label>
  );
}

export function champ(style = {}) {
  return {
    padding: "7px 10px",
    borderRadius: theme.radius,
    border: `1px solid ${theme.borderStrong}`,
    background: theme.surface,
    color: theme.text,
    fontSize: 13,
    fontFamily: theme.font,
    ...style,
  };
}

export function smallBtn(style = {}) {
  return {
    background: theme.surface,
    border: `1px solid ${theme.borderStrong}`,
    borderRadius: theme.radius,
    padding: "9px 14px",
    color: theme.text,
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
    fontFamily: theme.font,
    whiteSpace: "nowrap",
    ...style,
  };
}

export function primaryBtn(busy, style = {}) {
  return {
    width: "100%",
    padding: "15px 24px",
    borderRadius: theme.radius,
    border: "none",
    background: busy ? theme.textDim : theme.ink,
    color: theme.onInk,
    fontWeight: 600,
    fontSize: 14.5,
    cursor: busy ? "default" : "pointer",
    fontFamily: theme.font,
    ...style,
  };
}

export function td(style = {}) {
  return {
    padding: "9px 12px",
    borderBottom: `1px solid ${theme.border}`,
    ...style,
  };
}
