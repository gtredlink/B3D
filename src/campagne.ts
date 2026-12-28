/**
 * Vie de la campagne : fermes, enclos et forêts des mondes procéduraux. Données pures : placement, obstacles et sols.
 * Le décor 3D est dans `modeleCampagne.ts`, les bêtes dans `animaux.ts`.
 *
 * Tirages à part (graine dérivée) : ni les routes, ni les lieux, ni le semis d'arbres existant n'en dépendent.
 * Repère d'un terrain : x s'éloigne de la route depuis le bord de la chaussée, z la longe.
 */
import type { Obstacle } from "./chocs.ts";
import { centreObstacle } from "./chocs.ts";
import type { Biome, Carte, DonneesMonde, PointRoute, TronconRoute } from "./carte/types.ts";
import { type Fond, facettes, fondsDe, habiller, localDe, mondeDe, type Plan, type Repere, retenirFonds } from "./fondLieux.ts";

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

export interface Campagne { fermes: readonly Ferme[]; enclos: readonly Enclos[]; massifs: readonly Massif[]; facette: (x: number, z: number) => number; /** Arbres d'un massif, semés au besoin : `ms` borne le travail de cet appel. */ peuplement(m: Massif, ms?: number): Peuplement; /** Massif qui couvre le point, et sa profondeur (0 en lisière, 1 au cœur). */ foret(x: number, z: number): { m: Massif; k: number } | null; /** Arbre de forêt à moins de `r` mètres. */ tronc(x: number, z: number, r: number): { x: number; z: number } | null }

const CAMPAGNES = new WeakMap<Carte, Campagne>();
export const campagneDe = (c: Carte): Campagne | null => CAMPAGNES.get(c) ?? null;

