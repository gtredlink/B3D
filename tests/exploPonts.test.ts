// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
// Exploration : ponts, sur un lieu inventé. Qui roule sur un tablier, ou sur la route qui le continue, n'y trouve aucune marche. Jamais de réseau.
import assert from "node:assert/strict";
import test from "node:test";
import { etapesTuile, origineDe, voisinesDe } from "../src/carte/explo/carteGlissante.ts";
import { convertirTuile } from "../src/carte/explo/convertir.ts";
import type { Lot } from "../src/carte/explo/sourcesReelles.ts";
import type { TuileReelle } from "../src/carte/explo/tuile.ts";
import { fichierDe } from "../src/carte/region/paquetsTuiles.ts";
import { indexRegion, lireRegion } from "../outils/carrefours.ts";
import { direPont, parcourirPonts } from "../outils/ponts.ts";

const E0 = 716_000, N0 = 7_007_000, SOL = 60;
let num = 1; const route = (pts: [number, number][], p: Record<string, unknown>, z = 60) => ({ properties: { cleabs: `TRONROUT${String(num++).padStart(12, "0")}`, nature: "Route à 1 chaussée", importance: "4", fictif: false, position_par_rapport_au_sol: "0", etat_de_l_objet: "En service", nombre_de_voies: 2, largeur_de_chaussee: 6, sens_de_circulation: "Double sens", acces_vehicule_leger: "Libre", ...p }, geometry: { type: "LineString", coordinates: pts.map(([x, y]) => [E0 + x, N0 + y, z]) } });
const pont = { position_par_rapport_au_sol: "1" }, haut = { position_par_rapport_au_sol: "2" };
/** Roule en ligne droite d'un point à l'autre, les deux à un bout d'une même chaussée : la plus grande marche entre deux pas de 25 cm, l'altitude de départ donnée. */
function rouler(routes: unknown[], ligne: [number, number][], y0: number): { marche: number; ou: string; ys: number[] } {
  const x0 = E0 - 1150, y1 = N0 + 2150, pas = 12.5, n = Math.round(3300 / pas), L = { routes, batiments: [], eaux: [], vegetation: [], habitations: [], communes: [], peages: [], osm: [], relief: { x0, y1, pas, nx: n, ny: n, h: new Float32Array(n * n).fill(SOL) } } as unknown as Lot;
  const lues = new Map<string, TuileReelle>(); for (let e = 715; e < 718; e++) for (let k = 7006; k < 7009; k++) lues.set(`${e}_${k}`, convertirTuile(L, e, k));
  const O = origineDe(E0 + 500, N0 + 500), g = etapesTuile("716_7007", O, lues, () => false); let r = g.next(); while (!r.done) r = g.next(); const { carte } = r.value;
  let y = y0, marche = 0, ou = ""; const ys: number[] = [];
  for (let i = 1; i < ligne.length; i++) { const [a, b] = [ligne[i - 1], ligne[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.round(l * 4); for (let k = 0; k < m; k++) { const e = a[0] + ((b[0] - a[0]) * k) / m, q = a[1] + ((b[1] - a[1]) * k) / m, h = carte.lireSol(E0 + e - O.e, O.n - N0 - q, y + 0.5).hauteur; if (ys.length && Math.abs(h - y) > marche) { marche = Math.abs(h - y); ou = `${e.toFixed(0)},${q.toFixed(0)} : ${y.toFixed(2)} puis ${h.toFixed(2)}`; } y = h; ys.push(h); } }
  return { marche, ou, ys };
}

test("ponts empilés : sous un pont plus haut qui passe en biais, le tablier du dessous porte toujours", () => {
  const routes = [route([[-900, 500], [300, 500]], {}, SOL + 7), route([[300, 500], [700, 500]], pont, SOL + 7), route([[700, 500], [1900, 500]], {}, SOL + 7), route([[250, 380], [750, 620]], haut, SOL + 15), route([[-900, 380], [250, 380]], {}, SOL + 15), route([[750, 620], [1900, 620]], {}, SOL + 15), route([[500, -900], [500, 1900]], {})];
  for (const d of [-1.5, 1.5]) { const q = rouler(routes, [[320, 500 + d], [680, 500 + d]], SOL + 7); assert.ok(q.marche < 0.08, `marche de ${q.marche.toFixed(2)} m en ${q.ou}`); assert.ok(Math.min(...q.ys) > SOL + 5, "tombé du pont"); }
});

test("ponts de la région : du tablier à la route qui le continue, et au plateau d'un carrefour, aucune marche", async () => {
  // Ces ponts avaient de 14 cm à 35 m de marche : fondu vers un plateau coupé net, débord du tablier posé sur la chaussée voisine.
  const cles = ["1000_7034", "967_7052", "973_7043", "994_7029", "995_7035", "997_7036", "999_7051"], index = indexRegion(), voulus = new Set(cles.flatMap(voisinesDe).map((k) => fichierDe(index, k))), lues = await lireRegion((f) => voulus.has(f));
  const l = cles.flatMap((k) => parcourirPonts(k, lues)), mauvais = l.filter((f) => f.marche > 0.1); assert.ok(l.length >= 12, `${l.length} files de pont`); assert.deepEqual(mauvais.map(direPont), []);
});

test("ponts de la région : un tablier d'un mètre ne laisse pas la route quatre mètres plus bas, deux ponts qui se séparent non plus", async () => {
  // 980_7048 avait 4,2 m de marche, 982_7053 de 1,6 à 2,9 m.
  const cles = ["980_7048", "982_7053"], index = indexRegion(), voulus = new Set(cles.flatMap(voisinesDe).map((k) => fichierDe(index, k))), lues = await lireRegion((f) => voulus.has(f));
  const l = cles.flatMap((k) => parcourirPonts(k, lues)); assert.ok(l.length >= 12, `${l.length} files de pont`); assert.deepEqual(l.filter((f) => f.marche > 0.35).map(direPont), []);
});
