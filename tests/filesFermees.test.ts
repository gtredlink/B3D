// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import test from "node:test";
import assert from "node:assert/strict";
import { genererMonde } from "../src/carte/mondeProcedural.ts";
import { TraficReseau } from "../src/trafic.ts";

const d = genererMonde(42, "azur", "A"), DT = 1 / 20;
/** Une file d'autoroute fermée par le joueur arrêté ou par une épave, `n` voitures qui arrivent sur les deux files. */
function fermer(file: number, joueur: boolean, n: number, v: number, graine: number) {
  const t = new TraficReseau(d.routes, d.noeuds) as any, idx = t.routes.findIndex((q: any) => q.r.voies === 4 && q.r.niveau === 0 && q.r.points.at(-1).s > 1300), r = t.routes[idx].r, S = t.routes[idx].L * 0.62, p = r.points.find((q: any) => q.s >= S);
  t.graine = graine; t.erreurs = 1; t.regler(50, p.x, p.z);
  const j: any = { x: p.x + 60, z: p.z + 60, y: p.y, cap: 0, vx: 0, vz: 0, vitesse: 0, u: 0, v: 0, lacet: 0, masse: 1400, gabarit: { demiLargeur: 0.9, demiLongueur: 2.1, inertie: 2200 }, genre: "voiture" }, etat = (o: any) => t.etats[t.usagers.indexOf(o)];
  const autos = t.usagers.filter((o: any) => o.dl < 1 && o.dL > 1.8 && o.dL < 2.6).slice(0, n + 1), ep = autos.shift(), q = t.surRoute(idx, 1, S, t.decalage(idx, file));
  const poser = () => { if (joueur) Object.assign(j, { x: q.x, z: q.z, y: q.y, cap: q.cap + 0.2 }); else { Object.assign(ep, { x: q.x, z: q.z, y: q.y, cap: q.cap - 0.25, vx: 0, vz: 0, w: 0, vit: 0, libre: 20, immobile: true, epave: 500 }); etat(ep).sommeil = 0; } };
  autos.forEach((o: any, m: number) => { const f = m % 2, s = S - 260 - 32 * Math.floor(m / 2) - 9 * f, w = t.surRoute(idx, 1, s, t.decalage(idx, f)); Object.assign(etat(o), { route: idx, s, engage: false, sommeil: 0, voie: f, passage: null }); Object.assign(o, { sens: 1, s, d: t.decalage(idx, f), x: w.x, y: w.y, z: w.z, cap: w.cap, vit: v, libre: 0, deport: false, bloque: 0 }); });
  t.usagers.forEach((o: any, m: number) => { if (!autos.includes(o) && (joueur || o !== ep)) { o.x += 9000; t.etats[m].sommeil = 999; } });
  const passes = new Set<any>(), voie = new Map<any, number>(autos.map((o: any) => [o, etat(o).voie])), milieu = new Map<any, number>(); let malins = 0, chocs = 0, h = 0, feux = 0, oublies = 0, apres = 0;
  for (; h < 100 && passes.size < n; h += DT) {
    poser(); t.pas(DT, j, () => 0); const dedans = autos.filter((o: any) => !passes.has(o));
    for (const o of dedans) {
      const e = etat(o); if (o.libre) { chocs++; passes.add(o); continue; }
      if (e.voie !== voie.get(o)) { if (e.voie === file && e.route === idx && e.s < S && e.s > S - 200) malins++; voie.set(o, e.voie); }
      if (o.detresse) feux++;
      // Une autre voiture arrêtée juste derrière, dans la même file : ce n'est plus à lui de prévenir.
      const suivi = autos.some((a: any) => a !== o && !a.libre && Math.abs(a.d - o.d) < 1.2 && etat(a).s < e.s && e.s - etat(a).s < 14 && a.vit < 2 && o.vit < 2); milieu.set(o, suivi && o.detresse ? (milieu.get(o) ?? 0) + DT : 0); if (milieu.get(o)! > 1) oublies++;
      if (e.route !== idx || e.s > S + 12) passes.add(o);
    }
  }
  for (let k = 0; k < 400; k++) { poser(); t.pas(DT, j, () => 0); } for (const o of autos) if (!o.libre && o.vit > 20 && o.detresse) apres++;
  return { passes: passes.size - chocs, h, malins, chocs, feux, oublies, apres };
}
for (const [nom, file, joueur] of [["le joueur arrêté à gauche", 1, true], ["une épave à droite", 0, false]] as const)
  test(`autoroute, une file fermée par ${nom} : on change de file de loin, personne ne part vers la file fermée, feux de détresse en queue seulement`, () => {
    for (const [n, v] of [[8, 30], [14, 14]] as const) {
      const r = fermer(file, joueur, n, v, 19); assert.equal(r.passes, n, JSON.stringify(r)); assert.equal(r.chocs, 0); assert.equal(r.malins, 0); assert.ok(r.h < 75, `${r.h.toFixed(0)} s`);
      assert.ok(n === 8 || r.feux > 0, "personne ne prévient"); assert.equal(r.oublies, 0, "feux de détresse au milieu de la file"); assert.equal(r.apres, 0, "feux de détresse gardés en roulant");
    }
  });
