// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import test from "node:test";
import assert from "node:assert/strict";
import { Lisse, VehiculeDistant } from "../src/multi/distant.ts";
import { type EtatVehicule, prolonger } from "../src/multi/etat.ts";
import { penteSous } from "../src/multi/vue.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { VOITURES } from "../src/voitures.ts";
import { HorlogeCommune } from "../src/multi/horloge.ts";

/** Voiture qui slalome à 130 km/h, 30 nouvelles par seconde, trajet irrégulier, une nouvelle perdue sur vingt : à-coups de vitesse vus d'une image à l'autre, et écart à la vraie place. */
function suivre(trajet: number, gigue: number) {
  let g = 12345; const hasard = () => ((g = (g * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff), v = new VehiculeDistant({ m: 1400, I: 2000, dl: 0.9, dL: 2.2 } as never);
  // Route sinueuse, et les mesures de l'autre jeu tremblent un peu (accélération, lacet).
  const vrai = (t: number) => { const s = t / 1000, cap = 0.25 * Math.sin(s * 1.6), w = 0.4 * Math.cos(s * 1.6), V = 36; return { cap, w, vx: V * Math.sin(cap), vz: -V * Math.cos(cap), ax: V * w * Math.cos(cap), az: V * w * Math.sin(cap) }; };
  const X = [0], Z = [0]; for (let t = 1; t <= 21000; t++) { const q = vrai(t); X.push(X[t - 1] + q.vx / 1000); Z.push(Z[t - 1] + q.vz / 1000); }
  const file: { a: number; e: EtatVehicule }[] = [];
  for (let t = 0; t < 20000; t += 1000 / 30) { const i = Math.round(t), q = vrai(i); if (hasard() > 0.05) file.push({ a: i + trajet + gigue * hasard(), e: { t: i, x: X[i], y: 0, z: Z[i], tangage: 0, roulis: 0, braquage: 0, regime: 0, gaz: 0, tour: 0, drapeaux: 0, ...q, w: q.w + 0.06 * (hasard() - 0.5), ax: q.ax + 3 * (hasard() - 0.5), az: q.az + 3 * (hasard() - 0.5) } }); }
  const coups: number[] = []; let ecart = 0, px = 0, pz = 0, ux = 0, uz = 0;
  for (let k = 0; k < 1200; k++) {
    const t = (k * 1000) / 60; while (file.length && file[0].a <= t) { const f = file.shift()!; v.recevoir(f.e, t); } if (!v.etat) continue; v.avancer(t); const i = Math.round(t), c = v.corps, nx = (c.x - px) * 60, nz = (c.z - pz) * 60;
    if (k > 60) { const q = vrai(i); coups.push(Math.hypot(nx - ux - q.ax / 60, nz - uz - q.az / 60)); ecart = Math.max(ecart, Math.hypot(c.x - X[i], c.z - Z[i])); } px = c.x; pz = c.z; ux = nx; uz = nz;
  }
  coups.sort((a, b) => a - b); return { coup: coups[Math.floor(coups.length * 0.95)], ecart };
}
test("joueur distant : il roule sans vibrer, à sa vraie place, sur une liaison courte comme longue et irrégulière", () => {
  for (const [trajet, gigue, max, loin] of [[0, 2, 0.15, 0.1], [25, 12, 0.22, 0.1], [70, 30, 0.4, 0.15]]) {
    const m = suivre(trajet, gigue); if (process.env.DIT) console.log(trajet, gigue, m);
    assert.ok(m.coup < max && m.ecart < loin, `trajet ${trajet} ms : à-coups ${m.coup.toFixed(2)} m/s, écart ${m.ecart.toFixed(2)} m`);
  }
});
test("joueur distant : assiette reçue trente fois par seconde, montrée sans marches", () => {
  const l = new Lisse(), vu: number[] = []; let recu = 0;
  for (let k = 0; k < 240; k++) { if (k % 2 === 0) recu = 0.05 * Math.sin(k / 12); vu.push(l.suivre(recu, 1 / 60, 0.03)); }
  const coup = Math.max(...vu.slice(20).map((x, i, a) => (i > 1 ? Math.abs(x - 2 * a[i - 1] + a[i - 2]) : 0))); assert.ok(coup < 0.0012, `${coup}`); assert.ok(Math.max(...vu) > 0.042, "amplitude gardée");
});
test("joueur distant : une nouvelle datée d'après l'image le recule au lieu de le figer", () => {
  const e = { t: 0, x: 0, y: 0, z: 0, cap: 0, vx: 0, vz: -40, w: 0, ax: 0, az: 0 } as EtatVehicule; assert.ok(Math.abs(prolonger(e, -0.01).z - 0.4) < 1e-9);
});
test("horloge commune : elle se corrige en glissant, sans marche", () => {
  let t = 0; const h = new HorlogeCommune(() => t); h.repondre(-20, 1000); let avant = h.maintenant(), pire = 0;
  for (let k = 0; k < 900; k++) { t += 1000 / 60; if (k % 30 === 0) h.repondre(t - 20, 1000 + t - 10 + 12); const n = h.maintenant(); pire = Math.max(pire, Math.abs(n - avant - 1000 / 60)); avant = n; }
  assert.ok(pire < 0.06, `${pire} ms d'un coup`);
});
test("joueur distant : posé sur la route d'ici, il a l'assiette de la voiture vraiment posée là", () => {
  for (const [droite, avant] of [[0.1, 0], [0, 0.1], [-0.06, 0.08]]) for (const cap of [0, 1.2]) {
    const s = Math.sin(cap), k = Math.cos(cap), h = (x: number, z: number) => droite * (x * k + z * s) + avant * (x * s - z * k), plat = new Voiture(VOITURES[0]), v = new Voiture(VOITURES[0]);
    for (const [q, sol] of [[plat, () => 0], [v, h]] as const) { const lu = (x: number, z: number) => ({ hauteur: sol(x, z), mu: 1, roulement: 0.015 }); q.placer(0, 0, cap, lu, 0); for (let i = 0; i < 1500; i++) q.pas({ ...COMMANDES_NEUTRES, freinAvant: 1, freinArriere: 1 }, lu, 0.001); }
    const [long, trav] = penteSous(h, { x: 0, y: 0, z: 0, cap }, [v.fiche.empattement, v.fiche.voie]);
    assert.ok(Math.abs(v.tangage - plat.tangage - long) < 0.02 && Math.abs(v.roulis - plat.roulis + trav) < 0.02, `${v.tangage} ${long} ${v.roulis} ${trav}`);
  }
});
