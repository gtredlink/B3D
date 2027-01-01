// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Voie du parking et péage : une épave, ou le joueur en travers, ne bloque jamais toute la file ; personne ne finit en travers ni contre un muret. */
import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { PEAGE } from "../src/carte/touriste.ts"; import { construireCarteMonde } from "../src/carte/mondeProcedural.ts"; import { telechargerCarteReelle } from "../src/carte/mondeReel.ts";
import { chocs, testerObstacle } from "../src/chocs.ts"; import { Voiture } from "../src/physique/voiture.ts"; import { TraficCircuit } from "../src/traficCircuit.ts"; import { voitureParId } from "../src/voitures.ts";

const donnees = await telechargerCarteReelle("public/cartes/eifel", async (f) => JSON.parse(readFileSync(f, "utf8"))), carte = construireCarteMonde(donnees), c = carte.circuit!.points, a = carte.touriste!; a.poserCones(true);
const rang = (s: number) => Math.round(s / c.pas) % c.points.length, DEBUT = 40;
/** Fait vivre la file : épave posée à `epave`, ou joueur mené par `joueur(h)` (abscisse, écart, vitesse, biais ; rien = loin de là). */
function file(graine: number, duree: number, epave: number | null, joueur: (h: number) => [number, number, number, number] | null = () => null, nombre = 24) {
  const t = new TraficCircuit({ points: c, mouille: () => false, cones: () => true, passage: (k) => a.bras[k].ouverture > 0.8 }), j = new Voiture(voitureParId("gt3rs")), loin = c.points[rang(19100)]; (t as any).graine = graine; t.erreurs = 1;
  const poser = (h: number) => { const q = joueur(h); if (!q) { j.x = loin.x + loin.tz * 70; j.z = loin.z - loin.tx * 70; j.u = 0; return; } const p = c.points[rang(q[0])], ds = q[0] - rang(q[0]) * c.pas; j.x = p.x + p.tx * ds - p.tz * q[1]; j.z = p.z + p.tz * ds + p.tx * q[1]; j.cap = Math.atan2(p.tx, -p.tz) + q[3]; j.u = q[2]; j.v = 0; };
  poser(0); t.regler(nombre, loin.x, loin.z); const r = { passes: 0, chocs: 0, murs: 0, travers: 0, attente: 0, accidents: 0, touches: 0 }, avant = new Map<object, number>(), arret = new Map<object, number>(); let mise: any = null;
  for (let k = 0; k < duree * 50; k++) {
    const h = k / 50; poser(h);
    if (epave !== null && h > DEBUT && !mise) { const o = t.usagers.find((o) => !o.libre && o.s > epave && o.s < epave + 1); if (o) { mise = o; t.liberer(o); o.cap += 0.9; o.vx = o.vz = o.w = o.vit = 0; o.immobile = true; } }
    t.pas(0.02, j, (o) => { if (o.s > 19060 && o.s < 19610) r.chocs++; });
    if (joueur(h)) chocs(j, { usagers: t.usagers, liberer: (o) => { r.accidents++; t.liberer(o); }, toucher: (o, vn) => { r.touches++; return t.toucher(o, vn); } }, () => []);
    a.suivre(0.02, j, t.usagers.filter((o) => !o.libre && o.vit < 9 && Math.abs(o.s - PEAGE.s) < 14).map((o) => ({ x: o.x, z: o.z, vitesse: o.vit, u: o.vit, v: 0, cap: o.cap, gabarit: { demiLongueur: o.dL, demiLargeur: o.dl } })));
    for (const o of t.usagers) {
      const dedans = o.s > 19060 && o.s < 19610, s0 = avant.get(o) ?? o.s; avant.set(o, o.s); if (h > DEBUT && dedans && s0 < PEAGE.s && o.s >= PEAGE.s) r.passes++; if (o === mise) continue;
      const w = dedans && o.vit < 0.3 ? (arret.get(o) ?? 0) + 0.02 : 0; arret.set(o, w); if (h > DEBUT) r.attente = Math.max(r.attente, w);
      if (!dedans || k % 20) continue; const p = c.points[rang(o.s)], e = o.cap - Math.atan2(p.tx, -p.tz); if (Math.abs(Math.atan2(Math.sin(e), Math.cos(e))) > 0.6) r.travers++; if (!o.libre && a.obstacles.some((b) => testerObstacle(o, b))) r.murs++;
    }
  }
  assert.ok(mise || epave === null); return r;
}
const sain = (r: ReturnType<typeof file>, nom: string, attente = 30) => { if (process.env.VOIR) console.log(nom, r); assert.ok(r.travers === 0 && r.murs === 0 && r.chocs <= 2 && r.attente < attente, `${nom} : ${JSON.stringify(r)}`); };

test("péage : une épave dans la voie ou dans l'éventail n'arrête pas les autres", () => {
  for (const [s, n] of [[19220, 32], [19332, 32], [19350, 32]] as const) { const r = file(20023, 190, s); sain(r, `épave à ${s}`); assert.ok(r.passes >= n, `épave à ${s} : ${r.passes} passages en 150 s`); }
});
test("péage : le joueur sort du parking, s'arrête en travers de l'éventail puis s'en va, la file passe à côté", () => {
  // Du bord de l'éventail à son milieu, au pas ; vingt-cinq secondes sur place ; puis il quitte les lieux.
  const r = file(10050, 130, null, (h) => (h < DEBUT || h > DEBUT + 35 ? null : h < DEBUT + 10 ? [19313 + 0.9 * (h - DEBUT), 22 - 0.7 * (h - DEBUT), 1.14, -0.66] : [19322, 15, 0, -0.66]));
  sain(r, "sortie du parking"); assert.equal(r.accidents, 0, "une voiture au pas n'est jamais changée en épave"); assert.ok(r.passes >= 14, `${r.passes} passages en 90 s`);
});
test("circuit : un contact au pas ne fait pas d'un pilote une épave, un vrai choc si", () => {
  const t = new TraficCircuit({ points: c, mouille: () => false }), j = new Voiture(voitureParId("gt3rs")), p = c.points[500]; j.x = p.x; j.z = p.z; (t as any).graine = 5; t.regler(12, p.x, p.z);
  const o = t.usagers.find((o) => o.dl > 0.7)!; o.vx += 1.5; assert.equal(t.toucher(o, 2), true); assert.ok(!o.libre); o.vx += 4; assert.equal(t.toucher(o, 6), false);
});
