// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Portraits : ce qui rend un modèle reconnaissable et ne se partage pas. Ce fichier est le moteur (types, `Outils`,
 * `portraitDe`) ; les portraits sont dans src/portraits/, un fichier par famille, qui n'importe d'ici que des types.
 *
 * REPÈRES. Mètres réels. `d` = distance au bout avant (sens -1) ou arrière (sens 1), `x` = distance à l'axe, `y` = hauteur
 * au sol. On ne dessine que le côté x ≥ 0, la symétrie suit (une zone centrale commence à x = -0,1).
 *
 * ORDRE DE TRAVAIL
 * 1. Photos : `python3 .reprise/refs.py chercher id "requête"` (planche-contact), puis `prendre id profil "titre.jpg"`.
 *    Il faut un profil au téléobjectif, une face, un arrière, deux trois-quarts et l'habitacle.
 * 2. Mesurer le profil en pixels : l'empattement donne l'échelle, recaler la hauteur sur celle de la fiche. Remplir `profil`,
 *    `vitres`, `montants`, `ceinture`, puis paf/baie/pb/lunette de SILHOUETTES pour que pare-brise et lunette tombent juste
 *    (ils bornent les verres et l'habitacle, `profil` ne les déplace pas).
 * 3. `node .reprise/superpose.ts id photo xAv yAv xAr yAr` trace la ligne du jeu sur la photo (contacts au sol des roues).
 * 4. `visage` : fond de l'optique, réflecteurs, projecteurs, puis calandre, prises d'air, plaque ; pareil derrière.
 * 5. `node .reprise/gros-autos.mjs id --vues=profil,av,ar,face`, puis `python3 .reprise/cote-a-cote.py id` : photo et jeu en regard.
 * 6. `npm run vehicule -- id` et `node --test tests/modeles.test.ts tests/catalogue.test.ts`.
 *
 * PIÈGES
 * - Une vue de face écrase tout ce qui tourne sur l'aile : borner la longueur par `cote`, sinon l'optique file jusqu'à la roue.
 * - Les zones se peignent dans l'ordre : la dernière recouvre. Le verre n'est jamais repeint.
 * - Les contours concaves sont permis (découpés en triangles) ; `vitres` doit rester convexe.
 * - PHARE et FEU ne sont pas ombrés : les garder petits, sur fond LAQUE et CHROME, sinon l'optique fait carton.
 * - Le bas des vitres doit être au-dessus de `ceinture` : le verre n'est taillé que dans la nappe des vitres.
 * - Avec `pieces`, becquet, échappement et ouïes génériques disparaissent : tout redessiner.
 */
import * as THREE from "three";
import { Bouche } from "./flammes.ts";
import { M, N, P } from "./autoCoque.ts";
import type { Caisse } from "./autoCaisse.ts";
import type { Mesures } from "./autoStyles.ts";
import { BERLINES } from "./portraits/berlines.ts";
import { COMPACTES } from "./portraits/compactes.ts";
import { COUPES } from "./portraits/coupes.ts";
import { ELECTRIQUES } from "./portraits/electriques.ts";
import { ITALIENNES } from "./portraits/italiennes.ts";
import { ROBUSTES } from "./portraits/robustes.ts";
import { SPORTIVES } from "./portraits/sportives.ts";
import { HYBRIDES } from "./portraits/hybrides.ts";
import { COURANTES } from "./portraits/courantes.ts";
import { ARVENNE } from "./portraits/arvenne.ts";
import { LARKMOOR } from "./portraits/larkmoor.ts";
import { ASHDOWN } from "./portraits/ashdown.ts";
import { JEVINGTON } from "./portraits/jevington.ts";
import { VINTERSUND } from "./portraits/vintersund.ts";
import { MONTALDI } from "./portraits/montaldi.ts";
import { SORANO } from "./portraits/sorano.ts";
import { MOMIJIMA } from "./portraits/momijima.ts";
import { YOUNGTIMERS } from "./portraits/youngtimers.ts";
import { ELECTRIQUES_A } from "./portraits/electriquesA.ts";
import { ELECTRIQUES_B } from "./portraits/electriquesB.ts";
import { CIERZO } from "./portraits/cierzo.ts";
import { PFALZER } from "./portraits/pfalzer.ts";
import { CROTALE } from "./portraits/crotale.ts";
import { KANADE } from "./portraits/kanade.ts";
import { ESTUAIRES } from "./portraits/estuaire.ts";
import { CHROME, NOIR } from "./portraits/teintes.ts";

export type Pt = readonly [number, number];
/** Contours d'une zone : elle est l'intersection des vues données. */
export interface Vues { face?: readonly Pt[]; cote?: readonly Pt[]; dessus?: readonly Pt[] }
type Patch = (sens: number, x0: number, x1: number, y0: number | ((u: number) => number), y1: number | ((u: number) => number), dep: number, mat: number, coul: number, piece?: number, nu?: number, nv?: number) => void;
type Disque = (sens: number, cx: number, cy: number, rx: number, ry: number, dep: number, mat: number, coul: number, piece?: number, seg?: number) => void;
type Anneau = (sens: number, cx: number, cy: number, rxIn: number, ryIn: number, rxOut: number, ryOut: number, dep: number, mat: number, coul: number, piece?: number, seg?: number) => void;
type Barre = (sens: number, x0: number, y0: number, x1: number, y1: number, demi: number, dep: number, mat: number, coul: number, piece?: number, seg?: number) => void;
export interface Crayons { patch: Patch; disque: Disque; anneau: Anneau; barre: Barre; plaque: (sens: number, cy: number, halfW: number, halfH: number, piece: number) => void }

export interface Portrait {
  /** Ligne du dessus sur l'axe : [d, y, raccord]. */
  profil?: readonly [number, number, number?][];
  /** Ceinture de caisse, haut des ailes compris : [d, y, raccord]. */
  ceinture?: readonly [number, number, number?][];
  /** Arêtes de deux arcs-boutants derrière le pavillon : [d, y, raccord]. Plus hautes que `profil`, elles laissent la lunette et le capot moteur en creux. */
  arcs?: readonly [number, number, number?][];
  /** Joint des boucliers avant et arrière : [y à l'arche, y au bout]. Remplace le joint montant générique. */
  bouclier?: readonly [readonly [number, number], readonly [number, number]];
  /** Pli de caisse sous la ligne de caractère, en mètres de creux (0,010 à 0,016). */
  pli?: number;
  /** Ailes rapportées en relief : [relief, portée du raccord, vrai = méplat carré], en mètres. */
  ailes?: readonly [number, number, boolean?];
  /** Ailes avant en torpille, au-dessus d'un capot bas : crête [d, y, raccord], écart à l'axe [d, x, raccord], largeur du raccord au capot, retombée vers la rive (m). */
  torpilles?: { crete: readonly [number, number, number?][]; ecart: readonly [number, number, number?][]; pied: number; retombee: number; bandes?: number };
  /** Dôme de capot : plat jusqu'à `dedans`, retombé à `dehors` (écarts à l'axe), relief `haut`, montée puis descente [d, d, d, d] (m). */
  dome?: { dedans: number; dehors: number; haut: number; d: readonly [number, number, number, number] };
  /** Creux du flanc (négatif : bosse) : [d, y, demi-longueur, demi-hauteur, profondeur], fondus en cloche, en mètres. */
  creux?: readonly (readonly [number, number, number, number, number])[];
  /** Cintre du pare-brise vu de dessus : recul des côtés au pied et au sommet (m). Un pied plus cintré que le sommet redresse les montants. */
  cintre?: readonly [number, number];
  /** Capot d'une pièce avec les ailes : aucun joint générique sur le dessus, le visage dessine les vrais. */
  capotAiles?: boolean;
  /** Pas d'antenne de toit. */
  sansAntenne?: boolean;
  /** Trappes des phares escamotables sur le capot : [d avant, d arrière, x dedans, x dehors]. */
  trappes?: readonly [number, number, number, number];
  /** Trappes de phares ovales, inscrites dans le rectangle `trappes`. */
  trappesOvales?: boolean;
  /** Contour des vitres latérales, convexe : [d, y] ; montants noirs [d bas, d haut, demi-largeur, vrai = teinte caisse] ; entourage. */
  vitres?: readonly Pt[]; montants?: readonly (readonly [number, number, number?, boolean?])[]; jonc?: number;
  /** Lunette vue de l'arrière (hayon) ou de dessus, au lieu du rectangle type ; `d` compté du bout arrière. Contour convexe. */
  lunette?: Vues;
  /** Découpe des portes : avant de la porte avant, montant central, arrière de la dernière porte (d). Remplace la découpe calculée. */
  ouvertures?: readonly [number, number, number];
  /** Aucun accessoire générique (rétroviseurs, poignées, barres de toit, marchepieds, roue de secours, antenne, baguettes) : `pieces` les dessine. */
  nu?: boolean;
  /** Bas des portes (y) : dessous, le bas de caisse est d'une pièce avec les ailes. */
  basPorte?: number;
  /** Porte : arrière de la porte avant (d). Poignées dessinées par le visage. */
  porte?: number; /** `arriere` : seule la poignée arrière manque (cachée dans le montant de vitre). */ sansPoignee?: boolean | "arriere";
  /** Rétroviseurs noirs : [taille, recul depuis l'avant de la porte (m)]. */
  retro?: readonly [number, number];
  /** Rétroviseurs toujours dans la teinte de la caisse (une voiture sur quatre les a noirs sinon). */
  retroPeint?: boolean;
  /** Bande de plastique noir autour des arches : largeur (m). */
  lisereArche?: number;
  /** Ligne de caractère, là où le flanc est le plus large : [d, y, raccord]. */
  caractere?: readonly [number, number, number?][];
  /** Recul de la face arrière selon la hauteur : [y, recul]. Creuse la poupe sous un becquet. */
  poupe?: readonly [number, number][];
  /** Le jour entre la découpe de l'arche et sa coquille est fermé (un habitacle clair s'y voyait) ; `false` le rouvre. */
  archesPleines?: boolean;
  /** Bord d'arche en plastique brut, pour les ailes à élargisseur noir. */
  levreBrute?: boolean;
  /** Tout-chemin dont les ailes restent dans la teinte de la caisse : ni bande noire ni lèvre brute, bas de caisse noir gardé. */
  archesPeintes?: boolean;
  /** Faces avant et arrière, avant la symétrie (x ≥ 0). */
  visage?: (o: Outils) => void;
  /** Découvert : ni arceaux ni couvre-capote génériques, `pieces` dessine l'arrière du poste. */
  sansCapote?: boolean;
  /** Pièces rapportées des deux côtés, après la symétrie. */
  pieces?: (o: Outils) => void;
}


/** Demi-plans (a·p + b·q + c < 0 dedans) d'un polygone convexe. */
function demiPlans(pts: readonly Pt[]): [number, number, number][] {
  let aire = 0;
  pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; aire += p[0] * q[1] - q[0] * p[1]; });
  const s = aire > 0 ? 1 : -1;
  return pts.map((p, i) => { const q = pts[(i + 1) % pts.length], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, a = (s * dy) / l, b = (-s * dx) / l; return [a, b, -(a * p[0] + b * p[1])]; });
}
function convexe(pts: readonly Pt[]) {
  let sg = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], c = pts[(i + 2) % pts.length], k = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (Math.abs(k) < 1e-7) continue;
    if (sg && Math.sign(k) !== sg) return false;
    sg = Math.sign(k);
  }
  return true;
}
const FLANC: readonly Pt[] = [[0.45, 0], [1.4, 0], [1.4, 2], [0.45, 2]];
/** Contour découpé en morceaux convexes : triangles recollés tant que le morceau reste convexe (moins de coupes dans la tôle). */
function morceaux(pts?: readonly Pt[]): readonly (readonly Pt[])[] {
  if (!pts) return [[]];
  if (convexe(pts)) return [pts];
  const lots = THREE.ShapeUtils.triangulateShape(pts.map(([a, b]) => new THREE.Vector2(a, b)), []);
  const coller = (): boolean => {
    for (let i = 0; i < lots.length; i++) for (let j = i + 1; j < lots.length; j++) for (let k = 0; k < lots[i].length; k++) {
      const a = lots[i][k], b = lots[i][(k + 1) % lots[i].length], q = lots[j].findIndex((v, n) => v === b && lots[j][(n + 1) % lots[j].length] === a);
      if (q < 0) continue;
      const A = [...lots[i].slice(k + 1), ...lots[i].slice(0, k + 1)], B = [...lots[j].slice(q + 1), ...lots[j].slice(0, q + 1)], c = [...A, ...B.slice(1, -1)];
      if (convexe(c.map((n) => pts[n]))) { lots.splice(j, 1); lots[i] = c; return true; }
    }
    return false;
  };
  while (coller());
  return lots.map((t) => t.map((i) => pts[i]));
}
/**
 * Taille l'intersection des demi-plans dans le triangle `t` et appelle `fait` sur les morceaux du dedans. Seuls les demi-plans
 * qui bordent vraiment la zone dans ce triangle coupent : la tôle qui n'est pas peinte n'est pas hachée pour rien.
 */
