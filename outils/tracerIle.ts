// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Calcule les départementales de Courbelande (src/carte/ileTraces.ts) : même méthode que `outils/tracerPlaisir.ts`, sur une île vide.
 * Chaque route part d'une ébauche entre deux carrefours dont le cap est imposé ; ses sommets bougent au hasard dirigé pour tenir le rayon
 * minimal (150 m : 4,2 m/s² à 90 km/h), des virages variés, des droites courtes, des pentes douces, la côte et les routes voisines.
 * Déterministe. À relancer si le relief ou les carrefours de l'île changent, puis outils/poserFonds.ts.
 *   node outils/tracerIle.ts [--essai]
 */
import { writeFileSync } from "node:fs";
import { ATTACHES, BOITE_ILE, type BoutIle, NOEUDS_ILE, type RouteIle } from "../src/carte/ileDepartementale.ts";
import { genererMonde } from "../src/carte/mondeProcedural.ts";
import { derouler, PAS_PROFIL, type Sommet, tangenteDe } from "../src/carte/plaisir.ts";

const d = genererMonde(42, "azur", "Grande Île d'Azur", { ile: "relief" });
let graine = 1; const hasard = () => { graine = (graine + 0x6d2b79f5) | 0; let t = Math.imul(graine ^ (graine >>> 15), 1 | graine); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(hasard() + 1e-9)) * Math.cos(2 * Math.PI * hasard());
type P2 = [number, number];

// ===== Relief et distance aux routes, maille de 20 m =====
const PAS = 20, X0 = BOITE_ILE.x0, Z0 = BOITE_ILE.z0, TX = Math.ceil((BOITE_ILE.x1 - X0) / PAS) + 2, TZ = Math.ceil((-6000 - Z0) / PAS) + 2, PORTEE = 160;
const relief = new Float32Array(TX * TZ).fill(NaN), dRoute = new Float32Array(TX * TZ).fill(PORTEE);
const lire = (val: (k: number) => number, x: number, z: number) => { const u = (x - X0) / PAS, v = (z - Z0) / PAS, a = Math.max(0, Math.min(TX - 2, Math.floor(u))), b = Math.max(0, Math.min(TZ - 2, Math.floor(v))), t = u - a, w = v - b, k = b * TX + a; return (val(k) * (1 - t) + val(k + 1) * t) * (1 - w) + (val(k + TX) * (1 - t) + val(k + TX + 1) * t) * w; };
const h20 = (k: number) => (Number.isNaN(relief[k]) ? (relief[k] = d.hauteurNaturelle(X0 + (k % TX) * PAS, Z0 + Math.floor(k / TX) * PAS)) : relief[k]), hauteur = (x: number, z: number) => lire(h20, x, z), routeA = (x: number, z: number) => lire((k) => dRoute[k], x, z);
const semer = (x: number, z: number, r: number) => { for (let b = Math.max(0, Math.ceil((z - PORTEE - r - Z0) / PAS)); b <= Math.min(TZ - 1, (z + PORTEE + r - Z0) / PAS); b++) for (let a = Math.max(0, Math.ceil((x - PORTEE - r - X0) / PAS)); a <= Math.min(TX - 1, (x + PORTEE + r - X0) / PAS); a++) { const q = Math.hypot(X0 + a * PAS - x, Z0 + b * PAS - z) - r, k = b * TX + a; if (q < dRoute[k]) dRoute[k] = q; } };
for (const r of d.routes) for (const p of r.points) if (p.x > X0 && p.z < -5900 && p.x < BOITE_ILE.x1) semer(p.x, p.z, r.largeur / 2);

