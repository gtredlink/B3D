// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Donne une légère courbure aux longues droites de la grande carte, autoroutes comprises : écrit src/carte/courbesTraces.ts.
 * Même règle pour toutes les routes, aucune n'est nommée. Une portion ne part et n'arrive que loin des carrefours, bretelles, ponts, aires et
 * de tout ce qui est posé ; ce qui ne peut pas bouger sans toucher quelque chose reste droit. Une route sur quatre environ garde ses droites exprès.
 * Déterministe. À relancer si les routes existantes changent, puis outils/poserFonds.ts.
 *   node outils/tracerCourbes.ts [--essai]
 */
import { writeFileSync } from "node:fs";
import { bonusDe } from "../src/bonus.ts";
import { avecCampagne, campagneDe } from "../src/campagne.ts";
import { limiteLegale } from "../src/carte/limites.ts";
import { construireCarteMonde, genererMonde } from "../src/carte/mondeProcedural.ts";
import { type Assouplie, derouler, estPlaisir, repartirPoints, type Sommet, tangenteDe } from "../src/carte/plaisir.ts";
import { placerRadars } from "../src/carte/radars.ts";
import type { PointRoute, TronconRoute } from "../src/carte/types.ts";
import { avecFonds, fondsDe } from "../src/fondLieux.ts";
import { avecFourgons } from "../src/fourgonsAd.ts";
import { lignesDe } from "../src/lignesBus.ts";

type P2 = [number, number];
/** Rayons (m), écart à l'ancien axe (m), distance entre deux courbes (m), longueur d'une portion (m), recul aux carrefours (m). */
interface Regle { rMin: number; rMax: number; ecart: number; pas: [number, number]; portion: [number, number]; recul: number; /** Courbes par portion, au plus : peu sur autoroute, donc longues. */ virages: number }
const AUTOROUTE: Regle = { rMin: 1200, rMax: 3500, ecart: 48, pas: [110, 640], portion: [330, 2600], recul: 30, virages: 4.2 };
const ROUTE: Regle = { rMin: 300, rMax: 1100, ecart: 32, pas: [75, 330], portion: [240, 1100], recul: 60, virages: 6 };
/** Part des routes laissées toutes droites, exprès. */
const PART_DROITES = 0.25;

