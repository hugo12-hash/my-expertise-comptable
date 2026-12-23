import React, { useEffect, useRef, useState } from "react";
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { deplacer } from "../../lib/pdf/pages";
import { Barre, BoutonOutil, BoutonPrincipal, pluriel, useFabrication } from "./communs";
import { TAILLE, Taille } from "./Decouper";
import { Miniature } from "./Page";
import Apercu from "./Apercu";
import Icone from "./Icone";

// « angle » suit le sens du geste pour l'animation ; « rot » est la rotation enregistrée.
const pivoter = (p, sens) => {
  const angle = (p.angle ?? p.rot) + sens * 90;
  return { ...p, angle, rot: ((angle % 360) + 360) % 360 };
};

export default function Organiser({ docs, pages: origine, onContinuer }) {
  const [pages, setPages] = useState(origine);
  const [passe, setPasse] = useState([]);
  const [choisies, setChoisies] = useState(new Set());
  const [prise, setPrise] = useState(null);
  const [nom, setNom] = useState("");
  const [taille, setTaille] = useState(TAILLE);
  const [grand, setGrand] = useState(null);
  const dernier = useRef(null);
  const [etat, lancer] = useFabrication(docs, [docs, pages]);
  const capteurs = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates, keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter"] } })
  );

  // Fichier ajouté : ses pages arrivent à la fin. Fichier retiré : elles disparaissent.
  const connus = useRef(new Set(docs.map((d) => d.id)));
  useEffect(() => {
    const presents = new Set(docs.map((d) => d.id));
    const nouvelles = origine.filter((p) => !connus.current.has(p.doc));
    const retire = [...connus.current].some((id) => !presents.has(id));
    if (!nouvelles.length && !retire) return;
    connus.current = presents;
    setPages((l) => [...l.filter((p) => presents.has(p.doc)), ...nouvelles]);
    setPasse([]);
    setChoisies(new Set());
  }, [docs, origine]);

  const modifier = (suivantes) => {
    if (suivantes === pages) return;
    setPasse((h) => [...h.slice(-49), pages]);
    setPages(suivantes);
  };
  const annuler = () => {
    if (!passe.length) return;
    setPages(passe[passe.length - 1]);
    setPasse(passe.slice(0, -1));
  };
  // Sans sélection, la rotation s'applique à toutes les pages.
  const visees = choisies.size ? choisies : new Set(pages.map((p) => p.id));
  const tourner = (sens, ids = visees) => modifier(pages.map((p) => (ids.has(p.id) ? pivoter(p, sens) : p)));
  const supprimer = (ids = choisies) => {
    if (!ids.size) return;
    modifier(pages.filter((p) => !ids.has(p.id)));
    setChoisies((c) => new Set([...c].filter((id) => !ids.has(id))));
  };

  const raccourcis = useRef();
  raccourcis.current = (e) => {
    if (e.target.closest("input:not([type=range]), textarea, dialog")) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      annuler();
    } else if (e.key === "Delete") supprimer();
    else if (e.key === "Escape" && !prise) setChoisies(new Set());
  };
  useEffect(() => {
    const f = (e) => raccourcis.current(e);
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);

  const cliquer = (i, maj) => {
    const s = new Set(choisies);
    const ajouter = !s.has(pages[i].id);
    const depart = maj && dernier.current !== null ? Math.min(dernier.current, pages.length - 1) : i;
    const [a, b] = [depart, i].sort((x, y) => x - y);
    pages.slice(a, b + 1).forEach((p) => (ajouter ? s.add(p.id) : s.delete(p.id)));
    dernier.current = i;
    setChoisies(s);
  };

  const ensemble = prise && choisies.has(prise) ? choisies : new Set([prise]);
  const nomDefaut = `${docs[0].nom} - organisé`;
  const cible = choisies.size ? `(${choisies.size})` : "tout";

  return (
    <>
      <div className="outillage">
        <BoutonOutil icone="gauche" disabled={!pages.length} onClick={() => tourner(-1)}>Pivoter {cible}</BoutonOutil>
        <BoutonOutil icone="droite" disabled={!pages.length} onClick={() => tourner(1)}>Pivoter {cible}</BoutonOutil>
        <BoutonOutil icone="corbeille" disabled={!choisies.size} onClick={() => supprimer()}>
          Supprimer{choisies.size ? ` (${choisies.size})` : ""}
        </BoutonOutil>
        <BoutonOutil icone="annuler" disabled={!passe.length} onClick={annuler}>Annuler</BoutonOutil>
        {choisies.size > 0 && <BoutonOutil icone="croix" onClick={() => setChoisies(new Set())}>Désélectionner</BoutonOutil>}
        <Taille valeur={taille} onChange={setTaille} />
      </div>

      <DndContext
        sensors={capteurs}
        collisionDetection={closestCenter}
        onDragStart={({ active }) => setPrise(active.id)}
        onDragCancel={() => setPrise(null)}
        onDragEnd={({ over }) => {
          if (over && over.id !== prise) modifier(deplacer(pages, ensemble, over.id));
          setPrise(null);
        }}
      >
        <SortableContext items={pages} strategy={rectSortingStrategy}>
          <div className="planche planche--choix" style={{ "--t": `${taille}px` }}>
            {pages.map((p, i) => (
              <Carte
                key={p.id}
                page={p}
                rang={i + 1}
                fichier={docs.length > 1 ? p.fichier : null}
                choisie={choisies.has(p.id)}
                prise={prise && ensemble.has(p.id)}
                onClic={(e) => cliquer(i, e.shiftKey)}
                onTourner={(sens) => tourner(sens, new Set([p.id]))}
                onSupprimer={() => supprimer(new Set([p.id]))}
                onVoir={() => setGrand(p.id)}
              />
            ))}
          </div>
        </SortableContext>
        <DragOverlay>
          {prise && (
            <div className="carte carte--volante" style={{ "--t": `${taille}px` }}>
              <span className="tuile"><Miniature page={pages.find((p) => p.id === prise)} /></span>
              {ensemble.size > 1 && <b>{ensemble.size} pages</b>}
            </div>
          )}
        </DragOverlay>
      </DndContext>

      {!pages.length && <p className="note">Toutes les pages sont supprimées. Cliquez sur Annuler pour les retrouver.</p>}
      <Barre nom={nom || nomDefaut} onNom={setNom} etat={etat} onContinuer={onContinuer} info={pluriel(pages.length, "page")}>
        <BoutonPrincipal etat={etat} disabled={!pages.length} onClick={() => lancer([pages], [nom || nomDefaut])}>
          Enregistrer le PDF
        </BoutonPrincipal>
      </Barre>

      {grand && (
        <Apercu
          pages={pages}
          id={grand}
          onChange={setGrand}
          onFermer={() => setGrand(null)}
          action={(page, i) => (
            <>
              <BoutonOutil icone="gauche" aria-label="Pivoter à gauche" onClick={() => tourner(-1, new Set([page.id]))} />
              <BoutonOutil icone="droite" aria-label="Pivoter à droite" onClick={() => tourner(1, new Set([page.id]))} />
              <BoutonOutil
                icone="corbeille"
                onClick={() => {
                  const voisine = pages[i + 1] || pages[i - 1];
                  setGrand(voisine?.id ?? null);
                  supprimer(new Set([page.id]));
                }}
              >
                Supprimer
              </BoutonOutil>
            </>
          )}
        />
      )}
    </>
  );
}

