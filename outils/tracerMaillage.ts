// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Calcule les petites routes de liaison de la grande carte : src/carte/maillageTraces.ts.
 * Au cœur de chaque vide, un carrefour de hameau est relié à ses voisins par des tracés qui suivent le relief et évitent
 * l'eau, les bâtiments, les lieux et les routes ; le vrai générateur contrôle ensuite chaque tronçon, et ceux qui
 * sortent des règles sont retirés. Déterministe. À relancer si les routes existantes changent, puis outils/poserFonds.ts.
 *   node outils/tracerMaillage.ts [--essai]   (--essai : bilan sans écrire)
 */
import { writeFileSync } from "node:fs";
import type { GenreMaille, Maillage } from "../src/carte/maillage.ts";
import { estRueUrbaine, genererMonde, penteMaxRoute } from "../src/carte/mondeProcedural.ts";
import type { DonneesMonde } from "../src/carte/types.ts";

const PAS = 25, KM_VISES = 150, VIDE_MIN = 250;
const base = genererMonde(42, "azur", "Grande Île d'Azur", { maillage: false });
const S = base.rayon, T = Math.ceil((2 * S) / PAS), NB = T * T;
const X = (i: number) => -S + (i % T) * PAS, Z = (i: number) => -S + Math.floor(i / T) * PAS, ici = (x: number, z: number) => Math.round((z + S) / PAS) * T + Math.round((x + S) / PAS);
const hasard = (() => { let e = 20261228; return () => { e = (e * 1664525 + 1013904223) >>> 0; return e / 4294967296; }; })();

// Relief, eau et obstacles
const h = new Float32Array(NB), libre = new Uint8Array(NB);
for (let i = 0; i < NB; i++) { h[i] = base.hauteurNaturelle(X(i), Z(i)); libre[i] = h[i] > 6 ? 1 : 0; }
const autour = (x: number, z: number, r: number, f: (i: number, d: number) => void) => {
  const n = Math.ceil(r / PAS), c = ici(x, z), cx = c % T, cz = Math.floor(c / T);
  for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) { const ix = cx + a, iz = cz + b; if (ix < 0 || iz < 0 || ix >= T || iz >= T) continue; const i = iz * T + ix, d = Math.hypot(X(i) - x, Z(i) - z); if (d <= r) f(i, d); }
};
const fermer = (x: number, z: number, r: number) => autour(x, z, r, (i) => { libre[i] = 0; });
for (const b of base.batiments) fermer(b.x, b.z, Math.hypot(b.largeur, b.profondeur) / 2 + 26);
for (const q of [...base.stations, ...base.garages, ...base.lieux, ...(base.concessions ?? [])]) fermer(q.x, q.z, 78);
for (const q of base.relais) fermer(q.x, q.z, 55);
for (const q of base.arbres) fermer(q.x, q.z, 18);
for (const q of base.departs) fermer(q.x, q.z, 40);

