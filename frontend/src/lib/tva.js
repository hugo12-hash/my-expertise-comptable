// Calculs du module TVA clients, sans dépendance à l'interface.

export const arrondi = (n) => Math.round((n + Math.sign(n) * Number.EPSILON) * 100) / 100;

export const nombre = (s) => parseFloat(String(s ?? "").replace(/[\s\u00a0\u202f]/g, "").replace(",", "."));

export function part(ttc, taux) {
  const ht = arrondi(ttc / (1 + Number(taux) / 100));
  return { ttc: arrondi(ttc), ht, tva: arrondi(ttc - ht) };
}

/**
 * Éclate une facture en deux taux à partir d'un seul montant HT saisi.
 *
 * eclat = { taux: [t1, t2], ht: "17,50", saisie: 0 | 1 } ; « saisie » indique la
 * part dont le HT est saisi, l'autre prend le reste. Les montants sont ceux de la
 * facture d'origine : si elle est payée en partie, le reste dû suit au prorata.
 *
 * Renvoie { facture: [part, part], du: [part, part] } ou { erreur }.
 */
export function eclater(ligne, eclat) {
  const { taux, saisie } = eclat;
  if (!taux[0] || !taux[1]) return { erreur: "Choisissez les deux taux." };
  const ht = nombre(eclat.ht);
  if (Number.isNaN(ht)) return { erreur: "Saisissez le HT d'une des deux parts." };

  const signe = ligne.ttc < 0 ? -1 : 1;
  const total = ligne.partielle ? ligne.montant_origine : ligne.ttc;
  const htSaisi = arrondi(Math.abs(ht)) * signe;
  const ttcSaisi = arrondi(htSaisi * (1 + Number(taux[saisie]) / 100));
  const ttcReste = arrondi(total - ttcSaisi);
  if (ttcReste * signe < 0) return { erreur: "Ce HT dépasse le montant de la facture." };

  const facture = [];
  facture[saisie] = { ht: htSaisi, ttc: ttcSaisi, tva: arrondi(ttcSaisi - htSaisi) };
  facture[1 - saisie] = part(ttcReste, taux[1 - saisie]);
  if (!ligne.partielle) return { facture, du: facture };

  const du0 = arrondi((facture[0].ttc * ligne.ttc) / total);
  return { facture, du: [part(du0, taux[0]), part(ligne.ttc - du0, taux[1])] };
}

/** Ventilation d'une ligne par taux : celle de la facture, sinon le choix fait à l'écran. */
export function ventiler(ligne, choix) {
  if (ligne.ventilation) return ligne.ventilation;
  const c = choix[ligne.id];
  if (c?.eclat) {
    const { du, erreur } = eclater(ligne, c.eclat);
    if (erreur) return null;
    const [t1, t2] = c.eclat.taux;
    return t1 === t2 ? { [t1]: part(ligne.ttc, t1) } : { [t1]: du[0], [t2]: du[1] };
  }
  return c?.taux ? { [c.taux]: part(ligne.ttc, c.taux) } : null;
}
