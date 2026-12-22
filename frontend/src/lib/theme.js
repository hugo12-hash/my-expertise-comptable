// Jetons de design partagés — thème sombre MY Expertise.
export const theme = {
  // Fond : charbon légèrement bleuté (plus confortable que le noir pur).
  bg: "#14161C",
  bgDeep: "#0F1115",
  // Surfaces "liquid glass" renforcées pour mieux détacher les cartes du fond.
  surface: "rgba(255,255,255,0.055)",
  surfaceHover: "rgba(255,255,255,0.085)",
  surfaceStrong: "rgba(255,255,255,0.07)",
  border: "rgba(255,255,255,0.10)",
  borderStrong: "rgba(255,255,255,0.14)",
  borderAccent: "rgba(255,182,39,0.45)",
  text: "#F4F1EA",
  textMuted: "#B4AFA6",
  textDim: "#8B8780",
  accent: "#FFB627",
  accentLight: "#FFD460",
  accentDeep: "#FF5420",
  partial: "rgba(255,182,39,0.16)",
  green: "#3DD68C",
  red: "#FF6B6B",
  font: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  // Flou de verre réutilisable.
  glassBlur: "blur(16px) saturate(140%)",
};

// Dégradé de marque réutilisable.
export const brandGradient =
  "linear-gradient(135deg, #FFD460 0%, #FFB627 45%, #FF5420 100%)";

// Halo ambre fixe pour le fond des écrans modules (option A).
export const moduleBackdrop =
  "radial-gradient(620px circle at 82% 2%, rgba(255,182,39,0.15), rgba(255,182,39,0.05) 42%, transparent 68%)";