// Carrefours : bras (caps), et routes à moins de 47 m
interface Carrefour { piquage?: { r: string; i: number }; id: number; x: number; z: number; y: number; bras: number[]; max: number; nom: string }
const cap = (n: { x: number; z: number }, x: number, z: number) => Math.atan2(x - n.x, z - n.z), ecart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const carrefours: Carrefour[] = base.noeuds.map((n) => {
  const l = base.routes.filter((r) => r.noeudDepart === n.id || r.noeudArrivee === n.id);
  const refuse = n.id <= 11 || n.feux || n.voie || l.some((r) => r.niveau > 0 || estRueUrbaine(r.id) && l.length > 2 || r.id.startsWith("circuit-") || (r.voies >= 4 && !n.giratoire));
  return { id: n.id, x: n.x, z: n.z, y: n.y, nom: n.nom, max: refuse ? 0 : n.giratoire ? 5 : 4, bras: l.flatMap((r) => { const p = r.noeudDepart === n.id ? r.points : [...r.points].reverse(); return [45, 95].map((e) => { const q = p.find((k) => Math.hypot(k.x - n.x, k.z - n.z) > e) ?? p[p.length - 1]; return cap(n, q.x, q.z); }); }) };
});
const nbBras = (c: Carrefour) => c.bras.length / 2;
const dRoute = new Float32Array(NB).fill(1e9), prochesDe: (Carrefour | undefined)[] = new Array(NB);
/** Propage de case en case la distance aux points semés : seules les cases améliorées sont reprises. */
const propager = (champ: Float32Array, sx: Float32Array, sz: Float32Array, pts: readonly { x: number; z: number }[], demi: number) => {
  let file: number[] = []; const essai = (i: number, x: number, z: number) => { const d = Math.hypot(X(i) - x, Z(i) - z) - demi; if (d < champ[i] - 0.01) { champ[i] = d; sx[i] = x; sz[i] = z; file.push(i); } };
  for (const p of pts) { const i = ici(p.x, p.z); for (const j of [i, i + 1, i - 1, i + T, i - T]) essai(j, p.x, p.z); }
  while (file.length) { const l = file; file = []; for (const i of l) { const x = sx[i], z = sz[i]; for (const j of [i + 1, i - 1, i + T, i - T, i + T + 1, i + T - 1, i - T + 1, i - T - 1]) if (j >= 0 && j < NB) essai(j, x, z); } }
};
const srcX = new Float32Array(NB), srcZ = new Float32Array(NB);
const semer = (pts: readonly { x: number; z: number }[], demi: number) => propager(dRoute, srcX, srcZ, pts, demi);
for (const r of base.routes) semer(r.points, r.largeur / 2);
// Sites où se piquer en T sur une route existante : droit, presque plat, loin des carrefours et des aires
const sites: Carrefour[] = [], services = [...base.stations, ...base.garages, ...base.lieux, ...(base.concessions ?? []), ...base.relais, ...base.departs];
for (const r of base.routes) {
  if (r.niveau || r.voies >= 4 || r.sensUnique || r.surface === "paves" || estRueUrbaine(r.id) || r.id.startsWith("circuit-") || r.id.startsWith("village")) continue;
  const p = r.points, tot = p[p.length - 1].s; let dernier = 0;
  for (let i = 0; i < p.length; i++) {
    const c = p[i]; if (c.s < 230 || tot - c.s < 230 || c.s - dernier < 110) continue;
    const pres = p.filter((q) => Math.abs(q.s - c.s) < 62); if (pres.some((q) => Math.abs(q.courbure) > 1 / 190) || Math.abs(pres[0].y - pres[pres.length - 1].y) / 120 > 0.032) continue;
    if (p.some((q, k) => k > 0 && Math.abs(q.s - c.s) < 85 && Math.abs(q.y - p[k - 1].y) / (q.s - p[k - 1].s) > 0.055)) continue;
    if ([r.surLargeurD, r.surLargeurG].some((t) => t && pres.some((_, k) => t[p.indexOf(pres[0]) + k] > 0)) || services.some((q) => Math.hypot(q.x - c.x, q.z - c.z) < 105)) continue;
    const a = Math.atan2(c.tx, c.tz); sites.push({ piquage: { r: r.id, i }, id: -1, x: c.x, z: c.z, y: c.y, nom: "", max: 3, bras: [a, a, a + Math.PI, a + Math.PI] }); dernier = c.s;
  }
}
const PORTEE = 150;
const poserCarrefour = (c: Carrefour) => autour(c.x, c.z, PORTEE, (i, d) => { const p = prochesDe[i]; if (!p || Math.hypot(p.x - X(i), p.z - Z(i)) > d) prochesDe[i] = c; });
sites.forEach(poserCarrefour); carrefours.forEach(poserCarrefour);
console.log(`${sites.length} sites de carrefour en T`);

