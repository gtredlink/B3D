// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import test from "node:test";
import { genererMonde } from "../src/carte/mondeProcedural.ts";
import { TraficReseau } from "../src/trafic.ts";

test("accident léger : la file ne reste pas derrière, elle passe à côté", () => {
  const d = genererMonde(42, "azur", "A"), DT = 1 / 20;
  const L = d.routes.filter((r) => !r.sensUnique && !r.bretelle && (r.voies ?? 2) === 2 && r.largeur < 9 && r.largeur > 6 && r.points.at(-1)!.s > 420 && r.niveau === 0), r = L[Math.floor(L.length / 2)];
  const t = new TraficReseau(d.routes, d.noeuds) as any, idx = t.routes.findIndex((q: any) => q.r === r), S = r.points.at(-1)!.s / 2, p = r.points.find((q) => q.s >= S)!, rx = -p.tz, rz = p.tx;
  const j: any = { x: p.x + rx * 16, z: p.z + rz * 16, y: p.y, cap: 0, vitesse: 0, u: 0, v: 0, lacet: 0, masse: 1400, gabarit: { demiLargeur: 0.9, demiLongueur: 2.1, inertie: 2200 }, genre: "voiture" };
  t.erreurs = 1; t.regler(130, p.x, p.z); t.semer?.(j);
  const epave = t.usagers.findIndex((o: any) => o.dl < 1 && o.dL > 1.8 && o.dL < 2.6), cote = (o: any) => (o.x - p.x) * p.tx + (o.z - p.z) * p.tz;
  const avant = new Map<number, number>(), arret = new Map<number, number>(); let passes = 0, pire = 0;
  for (let k = 0; k < 90 / DT; k++) {
    const e = t.usagers[epave], q = t.surRoute(idx, 1, S, t.decalage(idx, 0));
    Object.assign(e, { x: q.x, z: q.z, y: p.y, cap: q.cap, vx: 0, vz: 0, w: 0, vit: 0, libre: 20, immobile: true, epave: 500, vol: undefined }); t.etats[epave].sommeil = 0;
    t.pas(DT, j, () => 0);
    t.usagers.forEach((o: any, i: number) => {
      if (i === epave || o.libre || o.sens < 0) return;
      const c = cote(o); if (Math.abs(c) > 90 || Math.abs((o.x - p.x) * rx + (o.z - p.z) * rz) > 9) { avant.delete(i); arret.delete(i); return; }
      const a = avant.get(i); if (a === undefined) avant.set(i, Math.sign(c)); else if (a < 0 && c > 20) { passes++; avant.set(i, 1); }
      const m = o.vit < 0.4 ? (arret.get(i) ?? 0) + DT : 0; arret.set(i, m); pire = Math.max(pire, m);
    });
  }
  console.log(`passés ${passes}, arrêt le plus long ${pire.toFixed(0)} s`);
  assert.ok(passes >= 3, `${passes} passés en 90 s`); assert.ok(pire < 40, `bloqué ${pire.toFixed(0)} s derrière l'épave`);
});
