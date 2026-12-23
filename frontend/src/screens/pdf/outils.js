// Les sous-modules du module PDF, dans l'ordre des onglets.
export const OUTILS = [
  {
    id: "fusionner",
    nom: "Fusionner",
    titre: "Fusionner des PDF",
    desc: "Réunir plusieurs PDF en un seul.",
    intro: "Glissez les fichiers dans l'ordre voulu. Ils seront réunis de gauche à droite.",
  },
  {
    id: "decouper",
    nom: "Découper",
    titre: "Découper un PDF",
    desc: "Séparer un scan en plusieurs documents.",
    intro: "Cliquez entre deux pages pour couper. Chaque couleur devient un PDF, que vous pouvez nommer.",
  },
  {
    id: "extraire",
    nom: "Extraire",
    titre: "Extraire des pages",
    desc: "Ne garder que les pages utiles.",
    intro: "Cliquez sur les pages à garder. Maj + clic sélectionne toutes les pages entre deux clics.",
  },
  {
    id: "organiser",
    nom: "Organiser",
    titre: "Organiser les pages",
    desc: "Déplacer, pivoter ou supprimer des pages.",
    intro: "Glissez une page pour la déplacer. Cliquez dessus pour en choisir plusieurs, puis pivotez-les ou supprimez-les.",
  },
];
