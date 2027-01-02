// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Vie de la campagne : fermes, enclos et forêts des mondes procéduraux. Données pures : placement, obstacles et sols.
 * Le décor 3D est dans `modeleCampagne.ts`, les bêtes dans `animaux.ts`.
 *
 * Tirages à part (graine dérivée) : ni les routes, ni les lieux, ni le semis d'arbres existant n'en dépendent.
 * Repère d'un terrain : x s'éloigne de la route depuis le bord de la chaussée, z la longe.
 */
import { sableEn } from "./carte/rivages.ts";
import { EMPRISES_CAMPAGNE } from "./carte/reperesCampagne.ts";
import type { Obstacle } from "./chocs.ts";
import { centreObstacle } from "./chocs.ts";
import { CHAMPS_POSES } from "./carte/champsPoses.ts";
import { MONDES_PRETS } from "./carte/mondeProcedural.ts";
import { alea } from "./hasard.ts";
import { avecChamps, type Champs, semerChamps } from "./champs.ts";
import { avecChemins } from "./chemins.ts";
import { avecPanneauxGibier } from "./panneauxGibier.ts";
import { avecHameaux, type Habitations, placerHabitations } from "./habitations.ts";
import { routeAGibier } from "./gibier.ts";
import { estPlaisir } from "./carte/plaisir.ts";
import { VERDICTS_POSES } from "./carte/verdictsPoses.ts";
import { Verdicts } from "./verdicts.ts";
import { PLAN_FERME } from "./planFerme.ts";
import type { Biome, Carte, DonneesMonde, PointRoute, TronconRoute } from "./carte/types.ts";
import { type Fond, facettes, fondsDe, habiller, localDe, mondeDe, type Rect, type Repere, retenirFonds } from "./fondLieux.ts";

export interface Rond { x: number; z: number; r: number }
export type Espece = "vache" | "mouton" | "cheval";
/** Pré clos : rectangle x0..x1, z0..z1 du repère, portail ouvert au milieu du côté route. */
export interface Enclos extends Rond { l: Repere; x0: number; x1: number; z0: number; z1: number; espece: Espece; n: number; graine: number; robe: number }
export interface Ferme extends Rond { fond: Fond; style: "bois" | "pierre" | "chalet"; graine: number }
export type Essence = "sapin" | "feuillu" | "parasol";
export interface Massif extends Rond { graine: number; phases: readonly [number, number, number]; essences: readonly [Essence, Essence]; part: number; }
/** Arbres d'un massif, à plat : x, y, z, échelle, rotation, teinte (0 à 1), rang d'essence. */
export interface Peuplement { n: number; t: Float32Array; buissons: Float32Array; nb: number; lisiere: Float32Array; nl: number; fini: boolean }
export const PAS_ARBRE = 7, OUVERTURE = 5.5;

export interface Campagne { /** Essais de placement, relus ou calculés. */ verdicts: Verdicts; champs: Champs; habitations: Habitations; fermes: readonly Ferme[]; enclos: readonly Enclos[]; massifs: readonly Massif[]; facette: (x: number, z: number) => number; /** Arbres d'un massif, semés au besoin : `ms` borne le travail de cet appel. */ peuplement(m: Massif, ms?: number): Peuplement; /** Massif qui couvre le point, et sa profondeur (0 en lisière, 1 au cœur). */ foret(x: number, z: number): { m: Massif; k: number } | null; /** Arbre de forêt à moins de `r` mètres. */ tronc(x: number, z: number, r: number): { x: number; z: number } | null }

const CAMPAGNES = new WeakMap<Carte, Campagne>();
export const campagneDe = (c: Carte): Campagne | null => CAMPAGNES.get(c) ?? null;

export { alea };

/** Écarte les terrains (fermes, enclos, massifs) trop près de points occupés : garages, concessions, arrêts… */
export const ecarter = <T extends Rond>(terrains: readonly T[], occupes: readonly { x: number; z: number; r?: number }[], marge = 12): T[] =>
  terrains.filter((t) => !occupes.some((o) => Math.hypot(o.x - t.x, o.z - t.z) < t.r + (o.r ?? 30) + marge));

export { PLAN_FERME };

const rayonTerrain = (f: { x0: number; x1: number; z0: number; z1: number }) => Math.hypot(f.x1 - f.x0, f.z1 - f.z0) / 2;
const ESPECES: Partial<Record<Biome, readonly Espece[]>> = { plaine: ["vache", "vache", "mouton", "cheval"], cote: ["mouton", "mouton", "cheval"], foret: ["cheval", "vache"], montagne: ["vache", "mouton"], canyon: ["cheval", "mouton"] };
const ESSENCES: Partial<Record<Biome, readonly [Essence, Essence, number]>> = { plaine: ["feuillu", "sapin", 0.86], foret: ["sapin", "feuillu", 0.78], montagne: ["sapin", "sapin", 1], cote: ["parasol", "feuillu", 0.75] };

/** Routes de campagne à double sens, au sol. */
const deCampagne = (r: TronconRoute) => r.niveau === 0 && !r.sensUnique && r.voies < 4 && !r.id.startsWith("circuit-") && !r.id.startsWith("ville");

