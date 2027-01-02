// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Tuiles (format `tuile.ts`) -> `DonneesMonde` d'une tuile. Fonction pure, sans DOM ni horloge ni hasard ; les tuiles voisines
 * ne servent qu'au sol et aux raccords.
 */
import { pointsDe } from "./controleTuile.ts";
import { cleDirection, type Destination } from "../panneauxPays.ts";
import { ALLURE_LIBRE, REGLES, SANS_LIMITE, type Pays } from "./pays.ts";
import { habiller } from "./architecture.ts";
import { MarquesNettes } from "./marquesNettes.ts";
import { habillerGarages, type IdEnseigne } from "../../enseignes.ts";
import type { Garage } from "../../garage.ts";
import type { PointRelais } from "../../livraisons.ts";
import { borne, lisse, melange } from "../../physique/maths.ts";
import type { Station } from "../../stations.ts";
import { versDegres } from "./projection.ts";
import { Tunnels } from "./tunnels.ts";
import { DEMI_TERRE_PLEIN, VOIE_ACCES_MIN, voiesParSens } from "../largeurs.ts";
import { type GareLue, poserPeages } from "./peages.ts";
import { codes, SURFACES, TAILLE_TUILE, type IndexReel, type TuileReelle } from "./tuile.ts";
import type { BatimentMonde, Biome, DonneesMonde, NoeudMonde, PointRoute, TronconRoute } from "../types.ts";

/** La conversion appelle « Autoroute » toute voie de premier rang. Ce mot reste aux numéros d'autoroute ; le reste est une voie rapide (B 258, N 104, bretelle sans numéro). */
export const nomRoute = (n: string) => n.replace(/^Autoroute(?= [^AEM]| [AEM][^ \d]|$)/, "Voie rapide");
export interface EauReelle { cle?: string; contour: [number, number][]; y: number; x0: number; x1: number; z0: number; z1: number }
/** Ce qu'un lieu réel ajoute au contrat commun ; sa présence règle aussi le terrain fin et les raccords serrés. */
export interface ComplementExplo {
  sources: string[]; centre: { x: number; z: number; nom: string };
  eaux: EauReelle[];
  /** Altitude de l'eau sous (x, z), ou null à terre. */
  niveauEau(x: number, z: number): number | null;
  zoneEn(x: number, z: number): string;
  couleurSol(x: number, z: number): [number, number, number];
  dansBatiment(x: number, z: number, marge: number): boolean;
  /** Tunnels de la tuile et de ses bords. */
  tunnels?: Tunnels;
}
const tirer = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123; return s - Math.floor(s); };
const DEMI_TP = DEMI_TERRE_PLEIN, AIRES = [{ prof: 12.5, plat: 22, biseau: 12, dec: 7.5 }, { prof: 11.4, plat: 20, biseau: 12, dec: 8 }, { prof: 5.6, plat: 12, biseau: 7, dec: 3.4 }];
const CULTURES: [number, number, number][] = [[0.20, 0.35, 0.085], [0.25, 0.40, 0.10], [0.27, 0.19, 0.11], [0.29, 0.31, 0.12], [0.16, 0.30, 0.07], [0.23, 0.36, 0.09], [0.21, 0.38, 0.11]];

/** Pays de brique : plaine du Nord, Flandres, Pays-Bas, Angleterre, nord de l'Allemagne ; et Toulousain, plus discret. Centre (degrés), demi-axes, part des maisons. Ailleurs, une façade sur douze. */
const PAYS_BRIQUE = [[50.55, 3.1, 0.95, 1.9, 0.6], [52.2, 5.2, 1.5, 2.2, 0.6], [52.6, -1.2, 2.2, 2.6, 0.6], [53.2, 9, 1.4, 3, 0.55], [43.6, 1.45, 0.45, 0.7, 0.35]];
/** Part des maisons en brique apparente à un endroit ; elle baisse doucement jusqu'aux bords de chaque pays. */
export function partBrique(lat: number, lon: number): number {
  let m = 0.08; for (const [a, o, da, d, p] of PAYS_BRIQUE) { const r = Math.hypot((lat - a) / da, (lon - o) / d); m = Math.max(m, p * Math.min(1, Math.max(0, (1.25 - r) / 0.5))); } return m;
}

