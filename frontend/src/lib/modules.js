// Liste unique des modules : accueil, navigation et titres s'en servent.
export const MODULES = [
  {
    id: "pdf",
    route: "/pdf",
    court: "PDF",
    label: "Outils PDF",
    desc: "Fusionner, découper, extraire des pages ou les réorganiser, avec un aperçu de chaque page.",
  },
  {
    id: "releves",
    route: "/releves",
    court: "Relevés",
    label: "Relevés bancaires",
    desc: "Un PDF natif ou scanné devient un Excel comptable, contreparties comprises.",
  },
  {
    id: "points",
    route: "/points",
    court: "Points",
    label: "Points en suspens",
    desc: "L'export ACD donne la liste des justificatifs à demander au client.",
  },
  {
    id: "tva",
    route: "/tva",
    court: "TVA",
    label: "TVA clients",
    desc: "Les dus clients sont ventilés par taux, prêts à coller dans Excel.",
  },
  {
    id: "email",
    route: "/email",
    court: "Email fiscal",
    label: "Email fiscal",
    desc: "La déclaration PDF donne le message client, rédigé selon le solde.",
  },
];
