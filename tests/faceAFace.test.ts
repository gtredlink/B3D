// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { genererMonde } from "../src/carte/mondeProcedural.ts";
import type { Vehicule } from "../src/physique/vehicule.ts";
import { TraficReseau } from "../src/trafic.ts";

const carte = genererMonde(42, "azur", "Grande Île d'Azur");
type Prive = { alea(): number; paniques: number; etats: { geste?: { nom: string } | null }[]; decalage(r: number, v: number): number; surRoute(r: number, s: number, x: number, d: number): { x: number; z: number; cap: number }; routes: { r: { voies: number; sensUnique?: boolean; points: { courbure: number }[] }; L: number }[] };
/** Un usager et le joueur sur une route droite : à contresens (`face`), ou en moto le long de sa file. */
function rencontre(tirage: number, erreurs: number, face: boolean) {
  const t = new TraficReseau(carte.routes, carte.noeuds), p = t as unknown as Prive, ri = p.routes.findIndex(({ r, L }) => r.voies < 4 && !r.sensUnique && L > 900 && r.points.slice(20, 80).every((q) => Math.abs(q.courbure) < 0.006));
  const d0 = p.decalage(ri, 0), j = { x: 0, z: 0, cap: 0, u: 0, v: 0, vitesse: 0, lacet: 0, masse: 250, gabarit: { demiLargeur: 0.4, demiLongueur: 1, inertie: 200 } }, V = face ? 16 : 11;
  let sJ = face ? 380 : 172; const poser = () => { const q = p.surRoute(ri, 1, sJ, face ? d0 : d0 - 1.6); Object.assign(j, { x: q.x, z: q.z, cap: face ? q.cap + Math.PI : q.cap, u: V, vitesse: V }); };
  poser(); t.regler(1, j.x, j.z); for (let k = 0; k < tirage; k++) p.alea(); t.erreurs = erreurs;
  const o = t.usagers[0]; Object.assign(o, { type: 0, sens: 1, d: d0, vit: face ? 16 : 6, libre: 0 }); Object.assign(p.etats[0], { route: ri, s: 200, voie: 0, passage: null, sommeil: 0, geste: null, faute: null });
  const gestes = new Set<string>(); let ecart = 0;
  for (let i = 0; i < 300; i++) { sJ += (face ? -V : V) * 0.02; poser(); t.pas(0.02, j as unknown as Vehicule); if (p.etats[0].geste) gestes.add(p.etats[0].geste.nom); if (!o.libre) ecart = Math.max(ecart, o.d - d0); if (face && sJ < 210) break; }
  return { evite: gestes.has("evite"), laisse: gestes.has("laisse"), ecart, panique: p.paniques > 0 };
}
const serie = (erreurs: number, face: boolean) => Array.from({ length: 80 }, (_, k) => rencontre(k * 7, erreurs, face)), part = <T>(l: T[], f: (x: T) => boolean) => l.filter(f).length / l.length;
test("à contresens : presque tous s'écartent, rarement un conducteur panique, plus souvent chez les imprudents", () => {
  const [p, r, i] = [0, 1, 3].map((e) => serie(e, true)), pan = [p, r, i].map((l) => part(l, (x) => x.panique)), ev = [p, r, i].map((l) => part(l, (x) => x.evite)), dire = JSON.stringify({ pan, ev });
  console.log("#", dire); assert.equal(pan[0], 0, dire); assert.ok(pan[1] > 0 && pan[1] < 0.1 && pan[2] > pan[1] * 1.5, dire); assert.ok(ev[0] > 0.95 && ev[1] > 0.8 && ev[2] > 0.55 && ev[2] < ev[1], dire);
  assert.ok(part(r.filter((x) => x.evite), (x) => x.ecart > 0.4) > 0.8, "l'écart se voit");
});
test("moto entre les files : la plupart ouvrent le passage, les imprudents bien moins", () => {
  const [p, r, i] = [0, 1, 3].map((e) => part(serie(e, false), (x) => x.laisse)), dire = `prudents ${p}, réalistes ${r}, imprudents ${i}`; console.log("#", dire);
  assert.ok(p > r && r > i && r > 0.5 && i > 0.15, dire);
});
