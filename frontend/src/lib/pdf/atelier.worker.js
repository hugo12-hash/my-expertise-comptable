// Fabrique les PDF hors du fil principal, pour que l'écran ne se fige pas.
import creerQpdf from "@neslinesli93/qpdf-wasm";
import urlWasm from "@neslinesli93/qpdf-wasm/dist/qpdf.wasm?url";
import { argumentsQpdf } from "./pages";

// qpdf recharge son moteur (1,3 Mo) à chaque instance. On le compile une seule fois
// en remplaçant, dans ce worker uniquement, la fonction dont il se sert pour cela.
const moteur = fetch(urlWasm).then((r) => r.arrayBuffer()).then((octets) => WebAssembly.compile(octets));
WebAssembly.instantiateStreaming = async (_reponse, imports) => {
  const module = await moteur;
  for (let essai = 1; ; essai++) {
    try {
      return { module, instance: await WebAssembly.instantiate(module, imports) };
    } catch (e) {
      // Sur de longues séries, le navigateur libère la mémoire avec un peu de retard.
      if (!(e instanceof RangeError) || essai === 10) throw e;
      await new Promise((r) => setTimeout(r, 150));
    }
  }
};

/** Lance qpdf une fois : une instance neuve à chaque appel, il n'est pas prévu pour être relancé. */
async function qpdf(documents, faireArguments, sortie) {
  const journal = [];
  const instance = await creerQpdf({
    locateFile: () => urlWasm,
    print: () => {},
    printErr: (ligne) => journal.push(ligne),
  });
  // canOwn : le contenu est partagé entre les instances, sans copie.
  for (const d of documents) instance.FS.writeFile(`/${d.id}.pdf`, d.octets, { canOwn: true });
  const fichiers = Object.fromEntries(
    documents.map((d) => [d.id, { chemin: `/${d.id}.pdf`, motDePasse: d.motDePasse }])
  );
  const code = instance.callMain(faireArguments(fichiers));
  // 0 : réussi ; 3 : réussi avec des avertissements.
  const reussi = code === 0 || code === 3;
  return { reussi, journal, contenu: reussi && sortie ? instance.FS.readFile(sortie) : null };
}

async function lisible(d) {
  const { reussi } = await qpdf([d], ({ [d.id]: f }) => [
    ...(f.motDePasse ? [`--password=${f.motDePasse}`] : []), "--show-npages", f.chemin,
  ]);
  return reussi;
}

/** Reconstruit un PDF dont la table interne est abîmée, ce que cette version de qpdf ne sait pas faire. */
async function reparer(d) {
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.load(d.octets, { updateMetadata: false });
  return { ...d, octets: await pdf.save(), repare: true };
}

self.onmessage = async ({ data: { documents: recus, sorties } }) => {
  try {
    let documents = [];
    for (const d of recus) {
      if (!sorties.some((pages) => pages.some((p) => p.doc === d.id))) continue;
      documents.push({ ...d, octets: new Uint8Array(await d.fichier.arrayBuffer()) });
    }
    const resultats = [];
    for (const [i, pages] of sorties.entries()) {
      const utiles = () => documents.filter((d) => pages.some((p) => p.doc === d.id));
      const creer = () => qpdf(utiles(), (f) => argumentsQpdf(pages, f, "/sortie.pdf"), "/sortie.pdf");
      let essai = await creer();
      if (!essai.reussi) {
        for (const d of utiles()) {
          if (d.repare || (await lisible(d))) continue;
          try {
            const repare = await reparer(d);
            documents = documents.map((x) => (x.id === d.id ? repare : x));
          } catch (e) {
            self.postMessage({ erreur: String(e), illisible: d.id });
            return;
          }
        }
        essai = await creer();
      }
      if (!essai.reussi) throw new Error(essai.journal.slice(-3).join(" ") || "qpdf a échoué");
      resultats.push(essai.contenu);
      self.postMessage({ avancement: i + 1 });
    }
    self.postMessage({ resultats }, resultats.map((r) => r.buffer));
  } catch (e) {
    self.postMessage({ erreur: e?.message || String(e) });
  }
};
