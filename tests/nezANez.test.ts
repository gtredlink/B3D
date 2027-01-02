// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Nez à nez en pleine route : une file déportée pour contourner le joueur arrêté, face à des gens dans leur voie. Chacun recule, se range, et tout repart. */
import assert from "node:assert/strict"; import { test } from "node:test";
import { genererMonde } from "../src/carte/mondeProcedural.ts"; import { TraficReseau, TYPES } from "../src/trafic.ts";
const d = genererMonde(42, "azur", "A"), DT = 1 / 20;
/** `file` voitures du mauvais côté, `face` en face ; joueur arrêté à `cote` m de l'axe et `loin` m plus avant. Rend le temps pour que tous soient repartis. */
function denouer(nom: string, file: number, face: number, ecart: number, cote: number, loin: number) {
  const r = d.routes.find((q) => q.id === nom)!, t = new TraficReseau(d.routes, d.noeuds) as any, idx = t.routes.findIndex((q: any) => q.r === r), L = t.routes[idx].L, S = r.points.at(-1)!.s * 0.45, p = r.points.find((q) => q.s >= S)!; t.graine = 11; t.erreurs = 1; t.regler(40, p.x, p.z);
  const voie = t.decalage(idx, 0), j: any = { x: p.x - p.tz * cote + p.tx * loin, z: p.z + p.tx * cote + p.tz * loin, y: p.y, cap: 0, vitesse: 0, u: 0, v: 0, lacet: 0, masse: 1400, gabarit: { demiLargeur: 0.4, demiLongueur: 1.05, inertie: 300 }, genre: "moto" };
  const libres = t.usagers.filter((o: any) => !TYPES[o.type].velo), pris: any[] = [], abs = (o: any) => (o.sens > 0 ? o.s : L - o.s), etat = (o: any) => t.etats[t.usagers.indexOf(o)];
  const poser = (sn: 1 | -1, sa: number, off: number) => { const o = libres[pris.length], st = etat(o), s = sn > 0 ? sa : L - sa, q = t.surRoute(idx, sn, s, off); Object.assign(st, { route: idx, s, engage: false, sommeil: 0, voie: 0, passage: undefined, faute: undefined, geste: undefined, evite: off === voie ? 0 : off }); o.sens = sn; t.choisirSortie(o, st); Object.assign(o, { s, d: off, x: q.x, z: q.z, y: p.y, cap: q.cap, vit: 0, libre: 0, deport: off !== voie, bloque: 8 }); pris.push(o); };
  let a = S; for (let k = 0; k < file; k++) { poser(1, a, -voie * 0.8); a -= 2 * pris[k].dL + 2.2; }
  let b = S + pris[0].dL + ecart; for (let k = 0; k < face; k++) { b += libres[pris.length].dL; poser(-1, b, voie); b += pris.at(-1).dL + 2.2; }
  t.usagers.forEach((o: any, k: number) => { if (!pris.includes(o)) { o.x += 9000; t.etats[k].sommeil = 999; } });
  const sortis = new Set<any>(); let chocs = 0, h = 0;
  for (; h < 100 && sortis.size < pris.length; h += DT) { t.pas(DT, j, () => 0); for (const o of pris) { if (sortis.has(o)) continue; if (o.libre) chocs++; if (Math.abs(abs(o) - S) > 90 || etat(o).route !== idx || o.sens * (abs(o) - S) > 45) sortis.add(o); } }
  return { h, reste: pris.length - sortis.size, chocs };
}
for (const [quoi, ...cas] of [["joueur reculé au bord", 6, 2, 1.5, -4.4, -12], ["joueur toujours dans sa voie", 6, 2, 1.5, 2.2, 0], ["joueur un peu plus loin", 6, 2, 1.5, 3.4, 8], ["deux files pare-chocs contre pare-chocs", 10, 3, 0.6, 300, 0]] as const) for (const route of ["corniche-est", "col-est-haut"]) test(`nez à nez : ${quoi}, la route se débloque sans accrochage (${route})`, () => {
  const r = denouer(route, ...cas); assert.equal(r.reste, 0, `${r.reste} encore coincés après ${r.h.toFixed(0)} s`); assert.equal(r.chocs, 0);
});