// 16 caps : pas droits, diagonales et cavaliers
const PASC: [number, number][] = [[0, 1], [1, 2], [1, 1], [2, 1], [1, 0], [2, -1], [1, -1], [1, -2], [0, -1], [-1, -2], [-1, -1], [-2, -1], [-1, 0], [-2, 1], [-1, 1], [-1, 2]];
const LONG = PASC.map(([a, b]) => Math.hypot(a, b) * PAS), CAPS = PASC.map(([a, b]) => Math.atan2(a, b));
/** Case où passer ? Loin des routes, sauf à l'approche d'un carrefour, dans un secteur libre. */
const passe = (i: number, de: Carrefour): boolean => {
  if (!libre[i]) return false;
  const c = prochesDe[i];
  if (c) {
    const d = Math.hypot(c.x - X(i), c.z - Z(i));
    if (c !== de && c.max === 0) return d > 120 && dRoute[i] > 55;
    if (d < 45) return false;
    return c.bras.every((b) => ecart(b, cap(c, X(i), Z(i))) > (d < 100 ? 0.86 : 0.7));
  }
  return dRoute[i] > 50;
};
/** Approche en ligne droite d'un carrefour : rien sur les derniers mètres non plus. */
const degage = (c: Carrefour, i: number) => { const l = Math.hypot(X(i) - c.x, Z(i) - c.z); for (let s = 12; s < l; s += 8) if (!libre[ici(c.x + ((X(i) - c.x) * s) / l, c.z + ((Z(i) - c.z) * s) / l)]) return false; return true; };
const cout = new Float64Array(NB * 16).fill(Infinity), venu = new Int32Array(NB * 16).fill(-1);
/** Chemins les moins coûteux depuis un carrefour vers tous ceux de sa portée. */
const explorer = (de: Carrefour, portee: number, garder: (c: Carrefour) => boolean) => {
  const touches: number[] = [], tas: [number, number][] = [], trouves = new Map<Carrefour, { fin: number; c: number }>();
  const monter = (c: number, e: number) => { let k = tas.length; tas.push([c, e]); while (k > 0) { const p = (k - 1) >> 1; if (tas[p][0] <= c) break; tas[k] = tas[p]; k = p; } tas[k] = [c, e]; };
  const oter = () => { const t = tas[0], d = tas.pop()!; if (tas.length) { let k = 0; for (;;) { let f = 2 * k + 1; if (f >= tas.length) break; if (f + 1 < tas.length && tas[f + 1][0] < tas[f][0]) f++; if (tas[f][0] >= d[0]) break; tas[k] = tas[f]; k = f; } tas[k] = d; } return t; };
  const mettre = (e: number, c: number, v: number) => { if (c >= cout[e]) return; if (cout[e] === Infinity) touches.push(e); cout[e] = c; venu[e] = v; monter(c, e); };
  autour(de.x, de.z, 90, (i, d) => { if (d < 50 || !passe(i, de) || !degage(de, i)) return; const a = cap(de, X(i), Z(i)); CAPS.forEach((c, k) => { if (ecart(c, a) < 0.3) mettre(i * 16 + k, d * (1 + Math.min(4, Math.abs(h[i] - de.y) / d / 0.07) ** 2), -1); }); });
  while (tas.length && trouves.size < 10) {
    const [c, e] = oter(); if (c > cout[e] + 1e-9) continue;
    const i = e >> 4, k0 = e & 15, x = X(i), z = Z(i), p = prochesDe[i];
    if (p && p !== de) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d <= 95) { if (garder(p) && nbBras(p) < p.max && !trouves.has(p) && degage(p, i) && ecart(CAPS[k0], cap({ x, z }, p.x, p.z)) < 0.55) trouves.set(p, { fin: e, c: c + d * (1 + (Math.abs(h[i] - p.y) / d / 0.07) ** 2) }); continue; }
    }
    if (Math.hypot(x - de.x, z - de.z) > portee) continue;
    for (let q = -2; q <= 2; q++) {
      const k = (k0 + q + 16) & 15, [a, b] = PASC[k], j = i + b * T + a; if (j < 0 || j >= NB || !passe(j, de)) continue;
      if (a && b && Math.abs(a) + Math.abs(b) > 2 && !passe(i + Math.sign(b) * T + Math.sign(a), de)) continue;
      const l = LONG[k], g = Math.abs(h[j] - h[i]) / l, tr = Math.abs(h[i + Math.max(-1, Math.min(1, -a)) * T + Math.sign(b)] - h[i]) / PAS;
      mettre(j * 16 + k, c + l * (1 + (g / 0.065) ** 2 + (g > 0.12 ? 14 * (g - 0.12) / 0.05 : 0) + tr * 1.3 + (h[j] < 9 ? 0.6 : 0)) + [0, 7, 26][Math.abs(q)], e);
    }
  }
  const chemins = [...trouves].map(([c, t]) => { const l: number[] = []; for (let e = t.fin; e >= 0; e = venu[e]) l.push(e >> 4); return { vers: c, c: t.c, cases: l.reverse() }; });
  for (const e of touches) { cout[e] = Infinity; venu[e] = -1; }
  return chemins;
};

