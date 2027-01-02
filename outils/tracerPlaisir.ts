// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Calcule les départementales de campagne et les droites assouplies de la grande carte : src/carte/plaisirTraces.ts et droitesTraces.ts.
 * Chaque route part d'une ébauche posée à la main entre deux carrefours ; on déplace ensuite ses sommets, au hasard dirigé, pour tenir
 * les rayons, le relief, et l'écart à l'eau, aux routes et à tout ce qui est posé (maisons, fermes, champs, garages, lieux, arrêts).
 * Déterministe. À relancer si les routes existantes changent, puis outils/poserFonds.ts.
 *   node outils/tracerPlaisir.ts [--essai] [neuves|droites]
 */
import { writeFileSync } from "node:fs";
import { avecCampagne, campagneDe } from "../src/campagne.ts";
import { avecFonds, fondsDe } from "../src/fondLieux.ts";
import { avecFourgons } from "../src/fourgonsAd.ts";
import { lignesDe } from "../src/lignesBus.ts";
import { limiteLegale } from "../src/carte/limites.ts";
import { construireCarteMonde, genererMonde } from "../src/carte/mondeProcedural.ts";
import { type Assouplie, derouler, PAS_PROFIL, type RoutePlaisir, type Sommet, tangenteDe } from "../src/carte/plaisir.ts";
import { placerRadars } from "../src/carte/radars.ts";
import type { TronconRoute } from "../src/carte/types.ts";

const volet = process.argv.find((a) => a === "neuves" || a === "droites"), seule = process.argv.find((a) => a.startsWith("--seule="))?.slice(8);
const d = genererMonde(42, "azur", "Grande Île d'Azur", { plaisir: false }), carte = avecCampagne(avecFonds(avecFourgons(construireCarteMonde(d), d), d), d), C = campagneDe(carte)!, H = C.habitations;
let graine = 1; const hasard = () => { graine = (graine + 0x6d2b79f5) | 0; let t = Math.imul(graine ^ (graine >>> 15), 1 | graine); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(hasard() + 1e-9)) * Math.cos(2 * Math.PI * hasard());

// ===== Champs de distance, maille de 20 m =====
const PAS = 20, S = 11900, T = (2 * S) / PAS + 1, PORTEE = 120;
const champ = () => new Float32Array(T * T).fill(PORTEE), dRoute = champ(), dPose = champ(), relief = new Float32Array(T * T).fill(NaN);
const semer = (F: Float32Array, x: number, z: number, r: number) => {
  const a0 = Math.max(0, Math.ceil((x - PORTEE - r + S) / PAS)), a1 = Math.min(T - 1, Math.floor((x + PORTEE + r + S) / PAS)), b0 = Math.max(0, Math.ceil((z - PORTEE - r + S) / PAS)), b1 = Math.min(T - 1, Math.floor((z + PORTEE + r + S) / PAS));
  for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const q = Math.hypot(a * PAS - S - x, b * PAS - S - z) - r, k = b * T + a; if (q < F[k]) F[k] = q; }
};
const lire = (F: Float32Array, x: number, z: number) => { const u = (x + S) / PAS, v = (z + S) / PAS, a = Math.max(0, Math.min(T - 2, Math.floor(u))), b = Math.max(0, Math.min(T - 2, Math.floor(v))), t = u - a, w = v - b, k = b * T + a; return (F[k] * (1 - t) + F[k + 1] * t) * (1 - w) + (F[k + T] * (1 - t) + F[k + T + 1] * t) * w; };
const h20 = (k: number) => (Number.isNaN(relief[k]) ? (relief[k] = d.hauteurNaturelle((k % T) * PAS - S, Math.floor(k / T) * PAS - S)) : relief[k]);
const hauteur = (x: number, z: number) => { const u = (x + S) / PAS, v = (z + S) / PAS, a = Math.max(0, Math.min(T - 2, Math.floor(u))), b = Math.max(0, Math.min(T - 2, Math.floor(v))), t = u - a, w = v - b, k = b * T + a; return (h20(k) * (1 - t) + h20(k + 1) * t) * (1 - w) + (h20(k + T) * (1 - t) + h20(k + T + 1) * t) * w; };
for (const r of d.routes) for (let i = 0; i < r.points.length; i += 2) semer(dRoute, r.points[i].x, r.points[i].z, r.largeur / 2);
/** Tout ce qui est posé sur l'île : rayon de l'emprise. */
const poses: { x: number; z: number; r: number }[] = [
  ...d.batiments.map((b) => ({ x: b.x, z: b.z, r: Math.hypot(b.largeur, b.profondeur) / 2 + 2 })), ...[...d.stations, ...d.garages].map((q) => ({ x: q.x, z: q.z, r: 26 })), ...[...(d.concessions ?? []), ...(d.parcs ?? [])].map((q) => ({ x: q.x, z: q.z, r: 34 })),
  ...[...d.relais, ...d.lieux].map((q) => ({ x: q.x, z: q.z, r: 16 })), ...(d.bornes ?? []).map((q) => ({ x: q.x, z: q.z, r: 22 })), ...d.departs.map((q) => ({ x: q.x, z: q.z, r: 8 })), ...(d.arbres ?? []).map((q) => ({ x: q.x, z: q.z, r: 2 })), ...fondsDe(carte).map((f) => ({ x: f.cx, z: f.cz, r: f.r })),
  ...H.maisons.map((q) => ({ x: q.x, z: q.z, r: q.r })), ...C.fermes.map((q) => ({ x: q.x, z: q.z, r: q.r })), ...C.enclos.map((q) => ({ x: q.x, z: q.z, r: q.r })), ...C.champs.parcelles.flatMap((p) => { const l = []; for (let u = p.x0; u <= p.x1; u += 10) for (let w = p.z0; w <= p.z1; w += 10) if (u < p.x0 + 10 || u > p.x1 - 10 || w < p.z0 + 10 || w > p.z1 - 10) l.push({ x: p.x + Math.cos(p.l.cap) * u - Math.sin(p.l.cap) * w, z: p.z + Math.sin(p.l.cap) * u + Math.cos(p.l.cap) * w, r: 0 }); return l; }),
  ...H.reseau.chemins.flatMap((c) => c.pts.filter((_, i) => i % 3 === 0).map((p) => ({ x: p.x, z: p.z, r: 2 }))), ...placerRadars(carte, 5).flatMap((q) => [{ x: q.px, z: q.pz, r: 4 }, { x: q.panneau.x, z: q.panneau.z, r: 2 }]), ...lignesDe(carte).flatMap((l) => l.arrets.map((q) => ({ x: q.x, z: q.z, r: 12 }))),
];
for (const q of poses) semer(dPose, q.x, q.z, q.r);

