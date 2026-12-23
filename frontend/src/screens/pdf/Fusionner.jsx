import React, { useState } from "react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { lirePlages } from "../../lib/pdf/pages";
import { champ } from "../../components/ui";
import { Barre, BoutonOutil, BoutonPrincipal, pluriel, useFabrication } from "./communs";
import { Miniature } from "./Page";
import Icone from "./Icone";

export default function Fusionner({ docs, onReordonner, onRetirer, onContinuer }) {
  const [plages, setPlages] = useState({}); // { idDoc: "1-3, 5" } ; vide = toutes les pages
  const [nom, setNom] = useState("");
  const [etat, lancer] = useFabrication(docs, [docs, plages]);
  const capteurs = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const choix = docs.map((d) => {
    const texte = (plages[d.id] || "").trim();
    if (!texte) return { doc: d, numeros: Array.from({ length: d.nb }, (_, i) => i + 1) };
    const { groupes, erreur } = lirePlages(texte, d.nb);
    return { doc: d, numeros: groupes?.flat() ?? [], erreur };
  });
  const pages = choix.flatMap(({ doc, numeros }) => numeros.map((num) => ({ doc: doc.id, num, rot: 0 })));
  const nomDefaut = docs.length > 1 ? `${docs[0].nom} - fusion` : docs[0].nom;

  return (
    <>
      <div className="outillage">
        <span className="outillage__info">{pluriel(docs.length, "fichier")}, {pluriel(pages.length, "page")}</span>
        <BoutonOutil
          disabled={docs.length < 2}
          onClick={() => onReordonner([...docs].sort((a, b) => a.nom.localeCompare(b.nom, "fr", { numeric: true })))}
        >
          Trier de A à Z
        </BoutonOutil>
      </div>

      <DndContext
        sensors={capteurs}
        collisionDetection={closestCenter}
        onDragEnd={({ active, over }) => {
          if (!over || active.id === over.id) return;
          const rang = (id) => docs.findIndex((d) => d.id === id);
          onReordonner(arrayMove(docs, rang(active.id), rang(over.id)));
        }}
      >
        <SortableContext items={docs} strategy={rectSortingStrategy}>
          <div className="planche planche--fichiers">
            {choix.map(({ doc, erreur }, i) => (
              <Fichier
                key={doc.id}
                doc={doc}
                rang={i + 1}
                plage={plages[doc.id] || ""}
                erreur={erreur}
                onPlage={(v) => setPlages((p) => ({ ...p, [doc.id]: v }))}
                onRetirer={() => onRetirer(doc.id)}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {docs.length === 1 && <p className="note">Ajoutez au moins un autre PDF pour fusionner.</p>}
      <Barre nom={nom || nomDefaut} onNom={setNom} etat={etat} onContinuer={onContinuer} info={pluriel(pages.length, "page")}>
        <BoutonPrincipal
          etat={etat}
          disabled={docs.length < 2 || choix.some((c) => c.erreur)}
          onClick={() => lancer([pages], [nom || nomDefaut])}
        >
          Fusionner {docs.length} PDF
        </BoutonPrincipal>
      </Barre>
    </>
  );
}

function Fichier({ doc, rang, plage, erreur, onPlage, onRetirer }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: doc.id });
  return (
    <div
      ref={setNodeRef}
      className={`fichier${isDragging ? " fichier--pris" : ""}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <button ref={setActivatorNodeRef} className="fichier__prise" {...attributes} {...listeners} aria-label={`Déplacer ${doc.nom}, position ${rang}`}>
        <Miniature page={{ pdf: doc.pdf, num: 1, rot: 0 }} />
        <span className="rang">{rang}</span>
      </button>
      <button className="btn-icone fichier__retirer" onClick={onRetirer} aria-label={`Retirer ${doc.nom}`}><Icone nom="croix" taille={15} /></button>
      <strong title={doc.nom}>{doc.nom}</strong>
      <label>
        <span>Pages (sur {doc.nb})</span>
        <input
          value={plage}
          onChange={(e) => onPlage(e.target.value)}
          placeholder="Toutes"
          aria-invalid={Boolean(erreur)}
          style={champ({ width: "100%", borderColor: erreur ? "var(--rouge)" : undefined })}
        />
      </label>
      {erreur && <small className="erreur">{erreur}</small>}
    </div>
  );
}
