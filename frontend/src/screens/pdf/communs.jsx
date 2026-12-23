import React, { useEffect, useRef, useState } from "react";
import { fabriquer, livrer } from "../../lib/pdf/fabriquer";
import { nomFichier } from "../../lib/pdf/pages";
import { Message, champ, primaryBtn, smallBtn } from "../../components/ui";
import Icone from "./Icone";

export const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;

/** Lance la fabrication et suit son état ; efface le message dès que le travail change. */
export function useFabrication(docs, dependances) {
  const [etat, setEtat] = useState({});
  useEffect(() => setEtat((e) => (e.occupe ? e : {})), dependances);

  const lancer = async (sorties, noms, nomArchive) => {
    setEtat({ occupe: true, fait: 0, total: sorties.length });
    try {
      const blobs = await fabriquer(docs, sorties, (fait) => setEtat({ occupe: true, fait, total: sorties.length }));
      const propres = noms.map((n) => nomFichier(n));
      const livre = await livrer(blobs, propres, nomFichier(nomArchive ?? "documents"));
      const resultat = blobs.length === 1 ? new File(blobs, `${propres[0]}.pdf`, { type: "application/pdf" }) : null;
      setEtat({ livre, resultat, total: sorties.length });
    } catch (e) {
      setEtat({ erreur: e.message });
    }
  };
  return [etat, lancer];
}

export function BoutonPrincipal({ etat, disabled, onClick, children }) {
  return (
    <button onClick={onClick} disabled={disabled || etat.occupe} style={primaryBtn(disabled || etat.occupe, { width: "auto", minWidth: 220 })}>
      {etat.occupe ? (etat.total > 1 ? `Création ${etat.fait} / ${etat.total}…` : "Création…") : children}
    </button>
  );
}

export function Compte({ etat, onContinuer }) {
  if (etat.erreur) return <Message ton="erreur">{etat.erreur}</Message>;
  if (!etat.livre) return null;
  return (
    <Message>
      <strong>{etat.livre}</strong> est téléchargé
      {etat.total > 1 ? `, avec ${etat.total} PDF à l'intérieur.` : "."}
      {etat.resultat && onContinuer && (
        <button className="lien" onClick={() => onContinuer(etat.resultat)}>Continuer avec ce PDF</button>
      )}
    </Message>
  );
}

/** Barre du bas : nom du fichier et action, toujours visible. */
export function Barre({ nom, onNom, info, etat, onContinuer, children }) {
  return (
    <div className="barre-bas">
      <Compte etat={etat} onContinuer={onContinuer} />
      <div className="barre-bas__ligne">
      {onNom && (
        <label>
          <span>Nom du PDF</span>
          <input value={nom} onChange={(e) => onNom(e.target.value)} style={champ({ width: "100%", padding: "10px 12px", fontSize: 14 })} />
        </label>
      )}
      <span className="barre-bas__info">{info}</span>
      {children}
      </div>
    </div>
  );
}

export function BoutonOutil({ icone, children, ...props }) {
  return (
    <button {...props} style={smallBtn({ display: "inline-flex", alignItems: "center", gap: 7, opacity: props.disabled ? 0.45 : 1, cursor: props.disabled ? "default" : "pointer" })}>
      {icone && <Icone nom={icone} taille={16} />}
      {children}
    </button>
  );
}

export function MotDePasse({ demande, onValider, onPasser }) {
  const dialogue = useRef(null);
  const [valeur, setValeur] = useState("");
  const [occupe, setOccupe] = useState(false);
  useEffect(() => {
    dialogue.current.showModal();
  }, []);

  return (
    <dialog ref={dialogue} className="mot-de-passe" onCancel={(e) => { e.preventDefault(); onPasser(); }}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setOccupe(true);
          await onValider(valeur);
          setOccupe(false);
        }}
      >
        <h2>PDF protégé</h2>
        <p>Saisissez le mot de passe de « {demande.fichier.name} ». Il reste sur votre ordinateur.</p>
        <input type="password" aria-label="Mot de passe du PDF" autoFocus value={valeur} onChange={(e) => setValeur(e.target.value)} style={champ({ width: "100%", padding: "12px 14px", fontSize: 15 })} />
        {demande.incorrect && <Message ton="erreur">Ce mot de passe ne fonctionne pas.</Message>}
        <div>
          <button type="button" onClick={onPasser} style={smallBtn({ padding: "12px 16px" })}>Ignorer ce fichier</button>
          <button type="submit" disabled={!valeur || occupe} style={primaryBtn(!valeur || occupe, { width: "auto", padding: "12px 20px" })}>Ouvrir</button>
        </div>
      </form>
    </dialog>
  );
}
