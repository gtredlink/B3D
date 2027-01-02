// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Voie barrée jusqu'au bas-côté, une file de chaque côté : chacun son tour, par petits groupes, sans accrochage ni attente sans fin. */
import assert from "node:assert/strict"; import { test } from "node:test";
import { genererMonde } from "../src/carte/mondeProcedural.ts"; import { TraficReseau, TYPES } from "../src/trafic.ts";
const d = genererMonde(42, "azur", "A"), DT = 1 / 20, N = 8;
/** Ordre de passage (`>` : file bouchée, `<` : en face, `X` : accroché) et plus longue attente, s. */
function passer(nom: string, g: number) {
  const r = d.routes.find((q) => q.id === nom)!, t = new TraficReseau(d.routes, d.noeuds) as any, idx = t.routes.findIndex((q: any) => q.r === r), L = t.routes[idx].L, S = L * (0.35 + 0.1 * (g % 4)), p = r.points.find((q) => q.s >= S)!;
  t.graine = g * 7919; t.erreurs = 1; t.regler(60, p.x, p.z); const voie = t.decalage(idx, 0), jd = voie + 1.5;
  const j: any = { x: p.x - p.tz * jd, z: p.z + p.tx * jd, y: p.y, cap: Math.atan2(p.tx, -p.tz), vitesse: 0, u: 0, v: 0, lacet: 0, masse: 1400, gabarit: { demiLargeur: 2.4, demiLongueur: 2.1, inertie: 2200 }, genre: "voiture" };
  const libres = t.usagers.filter((o: any) => !TYPES[o.type].velo), pris: any[] = [], etat = (o: any) => t.etats[t.usagers.indexOf(o)], abs = (o: any) => (o.sens > 0 ? etat(o).s : L - etat(o).s);
  for (let k = 0; k < N; k++) for (const sn of [1, -1]) {
    const o = libres[pris.length], st = etat(o), sa = S - sn * (70 + 20 * k), s = sn > 0 ? sa : L - sa, q = t.surRoute(idx, sn, s, voie);
    Object.assign(st, { route: idx, s, engage: false, sommeil: 0, voie: 0, passage: null }); Object.assign(o, { sens: sn, s, d: voie, x: q.x, y: q.y, z: q.z, cap: q.cap, vit: 10, libre: 0, deport: false, bloque: 0 }); pris.push(o);
  }
  t.usagers.forEach((o: any, k: number) => { if (!pris.includes(o)) { o.x += 9000; t.etats[k].sommeil = 999; } });
  let ordre = ""; const passes = new Set<any>(), attente = new Map<any, number>();
  for (let h = 0; h < 150 && passes.size < pris.length; h += DT) { t.pas(DT, j, () => 0); for (const o of pris) if (!passes.has(o)) { if (o.libre) { passes.add(o); ordre += "X"; } else if (etat(o).route !== idx || (abs(o) - S) * o.sens > 8) { passes.add(o); ordre += o.sens > 0 ? ">" : "<"; } else if (o.vit < 0.3) attente.set(o, (attente.get(o) ?? 0) + DT); } }
  return { ordre, pire: Math.max(...attente.values()) };
}
for (const [nom, g] of [["corniche-est", 2], ["col-alpin", 3], ["m-92", 2]] as const) test(`voie barrée sur ${nom} : les deux files passent à tour de rôle`, () => {
  const { ordre, pire } = passer(nom, g);
  assert.equal(ordre.length, 2 * N, `seulement ${ordre.length} passés : ${ordre}`); assert.ok(!ordre.includes("X"), `accrochage : ${ordre}`);
  assert.ok(pire < 60, `attente de ${pire.toFixed(0)} s`); assert.ok(ordre.includes("><"), `la file bouchée n'a passé qu'après tous les autres : ${ordre}`);
});