function Carte({ page, rang, fichier, choisie, prise, onClic, onTourner, onSupprimer, onVoir }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition } = useSortable({ id: page.id });
  return (
    <div
      ref={setNodeRef}
      className={`carte${choisie ? " carte--choisie" : ""}${prise ? " carte--prise" : ""}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <button ref={setActivatorNodeRef} className="tuile tuile--mobile" {...attributes} {...listeners} aria-pressed={choisie} aria-label={`Page ${rang}`} onClick={onClic}>
        <Miniature page={page} />
        <span className="rang">{rang}</span>
        <span className="tuile__coche"><Icone nom="coche" taille={16} /></span>
      </button>
      <div className="carte__actions">
        <button className="btn-icone" onClick={() => onTourner(-1)} aria-label={`Pivoter la page ${rang} à gauche`} title="Pivoter à gauche"><Icone nom="gauche" taille={16} /></button>
        <button className="btn-icone" onClick={() => onTourner(1)} aria-label={`Pivoter la page ${rang} à droite`} title="Pivoter à droite"><Icone nom="droite" taille={16} /></button>
        <button className="btn-icone" onClick={onVoir} aria-label={`Voir la page ${rang} en grand`} title="Voir en grand"><Icone nom="loupe" taille={16} /></button>
        <button className="btn-icone btn-icone--rouge" onClick={onSupprimer} aria-label={`Supprimer la page ${rang}`} title="Supprimer"><Icone nom="corbeille" taille={16} /></button>
      </div>
      {fichier && <small className="carte__fichier" title={fichier}>{fichier}</small>}
    </div>
  );
}
