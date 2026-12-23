import React from "react";
import Header from "./Header";
import { smallBtn } from "./ui";

// Cadre commun aux écrans de module : navigation, titre, puis contenu.
// « compact » réduit le titre pour laisser la place au travail en cours.
export default function ModuleShell({ titre, intro, aide, onReset, largeur = 980, compact = false, children }) {
  return (
    <div className="page">
      <Header />
      <main className={compact ? "module module--compact" : "module"} style={{ maxWidth: largeur }}>
        <div className="module__tete">
          <h1>{titre}</h1>
          {onReset && <button onClick={onReset} style={smallBtn()}>Recommencer</button>}
        </div>
        <p className="module__intro">{intro}</p>
        {aide}
        {children}
      </main>
    </div>
  );
}