/** Même carte, avec sa campagne. `occupes` : points à éviter en plus de ce que le monde contient déjà. */
export function avecCampagne(carte: Carte, d: DonneesMonde, pluie: () => boolean = () => false, occupes: readonly { x: number; z: number; r?: number }[] = []): Carte {
  if (d.reel || !carte.bordRoute) return carte;
  const h = alea(d.graine * 7919 + 0xca3b), bord = carte.bordRoute, lieux = fondsDe(carte), facette = facettes(carte);
  const prendre = <T extends { x: number; z: number }>(l: readonly T[] | undefined, r: number | ((o: T) => number)): Rond[] => (l ?? []).map((o) => ({ x: o.x, z: o.z, r: typeof r === "number" ? r : r(o) }));
  const ronds = prendre(d.batiments, (b) => Math.hypot(b.largeur, b.profondeur) / 2 + 5), carrefours = prendre(d.noeuds, (n) => (n.rayon ?? 12) + 32), larges = new Set([...ronds, ...carrefours]);
  const pris: Rond[] = [
    ...prendre(d.stations, 34), ...prendre(d.bornes, 34), ...prendre(d.garages, 34), ...prendre(d.concessions ?? [], 46), ...prendre(d.parcs ?? [], 46), ...prendre(d.relais, 22), ...prendre(d.lieux, 22), ...lieux.map((f) => ({ x: f.cx, z: f.cz, r: f.r + 3 })),
    ...ronds, ...prendre(d.departs, 40), ...carrefours, ...occupes.map((o) => ({ x: o.x, z: o.z, r: o.r ?? 30 })),
  ];
  // Ouvrages et circuit : rien de semé dessous ni dans les dégagements
  const ouvrages: Rond[] = [];
  for (const r of d.routes) if (r.niveau !== 0 || r.id.startsWith("circuit-")) for (let i = 0; i < r.points.length; i += 6) ouvrages.push({ x: r.points[i].x, z: r.points[i].z, r: r.niveau !== 0 ? 26 : 60 });
  // Tout ce qui est pris, rangé par cases de 200 m
  const cases = new Map<number, Rond[]>(), cle = (i: number, j: number) => (i + 512) * 1024 + j + 512;
  const ranger = (o: Rond) => { for (let i = Math.floor((o.x - o.r) / 200); i <= Math.floor((o.x + o.r) / 200); i++) for (let j = Math.floor((o.z - o.r) / 200); j <= Math.floor((o.z + o.r) / 200); j++) { const k = cle(i, j), l = cases.get(k); if (l) l.push(o); else cases.set(k, [o]); } };
  for (const o of pris) ranger(o); for (const o of ouvrages) ranger(o);
  const occupe = (x: number, z: number, marge: number) => { for (let i = Math.floor((x - marge) / 200); i <= Math.floor((x + marge) / 200); i++) for (let j = Math.floor((z - marge) / 200); j <= Math.floor((z + marge) / 200); j++) for (const o of cases.get(cle(i, j)) ?? []) if (Math.hypot(o.x - x, o.z - z) < o.r + marge) return true; return false; };

  /** Rectangle du repère sec, régulier, peu pentu et loin de toute chaussée. */
  const placeLibre = (l: Repere, x0: number, x1: number, z0: number, z1: number, pente: number, creux: number, recul: number) => {
    const c = mondeDe(l, (x0 + x1) / 2, (z0 + z1) / 2); if (occupe(c.x, c.z, Math.hypot(x1 - x0, z1 - z0) / 2)) return false;
    const nx = Math.ceil((x1 - x0) / 9), nz = Math.ceil((z1 - z0) / 9), px = (x1 - x0) / nx, pz = (z1 - z0) / nz; let bas = Infinity, haut = -Infinity; const rang: number[] = [];
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
      const p = mondeDe(l, x0 + i * px, z0 + j * pz), y = carte.hauteurSol(p.x, p.z, -1e9);
      if (y < 4 || (i && Math.abs(y - rang[j]) > pente * px) || (j && Math.abs(y - rang[j - 1]) > pente * pz)) return false;
      if ((i < 4 || i === nx || j === 0 || j === nz) && bord(p.x, p.z) < recul) return false;
      rang[j] = y; bas = Math.min(bas, y); haut = Math.max(haut, y);
    }
    return haut - bas <= creux;
  };
  const fournie = MONDES_PRETS.some((m) => m.id === d.id && m.graine === d.graine), verdicts = new Verdicts(d, fournie ? VERDICTS_POSES[d.id] ?? null : null);
  const libre = (...q: Parameters<typeof placeLibre>) => verdicts.dire(() => placeLibre(...q));
  const avant = d.routesAnciennes ?? d.routes, routes = avant.filter((r) => deCampagne(r) && r.points[r.points.length - 1].s > 260), cumul: number[] = []; let total = 0;
  for (const r of routes) cumul.push((total += r.points[r.points.length - 1].s));
  /** Point au hasard le long des routes de campagne, en ligne presque droite. */
  const auBord = (courbe: number): { l: Repere; r: TronconRoute; p: PointRoute } | null => {
    if (!routes.length) return null; // toujours le même nombre de tirages
    const q = h() * total, c = h() < 0.5 ? -1 : 1, k = cumul.findIndex((s) => s >= q), r = routes[Math.max(0, k)], P = r.points, i = Math.min(P.length - 1, Math.round(((q - (k > 0 ? cumul[k - 1] : 0)) / P[P.length - 1].s) * (P.length - 1))), p = P[i];
    for (let j = Math.max(0, i - 12); j <= Math.min(P.length - 1, i + 12); j += 2) if (Math.abs(P[j].courbure) > courbe) return null;
    const nx = -p.tz * c, nz = p.tx * c, t = c > 0 ? r.surLargeurD : r.surLargeurG, e = r.largeur / 2 + (t ? t[i] : 0);
    return { l: { x: p.x + nx * e, z: p.z + nz * e, cap: Math.atan2(nz, nx) }, r, p };
  };
  /** Rien de solide sur l'accès : glissière, borne, panneau. */
  const accesLibre = (l: Repere, large: number) => verdicts.dire(() => accesDegage(l, large)), accesDegage = (l: Repere, large: number) => {
    if (EMPRISES_CAMPAGNE.some(([px, pz]) => { const q = localDe(l, px, pz); return q.x > -1 && q.x < 12 && Math.abs(q.z) < large / 2 + 0.7; })) return false;
    for (const x of [1, 5, 9]) { const p = mondeDe(l, x, 0); for (const o of carte.autour(p.x, p.z)) { if (("mobilier" in o && o.mobilier?.famille === "panneau") || (o.forme === undefined && (o.nom === "un arbre" || o.nom === "un rocher"))) continue; const n = o.forme === "segment" ? 6 : 0; for (let i = 0; i <= n; i++) { const q = o.forme === "segment" ? localDe(l, o.x1 + ((o.x2 - o.x1) * i) / n, o.z1 + ((o.z2 - o.z1) * i) / n) : localDe(l, o.x, o.z); if (q.x > -1 && q.x < 12 && Math.abs(q.z) < large / 2 + 0.7) return false; } } }
    return true;
  };
  const biomeEn = (x: number, z: number) => d.lireBiome(x, z);

  const ampleur = total / 1000, visees = { fermes: Math.round(ampleur / 5.5), enclos: Math.round(ampleur / 2.6), massifs: Math.round(ampleur / 2.3) };
  const fermes: Ferme[] = [], enclos: Enclos[] = [], massifs: Massif[] = [];
  const poserEnclos = (l: Repere, x0: number, prof: number, z0: number, z1: number, recul: number): boolean => {
    const x1 = x0 + prof, c = mondeDe(l, (x0 + x1) / 2, (z0 + z1) / 2), e = ESPECES[biomeEn(c.x, c.z)], t = h(), n = h(), g = Math.floor(h() * 1e9), robe = h(); if (!e || !libre(l, x0, x1, z0, z1, 0.2, 9, recul)) return false;
    const espece = e[Math.floor(t * e.length)], aire = (x1 - x0) * (z1 - z0);
    const E: Enclos = { l, x0, x1, z0, z1, espece, n: Math.max(3, Math.min(espece === "mouton" ? 13 : 8, Math.round(aire / (espece === "mouton" ? 150 : 260) * (0.7 + 0.6 * n)))), graine: g, robe, x: c.x, z: c.z, r: 0 }; E.r = rayonTerrain(E); enclos.push(E); ranger({ ...E, r: E.r + 2 }); return true;
  };
  for (let essai = 0; essai < visees.fermes * 45 && fermes.length < visees.fermes; essai++) {
    const q = auBord(0.0022), m = h() < 0.5 ? 1 : -1, g = Math.floor(h() * 1e9); if (!q) continue;
    const { l } = q, X0 = 11, P = PLAN_FERME, B = biomeEn(l.x, l.z); if (B !== "plaine" && B !== "foret" && B !== "cote" && B !== "montagne") continue;
    const c = mondeDe(l, X0 + P.P / 2, 0); if (fermes.some((f) => Math.hypot(f.x - c.x, f.z - c.z) < 650) || !libre(l, X0, X0 + P.P, P.w0, P.w1, P.pente!, 3.6, 9) || !accesLibre(l, 5)) continue;
    const r = Math.hypot(P.P, P.w1 - P.w0) / 2, fond: Fond = { l: { id: "", nom: "", zone: "", genre: "quartier", bord: 0, ...l } as Fond["l"], plan: P, x0: X0, z0: 0, m, zA: 0, large: 5, xRoute: 0.05, passage: null, facade: null, etals: [], cx: c.x, cz: c.z, r };
    fermes.push({ fond, style: B === "montagne" ? "chalet" : B === "cote" || h() < 0.4 ? "pierre" : "bois", graine: g, x: c.x, z: c.z, r }); ranger({ x: c.x, z: c.z, r: r - 4 });
    // Prés de la ferme, de part et d'autre de la cour
    for (const s of [-1, 1]) { const L = 34 + h() * 26, prof = 30 + h() * 20, a = P.w1 + 9; poserEnclos(l, 13, prof, s > 0 ? a : -a - L, s > 0 ? a + L : -a, 10); }
  }
  for (let essai = 0, n = 0; essai < visees.enclos * 25 && n < visees.enclos; essai++) {
    const q = auBord(0.004), L = 30 + h() * 34, prof = 26 + h() * 26; if (!q) continue;
    if (enclos.some((e) => Math.hypot(e.x - q.l.x, e.z - q.l.z) < 260) || !accesLibre(q.l, OUVERTURE)) continue;
    if (poserEnclos(q.l, 11, prof, -L / 2, L / 2, 9)) n++;
  }
  for (let essai = 0; essai < visees.massifs * 25 && massifs.length < visees.massifs; essai++) {
    const q = auBord(1), t = h(), R = 85 + 85 * h(), e = R * (0.35 + 0.75 * h()), g = Math.floor(h() * 1e9), ph = [h() * 6.28, h() * 6.28, h() * 6.28] as const; if (!q) continue;
    const c = mondeDe(q.l, e, 0), B = biomeEn(c.x, c.z), E = ESSENCES[B], rare = B === "plaine" || B === "cote" ? 0.75 : 1; if (!E || t > rare || ouvrages.some((o) => Math.hypot(o.x - c.x, o.z - c.z) < o.r + R * 1.3)) continue;
    if (massifs.some((m) => Math.hypot(m.x - c.x, m.z - c.z) < (m.r + R * 1.4) * 1.1)) continue;
    // Pas de falaise ni de rivage : le massif tient sur un relief lisible
    const bon = verdicts.dire(() => { const y0 = d.hauteurNaturelle(c.x, c.z); let ok = y0 > 6; for (let k = 0; k < 8 && ok; k++) { const a = (k * Math.PI) / 4, y = d.hauteurNaturelle(c.x + Math.cos(a) * R * 0.8, c.z + Math.sin(a) * R * 0.8); ok = y > 4 && Math.abs(y - y0) < R * 0.45; } return ok; });
    if (bon) massifs.push({ x: c.x, z: c.z, r: R * 1.4, graine: g, phases: ph, essences: [E[0], E[1]], part: E[2] });
  }
  // Grandes forêts : une suite de massifs posés à cheval sur la chaussée, tirés à part. Le massif en `s`, ou null si le terrain, un ouvrage ou une autre forêt l'interdit.
  const PAS_FORET = 185, axes: { x: number; z: number }[] = [];
  const aCheval = (r: TronconRoute, s: number, k: number, hf: () => number, autres: readonly { x: number; z: number }[], ecart: number) => {
    const R = 135 + 30 * hf(), dec = (hf() - 0.5) * 60, graine = Math.floor(hf() * 1e9), phases = [hf() * 6.28, hf() * 6.28, hf() * 6.28] as const;
    const q = r.points[k], x = q.x - q.tz * dec, z = q.z + q.tx * dec, B = biomeEn(x, z), E = B === "plaine" || B === "foret" || B === "montagne" ? ESSENCES[B] : undefined, possible = () => Boolean(E) && routeAGibier(r, s) && !ouvrages.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 60) && !autres.some((o) => Math.hypot(o.x - x, o.z - z) < ecart);
    const bon = verdicts.dire(() => { if (!possible()) return false; const y0 = d.hauteurNaturelle(x, z); let ok = y0 > 6; for (let a = 0; a < 8 && ok; a++) { const y = d.hauteurNaturelle(x + Math.cos((a * Math.PI) / 4) * R * 0.8, z + Math.sin((a * Math.PI) / 4) * R * 0.8); ok = y > 4 && Math.abs(y - y0) < R * 0.55; } return ok; });
    return bon ? { x, z, r: R * 1.4, graine, phases, E: E! } : null;
  };
  const planter = (suite: readonly NonNullable<ReturnType<typeof aCheval>>[]) => {
    const [a, b, part] = suite[0].E; // une seule essence d'un bout à l'autre
    for (const { E: _, ...m } of suite) { const massif: Massif = { ...m, essences: [a, b], part }; massifs.push(massif); axes.push(massif); }
  };
  // Quelques traversées de plusieurs kilomètres d'abord : la plus longue suite possible sur une petite route, loin les unes des autres.
  const hl = alea(d.graine * 6113 + 0x10f6), longues = avant.filter((r) => r.points[r.points.length - 1].s > 2000 && routeAGibier(r, 0)).map((r) => ({ r, t: hl() })).sort((a, b) => a.t - b.t);
  for (let n = 0, i = 0; i < longues.length && n < Math.round(ampleur / 70); i++) {
    const { r } = longues[i], L = r.points[r.points.length - 1].s, deja = axes.slice(); let suite: NonNullable<ReturnType<typeof aCheval>>[] = [], meilleure = suite;
    for (let s = 90, k = 0; s < L - 60 && suite.length < 22; s += PAS_FORET) {
      while (k < r.points.length - 1 && r.points[k].s < s) k++;
      const m = aCheval(r, s, k, hl, deja, 1500); if (m) suite.push(m); else suite = [];
      if (suite.length > meilleure.length) meilleure = suite;
    }
    if (meilleure.length >= 12) { planter(meilleure); n++; }
  }
  // Puis des forêts d'un kilomètre environ.
  const hf = alea(d.graine * 7907 + 0xf0e7), candidates = avant.filter((r) => r.points[r.points.length - 1].s > 900 && routeAGibier(r, 0));
  for (let essai = 0, n = 0; essai < 400 && n < Math.round(ampleur / 22) && candidates.length; essai++) {
    const r = candidates[Math.floor(hf() * candidates.length)], L = r.points[r.points.length - 1].s, voulu = 5 + Math.floor(hf() * 4), s0 = 120 + hf() * Math.max(1, L - 240 - PAS_FORET * voulu), deja = axes.slice(), suite: NonNullable<ReturnType<typeof aCheval>>[] = [];
    for (let i = 0, k = 0; i < voulu; i++) {
      const s = s0 + i * PAS_FORET; if (s > L - 120) break;
      while (k < r.points.length - 1 && r.points[k].s < s) k++;
      const m = aCheval(r, s, k, hf, deja, 1300); if (!m) break; suite.push(m);
    }
    if (suite.length >= 4) { planter(suite); n++; }
  }

  // ===== Maisons, hameaux et chemins : tirages à part, sur les places restées libres =====
  const habitations = placerHabitations(carte, d, {
    h: alea(d.graine * 104729 + 0x7a11), pluie, facette, libre, verdict: (f) => verdicts.dire(f), ordonner: (f) => verdicts.ordonner(f), ranger, fermes, ronds: [...pris.filter((o) => !larges.has(o)), ...prendre(d.noeuds, (n) => (n.rayon ?? 12) + 5), ...ouvrages],
    pris: [...fermes.map((f) => ({ l: f.fond.l, rect: [0, f.fond.x0 + f.fond.plan!.P, PLAN_FERME.w0, PLAN_FERME.w1] as Rect })), ...enclos.map((e) => ({ l: e.l, rect: [e.x0, e.x1, e.z0, e.z1] as Rect }))],
  });
  fermes.push(...habitations.fermes); const { reseau } = habitations;

  // ===== Forêts : arbres semés à l'approche, les mêmes pour le rendu et les chocs =====
  const grilleM = new Map<number, Massif[]>(), caseM = (x: number, z: number) => cle(Math.floor(x / 200), Math.floor(z / 200));
  const inscrire = (m: Massif) => { for (let i = Math.floor((m.x - m.r) / 200); i <= Math.floor((m.x + m.r) / 200); i++) for (let j = Math.floor((m.z - m.r) / 200); j <= Math.floor((m.z + m.r) / 200); j++) { const k = cle(i, j), l = grilleM.get(k); if (l) l.push(m); else grilleM.set(k, [m]); } }; massifs.forEach(inscrire);
  /** Profondeur dans le massif : contour lobé, 0 en lisière, 1 au cœur, négatif dehors. */
  const profondeur = (m: Massif, x: number, z: number) => { const dx = x - m.x, dz = z - m.z, a = Math.atan2(dz, dx), [p, q, s] = m.phases; return 1 - Math.hypot(dx, dz) / ((m.r / 1.4) * (1 + 0.2 * Math.sin(2 * a + p) + 0.12 * Math.sin(3 * a + q) + 0.07 * Math.sin(7 * a + s))); };
  const RES = { m: null as unknown as Massif, k: 0 };
  const plages = d.lieux.filter((l) => l.anse);
  /** Ni arbre ni litière sur le sable et sa rive. */
  const greve = (x: number, z: number) => sableEn(plages, x, z, 5) > 0;
  const foret = (x: number, z: number) => { RES.k = 0; if (greve(x, z)) return null; for (const m of grilleM.get(caseM(x, z)) ?? []) { const k = profondeur(m, x, z); if (k > RES.k) { RES.m = m; RES.k = k; } } return RES.k > 0 ? RES : null; };
  // Champs autour des habitations, une fois les forêts connues
  const cote = (c: number) => c + (h2() < 0.5 ? 0 : Math.PI / 2), h2 = alea(d.graine * 60013 + 0xc4a3), champs = semerChamps(carte, {
    h: h2, graine: d.graine * 7331 + 0x51ab, poses: fournie ? CHAMPS_POSES[d.id] ?? null : null, reseau, facette, foret: (x, z) => foret(x, z) !== null, sites: [
      ...fermes.map((f) => ({ x: f.x, z: f.z, cap: cote(f.fond.l.cap), n: 4 })), ...habitations.hameaux.map((q) => ({ x: q.x, z: q.z, cap: cote(q.maisons[0].fond.l.cap), n: 4 })),
      ...habitations.maisons.filter((m) => m.acces === "chemin").map((m) => ({ x: m.x, z: m.z, cap: cote(m.fond.l.cap), n: m.graine % 3 ? 1 : 2 })),
    ] });

  // Bois et bosquets des départementales ajoutées, d'un côté puis de l'autre : tirés à part et en dernier, ils ne déplacent rien.
  const hp = alea(d.graine * 5147 + 0x2b9d); let cote1 = 1;
  for (const r of d.routes) if (estPlaisir(r.id)) for (let s = 140 + hp() * 120, k = 0; s < r.points[r.points.length - 1].s - 130; s += 420 + hp() * 380) {
    while (k < r.points.length - 1 && r.points[k].s < s) k++;
    const R = 62 + 62 * hp(), e = (r.largeur / 2 + R * (0.75 + 0.45 * hp())) * cote1, q = r.points[k], x = q.x - q.tz * e, z = q.z + q.tx * e, E = ESSENCES[biomeEn(x, z)], y0 = d.hauteurNaturelle(x, z), m = { x, z, r: R * 1.4, graine: Math.floor(hp() * 1e9), phases: [hp() * 6.28, hp() * 6.28, hp() * 6.28] as const };
    cote1 = -cote1; if (!E || y0 < 6) continue; let bon = true;
    for (let a = 0; a < 8 && bon; a++) { const y = d.hauteurNaturelle(x + Math.cos((a * Math.PI) / 4) * R * 0.8, z + Math.sin((a * Math.PI) / 4) * R * 0.8); bon = y > 4.5 && Math.abs(y - y0) < R * 0.5; }
    const libreDe = (l: readonly { x: number; z: number; r: number }[], f: number) => !l.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + m.r * f);
    if (!bon || !libreDe(champs.parcelles, 1) || !libreDe(fermes, 0.8) || !libreDe(enclos, 0.8) || !libreDe(habitations.maisons, 0.8) || !libreDe(massifs, 0.7) || !libreDe(ouvrages, 1)) continue;
    const massif: Massif = { ...m, essences: [E[0], E[1]], part: E[2] }; massifs.push(massif); inscrire(massif);
  }

  interface Etat { p: Peuplement; ligne: number; N: number; h: () => number; pts: { x: number; z: number; recul: number }[]; pris: Rond[] }
  const etats = new Map<Massif, Etat>(), troncs = new Map<number, Obstacle[]>(), caseT = (x: number, z: number) => (Math.floor(x / 24) + 4096) * 8192 + Math.floor(z / 24) + 4096;
  // Points de route rangés par cases de 400 m : un massif ne relit pas toute l'île
  const routesPar = new Map<number, [TronconRoute, number][]>(); for (const r of d.routes) for (let i = 0; i < r.points.length; i += 2) { const p = r.points[i], k = Math.floor(p.x / 400) * 8192 + Math.floor(p.z / 400), l = routesPar.get(k); if (l) l.push([r, i]); else routesPar.set(k, [[r, i]]); }
  const peuplement = (m: Massif, ms = Infinity): Peuplement => {
    let e = etats.get(m);
    if (!e) {
      // Recul des arbres : 13 m du bord, plus là où la route tourne, pour voir loin dans le virage
      const pts: Etat["pts"] = [], R = m.r + 60; for (let i = Math.floor((m.x - R) / 400); i <= Math.floor((m.x + R) / 400); i++) for (let j = Math.floor((m.z - R) / 400); j <= Math.floor((m.z + R) / 400); j++) for (const [r, k] of routesPar.get(i * 8192 + j) ?? []) { const p = r.points[k]; if (Math.hypot(p.x - m.x, p.z - m.z) < R) pts.push({ x: p.x, z: p.z, recul: r.largeur / 2 + 13 + Math.min(20, Math.max(0, Math.abs(p.courbure) * 1100 - 5)) }); }
      const N = Math.ceil((2 * m.r) / PAS_ARBRE), p = { n: 0, t: new Float32Array(N * N * 7), buissons: new Float32Array(260 * 5), nb: 0, lisiere: new Float32Array(120 * 2), nl: 0, fini: false };
      etats.set(m, (e = { p, ligne: 0, N, h: alea(m.graine), pts, pris: [] }));
      for (const f of fermes) if (Math.hypot(f.x - m.x, f.z - m.z) < f.r + m.r) e.pris.push(f);
      for (const f of habitations.maisons) if (Math.hypot(f.x - m.x, f.z - m.z) < f.r + m.r) e.pris.push(f);
      for (const f of enclos) if (Math.hypot(f.x - m.x, f.z - m.z) < f.r + m.r) e.pris.push(f);
      for (const o of pris) if (Math.hypot(o.x - m.x, o.z - m.z) < o.r + m.r) e.pris.push(o);
    }
    const { p } = e; if (p.fini) return p;
    const t0 = ms < Infinity ? performance.now() : 0, H = e.h;
    for (const depart = e.ligne; e.ligne < e.N; e.ligne++) {
      if (ms < Infinity && e.ligne > depart && performance.now() - t0 > ms) return p;
      for (let j = 0; j < e.N; j++) {
        // Toujours sept tirages par case : la forêt ne dépend pas de ce qu'on y évite
        const x = m.x - m.r + (e.ligne + 0.5 + (H() - 0.5) * 0.62) * PAS_ARBRE, z = m.z - m.r + (j + 0.5 + (H() - 0.5) * 0.62) * PAS_ARBRE, a = H(), b = H(), c = H(), q = H(), g = H();
        const k = profondeur(m, x, z), buisson = k > -0.05 && k < 0.2 ? a > 0.62 : a > 0.93; if (k < -0.05 || (k < 0 && !buisson)) continue;
        // Deux massifs se recouvrent dans une grande forêt : chaque arbre appartient à celui où il est le plus profond.
        if (foret(x, z) && RES.m !== m) continue;
        // Lisière clairsemée, quelques clairières au cœur
        const creux = Math.sin(x * 0.041 + m.phases[0]) * Math.sin(z * 0.037 + m.phases[1]) > 0.8, arbre = !creux && k > 0 && a < 0.62 + Math.min(0.3, k * 2.2); if (!arbre && !buisson) continue;
        let bon = true; for (const o of e.pris) if ((o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + 3) ** 2) { bon = false; break; }
        if (bon) for (const o of e.pts) { const D = (o.x - x) ** 2 + (o.z - z) ** 2, R = arbre ? o.recul : o.recul - 3; if (D < R * R) { bon = false; break; } }
        if (!bon || bord(x, z) < (arbre ? 13 : 10)) continue;
        const ch = reseau.pres(x, z); if (ch && ch.hors < (arbre ? 2.2 : 1.4)) continue;
        const y = facette(x, z); if (y < 3.4 || greve(x, z)) continue;
        if (!arbre) { if (p.nb < 260) { p.buissons.set([x, y - 0.1, z, 0.55 + 0.75 * b, c], p.nb++ * 5); } if (k < 0.12 && p.nl < 120) p.lisiere.set([x, z], p.nl++ * 2); continue; }
        let gene = false; for (let i = -1; i <= 1 && !gene; i++) for (let w = -1; w <= 1; w++) { const v = carte.plante?.(Math.floor(x / 48) + i, Math.floor(z / 48) + w); if (v && (v.x - x) ** 2 + (v.z - z) ** 2 < 16) { gene = true; break; } } if (gene) continue;
        const rang = c < m.part ? 0 : 1, ech = (0.62 + 0.5 * b) * (0.72 + 0.28 * Math.min(1, k * 5)) * (rang === 0 && m.essences[0] === "sapin" ? 1.3 : 1);
        p.t.set([x, y - 0.3, z, ech, q * 6.283, g, rang], p.n++ * 7);
        const o: Obstacle = { x, z, r: 0.27 * ech, nom: "un arbre" }, u = caseT(x, z), l = troncs.get(u); if (l) l.push(o); else troncs.set(u, [o]);
      }
    }
    p.fini = true; e.pts = []; return p;
  };

  const tronc = (x: number, z: number, r: number) => { for (let i = -1; i <= 1; i += 2) for (let j = -1; j <= 1; j += 2) for (const o of troncs.get(caseT(x + i * r, z + j * r)) ?? []) { const q = o as Rond; if ((q.x - x) ** 2 + (q.z - z) ** 2 < r * r) return q; } return null; };
  // ===== Carte habillée =====
  const base = avecChamps(avecPanneauxGibier(avecHameaux(avecChemins(habiller(carte, [...fermes, ...habitations.maisons].map((f) => f.fond), lieux, pluie), reseau, facette, pluie), d, habitations.hameaux), d, (x, z) => foret(x, z) !== null), champs, pluie);
  // Un panneau tombé au débouché d'un chemin recule de quelques mètres le long de sa route, mât compris
  base.decor?.panneaux.forEach((q, i) => {
    if (!((reseau.pres(q.x, q.z)?.hors ?? 9) < 0.3)) return;
    const mats = base.autour(q.x, q.z).filter((o) => "mobilier" in o && o.mobilier?.famille === "panneau" && o.mobilier.i === i);
    for (const e of [4, -4, 7, -7, 10]) {
      const dx = -Math.sin(q.cap) * e, dz = Math.cos(q.cap) * e;
      if ((reseau.pres(q.x + dx, q.z + dz)?.hors ?? 9) < 0.5 || base.bordRoute!(q.x + dx, q.z + dz) < 0.5) continue;
      q.x += dx; q.z += dz; q.y = base.hauteurSol(q.x, q.z, q.y + 0.5);
      for (const o of mats) if (o.forme === undefined) { o.x += dx; o.z += dz; }
      break;
    }
  });
  const clos = enclos.map((e, i) => ({ e, obs: obstaclesEnclos(e, i) })), grilleE = new Map<number, typeof clos>();
  for (const c of clos) for (let i = Math.floor((c.e.x - c.e.r - 10) / 200); i <= Math.floor((c.e.x + c.e.r + 10) / 200); i++) for (let j = Math.floor((c.e.z - c.e.r - 10) / 200); j <= Math.floor((c.e.z + c.e.r + 10) / 200); j++) { const k = cle(i, j), l = grilleE.get(k); if (l) l.push(c); else grilleE.set(k, [c]); }
  const dansClos = (x: number, z: number, marge: number) => { for (const { e } of grilleE.get(caseM(x, z)) ?? []) { const p = localDe(e.l, x, z); if (p.x > e.x0 - marge && p.x < e.x1 + marge && p.z > e.z0 - marge && p.z < e.z1 + marge) return true; } return false; };
  const out: Carte = {
    ...base,
    autour: (x, z) => {
      const l = base.autour(x, z), ce = grilleE.get(caseM(x, z)), ms = grilleM.get(caseM(x, z)); let r = l;
      if (ce) { r = l.filter((o) => o.forme !== undefined || o.nom !== "un arbre" && o.nom !== "un rocher" || !dansClos(o.x, o.z, 2)); for (const { e, obs } of ce) if (Math.hypot(e.x - x, e.z - z) < e.r + 8) for (const o of obs) { const c = centreObstacle(o); if (Math.hypot(c.x - x, c.z - z) < c.demi + 6) r.push(o); } }
      if (ms) for (const m of ms) if (Math.hypot(m.x - x, m.z - z) < m.r + 30) { peuplement(m, 0.4); if (r === l) r = [...l]; }
      if (ms) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of troncs.get(caseT(x + i * 24, z + j * 24)) ?? []) if (Math.hypot((o as Rond).x - x, (o as Rond).z - z) < (o as Rond).r + 6 && !r.includes(o)) r.push(o);
      return r;
    },
    plante: base.plante && ((ix, iz) => { const p = base.plante!(ix, iz); return p && dansClos(p.x, p.z, 2) ? null : p; }),
  };
  retenirFonds(out, lieux);
  CAMPAGNES.set(out, { verdicts, champs, habitations, fermes, enclos, massifs, facette, peuplement, foret, tronc });
  return out;
}

