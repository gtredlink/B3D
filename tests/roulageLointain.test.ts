// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import test from "node:test";
import assert from "node:assert/strict";
import { construireCarteMonde, genererMonde } from "../src/carte/mondeProcedural.ts";
import { Guide } from "../src/itineraire.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { TraficReseau } from "../src/trafic.ts";
import { COUPE } from "../src/voitures.ts";

const d = genererMonde(42, "azur", "Grande Île d'Azur"), carte = construireCarteMonde(d, () => false);
const surPont = (x: number, z: number) => d.routes.some((r) => r.niveau > 0 && r.points.some((q) => Math.hypot(q.x - x, q.z - z) < r.largeur / 2 + 3));
const auNoeud = (x: number, z: number) => d.noeuds.some((n) => Math.hypot(n.x - x, n.z - z) < (n.rayon ?? 0) + 3);

test("terres lointaines : la circulation roule sur les nouveaux axes, sans quitter la chaussée ni s'y figer", () => {
  for (const id of ["a2-pont-plage", "a3-landes", "ville4-e12"]) {
    const r = d.routes.find((q) => q.id === id)!, p = r.points[r.points.length >> 1], t = new TraficReseau(d.routes, d.noeuds);
    t.regler(24, p.x, p.z);
    const j = new Voiture(COUPE); j.x = p.x + 90; j.z = p.z + 60;
    const arret = new Map<object, number>();
    let somme = 0, n = 0;
    for (let i = 0; i < 60 * 30; i++) {
      t.pas(1 / 30, j);
      for (const o of t.usagers) {
        if (Math.abs(o.x) > 5e5) continue; // remisé hors du monde
        somme += Math.abs(o.vit); n++;
        const s = Math.abs(o.vit) < 0.3 ? (arret.get(o) ?? 0) + 1 / 30 : 0;
        arret.set(o, s);
        assert.ok(s < 45, `${id} : usager figé en ${o.x.toFixed(0)}, ${o.z.toFixed(0)}`);
        if (i % 30 === 0) assert.ok(carte.bordRoute!(o.x, o.z) <= 1.5 || surPont(o.x, o.z) || auNoeud(o.x, o.z), `${id} : usager hors chaussée en ${o.x.toFixed(0)}, ${o.z.toFixed(0)}`);
      }
    }
    assert.ok(n > 0 && somme / n > 5, `${id} : circulation à ${(somme / n * 3.6).toFixed(0)} km/h`);
  }
});

test("terres lointaines : une voiture conduite au GPS va d'Aiguilles au lac Noir sans sortir de la route", () => {
  const de = (id: string) => d.departs.find((q) => q.id === id)!, a = de("aiguilles"), b = de("lac-noir");
  const P = new Guide(d.routes).tracer(a.x, a.z, b.x, b.z)!.points, s = [0];
  for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z));
  const ecart = (e: number) => Math.atan2(Math.sin(e), Math.cos(e)), sens = (i: number) => Math.atan2(P[i + 1].x - P[i].x, P[i + 1].z - P[i].z);
  const v = new Voiture(COUPE);
  v.placer(P[0].x, P[0].z, Math.atan2(P[2].x - P[0].x, -(P[2].z - P[0].z)), carte.lireSol, 5);
  let k = 0, hors = 0, t = 0;
  for (; t < 300 && k < P.length - 3 && !v.chute; t += 0.01) {
    while (k < P.length - 2 && Math.hypot(P[k + 1].x - v.x, P[k + 1].z - v.z) <= Math.hypot(P[k].x - v.x, P[k].z - v.z) + 0.01) k++;
    let q = k; while (q < P.length - 1 && s[q] - s[k] < 6 + v.u * 0.55) q++;
    const u = Math.max(1, q), tx = P[u].x - P[u - 1].x, tz = P[u].z - P[u - 1].z, L = Math.hypot(tx, tz) || 1;
    const e = ecart(Math.atan2(P[u].x - (tz / L) * 2.2 - v.x, -(P[u].z + (tx / L) * 2.2 - v.z)) - v.cap);
    let cible = 33;
    for (let m = k + 1; m < P.length - 1 && s[m] - s[k] < v.u ** 2 / 8 + 25; m++) {
      const o = Math.max(0, m - 2), w = Math.min(P.length - 2, m + 2), rayon = Math.max(6, (s[w] - s[o]) / Math.max(Math.abs(ecart(sens(w) - sens(o))), 1e-3));
      cible = Math.min(cible, Math.sqrt(4 * rayon + 8 * Math.max(0, s[m] - s[k] - 4)));
    }
    const trop = v.u - cible, cmd = { ...COMMANDES_NEUTRES, gaz: Math.max(0, Math.min(0.8, -trop * 0.3)), freinAvant: trop > 1 ? Math.min(0.8, trop * 0.15) : 0, freinArriere: trop > 1 ? Math.min(0.5, trop * 0.1) : 0, direction: Math.max(-1, Math.min(1, e * 2.2)) };
    for (let z = 0; z < 10; z++) v.pas(cmd, carte.lireSol);
    if (carte.bordRoute!(v.x, v.z) > 0.5 && !surPont(v.x, v.z)) hors += 0.01;
  }
  assert.ok(k >= P.length - 3, `arrêtée à ${(s[k] / 1000).toFixed(1)} km sur ${(s[s.length - 1] / 1000).toFixed(1)}`);
  assert.ok(hors < 1, `${hors.toFixed(1)} s hors de la chaussée`);
});
