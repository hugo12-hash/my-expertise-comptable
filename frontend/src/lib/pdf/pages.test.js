import test from "node:test";
import assert from "node:assert/strict";
import {
  argumentsQpdf, construireParties, coupesDepuisPlages, deplacer, ecrirePlages, lirePlages, nomFichier, nomsUniques,
} from "./pages.js";

const pages = Array.from({ length: 6 }, (_, i) => ({ id: `p${i + 1}`, doc: "a", num: i + 1, rot: 0 }));
const ids = (l) => l.map((p) => p.id).join(" ");

test("lit et écrit des plages", () => {
  assert.deepEqual(lirePlages("1-3, 5", 6), { groupes: [[1, 2, 3], [5]] });
  assert.deepEqual(lirePlages("2 à 3;6", 6), { groupes: [[2, 3], [6]] });
  assert.match(lirePlages("1-9", 6).erreur, /page 9/);
  assert.match(lirePlages("3-1", 6).erreur, /valide/);
  assert.match(lirePlages("abc", 6).erreur, /plage/);
  assert.match(lirePlages(" ", 6).erreur, /au moins/);
  assert.equal(ecrirePlages([1, 2, 3, 5, 4]), "1-3, 5, 4");
});

test("les coupes forment des parties", () => {
  assert.deepEqual(construireParties(pages, new Set(["p3"])).map(ids), ["p1 p2 p3", "p4 p5 p6"]);
  assert.deepEqual(construireParties(pages, new Set()).map(ids), ["p1 p2 p3 p4 p5 p6"]);
  // Une coupe après la dernière page ne crée pas de partie vide.
  assert.equal(construireParties(pages, new Set(["p6"])).length, 1);
});

test("les plages deviennent des coupes et écartent les pages absentes", () => {
  const { coupes, exclues } = coupesDepuisPlages(pages, [[1, 2], [5]]);
  assert.deepEqual(construireParties(pages, coupes).map(ids), ["p1 p2", "p3 p4", "p5", "p6"]);
  assert.deepEqual([...exclues], ["p3", "p6"]);
  assert.match(coupesDepuisPlages(pages, [[4, 5], [1]]).erreur, /Organiser/);
});

test("déplace une ou plusieurs pages", () => {
  assert.equal(ids(deplacer(pages, new Set(["p1"]), "p3")), "p2 p3 p1 p4 p5 p6");
  assert.equal(ids(deplacer(pages, new Set(["p5"]), "p2")), "p1 p5 p2 p3 p4 p6");
  assert.equal(ids(deplacer(pages, new Set(["p2", "p5"]), "p1")), "p2 p5 p1 p3 p4 p6");
});

test("noms de fichiers valides et uniques", () => {
  assert.equal(nomFichier("Prêt 1/2 : LCL.pdf"), "Prêt 1 2 LCL");
  assert.equal(nomFichier("  "), "document");
  assert.deepEqual(nomsUniques(["a", "A", "b"]), ["a", "A (2)", "b"]);
});

test("arguments qpdf : documents mêlés, mot de passe et rotations", () => {
  const l = [
    { doc: "a", num: 1, rot: 0 }, { doc: "a", num: 2, rot: 90 },
    { doc: "b", num: 4, rot: 0 }, { doc: "a", num: 3, rot: 90 },
  ];
  const fichiers = { a: { chemin: "/a.pdf" }, b: { chemin: "/b.pdf", motDePasse: "x y" } };
  assert.deepEqual(argumentsQpdf(l, fichiers, "/s.pdf"), [
    "--empty", "--pages", "/a.pdf", "1-2", "/b.pdf", "--password=x y", "4", "/a.pdf", "3", "--",
    "--rotate=+90:2,4", "/s.pdf",
  ]);
});