// ===== Notation d'un tracé =====
type P2 = [number, number];
interface Regle { rMin: number; rMax: number; /** Ligne droite la plus longue, m. */ droit: number; longueur: [number, number]; courbe: number; /** Écart voulu aux routes et aux choses posées, hors 150 premiers mètres. */ routes: number; poses: number; libreBouts: number; relief: number; /** Ancien axe à ne pas quitter de plus de `ecart` m. */ axe?: { x: number; z: number }[]; ecart?: number; caps?: [Caps, Caps]; /** Part voulue de virages moyens (moins de 280 m). */ moyens?: number }
/** Directions déjà prises à un carrefour, et angle à garder avec elles (rad) : moins sur un giratoire. */
interface Caps { caps: number[]; ecart: number }
/** Rayon de chaque sommet : le plus grand que permettent les deux tangentes voisines. */
function rayons(V: readonly P2[], R: Regle): Sommet[] | null {
  const n = V.length, l: number[] = [], a: number[] = [0]; for (let i = 1; i < n; i++) l.push(Math.hypot(V[i][0] - V[i - 1][0], V[i][1] - V[i - 1][1]));
  for (let i = 1; i < n - 1; i++) { const ux = V[i][0] - V[i - 1][0], uz = V[i][1] - V[i - 1][1], vx = V[i + 1][0] - V[i][0], vz = V[i + 1][1] - V[i][1]; a.push(Math.acos(Math.max(-1, Math.min(1, (ux * vx + uz * vz) / (l[i - 1] * l[i]))))); } a.push(0);
  const t = a.map((q) => Math.tan(q / 2) + 0.05), out: Sommet[] = [[V[0][0], V[0][1], 0]];
  for (let i = 1; i < n - 1; i++) {
    const g = i === 1 ? l[0] - R.libreBouts : (l[i - 1] * t[i]) / (t[i] + t[i - 1]), f = i === n - 2 ? l[i] - R.libreBouts : (l[i] * t[i]) / (t[i] + t[i + 1]), place = Math.min(g, f) - 4; if (place < 20) return null;
    let lo = 20, hi = R.rMax; if (tangenteDe(hi, a[i]) > place) { for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if (tangenteDe(m, a[i]) > place) hi = m; else lo = m; } } else lo = hi;
    out.push([V[i][0], V[i][1], lo]);
  }
  out.push([V[n - 1][0], V[n - 1][1], 0]); return out;
}
const ecartCap = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
interface Bilan { note: number; longueur: number; courbe: number; rMin: number; droit: number; route: number; pose: number; eau: number; detail: Record<string, number> }
function noter(V: readonly P2[], R: Regle): Bilan | null {
  const Q = rayons(V, R); if (!Q) return null; const A = derouler(Q, 12), n = A.length, D: Record<string, number> = {}, plus = (k: string, v: number) => { D[k] = (D[k] ?? 0) + v; };
  let L = 0, courbe = 0, moyens = 0, droit = 0, droitMax = 0, route = 1e9, pose = 1e9, eau = 1e9, signe = 0, suite = 0; const s = [0], ys = [hauteur(A[0].x, A[0].z)];
  for (let i = 1; i < n; i++) { const e = Math.hypot(A[i].x - A[i - 1].x, A[i].z - A[i - 1].z); L += e; s.push(L); ys.push(hauteur(A[i].x, A[i].z)); if (Math.abs(A[i].k) > 1 / 700) { courbe += e; if (Math.abs(A[i].k) > 1 / 280) moyens += e; if (droit > R.droit) plus("droit", ((droit - R.droit) / 60) ** 2); droit = 0; } else { droit += e; droitMax = Math.max(droitMax, droit); } } if (droit > R.droit) plus("droit", ((droit - R.droit) / 60) ** 2);
  let rMin = 1e9; for (let i = 1; i < Q.length - 1; i++) { const r = Q[i][2]; rMin = Math.min(rMin, r); if (r < R.rMin) plus("rayon", ((R.rMin - r) / 8) ** 2 + 2); const sg = Math.sign((Q[i][0] - Q[i - 1][0]) * (Q[i + 1][1] - Q[i][1]) - (Q[i][1] - Q[i - 1][1]) * (Q[i + 1][0] - Q[i][0])); suite = sg === signe ? suite + 1 : 0; signe = sg; if (suite > 1) plus("sens", 1.5); }
  for (let i = 0; i < n; i++) {
    const p = A[i], bout = Math.min(s[i], L - s[i]), poids = 0.5;
    const q = lire(dPose, p.x, p.z); if (bout > 30) { pose = Math.min(pose, q); if (q < R.poses) plus("pose", poids * (((R.poses - q) / 8) ** 2 + 1)); }
    if (!R.axe) { const w = lire(dRoute, p.x, p.z), voulu = Math.min(R.routes, bout * 0.42 - 4); if (bout > 90) route = Math.min(route, w - voulu + R.routes); if (w < voulu) plus("route", poids * (((voulu - w) / 8) ** 2 + 1)); }
    const y = ys[i]; if (i % 2 === 0) for (const e of [-28, 0, 28]) { const a = A[Math.max(0, i - 1)], b = A[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, yy = e ? hauteur(p.x - ((b.z - a.z) / l) * e, p.z + ((b.x - a.x) / l) * e) : y; eau = Math.min(eau, yy); if (yy < 5.5 && bout > 90) plus("eau", ((5.5 - yy) / 2) ** 2 + 1); if (e && !R.axe) { const tr = Math.abs(yy - y) / 28; if (tr > 0.16) plus("devers", ((tr - 0.16) / 0.1) ** 2 * 0.4); } }
  }
  if (!R.axe) {
    // Pente du terrain lissé sur 150 m, le long de l'axe
    for (let i = 0; i + 12 < n; i += 3) { const p = Math.abs(ys[i + 12] - ys[i]) / (s[i + 12] - s[i]); if (p > 0.06) plus("pente", ((p - 0.06) / 0.02) ** 2 * 0.5); }
    // Ne pas revenir sur ses pas
    for (let i = 0; i < n; i += 5) for (let j = i + 25; j < n; j += 5) { const e = Math.hypot(A[i].x - A[j].x, A[i].z - A[j].z); if (e < 150) plus("repli", ((150 - e) / 30) ** 2); }
    for (const [k, c] of R.caps!.entries()) { const a = k ? V[V.length - 1] : V[0], b = k ? V[V.length - 2] : V[1], g = Math.atan2(b[0] - a[0], -(b[1] - a[1])); for (const o of c.caps) { const e = ecartCap(g, o); if (e < c.ecart) plus("cap", ((c.ecart - e) / 0.1) ** 2); } }
    for (let i = 2; i < Q.length - 1; i++) plus("egal", 0.15 * Math.exp(-(((Q[i][2] - Q[i - 1][2]) / 40) ** 2)));
  } else {
    let k = 0; for (let i = 0; i < n; i++) { while (k < R.axe.length - 1 && Math.hypot(R.axe[k + 1].x - A[i].x, R.axe[k + 1].z - A[i].z) < Math.hypot(R.axe[k].x - A[i].x, R.axe[k].z - A[i].z)) k++; const e = Math.hypot(R.axe[k].x - A[i].x, R.axe[k].z - A[i].z); if (e > R.ecart!) plus("ecart", ((e - R.ecart!) / 6) ** 2 * 0.3); }
  }
  const part = courbe / L; if (R.moyens && moyens / L < R.moyens) plus("moyens", ((R.moyens - moyens / L) / 0.05) ** 2); if (part < R.courbe) plus("courbe", ((R.courbe - part) / 0.04) ** 2 * 2); if (L < R.longueur[0]) plus("court", ((R.longueur[0] - L) / (R.axe ? 10 : 150)) ** 2); if (L > R.longueur[1]) plus("long", ((L - R.longueur[1]) / (R.axe ? 10 : 150)) ** 2);
  return { note: Object.values(D).reduce((a, b) => a + b, 0), longueur: L, courbe: part, rMin, droit: droitMax, route, pose, eau, detail: D };
}
/** Recuit : sommets déplacés, ajoutés, retirés. `fixe` : les sommets 1 et n-2 glissent seulement le long de la tangente des bouts. */
function recuire(V0: P2[], R: Regle, tours: number, fixe?: { a: P2; b: P2 }): { V: P2[]; b: Bilan } | null {
  let V = V0, b = noter(V, R), mieux = b ? { V, b } : null; const cout = (q: Bilan | null) => q?.note ?? 1e9;
  for (let k = 0; k < tours; k++) {
    const T0 = 12 * (1 - k / tours) ** 2 + 0.02, W = V.map((p): P2 => [p[0], p[1]]), t = hasard(), i = 1 + Math.floor(hasard() * (V.length - 2)), am = (R.axe ? 9 : 45) * (0.25 + 1.2 * (1 - k / tours));
    const glisse = (j: number, e: number) => { const u = fixe!, o = j === 1 ? V[0] : V[V.length - 1], g = j === 1 ? u.a : u.b, l = Math.max(R.libreBouts + 25, Math.hypot(W[j][0] - o[0], W[j][1] - o[1]) + e); W[j] = [o[0] + g[0] * l, o[1] + g[1] * l]; };
    if (t < 0.86 || V.length < 5) { if (fixe && (i === 1 || i === V.length - 2)) glisse(i, gauss() * 25); else { W[i][0] += gauss() * am; W[i][1] += gauss() * am; } }
    else if (t < 0.9 && !fixe) { const e = gauss() * am, g = gauss() * am; for (let j = Math.max(1, i - 2); j <= Math.min(V.length - 2, i + 2); j++) { W[j][0] += e; W[j][1] += g; } }
    else if (t < 0.95) { if (fixe && (i === 1 || i === V.length - 2)) continue; W.splice(i, 1); } else { const a = V[i - 1], c = V[i]; if (fixe && i === 1) continue; W.splice(i, 0, [(a[0] + c[0]) / 2 + gauss() * am, (a[1] + c[1]) / 2 + gauss() * am]); }
    const q = noter(W, R); if (q && (q.note < cout(b) || hasard() < Math.exp((cout(b) - q.note) / T0))) { V = W; b = q; if (!mieux || q.note < mieux.b.note) mieux = { V, b: q }; }
  }
  return mieux;
}
const arrondi = (S: readonly Sommet[]): Sommet[] => S.map(([x, z, r]) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10, Math.floor(r * 10) / 10]);