/** `cible` : la seule tuile construite, les huit autour ne servant qu'au sol et aux raccords. */
export function* etapesDonnees(index: IndexReel, tuiles: ReadonlyMap<string, TuileReelle>, cible?: string): Generator<void, DonneesMonde> {
  const { origine } = index, coin = (cle: string) => { const [e, n] = cle.split("_").map(Number); return { x: e * TAILLE_TUILE - origine.e, z: origine.n - (n + 1) * TAILLE_TUILE }; };
  // ----- Relief et occupation du sol, par tuile -----
  const PAS = 20, NB = TAILLE_TUILE / PAS + 1, CASES = 100, C = TAILLE_TUILE / CASES;
  const xs = index.tuiles.map((k) => coin(k)), xMin = Math.min(...xs.map((c) => c.x)), zMin = Math.min(...xs.map((c) => c.z)), cote = index.cote;
  const cartesH: (Float32Array | undefined)[] = [], cartesS: (Uint8Array | undefined)[] = []; let repli = 0, nbH = 0;
  for (const [cle, t] of tuiles) {
    const o = coin(cle), k = Math.round((o.z - zMin) / TAILLE_TUILE) * cote + Math.round((o.x - xMin) / TAILLE_TUILE), h = new Float32Array(NB * NB), s = new Uint8Array(CASES * CASES);
    let v = 0; t.h.forEach((d, i) => { v += d; h[i] = v / 20; repli += v / 20; nbH++; }); let i = 0; for (const m of t.sol.matchAll(/(\d*)([a-z])/g)) { const n = Number(m[1] || 1); s.fill(m[2].charCodeAt(0) - 97, i, i + n); i += n; }
    cartesH[k] = h; cartesS[k] = s; yield;
  }
  repli /= nbH || 1;
  // En zone glissante, les tirages (teintes, arbres, parcelles) suivent les coordonnées réelles : le même lieu se ressemble d'où qu'on arrive.
  const gx = cible ? origine.e % 100_000 : 0, gz = cible ? -(origine.n % 100_000) : 0, hash = (x: number, z: number) => tirer(x, z), H = (x: number, z: number) => tirer(x + gx, z + gz), oC = cible ? coin(cible) : null;
  const pres = (p: { x: number; z: number }, m: number) => !oC || (p.x > oC.x - m && p.x < oC.x + TAILLE_TUILE + m && p.z > oC.z - m && p.z < oC.z + TAILLE_TUILE + m);
  const D = cote * TAILLE_TUILE;
  const reliefBrut = (x: number, z: number) => {
    const u = borne(x - xMin, 0, D - 0.01), w = borne(z - zMin, 0, D - 0.01), i = Math.floor(u / TAILLE_TUILE), j = Math.floor(w / TAILLE_TUILE), h = cartesH[j * cote + i]; if (!h) return repli;
    const fx = (u - i * TAILLE_TUILE) / PAS, fz = (w - j * TAILLE_TUILE) / PAS, a = Math.min(NB - 2, Math.floor(fx)), b = Math.min(NB - 2, Math.floor(fz)), k = b * NB + a;
    return melange(melange(h[k], h[k + 1], fx - a), melange(h[k + NB], h[k + NB + 1], fx - a), fz - b);
  };
  const codeSol = (x: number, z: number): number => { const u = x - xMin, w = z - zMin; if (u < 0 || w < 0 || u >= D || w >= D) return codes.champ; const i = Math.floor(u / TAILLE_TUILE), j = Math.floor(w / TAILLE_TUILE), s = cartesS[j * cote + i]; return s ? s[Math.floor((w - j * TAILLE_TUILE) / C) * CASES + Math.floor((u - i * TAILLE_TUILE) / C)] : codes.champ; };

  // ----- Eaux -----
  const eaux: EauReelle[] = [], grilleEau = new Map<number, EauReelle[]>(), cleEau = (x: number, z: number) => (Math.floor(x / 50) + 2000) * 5000 + Math.floor(z / 50) + 2000;
  for (const [cle, t] of tuiles) { const o = coin(cle); for (const [y, ...r] of t.eaux) { const contour: [number, number][] = []; for (let i = 0; i < r.length; i += 2) contour.push([o.x + r[i] / 10, o.z + r[i + 1] / 10]); const X = contour.map((p) => p[0]), Z = contour.map((p) => p[1]), e: EauReelle = { cle, contour, y: y / 100, x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z) }; eaux.push(e); for (let x = Math.floor(e.x0 / 50) * 50; x <= e.x1; x += 50) for (let z = Math.floor(e.z0 / 50) * 50; z <= e.z1; z += 50) { const k = cleEau(x + 1, z + 1), l = grilleEau.get(k); if (l) l.push(e); else grilleEau.set(k, [e]); } } }
  const niveauEau = (x: number, z: number): number | null => {
    for (const e of grilleEau.get(cleEau(x, z)) ?? []) { if (x < e.x0 || x > e.x1 || z < e.z0 || z > e.z1) continue; let d = false; const r = e.contour; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > z !== r[j][1] > z && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; if (d) return e.y - 0.45; }
    return null;
  };
  // Un tunnel à fleur de sol reste couvert : le terrain monte doucement jusqu'au-dessus de sa dalle.
  let tunnels: Tunnels | null = null;
  const hauteurNaturelle = (x: number, z: number) => { const e = niveauEau(x, z), h = e === null ? reliefBrut(x, z) : e - 1.4; return tunnels ? Math.max(h, tunnels.dessus(x, z)) : h; };

  // ----- Nœuds et routes -----
  const noeuds: NoeudMonde[] = [], rang = new Map<string, number>(), nbBras = new Map<number, number>();
  for (const [cle, t] of tuiles) { const o = coin(cle); for (const [id, x, z, y, r, anneau, feux, nom, bras, px, pz] of t.noeuds) {
    if (noeuds.length % 100 === 99) yield; if (rang.has(id)) continue; // couture décrite des deux côtés
    const i = noeuds.length, nd: NoeudMonde = { id: i, x: o.x + x / 100, z: o.z + z / 100, y: y / 100, nom: t.noms[nom], rayon: r / 10, ...((px || pz) && { pente: [(px ?? 0) / 1e4, (pz ?? 0) / 1e4] as [number, number] }), ...(oC && { cle: id, voisin: cle !== cible, bras }) }; rang.set(id, i); nbBras.set(i, bras);
    if (anneau) { const m = anneau / 10; nd.giratoire = { rIlot: Math.max(3, m - 3.6), rExt: Math.max(m + 3.8, 10) }; } else if (bras < 3 || !r) { nd.voie = "passage"; nd.rayon = bras === 1 && (oC || Math.max(Math.abs(nd.x), Math.abs(nd.z)) < D / 2 - 5) ? 7 : 0; }
    if (feux) nd.feux = { decalage: oC ? Math.floor(H(nd.x, nd.z) * 42) : (i * 11.3) % 42, groupes: {} }; noeuds.push(nd);
  } }
  /** La limitation qu'un panneau sait montrer, la plus proche de celle relevée. */
  const affichable = (v: number, pays?: Pays) => REGLES[pays ?? "FR"].panneaux.reduce((a, b) => (Math.abs(b - v) <= Math.abs(a - v) ? b : a));
  type Morceau = { cle: string; r: TuileReelle["routes"][number]; t: TuileReelle; x: number; z: number };
  const morceaux = new Map<string, Morceau[]>(); for (const [cle, t] of tuiles) { const o = coin(cle); for (const r of t.routes) { const l = morceaux.get(r[0]), m = { cle, r, t, ...o }; if (l) l.push(m); else morceaux.set(r[0], [m]); } }
  yield;
  // Une bretelle longe l'autoroute sur une centaine de mètres : pas de dévers tant que leurs deux chaussées se touchent.
  const plat = (k: number | undefined) => { const nd = noeuds[k ?? -1]; return !nd ? 0 : nd.voie && !nd.rayon && (nbBras.get(k!) ?? 0) > 2 ? 110 : nd.rayon ?? 0; };
  const routes: TronconRoute[] = []; let tour = 0;
  // ----- Gares de péage des neuf tuiles : une plateforme peut commencer loin de sa barrière -----
  const gares: GareLue[] = []; for (const [cle, t] of tuiles) { const o = coin(cle); for (const [x, z, cap, avant, arriere, large, ...passages] of t.peages ?? []) { const g = { cle: `${cle}-${x}-${z}`, x: o.x + x / 100, z: o.z + z / 100, ux: Math.sin(cap / 1e4), uz: -Math.cos(cap / 1e4), avant: avant / 10, arriere: arriere / 10, large: large / 10, passages: passages.map((d) => d / 10) }; if (!gares.some((q) => Math.hypot(q.x - g.x, q.z - g.z) < 60)) gares.push(g); } } gares.sort((a, b) => (a.cle < b.cle ? -1 : 1));
  const presGare = (q: { x: number; z: number }) => gares.some((g) => Math.abs(q.x - g.x) < 620 && Math.abs(q.z - g.z) < 620), lointaines = new Set<TronconRoute>();
  // Largeur qui change d'un tronçon au suivant, sans carrefour : le plus étroit s'élargit peu à peu jusqu'à l'autre. Lu sur les tuiles entières, donc pareil des deux côtés d'une limite.
  const arrivees = new Map<string, { id: string; l: number; genre: number }[]>(); for (const [id, l] of morceaux) { const r = l[0].r, tp = (r[7] & 2) !== 0, genre = tp ? 2 : r[7] & 1 ? 1 : 0; for (const k of [r[1], r[2]]) { const q = { id, l: r[5] / 10 + (tp ? 2.7 : 0), genre }, a = arrivees.get(k); if (a) a.push(q); else arrivees.set(k, [q]); } }
  const sansPlateau = new Set<string>(); for (const t of tuiles.values()) for (const n of t.noeuds) if (!n[4]) sansPlateau.add(n[0]);
  /** Ce qui manque de chaque côté de `id` au droit du nœud `k`, m. */
  const marche = (id: string, k: string, large: number, genre: number) => {
    if (!sansPlateau.has(k)) return 0; const l = (arrivees.get(k) ?? []).filter((q) => q.id !== id), tp = l.filter((q) => q.genre === 2), meme = l.filter((q) => q.genre === genre);
    if (genre === 1 && tp.length === 1) return Math.max(0, (tp[0].l / 2 - DEMI_TP - large) / 2); // une chaussée seule prolonge la moitié de la voie rapide
    return (genre !== 1 && l.length === 1 && l[0].genre !== 1) ? Math.max(0, (l[0].l - large) / 2) : meme.length === 1 && (genre === 2 || l.length === 1) ? Math.max(0, (meme[0].l - large) / 2) : 0;
  };
  // Voies de décélération et d'insertion : chaque bretelle en demande une, à droite de la chaussée qu'elle quitte ou rejoint, sur un ou plusieurs tronçons de suite. Lu sur les tuiles entières, donc pareil des deux côtés d'une limite.
  const acces = new Map<string, { debut: boolean; de: number; long: number; plein: number; c: number }[]>(), lus = new Map<string, { p: number[][]; L: number; entier: boolean }>();
  const lireRaw = (id: string) => { let g = lus.get(id); if (!g) { const l = morceaux.get(id)!.slice().sort((a, b) => a.r[3] - b.r[3]), p: number[][] = []; for (const m of l) { const q = m.r[14]; let x = q[0], z = q[1], vx = 0, vz = 0; p.push([m.x + x / 100, m.z + z / 100]); for (let i = 3; i < q.length; i += 3) { x += vx += q[i]; z += vz += q[i + 1]; p.push([m.x + x / 100, m.z + z / 100]); } } let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); lus.set(id, (g = { p, L, entier: l.length === l[0].r[4] })); } return g; };
  for (const [id, l] of morceaux) { const r = l[0].r; if (!(r[7] & 1)) continue; for (const part of [true, false]) {
    const k = part ? r[1] : r[2], tp = (arrivees.get(k) ?? []).filter((q) => q.genre === 2); if (!sansPlateau.has(k) || tp.length !== 2 || tp[0].id === tp[1].id) continue; const gr = lireRaw(id); if (!gr.entier) continue; const b = part ? gr.p[0] : gr.p[gr.p.length - 1];
    for (const t of tp) { const m0 = morceaux.get(t.id)![0].r, g = lireRaw(t.id); if (!g.entier) continue; const debut = m0[1] === k, n = g.p.length, u = debut ? g.p[0] : g.p[n - 1], v = debut ? g.p[1] : g.p[n - 2], s = debut ? 1 : -1, le = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1, d = (-(b[0] - u[0]) * (v[1] - u[1]) + (b[1] - u[1]) * (v[0] - u[0])) * s / le, c = debut === part ? -1 : 1, rive = DEMI_TP + 3.5 * Math.max(2, m0[6] >> 1); if (d * c < rive || d * c > rive + 4) continue;
      // La voie remonte la file, tronçon après tronçon, tant que la chaussée reste au sol.
      const file: { id: string; debut: boolean; de: number; c: number }[] = [], plein = m0[8] >= 110 ? 130 : m0[8] >= 90 ? 100 : 70; let long = 0, q = { id: t.id, debut, c }, ici = k; while (long < plein * 1.45 && !file.some((f) => f.id === q.id)) { const o = morceaux.get(q.id)![0].r, w = lireRaw(q.id); if (o[10] || !w.entier) break; file.push({ ...q, de: long }); long += w.L; ici = q.debut ? o[2] : o[1]; const a = (arrivees.get(ici) ?? []).filter((x) => x.genre === 2), suite = a.find((x) => x.id !== q.id); if (!sansPlateau.has(ici) || a.length !== 2 || !suite) break; const dd = morceaux.get(suite.id)![0].r[1] === ici; q = { id: suite.id, debut: dd, c: dd === q.debut ? q.c : -q.c }; }
      if (long < VOIE_ACCES_MIN) continue; for (const f of file) { const a = acces.get(f.id), e = { ...f, long: Math.min(long, plein * 1.45), plein }; if (a) a.push(e); else acces.set(f.id, [e]); } } } }
  const accoler = (r: TronconRoute, id: string) => {
    const l = acces.get(id); if (!l || !r.terrePlein || r.niveau) return; const P = r.points, n = P.length, L = P[n - 1].s, sur = Math.max(0.5, r.terrePlein.demi + 3.5 * voiesParSens(r) + 4.2 - r.largeur / 2);
    for (const q of l) { const cle = q.c > 0 ? "surLargeurD" : "surLargeurG", tab = Float32Array.from(r[cle] ?? new Float32Array(n)), biseau = (q.long * 0.45) / 1.45; P.forEach((v, i) => { tab[i] = Math.max(tab[i], sur * Math.min(1, Math.max(0, (q.long - q.de - (q.debut ? v.s : L - v.s)) / biseau))); }); r[cle] = tab; r.voieAcces = sur; }
  };
  // Un pont ne s'évase pas : il prend d'un bout à l'autre la largeur de la chaussée la plus large qu'il prolonge (3,5 m de plus au maximum).
  const ponts = new Map<string, number>(); for (let t = 0; t < 2; t++) for (const [id, l] of morceaux) { const r = l[0].r; if (r[10] <= 0) continue; const tp = (r[7] & 2) !== 0, large = r[5] / 10 + (tp ? 2.7 : 0) + (ponts.get(id) ?? 0), g = tp ? 2 : r[7] & 1, e = Math.min(3.5 - (ponts.get(id) ?? 0), 2 * Math.max(marche(id, r[1], large, g), marche(id, r[2], large, g))); if (e < 0.2) continue; ponts.set(id, (ponts.get(id) ?? 0) + e); for (const k of [r[1], r[2]]) for (const q of arrivees.get(k) ?? []) if (q.id === id) q.l += e; }
  const evaser = (r: TronconRoute, a: number, b: number, rapide: boolean) => {
    if (Math.max(a, b) < 0.1) return; const n = r.points.length, L = r.points[n - 1].s, D = new Float32Array(n), long = (e: number) => Math.min(L, Math.max(rapide ? 60 : 15, e * (rapide ? 30 : 12)));
    r.points.forEach((p, i) => { D[i] = Math.max(a * (1 - p.s / long(a || 1)), b * (1 - (L - p.s) / long(b || 1)), 0); }); r.surLargeurD = D; r.surLargeurG = Float32Array.from(D);
  };
  for (const [id, l] of morceaux) {
    if (++tour % 6 === 0) yield;
    l.sort((a, b) => a.r[3] - b.r[3]);
    // Suites de morceaux présents : la route entière si toutes ses tuiles sont là.
    for (let d = 0; d < l.length; ) {
      let f = d; while (f + 1 < l.length && l[f + 1].r[3] === l[f].r[3] + 1) f++;
      const pts: PointRoute[] = []; for (let k = d; k <= f; k++) { let x = 0, y = 0, z = 0, vx = 0, vz = 0, vy = 0; const p = l[k].r[14]; for (let i = 0; i < p.length; i += 3) { if (i) { x += vx += p[i]; z += vz += p[i + 1]; y += vy += p[i + 2]; } else { x = p[0]; z = p[1]; y = p[2]; } if (k > d && i === 0) continue; pts.push({ x: l[k].x + x / 100, z: l[k].z + z / 100, y: y / 100, tx: 0, tz: -1, courbure: 0, devers: 0, s: 0 }); } }
      const [, a, b, , nb, larg, voies, drap, vmax, surf, niveau, importance, nom, lieu] = l[d].r, debut = l[d].r[3] === 0, fin = l[f].r[3] === nb - 1, ville = id.startsWith("ville"), tp = (drap & 2) !== 0;
      const route: TronconRoute = { id: debut && fin ? id : `${id}#${l[d].r[3]}`, nom: nomRoute(l[d].t.noms[nom]), zone: l[d].t.noms[lieu], points: pts, largeur: larg / 10 + (tp ? 2.7 : 0) + (ponts.get(id) ?? 0), voies, sensUnique: (drap & 1) !== 0, vitesseMax: vmax, affichee: affichable(vmax), surface: SURFACES[surf], niveau, importance, noeudDepart: debut ? rang.get(a) : undefined, noeudArrivee: fin ? rang.get(b) : undefined };
      if (tp) route.terrePlein = { demi: DEMI_TP, coupures: [] };
      const pays = l[d].t.pays; if (pays) {
        // Même valeur partout : panneaux, compteur, circulation, régulateur et police lisent `limites.ts`. Une petite route étroite se prend moins vite que la loi ne le permet.
        route.pays = pays; if (vmax === SANS_LIMITE) { route.libre = true; delete route.affichee; } else route.affichee = affichable(vmax, pays);
        const L = pts.reduce((s, q, i) => s + (i ? Math.hypot(q.x - pts[i - 1].x, q.z - pts[i - 1].z) : 0), 0); route.vitesseMax = Math.min(vmax === SANS_LIMITE ? ALLURE_LIBRE : route.affichee!, ville || tp || importance <= 2 ? 999 : route.largeur < 4.6 ? 60 : route.largeur < 5.6 ? 80 : 999);
        // Rue dont un bout sort de la localité (la limite y remonte) : seul le passage bâti en fait partie.
        if (ville && (route.affichee ?? 999) <= 70) route.agglo = route.zone.split(" – ")[0];
        let de = 0; for (let k = d; k <= f; k++) { const t = l[k].t, p = pointsDe(l[k].r); for (const [id0, rg, s0, s1, v, nom] of t.passages ?? []) if (id0 === id && rg === l[k].r[3]) (route.approches ??= []).push({ s0: de + s0, s1: Math.min(L, de + s1 + 1), limite: affichable(v, pays), ...(nom >= 0 && !route.agglo && { nom: t.noms[nom] }) }); for (let i = 1; i < p.length; i++) de += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); }
      }
      if (oC && l[d].cle !== cible) { const ici = pts.some((q) => pres(q, 60)); if (!ici && !pts.some(presGare)) { d = f + 1; continue; } route.voisine = true; if (!ici) lointaines.add(route); }
      if (pts.length >= 3) { deriver(route, ville, plat(route.noeudDepart), plat(route.noeudArrivee)); const g = tp ? 2 : drap & 1; if (!route.niveau) evaser(route, debut ? marche(id, a, route.largeur, g) : 0, fin ? marche(id, b, route.largeur, g) : 0, importance === 1 || tp); if (debut && fin) accoler(route, id); routes.push(route); }
      d = f + 1;
    }
  }
  // Une route coupée en deux tronçons garde un seul cap au raccord : sans cela les trajectoires, décalées dans leur file, y font un petit saut.
  const bouts = new Map<number, [TronconRoute, PointRoute, number][]>(); for (const r of routes) for (const [n, p, c] of [[r.noeudDepart, r.points[0], 1], [r.noeudArrivee, r.points[r.points.length - 1], -1]] as const) if (n !== undefined && !noeuds[n]?.rayon) { const l = bouts.get(n); if (l) l.push([r, p, c]); else bouts.set(n, [[r, p, c]]); }
  for (const l of bouts.values()) for (const g of [0, 1, 2]) { const q = l.filter(([r]) => (r.terrePlein ? 2 : r.sensUnique ? 1 : 0) === g); if (q.length !== 2) continue; const [[, a, ca], [, b, cb]] = q, k = -ca * cb, x = a.tx + b.tx * k, z = a.tz + b.tz * k, n = Math.hypot(x, z); if (a.tx * b.tx * k + a.tz * b.tz * k < 0.94) continue; a.tx = x / n; a.tz = z / n; b.tx = a.tx * k; b.tz = a.tz * k; }
  accorderBretelles(routes, noeuds); inclinerCarrefours(routes, noeuds, nbBras);
  const peages = gares.length ? poserPeages(gares, routes, noeuds).filter((g) => !cible || g.cle.startsWith(`${cible}-`)) : []; if (lointaines.size) { const l = routes.filter((r) => !lointaines.has(r)); routes.length = 0; for (const r of l) routes.push(r); }
  if (oC) { // carrefours utiles seulement, renumérotés
    const garde = noeuds.map(() => -1); let nb = 0; for (const r of routes) for (const n of [r.noeudDepart, r.noeudArrivee]) if (n !== undefined && garde[n] < 0) garde[n] = nb++;
    const l: NoeudMonde[] = []; noeuds.forEach((n, i) => { if (garde[i] >= 0) { n.id = garde[i]; l[n.id] = n; } }); noeuds.length = 0; noeuds.push(...l);
    for (const r of routes) { if (r.noeudDepart !== undefined) r.noeudDepart = garde[r.noeudDepart]; if (r.noeudArrivee !== undefined) r.noeudArrivee = garde[r.noeudArrivee]; }
  }
  yield; const incidentes: TronconRoute[][] = noeuds.map(() => []); for (const r of routes) for (const n of [r.noeudDepart, r.noeudArrivee]) if (n !== undefined) incidentes[n].push(r);
  // Pleine voie : la grande route traverse le nœud sans plateau ; ce qui s'en détache ou la rejoint est une bretelle.
  for (const nd of noeuds) if (nd.voie && incidentes[nd.id].length > 2 && incidentes[nd.id].some((r) => r.terrePlein || (r.importance === 1 && r.sensUnique && r.voies >= 2))) for (const r of incidentes[nd.id]) if (r.sensUnique && !(r.importance === 1 && r.voies >= 2 && r.largeur >= 6)) { const part = r.noeudDepart === nd.id; if (part || nd.voie !== "divergence") nd.voie = part ? "divergence" : "insertion"; if (part || !r.bretelle) r.bretelle = part ? "sortie" : "entree"; }
  for (const r of routes) if (r.niveau > 0) { const c = (n: number | undefined) => (n !== undefined && incidentes[n].length > 2 ? noeuds[n].rayon ?? 0 : 0), a = c(r.noeudDepart), b = c(r.noeudArrivee); if (a || b) r.parapet = { s0: a, s1: r.points[r.points.length - 1].s - b }; }
  yield; if (routes.some((r) => r.niveau > 0)) { const m = new MarquesNettes(routes); for (const r of routes) if (r.niveau > 0) m.ouvrirParapets(r); }
  if (routes.some((r) => r.niveau < 0)) tunnels = new Tunnels(routes);
  // Feux : les deux bras les plus alignés passent ensemble, les autres après.
  for (const nd of noeuds) if (nd.feux) {
    const bras = incidentes[nd.id].map((r) => { const l = r.points, i = Math.min(l.length - 1, Math.max(1, Math.round((25 / l[l.length - 1].s) * (l.length - 1)))), p = r.noeudDepart === nd.id ? l[i] : l[l.length - 1 - i]; return { id: r.id, cap: Math.atan2(p.x - nd.x, nd.z - p.z) }; });
    let axe = 0, pire = 2; for (const a of bras) for (const b of bras) { const c = Math.cos(a.cap - b.cap); if (c < pire) { pire = c; axe = a.cap; } }
    nd.feux.groupes = Object.fromEntries(bras.map((b) => [b.id, Math.abs(Math.cos(b.cap - axe)) > 0.7 ? 0 : 1]));
  }

  yield;
  // ----- Bâtiments -----
  const batiments: BatimentMonde[] = [], grilleBat = new Map<number, BatimentMonde[]>(), cleBat = (x: number, z: number) => (Math.floor(x / 40) + 2000) * 5000 + Math.floor(z / 40) + 2000;
    for (const [cle, t] of tuiles) { if (cible && cle !== cible) continue; const o = coin(cle), b = t.bat; const [lon, lat] = versDegres(origine.e + o.x + TAILLE_TUILE / 2, origine.n - o.z - TAILLE_TUILE / 2), brique = partBrique(lat, lon); for (let i = 0; i < b.length; i += 7) {
    if (i % 700 === 0) yield;
    const x = o.x + b[i] / 10, z = o.z + b[i + 1] / 10, s = b[i + 6], dense = codeSol(x, z) === codes.dense;
    const archi = habiller({ lat, lon, alt: reliefBrut(x, z), usage: s === 2 ? "activite" : dense ? "ville" : "village", x: x + gx, z: z + gz, genre: s, brique, taille: [b[i + 3] / 10, b[i + 4] / 10, b[i + 5] / 10] });
    const q: BatimentMonde = { x, z, cap: (b[i + 2] * Math.PI) / 180, largeur: b[i + 3] / 10, profondeur: b[i + 4] / 10, hauteur: b[i + 5] / 10, ilot: 0, style: s === 1 ? "immeuble" : s === 2 ? "hangar" : s === 3 || s === 4 ? "clocher" : "maison", mur: archi.mur, toit: archi.toit, archi };
    batiments.push(q); const r = Math.hypot(q.largeur, q.profondeur) / 2; for (let a = Math.floor((x - r) / 40); a <= Math.floor((x + r) / 40); a++) for (let c = Math.floor((z - r) / 40); c <= Math.floor((z + r) / 40); c++) { const k = (a + 2000) * 5000 + c + 2000, l = grilleBat.get(k); if (l) l.push(q); else grilleBat.set(k, [q]); }
  } }
  // La plateforme d'un péage remplace les bâtiments relevés dessus : l'auvent et les cabines sont dessinés à part.
  const elargies = routes.filter((r) => r.peage); if (elargies.length) for (let i = batiments.length - 1; i >= 0; i--) { const b = batiments[i], R = Math.hypot(b.largeur, b.profondeur) / 2; if (!elargies.some((r) => r.points.some((p, k) => { const dx = b.x - p.x, dz = b.z - p.z, a = dx * p.tx + dz * p.tz, d = -dx * p.tz + dz * p.tx, w = r.largeur / 2 + ((d > 0 ? r.surLargeurD : r.surLargeurG)?.[k] ?? 0); return Math.abs(a) < R + 3 && Math.abs(d) < w + R * 0.8 + 1; }))) continue; batiments.splice(i, 1); for (const l of grilleBat.values()) { const j = l.indexOf(b); if (j >= 0) l.splice(j, 1); } }
  const dansBatiment = (x: number, z: number, marge: number) => { for (const b of grilleBat.get(cleBat(x, z)) ?? []) { const c = Math.cos(b.cap), s = Math.sin(b.cap), dx = x - b.x, dz = z - b.z; if (Math.abs(dx * c + dz * s) < b.largeur / 2 + marge && Math.abs(-dx * s + dz * c) < b.profondeur / 2 + marge) return true; } return false; };

  // ----- Stations, garages, relais : aire revêtue d'un seul côté de la chaussée -----
  const stations: Station[] = [], garages: Garage[] = [], relais: PointRelais[] = [], parId = new Map(routes.map((r) => [r.id, r])), aires: { x: number; z: number; r: number }[] = [];
  for (const [cle, t] of tuiles) if (!cible || cle === cible) t.services.forEach(([genre, idR, i, cote2, nom, extra], n) => {
    const r = parId.get(idR), p = r?.points[i]; if (!r || !p) return; const q = r.peage; if (q && Math.abs(p.s - q.s) < q.plat + Math.max(q.avant, q.apres, q.gauche?.avant ?? 0, q.gauche?.apres ?? 0) + 25) return; // jamais sur une plateforme de péage
    const a = AIRES[genre], nb = r.points.length, cleS = cote2 > 0 ? "surLargeurD" : "surLargeurG", tab = new Float32Array(nb), stab = new Uint8Array(nb);
    for (let k = 0; k < nb; k++) { const e = a.prof * (1 - lisse(a.plat / 2, a.plat / 2 + a.biseau, Math.abs(r.points[k].s - p.s))); tab[k] = r[cleS]?.[k] ?? 0; if (e > 0) { tab[k] = e; stab[k] = genre === 2 ? 1 : 0; } }
    r[cleS] = tab; r.surLargeurStabilisee = stab;
    const dec = r.largeur / 2 + a.dec, x = p.x - p.tz * dec * cote2, z = p.z + p.tx * dec * cote2, avant = Math.atan2(p.tx, -p.tz), cap = cote2 > 0 ? avant : avant + Math.PI, id = `${["st", "gar", "rel"][genre]}-${cle}-${n}`; aires.push({ x, z, r: genre === 2 ? 11 : 20 });
    if (genre === 0) stations.push({ id, nom, x, z, cap: avant, marque: "Relais", prixEssence: Number(extra) || 1.86, prise: true });
    else if (genre === 1) garages.push({ id, nom, x, z, cap, propre: extra as IdEnseigne, lieu: nom.replace(/^Garage BD /, ""), specialite: extra === "moto" ? "Motos toutes marques" : "Toutes marques" });
    else relais.push({ id, nom, zone: r.zone, x, z, cap, difficulte: Number(extra) || 1 });
  });
  habillerGarages(garages, false);

  // ----- Arbres : semés selon l'occupation du sol, hors chaussées, trottoirs, bâtiments et aires -----
  const M = 4, xA = oC?.x ?? xMin, zA = oC?.z ?? zMin, DA = oC ? TAILLE_TUILE : D, nm = Math.ceil(DA / M), masque = new Uint8Array(nm * nm);
  tour = 0; for (const r of routes) { if (++tour % 20 === 0) yield; if (r.niveau < 0) continue; const R = r.largeur / 2 + (r.id.startsWith("ville") ? 3.4 : 3.2), k = Math.ceil(R / M); for (const p of r.points) { const i = Math.floor((p.x - xA) / M), j = Math.floor((p.z - zA) / M); for (let a = -k; a <= k; a++) for (let b = -k; b <= k; b++) if (i + a >= 0 && j + b >= 0 && i + a < nm && j + b < nm && Math.hypot(xA + (i + a + 0.5) * M - p.x, zA + (j + b + 0.5) * M - p.z) < R + 2) masque[(j + b) * nm + i + a] = 1; } }
  const arbres: { x: number; z: number; e: number }[] = [], CHANCE = [0.0008, 0.035, 0.012, 0.3, 0.3, 0];
  for (let j = 0; j < DA / C; j++) { if (j % 2 === 0) yield; for (let i = 0; i < DA / C; i++) {
    const cx = xA + i * C, cz = zA + j * C, code = codeSol(cx + 5, cz + 5), h = hash((cx + gx) * 0.37, (cz + gz) * 0.71); if (h > CHANCE[code]) continue;
    const x = cx + hash(cz + gz, cx + gx) * C, z = cz + H(cx + 9, cz) * C; if (masque[Math.min(nm - 1, Math.floor((z - zA) / M)) * nm + Math.min(nm - 1, Math.floor((x - xA) / M))] || dansBatiment(x, z, 2.2) || niveauEau(x, z) !== null || noeuds.some((n) => Math.abs(n.x - x) < 30 && Math.hypot(n.x - x, n.z - z) < (n.rayon ?? 0) + 2) || aires.some((a) => Math.hypot(a.x - x, a.z - z) < a.r)) continue;
    arbres.push({ x, z, e: (code === codes.bois ? 1.25 : code === codes.haie ? 0.85 : 0.8) + H(x, z) * 0.6 });
  } }

  // ----- Ambiance -----
  const lieux = oC ? [...tuiles].flatMap(([k, t]) => { const o = coin(k); return (t.lieux ?? []).map(([nom, x, z, rang]) => ({ nom, x: o.x + x, z: o.z + z, rang })); }) : index.lieux, zoneEn = (x: number, z: number) => { let n = index.nom, v = Infinity; for (const l of lieux) { const d = Math.hypot(l.x - x, l.z - z) * (l.nom === index.nom ? 0.6 : 1); if (l.rang === 1 && d < v) { v = d; n = l.nom; } } return n; };
  const PARCELLE = 190, couleurChamp = (x: number, z: number) => { // parcelles : pavage de Voronoï étiré
    x += gx; z += gz; const u = (x * 0.94 + z * 0.34) / PARCELLE, w = (z * 0.94 - x * 0.34) / (PARCELLE * 1.7), i = Math.floor(u), j = Math.floor(w); let d = Infinity, k = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const q = Math.abs(i + a + hash(i + a, j + b) - u) + Math.abs(j + b + hash(j + b, i + a) - w); if (q < d) { d = q; k = hash(i + a + 0.5, j + b + 0.5); } } return CULTURES[Math.floor(k * CULTURES.length)]; };
  const couleurSol = (x: number, z: number): [number, number, number] => { const c = codeSol(x, z), v = (hash(Math.round((x + gx) / 5), Math.round((z + gz) / 5)) - 0.5) * 0.03, b: readonly number[] = c === codes.champ ? couleurChamp(x, z) : c === codes.jardin ? [0.20, 0.36, 0.09] : c === codes.dense ? [0.36, 0.34, 0.30] : c === codes.eau ? [0.12, 0.14, 0.09] : [0.12, 0.22, 0.06]; return [b[0] + v, b[1] + v, b[2] + v]; };
  const lireBiome = (x: number, z: number): Biome => { const c = codeSol(x, z); return c === codes.eau ? "mer" : c === codes.bois || c === codes.haie ? "foret" : "plaine"; };
  const c0 = (oC ? lieux.filter((l) => l.rang === 1).sort((a, b) => Math.hypot(a.x - oC.x - 500, a.z - oC.z - 500) - Math.hypot(b.x - oC.x - 500, b.z - oC.z - 500))[0] : lieux.find((l) => l.nom === index.nom)) ?? { x: 0, z: 0 };
  const directions = new Map<string, Destination[]>(), rangN = new Map(routes.flatMap((r) => { const q = morceaux.get(r.id.split("#")[0])?.[0].r; return q ? [[q[1], r.noeudDepart] as const, [q[2], r.noeudArrivee] as const].filter((u) => u[1] !== undefined) : []; }));
  for (const t of tuiles.values()) for (const [n, route, ...l] of t.directions ?? []) { const k = rangN.get(n); if (k !== undefined) directions.set(cleDirection(k, route), Array.from({ length: l.length >> 1 }, (_, i) => ({ nom: t.noms[l[2 * i] as number], m: (l[2 * i + 1] as number) * 100 }))); }
  const explo: ComplementExplo = { sources: index.sources, centre: { x: c0.x, z: c0.z, nom: ("nom" in c0 && c0.nom) || index.nom }, eaux: oC ? eaux.filter((e) => e.cle === cible) : eaux, niveauEau, zoneEn, couleurSol, dansBatiment, ...(tunnels && { tunnels }) };
  return {
    id: `exploration-${index.id}`, nom: index.nom, graine: 1, rayon: D / 2, altitudeBase: 0, routes, batiments, arbres, stations, garages, relais, departs: index.departs, noeuds,
    ...(peages.length && { peages }), ...(directions.size && { directions }), longueurTotale: routes.reduce((s, r) => s + r.points[r.points.length - 1].s, 0), hauteurNaturelle, lireBiome, explo, lieux: [], ...(oC && { tuile: { ...oC, cote: TAILLE_TUILE } }),
  };
}