function tailler(so: Caisse["so"], t: number, fs: ((k: number) => number)[], fait: (t: number) => void, morceau?: (u: number) => void) {
  const o = t * 27, F = fs.map((f) => [f(o), f(o + 9), f(o + 18)]);
  type Coin = { q: number[]; bord: number };
  const val = (q: number[], i: number) => q[0] * F[i][0] + q[1] * F[i][1] + q[2] * F[i][2];
  /** Partage un polygone (barycentriques) ; `bord` : demi-plan qui porte l'arête partant de ce coin. */
  const couper = (poly: Coin[], i: number): [Coin[], Coin[]] => {
    const dedans: Coin[] = [], dehors: Coin[] = [];
    poly.forEach((a, k) => {
      const b = poly[(k + 1) % poly.length], ga = val(a.q, i), gb = val(b.q, i);
      (ga < 0 ? dedans : dehors).push(a);
      if ((ga < 0) === (gb < 0)) return;
      const r = ga / (ga - gb), q = a.q.map((v, n) => v + (b.q[n] - v) * r);
      dedans.push({ q, bord: ga < 0 ? i : a.bord }); dehors.push({ q, bord: ga < 0 ? a.bord : i });
    });
    return [dedans, dehors];
  };
  const aire = (p: Coin[]) => { let s = 0; for (let k = 1; k + 1 < p.length; k++) { const a = p[0].q, b = p[k].q, c = p[k + 1].q; s += Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])); } return s; };
  const entier: Coin[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((q) => ({ q, bord: -1 }));
  let zone = entier;
  for (let i = 0; i < fs.length; i++) { zone = couper(zone, i)[0]; if (zone.length < 3) return; }
  const actifs = new Set(zone.map((c) => c.bord)); actifs.delete(-1);
  if (!actifs.size) { fait(t); return; }
  if (aire(zone) < 1e-6) return;
  const S = so.v.slice(o, o + 27), m = so.m[t], n = so.n[t], p = so.p[t], c = so.c[t], e = so.e[t], z = so.z[t];
  let libre = true;
  const poser = (poly: Coin[], peint: boolean) => {
    if (poly.length < 3 || aire(poly) < 1e-7) return;
    const P = poly.map(({ q }) => { const w = new Array<number>(9); for (let k = 0; k < 9; k++) w[k] = q[0] * S[k] + q[1] * S[9 + k] + q[2] * S[18 + k]; const l = Math.hypot(w[3], w[4], w[5]) || 1; w[3] /= l; w[4] /= l; w[5] /= l; return w; });
    for (let k = 1; k + 1 < P.length; k++) {
      // Éclats de moins de 2 mm² : invisibles, mais ils comptent double dans le budget de triangles.
      const [A, B, C] = [P[0], P[k], P[k + 1]], ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
      if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 4e-6) continue;
      const T = [...A, ...B, ...C];
      let u = t;
      if (libre) { so.v.set(T, o); libre = false; } else { u = so.tri(T, 0, 9, 18, m, n, p, c); so.e[u] = e; so.z[u] = z; morceau?.(u); }
      if (peint) fait(u);
    }
  };
  let reste = entier;
  for (const i of actifs) { const [dedans, dehors] = couper(reste, i); poser(dehors, false); reste = dedans; }
  poser(reste, true);
}