const noms = ["Les Oliviers Bas", "Mas des Cigales", "La Bastide Haute", "Fontvieille-le-Mas", "Les Restanques", "Combe Claire", "Le Pigeonnier", "Les Quatre Vents", "Puits-Vieux", "La Garrigue", "Les Amandiers", "Bergerie Neuve", "Croix-du-Pâtre", "Le Lavoir", "Clos des Figuiers", "La Tuilière", "Pré-Long", "Les Mûriers", "Fontaine-aux-Loups", "La Borie", "Les Genêts", "Moulin-Brûlé", "La Magnanerie", "Champ-Rond", "Le Four à Chaux", "Les Chênes Verts", "Bois-Joli", "La Grange Neuve", "Saint-Aubert", "Les Lauriers", "Roquefeuille", "Le Vallon", "La Treille", "Plan-des-Buis", "Les Tilleuls", "Sainte-Ambre", "La Draille", "Les Peupliers", "Trois-Bornes", "La Source", "Haute-Combe", "Le Cros", "Les Bruyères Hautes", "La Châtaigneraie", "Pas-du-Renard", "La Clairière", "Les Sorbiers", "Font-Froide", "Le Hameau des Vignes", "La Croisée", "Les Ajoncs", "Saint-Ferréon", "La Closerie", "Les Noyers", "Le Plan", "Bel-Air", "La Pommeraie", "Le Gué", "Les Terrasses", "Val-Serein", "La Ramade", "Les Aubépines", "Mont-Clair", "Le Rouvre", "La Capelle", "Les Jasses", "Rocheplane", "Le Bosquet", "Les Merisiers", "La Lauze", "Peyre-Blanche", "Les Roseaux", "La Coste", "Le Verdier", "Les Iris", "Saint-Mérac", "La Vigne Haute", "Les Buissons", "Le Pré du Roi", "La Fenière"];
const noeuds: [string, number, number, string?, number?][] = [], routes: { id: string; de: number; a: number; ctrl: [number, number][]; genre: GenreMaille; km: number }[] = [];
/** Un site retenu devient un carrefour ; ses voisins sur la même route ne servent plus. */
const retenir = (c: Carrefour) => {
  if (!c.piquage || c.id >= 0) return; const q = c.piquage;
  c.id = base.noeuds.length + noeuds.length; noeuds.push([`Croisement ${noeuds.length + 1}`, c.x, c.z, q.r, q.i]); carrefours.push(c);
  for (const o of sites) if (o !== c && o.id < 0 && o.piquage!.r === q.r && Math.hypot(o.x - c.x, o.z - c.z) < 330) o.max = 0;
};
const relier = (de: Carrefour, ch: ReturnType<typeof explorer>[number]) => {
  retenir(ch.vers);
  const pts = ch.cases.map((i) => ({ x: X(i), z: Z(i) })), l = [0]; for (let k = 1; k < pts.length; k++) l.push(l[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z));
  const tot = l[l.length - 1] + 140, n = Math.max(1, Math.round(l[l.length - 1] / 95)), ctrl: [number, number][] = [];
  for (let k = 0; k <= n; k++) { const s = (l[l.length - 1] * k) / n; let q = 0; while (q < l.length - 2 && l[q + 1] < s) q++; const u = l.length > 1 ? (s - l[q]) / (l[q + 1] - l[q] || 1) : 0, a = pts[q], b = pts[Math.min(pts.length - 1, q + 1)]; ctrl.push([Math.round(a.x + (b.x - a.x) * u), Math.round(a.z + (b.z - a.z) * u)]); }
  // Lissage léger : la grille ne se lit pas dans le tracé
  for (let k = 1; k < ctrl.length - 1; k++) ctrl[k] = [Math.round((ctrl[k - 1][0] + 4 * ctrl[k][0] + ctrl[k + 1][0]) / 6), Math.round((ctrl[k - 1][1] + 4 * ctrl[k][1] + ctrl[k + 1][1]) / 6)];
  const raide = Math.abs(h[ch.cases[0]] - h[ch.cases[ch.cases.length - 1]]) / tot, d = hasard(), haut = Math.max(...ch.cases.map((i) => h[i]));
  const genre: GenreMaille = d < 0.16 ? "terre" : d < 0.36 ? "gravier" : d < 0.74 || raide > 0.06 || tot < 700 || haut > 180 ? "campagne" : "departementale";
  routes.push({ id: `m-${routes.length + 1}`, de: de.id, a: ch.vers.id, ctrl, genre, km: tot / 1000 });
  for (const [c, k1, k2] of [[de, 0, Math.min(2, pts.length - 1)], [ch.vers, pts.length - 1, Math.max(0, pts.length - 3)]] as const) c.bras.push(cap(c, pts[k1].x, pts[k1].z), cap(c, pts[k2].x, pts[k2].z));
  const plein: { x: number; z: number }[] = []; for (const [u, v] of [[de, pts[0]], ...pts.slice(1).map((p, k) => [pts[k], p]), [pts[pts.length - 1], ch.vers]] as { x: number; z: number }[][]) for (let k = 0; k < 3; k++) plein.push({ x: u.x + ((v.x - u.x) * k) / 3, z: u.z + ((v.z - u.z) * k) / 3 });
  semer(plein, 3);
  return tot / 1000;
};
/** Meilleurs chemins de caps bien séparés au départ. */
const choisir = (de: Carrefour, l: ReturnType<typeof explorer>, nb: number) => {
  const pris: typeof l = [];
  for (const ch of l.sort((a, b) => a.c - b.c)) { if (pris.length >= nb) break; if (ch.vers.piquage && pris.some((p) => p.vers.piquage?.r === ch.vers.piquage!.r && Math.hypot(p.vers.x - ch.vers.x, p.vers.z - ch.vers.z) < 700)) continue; const a = cap(de, X(ch.cases[0]), Z(ch.cases[0])); if (pris.every((p) => ecart(a, cap(de, X(p.cases[0]), Z(p.cases[0]))) > 1.05)) pris.push(ch); }
  return pris;
};
const platDe = new Float32Array(NB).fill(-1), plat = (i: number) => (platDe[i] < 0 ? (platDe[i] = mesurerPlat(i)) : platDe[i]);
const mesurerPlat = (i: number) => { let a = Infinity, b = -Infinity; autour(X(i), Z(i), 75, (j) => { a = Math.min(a, h[j]); b = Math.max(b, h[j]); }); return b - a; };
const bilan = (d: DonneesMonde) => {
  const f = new Float32Array(NB).fill(1e9), par = new Map<string, { n: number; km: number; vide: number; x: number; z: number }>(), nom = (x: number, z: number) => d.nomTerre!(x, z) ?? (Math.hypot(x, z) < 5600 ? "Île d'origine" : z < -5000 ? "Massif du Nord" : x < 0 ? "Île aux Mouettes" : "Terres de l'Est");
  propager(f, new Float32Array(NB), new Float32Array(NB), d.routes.flatMap((r) => r.points), 0);
  for (const r of d.routes) { const m = r.points[r.points.length >> 1]; if (r.niveau > 0) continue; const c = nom(m.x, m.z), o = par.get(c) ?? { n: 0, km: 0, vide: 0, x: 0, z: 0 }; par.set(c, o); o.km += r.points[r.points.length - 1].s / 1000; }
  for (let i = 0; i < NB; i++) if (h[i] > 3) { const o = par.get(nom(X(i), Z(i))); if (!o) continue; o.n++; if (f[i] > o.vide && f[i] < 1e8) { o.vide = f[i]; o.x = X(i); o.z = Z(i); } }
  for (const [c, o] of par) { const a = (o.n * PAS * PAS) / 1e6; console.log(`  ${c.padEnd(20)} ${a.toFixed(0).padStart(4)} km² ${o.km.toFixed(0).padStart(4)} km  ${(o.km / a).toFixed(2)} km/km²  plus grand cercle sans route : rayon ${o.vide.toFixed(0)} m vers ${o.x}, ${o.z}`); }
  console.log(`  impasses : ${d.noeuds.filter((n) => d.routes.filter((r) => r.noeudDepart === n.id || r.noeudArrivee === n.id).length < 2).length}, routes ${(d.longueurTotale / 1000).toFixed(1)} km`);
};
console.log("Avant"); bilan(base);

