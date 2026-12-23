import React, { useRef, useState } from "react";
import { ecrirePlages, lirePlages } from "../../lib/pdf/pages";
import { champ } from "../../components/ui";
import { Barre, BoutonOutil, BoutonPrincipal, pluriel, useFabrication } from "./communs";
import { TAILLE, Taille } from "./Decouper";
import { Miniature } from "./Page";
import Apercu from "./Apercu";
import Icone from "./Icone";

export default function Extraire({ docs, pages, onContinuer }) {
  const [choisies, setChoisies] = useState(new Set());
  const [saisie, setSaisie] = useState(null); // texte en cours de frappe, sinon calculé
  const [separees, setSeparees] = useState(false);
  const [nom, setNom] = useState("");
  const [taille, setTaille] = useState(TAILLE);
  const [grand, setGrand] = useState(null);
  const dernier = useRef(null);
  const [etat, lancer] = useFabrication(docs, [docs, choisies, separees]);

  const retenues = pages.filter((p) => choisies.has(p.id));
  const numeros = pages.flatMap((p, i) => (choisies.has(p.id) ? [i + 1] : []));
  const texte = saisie ?? ecrirePlages(numeros);
  const lu = saisie?.trim() ? lirePlages(saisie, pages.length) : {};
  const nomDefaut = `${docs[0].nom} - extrait`;

  const choisir = (ids) => {
    setChoisies(new Set(ids));
    setSaisie(null);
  };
  const cliquer = (i, maj) => {
    const s = new Set(choisies);
    const garder = !s.has(pages[i].id);
    const [a, b] = maj && dernier.current !== null ? [dernier.current, i].sort((x, y) => x - y) : [i, i];
    pages.slice(a, b + 1).forEach((p) => (garder ? s.add(p.id) : s.delete(p.id)));
    dernier.current = i;
    choisir(s);
  };
  const taper = (valeur) => {
    setSaisie(valeur);
    const { groupes } = valeur.trim() ? lirePlages(valeur, pages.length) : { groupes: [] };
    if (groupes) setChoisies(new Set(groupes.flat().map((n) => pages[n - 1].id)));
  };

  return (
    <>
      <div className="outillage">
        <label>
          Pages{" "}
          <input value={texte} onChange={(e) => taper(e.target.value)} onBlur={() => !lu.erreur && setSaisie(null)} placeholder="1-3, 5" aria-invalid={Boolean(lu.erreur)} style={champ({ width: 170 })} />
        </label>
        <BoutonOutil onClick={() => choisir(pages.map((p) => p.id))}>Toutes</BoutonOutil>
        <BoutonOutil onClick={() => choisir(pages.filter((_, i) => i % 2 === 0).map((p) => p.id))}>Impaires</BoutonOutil>
        <BoutonOutil onClick={() => choisir(pages.filter((_, i) => i % 2 === 1).map((p) => p.id))}>Paires</BoutonOutil>
        <BoutonOutil icone="croix" disabled={!choisies.size} onClick={() => choisir([])}>Aucune</BoutonOutil>
        <Taille valeur={taille} onChange={setTaille} />
      </div>
      {lu.erreur && <p className="erreur" role="alert">{lu.erreur}</p>}

      <div className="planche planche--choix" style={{ "--t": `${taille}px` }}>
        {pages.map((p, i) => (
          <div key={p.id} className={`carte${choisies.has(p.id) ? " carte--choisie" : ""}`}>
            <button className="tuile" aria-pressed={choisies.has(p.id)} aria-label={`Page ${i + 1}`} onClick={(e) => cliquer(i, e.shiftKey)}>
              <Miniature page={p} />
              <span className="rang">{i + 1}</span>
              <span className="tuile__coche"><Icone nom="coche" taille={16} /></span>
            </button>
            <button className="btn-icone carte__loupe" onClick={() => setGrand(p.id)} aria-label={`Voir la page ${i + 1} en grand`}><Icone nom="loupe" taille={16} /></button>
          </div>
        ))}
      </div>

      <Barre
        nom={nom || nomDefaut}
        onNom={setNom}
        etat={etat}
        onContinuer={onContinuer}
        info={
          <label className="case-a-cocher">
            <input type="checkbox" checked={separees} onChange={(e) => setSeparees(e.target.checked)} />
            Un PDF par page
          </label>
        }
      >
        <BoutonPrincipal
          etat={etat}
          disabled={!retenues.length || Boolean(lu.erreur)}
          onClick={() => {
            const base = nom || nomDefaut;
            if (separees) lancer(retenues.map((p) => [p]), numeros.map((n) => `${base} - page ${n}`), base);
            else lancer([retenues], [base]);
          }}
        >
          {retenues.length ? `Extraire ${pluriel(retenues.length, "page")}` : "Choisissez des pages"}
        </BoutonPrincipal>
      </Barre>

      {grand && (
        <Apercu
          pages={pages}
          id={grand}
          onChange={setGrand}
          onFermer={() => setGrand(null)}
          action={(page, i) => (
            <BoutonOutil icone={choisies.has(page.id) ? "croix" : "coche"} onClick={() => cliquer(i, false)}>
              {choisies.has(page.id) ? "Ne pas garder" : "Garder cette page"}
            </BoutonOutil>
          )}
        />
      )}
    </>
  );
}