export function alea(graine: number) {
  let a = graine >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Écarte les terrains (fermes, enclos, massifs) trop près de points occupés : garages, concessions, arrêts… */
export const ecarter = <T extends Rond>(terrains: readonly T[], occupes: readonly { x: number; z: number; r?: number }[], marge = 12): T[] =>
  terrains.filter((t) => !occupes.some((o) => Math.hypot(o.x - t.x, o.z - t.z) < t.r + (o.r ?? 30) + marge));

/** Cour ouverte sur la route : maison à gauche, grange au fond, hangar à droite, silo et ballots. */
export const PLAN_FERME: Plan = {
  P: 41, w0: -21, w1: 21, acces: 0, entree: 0,
  sols: [[[0, 27, -10.5, 13], "gravier"]],
  boites: [
    [[6, 14, -20, -11], "un bâtiment"], [[27.4, 39.5, -13, 6], "un bâtiment"], [[7, 20, 13.8, 20.6], "un bâtiment"],
    [[29.8, 34.2, 9.6, 14], "le silo"], [[23, 26.4, 14, 20.4], "les ballots de paille"], [[17.6, 21.6, 7.4, 9.8], "le tracteur"], [[16.4, 20.6, -13.6, -12.2], "les ballots de paille"],
  ],
  parcs: [], autos: [[10, -8.6, 90, "pickup"]],
  gens: [
    { pts: [[4, -3], [15, -4.6], [25.6, -5], [25.6, 4]] }, { pts: [[15.6, 11], [22.6, 11.4], [22.8, 5.4]] },
    { pts: [[15.4, -9.4]], pose: "discute", vers: 90 }, { pts: [[15.4, -8.5]], pose: "discute", vers: -90 }, { pts: [[8, 4], [13, 10], [6, 10]], enfant: true },
  ],
  pente: 0.13,
};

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
  const pris: Rond[] = [
    ...prendre(d.stations, 34), ...prendre(d.garages, 34), ...prendre(d.concessions ?? [], 46), ...prendre(d.relais, 22), ...prendre(d.lieux, 22), ...lieux.map((f) => ({ x: f.cx, z: f.cz, r: f.r + 3 })),
    ...prendre(d.batiments, (b) => Math.hypot(b.largeur, b.profondeur) / 2 + 5), ...prendre(d.departs, 40), ...prendre(d.noeuds, (n) => (n.rayon ?? 12) + 32), ...occupes.map((o) => ({ x: o.x, z: o.z, r: o.r ?? 30 })),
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
  const libre = (l: Repere, x0: number, x1: number, z0: number, z1: number, pente: number, creux: number, recul: number) => {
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
  const routes = d.routes.filter((r) => deCampagne(r) && r.points[r.points.length - 1].s > 260), cumul: number[] = []; let total = 0;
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
  const accesLibre = (l: Repere, large: number) => {
    for (const x of [1, 5, 9]) { const p = mondeDe(l, x, 0); for (const o of carte.autour(p.x, p.z)) { if (o.forme === undefined && (o.nom === "un arbre" || o.nom === "un rocher")) continue; const n = o.forme === "segment" ? 6 : 0; for (let i = 0; i <= n; i++) { const q = o.forme === "segment" ? localDe(l, o.x1 + ((o.x2 - o.x1) * i) / n, o.z1 + ((o.z2 - o.z1) * i) / n) : localDe(l, o.x, o.z); if (q.x > -1 && q.x < 12 && Math.abs(q.z) < large / 2 + 0.7) return false; } } }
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
    const y0 = d.hauteurNaturelle(c.x, c.z); let bon = y0 > 6;
    for (let k = 0; k < 8 && bon; k++) { const a = (k * Math.PI) / 4, y = d.hauteurNaturelle(c.x + Math.cos(a) * R * 0.8, c.z + Math.sin(a) * R * 0.8); bon = y > 4 && Math.abs(y - y0) < R * 0.45; }
    if (bon) massifs.push({ x: c.x, z: c.z, r: R * 1.4, graine: g, phases: ph, essences: [E[0], E[1]], part: E[2] });
  }

  // ===== Forêts : arbres semés à l'approche, les mêmes pour le rendu et les chocs =====
  const grilleM = new Map<number, Massif[]>(), caseM = (x: number, z: number) => cle(Math.floor(x / 200), Math.floor(z / 200));
  for (const m of massifs) for (let i = Math.floor((m.x - m.r) / 200); i <= Math.floor((m.x + m.r) / 200); i++) for (let j = Math.floor((m.z - m.r) / 200); j <= Math.floor((m.z + m.r) / 200); j++) { const k = cle(i, j), l = grilleM.get(k); if (l) l.push(m); else grilleM.set(k, [m]); }
  /** Profondeur dans le massif : contour lobé, 0 en lisière, 1 au cœur, négatif dehors. */
  const profondeur = (m: Massif, x: number, z: number) => { const dx = x - m.x, dz = z - m.z, a = Math.atan2(dz, dx), [p, q, s] = m.phases; return 1 - Math.hypot(dx, dz) / ((m.r / 1.4) * (1 + 0.2 * Math.sin(2 * a + p) + 0.12 * Math.sin(3 * a + q) + 0.07 * Math.sin(7 * a + s))); };
  const RES = { m: null as unknown as Massif, k: 0 };
  const foret = (x: number, z: number) => { for (const m of grilleM.get(caseM(x, z)) ?? []) { const k = profondeur(m, x, z); if (k > 0) { RES.m = m; RES.k = k; return RES; } } return null; };

  interface Etat { p: Peuplement; ligne: number; N: number; h: () => number; pts: { x: number; z: number; recul: number }[]; pris: Rond[] }
  const etats = new Map<Massif, Etat>(), troncs = new Map<number, Obstacle[]>(), caseT = (x: number, z: number) => (Math.floor(x / 24) + 4096) * 8192 + Math.floor(z / 24) + 4096;
  const peuplement = (m: Massif, ms = Infinity): Peuplement => {
    let e = etats.get(m);
    if (!e) {
      // Recul des arbres : 13 m du bord, plus là où la route tourne, pour voir loin dans le virage
      const pts: Etat["pts"] = []; for (const r of d.routes) for (let i = 0; i < r.points.length; i += 2) { const p = r.points[i]; if (Math.hypot(p.x - m.x, p.z - m.z) < m.r + 60) pts.push({ x: p.x, z: p.z, recul: r.largeur / 2 + 13 + Math.min(20, Math.max(0, Math.abs(p.courbure) * 1100 - 5)) }); }
      const N = Math.ceil((2 * m.r) / PAS_ARBRE), p = { n: 0, t: new Float32Array(N * N * 7), buissons: new Float32Array(260 * 5), nb: 0, lisiere: new Float32Array(120 * 2), nl: 0, fini: false };
      etats.set(m, (e = { p, ligne: 0, N, h: alea(m.graine), pts, pris: [] }));
      for (const f of fermes) if (Math.hypot(f.x - m.x, f.z - m.z) < f.r + m.r) e.pris.push(f);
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
        // Lisière clairsemée, quelques clairières au cœur
        const creux = Math.sin(x * 0.041 + m.phases[0]) * Math.sin(z * 0.037 + m.phases[1]) > 0.8, arbre = !creux && k > 0 && a < 0.62 + Math.min(0.3, k * 2.2); if (!arbre && !buisson) continue;
        let bon = true; for (const o of e.pris) if ((o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + 3) ** 2) { bon = false; break; }
        if (bon) for (const o of e.pts) { const D = (o.x - x) ** 2 + (o.z - z) ** 2, R = arbre ? o.recul : o.recul - 3; if (D < R * R) { bon = false; break; } }
        if (!bon || bord(x, z) < (arbre ? 13 : 10)) continue;
        const y = facette(x, z); if (y < 3.4) continue;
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
  const base = habiller(carte, fermes.map((f) => f.fond), lieux, pluie);
  const clos = enclos.map((e) => ({ e, obs: obstaclesEnclos(e) })), grilleE = new Map<number, typeof clos>();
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
  CAMPAGNES.set(out, { fermes, enclos, massifs, facette, peuplement, foret, tronc });
  return out;
}

/** Côtés d'un enclos, portail compris : segments du repère [x1, z1, x2, z2]. Le battant est ouvert vers l'intérieur. */
export function cotesEnclos(e: Enclos): { murs: [number, number, number, number][]; battant: [number, number, number, number] } {
  const c = (e.z0 + e.z1) / 2, o = OUVERTURE / 2, { x0, x1, z0, z1 } = e;
  return { murs: [[x0, z0, x0, c - o], [x0, c + o, x0, z1], [x0, z1, x1, z1], [x1, z1, x1, z0], [x1, z0, x0, z0]], battant: [x0, c + o, x0 + OUVERTURE * 0.92, c + o + 1.5] };
}
/** Abri et abreuvoir, dans un coin du fond : centre et demi-emprises. */
export const COINS = { ABRI: { x: 3, z: 5, dx: 1.9, dz: 3.2 }, AUGE: { x: 1.5, z: 5, dx: 0.45, dz: 1.3 } } as const;
export const abriEnclos = (e: Enclos) => ({ ...COINS.ABRI, x: e.x1 - COINS.ABRI.x, z: e.z0 + COINS.ABRI.z }), auge = (e: Enclos) => ({ ...COINS.AUGE, x: e.x0 + COINS.AUGE.x, z: e.z1 - COINS.AUGE.z });
export function obstaclesEnclos(e: Enclos): Obstacle[] {
  const { murs, battant } = cotesEnclos(e), out: Obstacle[] = [];
  for (const [x1, z1, x2, z2] of [...murs, battant]) { const a = mondeDe(e.l, x1, z1), b = mondeDe(e.l, x2, z2); out.push({ forme: "segment", x1: a.x, z1: a.z, x2: b.x, z2: b.z, r: 0.12, nom: "une clôture" }); }
  for (const q of [abriEnclos(e), auge(e)]) { const p = mondeDe(e.l, q.x, q.z); out.push({ forme: "boite", x: p.x, z: p.z, cap: e.l.cap, dl: q.dx, dL: q.dz, nom: "une clôture" }); }
  return out;
}