// 1. Un carrefour au cœur de chaque vide, du plus grand au plus petit
let km = 0; const rate = new Uint8Array(NB);
let hameaux = 0;
while (km < KM_VISES && hameaux < noms.length) {
  let mieux = -1, note = 0;
  for (let i = 0; i < NB; i++) { if (rate[i] || !libre[i] || h[i] < 9 || dRoute[i] < VIDE_MIN || dRoute[i] > 5000) continue; const v = Math.min(dRoute[i], 620) - Math.max(0, h[i] - 260) * 0.5; if (v <= note) continue; const p = plat(i); if (p > 26) continue; if (v - p * 5 > note) { note = v - p * 5; mieux = i; } }
  if (mieux < 0) break;
  const c: Carrefour = { id: -2, x: X(mieux), z: Z(mieux), y: h[mieux], bras: [], max: 4, nom: noms[hameaux] };
  const l = choisir(c, explorer(c, 2300, (q) => q.max > 0), hasard() < 0.35 ? 4 : 3);
  if (l.length < 2) { autour(c.x, c.z, 380, (i) => { rate[i] = 1; }); continue; }
  c.id = base.noeuds.length + noeuds.length; if (++hameaux % 10 === 0) console.log(`  ${hameaux} hameaux, ${km.toFixed(0)} km, ${(process.cpuUsage().user / 1e6).toFixed(0)} s`);
  noeuds.push([c.nom, c.x, c.z]); carrefours.push(c); for (const ch of l) km += relier(c, ch); poserCarrefour(c);
}
console.log(`${hameaux} carrefours de hameau, ${noeuds.length - hameaux} piquages, ${km.toFixed(0)} km`);

