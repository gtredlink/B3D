/** Barème de carrosserie (`pieces.ts`) : ordres de grandeur d'un vrai devis, pour tout le parc. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { factureChoc } from "../outils/pieces.ts";
import { creerDegats } from "../src/degats.ts";
import { MOTOS } from "../src/motos.ts";
import { tauxHoraire } from "../src/pieces.ts";
import { baremePour, factureReparation, prixVehicule } from "../src/valeur.ts";
import { VOITURES } from "../src/voitures.ts";

const voiture = (id: string) => VOITURES.find((f) => f.id === id)!;
test("devis de choc : une citadine moderne coûte des milliers d'euros dès 40 km/h, avec le détail des pièces", () => {
  const f = voiture("pastille"), petit = factureChoc(f, 15).total, moyen = factureChoc(f, 25).total, gros = factureChoc(f, 40);
  assert.ok(petit > 200 && petit < 800, `15 km/h : ${petit} €`); assert.ok(moyen > 1500 && moyen < 3500, `25 km/h : ${moyen} €`); assert.ok(gros.total > 5000 && gros.total < 9000, `40 km/h : ${gros.total} €`);
  for (const n of ["pare-chocs avant", "capot", "airbags et ceintures"]) assert.ok(gros.lignes.some((l) => l.nom === n), n);
  const piece = gros.lignes.reduce((s, l) => s + l.piece, 0) / gros.total; assert.ok(piece > 0.5 && piece < 0.8, `pièces : ${Math.round(100 * piece)} %`);
  assert.ok(!factureChoc(voiture("musette"), 40).lignes.some((l) => l.nom.startsWith("airbags")), "pas d'airbag sur une ancienne");
});
test("devis de choc : tout le parc croît avec la vitesse, sans dépasser la valeur du véhicule", () => {
  for (const f of [...VOITURES, ...MOTOS]) {
    let avant = -1; for (const v of [15, 25, 40, 60, 90]) { const x = factureChoc(f, v); assert.ok(x.total >= avant * 0.95, `${f.id} à ${v} km/h : ${x.total} après ${avant}`); assert.ok(x.total <= prixVehicule(f), f.id); assert.equal(x.total, x.lignes.reduce((s, l) => s + l.cout, 0), f.id); for (const l of x.lignes) assert.equal(l.cout, l.piece + l.main); avant = x.total; }
    const t = tauxHoraire(baremePour(f)); assert.ok(t >= 70 && t <= 190); assert.equal(factureReparation(creerDegats(), baremePour(f)).total, 0);
  }
});
test("devis de choc : la moindre marque se redresse", () => {
  for (const id of ["pastille", "gt3rs"]) for (const total of [0.001, 0.01, 0.05]) { const d = creerDegats(); d.total = total; const f = factureReparation(d, baremePour(voiture(id))); assert.ok(f.total >= 70, `${id} ${total} : ${f.total} €`); }
});