// ===== A. Départementales =====
interface Ebauche { id: string; nom: string; zone: string; de: number; a: number; par: P2[]; km: [number, number]; /** Bosses ajoutées là où le terrain est plat : hauteur (m) et longueur d'onde (m). */ bosses: [number, number]; pas: number }
const EBAUCHES: Ebauche[] = [
  { id: "plaisir-12", nom: "D 12 — Route du Bocage", zone: "Côte Sauvage (Bocage)", de: 56, a: 12, par: [[-3350, 2900], [-2700, 3600], [-1900, 4150], [-1150, 4150]], km: [5, 6.2], bosses: [7.5, 740], pas: 330 },
  { id: "plaisir-27", nom: "D 27 — Route des Lisières", zone: "Littoral du Nord (Lisières)", de: 54, a: 49, par: [[-1900, -4050], [-1000, -4350], [-100, -4560]], km: [4.2, 5.2], bosses: [7, 720], pas: 330 },
  { id: "plaisir-43", nom: "D 43 — Route du Grand Versant", zone: "Massif du Nord — Grand Versant", de: 128, a: 143, par: [[-4550, -7500], [-3600, -8250], [-2300, -8450], [-1000, -8400], [300, -8450], [1300, -8200], [2150, -7600]], km: [9, 11.5], bosses: [5, 760], pas: 380 },
  { id: "plaisir-61", nom: "D 61 — Route du Lac Rond", zone: "Bois Noir — Lac Rond", de: 287, a: 264, par: [[6170, -9050], [6020, -8700], [6270, -8350], [6130, -7980]], km: [1.7, 2.4], bosses: [5, 660], pas: 270 },
  { id: "plaisir-57", nom: "D 57 — Route de la Côte Basse", zone: "Grand Sud — Côte Basse", de: 249, a: 283, par: [[2750, 10640], [3120, 10480], [3430, 10620], [3800, 10560]], km: [1.6, 2.3], bosses: [4.5, 660], pas: 270 },
  { id: "plaisir-8a", nom: "D 8 — Route des Sapinières", zone: "Terres de l'Est — Rivage", de: 138, a: 48, par: [[6500, -3600], [6000, -2700], [5950, -1700]], km: [4, 5], bosses: [7, 720], pas: 320 },
  { id: "plaisir-8b", nom: "D 8 — Route du Vieux Rivage", zone: "Terres de l'Est — Rivage", de: 48, a: 32, par: [[6080, -250], [5980, 350], [6060, 950]], km: [2.6, 3.4], bosses: [7, 720], pas: 300 },
  { id: "plaisir-8c", nom: "D 8 — Route des Quais", zone: "Terres de l'Est — Rivage", de: 32, a: 95, par: [[6200, 2150], [6600, 2700]], km: [2.3, 3.2], bosses: [6.5, 700], pas: 290 },
  { id: "plaisir-35", nom: "D 35 — Route des Étangs Salés", zone: "Les Salines — Rivage nord", de: 96, a: 93, par: [[8700, 4880], [9500, 4850], [10250, 5250], [10750, 5900]], km: [4, 5], bosses: [6.5, 720], pas: 310 },
  { id: "plaisir-51", nom: "D 51 — Route du Piémont", zone: "Terres de l'Ouest — Piémont", de: 200, a: 202, par: [[-8950, -2680], [-9250, -3050], [-9150, -3600], [-8750, -3750], [-8350, -3560]], km: [2.6, 3.6], bosses: [5, 700], pas: 330 },
  { id: "plaisir-41", nom: "D 41 — Route des Marais", zone: "Grand Sud — Marais", de: 176, a: 262, par: [[-3250, 8000], [-3550, 8550], [-3450, 9150], [-3550, 9650], [-3250, 10050]], km: [3.6, 4.8], bosses: [6.5, 700], pas: 300 },
  { id: "plaisir-36", nom: "D 36 — Route des Salines Basses", zone: "Les Salines — Rivage sud", de: 100, a: 94, par: [[7480, 7550], [7800, 8020], [8400, 8170], [8950, 8200]], km: [2.6, 3.4], bosses: [5, 680], pas: 290 },
];
const capDe = (n: number): Caps => ({ ecart: d.noeuds[n].giratoire ? 0.62 : 0.92, caps: d.routes.filter((r) => r.noeudDepart === n || r.noeudArrivee === n).map((r) => { const N = d.noeuds[n], P = r.noeudDepart === n ? r.points : [...r.points].reverse(), q = P.find((p) => Math.hypot(p.x - N.x, p.z - N.z) > 70) ?? P[P.length - 1]; return Math.atan2(q.x - N.x, -(q.z - N.z)); }) });
function ebaucher(e: Ebauche): P2[] {
  const A = d.noeuds[e.de], B = d.noeuds[e.a], L: P2[] = [[A.x, A.z], ...e.par, [B.x, B.z]], c = [0]; for (let i = 1; i < L.length; i++) c.push(c[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]));
  const n = Math.max(3, Math.round(c[c.length - 1] / e.pas)), V: P2[] = [L[0]]; let cote = hasard() < 0.5 ? 1 : -1;
  for (let k = 1; k < n; k++) { const s = (c[c.length - 1] * (k + (hasard() - 0.5) * 0.3)) / n; let i = 1; while (i < L.length - 1 && c[i] < s) i++; const t = (s - c[i - 1]) / (c[i] - c[i - 1]), ux = (L[i][0] - L[i - 1][0]) / (c[i] - c[i - 1]), uz = (L[i][1] - L[i - 1][1]) / (c[i] - c[i - 1]), a = k === 1 || k === n - 1 ? 0 : cote * (50 + hasard() * 70); cote = -cote; V.push([L[i - 1][0] + (L[i][0] - L[i - 1][0]) * t - uz * a, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * t + ux * a]); }
  V.push(L[L.length - 1]); return V;
}
/** Altitudes : terrain lissé, bosses douces sur le plat, paliers aux carrefours, 6,5 % au plus, sommets de bosse de grand rayon. */
function profiler(e: Ebauche, Q: readonly Sommet[]): { y: number[]; bilan: string } {
  const A = derouler(Q, 4), c = [0]; for (let i = 1; i < A.length; i++) c.push(c[i - 1] + Math.hypot(A[i].x - A[i - 1].x, A[i].z - A[i - 1].z));
  const L = c[c.length - 1], n = Math.round(L / 10), pas = L / n, X: { x: number; z: number }[] = []; let k = 0; for (let i = 0; i <= n; i++) { const s = i * pas; while (k < c.length - 2 && c[k + 1] < s) k++; const t = (s - c[k]) / (c[k + 1] - c[k] || 1); X.push({ x: A[k].x + (A[k + 1].x - A[k].x) * t, z: A[k].z + (A[k + 1].z - A[k].z) * t }); }
  const N0 = d.noeuds[e.de], N1 = d.noeuds[e.a], r0 = (N0.rayon ?? 12) + 6, r1 = (N1.rayon ?? 12) + 6, brut = X.map((p) => d.hauteurNaturelle(p.x, p.z)), liss = (v: number[], f: number) => { const m = Math.round(f / pas); return v.map((_, i) => { let a = 0, w = 0; for (let j = -m; j <= m; j++) { const q = v[Math.max(0, Math.min(n, i + j))], g = Math.exp(-3 * (j / m) ** 2); a += q * g; w += g; } return a / w; }); };
  const doux = liss(brut, 160), ph = hasard() * 6.28, sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  let u = ph; const libre = X.map((p, i) => Math.min(sm(60, 200, Math.min(i * pas, L - i * pas)), sm(25, 90, Math.min(lire(dRoute, p.x, p.z), lire(dPose, p.x, p.z)))));
  let y = doux.map((q, i) => { u += ((2 * Math.PI * pas) / e.bosses[1]) * (1 + 0.28 * Math.sin(i * pas * 0.0031 + ph)); const plat = 1 - sm(3, 14, Math.abs(doux[Math.min(n, i + 20)] - doux[Math.max(0, i - 20)])); return Math.max(7.5, q + e.bosses[0] * Math.sin(u) * (0.35 + 0.65 * plat) * libre[i]); });
  const borner = (max: number) => { const f = (i: number) => { const s = (i - 0.5) * pas; return pas * max * Math.min(sm(r0 - 1, r0 + 55, s), sm(r1 - 1, r1 + 55, L - s)); }; for (let q = 0; q < 4; q++) { y[0] = N0.y; for (let i = 1; i <= n; i++) y[i] = Math.max(y[i - 1] - f(i), Math.min(y[i - 1] + f(i), y[i])); y[n] = N1.y; for (let i = n - 1; i >= 0; i--) y[i] = Math.max(y[i + 1] - f(i + 1), Math.min(y[i + 1] + f(i + 1), y[i])); } };
  for (let t = 0; t < 60; t++) {
    if (t % 4 === 0) borner(0.066); const z = liss(y, 60), k = liss(y.map((_, i) => { const a = Math.max(0, i - 2), b = Math.min(n, i + 2); return i - a < 2 || b - i < 2 ? 0 : (y[a] + y[b] - 2 * y[i]) / (2 * pas) ** 2; }), 30).map((q) => (q < 0 ? -q * 2500 : q * 1700));
    y = y.map((v, i) => { const w = Math.min(sm(r0 - 2, r0 + 25, i * pas), sm(r1 - 2, r1 + 25, L - i * pas)) * (t < 5 ? 1 : sm(0.8, 1.1, Math.max(k[Math.max(0, i - 2)], k[i], k[Math.min(n, i + 2)]))); return v + (z[i] - v) * w; });
  }
  // Profil gardé tous les 40 m, puis jugé tel qu'il sera relu
  const m = Math.round(L / PAS_PROFIL), out = Array.from({ length: m + 1 }, (_, i) => Math.round(y[Math.round((i * n) / m)] * 100) / 100); out[0] = N0.y; out[m] = N1.y;
  let pente = 0, bosse = 1e9, creux = 1e9, deblai = 0, remblai = 0, moy = 0; const h = L / m; for (let i = 1; i < m; i++) { const g = (out[i + 1] - out[i]) / h, f = (out[i] - out[i - 1]) / h, kk = (g - f) / h; pente = Math.max(pente, Math.abs(g)); moy += Math.abs(g); if (kk < 0) bosse = Math.min(bosse, -1 / kk); else if (kk > 0) creux = Math.min(creux, 1 / kk); const q = Math.round((i * n) / m), e2 = out[i] - brut[q]; deblai = Math.max(deblai, -e2); remblai = Math.max(remblai, e2); }
  return { y: out, bilan: `pente max ${(pente * 100).toFixed(1)} %, moyenne ${((moy / m) * 100).toFixed(1)} %, bosse R ${bosse.toFixed(0)}, creux R ${creux.toFixed(0)}, déblai ${deblai.toFixed(1)}, remblai ${remblai.toFixed(1)}, de ${Math.min(...out).toFixed(0)} à ${Math.max(...out).toFixed(0)} m` };
}

