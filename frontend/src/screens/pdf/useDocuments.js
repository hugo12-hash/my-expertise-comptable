import { useEffect, useMemo, useRef, useState } from "react";
import { MotDePasseRequis, fermerPdf, ouvrirPdf } from "../../lib/pdf/lecture";

let compteur = 0;

/** Fichiers ouverts dans le module, partagés entre les quatre outils. */
export function useDocuments() {
  const [docs, setDocs] = useState([]);
  const [occupe, setOccupe] = useState(0);
  const [erreurs, setErreurs] = useState([]);
  const [verrouilles, setVerrouilles] = useState([]); // [{ fichier, incorrect }]
  const courants = useRef(docs);
  courants.current = docs;

  // Libère la mémoire en quittant le module.
  useEffect(() => () => courants.current.forEach((d) => fermerPdf(d.pdf)), []);

  const ouvrir = async (fichier, motDePasse) => {
    const pdf = await ouvrirPdf(fichier, motDePasse);
    return { id: `d${++compteur}`, nom: fichier.name.replace(/\.pdf$/i, ""), fichier, motDePasse, pdf, nb: pdf.numPages };
  };

  const ajouter = async (fichiers) => {
    setErreurs([]);
    setOccupe((n) => n + 1);
    for (const fichier of fichiers) {
      try {
        const doc = await ouvrir(fichier);
        setDocs((l) => [...l, doc]);
      } catch (e) {
        if (e instanceof MotDePasseRequis) setVerrouilles((l) => [...l, { fichier, incorrect: false }]);
        else setErreurs((l) => [...l, `${fichier.name} : ${e.message.charAt(0).toLowerCase()}${e.message.slice(1)}`]);
      }
    }
    setOccupe((n) => n - 1);
  };

  const deverrouiller = async (motDePasse) => {
    const [{ fichier }] = verrouilles;
    try {
      const doc = await ouvrir(fichier, motDePasse);
      setDocs((l) => [...l, doc]);
      setVerrouilles((l) => l.slice(1));
    } catch {
      setVerrouilles((l) => [{ fichier, incorrect: true }, ...l.slice(1)]);
    }
  };

  const retirer = (id) => {
    const doc = docs.find((d) => d.id === id);
    setDocs((l) => l.filter((d) => d.id !== id));
    if (doc) setTimeout(() => fermerPdf(doc.pdf), 0);
  };

  const vider = () => {
    const anciens = docs;
    setDocs([]);
    setErreurs([]);
    setVerrouilles([]);
    setTimeout(() => anciens.forEach((d) => fermerPdf(d.pdf)), 0);
  };

  const pages = useMemo(
    () =>
      docs.flatMap((d) =>
        Array.from({ length: d.nb }, (_, i) => ({
          id: `${d.id}-${i + 1}`, doc: d.id, num: i + 1, rot: 0, pdf: d.pdf, fichier: d.nom,
        }))
      ),
    [docs]
  );

  return {
    docs, pages, erreurs, occupe: occupe > 0, verrouille: verrouilles[0],
    ajouter, retirer, vider, deverrouiller, reordonner: setDocs,
    passerVerrouille: () => setVerrouilles((l) => l.slice(1)),
  };
}
