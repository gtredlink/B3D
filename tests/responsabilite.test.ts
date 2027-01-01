// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { declarer, lirePolice } from "../src/assurance.ts";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { appliquerImpactDegats, creerDegats, reparerDegats } from "../src/degats.ts";
import { reglerPerte } from "../src/epave.ts";
import { type Constat, coutAutrui, juger, type Mobile, type Temoignage } from "../src/responsabilite.ts";
import { TraficReseau } from "../src/trafic.ts";
import { factureReparation, partTiers } from "../src/valeur.ts";

// Le joueur roule vers −z, à x = 1,75 : l'axe de la route est en x = 0.
const auto = (x: number, z: number, cap = 0, v = 14): Mobile => ({ x, z, cap, vx: Math.sin(cap) * v, vz: -Math.cos(cap) * v, dl: 0.9, dL: 2.1 });
const T: Temoignage = { epave: false, faute: null, axe: 1.75, deboite: false, noeud: null };
const N: NonNullable<Temoignage["noeud"]> = { giratoire: false, engageO: true, dansAnneauJ: false, feuJ: false, feuO: false, rangJ: 2, rangO: 2, gaucheO: false };
const cas = (joueur: Mobile, autre: Mobile, temoin: Partial<Temoignage> = {}, o: Partial<Constat> = {}) => juger({ joueur, autre, temoin: { ...T, ...temoin }, deporteJ: false, horsRoute: false, ...o });
const DROITE = -Math.PI / 2, GAUCHE = Math.PI / 2;

