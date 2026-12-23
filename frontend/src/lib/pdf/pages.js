// Calculs sur les pages, sans dépendance à l'interface ni aux bibliothèques PDF.
// Une page = { id, doc, num, rot } : document, numéro (dès 1) et rotation ajoutée.

/** « 1-3, 5 » → { groupes: [[1, 2, 3], [5]] } ou { erreur }. */
export function lirePlages(texte, total) {
  const groupes = [];
  for (const brut of texte.split(/[,;]/)) {
    const morceau = brut.trim();
    if (!morceau) continue;
    const m = morceau.match(/^(\d+)(?:\s*[-–à]\s*(\d+))?$/);
    if (!m) return { erreur: `« ${morceau} » n'est pas une plage. Exemple : 1-3, 5` };
    const debut = Number(m[1]);
    const fin = Number(m[2] ?? m[1]);
    if (debut < 1 || fin < debut) return { erreur: `« ${morceau} » n'est pas une plage valide.` };
    if (fin > total) return { erreur: `La page ${fin} n'existe pas : il y a ${total} page${total > 1 ? "s" : ""}.` };
    groupes.push(Array.from({ length: fin - debut + 1 }, (_, i) => debut + i));
  }
  return groupes.length ? { groupes } : { erreur: "Saisissez au moins une page. Exemple : 1-3, 5" };
}

/** [1, 2, 3, 5] → « 1-3, 5 ». */
export function ecrirePlages(numeros, separateur = ", ") {
  const morceaux = [];
  for (let i = 0; i < numeros.length; i++) {
    let j = i;
    while (numeros[j + 1] === numeros[j] + 1) j++;
    morceaux.push(j > i ? `${numeros[i]}-${numeros[j]}` : `${numeros[i]}`);
    i = j;
  }
  return morceaux.join(separateur);
}

/** Regroupe les pages en parties ; « coupes » contient les id des pages suivies d'une coupe. */
export function construireParties(pages, coupes) {
  const parties = [];
  let courante = [];
  pages.forEach((p, i) => {
    courante.push(p);
    if (coupes.has(p.id) || i === pages.length - 1) {
      parties.push(courante);
      courante = [];
    }
  });
  return parties;
}

/** Coupes et pages à écarter pour garder les plages données (numéros dans l'ordre affiché). */
export function coupesDepuisPlages(pages, groupes) {
  const coupes = new Set();
  const gardees = new Set();
  let precedent = 0;
  for (const g of groupes) {
    if (g[0] <= precedent) {
      return { erreur: "Les plages doivent se suivre sans se chevaucher. Pour changer l'ordre, utilisez Organiser." };
    }
    if (g[0] > 1) coupes.add(pages[g[0] - 2].id);
    const fin = g[g.length - 1];
    if (fin < pages.length) coupes.add(pages[fin - 1].id);
    gardees.add(pages[g[0] - 1].id);
    precedent = fin;
  }
  const exclues = new Set(
    construireParties(pages, coupes).map((p) => p[0].id).filter((id) => !gardees.has(id))
  );
  return { coupes, exclues };
}

/** Déplace les éléments choisis, dans leur ordre actuel, à la place de l'élément « vers ». */
export function deplacer(pages, ids, vers) {
  if (ids.has(vers)) return pages;
  const deplacees = pages.filter((p) => ids.has(p.id));
  const reste = pages.filter((p) => !ids.has(p.id));
  const versLaDroite = pages.findIndex((p) => ids.has(p.id)) < pages.findIndex((p) => p.id === vers);
  const i = reste.findIndex((p) => p.id === vers) + (versLaDroite ? 1 : 0);
  return [...reste.slice(0, i), ...deplacees, ...reste.slice(i)];
}

/** Nom de fichier accepté par Windows, sans extension. */
export function nomFichier(nom, defaut = "document") {
  const propre = nom
    .replace(/\.pdf$/i, "")
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/[. ]+$/, "")
    .trim();
  return propre || defaut;
}

/** Évite deux fichiers du même nom dans une même archive. */
export function nomsUniques(noms) {
  const vus = new Set();
  return noms.map((nom) => {
    let candidat = nom;
    for (let n = 2; vus.has(candidat.toLowerCase()); n++) candidat = `${nom} (${n})`;
    vus.add(candidat.toLowerCase());
    return candidat;
  });
}

/**
 * Arguments qpdf pour fabriquer un PDF à partir de pages de plusieurs documents.
 * « fichiers » : { [doc]: { chemin, motDePasse } }.
 */
export function argumentsQpdf(pages, fichiers, sortie) {
  const args = ["--empty", "--pages"];
  for (let i = 0; i < pages.length; ) {
    const { doc } = pages[i];
    const numeros = [];
    while (i < pages.length && pages[i].doc === doc) numeros.push(pages[i++].num);
    const { chemin, motDePasse } = fichiers[doc];
    args.push(chemin);
    if (motDePasse) args.push(`--password=${motDePasse}`);
    args.push(ecrirePlages(numeros, ","));
  }
  args.push("--");
  for (const angle of [90, 180, 270]) {
    const concernees = pages.flatMap((p, i) => (p.rot === angle ? [i + 1] : []));
    if (concernees.length) args.push(`--rotate=+${angle}:${ecrirePlages(concernees, ",")}`);
  }
  args.push(sortie);
  return args;
}
