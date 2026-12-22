import test from "node:test";
import assert from "node:assert/strict";
import { eclater, ventiler } from "./tva.js";

const facture = { id: 1, ttc: 235.5, montant_origine: 235.5, partielle: false };

test("éclate une facture à partir du HT à 20 %", () => {
  const v = ventiler(facture, { 1: { eclat: { taux: ["20", "10"], ht: "17,5", saisie: 0 } } });
  assert.deepEqual([v["20"].ht, v["10"].ht], [17.5, 195]);
});

test("donne le même résultat à partir de l'autre part", () => {
  const v = ventiler(facture, { 1: { eclat: { taux: ["20", "10"], ht: "195", saisie: 1 } } });
  assert.deepEqual([v["20"].ht, v["10"].ht], [17.5, 195]);
});

test("payée en partie : le reste dû suit le prorata et redonne le solde", () => {
  const l = { id: 2, ttc: 130, montant_origine: 850, partielle: true };
  const { facture: f, du } = eclater(l, { taux: ["20", "10"], ht: "250", saisie: 0 });
  assert.equal(f[0].ttc + f[1].ttc, 850);
  assert.equal(Math.round((du[0].ttc + du[1].ttc) * 100), 13000);
  assert.equal(du[0].ttc, 45.88);
});

test("acompte : le montant saisi en positif prend le signe de la ligne", () => {
  const { du } = eclater({ ttc: -230 }, { taux: ["20", "10"], ht: "100", saisie: 0 });
  assert.deepEqual([du[0].ttc, du[1].ttc], [-120, -110]);
});

test("refuse un HT trop élevé ou manquant", () => {
  assert.match(eclater(facture, { taux: ["20", "10"], ht: "300", saisie: 0 }).erreur, /dépasse/);
  assert.match(eclater(facture, { taux: ["20", "10"], ht: "", saisie: 0 }).erreur, /Saisissez/);
});

test("deux parts au même taux s'additionnent", () => {
  const v = ventiler({ id: 3, ttc: 220 }, { 3: { eclat: { taux: ["10", "10"], ht: "50", saisie: 0 } } });
  assert.deepEqual(v, { 10: { ttc: 220, ht: 200, tva: 20 } });
});