// ===== Ébauches =====
interface Ebauche { id: string; nom: string; zone: string; de: BoutIle; a: BoutIle; /** Cap au départ et à l'arrivée (dans le sens de la marche) ; absent : celui du carrefour. */ c0?: P2; c1?: P2; par: P2[]; km: [number, number]; pont?: true; court?: true; rue?: true }
const COTE = "Courbelande — Tour de l'île", TOUR = "D 90 — Tour de Courbelande";
const EBAUCHES: Ebauche[] = [
  { id: "courbe-tour-midi", nom: TOUR, zone: COTE, de: 0, a: 1, par: [], km: [1.0, 1.2] },
  { id: "courbe-tour-sud-est", nom: TOUR, zone: COTE, de: 1, a: 2, par: [], km: [1.1, 1.35] },
  { id: "courbe-tour-levant", nom: TOUR, zone: COTE, de: 2, a: 3, par: [[-5900, -9750]], km: [1.6, 1.95] },
  { id: "courbe-tour-nord-est", nom: TOUR, zone: COTE, de: 3, a: 4, par: [[-5900, -11200], [-6450, -11950], [-7250, -12350]], km: [3.9, 4.6] },
  { id: "courbe-tour-nord", nom: TOUR, zone: COTE, de: 4, a: 5, par: [[-8700, -12350]], km: [1.5, 1.8] },
  { id: "courbe-tour-septentrion", nom: TOUR, zone: COTE, de: 5, a: 6, par: [[-10150, -12350]], km: [1.5, 1.85] },
  { id: "courbe-tour-ponant", nom: TOUR, zone: COTE, de: 6, a: 7, par: [[-11650, -12150], [-12350, -11600]], km: [2.9, 3.5] },
  { id: "courbe-tour-couchant", nom: TOUR, zone: COTE, de: 7, a: 17, par: [[-12350, -10000]], km: [1.4, 1.8] },
  { id: "courbe-tour-bruyeres", nom: TOUR, zone: COTE, de: 17, a: 8, par: [[-11750, -8800], [-11200, -8480]], km: [2.0, 2.5] },
  { id: "courbe-tour-sud", nom: TOUR, zone: COTE, de: 8, a: 0, par: [[-9500, -8330]], km: [2.5, 3.0] },
  { id: "courbe-genets", nom: "D 91 — Route des Genêts", zone: "Courbelande — Les Genêts", de: 10, a: 1, c1: [0.25, 1], par: [[-8800, -9650], [-8250, -9500], [-7700, -9250]], km: [4.0, 4.7] },
  { id: "courbe-lac", nom: "D 92 — Route du Lac Clair", zone: "Courbelande — Lac Clair", de: 10, a: 11, c0: [0.6, -0.8], par: [[-8600, -10220], [-8100, -10300]], km: [2.1, 2.6] },
  { id: "courbe-aube", nom: "D 92 — Route de l'Aube", zone: "Courbelande — Collines de l'Aube", de: 11, a: 3, c1: [1, -0.1], par: [[-7000, -10150], [-6400, -10500]], km: [2.8, 3.4] },
  { id: "courbe-balcon", nom: "D 93 — Route du Balcon", zone: "Courbelande — Collines de l'Aube", de: 11, a: 4, c0: [-0.05, -1], c1: [-0.25, -1], par: [[-7650, -10900], [-7350, -11400], [-7950, -11800]], km: [3.6, 4.2] },
  { id: "courbe-vallons", nom: "D 94 — Route des Vallons", zone: "Courbelande — Les Vallons", de: 9, a: 12, c0: [-1, -0.15], par: [[-10200, -10050]], km: [1.9, 2.3] },
  { id: "courbe-puy", nom: "D 94 — Route du Puy Vert", zone: "Courbelande — Puy Vert", de: 12, a: 7, c1: [-1, 0.05], par: [[-11400, -10350], [-11850, -10300]], km: [2.2, 2.7] },
  { id: "courbe-sommets", nom: "D 95 — Route des Sommets", zone: "Courbelande — Puy Vert", de: 12, a: 6, c0: [-0.2, -1], c1: [0.1, -1], par: [[-10750, -10600], [-11150, -11100], [-10700, -11650]], km: [3.7, 4.3] },
  { id: "courbe-combe", nom: "D 96 — Route de la Combe", zone: "Courbelande — La Combe", de: 9, a: 5, c0: [-0.25, -1], c1: [0.1, -1], par: [[-9850, -10700], [-9350, -11150], [-9700, -11700]], km: [3.9, 4.5] },
  { id: "courbe-tamaris", nom: "D 96 — Route des Tamaris", zone: "Courbelande — Les Tamaris", de: 9, a: 18, c0: [-0.25, 1], par: [[-9700, -9700]], km: [1.3, 1.8] },
  { id: "courbe-tamaris-sud", nom: "D 96 — Route des Tamaris", zone: "Courbelande — Les Tamaris", de: 18, a: 8, c1: [0, 1], par: [], km: [1.0, 1.4] },
  { id: "courbe-bruyeres", nom: "D 98 — Route des Bruyères", zone: "Courbelande — Les Bruyères", de: 18, a: 17, c0: [-1, -0.35], c1: [-1, 0.3], par: [[-10800, -9350], [-11500, -9450]], km: [2.4, 3.1] },
  { id: "courbe-acces-midi", nom: "D 90 — Route du Midi", zone: COTE, de: 14, a: 0, par: [], km: [0.2, 0.4], court: true, c1: [0, -1] },
  { id: "courbe-acces-levant", nom: "D 97 — Route du Levant", zone: COTE, de: 16, a: 2, par: [], km: [0.2, 0.5], court: true, c1: [-0.45, -0.9] },
  { id: "courbe-acces-terrasses", nom: "D 90 — Route des Terrasses", zone: "Cap Gris", de: ATTACHES.terrasses, a: 13, c0: [0, -1], par: [], km: [0.2, 0.4], court: true },
  { id: "courbe-acces-magnanerie", nom: "D 97 — Route de la Magnanerie", zone: "Cap Gris", de: ATTACHES.magnanerie, a: 15, c0: [0.3, -0.95], par: [], km: [0.1, 0.4], court: true },
  { id: "courbe-pont-midi", nom: "Pont de Courbelande", zone: "Pont de Courbelande", de: 13, a: 14, par: [[-8060, -7100], [-8330, -7650]], km: [1.5, 1.7], pont: true },
  { id: "courbe-pont-levant", nom: "Pont du Levant", zone: "Pont du Levant", de: 15, a: 16, par: [[-6420, -7500], [-6520, -8000], [-6330, -8500]], km: [1.9, 2.2], pont: true },
  { id: "village-courbelande", nom: "Grand-Rue du Bourg", zone: "Courbelande — Le Bourg", de: 9, a: 10, par: [], km: [0.3, 0.6], court: true, rue: true },
];
const bout = (b: BoutIle) => { const n = typeof b === "number" ? NOEUDS_ILE[b] : d.noeuds.find((q) => q.nom === b); if (!n) throw new Error(`carrefour inconnu : ${b}`); return { x: n.x, z: n.z, y: "y" in n ? n.y : NaN, cap: "cap" in n ? (n.cap as P2) : ([0, -1] as P2), r: "rayon" in n ? n.rayon ?? 12 : 12 }; };
const unit = ([x, z]: readonly [number, number]): P2 => { const l = Math.hypot(x, z); return [x / l, z / l]; };