/** Côtés d'un enclos, portail compris : segments du repère [x1, z1, x2, z2]. Le portail est fermé : il cède comme une travée, un peu plus dur. */
export function cotesEnclos(e: Enclos): { murs: [number, number, number, number][]; battant: [number, number, number, number] } {
  const c = (e.z0 + e.z1) / 2, o = OUVERTURE / 2, { x0, x1, z0, z1 } = e;
  return { murs: [[x0, z0, x0, c - o], [x0, c + o, x0, z1], [x0, z1, x1, z1], [x1, z1, x1, z0], [x1, z0, x0, z0]], battant: [x0, c - o, x0, c + o] };
}
/** Abri et abreuvoir, dans un coin du fond : centre et demi-emprises. */
export const COINS = { ABRI: { x: 3, z: 5, dx: 1.9, dz: 3.2 }, AUGE: { x: 1.5, z: 5, dx: 0.45, dz: 1.3 } } as const;
export const abriEnclos = (e: Enclos) => ({ ...COINS.ABRI, x: e.x1 - COINS.ABRI.x, z: e.z0 + COINS.ABRI.z }), auge = (e: Enclos) => ({ ...COINS.AUGE, x: e.x0 + COINS.AUGE.x, z: e.z1 - COINS.AUGE.z });
/** Travées d'une clôture, dans l'ordre du décor, portail en dernier : chacune cède seule. */
export const traveesEnclos = (e: Enclos): [number, number, number, number][] => [...cotesEnclos(e).murs.flatMap(([x1, z1, x2, z2]) => { const n = Math.max(1, Math.round(Math.hypot(x2 - x1, z2 - z1) / 3.4)); return Array.from({ length: n }, (_, i): [number, number, number, number] => [x1 + ((x2 - x1) * i) / n, z1 + ((z2 - z1) * i) / n, x1 + ((x2 - x1) * (i + 1)) / n, z1 + ((z2 - z1) * (i + 1)) / n]); }), cotesEnclos(e).battant];
/** Rang d'une travée dans toute l'île : `rang de l'enclos × 1000 + travée`. */
export const TRAVEES = 1000;
export function obstaclesEnclos(e: Enclos, rang = 0): Obstacle[] {
  const out: Obstacle[] = [], T = traveesEnclos(e);
  const seg = ([x1, z1, x2, z2]: readonly number[]) => { const a = mondeDe(e.l, x1, z1), b = mondeDe(e.l, x2, z2); return { forme: "segment" as const, x1: a.x, z1: a.z, x2: b.x, z2: b.z, r: 0.12, nom: "une clôture" }; };
  T.forEach((t, i) => out.push({ ...seg(t), casse: i === T.length - 1 ? { energie: 3400, masse: 38, hauteur: 1.2 } : { energie: 1900, masse: 14, hauteur: 1.1 }, mobilier: { famille: "cloture", i: rang * TRAVEES + i } }));
  for (const q of [abriEnclos(e), auge(e)]) { const p = mondeDe(e.l, q.x, q.z); out.push({ forme: "boite", x: p.x, z: p.z, cap: e.l.cap, dl: q.dx, dL: q.dz, nom: "une clôture" }); }
  return out;
}
