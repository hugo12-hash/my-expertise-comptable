import { zipSync } from "fflate";
import { nomsUniques } from "./pages";

/** Fabrique les PDF demandés dans le navigateur : aucun fichier n'est envoyé au serveur. */
export function fabriquer(docs, sorties, onAvancement = () => {}) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./atelier.worker.js", import.meta.url), { type: "module" });
    const finir = (action, valeur) => {
      worker.terminate();
      action(valeur);
    };
    const echec = (detail, illisible) => {
      console.error("Fabrication du PDF :", detail);
      const nom = docs.find((d) => d.id === illisible)?.nom;
      finir(reject, new Error(
        nom
          ? `« ${nom} » est trop abîmé pour être traité. Ouvrez-le dans un lecteur PDF, imprimez-le en PDF, puis réessayez avec la copie.`
          : "Le PDF n'a pas pu être créé. Si le fichier est très lourd, essayez en plusieurs fois."
      ));
    };
    worker.onerror = (e) => echec(e.message);
    worker.onmessage = ({ data }) => {
      if (data.avancement) onAvancement(data.avancement);
      else if (data.erreur) echec(data.erreur, data.illisible);
      else finir(resolve, data.resultats.map((r) => new Blob([r], { type: "application/pdf" })));
    };
    worker.postMessage({
      documents: docs.map(({ id, fichier, motDePasse }) => ({ id, fichier, motDePasse })),
      sorties: sorties.map((pages) => pages.map(({ doc, num, rot = 0 }) => ({ doc, num, rot }))),
    });
  });
}

export function telecharger(blob, nom) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nom;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Un seul PDF est téléchargé tel quel ; plusieurs partent dans une archive ZIP. */
export async function livrer(blobs, noms, nomArchive) {
  if (blobs.length === 1) {
    telecharger(blobs[0], `${noms[0]}.pdf`);
    return `${noms[0]}.pdf`;
  }
  const contenu = {};
  const uniques = nomsUniques(noms);
  for (const [i, blob] of blobs.entries()) {
    // Un PDF est déjà compressé : le stocker tel quel est bien plus rapide.
    contenu[`${uniques[i]}.pdf`] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }];
  }
  telecharger(new Blob([zipSync(contenu)], { type: "application/zip" }), `${nomArchive}.zip`);
  return `${nomArchive}.zip`;
}
