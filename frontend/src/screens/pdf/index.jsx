import React, { useRef, useState } from "react";
import { Link, NavLink, Navigate, useNavigate, useParams } from "react-router-dom";
import ModuleShell from "../../components/ModuleShell";
import FileDrop from "../../components/FileDrop";
import { Message } from "../../components/ui";
import { BoutonOutil, MotDePasse } from "./communs";
import { OUTILS } from "./outils";
import { useDocuments } from "./useDocuments";
import Decouper from "./Decouper";
import Extraire from "./Extraire";
import Fusionner from "./Fusionner";
import Organiser from "./Organiser";
import Icone from "./Icone";
import "./pdf.css";

const ECRANS = { fusionner: Fusionner, decouper: Decouper, extraire: Extraire, organiser: Organiser };

export default function Pdf() {
  const { outil } = useParams();
  const navigate = useNavigate();
  const d = useDocuments();
  const choixFichiers = useRef(null);
  const [survol, setSurvol] = useState(false);
  // Un outil déjà ouvert garde son travail quand on change d'onglet.
  const [ouverts, setOuverts] = useState([]);
  const [session, setSession] = useState(0);

  const actuel = OUTILS.find((o) => o.id === outil);
  if (outil && !actuel) return <Navigate to="/pdf" replace />;
  if (actuel && d.docs.length && !ouverts.includes(outil)) setOuverts([...ouverts, outil]);

  const recommencer = () => {
    d.vider();
    setOuverts([]);
    setSession((n) => n + 1);
  };
  const continuer = async (fichier) => {
    recommencer();
    await d.ajouter([fichier]);
  };

  return (
    <div
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setSurvol(true);
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setSurvol(false)}
      onDrop={(e) => {
        if (!e.dataTransfer.files.length) return;
        e.preventDefault();
        setSurvol(false);
        d.ajouter([...e.dataTransfer.files]);
      }}
    >
      <ModuleShell
        titre={actuel?.titre ?? "Que faire de vos PDF ?"}
        intro={actuel?.intro ?? "Les fichiers restent sur votre ordinateur : tout se passe dans le navigateur."}
        largeur={1320}
        compact={Boolean(actuel && d.docs.length)}
        onReset={d.docs.length ? recommencer : null}
      >
        {actuel ? (
          <nav className="onglets" aria-label="Outils PDF">
            {OUTILS.map((o) => <NavLink key={o.id} to={`/pdf/${o.id}`}>{o.nom}</NavLink>)}
          </nav>
        ) : (
          <div className="choix-outil">
            {OUTILS.map((o) => (
              <Link key={o.id} to={`/pdf/${o.id}`} className="case">
                <div className="case__visuel" aria-hidden="true"><Dessin outil={o.id} /></div>
                <h2>{o.nom}</h2>
                <p>{o.desc}</p>
              </Link>
            ))}
          </div>
        )}

        {actuel && (d.docs.length === 0 ? (
          <FileDrop
            multiple
            accept=".pdf,application/pdf"
            invite={outil === "fusionner" ? "Glissez vos PDF ici" : "Glissez votre PDF ici"}
            onFile={d.ajouter}
            occupe={d.occupe}
          />
        ) : (
          <div className="fichiers">
            {outil !== "fusionner" && d.docs.map((doc) => (
              <span key={doc.id} className="fichiers__un">
                {doc.nom}
                <button className="btn-icone" onClick={() => (d.docs.length === 1 ? recommencer() : d.retirer(doc.id))} aria-label={`Retirer ${doc.nom}`}><Icone nom="croix" taille={13} /></button>
              </span>
            ))}
            <BoutonOutil icone="plus" onClick={() => choixFichiers.current.click()} disabled={d.occupe}>
              {d.occupe ? "Lecture en cours…" : "Ajouter des PDF"}
            </BoutonOutil>
            <input
              ref={choixFichiers}
              type="file"
              accept=".pdf,application/pdf"
              multiple
              hidden
              onChange={(e) => {
                d.ajouter([...e.target.files]);
                e.target.value = "";
              }}
            />
          </div>
        ))}
        {d.erreurs.map((e) => <Message key={e} ton="erreur">{e}</Message>)}

        {d.docs.length > 0 && ouverts.map((id) => {
          const Ecran = ECRANS[id];
          return (
            <div key={`${session}-${id}`} hidden={id !== outil}>
              <Ecran
                docs={d.docs}
                pages={d.pages}
                onReordonner={d.reordonner}
                onRetirer={(doc) => (d.docs.length === 1 ? recommencer() : d.retirer(doc))}
                onContinuer={continuer}
              />
            </div>
          );
        })}
        {actuel && d.docs.length > 0 && (
          <p className="note note--bas">
            Pour enchaîner deux outils, enregistrez puis choisissez « Continuer avec ce PDF ».{" "}
            <button className="lien" onClick={() => navigate("/pdf")}>Voir tous les outils PDF</button>
          </p>
        )}
      </ModuleShell>

      {survol && <div className="survol-fichiers" aria-hidden="true">Déposez vos PDF</div>}
      {d.verrouille && (
        <MotDePasse key={d.verrouille.fichier.name} demande={d.verrouille} onValider={d.deverrouiller} onPasser={d.passerVerrouille} />
      )}
    </div>
  );
}

function Dessin({ outil }) {
  return <div className={`dessin dessin--${outil}`}><i /><i /><i /></div>;
}
