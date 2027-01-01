// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import test from "node:test";
import assert from "node:assert/strict";
import { ecartEn, pageFictive, releverSol, solDessine } from "../outils/solVisible.ts";
import { construireCarteMonde, genererMonde } from "../src/carte/mondeProcedural.ts";

pageFictive();
const d = genererMonde(42, "azur", "A"), carte = construireCarteMonde(d, () => false);

/** Échangeurs contrôlés : à plat, au pied d'un relief, en courbe à 90, et une culée de grand pont. Le bilan complet : `node outils/solVisible.ts`. */
const LIEUX = [15, 17, 59].map((n) => ({ n, rayon: 300 }));
for (const { n, rayon } of LIEUX) test(`sol visible : autour de ${d.noeuds[n].nom}, on roule sur ce que l'on voit`, async () => {
  const nd = d.noeuds[n], l = (await releverSol(d, carte, nd.x, nd.z, rayon, 3.1)).filter((e) => !e.raide), part = (f: (e: (typeof l)[number]) => boolean) => l.filter(f).length / l.length, ou = (e: (typeof l)[number]) => `${e.x.toFixed(0)},${e.z.toFixed(0)} (${e.route}, à ${e.dist.toFixed(0)} m)`;
  assert.ok(l.length > 2000, `${l.length} points`);
  // Jamais dans le sol affiché, jamais au-dessus d'un trou ; restent quelques pieds de talus au ras d'une culée
  assert.ok(part((e) => e.enfonce > 0.15) < 0.015, `${(100 * part((e) => e.enfonce > 0.15)).toFixed(2)} % des points sous le sol visible`);
  assert.ok(part((e) => e.vide > 0.15) < 0.015, `${(100 * part((e) => e.vide > 0.15)).toFixed(2)} % des points au-dessus du vide`);
  const creux = l.reduce((m, e) => (e.enfonce > m.enfonce ? e : m)), trou = l.reduce((m, e) => (e.vide > m.vide ? e : m));
  assert.ok(creux.enfonce < 1.4, `enfoncé de ${creux.enfonce.toFixed(2)} m en ${ou(creux)}`); assert.ok(trou.vide < 1.7, `vide de ${trou.vide.toFixed(2)} m en ${ou(trou)}`);
  // Sur les chaussées, rien ne dépasse (sous un tablier, le point le plus proche de l'axe est un talus de culée)
  for (const e of l) if (e.dist < 2.4 && !e.route.endsWith("-pont")) assert.ok(e.enfonce < 0.15 && e.vide < 0.15, `chaussée : ${e.enfonce.toFixed(2)} m dessous, ${e.vide.toFixed(2)} m de vide en ${ou(e)}`);
});

test("sol des véhicules : sur chaque voie d'autoroute, bretelle et route sous un pont, aucune marche ni chute vers un autre niveau", () => {
  const pres = new Set(d.echangeurs!.map((e) => e.noeud));
  for (const r of d.routes) {
    if (!r.terrePlein && !r.bretelle && !pres.has(r.noeudDepart!) && !pres.has(r.noeudArrivee!)) continue;
    for (const f of [-1, -0.5, 0.5, 1]) for (const sens of [1, -1]) {
      const P = sens > 0 ? r.points : [...r.points].reverse(), lat = f * (r.largeur / 2 - 0.6); let y = P[0].y + P[0].devers * lat;
      for (let i = 1; i < P.length; i++) for (let k = 1; k <= 6; k++) {
        const a = P[i - 1], b = P[i], t = k / 6, x = a.x + (b.x - a.x) * t - (a.tz + (b.tz - a.tz) * t) * lat, z = a.z + (b.z - a.z) * t + (a.tx + (b.tx - a.tx) * t) * lat;
        // L'îlot d'un giratoire a sa bordure
        if (d.noeuds.some((n) => n.giratoire && Math.hypot(n.x - x, n.z - z) < n.giratoire.rIlot + 1.5 && Math.abs(n.y - y) < 3)) { y = carte.hauteurSol(x, z, y); continue; }
        const h = carte.hauteurSol(x, z, y); assert.ok(Math.abs(h - y) < 0.45, `${r.id} s=${a.s.toFixed(0)}, à ${lat.toFixed(1)} m : ${(h - y).toFixed(2)} m d'un coup`); y = h;
      }
    }
  }
});

test("sol visible : aucune nappe d'herbe tendue par-dessus l'A1 entre la Corniche des Sapins et le Cap des Glaciers", async () => {
  const r = d.routes.find((q) => q.id === "a1-glaciers")!;
  for (const s of [900, 1000]) {
    const p = r.points.reduce((m, q) => (Math.abs(q.s - s) < Math.abs(m.s - s) ? q : m)), sol = await solDessine(d, carte, p.x, p.z, 60);
    for (const q of r.points) if (Math.hypot(q.x - p.x, q.z - p.z) < 50) for (const e of [-9, -4, 0, 4, 9]) { const x = q.x - q.tz * e, z = q.z + q.tx * e; assert.ok(ecartEn(sol, x, z, carte.hauteurSol(x, z)).enfonce < 0.15, `s ${q.s.toFixed(0)}, à ${e} m`); }
  }
});

test("sol visible : au bord du plateau d'un giratoire d'échangeur, l'herbe rejoint la chaussée sans tranchée", async () => {
  for (const id of ["e21-sortie-a", "e13-sortie-b"]) {
    const r = d.routes.find((q) => q.id === id)!, nd = d.noeuds[r.noeudArrivee!], L = r.points.at(-1)!.s, sol = await solDessine(d, carte, nd.x, nd.z, 60);
    for (let i = 1; i < r.points.length; i++) for (const t of [0, 0.25, 0.5, 0.75]) {
      const a = r.points[i - 1], b = r.points[i], reste = L - a.s - (b.s - a.s) * t; if (reste > nd.rayon + 12 || reste < nd.rayon + 0.6) continue;
      const l = r.largeur / 2 + 0.2, x = a.x + (b.x - a.x) * t - a.tz * l, z = a.z + (b.z - a.z) * t + a.tx * l, e = ecartEn(sol, x, z, carte.hauteurSol(x, z)); assert.ok(e.vide < 0.15, `${id}, à ${reste.toFixed(1)} m du nœud : ${e.vide.toFixed(2)} m de vide`);
    }
  }
});
