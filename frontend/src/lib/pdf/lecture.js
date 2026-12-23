// Lecture et aperçu des pages avec pdf.js.
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import urlWorker from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";

pdfjs.GlobalWorkerOptions.workerSrc = urlWorker;

export class MotDePasseRequis extends Error {
  constructor(incorrect) {
    super("Mot de passe requis");
    this.incorrect = incorrect;
  }
}

/** Ouvre un PDF. Lève MotDePasseRequis si le fichier est protégé à l'ouverture. */
export async function ouvrirPdf(fichier, motDePasse) {
  const tache = pdfjs.getDocument({
    data: await fichier.arrayBuffer(),
    password: motDePasse,
    cMapUrl: "/pdfjs/cmaps/",
    standardFontDataUrl: "/pdfjs/standard_fonts/",
    wasmUrl: "/pdfjs/wasm/",
    iccUrl: "/pdfjs/iccs/",
  });
  try {
    return await tache.promise;
  } catch (e) {
    if (e?.name === "PasswordException") {
      throw new MotDePasseRequis(e.code === pdfjs.PasswordResponses.INCORRECT_PASSWORD);
    }
    throw new Error("Ce fichier n'est pas un PDF lisible.");
  }
}

/** Dessine une page dans un canvas, à la largeur (en pixels) demandée. */
export async function dessiner(pdf, num, cote) {
  const page = await pdf.getPage(num);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: cote / Math.max(base.width, base.height) });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  await page.render({ canvas, viewport }).promise;
  page.cleanup();
  return canvas;
}

// Vignettes : gardées en mémoire tant que le document est ouvert, trois à la fois.
const cache = new WeakMap();
const attente = [];
let enCours = 0;

function suivante() {
  if (enCours >= 3 || !attente.length) return;
  enCours++;
  const { tache, resolve, reject } = attente.shift();
  tache().then(resolve, reject).finally(() => {
    enCours--;
    suivante();
  });
}

export function vignette(pdf, num) {
  if (!cache.has(pdf)) cache.set(pdf, new Map());
  const pages = cache.get(pdf);
  if (!pages.has(num)) {
    pages.set(num, new Promise((resolve, reject) => {
      attente.push({
        resolve,
        reject,
        tache: async () => {
          const canvas = await dessiner(pdf, num, 520);
          const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.85));
          return { url: URL.createObjectURL(blob), largeur: canvas.width, hauteur: canvas.height };
        },
      });
      suivante();
    }));
  }
  return pages.get(num);
}

/** Ferme le document et libère ses vignettes. */
export function fermerPdf(pdf) {
  for (const v of cache.get(pdf)?.values() ?? []) v.then(({ url }) => URL.revokeObjectURL(url), () => {});
  cache.delete(pdf);
  pdf.loadingTask.destroy();
}
