// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Compte les duels entre pilotes de circuit et leurs suites, autour d'un joueur fictif qui roule avec eux sur le bas-côté. Servi au test et au banc. */
import type { CarteMonde } from "../src/carte/mondeProcedural.ts"; import { ecartBoucle, type ModeCircuit } from "../src/pilotes.ts"; import { Voiture } from "../src/physique/voiture.ts"; import { TraficCircuit } from "../src/traficCircuit.ts"; import { voitureParId } from "../src/voitures.ts";

export function mesurerDuels(carte: CarteMonde, mode: ModeCircuit, erreurs: number, duree: number, graine: number, nombre = 24) {
  const c = carte.circuit!.points, n = c.points.length, L = n * c.pas, t = new TraficCircuit({ points: c, mouille: () => false, mode, decor: (x: number, z: number) => carte.autour(x, z) } as any) as any, j = new Voiture(voitureParId("gti")); t.erreurs = erreurs; t.graine = graine;
  let s = 2000; const poser = () => { const p = c.points[Math.floor((s % L) / c.pas)]; j.x = p.x - p.tz * 70; j.z = p.z + p.tx * 70; j.u = 38; }; poser(); t.regler(nombre, j.x, j.z);
  const N = { passes: 0, serrees: 0, repris: 0, ripostes: 0, attaques: 0, defenses: 0, elans: 0, suivis: 0, fairplay: 0, touchettes: 0, sorties: 0, accidents: 0 }; let m = 0, zigzags = 0, chaines = 0; const av: any[] = [], cote = new Map<string, number>(), vu = new Map<string, number>(), pair = new Map<string, number>(), colle = new Map<string, number>(), sin: { T: number; s: number; n: number }[] = [];
  for (let k = 0; k < duree * 50; k++) {
    const T = k * 0.02; s += 0.76; poser(); const libre = t.usagers.map((o: any) => o.libre > 0);
    t.pas(0.02, j, (a: any, b: any) => { const cle = `${t.usagers.indexOf(a)}-${t.usagers.indexOf(b)}`; if (!a.libre && !b.libre && T - (pair.get(cle) ?? -9) > 4) N.touchettes++; pair.set(cle, T); });
    t.usagers.forEach((o: any, q: number) => {
      const e = t.etats[q], ia = e.ia, p = (av[q] ??= {}); if (!o.libre) m += o.vit * 0.02;
      const dehors = Math.abs(o.d) > c.demi[e.i] + 0.3 && !o.libre; if (dehors && !p.dehors) N.sorties++; p.dehors = dehors || (p.dehors && Math.abs(o.d) > c.demi[e.i] - 1);
      if (o.libre > 0 && !libre[q]) { const z = sin.find((a) => T - a.T < 12 && Math.abs(ecartBoucle(a.s, o.s, L)) < 150); if (z) { if (++z.n === 3) chaines++; } else { N.accidents++; sin.push({ T, s: o.s, n: 1 }); } }
      if (ia.double > 0 && !(p.double > 0)) { N.attaques++; if (ia.revanche > 0 && ia.cible === ia.rival) N.ripostes++; }
      if (ia.defenseCote && !p.def) { N.defenses++; if (T - (p.defT ?? -9) < 3) zigzags++; p.defT = T; } if (ia.elan > 0 && !(p.elan > 0)) N.elans++; if (ia.cede > 0 && !(p.cede > 0) && ia.lutte > 30) N.fairplay++;
      Object.assign(p, { double: ia.double, def: ia.defenseCote, elan: ia.elan, cede: ia.cede });
    });
    if (k % 25) continue;
    for (let a = 0; a < t.usagers.length; a++) for (let b = a + 1; b < t.usagers.length; b++) {
      const o = t.usagers[a], u = t.usagers[b], cle = `${a}-${b}`; if (o.libre || u.libre) { cote.delete(cle); vu.delete(cle); continue; }
      const e = ecartBoucle(o.s, u.s, L), x = cote.get(cle), pa = Math.abs(t.etats[a].pilote.part * 1 - t.etats[b].pilote.part * 1); cote.set(cle, e);
      if (Math.abs(e) < 8 + 0.8 * o.vit && Math.abs(o.vit - u.vit) < 4) { const w = (colle.get(cle) ?? 0) + 0.5; colle.set(cle, w); if (w === 15) N.suivis++; } else if (Math.abs(e) > 60) colle.delete(cle);
      if (x === undefined || Math.abs(e) > 40 || Math.abs(x) > 40 || Math.sign(x) === Math.sign(e)) continue; N.passes++; if (pa < 0.05) N.serrees++; if (T - (vu.get(cle) ?? -999) < 90) N.repris++; vu.set(cle, T);
    }
  }
  const tours = m / L, c100 = Object.fromEntries(Object.entries(N).map(([k, v]) => [k, (100 * v) / tours])) as typeof N; return { tours, c100, N, chaines, zigzags };
}