/** Là où une bretelle quitte un pont, les deux chaussées se recouvrent encore : la bretelle y garde la hauteur du pont, puis rejoint la sienne. */
function accorderBretelles(routes: readonly TronconRoute[], noeuds: readonly NoeudMonde[]) {
  const ponts = routes.filter((r) => r.niveau > 0 && r.points.length > 1); if (!ponts.length) return;
  for (const r of routes) if (r.niveau <= 0) for (const fin of [false, true]) {
    const n = fin ? r.noeudArrivee : r.noeudDepart; if (n === undefined || noeuds[n]?.rayon) continue;
    const P = r.points, L = P[P.length - 1].s, autre = noeuds[(fin ? r.noeudDepart : r.noeudArrivee) ?? -1]?.rayon ?? 0, de = (i: number) => (fin ? L - P[i].s : P[i].s), ordre = P.map((_, i) => (fin ? P.length - 1 - i : i));
    for (const b of ponts) {
      const q = b.noeudDepart === n ? b.points : b.noeudArrivee === n ? [...b.points].reverse() : null; if (!q) continue;
      const a = P[fin ? P.length - 1 : 0], k = fin ? -1 : 1, l = Math.hypot(q[1].x - q[0].x, q[1].z - q[0].z) || 1; if (((q[1].x - q[0].x) * a.tx + (q[1].z - q[0].z) * a.tz) * k < 0.5 * l) continue; // le pont part de l'autre côté : il n'y a rien de commun
      const ecarts: number[] = []; for (const i of ordre) {
        let m = Infinity, y = 0; for (let j = 0; j < q.length - 1; j++) { const dx = q[j + 1].x - q[j].x, dz = q[j + 1].z - q[j].z, u = borne(((P[i].x - q[j].x) * dx + (P[i].z - q[j].z) * dz) / (dx * dx + dz * dz || 1), 0, 1), e = Math.hypot(P[i].x - q[j].x - dx * u, P[i].z - q[j].z - dz * u); if (e < m) { m = e; y = melange(q[j].y, q[j + 1].y, u); } if (q[j].s > 80 && b.noeudDepart === n) break; }
        if (m > (b.largeur + r.largeur) / 2) break; ecarts.push(y - P[i].y);
      }
      if (ecarts.length < 2) continue; const s0 = de(ordre[ecarts.length - 1]), reste = Math.min(40, L - autre - s0), d = ecarts[ecarts.length - 1];
      ordre.forEach((i, rang) => { if (rang < ecarts.length) P[i].y += ecarts[rang]; else if (reste > 1) P[i].y += d * (1 - lisse(0, reste, de(i) - s0)); }); break;
    }
  }
}