// ===== Notation =====
interface Regle { rMin: number; rMax: number; droit: number; km: [number, number]; bouts: number; eau: boolean; varie: boolean; /** Ligne que le tour ne quitte pas de plus de 190 m. */ guide?: P2[] }
function rayons(V: readonly P2[], R: Regle): Sommet[] | null {
  const n = V.length, l: number[] = [], a: number[] = [0]; for (let i = 1; i < n; i++) l.push(Math.hypot(V[i][0] - V[i - 1][0], V[i][1] - V[i - 1][1]));
  for (let i = 1; i < n - 1; i++) { const ux = V[i][0] - V[i - 1][0], uz = V[i][1] - V[i - 1][1], vx = V[i + 1][0] - V[i][0], vz = V[i + 1][1] - V[i][1]; a.push(Math.acos(Math.max(-1, Math.min(1, (ux * vx + uz * vz) / (l[i - 1] * l[i]))))); } a.push(0);
  const t = a.map((q) => Math.tan(q / 2) + 0.05), out: Sommet[] = [[V[0][0], V[0][1], 0]];
  for (let i = 1; i < n - 1; i++) {
    const g = i === 1 ? l[0] - R.bouts : (l[i - 1] * t[i]) / (t[i] + t[i - 1]), f = i === n - 2 ? l[i] - R.bouts : (l[i] * t[i]) / (t[i] + t[i + 1]), place = Math.min(g, f) - 3; if (place < 12 || tangenteDe(20, a[i]) > place) return null;
    let lo = 20, hi = R.rMax; if (tangenteDe(hi, a[i]) > place) { for (let k = 0; k < 20; k++) { const m = (lo + hi) / 2; if (tangenteDe(m, a[i]) > place) hi = m; else lo = m; } } else lo = hi;
    out.push([V[i][0], V[i][1], lo]);
  }
  out.push([V[n - 1][0], V[n - 1][1], 0]); return out;
}
interface Bilan { note: number; L: number; rMin: number; droit: number; courbe: number; detail: Record<string, number> }
function noter(V: readonly P2[], R: Regle): Bilan | null {
  const Q = rayons(V, R); if (!Q) return null; const A = derouler(Q, 14), n = A.length, D: Record<string, number> = {}, plus = (k: string, v: number) => { D[k] = (D[k] ?? 0) + v; };
  let L = 0, droit = 0, droitMax = 0, courbe = 0, moyens = 0, ouverts = 0; const s = [0], ys = [hauteur(A[0].x, A[0].z)];
  const fin = () => { if (droit > R.droit) plus("droit", ((droit - R.droit) / 40) ** 2); droitMax = Math.max(droitMax, droit); droit = 0; };
  for (let i = 1; i < n; i++) { const e = Math.hypot(A[i].x - A[i - 1].x, A[i].z - A[i - 1].z), k = Math.abs(A[i].k); L += e; s.push(L); ys.push(hauteur(A[i].x, A[i].z)); if (k > 1 / 950) { courbe += e; if (k > 1 / 270) moyens += e; else if (k < 1 / 420) ouverts += e; fin(); } else droit += e; } fin();
  for (let i = 1; i < Q.length - 1 && R.varie; i++) { const u = Math.atan2(Q[i][1] - Q[i - 1][1], Q[i][0] - Q[i - 1][0]), v = Math.atan2(Q[i + 1][1] - Q[i][1], Q[i + 1][0] - Q[i][0]), t = Math.abs(Math.atan2(Math.sin(v - u), Math.cos(v - u))) * 57.3; if (t > 100) plus("epingle", ((t - 100) / 14) ** 2); }
  if (R.guide) for (let i = 0; i < n; i += 3) { let m = 1e9; for (let g = 1; g < R.guide.length; g++) { const [ax, az] = R.guide[g - 1], bx = R.guide[g][0] - ax, bz = R.guide[g][1] - az, t = Math.max(0, Math.min(1, ((A[i].x - ax) * bx + (A[i].z - az) * bz) / (bx * bx + bz * bz))); m = Math.min(m, Math.hypot(A[i].x - ax - bx * t, A[i].z - az - bz * t)); } if (m > 190) plus("guide", ((m - 190) / 40) ** 2 * 0.5); }
  let rMin = 1e9, suite = 0, signe = 0; for (let i = 1; i < Q.length - 1; i++) { const r = Q[i][2]; rMin = Math.min(rMin, r); if (r < R.rMin) plus("rayon", ((R.rMin - r) / 6) ** 2 + 3); const sg = Math.sign((Q[i][0] - Q[i - 1][0]) * (Q[i + 1][1] - Q[i][1]) - (Q[i][1] - Q[i - 1][1]) * (Q[i + 1][0] - Q[i][0])); suite = sg === signe ? suite + 1 : 0; signe = sg; if (suite > 1) plus("sens", 1.2); if (R.varie && i > 1) plus("egal", 0.3 * Math.exp(-(((Q[i][2] - Q[i - 1][2]) / 50) ** 2))); }
  for (let i = 0; i < n; i++) {
    const p = A[i], b = Math.min(s[i], L - s[i]);
    const w = routeA(p.x, p.z), voulu = Math.min(100, b * 0.5 - 6); if (w < voulu) plus("route", 0.5 * (((voulu - w) / 9) ** 2 + 1));
    if (R.eau && i % 2 === 0 && b > 60) for (const e of [-45, 0, 45]) { const a = A[Math.max(0, i - 1)], c = A[Math.min(n - 1, i + 1)], l = Math.hypot(c.x - a.x, c.z - a.z) || 1, y = e ? hauteur(p.x - ((c.z - a.z) / l) * e, p.z + ((c.x - a.x) / l) * e) : ys[i]; if (y < 8) plus("eau", ((8 - y) / 3) ** 2 + 0.5); if (e) { const tr = Math.abs(y - ys[i]) / 45; if (tr > 0.16) plus("devers", ((tr - 0.16) / 0.1) ** 2 * 0.4); } }
  }
  if (R.eau) for (let i = 0; i + 12 < n; i += 3) { const p = Math.abs(ys[i + 12] - ys[i]) / (s[i + 12] - s[i]); if (p > 0.055) plus("pente", ((p - 0.055) / 0.02) ** 2 * 0.5); }
  for (let i = 0; i < n; i += 4) for (let j = i + 24; j < n; j += 4) { const e = Math.hypot(A[i].x - A[j].x, A[i].z - A[j].z); if (e < 190) plus("repli", ((190 - e) / 30) ** 2); }
  if (R.varie) { if (courbe / L < 0.72) plus("courbe", ((0.72 - courbe / L) / 0.03) ** 2); if (moyens / L < 0.3) plus("moyens", ((0.3 - moyens / L) / 0.05) ** 2); if (ouverts / L < 0.14) plus("ouverts", ((0.14 - ouverts / L) / 0.04) ** 2); }
  if (L < R.km[0] * 1000) plus("court", ((R.km[0] * 1000 - L) / 70) ** 2); if (L > R.km[1] * 1000) plus("long", ((L - R.km[1] * 1000) / 70) ** 2);
  return { note: Object.values(D).reduce((a, b) => a + b, 0), L, rMin, droit: droitMax, courbe: courbe / L, detail: D };
}
/** Recuit : sommets déplacés, ajoutés, retirés ; les sommets voisins des bouts glissent seulement le long du cap imposé. */
function recuire(V0: P2[], R: Regle, tours: number, c0: P2, c1: P2): { V: P2[]; b: Bilan } | null {
  let V = V0, b = noter(V, R), mieux = b ? { V, b } : null; const cout = (q: Bilan | null) => q?.note ?? 1e9;
  for (let k = 0; k < tours; k++) {
    const T0 = 12 * (1 - k / tours) ** 2 + 0.02, W = V.map((p): P2 => [p[0], p[1]]), t = hasard(), i = 1 + Math.floor(hasard() * (V.length - 2)), am = 50 * (0.2 + 1.2 * (1 - k / tours)), dernier = V.length - 2;
    const glisser = (j: number) => { const o = j === 1 ? V[0] : V[V.length - 1], g: P2 = j === 1 ? c0 : [-c1[0], -c1[1]], l = Math.max(R.bouts + 30, Math.hypot(W[j][0] - o[0], W[j][1] - o[1]) + gauss() * 30); W[j] = [o[0] + g[0] * l, o[1] + g[1] * l]; };
    if (t < 0.9 || V.length < 5) { if (i === 1 || i === dernier) glisser(i); else { W[i][0] += gauss() * am; W[i][1] += gauss() * am; } }
    else if (i === 1 || i === dernier) continue; else if (t < 0.95) W.splice(i, 1);
    else { const a = V[i - 1], c = V[i]; W.splice(i, 0, [(a[0] + c[0]) / 2 + gauss() * am, (a[1] + c[1]) / 2 + gauss() * am]); }
    const q = noter(W, R); if (q && (q.note < cout(b) || hasard() < Math.exp((cout(b) - q.note) / T0))) { V = W; b = q; if (!mieux || q.note < mieux.b.note) mieux = { V, b: q }; }
  }
  return mieux;
}
function ebaucher(e: Ebauche, c0: P2, c1: P2, pas: number): P2[] {
  const A = bout(e.de), B = bout(e.a), g = e.court ? 60 : 150, a: P2 = [A.x + c0[0] * g, A.z + c0[1] * g], b: P2 = [B.x - c1[0] * g, B.z - c1[1] * g]; if (e.court) return [[A.x, A.z], a, b, [B.x, B.z]];
  const L: P2[] = [a, ...e.par, b], c = [0]; for (let i = 1; i < L.length; i++) c.push(c[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]));
  const n = Math.max(2, Math.round(c[c.length - 1] / pas)), V: P2[] = [[A.x, A.z], a]; let cote = hasard() < 0.5 ? 1 : -1;
  for (let k = 1; k < n; k++) { const s = (c[c.length - 1] * (k + (hasard() - 0.5) * 0.3)) / n; let i = 1; while (i < L.length - 1 && c[i] < s) i++; const t = (s - c[i - 1]) / (c[i] - c[i - 1]), ux = (L[i][0] - L[i - 1][0]) / (c[i] - c[i - 1]), uz = (L[i][1] - L[i - 1][1]) / (c[i] - c[i - 1]), q = cote * (50 + hasard() * 90); cote = -cote; V.push([L[i - 1][0] + (L[i][0] - L[i - 1][0]) * t - uz * q, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * t + ux * q]); }
  V.push(b, [B.x, B.z]); return V;
}

