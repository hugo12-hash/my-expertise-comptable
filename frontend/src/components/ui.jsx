// Éléments d'interface partagés par les écrans. Les styles acceptent des
// surcharges : primaryBtn(busy, { marginTop: 24 }).
import React from "react";
import { theme, brandGradient } from "../lib/theme";

export function SectionTitle({ n, title }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
      <span
        style={{
          width: 24,
          height: 24,
          borderRadius: 7,
          background: "rgba(255,182,39,0.12)",
          border: "1px solid rgba(255,182,39,0.25)",
          color: theme.accent,
          fontSize: 12,
          fontWeight: 700,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {n}
      </span>
      <span style={{ fontSize: 15, fontWeight: 600 }}>{title}</span>
    </div>
  );
}

export function DateField({ label, value, onChange }) {
  return (
    <div>
      <label
        style={{ display: "block", fontSize: 12, color: theme.textDim, marginBottom: 6 }}
      >
        {label}
      </label>
      <input
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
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
          colorScheme: "dark",
        }}
      />
    </div>
  );
}

export function navBtn() {
  return {
    background: "rgba(255,255,255,0.04)",
    border: `1px solid ${theme.border}`,
    borderRadius: 9,
    padding: "8px 14px",
    color: theme.textMuted,
    fontSize: 13,
    cursor: "pointer",
    fontFamily: theme.font,
  };
}

export function smallBtn(style = {}) {
  return {
    background: "rgba(255,255,255,0.04)",
    border: `1px solid ${theme.border}`,
    borderRadius: 8,
    padding: "8px 14px",
    color: theme.text,
    fontSize: 13,
    cursor: "pointer",
    fontFamily: theme.font,
    whiteSpace: "nowrap",
    ...style,
  };
}

export function primaryBtn(busy, style = {}) {
  return {
    width: "100%",
    padding: "13px",
    borderRadius: 11,
    border: "none",
    background: busy ? theme.textDim : brandGradient,
    color: "#1A1205",
    fontWeight: 700,
    fontSize: 14.5,
    cursor: busy ? "default" : "pointer",
    fontFamily: theme.font,
    ...style,
  };
}

export function td(style = {}) {
  return {
    padding: "9px 12px",
    borderBottom: "1px solid rgba(255,255,255,0.04)",
    ...style,
  };
}
