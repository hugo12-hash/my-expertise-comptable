import React, { useEffect, useMemo, useRef, useState } from "react";
import { construireParties, coupesDepuisPlages, lirePlages } from "../../lib/pdf/pages";
import { champ } from "../../components/ui";
import { BoutonOutil, BoutonPrincipal, Compte, useFabrication } from "./communs";
import { Miniature } from "./Page";
import Apercu from "./Apercu";
import Icone from "./Icone";

// Deux pages par rangée sur un téléphone.
export const TAILLE = window.innerWidth < 620 ? 118 : 150;

const COULEURS = ["#17bd73", "#b678f5", "#f564b0", "#f5a524", "#2f7df6", "#151515"];

const basculer = (ensemble, id) => {
  const s = new Set(ensemble);
  if (!s.delete(id)) s.add(id);
  return s;
};

export default function Decouper({ docs, pages }) {
  const [coupes, setCoupes] = useState(new Set()); // pages suivies d'une coupe
  const [exclues, setExclues] = useState(new Set()); // parties écartées, repérées par leur première page
  const [noms, setNoms] = useState({}); // idem
  const [taille, setTaille] = useState(TAILLE);
  const [pas, setPas] = useState("1");
  const [plages, setPlages] = useState("");
  const [erreur, setErreur] = useState("");
  const [grand, setGrand] = useState(null);
  const [etat, lancer] = useFabrication(docs, [docs, coupes, exclues, noms]);

  // Plusieurs fichiers ouverts : chacun reste séparé des autres au départ.
  const connus = useRef(new Set());
  useEffect(() => {
    const debuts = pages.flatMap((p, i) => (p.num === 1 && i > 0 && !connus.current.has(p.doc) ? [pages[i - 1].id] : []));
    connus.current = new Set(docs.map((d) => d.id));
    if (debuts.length) setCoupes((c) => new Set([...c, ...debuts]));
  }, [docs, pages]);

  const parties = useMemo(() => {
    const parFichier = {};
    return construireParties(pages, coupes).map((p, i) => {
      const { fichier, doc, id } = p[0];
      parFichier[doc] = (parFichier[doc] || 0) + 1;
      const debut = pages.indexOf(p[0]) + 1;
      return {
        id, pages: p, debut, fin: debut + p.length - 1,
        couleur: COULEURS[i % COULEURS.length],
        defaut: `${fichier} - ${parFichier[doc]}`,
        gardee: !exclues.has(id),
      };
    });
  }, [pages, coupes, exclues]);

  const nomDe = (p) => noms[p.id] || p.defaut;
  const gardees = parties.filter((p) => p.gardee);

  const appliquer = (nouvelles, ecartees = new Set()) => {
    setCoupes(nouvelles);
    setExclues(ecartees);
    setErreur("");
  };
  const couperTous = (e) => {
    e.preventDefault();
    const n = Math.floor(Number(pas));
    if (!(n >= 1)) return setErreur("Indiquez un nombre de pages, à partir de 1.");
    return appliquer(new Set(pages.filter((_, i) => (i + 1) % n === 0 && i < pages.length - 1).map((p) => p.id)));
  };
  const couperPlages = (e) => {
    e.preventDefault();
    const lu = lirePlages(plages, pages.length);
    const res = lu.erreur ? lu : coupesDepuisPlages(pages, lu.groupes);
    if (res.erreur) return setErreur(res.erreur);
    return appliquer(res.coupes, res.exclues);
  };

  return (
    <div className="decoupe">
      <div>
        <div className="outillage">
          <form onSubmit={couperTous}>
            <label>
              Couper toutes les{" "}
              <input type="number" min="1" value={pas} onChange={(e) => setPas(e.target.value)} style={champ({ width: 58 })} />{" "}
              page{Number(pas) > 1 ? "s" : ""}
            </label>
            <BoutonOutil type="submit">Appliquer</BoutonOutil>
          </form>
          <form onSubmit={couperPlages}>
            <label>
              Par plages{" "}
              <input value={plages} onChange={(e) => setPlages(e.target.value)} placeholder="1-3, 4-6" style={champ({ width: 118 })} />
            </label>
            <BoutonOutil type="submit">Appliquer</BoutonOutil>
          </form>
          <BoutonOutil icone="croix" disabled={!coupes.size} onClick={() => appliquer(new Set())}>Retirer les coupes</BoutonOutil>
          <Taille valeur={taille} onChange={setTaille} />
        </div>
        {erreur && <p className="erreur" role="alert">{erreur}</p>}

        <div className="planche planche--decoupe" style={{ "--t": `${taille}px` }}>
          {parties.map((partie, k) =>
            partie.pages.map((page, i) => {
              const derniere = k === parties.length - 1 && i === partie.pages.length - 1;
              const coupee = i === partie.pages.length - 1 && !derniere;
              const numero = partie.debut + i;
              return (
                <div key={page.id} className={`bande${partie.gardee ? "" : " bande--ecartee"}${coupee || derniere ? " bande--fin" : ""}`} style={{ "--c": partie.couleur }}>
                  <div className="bande__page">
                    <span className="bande__nom">{i === 0 && <b title={nomDe(partie)}>{nomDe(partie)}</b>}</span>
                    <button className="tuile" onClick={() => setGrand(page.id)} aria-label={`Voir la page ${numero} en grand`}>
                      <Miniature page={page} />
                      <span className="rang">{numero}</span>
                      <span className="tuile__loupe"><Icone nom="loupe" /></span>
                    </button>
                  </div>
                  {!derniere && (
                    <button
                      className={`coupe${coupee ? " coupe--faite" : ""}`}
                      aria-pressed={coupee}
                      aria-label={`Couper après la page ${numero}`}
                      title={coupee ? "Retirer la coupe" : "Couper ici"}
                      onClick={() => setCoupes((c) => basculer(c, page.id))}
                    >
                      <span><Icone nom="ciseaux" /></span>
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      <aside className="parties">
        <h2>{gardees.length > 1 ? `${gardees.length} PDF à créer` : "1 PDF à créer"}</h2>
        {parties.length === 1 && <p className="note">Cliquez sur les ciseaux entre deux pages pour commencer.</p>}
        <ol>
          {parties.map((p) => (
            <li key={p.id} className={p.gardee ? "" : "ecartee"} style={{ "--c": p.couleur }}>
              <input
                type="checkbox"
                checked={p.gardee}
                onChange={() => setExclues((e) => basculer(e, p.id))}
                aria-label={`Créer le PDF des pages ${p.debut} à ${p.fin}`}
              />
              <div>
                <input
                  value={noms[p.id] ?? p.defaut}
                  onChange={(e) => setNoms((n) => ({ ...n, [p.id]: e.target.value }))}
                  onFocus={(e) => e.target.select()}
                  disabled={!p.gardee}
                  aria-label={`Nom du PDF des pages ${p.debut} à ${p.fin}`}
                  style={champ({ width: "100%" })}
                />
                <small>{p.debut === p.fin ? `Page ${p.debut}` : `Pages ${p.debut} à ${p.fin}`}</small>
              </div>
              <button className="btn-icone" disabled={!p.gardee || etat.occupe} onClick={() => lancer([p.pages], [nomDe(p)])} aria-label={`Télécharger seulement ${nomDe(p)}`} title="Télécharger seulement ce PDF">
                <Icone nom="telecharger" taille={16} />
              </button>
            </li>
          ))}
        </ol>
        <BoutonPrincipal
          etat={etat}
          disabled={!gardees.length || (parties.length === 1 && docs.length === 1)}
          onClick={() => lancer(gardees.map((p) => p.pages), gardees.map(nomDe), `${docs[0].nom} - découpé`)}
        >
          {gardees.length > 1 ? `Découper en ${gardees.length} PDF` : "Découper"}
        </BoutonPrincipal>
        <Compte etat={etat} />
      </aside>

      {grand && (
        <Apercu
          pages={pages}
          id={grand}
          onChange={setGrand}
          onFermer={() => setGrand(null)}
          action={(page, i) =>
            i < pages.length - 1 && (
              <BoutonOutil icone="ciseaux" onClick={() => setCoupes((c) => basculer(c, page.id))}>
                {coupes.has(page.id) ? "Retirer la coupe après cette page" : "Couper après cette page"}
              </BoutonOutil>
            )
          }
        />
      )}
    </div>
  );
}

export function Taille({ valeur, onChange }) {
  return (
    <label className="taille">
      Taille
      <input type="range" min="90" max="280" step="10" value={valeur} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}
