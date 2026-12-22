import React, { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import Header from "../components/Header";
import { MODULES } from "../lib/modules";
import "./home.css";

const module = (id) => MODULES.find((m) => m.id === id);

export default function Home() {
  const scene = useRef(null);

  // Les cartes suivent légèrement la souris, chacune à sa profondeur.
  useEffect(() => {
    const el = scene.current;
    if (!window.matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) return;
    let image = 0;
    const suivre = (e) => {
      cancelAnimationFrame(image);
      image = requestAnimationFrame(() => {
        el.style.setProperty("--mx", (e.clientX / window.innerWidth - 0.5).toFixed(3));
        el.style.setProperty("--my", (e.clientY / window.innerHeight - 0.5).toFixed(3));
      });
    };
    el.addEventListener("pointermove", suivre);
    return () => {
      cancelAnimationFrame(image);
      el.removeEventListener("pointermove", suivre);
    };
  }, []);

  return (
    <div className="page">
      <Header />
      <main>
        <section className="hero" ref={scene}>
          <svg className="fil" viewBox="0 0 1000 60" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 40 C 260 40, 700 18, 1000 18" />
            <path className="fil__pulse" d="M0 40 C 260 40, 700 18, 1000 18" pathLength="100" />
          </svg>

          <div className="hero__texte">
            <h1>
              <span><em>Déposez</em> le fichier</span>
              <span>le reste est <em>fait</em></span>
            </h1>
            <p>
              Cinq outils pour le travail répétitif du cabinet.{" "}
              <br />
              Les fichiers sont traités en mémoire, <strong>jamais enregistrés</strong>.
            </p>
            <a href="#modules" className="cta">Voir tous les modules</a>
          </div>

          <Carte id="email" zone="fichier" profondeur={14}><Declaration /></Carte>
          <Carte id="email" zone="message" profondeur={22} doublon><MessageClient /></Carte>
          <Carte id="releves" zone="gauche" profondeur={18}><Releve /></Carte>
          <Carte id="tva" zone="droite" profondeur={12}><Tva /></Carte>
          <Carte id="points" zone="bas" profondeur={8}><Points /></Carte>
        </section>

        <section className="tous" id="modules">
          <h2>
            Un outil par tâche,
            <br />
            <em>tous au même endroit.</em>
          </h2>
          <div className="grille">
            {MODULES.map((m) => {
              const Vignette = VIGNETTES[m.id];
              return (
                <Link key={m.id} to={m.route} className="case">
                  <div className="case__visuel" aria-hidden="true"><Vignette /></div>
                  <h3>{m.label}</h3>
                  <p>{m.desc}</p>
                </Link>
              );
            })}
            <div className="case case--sombre">
              <p className="case__phrase">Rien n'est conservé.</p>
              <p>Un fichier déposé est lu, transformé, puis oublié. Aucune donnée client ne reste sur le serveur.</p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

// Carte flottante de l'accueil. « doublon » : second lien vers le même module,
// retiré de la navigation au clavier pour ne pas le répéter.
function Carte({ id, zone, profondeur, doublon = false, children }) {
  const m = module(id);
  return (
    <Link
      to={m.route}
      className={`flot flot--${zone}`}
      style={{ "--p": profondeur }}
      aria-label={`Ouvrir ${m.label}`}
      aria-hidden={doublon || undefined}
      tabIndex={doublon ? -1 : undefined}
    >
      <span className="flot__nom">{zone === "fichier" ? "Déclaration" : m.label}</span>
      <div className="flot__carte" aria-hidden="true">{children}</div>
    </Link>
  );
}

// ---------- Aperçus : montants d'exemple ----------

// Compteur : chaque chiffre défile jusqu'à sa valeur.
function Compteur({ valeur }) {
  return (
    <span className="compteur">
      {[...valeur].map((c, i) =>
        /\d/.test(c) ? (
          <span key={i} className="compteur__case">
            <span style={{ "--n": c, "--i": i }}>{"0123456789".split("").map((n) => <i key={n}>{n}</i>)}</span>
          </span>
        ) : (
          <span key={i}>{c}</span>
        )
      )}
    </span>
  );
}

function Jauge({ part, retard = 0 }) {
  const n = 30;
  return (
    <span className="jauge">
      {Array.from({ length: n }, (_, i) => (
        <i key={i} className={i < part * n ? "plein" : ""} style={{ "--i": i + retard }} />
      ))}
    </span>
  );
}

function Declaration() {
  return (
    <div className="feuille">
      <b>2042</b>
      <i style={{ width: "80%" }} /><i style={{ width: "62%" }} /><i style={{ width: "72%" }} />
      <i className="feuille__cle" style={{ width: "48%" }} /><i style={{ width: "66%" }} />
      <span>PDF</span>
    </div>
  );
}

function MessageClient() {
  return (
    <div className="message">
      <b>Votre impôt sur le revenu</b>
      <p>Bonjour,</p>
      <p>Votre déclaration est prête. Vous bénéficiez d'un remboursement de <mark>412 €</mark>.</p>
      <i style={{ width: "88%" }} /><i style={{ width: "54%" }} />
      <span>Prêt à copier</span>
    </div>
  );
}

function Releve() {
  return (
    <>
      <small>Solde du relevé</small>
      <p className="montant"><Compteur valeur="8 214,60" /> €</p>
      <span className="puce">Solde vérifié</span>
    </>
  );
}

function Tva() {
  return (
    <>
      <strong>Dus au 30/11</strong>
      {[["20 %", "2 480,00", 0.42], ["10 %", "5 070,00", 0.86], ["5,5 %", "740,00", 0.14]].map(([taux, ht, p], i) => (
        <div key={taux} className="taux">
          <p><b>{taux}</b><span>{ht} € HT</span></p>
          <Jauge part={p} retard={i * 6} />
        </div>
      ))}
    </>
  );
}

const BARRES = [2, 5, 1, 7, 6, 0, 4, 3, 8, 1, 9, 10];
function Points() {
  return (
    <>
      <div className="points__tete">
        <div><small>Justificatifs à demander</small><p className="montant"><Compteur valeur="56" /></p></div>
        <ul><li>Achats</li><li>Ventes</li><li>Attente</li></ul>
      </div>
      <div className="barres">
        {BARRES.map((h, i) => (
          <span key={i} style={{ "--i": i }}>
            <span className="barre">
              <i style={{ height: `${h * 2}%` }} /><i style={{ height: `${h * 2.4}%` }} /><i style={{ height: `${h * 5}%` }} />
            </span>
            {i + 1}
          </span>
        ))}
      </div>
    </>
  );
}

// ---------- Vignettes de la grille ----------
const VIGNETTES = {
  releves: () => (
    <div className="mini mini--table">
      <p><span>51200000</span><b>1 250,00</b></p>
      <p><span>47100000</span><b>1 250,00</b></p>
      <p className="ok"><span>Écart</span><b>0,00</b></p>
    </div>
  ),
  points: () => (
    <div className="mini mini--liste">
      <p><i />Facture du 12/11</p><p><i />Facture du 18/11</p><p><i className="fait" />Relevé de novembre</p>
    </div>
  ),
  tva: () => (
    <div className="mini mini--parts">
      <p style={{ flex: 3 }}><b>10 %</b></p><p style={{ flex: 1.4 }}><b>20 %</b></p>
    </div>
  ),
  email: () => (
    <div className="mini mini--cas"><p>Remboursement</p><p>Reste à payer</p><p>Équilibré</p></div>
  ),
  electrip: () => (
    <div className="mini mini--table">
      <p><span>01112026</span><b>10.50</b></p>
      <p><span>02112026</span><b>-3.20</b></p>
      <p className="ok"><span>Solde</span><b>7.30</b></p>
    </div>
  ),
};
