// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import test from "node:test";
import assert from "node:assert/strict";
import { GENRES_MAILLAGE, MAILLAGE } from "../src/carte/maillage.ts";
import { construireCarteMonde, genererMonde } from "../src/carte/mondeProcedural.ts";

// Les autoroutes prennent leur forme après le maillage : on compare sans elles.
const avant = genererMonde(42, "azur", "A", { maillage: false, autoroutes: false, tardifs: false }), d = genererMonde(42, "azur", "A", { littoral: false, autoroutes: false, tardifs: false }), carte = construireCarteMonde(d, () => false);
const neuves = d.routes.filter((r) => r.id.startsWith("m-")), long = (r: (typeof d.routes)[number]) => r.points[r.points.length - 1].s;

test("maillage : rien d'existant ne bouge, ni équipement, ni bâtiment, ni carrefour, ni tracé", () => {
  for (const k of ["stations", "garages", "concessions", "relais", "lieux", "departs", "batiments", "arbres"] as const) assert.deepEqual(d[k], avant[k], k);
  assert.deepEqual(d.noeuds.slice(0, avant.noeuds.length), avant.noeuds);
  for (const r of avant.routes) {
    // Une route où l'on se pique est coupée en morceaux ; bout à bout, ce sont les mêmes points, à un palier près
    const l = d.routes.filter((q) => q.id === r.id || q.id.startsWith(`${r.id}~`)), pts = l.flatMap((q, i) => (i ? q.points.slice(1) : q.points));
    assert.equal(pts.length, r.points.length, r.id);
    pts.forEach((p, i) => { assert.ok(p.x === r.points[i].x && p.z === r.points[i].z, r.id); assert.ok(Math.abs(p.y - r.points[i].y) < 1, `${r.id} : ${(p.y - r.points[i].y).toFixed(2)} m`); });
    l.forEach((q, i) => { assert.ok(q.points[0].s === 0 && (i === 0 ? q.noeudDepart === r.noeudDepart : q.noeudDepart === l[i - 1].noeudArrivee)); if (r.surLargeurD) assert.equal(q.surLargeurD!.length, q.points.length); });
  }
});

test("maillage : plus de 120 km de routes variées, dans chaque région, en boucles", () => {
  assert.ok(neuves.reduce((a, r) => a + long(r), 0) > 120_000); assert.equal(neuves.length, MAILLAGE.routes.length);
  for (const [genre, g] of Object.entries(GENRES_MAILLAGE)) assert.ok(neuves.filter((r) => r.largeur === g.largeur && r.surface === g.surface).reduce((a, r) => a + long(r), 0) > 10_000, genre);
  const regions = new Set(neuves.map((r) => { const m = r.points[r.points.length >> 1]; return d.nomTerre!(m.x, m.z) ?? (Math.hypot(m.x, m.z) < 5600 ? "origine" : "proche"); }));
  assert.equal(regions.size, 7, [...regions].join());
  for (const n of d.noeuds.slice(avant.noeuds.length)) assert.ok(d.routes.filter((r) => r.noeudDepart === n.id || r.noeudArrivee === n.id).length >= 2, `${n.nom} : impasse`);
  assert.equal(new Set(d.routes.map((r) => r.id)).size, d.routes.length); assert.equal(new Set(d.noeuds.map((n) => n.nom)).size, d.noeuds.length);
  // Jamais sur une autoroute, un pont ou une rue de ville
  for (const [, , , id] of MAILLAGE.noeuds) if (id) { const r = avant.routes.find((q) => q.id === id)!; assert.ok(r.voies < 4 && r.niveau === 0 && !id.startsWith("ville"), id); }
});

test("maillage : aucune route à travers un bâtiment, un lieu ou l'eau, ni collée à une autre", () => {
  for (const r of neuves) for (const p of r.points) {
    assert.ok(d.hauteurNaturelle(p.x, p.z) > 2, `${r.id} : dans l'eau`);
    for (const b of d.batiments) if (Math.abs(b.x - p.x) < 60 && Math.abs(b.z - p.z) < 60) assert.ok(Math.hypot(b.x - p.x, b.z - p.z) > Math.hypot(b.largeur, b.profondeur) / 2 + r.largeur / 2 + 3, `${r.id} : bâtiment en ${b.x.toFixed(0)}, ${b.z.toFixed(0)}`);
    for (const q of [...d.stations, ...d.garages, ...d.concessions!, ...d.relais, ...d.lieux]) assert.ok(Math.hypot(q.x - p.x, q.z - p.z) > 38, `${r.id} : ${q.nom}`);
    if (d.noeuds.every((n) => Math.hypot(n.x - p.x, n.z - p.z) > 115)) assert.ok(carte.bordRoute!(p.x, p.z, r.id) > 14, `${r.id} : collée à une autre route en ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
  }
});

test("maillage : aucune marche dans les virages serrés, du bord intérieur au bord extérieur", () => {
  for (const r of neuves) for (const c of [-0.32, 0.32]) {
    const P = r.points, e = r.largeur * c; let avantG: number | null = null, h0: number | null = null;
    for (let i = 10; i < P.length - 11; i++) {
      const a = P[i], b = P[i + 1]; if (Math.abs(a.courbure) < 1 / 60) { avantG = h0 = null; continue; }
      const xa = a.x - a.tz * e, za = a.z + a.tx * e, dx = b.x - b.tz * e - xa, dz = b.z + b.tx * e - za, n = Math.max(1, Math.round(Math.hypot(dx, dz) / 0.25)), pas = Math.hypot(dx, dz) / n;
      for (let k = 0; k < n; k++) { const h = carte.lireSol(xa + (dx * k) / n, za + (dz * k) / n).hauteur, g = h0 === null ? null : (h - h0) / pas; if (g !== null && avantG !== null) assert.ok(Math.abs(g - avantG) < (r.surface === "bitume" ? 0.1 : 0.2), `${r.id} s=${a.s.toFixed(0)} : cassure de ${(g - avantG).toFixed(3)}`); h0 = h; avantG = g; }
    }
  }
});
