// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Bas-côtés des lieux réels : la route, l'accotement et le terrain dessinés forment un seul sol, celui des roues, sans jour, marche ni route dans le vide. Toute la région : `node outils/maillage.ts graine tuiles --liste`. */
import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { indexRegion, lireRegion, O } from "../outils/carrefours.ts";
import { controlerMaillage, direLieu, fautif, tirage } from "../outils/maillage.ts";
import { etapesTuile, voisinesDe } from "../src/carte/explo/carteGlissante.ts";
import { SolTuile } from "../src/carte/explo/solTuile.ts";
import { fichierDe } from "../src/carte/region/paquetsTuiles.ts";

// Vallée habitée, village de crête, deux routes étagées à dix mètres l'une de l'autre, village du sud.
const CLES = ["979_7038", "984_7035", "989_7055", "970_7045"], index = indexRegion(), lues = await lireRegion((() => { const l = new Set(CLES.flatMap(voisinesDe).map((k) => fichierDe(index, k))); return (f: string) => l.has(f); })()), presentes = CLES.filter((c) => voisinesDe(c).every((k) => lues.has(k)));

test("bas-côtés : aucun jour, aucune marche, aucune route ni maison dans le vide", () => {
  const alea = tirage(4242), l = presentes.map((c) => controlerMaillage(c, lues, alea, 4)), lieux = l.flatMap((b) => b.lieux), mauvais = lieux.filter(fautif);
  assert.ok(lieux.length >= 40, `${lieux.length} points seulement`);
  assert.ok(!mauvais.length, mauvais.map(direLieu).join("\n"));
  assert.deepEqual(l.flatMap((b) => b.batisFautifs), []);
});

test("terrain proche : mailles cousues, même bord d'un carré à l'autre, nombre de triangles borné", () => {
  const g = etapesTuile("979_7038", O, lues, () => false); let r = g.next(); while (!r.done) r = g.next(); const { donnees, carte } = r.value, t = donnees.tuile!, C = t.cote / 4, groupe = new THREE.Group(), T = new SolTuile(donnees, carte, null as unknown as THREE.Material, groupe);
  const geos = [5, 6].map((k) => { const q = T.carre(k, true); while (!q.next().done); return (groupe.children[groupe.children.length - 1] as THREE.Mesh).geometry; });
  for (const geo of geos) {
    assert.ok(geo.index!.count / 3 < 24000, `${geo.index!.count / 3} triangles dans un carré`);
    // Une arête intérieure qui n'aurait qu'un triangle est une fente, sauf si tous les points posés dessus sont sur la même droite.
    const p = geo.getAttribute("position"), idx = geo.index!.array, aretes = new Map<string, [number, number]>(), nom = (a: number, b: number) => (a < b ? `${a}_${b}` : `${b}_${a}`); for (let f = 0; f < idx.length; f += 3) for (let k = 0; k < 3; k++) { const a = idx[f + k], b = idx[f + ((k + 1) % 3)], n = nom(a, b); if (aretes.has(n)) aretes.delete(n); else aretes.set(n, [a, b]); }
    const points = new Map<string, number>(); for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(2)}_${p.getZ(i).toFixed(2)}`; points.set(k, Math.max(points.get(k) ?? -1e9, p.getY(i))); }
    let ouvertes = 0; for (const [a, b] of aretes.values()) { const ax = p.getX(a), az = p.getZ(a), bx = p.getX(b), bz = p.getZ(b), l = Math.hypot(bx - ax, bz - az); if (l < 1.3) continue; for (const u of [0.25, 0.5, 0.75]) { const y = points.get(`${(ax + (bx - ax) * u).toFixed(2)}_${(az + (bz - az) * u).toFixed(2)}`); if (y !== undefined && Math.abs(y - (p.getY(a) + (p.getY(b) - p.getY(a)) * u)) > 0.005 && Math.abs(p.getY(a) - p.getY(b)) < 5.9) ouvertes++; } }
    assert.equal(ouvertes, 0, `${ouvertes} fentes entre mailles voisines`);
  }
  // Bord commun des deux carrés.
  const bord = (geo: THREE.BufferGeometry, x: number) => { const p = geo.getAttribute("position"), m = new Map<string, number>(); for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i) - x) < 0.01) { const k = p.getZ(i).toFixed(2); m.set(k, Math.max(m.get(k) ?? -1e9, p.getY(i))); } return m; }, x = t.x + 2 * C, a = bord(geos[0], x), b = bord(geos[1], x);
  // Un sommet que n'a pas l'autre carré doit tomber sur son arête.
  const lire = (m: Map<string, number>, k: string) => { const z = Number(k), l = [...m.keys()].map(Number).sort((p, q) => p - q), i = l.findIndex((q) => q >= z - 1e-3), h = (q: number) => m.get(q.toFixed(2))!; return Math.abs(l[i] - z) < 1e-3 ? h(l[i]) : h(l[i - 1]) + ((h(l[i]) - h(l[i - 1])) * (z - l[i - 1])) / (l[i] - l[i - 1]); };
  assert.ok(a.size > 40); for (const [p, q] of [[a, b], [b, a]]) for (const [k, y] of p) assert.ok(Math.abs(y - lire(q, k)) < 0.005, `marche de ${(y - lire(q, k)).toFixed(3)} m au bord de deux carrés`);
  for (const q of geos) q.dispose();
});