const d = genererMonde(42, "azur", "Grande Île d'Azur", { courbes: false }), nu = genererMonde(42, "azur", "Grande Île d'Azur", { courbes: false, autoroutes: false }), carte = avecCampagne(avecFonds(avecFourgons(construireCarteMonde(d), d), d), d), C = campagneDe(carte)!, H = C.habitations;
let graine = 1; const hasard = () => { graine = (graine + 0x6d2b79f5) | 0; let t = Math.imul(graine ^ (graine >>> 15), 1 | graine); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, entre = (a: number, b: number) => a + (b - a) * hasard();
const empreinte = (q: string) => { let h = 2166136261; for (const c of q) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

// ===== Ce qui ne bouge pas, par cases de 100 m =====
interface Rond { x: number; z: number; r: number; route?: TronconRoute }
const grille = new Map<number, Rond[]>(), cle = (x: number, z: number) => Math.floor(x / 100) * 4096 + Math.floor(z / 100), ranger = (q: Rond) => { const k = cle(q.x, q.z), l = grille.get(k); if (l) l.push(q); else grille.set(k, [q]); };
const cadre = (p: { x0: number; x1: number; z0: number; z1: number; l: { cap: number } } & { x: number; z: number }) => { const l: Rond[] = [], c = Math.cos(p.l.cap), s = Math.sin(p.l.cap); for (let u = p.x0; u <= p.x1; u += 9) for (let w = p.z0; w <= p.z1; w += 9) if (u < p.x0 + 9 || u > p.x1 - 9 || w < p.z0 + 9 || w > p.z1 - 9) l.push({ x: (p.l as unknown as P3).x + c * u - s * w, z: (p.l as unknown as P3).z + s * u + c * w, r: 5 }); return l; };
interface P3 { x: number; z: number }
const poses: Rond[] = [
  ...d.batiments.map((b) => ({ x: b.x, z: b.z, r: Math.hypot(b.largeur, b.profondeur) / 2 + 2 })), ...[...d.stations, ...d.garages].map((q) => ({ x: q.x, z: q.z, r: 30 })), ...[...(d.concessions ?? []), ...(d.parcs ?? [])].map((q) => ({ x: q.x, z: q.z, r: 38 })),
  ...[...d.relais, ...d.lieux].map((q) => ({ x: q.x, z: q.z, r: 20 })), ...(d.bornes ?? []).map((q) => ({ x: q.x, z: q.z, r: 26 })), ...d.departs.map((q) => ({ x: q.x, z: q.z, r: 30 })), ...d.arbres.map((q) => ({ x: q.x, z: q.z, r: 2 })), ...fondsDe(carte).map((f) => ({ x: f.cx, z: f.cz, r: f.r })),
  // Une maison, une ferme ou un pré donne sur la route : la chaussée reste devant la porte
  ...[...H.maisons, ...C.fermes, ...C.enclos].map((q) => ({ x: q.x, z: q.z, r: q.r + 14 })), ...C.champs.parcelles.flatMap((p) => cadre(p)), ...H.reseau.chemins.flatMap((c) => c.pts.map((p, i) => ({ x: p.x, z: p.z, r: i === c.pts.length - 1 ? 32 : 5 }))),
  ...placerRadars(carte, 5).flatMap((q) => [{ x: q.px, z: q.pz, r: 25 }, { x: q.panneau.x, z: q.panneau.z, r: 12 }]), ...bonusDe(carte).map((q) => ({ x: q.x, z: q.z, r: 12 })), ...lignesDe(carte).flatMap((l) => l.arrets.map((q) => ({ x: q.x, z: q.z, r: 25 }))),
  ...d.noeuds.map((q) => ({ x: q.x, z: q.z, r: q.voie ? 4 : 50 })),
];
for (const q of poses) ranger(q); for (const r of d.routes) for (let i = 0; i < r.points.length; i += 2) ranger({ x: r.points[i].x, z: r.points[i].z, r: r.largeur / 2, route: r });
/** Distance libre autour d'un point, autres routes comprises (jusqu'à 90 m). */
const libre = (x: number, z: number, moi: TronconRoute) => { let m = 90; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of grille.get(cle(x + i * 100, z + j * 100)) ?? []) if (q.route !== moi) m = Math.min(m, Math.hypot(q.x - x, q.z - z) - q.r - (q.route ? 5 : 0)); return m; };

/** Rayon de chaque sommet : tiré entre les bornes, sans dépasser ce que permettent les tangentes voisines. */
function rayons(V: readonly P2[], R: Regle): Sommet[] | null {
  const n = V.length, l = V.slice(1).map((q, i) => Math.hypot(q[0] - V[i][0], q[1] - V[i][1])), a = V.map((_, i) => { if (!i || i === n - 1) return 0; const u = V[i - 1], v = V[i], w = V[i + 1]; return Math.abs(Math.atan2((v[0] - u[0]) * (w[1] - v[1]) - (v[1] - u[1]) * (w[0] - v[0]), (v[0] - u[0]) * (w[0] - v[0]) + (v[1] - u[1]) * (w[1] - v[1]))); });
  const out: Sommet[] = [[...V[0], 0]];
  for (let i = 1; i < n - 1; i++) {
    const part = (j: number, k: number) => a[j] / (a[j] + a[k] || 1), place = Math.min(i === 1 ? l[0] - 6 : l[i - 1] * part(i, i - 1), i === n - 2 ? l[i] - 6 : l[i] * part(i, i + 1)) - 3;
    let lo = R.rMin, hi = R.rMax; if (a[i] < 0.02 || tangenteDe(lo, a[i]) > place) return null; for (let k = 0; k < 20; k++) { const m = (lo + hi) / 2; if (tangenteDe(m, a[i]) > place) hi = m; else lo = m; }
    out.push([V[i][0], V[i][1], lo]);
  }
  out.push([...V[n - 1], 0]); return out;
}
/** Essaie des enchaînements de courbes alternées entre deux points de la route ; garde le plus régulier qui ne touche à rien. */
function courber(r: TronconRoute, i0: number, i1: number, R: Regle): Sommet[] | null {
  const P = r.points, A = P[i0], B = P[i1], M = B.s - A.s, demi = r.largeur / 2, aS = (s: number) => { let i = i0; while (i < i1 && P[i].s < s) i++; return P[i]; }; let mieux: Sommet[] | null = null, note = 0;
  for (let essai = 0; essai < 260; essai++) {
    const pas = entre(Math.max(R.pas[0], M / R.virages), Math.min(R.pas[1], Math.max(R.pas[0] + 1, M / 2.6))), t0 = pas * entre(0.45, 0.7), t1 = pas * entre(0.45, 0.7), n = Math.max(1, Math.round((M - t0 - t1) / pas)), vise = R.rMin * entre(1.05, 2.6), V: P2[] = [[A.x, A.z], [A.x + A.tx * t0, A.z + A.tz * t0]]; let c = hasard() < 0.5 ? 1 : -1;
    for (let k = 1; k < n; k++) { const p = aS(A.s + t0 + ((M - t0 - t1) * (k + entre(-0.16, 0.16))) / n), h = Math.min(R.ecart * 1.2, (pas * pas) / (3.4 * vise)) * entre(0.75, 1.1) * c; V.push([p.x - p.tz * h, p.z + p.tx * h]); c = -c; }
    V.push([B.x - B.tx * t1, B.z - B.tz * t1], [B.x, B.z]); if (V.length < 5) continue;
    const Q = rayons(V, R); if (!Q) continue; const axe = derouler(Q), { pts, longueur } = repartirPoints(axe, i1 - i0); if (longueur > M * 1.025) continue;
    let bon = true, droit = 0, pire = 0, courbe = 0; for (let k = 1; k < axe.length; k++) { const e = Math.hypot(axe[k].x - axe[k - 1].x, axe[k].z - axe[k - 1].z); if (Math.abs(axe[k].k) < 1 / (R.rMax * 2)) droit += e; else { droit = 0; courbe += e; } pire = Math.max(pire, droit); }
    for (let k = 1; k < pts.length - 1 && bon; k++) {
      const p = pts[k], o = P[i0 + k], e = Math.hypot(p.x - o.x, p.z - o.z); if (e > R.ecart) { bon = false; break; } if (e < 0.4) continue; if (libre(p.x, p.z, r) < demi + 7) { bon = false; break; }
      // Ni talus démesuré, ni chaussée au bord de l'eau : l'altitude de la route ne change pas
      if (k % 3 === 0) for (const w of [-demi - 6, 0, demi + 6]) { const y = d.hauteurNaturelle(p.x - o.tz * w, p.z + o.tx * w); if (y < 3.5 || Math.abs(y - o.y) > 5) { bon = false; break; } }
    }
    if (!bon) continue; const S = Q.slice(1, -1).map((q) => q[2]), v = courbe / longueur - pire / longueur + 0.1 * Math.min(1, (Math.max(...S) - Math.min(...S)) / R.rMin); if (v > note) { note = v; mieux = Q; }
  }
  return mieux;
}

const nus = nu.routes, sortie: Assouplie[] = [], bilan: Record<string, { n: number; km: number; vu: number }> = {};
for (const r of d.routes) {
  const P = r.points, L = P[P.length - 1].s, l = limiteLegale(r), auto = Boolean(r.autoroute), type = auto ? "autoroutes" : "routes"; if (r.niveau !== 0 || r.surface !== "bitume" || r.bretelle || r.acces || r.sensUnique || r.piste || r.agglo || r.aire || r.peage || r.voisine || estPlaisir(r.id) || /^(circuit-|digue)/.test(r.id) || l === null || l < (auto ? 110 : 70) || (!auto && (r.terrePlein || r.autoroute !== undefined || r.voies > 2))) continue;
  const R = auto ? AUTOROUTE : ROUTE, b = (bilan[type] ??= { n: 0, km: 0, vu: 0 }), garde = !auto && (empreinte(r.id.split("~")[0]) % 1000) / 1000 < PART_DROITES, seuil = auto ? 1 / 3000 : 1 / 1000;
  const tourne = P.map((_, i) => { const a = P[Math.max(0, i - 8)], c = P[Math.min(P.length - 1, i + 8)]; return Math.abs(Math.atan2(a.tx * c.tz - a.tz * c.tx, a.tx * c.tx + a.tz * c.tz)) / Math.max(5, c.s - a.s); });
  const bon = (k: number) => { const p = P[k]; if (tourne[k] > seuil || p.s < R.recul || L - p.s < R.recul || (!auto && r.approches?.some((q) => p.s > q.s0 - 15 && p.s < q.s1 + 15)) || r.hameaux?.some((q) => p.s > q.s0 - 40 && p.s < q.s1 + 40)) return false; for (let q = Math.max(0, k - 5); q <= Math.min(P.length - 1, k + 5); q++) if ((r.surLargeurD?.[q] ?? 0) > 0 || (r.surLargeurG?.[q] ?? 0) > 0) return false; return libre(p.x, p.z, r) > r.largeur / 2 + 8; };
  for (let i = 0; i < P.length; i++) {
    if (!bon(i)) continue; let j = i; while (j < P.length - 1 && bon(j + 1)) j++; const de = i; i = j; if (P[j].s - P[de].s < R.portion[0]) continue; b.vu += P[j].s - P[de].s; if (garde) continue;
    graine = empreinte(r.id) + de;
    // D'un seul tenant si possible, sinon en morceaux de plus en plus courts
    for (let k = de; k < j;) {
      let fin = -1, Q: Sommet[] | null = null; for (let f = 1; f > 0.2 && !Q; f *= 0.8) { const but = P[k].s + Math.min(R.portion[1], P[j].s - P[k].s) * f; if (but - P[k].s < R.portion[0]) break; fin = k; while (fin < j && P[fin + 1].s <= but) fin++; Q = courber(r, k, fin, R); }
      if (!Q) { const s = P[k].s + 60; while (k < j && P[k].s < s) k++; continue; }
      const A: PointRoute = P[k], B = P[fin], a: Assouplie = { route: r.id, i0: k, i1: fin, legere: true, sommets: Q.map((q, n) => (!n ? [A.x, A.z, 0] : n === Q.length - 1 ? [B.x, B.z, 0] : [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10, Math.floor(q[2] * 10) / 10])) };
      // Une autoroute est découpée après coup : le relief se façonne sur le tronçon d'origine
      const meme = (o: TronconRoute, q: number, p: PointRoute) => { const t = o.points[q]; return t && Math.hypot(t.x - p.x, t.z - p.z) < 0.01 && Math.abs(t.y - p.y) < 0.6; }, pareil = nus.find((o) => o.id === r.id); let sol: [string, number] | null = pareil && meme(pareil, k, A) && meme(pareil, fin, B) ? [r.id, k] : null;
      if (!sol) for (const o of nus) { const q = o.points.findIndex((p) => Math.hypot(p.x - A.x, p.z - A.z) < 0.01); if (q >= 0 && meme(o, q, A) && meme(o, q + fin - k, B)) { sol = [o.id, q]; break; } }
      if (sol) { sortie.push(sol[0] === r.id && sol[1] === k ? a : { ...a, sol }); b.n++; b.km += (B.s - A.s) / 1000; }
      const s = B.s + (auto ? 0 : entre(60, 260)); k = fin; while (k < j && P[k].s < s) k++; if (auto && k === fin && fin === j) break;
    }
  }
}
console.log(Object.entries(bilan).map(([k, b]) => `${k} : ${b.n} portions, ${b.km.toFixed(1)} km courbés sur ${(b.vu / 1000).toFixed(1)} km de droites libres`).join("\n"));
if (!process.argv.includes("--essai")) writeFileSync(new URL("../src/carte/courbesTraces.ts", import.meta.url), `// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Écrit par outils/tracerCourbes.ts, ne pas modifier à la main. */
import type { Assouplie } from "./plaisir.ts";

export const COURBES: readonly Assouplie[] = [
${sortie.map((r) => `  ${JSON.stringify(r)},`).join("\n")}
];
`);