// ===== Profil en long =====
const altitudes = NOEUDS_ILE.map((n) => { if (n.y) return n.y; let s = 0, c = 0; for (const r of [0, 50, 100]) for (let k = 0; k < 8; k++) { s += hauteur(n.x + Math.cos(k * 0.785) * r, n.z + Math.sin(k * 0.785) * r); c++; } return Math.round(Math.max(n.nom.startsWith("Culée") ? 10 : 8, s / c) * 100) / 100; });
const altitudeDe = (b: BoutIle) => (typeof b === "number" ? altitudes[b] : bout(b).y);
function profiler(e: Ebauche, Q: readonly Sommet[]): { y: number[]; bilan: string } {
  const A = derouler(Q, 4), c = [0]; for (let i = 1; i < A.length; i++) c.push(c[i - 1] + Math.hypot(A[i].x - A[i - 1].x, A[i].z - A[i - 1].z));
  const L = c[c.length - 1], n = Math.round(L / 10), pas = L / n, X: { x: number; z: number }[] = []; let k = 0; for (let i = 0; i <= n; i++) { const s = i * pas; while (k < c.length - 2 && c[k + 1] < s) k++; const t = (s - c[k]) / (c[k + 1] - c[k] || 1); X.push({ x: A[k].x + (A[k + 1].x - A[k].x) * t, z: A[k].z + (A[k + 1].z - A[k].z) * t }); }
  const y0 = altitudeDe(e.de), y1 = altitudeDe(e.a), r0 = bout(e.de).r + 4, r1 = bout(e.a).r + 4, sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const liss = (v: number[], f: number) => { const m = Math.round(f / pas); return v.map((_, i) => { let a = 0, w = 0; for (let j = -m; j <= m; j++) { const q = v[Math.max(0, Math.min(n, i + j))], g = Math.exp(-3 * (j / m) ** 2); a += q * g; w += g; } return a / w; }); };
  const brut = X.map((p) => hauteur(p.x, p.z)); let y: number[];
  if (e.pont) y = X.map((_, i) => { const t = Math.max(0, Math.min(1, (i * pas - r0 - 20) / (L - r0 - r1 - 40))), lin = y0 + (y1 - y0) * sm(0, 1, t); return lin + Math.sin(t * Math.PI) ** 2 * (Math.max(y0, y1) + 15 - lin); });
  else {
    const doux = liss(brut, 130), ph = hasard() * 6.28; let u = ph;
    y = doux.map((q, i) => { u += ((2 * Math.PI * pas) / 640) * (1 + 0.28 * Math.sin(i * pas * 0.0031 + ph)); const plat = 1 - sm(3, 14, Math.abs(doux[Math.min(n, i + 20)] - doux[Math.max(0, i - 20)])); return Math.max(7.5, q + 6.5 * Math.sin(u) * (0.35 + 0.65 * plat) * sm(60, 200, Math.min(i * pas, L - i * pas))); });
    const borner = (max: number) => { const f = (i: number) => { const s = (i - 0.5) * pas; return pas * max * Math.min(sm(r0 - 1, r0 + 55, s), sm(r1 - 1, r1 + 55, L - s)); }; for (let q = 0; q < 4; q++) { y[0] = y0; for (let i = 1; i <= n; i++) y[i] = Math.max(y[i - 1] - f(i), Math.min(y[i - 1] + f(i), y[i])); y[n] = y1; for (let i = n - 1; i >= 0; i--) y[i] = Math.max(y[i + 1] - f(i + 1), Math.min(y[i + 1] + f(i + 1), y[i])); } };
    for (let t = 0; t < 60; t++) {
      if (t % 4 === 0) borner(0.062); const z = liss(y, 60), kk = liss(y.map((_, i) => { const a = Math.max(0, i - 2), b = Math.min(n, i + 2); return i - a < 2 || b - i < 2 ? 0 : (y[a] + y[b] - 2 * y[i]) / (2 * pas) ** 2; }), 30).map((q) => (q < 0 ? -q * 2500 : q * 1700));
      y = y.map((v, i) => { const w = Math.min(sm(r0 - 2, r0 + 25, i * pas), sm(r1 - 2, r1 + 25, L - i * pas)) * (t < 5 ? 1 : sm(0.8, 1.1, Math.max(kk[Math.max(0, i - 2)], kk[i], kk[Math.min(n, i + 2)]))); return v + (z[i] - v) * w; });
    }
  }
  const m = Math.max(3, Math.round(L / PAS_PROFIL)), out = Array.from({ length: m + 1 }, (_, i) => Math.round(y[Math.round((i * n) / m)] * 100) / 100); out[0] = y0; out[m] = y1;
  let pente = 0, deblai = 0, remblai = 0, bosse = 1e9; const h = L / m; for (let i = 1; i < m; i++) { const g = (out[i + 1] - out[i]) / h, f = (out[i] - out[i - 1]) / h; pente = Math.max(pente, Math.abs(g), Math.abs(f)); if (g < f) bosse = Math.min(bosse, h / (f - g)); const w = out[i] - brut[Math.round((i * n) / m)]; deblai = Math.max(deblai, -w); remblai = Math.max(remblai, w); }
  return { y: out, bilan: `pente ${(pente * 100).toFixed(1)} %, bosse R ${bosse.toFixed(0)}, déblai ${deblai.toFixed(1)}, remblai ${remblai.toFixed(1)}, de ${Math.min(...out).toFixed(0)} à ${Math.max(...out).toFixed(0)} m` };
}