export class Outils {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly ca: Caisse; /** Formes posées sur les faces (absentes pour les pièces rapportées). */
  readonly cr: Crayons;
  constructor(ca: Caisse, cr: Crayons | null) {
    this.ca = ca; this.cr = cr!;
    // Méthodes liées : un portrait peut écrire `const { zone, trait } = o`.
    for (const f of ["zone", "flanc", "trait", "rond", "visiere", "aile", "sortie"] as const) (this as Record<string, unknown>)[f] = (this[f] as (...a: never[]) => unknown).bind(this);
  }
  /** Fonctions de découpe (< 0 dedans) des contours, pour `Soupe.inter` et `Soupe.ouvrant`. sens : -1 compté du bout avant, 1 du bout arrière. */
  coupes(sens: number, v: { face?: readonly Pt[]; cote?: readonly Pt[]; dessus?: readonly Pt[] }): ((k: number) => number)[] {
    const { so, c } = this.ca, z0 = sens < 0 ? c.zAv : c.zAr, d = (k: number) => -sens * (so.v[k + 2] - z0), out: ((k: number) => number)[] = [];
    for (const [a, b, e] of v.face?.length ? demiPlans(v.face) : []) out.push((k) => a * so.v[k] + b * so.v[k + 1] + e);
    for (const [a, b, e] of v.cote?.length ? demiPlans(v.cote) : []) out.push((k) => a * d(k) + b * so.v[k + 1] + e);
    for (const [a, b, e] of v.dessus?.length ? demiPlans(v.dessus) : []) out.push((k) => a * so.v[k] + b * d(k) + e);
    return out;
  }
  /** Peint une zone de la tôle : découpe exacte le long des contours. Sans vue de côté ni de dessus, seule l'extrémité est concernée. `vers` : change aussi la pièce. */
  zone(sens: number, v: Vues, mat: number, coul: number, vers?: number) {
    const { so, c } = this.ca; this.tole ??= so.v.slice(0, so.nt * 27);
    const z0 = sens < 0 ? c.zAv : c.zAr, prof = v.cote || v.dessus ? 9 : 0.75;
    for (const face of morceaux(v.face)) for (const cote of morceaux(v.cote)) for (const dessus of morceaux(v.dessus)) {
      const B = [-1, 9, -1, 9, -9, prof];
      const bo = (pts: readonly Pt[], i: number, j: number) => { if (!pts.length) return; for (const [k, r] of [[0, i], [1, j]] as const) { B[r] = Math.max(B[r], Math.min(...pts.map((p) => p[k]))); B[r + 1] = Math.min(B[r + 1], Math.max(...pts.map((p) => p[k]))); } };
      bo(face, 0, 2); bo(cote, 4, 2); bo(dessus, 0, 4);
      const touche = (t: number) => {
        if (so.n[t] === N.AJOUT || so.n[t] === N.DESSOUS || so.m[t] === M.VIDE || so.m[t] === M.VERRE) return false;
        const o = t * 27, w = so.v, mi = (i: number) => Math.min(w[o + i], w[o + 9 + i], w[o + 18 + i]), ma = (i: number) => Math.max(w[o + i], w[o + 9 + i], w[o + 18 + i]);
        const dA = -sens * (mi(2) - z0), dB = -sens * (ma(2) - z0);
        return ma(0) >= B[0] && mi(0) <= B[1] && ma(1) >= B[2] && mi(1) <= B[3] && Math.max(dA, dB) >= B[4] && Math.min(dA, dB) <= B[5];
      };
      const fs = this.coupes(sens, { face, cote, dessus });
      for (let t = 0, fin = so.nt; t < fin; t++) if (touche(t)) tailler(so, t, fs, (u) => { so.m[u] = mat; so.c[u] = coul; if (vers !== undefined) so.p[u] = vers; }, (u) => this.origine.set(u, this.origine.get(t) ?? t));
    }
  }
  /** Portrait sans clignotant dessiné : répétiteur orange sur l'aile, derrière la roue avant. */
  repetiteurs() {
    const { so, carene, t } = this.ca, r = carene.p.roues[0];
    for (let i = 0; i < so.nt; i++) if (so.m[i] === M.CLIGNO) return;
    const d = r.z + r.arche + 0.05 - this.ca.c.zAv, y = (t.garde + t.ceintAv) / 2 + 0.12;
    this.flanc(-1, [[d, y], [d + 0.07, y + 0.004], [d + 0.07, y + 0.026], [d, y + 0.022]], M.CLIGNO, 0xe8780e);
  }
  /** Tôle d'avant les découpes, et triangle d'origine de chaque morceau taillé. */
  private tole: Float32Array | null = null;
  private origine = new Map<number, number>();
  /** Fond sombre 4 mm derrière les optiques taillées dans la tôle : elles gardent une coque derrière elles. Il reprend les facettes d'avant découpe. */
  doubler() {
    const { so } = this.ca, fonds = new Set<number>(), V = this.tole;
    if (!V) return;
    for (let t = 0, fin = so.nt; t < fin; t++) if (so.n[t] !== N.AJOUT && (so.m[t] === M.PHARE || so.m[t] === M.FEU)) fonds.add(this.origine.get(t) ?? t);
    // Miettes de découpe de moins de 6 mm² sur le bord : invisibles, elles passent à la teinte du fond.
    const w = so.v;
    for (let t = 0; t < so.nt; t++) {
      if (so.n[t] === N.AJOUT || (so.m[t] !== M.PHARE && so.m[t] !== M.FEU)) continue;
      const o = t * 27, ux = w[o + 9] - w[o], uy = w[o + 10] - w[o + 1], uz = w[o + 11] - w[o + 2], vx = w[o + 18] - w[o], vy = w[o + 19] - w[o + 1], vz = w[o + 20] - w[o + 2];
      if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 12e-6) { so.m[t] = M.LAQUE; so.c[t] = NOIR; }
    }
    // Facettes à peine agrandies : sans cela, un jour d'un millimètre s'ouvre entre deux voisines de pentes différentes.
    for (const t of fonds) for (let a = 0; a < 3 && t * 27 < V.length; a++) {
      const o = t * 27 + a, g = (V[o] + V[o + 9] + V[o + 18]) / 3;
      for (const k of [o, o + 9, o + 18]) V[k] += (V[k] - g) * 0.05;
    }
    so.enfoncer([...fonds].filter((t) => t * 27 < V.length).map((t) => so.tri(V, t * 27, t * 27 + 9, t * 27 + 18, M.LAQUE, N.AJOUT, so.p[t], NOIR)), () => 0.004);
  }
  /** Zone du flanc vue de côté. */
  flanc(sens: number, cote: readonly Pt[], mat: number, coul: number) { this.zone(sens, { cote, face: FLANC }, mat, coul); }
  /** Trait d'épaisseur `e` le long d'une ligne vue de face, taillé dans la tôle. */
  trait(sens: number, pts: readonly Pt[], e: number, mat: number, coul: number, cote?: readonly Pt[]) {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], l = Math.hypot(x1 - x0, y1 - y0), nx = (-(y1 - y0) / l) * e / 2, ny = ((x1 - x0) / l) * e / 2;
      this.zone(sens, { face: [[x0 - nx, y0 - ny], [x1 - nx, y1 - ny], [x1 + nx, y1 + ny], [x0 + nx, y0 + ny]], cote }, mat, coul);
    }
  }
  /** Ellipse vue de face. */
  rond(sens: number, x: number, y: number, rx: number, ry: number, mat: number, coul: number, n = 14, cote?: readonly Pt[]) {
    this.zone(sens, { face: Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry] as Pt; }), cote }, mat, coul);
  }
  /** Volume extrudé d'une largeur à l'autre à partir d'un profil [d, y] : visière de hayon, lèvre de malle. Le bord avant épouse la tôle. */
  visiere(d0: number, d1: number, dy: number, ep: number, large: number, mat: number, coul: number, n = 14, retour = 0.10) {
    const { so, c, carene } = this.ca, z0 = c.zAv + d0, z1 = c.zAv + d1, p = new THREE.Vector3(), S = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => [x, y, z, nx, ny, nz, 0, 0, 0];
    const L = large > 0 ? large : carene.vitre(z0, carene.rive(z0)) + large, yT = (x: number) => carene.surDessus(z0, Math.abs(x), p).y + 0.003;
    const col = (i: number) => { const u = -1 + (2 * i) / n, x = L * u, bord = Math.pow(Math.abs(u), 6), z = z1 - retour * bord, y = yT(x), yb = y + dy; return { x, y, z, yb, yi: yb - ep }; };
    for (let i = 0; i < n; i++) {
      const a = col(i), b = col(i + 1), pent = -dy / (d1 - d0);
      const H = (q: typeof a) => [S(q.x, q.y, z0, 0, 1, pent), S(q.x, q.yb, q.z, 0, 1, pent)], F = (q: typeof a) => [S(q.x, q.yb, q.z, 0, 0, 1), S(q.x, q.yi, q.z, 0, 0, 1)], D = (q: typeof a) => [S(q.x, q.y - 0.02, z0, 0, -1, 0), S(q.x, q.yi, q.z, 0, -1, 0)];
      for (const [f, mm, cc] of [[H, mat, coul], [F, mat, coul], [D, M.LAQUE, NOIR]] as const) { const A = f(a), B = f(b); so.facette(A[0], A[1], B[1], mm, cc, P.AILERON); so.facette(A[0], B[1], B[0], mm, cc, P.AILERON); }
    }
    for (const i of [0, n]) { const a = col(i), s = i ? 1 : -1; so.facette(S(a.x, a.y - 0.02, z0, s, 0, 0), S(a.x, a.yi, a.z, s, 0, 0), S(a.x, a.yb, a.z, s, 0, 0), mat, coul, P.AILERON); }
  }
  /** Aileron en arche : lame à la hauteur `y`, bouts recourbés jusqu'à la malle, `pieds` = demi-écarts des supports ; `retombe` 1 = bouts libres. */
  aile(d0: number, d1: number, y: number, demi: number, ep: number, mat: number, coul: number, pieds: readonly number[] = [], retombe = 0.9, cambre = 0.018) {
    const { so, c, carene } = this.ca, z0 = c.zAv + d0, z1 = c.zAv + d1, p = new THREE.Vector3(), n = 22, S = (x: number, yy: number, z: number, nx: number, ny: number, nz: number) => [x, yy, z, nx, ny, nz, 0, 0, 0];
    const col = (i: number) => {
      const u = -Math.cos((i / n) * Math.PI), x = demi * u, b = retombe < 1 ? Math.max(0, (Math.abs(u) - retombe) / (1 - retombe)) : 0, sol = carene.surDessus(z0, Math.min(Math.abs(x), carene.demi(z0) * 0.96), p).y;
      const h = b > 0 ? y + (sol - y) * (1 - Math.sqrt(Math.max(0, 1 - b * b))) : y + cambre * (1 - (u / retombe) ** 2), nx = b * Math.sign(u);
      return { x, h, nx };
    };
    for (let i = 0; i < n; i++) {
      const a = col(i), b = col(i + 1), s = 0.022;
      for (const [f, g] of [
        [(q: typeof a) => S(q.x, q.h - s, z0, q.nx, 1, 0), (q: typeof a) => S(q.x, q.h, z1, q.nx, 1, 0)], [(q: typeof a) => S(q.x, q.h - s - ep, z0, -q.nx, -1, 0), (q: typeof a) => S(q.x, q.h - ep, z1, -q.nx, -1, 0)],
        [(q: typeof a) => S(q.x, q.h, z1, 0, 0, 1), (q: typeof a) => S(q.x, q.h - ep, z1, 0, 0, 1)], [(q: typeof a) => S(q.x, q.h - s, z0, 0, 0, -1), (q: typeof a) => S(q.x, q.h - s - ep, z0, 0, 0, -1)],
      ]) { so.facette(f(a), g(a), g(b), mat, coul, P.AILERON); so.facette(f(a), g(b), f(b), mat, coul, P.AILERON); }
    }
    for (const x of pieds) for (const sg of x ? [-1, 1] : [1]) {
      const zc = (z0 + z1) / 2, sol = carene.surDessus(zc, x, p).y, ht = y - sol + 0.01;
      if (ht > 0.01) so.geo(new THREE.BoxGeometry(0.022, ht, (d1 - d0) * 0.55), mat, coul, new THREE.Matrix4().makeTranslation(sg * x, sol + ht / 2 - 0.006, zc), P.AILERON);
    }
  }
  /** Sortie d'échappement ronde ou ovale. */
  sortie(x: number, y: number, r: number, recul = 0.02, etire = 1, seule = false) {
    const { so, carene } = this.ca, p = carene.surFace(1, x, y, new THREE.Vector3());
    for (const s of x && !seule ? [-1, 1] : [1]) {
      (this.ca.bouches ??= []).push(new Bouche(s * x, y, p.z + recul, r * 0.86 * Math.sqrt(etire)));
      const T = (dz: number) => new THREE.Matrix4().makeTranslation(s * x, y, p.z + dz);
      so.geo(new THREE.CylinderGeometry(r, r, 0.12, 18, 1, true).rotateX(Math.PI / 2).scale(etire, 1, 1), M.CHROME, CHROME, T(recul - 0.06));
      so.geo(new THREE.RingGeometry(r * 0.84, r, 18).scale(etire, 1, 1), M.CHROME, CHROME, T(recul));
      so.geo(new THREE.CircleGeometry(r * 0.86, 18).scale(etire, 1, 1), M.PLASTIQUE, 0x050506, T(recul - 0.004));
    }
  }
}

/** Tous les portraits, par famille. Un nouveau fichier de src/portraits/ s'ajoute ici. */
export const PORTRAITS: Record<string, Portrait> = { ...ESTUAIRES, ...PFALZER, ...ELECTRIQUES_B, ...BERLINES, ...COMPACTES, ...COUPES, ...ELECTRIQUES, ...SPORTIVES, ...ITALIENNES, ...ROBUSTES, ...YOUNGTIMERS, ...HYBRIDES, ...COURANTES, ...ARVENNE, ...LARKMOOR, ...ASHDOWN, ...JEVINGTON, ...MONTALDI, ...VINTERSUND, ...SORANO, ...MOMIJIMA, ...ELECTRIQUES_A, ...CIERZO, ...CROTALE, ...KANADE };

export const portraitDe = (m: Pick<Mesures, "id" | "signature">): Portrait | undefined => PORTRAITS[m.signature ?? ""] ?? PORTRAITS[m.id];