/** Sur le plateau d'un carrefour en pente, chaque chaussée penche comme lui, et son dévers revient à la normale en `SORTIE` mètres. */
const SORTIE = 12;
function inclinerCarrefours(routes: readonly TronconRoute[], noeuds: readonly NoeudMonde[], nbBras: ReadonlyMap<number, number>) {
  const grille = new Map<number, NoeudMonde[]>(), cle = (i: number, j: number) => (i + 2000) * 5000 + j, C = 50;
  for (const n of noeuds) { if (!n.rayon || ((nbBras.get(n.id) ?? 0) < 3 && !n.giratoire)) continue; const r = n.rayon + SORTIE; for (let i = Math.floor((n.x - r) / C); i <= Math.floor((n.x + r) / C); i++) for (let j = Math.floor((n.z - r) / C); j <= Math.floor((n.z + r) / C); j++) { const k = cle(i, j), l = grille.get(k); if (l) l.push(n); else grille.set(k, [n]); } }
  for (const r of routes) for (const p of r.points) {
    let w = 0, s = 0, fort = 0; for (const n of grille.get(cle(Math.floor(p.x / C), Math.floor(p.z / C))) ?? []) { const q = 1 - lisse(0.5, SORTIE, Math.hypot(p.x - n.x, p.z - n.z) - n.rayon!); if (q <= 0) continue; const [a, b] = n.pente ?? [0, 0], g = q ** 4; w += g; s += g * (b * p.tx - a * p.tz); fort = Math.max(fort, q); }
    if (w > 0) p.devers = melange(p.devers, s / w, fort);
  }
}

/** Abscisses, tangentes, courbure et dévers d'un tracé à pas constant. */
function deriver(r: TronconRoute, ville: boolean, rA: number, rB: number) {
  const p = r.points, n = p.length; for (let i = 1; i < n; i++) p[i].s = p[i - 1].s + Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z); const L = p[n - 1].s;
  for (let i = 0; i < n; i++) { const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; p[i].tx = (b.x - a.x) / l; p[i].tz = (b.z - a.z) / l; }
  for (let i = 0; i < n; i++) { const a = p[Math.max(0, i - 3)], b = p[Math.min(n - 1, i + 3)]; p[i].courbure = (a.tx * b.tz - a.tz * b.tx) / Math.max(2, b.s - a.s); }
  if (ville || r.niveau) return;
  const brut = p.map((q) => borne(-q.courbure * 2.2, -0.04, 0.04)), k = Math.max(2, Math.round((40 / L) * n)); p.forEach((q, i) => { let s = 0, c = 0; for (let j = Math.max(0, i - k); j <= Math.min(n - 1, i + k); j++) { s += brut[j]; c++; } q.devers = (s / c) * Math.min(lisse(rA, rA + 40, q.s), lisse(rB, rB + 40, L - q.s)); });
}