const routes: RouteIle[] = []; let total = 0, pire = 0;
// Les ponts et leurs accès d'abord : ils n'ont qu'un passage ; puis le tour, puis l'intérieur.
const ordre = [...EBAUCHES].sort((a, b) => Number(Boolean(b.court || b.pont)) - Number(Boolean(a.court || a.pont)));
for (const e of ordre) {
  graine = 11 + EBAUCHES.indexOf(e) * 101; const A = bout(e.de), B = bout(e.a), c0 = unit(e.c0 ?? A.cap), c1 = unit(e.c1 ?? B.cap);
  const R: Regle = e.court ? { rMin: e.rue ? 90 : 150, rMax: 900, droit: 400, km: e.km, bouts: 20, eau: false, varie: false } : e.pont ? { rMin: 420, rMax: 1100, droit: 260, km: e.km, bouts: 45, eau: false, varie: false } : { rMin: 152, rMax: 900, droit: 230, km: e.km, bouts: 48, eau: true, varie: true, ...(e.id.startsWith("courbe-tour-") ? { guide: [[A.x, A.z], ...e.par, [B.x, B.z]] as P2[] } : {}) };
  let m: ReturnType<typeof recuire> = null; const tours = e.court ? 2500 : 9000;
  for (let essai = 0; essai < 4; essai++) { const q = recuire(ebaucher(e, c0, c1, 260 + essai * 40), R, tours, c0, c1); if (q && (!m || q.b.note < m.b.note)) m = q; } if (m) { const q = recuire(m.V, R, tours, c0, c1); if (q && q.b.note < m.b.note) m = q; }
  if (!m) { console.log(`${e.id} : aucun tracé`); pire = 1e9; continue; }
  const Q = rayons(m.V, R)!.map(([x, z, r]): Sommet => [Math.round(x * 10) / 10, Math.round(z * 10) / 10, Math.floor(r * 10) / 10]), pr = profiler(e, Q); pire = Math.max(pire, m.b.note); if (!e.pont && !e.court) total += m.b.L;
  console.log(`${e.id} : ${(m.b.L / 1000).toFixed(2)} km, ${(m.b.courbe * 100).toFixed(0)} % en courbe, rayon min ${m.b.rMin.toFixed(0)}, droite ${m.b.droit.toFixed(0)}, note ${m.b.note.toFixed(1)}`, JSON.stringify(Object.fromEntries(Object.entries(m.b.detail).filter(([, v]) => v > 0.5).map(([k, v]) => [k, +v.toFixed(1)]))), `; ${pr.bilan}`);
  routes.push({ id: e.id, nom: e.nom, zone: e.zone, de: e.de, a: e.a, ...(e.pont ? { pont: true as const } : {}), ...(e.rue ? { rue: true as const } : {}), sommets: Q, profil: pr.y }); for (const p of derouler(Q, 10)) semer(p.x, p.z, 3.5);
}
routes.sort((a, b) => EBAUCHES.findIndex((e) => e.id === a.id) - EBAUCHES.findIndex((e) => e.id === b.id));
console.log(`${routes.length} routes, ${(total / 1000).toFixed(1)} km hors ponts, accès et bourg ; plus mauvaise note ${pire.toFixed(1)}`);
if (!process.argv.includes("--essai")) writeFileSync(new URL("../src/carte/ileTraces.ts", import.meta.url), `// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Écrit par outils/tracerIle.ts, ne pas modifier à la main. */
import type { RouteIle } from "./ileDepartementale.ts";

/** Altitude de chaque carrefour de l'île, dans l'ordre de \`NOEUDS_ILE\`. */
export const ALTITUDES_ILE: readonly number[] = ${JSON.stringify(altitudes)};
export const ROUTES_ILE: readonly RouteIle[] = [
${routes.map((r) => `  ${JSON.stringify(r)},`).join("\n")}
];
`);