test("torts : arrière contre avant, arrêt, marche arrière", () => {
  assert.equal(cas(auto(1.75, 0), auto(1.75, 4.1, 0, 20)).part, 0, "percuté par l'arrière"); assert.equal(cas(auto(1.75, 0, 0, 20), auto(1.75, -4.1)).part, 1, "on percute");
  assert.equal(cas(auto(1.75, 0), auto(1.75, 4.1, 0, 20), {}, { deporteJ: true }).part, 1, "queue de poisson"); assert.equal(cas(auto(1.75, 0, 0, 0), auto(4.5, 0, DROITE)).part, 0, "à l'arrêt");
  assert.equal(cas(auto(1.75, 0, 0, -3), auto(1.75, 4.1, 0, 0)).part, 1, "en reculant");
});
test("torts : face à face et changement de file", () => {
  assert.equal(cas(auto(1.75, 0), auto(1, -4, Math.PI), { axe: -1 }).part, 0, "il est de notre côté"); assert.equal(cas(auto(-1.2, 0), auto(-1.75, -4, Math.PI)).part, 1, "on est du sien");
  assert.equal(cas(auto(0.3, 0), auto(0.3, -4, Math.PI), { axe: -0.3 }).part, 0.5, "chacun mord"); assert.equal(cas(auto(-1.2, 0, 0, 0), auto(-1.75, -4, Math.PI)).part, 1, "arrêté du mauvais côté");
  assert.equal(cas(auto(1.75, 0), auto(-0.1, 0.5), { deboite: true }).part, 0); assert.equal(cas(auto(1.75, 0), auto(3.5, 0.5), {}, { deporteJ: true }).part, 1); assert.equal(cas(auto(1.75, 0), auto(3.5, 0.5)).part, 0.5);
});
test("torts : carrefours", () => {
  const c = (n: Partial<typeof N>, cap = DROITE, o: Partial<Temoignage> = {}) => cas(auto(1.75, 0), auto(cap === DROITE ? 4.5 : -1, 0, cap), { noeud: { ...N, ...n }, ...o }).part;
  assert.equal(c({}), 1, "il vient de droite"); assert.equal(c({}, GAUCHE), 0, "il vient de gauche"); assert.equal(c({ rangJ: 1 }), 0, "route prioritaire"); assert.equal(c({ rangO: 1 }, GAUCHE), 1);
  assert.equal(c({ feuJ: true, rangJ: 1 }), 1, "feu grillé"); assert.equal(c({ feuO: true }), 0); assert.equal(c({}, DROITE, { faute: "priorite" }), 0);
  assert.equal(c({ giratoire: true, dansAnneauJ: true, engageO: false }), 0); assert.equal(c({ giratoire: true }), 1); assert.equal(c({ rangJ: null }, GAUCHE), 0.5, "arrivée inconnue"); assert.equal(cas(auto(1.75, 0), auto(-1, 0, GAUCHE), { noeud: N }, { horsRoute: true }).part, 1, "sortie de champ");
  assert.equal(cas(auto(1.75, 0), auto(1.75, -4, Math.PI - 0.5), { noeud: { ...N, gaucheO: true } }).part, 0, "il tourne à gauche devant nous");
});
test("torts : épave qui glisse sur nous ou que l'on heurte", () => {
  assert.equal(cas(auto(1.75, 0, 0, 3), auto(1.75, -4, Math.PI, 15), { epave: true }).part, 0); assert.equal(cas(auto(1.75, 0, 0, 15), auto(1.75, -4, 1, 0), { epave: true }).part, 1);
});
test("non responsable : rien à payer, avec ou sans assurance, et pas de malus", () => {
  const d = creerDegats(); appliquerImpactDegats(d, 0, 2, 14, false); const f0 = factureReparation(d, 20_000, "eco"); assert.ok(f0.aPayer > 0); d.tiers = f0.total;
  for (const a of ["aucune", "eco", "franchise", "tous"] as const) { const f = factureReparation(d, 20_000, a); assert.equal(f.aPayer, 0, a); assert.equal(partTiers(f), 1); const p = lirePolice({ formule: a }); assert.ok(!declarer(p, f) && p.coef === 1 && p.sinistres === 0, a); }
  // Des dégâts à soi ensuite : seuls ceux-là se paient.
  d.tiers = f0.total / 2; const f = factureReparation(d, 20_000, "aucune"); assert.ok(Math.abs(f.aPayer - f0.total / 2) <= 10); reparerDegats(d); assert.equal(d.tiers, 0);
});
test("véhicule détruit par un autre : sa valeur est remboursée, enlèvement et hôpital compris", () => {
  const o = { genre: "voiture" as const, id: "gti", prix: 30_000, decote: 1, formule: "aucune" as const, difficulte: "difficile" as const, credits: 5000, hopital: true, missions: 0 }, p = reglerPerte({ ...o, tiers: 1 }), q = reglerPerte(o);
  assert.equal(p.assurance, p.valeur); assert.equal(p.tiers, p.valeur); assert.equal(p.enlevement + p.hopital + p.aide, 0); assert.equal(q.assurance, 0); assert.ok(q.enlevement > 0 && q.tiers === undefined);
  const m = reglerPerte({ ...o, formule: "franchise", tiers: 0.5 }); assert.ok(m.assurance > reglerPerte({ ...o, formule: "franchise" }).assurance && m.assurance <= m.valeur);
});
test("témoignage de la circulation : chacun roule de son côté, et le carrefour dit par où l'on arrivait", () => {
  const m = MONDES_PRETS[0], d = genererMonde(m.graine, m.id, m.nom), carte = construireCarteMonde(d), t = new TraficReseau(carte.routes, carte.noeuds), n = d.noeuds.find((q) => (carte.routes.filter((r) => r.noeudArrivee === q.id || r.noeudDepart === q.id).length >= 3))!;
  const j = { x: n.x + 60, z: n.z, y: undefined, cap: 0, u: 0, v: 0, vitesse: 0, gabarit: { demiLongueur: 2, demiLargeur: 0.9 } } as never; t.regler(40, n.x, n.z);
  // Qui quitte le carrefour n'arrive par aucune branche : seuls ceux qui s'en approchent comptent.
  const sort = (o: { x: number; z: number; cap: number }) => { const q = d.noeuds.reduce((b, z) => Math.hypot(z.x - o.x, z.z - o.z) < Math.hypot(b.x - o.x, b.z - o.z) ? z : b); return (q.x - o.x) * Math.sin(o.cap) - (q.z - o.z) * Math.cos(o.cap) < 0; };
  let vus = 0, bons = 0, noeuds = 0, rangs = 0;
  for (let k = 0; k < 1500; k++) { t.pas(0.04, j); if (k % 25) continue; for (const o of t.usagers) { if (o.libre || Math.abs(o.x) > 1e5) continue; const a = t.temoigner(o, { x: o.x, z: o.z, cap: o.cap }); if (a.noeud?.engageO) continue; if (a.noeud) { if (sort(o)) continue;  noeuds++; if (a.noeud.rangJ !== null) rangs++; } else if (a.axe !== null) { vus++; if (a.axe > 0) bons++; } } }
  assert.ok(vus > 200 && bons / vus > 0.97, `${bons} sur ${vus} à droite`); assert.ok(noeuds > 10 && rangs / noeuds > 0.95, `${rangs} arrivées reconnues sur ${noeuds}`);
});

test("sans assurance : les dégâts causés aux autres se paient, selon le choc et le véhicule touché", () => {
  assert.equal(coutAutrui(1, {}), 0); assert.ok(coutAutrui(4, {}) > 400 && coutAutrui(4, {}) < 1200); assert.ok(coutAutrui(12, {}) > 2500 && coutAutrui(40, {}) === 14_000);
  assert.ok(coutAutrui(8, { lourd: true }) > coutAutrui(8, {}) && coutAutrui(8, { velo: true }) < coutAutrui(8, { deux: true })); let avant = 0; for (let v = 2; v < 40; v++) { const c = coutAutrui(v, {}); assert.ok(c >= avant); avant = c; }
});
