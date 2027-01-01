// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { RECUL_LIGNE, type EtatFeu } from "../src/carte/feux.ts";
import { construireCarteMonde, genererMonde, marquagesDeRoute, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { posteDevant, type Poste } from "../src/carte/radars.ts";
import { brasCedants } from "../src/carte/signalisation.ts";
import type { TronconRoute } from "../src/carte/types.ts";
import { creerLecteurVoie } from "../src/carte/voies.ts";
import { type Autre, CodeRoute, type Faute, type Vue } from "../src/codeRoute.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { Patrouille } from "../src/police.ts";
import { mondePlat } from "./solPolice.ts";
import { TraficReseau } from "../src/trafic.ts";
import { VOITURES } from "../src/voitures.ts";

const azur = MONDES_PRETS.find((m) => m.id === "azur")!, monde = genererMonde(azur.graine, "azur"), R = monde.routes, N = monde.noeuds, lire = creerLecteurVoie(R), code = () => new CodeRoute(R, N, (r) => marquagesDeRoute(r, N));
/** Roule le long d'un tronçon, `d` mètres à droite, et rend les fautes relevées. */
function longer(r: TronconRoute, sens: 1 | -1, de: number, a: number, d: (s: number) => number, o: { feu?: EtatFeu | null; v?: number; autres?: (t: number) => Autre[]; vit?: (reste: number) => number } = {}): Faute[] {
  const c = code(), l: Faute[] = [], L = r.points.at(-1)!.s, dt = 1 / 30, fige = o.autres?.(0) ?? []; let s = de, t = 0;
  while (s < a) {
    const v = o.vit?.(a - s) ?? o.v ?? 12, abs = sens > 0 ? s : L - s, p = r.points.reduce((m, q) => (Math.abs(q.s - abs) < Math.abs(m.s - abs) ? q : m)), k = (abs - p.s), e = d(s) * sens; s += v * dt; t += dt;
    (o.autres?.(t) ?? []).forEach((q, i) => Object.assign(fige[i], q));
    const vue: Vue = { x: p.x + p.tx * k - p.tz * e, z: p.z + p.tz * k + p.tx * e, y: p.y, cap: Math.atan2(p.tx * sens, -p.tz * sens), u: v, demiL: 2.2, voie: { r, d: e, s: abs, tx: p.tx, tz: p.tz }, feu: () => o.feu ?? null, routeDe: (q) => lire(q.x, q.z)?.route, devant: null, regule: false, autres: fige };
    l.push(...c.pas(dt, vue).map((q) => q.faute));
  }
  return l;
}
test("la circulation respecte le code : presque aucune faute relevée sur des conducteurs ordinaires", () => {
  const T = new TraficReseau(R, N) as any, dt = 1 / 30, nd = N.find((n) => n.feux && n.id === 4)!; T.regler?.(60, nd.x, nd.z); T.erreurs = 0; const j = new Voiture(VOITURES[0]) as any; j.x = nd.x + 60; j.z = nd.z + 60;
  const suivis = Array.from({ length: 24 }, () => ({ c: code(), x: NaN, z: 0 })), n: Record<string, number> = {}; let km = 0;
  for (let t = 0; t < 150; t += dt) {
    T.pas(dt, j);
    suivis.forEach((q, i) => {
      const o = T.usagers[i]; if (!o) return; if (!(Math.hypot(o.x - q.x, o.z - q.z) < 5)) q.c.oublier(); q.x = o.x; q.z = o.z; km += (o.vit * dt) / 1000;
      const w = lire(o.x, o.z, o.y), autres = T.usagers.filter((u: any) => u !== o && Math.hypot(u.x - o.x, u.z - o.z) < 60);
      for (const f of q.c.pas(dt, { x: o.x, z: o.z, y: o.y ?? 0, cap: o.cap, u: o.vit, demiL: o.dL, voie: w?.trace ? { r: w.trace.r, d: w.d, s: w.s!, tx: w.tx, tz: w.tz } : null, feu: (r, id) => T.feuDe(r, id), routeDe: (u) => lire(u.x, u.z, u.y)?.route, devant: null, regule: false, autres })) n[f.faute] = (n[f.faute] ?? 0) + 1;
    });
  }
  const total = Object.values(n).reduce((a, b) => a + b, 0); assert.ok(km > 8, `${km} km`); assert.ok(total <= km / 8, `${km.toFixed(0)} km : ${JSON.stringify(n)}`);
});
test("feu rouge, ligne continue, voie de gauche, contresens : relevés quand c'est net, jamais autrement", () => {
  const nd = N.find((n) => n.feux)!, r = R.find((q) => q.noeudArrivee === nd.id && !q.sensUnique && q.points.at(-1)!.s > 150)!, L = r.points.at(-1)!.s, fin = L - 1, de = L - 90;
  assert.ok(RECUL_LIGNE > 2); assert.deepEqual(longer(r, 1, de, fin, () => 1.75, { feu: "rouge" }), ["feu"]); for (const f of ["vert", "orange", null] as const) assert.deepEqual(longer(r, 1, de, fin, () => 1.75, { feu: f }), []);
  assert.deepEqual(longer(r, 1, de, L - nd.rayon! - 4, () => 1.75, { feu: "rouge" }), [], "arrêté un peu après la ligne");
  // Route de campagne marquée : la ligne est continue à l'approche du carrefour, discontinue au milieu.
  const c = R.find((q) => !q.agglo && !q.sensUnique && !q.terrePlein && q.voies === 2 && q.surface === "bitume" && q.largeur >= 6.4 && q.niveau === 0 && q.points.at(-1)!.s > 500 && N[q.noeudArrivee ?? -1]?.rayon && N[q.noeudDepart ?? -1]?.rayon && marquagesDeRoute(q, N).some((m) => m.lat === 0 && m.s1 - m.s0 > 35))!, C = c.points.at(-1)!.s, m = marquagesDeRoute(c, N).filter((q) => q.lat === 0), longue = m.filter((q) => q.s1 - q.s0 > 35).sort((a, b) => b.s1 - b.s0 - a.s1 + a.s0)[0];
  const x0 = Math.max(longue.s0 + 5, N[c.noeudDepart!].rayon! + 20); assert.ok(x0 < longue.s1 - 3 && x0 + 45 < C - N[c.noeudArrivee!].rayon! - 14);
  assert.deepEqual(longer(c, 1, x0 - 4, x0 + 40, (s) => (s < x0 ? 1.7 : -1.6), { v: 14 }), ["ligne"]);
  assert.deepEqual(longer(c, 1, C / 2 - 100, C / 2 + 100, () => -1.6, { v: 14 }), ["gauche"]); assert.deepEqual(longer(c, 1, 30, C - 30, () => 1.7, { v: 20 }), []);
  const u = R.find((q) => q.sensUnique && q.surface === "bitume" && q.points.at(-1)!.s > 150)!; assert.deepEqual(longer(u, -1, 20, 120, () => 0, { v: 14 }), ["contresens"]); assert.deepEqual(longer(u, 1, 20, 120, () => 0, { v: 14 }), []);
});
test("priorités : une faute seulement si l'autre a dû freiner, et seulement s'il était prioritaire", () => {
  let vus = 0;
  for (const n of N) {
    if (n.feux || n.giratoire || n.voie || !n.rayon) continue; const bras = R.filter((r) => (r.noeudDepart === n.id || r.noeudArrivee === n.id) && !r.sensUnique && r.surface === "bitume" && !r.piste && r.points.at(-1)!.s > 120), cede = brasCedants(n, R.filter((r) => r.noeudDepart === n.id || r.noeudArrivee === n.id)); if (!cede.length) continue;
    const moi = bras.find((r) => cede.includes(r)), lui = bras.find((r) => !cede.includes(r)); if (!moi || !lui) continue;
    const essai = (r: TronconRoute, q: TronconRoute, freine: boolean) => {
      const sens = r.noeudArrivee === n.id ? 1 : -1, L = r.points.at(-1)!.s, Q = q.points, sq = q.noeudArrivee === n.id ? 1 : -1, P = sq > 0 ? Q.filter((p) => p.s < Q.at(-1)!.s - n.rayon! - 8).at(-1)! : Q.find((p) => p.s > n.rayon! + 8)!, base = L - 60, T0 = (60 - n.rayon! - 2) / 12;
      return longer(r, sens, base, L - n.rayon! + 12 > L ? L - 0.5 : L, () => 1.6, { autres: (t) => [{ x: P.x - P.tz * 1.6 * sq, z: P.z + P.tx * 1.6 * sq, cap: Math.atan2(P.tx * sq, -P.tz * sq), vit: freine && t > T0 + 0.15 ? 2 : 12, libre: 0, dL: 2.2 }] });
    };
    if (n.rayon < 5) continue; vus++; assert.deepEqual(essai(moi, lui, true), ["cedez"], n.nom); assert.deepEqual(essai(moi, lui, false), [], n.nom); assert.deepEqual(essai(lui, moi, true), [], n.nom); if (vus > 5) break;
  }
  assert.ok(vus >= 3, `${vus} carrefours`);
});
test("police : une faute vue devant ou derrière la patrouille mène au contrôle, hors de vue rien", () => {
  const poste: Poste = { route: "a", s: 0, sens: 1, limite: 50, x: 0, y: 0, z: 0, tx: 0, tz: -1, demi: 4.5, px: 6, py: 0, pz: 0 };
  const plat = mondePlat(), essai = (ou: number) => { const p = new Patrouille(() => 0.5), j = { x: 2, z: 200, y: 0, vitesse: 12 }, faits: string[] = []; let vu = false, dit = false; p.poser(poste);
    for (let t = 0; t < 60; t += 1 / 60) { j.vitesse = t > 28 ? Math.max(0, 12 - (t - 28) * 3) : 12; j.z -= j.vitesse / 60; p.pas(1 / 60, j, () => 50, () => null, plat); p.rouler(1 / 60, j, plat); if (!dit && j.z < ou) { dit = true; vu = p.temoin("feu", j, plat); } if (p.etat === "controle") p.arriver(); faits.push(...p.evenements.splice(0)); } return { p, faits, vu }; };
  for (const ou of [60, -40]) { const { p, faits, vu } = essai(ou); assert.ok(vu); assert.deepEqual(faits, ["ordre", "fenetre"], `faute à ${ou} m`); assert.deepEqual(p.fautes, ["feu"]); assert.equal(p.mesure, 0); }
  assert.ok(!essai(150).vu);
  const carte = construireCarteMonde(monde);
  let guets = 0; for (let k = 0; k < 40; k++) { const r = R[(k * 7) % R.length], p = r.points[r.points.length >> 1], q = posteDevant(carte, p.x, p.z, Math.atan2(p.tx, -p.tz), r.id, () => 0.3); if (q && N.some((n) => n.rayon && !n.voie && Math.hypot(n.x - q.x, n.z - q.z) < n.rayon + 65)) guets++; } assert.ok(guets > 6, `${guets} contrôles près d'un carrefour`);
});