const ici = new URL("../src/carte/plaisirTraces.ts", import.meta.url); const la = new URL("../src/carte/droitesTraces.ts", import.meta.url), ancien = { ...(await import(ici.href)), ...(await import(la.href)) } as { ROUTES_PLAISIR: RoutePlaisir[]; ASSOUPLIES: Assouplie[] };
let neuves: RoutePlaisir[] = ancien?.ROUTES_PLAISIR.filter((q) => EBAUCHES.some((e) => e.id === q.id)) ?? [], droites: Assouplie[] = ancien?.ASSOUPLIES.slice() ?? [];
if (volet !== "droites") {
  if (!seule) neuves = [];
  for (const [rang, e] of EBAUCHES.entries()) {
    if (seule && e.id !== `plaisir-${seule}`) { const q = neuves.find((o) => o.id === e.id); if (q && rang < EBAUCHES.length) for (const p of derouler(q.sommets, 10)) semer(dRoute, p.x, p.z, 3.5); continue; }
    graine = 7 + rang * 101; const R: Regle = { rMin: 125, rMax: 620, droit: 330, longueur: [e.km[0] * 1000, e.km[1] * 1000], courbe: 0.68, moyens: 0.3, routes: 62, poses: 26, libreBouts: 34, relief: 1, caps: [capDe(e.de), capDe(e.a)] };
    let m: ReturnType<typeof recuire> = null; for (let essai = 0; essai < 3; essai++) { const q = recuire(ebaucher(e), R, 9000); if (q && (!m || q.b.note < m.b.note)) m = q; } if (m) { const q = recuire(m.V, R, 9000); if (q && q.b.note < m.b.note) m = q; }
    if (!m) { console.log(`${e.nom} : aucun tracé`); continue; }
    const Q = arrondi(rayons(m.V, R)!), pr = profiler(e, Q), { b } = m;
    console.log(`${e.nom} : ${(b.longueur / 1000).toFixed(2)} km, ${(b.courbe * 100).toFixed(0)} % en courbe, ${Q.length - 2} virages, rayon min ${b.rMin.toFixed(0)}, droite ${b.droit.toFixed(0)} m, routes ${b.route.toFixed(0)} m, posé ${b.pose.toFixed(0)} m, eau ${b.eau.toFixed(1)}, note ${b.note.toFixed(1)}`, JSON.stringify(Object.fromEntries(Object.entries(b.detail).filter(([, v]) => v > 0.3).map(([k, v]) => [k, +v.toFixed(1)]))), "\n   ", pr.bilan);
    neuves = neuves.filter((o) => o.id !== e.id); neuves.push({ id: e.id, nom: e.nom, zone: e.zone, de: e.de, a: e.a, sommets: Q, profil: pr.y }); for (const p of derouler(Q, 10)) semer(dRoute, p.x, p.z, 3.5);
  }
  const rang = new Map(EBAUCHES.map((e, i) => [e.id, i])); neuves.sort((a, b) => rang.get(a.id)! - rang.get(b.id)!);
  console.log(`${neuves.length} routes neuves`);
}

