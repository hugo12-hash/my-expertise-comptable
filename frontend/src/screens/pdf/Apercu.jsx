import React, { useEffect, useRef, useState } from "react";
import { dessiner } from "../../lib/pdf/lecture";
import Icone from "./Icone";

// Lecture d'une page en grand. « action » reçoit la page affichée et renvoie
// les boutons propres à l'outil (couper ici, garder, pivoter...).
export default function Apercu({ pages, id, onChange, onFermer, action }) {
  const dialogue = useRef(null);
  const zone = useRef(null);
  const [erreur, setErreur] = useState(false);
  const i = pages.findIndex((p) => p.id === id);
  const page = pages[i];

  useEffect(() => {
    dialogue.current.showModal();
  }, []);

  useEffect(() => {
    if (!page) {
      onFermer();
      return undefined;
    }
    let actif = true;
    setErreur(false);
    dessiner(page.pdf, page.num, Math.min(2200, 1400 * Math.min(2, window.devicePixelRatio || 1))).then(
      (canvas) => actif && zone.current?.replaceChildren(canvas),
      () => actif && setErreur(true)
    );
    return () => {
      actif = false;
    };
  }, [page?.pdf, page?.num, page?.id]); // la rotation se fait en CSS, sans redessiner

  if (!page) return null;
  const aller = (pas) => pages[i + pas] && onChange(pages[i + pas].id);

  return (
    <dialog
      ref={dialogue}
      className="apercu"
      aria-label={`Page ${i + 1} en grand`}
      onClose={onFermer}
      onClick={(e) => e.target === dialogue.current && dialogue.current.close()}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") aller(-1);
        if (e.key === "ArrowRight") aller(1);
      }}
    >
      <div className="apercu__barre">
        <button className="btn-icone" onClick={() => aller(-1)} disabled={i === 0} aria-label="Page précédente"><Icone nom="avant" /></button>
        <strong>Page {i + 1} sur {pages.length}</strong>
        <button className="btn-icone" onClick={() => aller(1)} disabled={i === pages.length - 1} aria-label="Page suivante"><Icone nom="apres" /></button>
        <span className="apercu__actions">{action?.(page, i)}</span>
        <button className="btn-icone" onClick={() => dialogue.current.close()} aria-label="Fermer"><Icone nom="croix" /></button>
      </div>
      <div className="apercu__page" ref={zone} style={{ "--angle": `${page.angle ?? page.rot}deg`, "--k": page.rot % 180 ? 0.7 : 1 }} />
      {erreur && <p className="apercu__erreur">Cette page ne peut pas être affichée.</p>}
    </dialog>
  );
}