// 2. Raccourcis : carrefours voisins à vol d'oiseau, éloignés par la route
const distances = (de: number) => {
  const d = new Map([[de, 0]]), file = [de]; const ar = new Map<number, [number, number][]>(); for (const r of [...base.routes.map((r) => ({ de: r.noeudDepart!, a: r.noeudArrivee!, km: r.points[r.points.length - 1].s / 1000 })), ...routes]) { (ar.get(r.de) ?? ar.set(r.de, []).get(r.de)!).push([r.a, r.km]); (ar.get(r.a) ?? ar.set(r.a, []).get(r.a)!).push([r.de, r.km]); }
  while (file.length) { file.sort((a, b) => d.get(b)! - d.get(a)!); const n = file.pop()!; if (d.get(n)! > 9) break; for (const [q, l] of ar.get(n) ?? []) if (d.get(n)! + l < (d.get(q) ?? Infinity)) { d.set(q, d.get(n)! + l); if (!file.includes(q)) file.push(q); } }
  return d;
};
let raccourcis = 0;
for (const c of carrefours) {
  if (km > KM_VISES + 25) break; if (!c.max || nbBras(c) >= c.max) continue;
  const d = distances(c.id), but = explorer(c, 1900, (q) => q.max > 0 && (d.get(q.id) ?? 99) * 1000 > 2.3 * Math.hypot(q.x - c.x, q.z - c.z)).filter((ch) => ch.cases.length * 34 < 0.6 * 1000 * (d.get(ch.vers.id) ?? 99)).sort((a, b) => a.c - b.c)[0];
  if (but) { km += relier(c, but); raccourcis++; }
}
console.log(`${raccourcis} raccourcis, ${km.toFixed(0)} km en tout`);

