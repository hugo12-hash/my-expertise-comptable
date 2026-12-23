import React from "react";

// Tracés sur une grille de 20.
const TRACES = {
  ciseaux: "M7.6 7.6 17 17M7.6 12.4 17 3M5.5 8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM5.5 16.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
  gauche: "M4 4v4h4M4.3 8A6.5 6.5 0 1 1 3.6 12",
  droite: "M16 4v4h-4M15.7 8A6.5 6.5 0 1 0 16.4 12",
  corbeille: "M3.5 5.5h13M8 5.5v-2h4v2M5 5.5l.8 11h8.4l.8-11M8.3 8.8v4.6M11.7 8.8v4.6",
  loupe: "M8.8 14.6a5.8 5.8 0 1 0 0-11.6 5.8 5.8 0 0 0 0 11.6ZM13 13l4.2 4.2M8.8 6.4v4.8M6.4 8.8h4.8",
  telecharger: "M10 3v9.5M6 8.8l4 4 4-4M3.5 16.5h13",
  plus: "M10 4v12M4 10h12",
  croix: "M5 5l10 10M15 5 5 15",
  avant: "M12.5 4.5 7 10l5.5 5.5",
  apres: "M7.5 4.5 13 10l-5.5 5.5",
  coche: "M4 10.5 8.2 15 16 5.5",
  annuler: "M7.5 4 4 7.5 7.5 11M4 7.5h7.5a4.5 4.5 0 0 1 0 9H8",
};

export default function Icone({ nom, taille = 18 }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={TRACES[nom]} />
    </svg>
  );
}