// ===== B. Droites assouplies =====
/** Routes laissées telles quelles : un radar ou un arrêt de bus y est posé d'après son abscisse, et il doit rester à sa place. */
const SAUVEES = new Set(["corniche-lac", "littoral-est", "mesas-est" /* deux chemins de terre y débouchent */, "m-31" /* un champ de tournesols borde la courbe */]);
if (volet !== "neuves") {
  droites = []; const radars = new Set(placerRadars(carte, 5).map((q) => q.route)), cases = new Map<number, { x: number; z: number; r: TronconRoute }[]>(), cle = (x: number, z: number) => Math.floor(x / 60) * 4096 + Math.floor(z / 60);
  for (const r of d.routes) for (const p of r.points) { const k = cle(p.x, p.z), l = cases.get(k); if (l) l.push({ x: p.x, z: p.z, r }); else cases.set(k, [{ x: p.x, z: p.z, r }]); }
  for (const r of neuves) for (const p of derouler(r.sommets, 8)) { const k = cle(p.x, p.z), o = { x: p.x, z: p.z, r: { id: r.id, largeur: 7 } as TronconRoute }, l = cases.get(k); if (l) l.push(o); else cases.set(k, [o]); }
  const voisine = (moi: TronconRoute, x: number, z: number) => { let m = 60; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of cases.get(cle(x + i * 60, z + j * 60)) ?? []) if (q.r !== moi) m = Math.min(m, Math.hypot(q.x - x, q.z - z) - q.r.largeur / 2); return m; };
  let km = 0, vues = 0, laissees = 0; const refus = new Map<string, number>(), refuser = (q: string, m: number) => refus.set(q, (refus.get(q) ?? 0) + m);
  for (const r of d.routes) {
    const P = r.points, L = P[P.length - 1].s, l = limiteLegale(r); if (r.niveau !== 0 || r.surface !== "bitume" || r.autoroute !== undefined || r.terrePlein || r.bretelle || r.acces || r.sensUnique || r.voies > 2 || r.piste || r.agglo || l === null || l < 80 || r.vitesseMax < 80 || /^(circuit-|digue)/.test(r.id)) continue;
    // Morceaux presque droits d'un bout à l'autre : rayon de plus de 600 m, sur plus de 800 m
    const tourne = P.map((_, i) => { const a = P[Math.max(0, i - 6)], b = P[Math.min(P.length - 1, i + 6)]; return Math.abs(Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz)) / Math.max(5, b.s - a.s); });
    for (let i = 0; i < P.length; i++) {
      if (tourne[i] > 1 / 600) continue; let j = i; while (j < P.length - 1 && tourne[j + 1] <= 1 / 600) j++;
      const long = P[j].s - P[i].s, de = i; i = j; if (long < 800) continue; vues += long;
      if (radars.has(r.id)) { refuser("radar", long); continue; } if (SAUVEES.has(r.id)) { refuser("arrêt", long); continue; }
      const bon = (k: number) => { const p = P[k]; if (p.s < 85 || L - p.s < 85 || r.approches?.some((q) => p.s > q.s0 - 15 && p.s < q.s1 + 15) || r.hameaux?.some((q) => p.s > q.s0 - 40 && p.s < q.s1 + 40)) return false; for (let q = Math.max(0, k - 5); q <= Math.min(P.length - 1, k + 5); q++) if ((r.surLargeurD?.[q] ?? 0) > 0 || (r.surLargeurG?.[q] ?? 0) > 0) return false; return lire(dPose, p.x, p.z) > r.largeur / 2 + 9 && voisine(r, p.x, p.z) > 34; };
      let fait = 0;
      for (let k = de; k <= j; k++) {
        if (!bon(k)) continue; let f = k; while (f < j && bon(f + 1) && P[f + 1].s - P[k].s < 1250) f++;
        const M = P[f].s - P[k].s, i0 = k, i1 = f; k = f; if (M < 370) continue;
        graine = 977 + d.routes.indexOf(r) * 31 + i0; const A = P[i0], B = P[i1], a: P2 = [A.tx, A.tz], b: P2 = [-B.tx, -B.tz], axe = P.slice(i0, i1 + 1).map((q) => ({ x: q.x, z: q.z }));
        const R: Regle = { rMin: 250, rMax: 690, droit: 190, longueur: [M, M * 1.03], courbe: 0.66, routes: 30, poses: r.largeur / 2 + 7, libreBouts: 8, relief: 0, axe, ecart: 34 };
        let m: ReturnType<typeof recuire> = null;
        for (let essai = 0; essai < 3; essai++) { const n = Math.max(2, Math.round((M - 180) / (210 + essai * 30))), V: P2[] = [[A.x, A.z], [A.x + a[0] * 95, A.z + a[1] * 95]]; let c = essai % 2 ? 1 : -1; for (let q = 1; q < n; q++) { const o = P[Math.round(i0 + ((i1 - i0) * (95 + ((M - 190) * q) / n)) / M)]; V.push([o.x - o.tz * 22 * c, o.z + o.tx * 22 * c]); c = -c; } V.push([B.x + b[0] * 95, B.z + b[1] * 95], [B.x, B.z]); const q = recuire(V, R, 2500, { a, b }); if (q && (!m || q.b.note < m.b.note)) m = q; if (m && m.b.note < 0.5) break; }
        if (!m || m.b.note > 6) { refuser("tracé", M); continue; }
        droites.push({ route: r.id, i0, i1, sommets: arrondi(rayons(m.V, R)!).map((q, n, l) => (n === 0 ? [A.x, A.z, 0] : n === l.length - 1 ? [B.x, B.z, 0] : q)) }); km += M / 1000; fait += M;
        // Une vraie droite reste pour doubler après chaque suite de courbes
        while (k < j && P[k].s < P[f].s + 320) k++;
      }
      laissees += long - fait; if (!fait) refuser("bords occupés", long);
    }
  }
  console.log(`${droites.length} portions sur ${new Set(droites.map((q) => q.route)).size} routes, ${km.toFixed(1)} km assouplis sur ${(vues / 1000).toFixed(1)} km presque droits`, JSON.stringify(Object.fromEntries([...refus].map(([k, v]) => [k, +(v / 1000).toFixed(1)]))));
}
if (!process.argv.includes("--essai")) {
  const ecrire = (ou: URL, type: string, nom: string, l: readonly unknown[]) => writeFileSync(ou, `// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Écrit par outils/tracerPlaisir.ts, ne pas modifier à la main. */
import type { ${type} } from "./plaisir.ts";

export const ${nom}: readonly ${type}[] = [
${l.map((r) => `  ${JSON.stringify(r)},`).join("\n")}
];
`);
  ecrire(ici, "RoutePlaisir", "ROUTES_PLAISIR", neuves); ecrire(la, "Assouplie", "ASSOUPLIES", droites);
}