// 3. Contrôle par le vrai générateur : on retire ce qui sort des règles, puis les carrefours devenus impasses
const zoneDe = (r: (typeof routes)[number]) => { const n = [r.de, r.a].find((q) => q >= base.noeuds.length && !noeuds[q - base.noeuds.length][3]) ?? -1; return n >= 0 ? noeuds[n - base.noeuds.length][0] : base.routes.find((q) => (q.noeudDepart === r.de || q.noeudArrivee === r.de) && q.voies < 4)?.zone.replace(/ *\(.*\)/, "") ?? "Campagne"; };
const nomDe = (n: number): string => (n >= base.noeuds.length && noeuds[n - base.noeuds.length][3] ? base.routes.find((r) => r.id === noeuds[n - base.noeuds.length][3])!.zone.replace(/^.* — /, "") : n >= base.noeuds.length ? noeuds[n - base.noeuds.length][0] : base.noeuds[n].nom).replace(/ *\(.*\)/, "").replace(/ — .*/, "");
const composer = (): Maillage => {
  const vus = new Map<number, number>(), pris = new Set(base.routes.map((r) => r.nom)); noeuds.forEach((n, k) => { if (routes.some((r) => r.de === base.noeuds.length + k || r.a === base.noeuds.length + k)) vus.set(base.noeuds.length + k, base.noeuds.length + vus.size); });
  const no = (n: number) => vus.get(n) ?? n;
  const l = routes.map((r, k) => {
    const mot = { departementale: "Route", campagne: "Petite route", gravier: "Chemin", terre: "Piste" }[r.genre], a = nomDe(r.a), b = nomDe(r.de), lien = (q: string) => (/^Les /.test(q) ? `des ${q.slice(4)}` : /^Le /.test(q) ? `du ${q.slice(3)}` : /^(La |L')/.test(q) ? `de ${q}` : /^(Col|Cap|Pont|Lac|Phare|Massif|Belvédère|Canyon|Littoral|Défilé|Plateau)\b/.test(q) ? `du ${q}` : /^(Vallée|Corniche|Forêt|Plage|Côte|Route|Spéciale|Piste|Pointe|Rive|Porte|Digue|Culée|Traversée|Montée)( |$)/.test(q) ? `de la ${q}` : /^(Collines|Coteaux|Dunes|Landes|Gorges|Mesas|Salines|Terres|Vannes)( |$)/.test(q) ? `des ${q}` : /^(Étang|Île|Anse|Échangeur|Accès)( |$)/.test(q) ? `de l'${q}` : /^[AEIOUYÉÈÊÂÎH]/.test(q) ? `d'${q}` : `de ${q}`);
    let nom = `${mot} ${lien(b)}`; if (pris.has(nom)) nom = `${mot} ${lien(a)}`; if (pris.has(nom)) nom = `${mot} ${lien(b)}, vers ${a}`; for (let i = 2; pris.has(nom); i++) nom = `${mot} ${lien(b)} n° ${i}`; pris.add(nom);
    return [`m-${k + 1}`, nom, zoneDe(r), no(r.de), no(r.a), r.ctrl, r.genre] as const;
  });
  return { noeuds: noeuds.filter((_, k) => vus.has(base.noeuds.length + k)), routes: l };
};
let monde = base, m = composer(); const rangNeuf = (id: string) => (id.startsWith("m-") ? Number(id.slice(2)) - 1 : undefined);
for (let tour = 0; tour < 12; tour++) {
  m = composer(); monde = genererMonde(42, "azur", "Grande Île d'Azur", { maillage: m });
  const neuves = m.routes.map((q) => monde.routes.find((r) => r.id === q[0])!), motifs = new Map<number, string>();
  neuves.forEach((r, k) => {
    const p = r.points, max = penteMaxRoute(r) + 0.004, L = p[p.length - 1].s; let pire = "";
    for (let i = 1; i < p.length; i++) {
      if (Math.abs(p[i].y - p[i - 1].y) / (p[i].s - p[i - 1].s) > max) pire = "pente";
      if (Math.abs(p[i].y - base.hauteurNaturelle(p[i].x, p[i].z)) > 8.5) pire = "déblai";
      if (Math.abs(p[i].courbure) > 1 / 13) pire = "virage";
      if (base.hauteurNaturelle(p[i].x, p[i].z) < 3) pire = "eau";
      if (base.batiments.some((b) => Math.abs(b.x - p[i].x) < 60 && Math.hypot(b.x - p[i].x, b.z - p[i].z) < Math.hypot(b.largeur, b.profondeur) / 2 + r.largeur / 2 + 7) || services.some((q) => Math.hypot(q.x - p[i].x, q.z - p[i].z) < 42)) pire = "bâti";
    }
    for (let i = 0; i < p.length && !pire; i += 2) for (let j = 0; j < p.length; j += 2) if (p[j].s - p[i].s > 80 && Math.hypot(p[j].x - p[i].x, p[j].z - p[i].z) < r.largeur + 26) { pire = "repli"; break; }
    if (L < 160) pire = "court";
    if (pire) motifs.set(k, pire);
  });
  // Écart entre routes, hors carrefour commun, et angle entre bras
  const cases = new Map<string, { r: number; x: number; z: number }[]>(); monde.routes.forEach((r, k) => { for (const p of r.points) { const c = `${Math.floor(p.x / 40)},${Math.floor(p.z / 40)}`; (cases.get(c) ?? cases.set(c, []).get(c)!).push({ r: k, x: p.x, z: p.z }); } });
  neuves.forEach((r, k) => {
    if (motifs.has(k)) return; const bouts = [monde.noeuds[r.noeudDepart!], monde.noeuds[r.noeudArrivee!]], moi = monde.routes.indexOf(r);
    for (const p of r.points) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of cases.get(`${Math.floor(p.x / 40) + a},${Math.floor(p.z / 40) + b}`) ?? []) {
      if (q.r === moi || rangNeuf(monde.routes[q.r].id) !== undefined && motifs.has(rangNeuf(monde.routes[q.r].id)!)) continue; const o = monde.routes[q.r], commun = bouts.find((n) => o.noeudDepart === n.id || o.noeudArrivee === n.id);
      const d = Math.hypot(p.x - q.x, p.z - q.z), dn = commun ? Math.hypot(p.x - commun.x, p.z - commun.z) : 1e9;
      if (d < (r.largeur + o.largeur) / 2 + 22 && dn > 110) { motifs.set(k, `trop près de ${o.id}`); return; }
    }
    for (const n of bouts) { const sortie = (q: typeof r) => { const l = q.noeudDepart === n.id ? q.points : [...q.points].reverse(), p = l.find((e) => Math.hypot(e.x - n.x, e.z - n.z) > (n.rayon ?? 12) + 25) ?? l[l.length - 1]; return cap(n, p.x, p.z); }, c = sortie(r); for (const o of monde.routes) if (o !== r && (o.noeudDepart === n.id || o.noeudArrivee === n.id) && !motifs.has(rangNeuf(o.id) ?? -1) && ecart(c, sortie(o)) < 0.62) { motifs.set(k, `angle avec ${o.id}`); return; } }
  });
  const nb = new Map<number, number>(); routes.forEach((r, k) => { if (!motifs.has(k)) for (const n of [r.de, r.a]) nb.set(n, (nb.get(n) ?? 0) + 1); });
  routes.forEach((r, k) => { for (const n of [r.de, r.a]) if (n >= base.noeuds.length && !noeuds[n - base.noeuds.length][3] && (nb.get(n) ?? 0) < 2 && !motifs.has(k)) motifs.set(k, "impasse"); });
  const compte = new Map<string, number>(); for (const v of motifs.values()) { const c = v.split(" ")[0]; compte.set(c, (compte.get(c) ?? 0) + 1); }
  console.log(`contrôle ${tour + 1} : ${neuves.length} tronçons, ${motifs.size} retirés`, JSON.stringify(Object.fromEntries(compte)));
  if (!motifs.size) break;
  for (let k = routes.length - 1; k >= 0; k--) if (motifs.has(k)) routes.splice(k, 1);
}
console.log("Après"); bilan(monde);
const genres = new Map<string, number>(); m.routes.forEach((q) => { const g = q[6], r = monde.routes.find((e) => e.id === q[0])!; genres.set(g, (genres.get(g) ?? 0) + r.points[r.points.length - 1].s / 1000); });
console.log(`  neuf : ${m.noeuds.length} carrefours, ${m.routes.length} tronçons,`, [...genres].map(([g, k]) => `${g} ${k.toFixed(0)} km`).join(", "));
if (!process.argv.includes("--essai")) writeFileSync(new URL("../src/carte/maillageTraces.ts", import.meta.url), `/** Écrit par outils/tracerMaillage.ts, ne pas modifier à la main. */
import type { Maillage } from "./maillage.ts";

export const NOEUDS_MAILLAGE: Maillage["noeuds"] = [
${m.noeuds.map((n) => `  ${JSON.stringify(n)},`).join("\n")}
];
export const ROUTES_MAILLAGE: Maillage["routes"] = [
${m.routes.map((r) => `  ${JSON.stringify(r)},`).join("\n")}
];
`);
