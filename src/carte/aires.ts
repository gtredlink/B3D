// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Aires d'autoroute : une vraie sortie. Voie de décélération, bretelle, traversée de l'aire à l'écart de la chaussée, bretelle de retour et voie
 * d'insertion ; entre l'aire et l'autoroute, une bande d'herbe et une glissière continue.
 *
 * Tout se fait après les échangeurs, sur l'autoroute déjà tracée : la station garde son identifiant et son nom, et se déplace sur la traversée.
 * Là où rien ne convient (relief, bâtiment, autre route, échangeur trop proche), l'ancienne disposition au bord de la chaussée reste en place.
 *
 * Repère d'une aire : `u` mètres dans le sens de la marche (0 : la station), `v` mètres à droite de l'axe de l'autoroute.
 */
import { tirerVehicule, type VehiculeGare } from "../gares.ts";
import { lisse } from "../physique/maths.ts";
import { LARGEUR_PLACE } from "../recharge.ts";
import type { Station } from "../stations.ts";
import { LARGEUR_AUTOROUTE, LARGEUR_BRETELLE, morceau, reglerTrace, RIVE_AUTOROUTE, SURLARGEUR } from "./autoroutes.ts";
import type { NoeudMonde, PointRoute, TronconRoute } from "./types.ts";

type Point = { x: number; z: number };
export interface AireAutoroute {
  station: string; nom: string;
  /** Places de stationnement, nez vers la campagne, et véhicules qui y sont garés. */
  places: { x: number; z: number; cap: number }[];
  garees: (VehiculeGare & { x: number; z: number; cap: number })[];
}
export interface ChantierAires {
  stations: Station[];
  /** Tout ce qu'une aire ne doit pas approcher, avec son rayon. */
  evites: readonly (Point & { r: number })[];
  relief: (x: number, z: number) => number;
  arbres: { x: number; z: number; e: number }[];
}
/** Axe de la traversée, m depuis l'axe de l'autoroute : 16 m d'herbe après la bande d'arrêt d'urgence, plus que la zone de sécurité de 10 m. */
export const AXE_AIRE = 30;
/** Revêtement de la station à droite de la traversée (m) : profondeur, longueur pleine, biseau. */
const PISTE = { prof: 12.5, plat: 22, biseau: 28 }, PARKING = { prof: 13, places: 8, biseau: 12 };
/** Longueurs, m : traversée avant et après la station, bretelle de sortie, bretelle de retour (longue : on y repasse de 50 à l'allure de l'insertion), du musoir au nœud de pleine voie, voie pleine avant lui, biseau ; du nœud à l'échangeur voisin ; milieu du parking. */
const g = { avant: 48, apres: 114, biais: 130, retour: 235, noeud: 70, pleine: 70, biseau: 75, marge: 170, parking: 87 } as const;
/** Écart admis entre le terrain et l'aire, pente admise, et distance maximale à l'ancienne place, m. */
const DENIVELE = 6, PENTE = 0.045, LOIN = 700;

const long = (r: TronconRoute) => r.points[r.points.length - 1].s;
const D = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
/** À moins de `m` : sans racine ni appel de fonction lointain, ce calcul se fait des millions de fois par carte. */
const proche = (a: Point, b: Point, m: number) => { const x = a.x - b.x; if (x > m || x < -m) return false; const z = a.z - b.z; return x * x + z * z < m * m; };
const hasard = (a: number, b: number) => { const k = Math.sin(a * 12.9 + b * 78.2) * 43758.5; return k - Math.floor(k); };
/** Écart à l'axe de l'autoroute le long du parcours. */
const ecart = (u: number) => { const d = u < 0 ? -u - g.avant : u - g.apres; return AXE_AIRE - (AXE_AIRE - RIVE_AUTOROUTE - 1.75) * lisse(0, u < 0 ? g.biais : g.retour, d); };
/** Revêtement ajouté à droite de la traversée. */
const profondeur = (u: number) => Math.max(PISTE.prof * (1 - lisse(PISTE.plat / 2, PISTE.plat / 2 + PISTE.biseau, Math.abs(u))), PARKING.prof * (1 - lisse(demiParking, demiParking + PARKING.biseau, Math.abs(u - g.parking))));
const demiParking = (PARKING.places * LARGEUR_PLACE) / 2 + 0.6;
/** Hauteur à `v` mètres de l'axe : le plan de l'autoroute tant qu'on la touche, puis à plat. */
const libere = (v: number) => 1 - lisse(13, 21, v);

/** Glissières qui séparent une aire de son autoroute : points de l'axe à longer, reportés sur les tronçons une fois les limites posées. */
export type Separations = Map<string, 1 | -1>;
const cle = (p: Point) => `${p.x},${p.z}`;

export function amenagerAires(routes: TronconRoute[], noeuds: NoeudMonde[], c: ChantierAires): { aires: AireAutoroute[]; separations: Separations; gardees: string[] } {
  const aires: AireAutoroute[] = [], separations: Separations = new Map(), gardees: string[] = [];
  for (const s of c.stations) {
    let r: TronconRoute | null = null, k0 = 0, dm = 20;
    for (const q of routes) if (q.autoroute && q.niveau === 0) q.points.forEach((p, i) => { if (!proche(p, s, dm)) return; dm = D(p, s); r = q; k0 = i; });
    if (!r) continue;
    const place = chercher(routes, r, k0, s, c); if (!place) { gardees.push(s.id); continue; }
    aires.push(construire(routes, noeuds, r, k0, s, c, place, separations));
  }
  return { aires, separations, gardees };
}
/** Reporte les glissières de séparation sur les tronçons définitifs. */
export function poserSeparations(routes: readonly TronconRoute[], l: Separations) {
  for (const r of routes) {
    if (!r.autoroute) continue; let i0 = -1, i1 = -1, cote: 1 | -1 = 1;
    r.points.forEach((p, i) => { const q = l.get(cle(p)); if (q) { if (i0 < 0) i0 = i; i1 = i; cote = q; } });
    if (i1 > i0) r.separation = { cote, i0, i1 };
  }
}

interface Place { ic: number; cote: 1 | -1 }
/** La meilleure place le long du tronçon, au plus près de l'ancienne ; null si aucune ne convient. */
function chercher(routes: readonly TronconRoute[], r: TronconRoute, k0: number, s: Station, c: ChantierAires): Place | null {
  const P = r.points, L = long(r), p0 = P[k0], cote = (s.z - p0.z) * p0.tx - (s.x - p0.x) * p0.tz > 0 ? 1 as const : -1 as const;
  // Seule compte la portion où l'aire peut tenir, et pour chaque point d'axe ce qui l'entoure.
  const portee = LOIN + g.apres + g.retour + 20, gene: (Point & { r: number })[] = [], autour = new Map<number, (Point & { r: number })[]>();
  for (const q of c.evites) if (proche(q, p0, portee + 75 + q.r)) gene.push(q);
  for (const q of routes) if (q !== r) for (const p of q.points) if (proche(p, p0, portee + 75 + q.largeur)) gene.push({ x: p.x, z: p.z, r: q.largeur / 2 + 9 });
  const voisins = (i: number) => { let l = autour.get(i); if (!l) autour.set(i, (l = gene.filter((o) => proche(o, P[i], 75 + o.r)))); return l; };
  let mieux: Place | null = null, note = Infinity;
  for (let ic = 0; ic < P.length; ic += 2) {
    const sC = P[ic].s, bout = (u: number) => sC + cote * u, a = bout(-(g.avant + g.biais + g.noeud)), b = bout(g.apres + g.retour + g.noeud);
    if (Math.min(a, b) < g.marge || Math.max(a, b) > L - g.marge || Math.abs(sC - p0.s) > LOIN) continue;
    let pire = 0, pente = 0, libre = true;
    for (let i = 1; i < P.length && libre; i++) {
      const p = P[i], u = (p.s - sC) * cote; if (u < -(g.avant + g.biais) || u > g.apres + g.retour) continue;
      if (Math.abs(p.courbure) > 1 / 500) { libre = false; break; }
      const la = voisins(i);
      if (u > -g.avant && u < g.apres) pente = Math.max(pente, Math.abs(p.y - P[i - 1].y) / (p.s - P[i - 1].s));
      for (let v = 15, fond = ecart(u) + LARGEUR_BRETELLE / 2 + profondeur(u) + 5; v < fond + 5 && libre; v += 5) {
        const w = Math.min(v, fond) * cote, q = { x: p.x - p.tz * w, z: p.z + p.tx * w }, h = c.relief(q.x, q.z), y = p.y + p.devers * w * libere(Math.abs(w));
        pire = Math.max(pire, Math.abs(h - y)); if (h < 2 || pire > DENIVELE || la.some((o) => proche(o, q, o.r))) libre = false;
      }
    }
    const n = Math.abs(sC - p0.s) * 0.012 + pire + pente * 80; if (libre && pente < PENTE && n < note) { note = n; mieux = { ic, cote }; }
  }
  return mieux;
}

function construire(routes: TronconRoute[], noeuds: NoeudMonde[], r: TronconRoute, k0: number, s: Station, c: ChantierAires, { ic, cote }: Place, separations: Separations): AireAutoroute {
  const P = r.points, n = P.length, L = long(r), sC = P[ic].s, U = (p: PointRoute) => (p.s - sC) * cote, nom = s.nom.replace(/\s*\(.*\)\s*/g, "").trim(), id = `aire-${s.id.replace(/^st-/, "")}`;
  // L'ancienne aire disparaît, avec ses longues voies d'accès ; celles des échangeurs, aux deux bouts, restent.
  const nomSur = cote > 0 ? "surLargeurD" as const : "surLargeurG" as const, sur = Float32Array.from(r[nomSur] ?? new Float32Array(n)), stab = Uint8Array.from(r.surLargeurStabilisee ?? new Uint8Array(n)), bout = 146;
  let i0 = k0, i1 = k0; while (i0 > 0 && sur[i0 - 1] > SURLARGEUR * 1.02) i0--; while (i1 < n - 1 && sur[i1 + 1] > SURLARGEUR * 1.02) i1++;
  for (let i = 0; i < n; i++) if ((i >= i0 && i <= i1) || (P[i].s > Math.max(bout, P[i0].s - 172) && P[i].s < Math.min(L - bout, P[i1].s + 172))) { sur[i] = 0; stab[i] = 0; }
  for (let i = 0; i < n; i++) {
    const u = U(P[i]), d = u < 0 ? -u - g.avant - g.biais : u - g.apres - g.retour; // distance au musoir, vers l'extérieur
    sur[i] = Math.max(sur[i], SURLARGEUR * Math.min(1 - lisse(g.noeud + g.pleine, g.noeud + g.pleine + g.biseau, d), lisse(-45, -5, d)));
  }
  r[nomSur] = sur; r.surLargeurStabilisee = stab;

  // Parcours de l'aire, dans le sens de la marche
  const rangs: number[] = []; for (let i = 0; i < n; i++) { const u = U(P[i]); if (u >= -(g.avant + g.biais) && u <= g.apres + g.retour) rangs.push(i); } if (cote < 0) rangs.reverse();
  const points: PointRoute[] = rangs.map((i) => { const p = P[i], v = ecart(U(p)), f = libere(v), w = v * cote; return { x: p.x - p.tz * w, z: p.z + p.tx * w, y: p.y + p.devers * w * f, tx: 0, tz: 0, courbure: 0, devers: p.devers * cote * f, s: 0 }; });
  reglerTrace(points);
  const u = rangs.map((i) => U(P[i])), D0 = Float32Array.from(u, (q) => profondeur(q));
  const noeud = (p: PointRoute, titre: string, voie: NoeudMonde["voie"]) => { const k = noeuds.length; noeuds.push({ id: k, x: p.x, z: p.z, y: p.y, nom: titre, voie, rayon: 0 }); return k; };
  const vers = (but: number) => P.reduce((m, p, i) => (Math.abs(U(p) - but) < Math.abs(U(P[m]) - but) ? i : m), 0), iA = vers(-(g.avant + g.biais + g.noeud)), iB = vers(g.apres + g.retour + g.noeud);
  const nA = noeud(P[iA], `${nom} : sortie et entrée amont`, "divergence"), nB = noeud(P[iB], `${nom} : sortie et entrée aval`, "insertion");
  const kA = u.findIndex((q) => q >= -g.avant), kB = u.filter((q) => q <= g.apres).length - 1, pA = noeud(points[kA], `${nom} : culée d'entrée`, "passage"), pB = noeud(points[kB], `${nom} : culée de sortie`, "passage");
  const voie: TronconRoute = { id, nom, zone: nom, points, largeur: LARGEUR_BRETELLE, voies: 1, sensUnique: true, vitesseMax: 50, surface: "bitume", niveau: 0, importance: 3, aire: s.id, surLargeurD: D0 };
  const lisser = (t: TronconRoute) => { if (!t.surLargeurD || !Array.prototype.some.call(t.surLargeurD, (q: number) => q > 0)) delete t.surLargeurD; return t; };
  const neuves = [
    lisser(morceau(voie, 0, kA, nA, pA, `${id}-sortie`, { nom: `Sortie ${nom}`, bretelle: "sortie", vitesseMax: 70 })),
    morceau(voie, kA, kB, pA, pB, id, { bretelle: "entree", acces: true }),
    lisser(morceau(voie, kB, points.length - 1, pB, nB, `${id}-entree`, { nom: `Entrée d'autoroute, ${nom}`, bretelle: "entree", vitesseMax: 90, limite: 90 })),
  ];

  // Glissière : d'un musoir à l'autre, dès que la place de la planter existe
  rangs.forEach((i, k) => { if (ecart(u[k]) - LARGEUR_BRETELLE / 2 > LARGEUR_AUTOROUTE / 2 + 3.4) separations.set(cle(P[i]), cote); });

  // L'autoroute se coupe aux deux nœuds ; le premier morceau garde son identifiant
  const a = Math.min(iA, iB), b = Math.max(iA, iB), [na, nb] = cote > 0 ? [nA, nB] : [nB, nA], depuis = (i: number) => ({ id: r.depuis?.id ?? r.id, s: (r.depuis?.s ?? 0) + P[i].s });
  const milieu = morceau(r, a, b, na, nb, `${r.id}~aire`, { aire: s.id, depuis: depuis(a) }), fin = morceau(r, b, n - 1, nb, r.noeudArrivee!, `${r.id}~apres`, { depuis: depuis(b) });
  Object.assign(r, morceau(r, 0, a, r.noeudDepart!, na, r.id)); routes.push(milieu, fin, ...neuves);

  // Station, puis places et arbres
  const en = (i: number, v: number) => { const p = P[i]; return { x: p.x - p.tz * v * cote, z: p.z + p.tx * v * cote }; }, S = en(ic, AXE_AIRE + LARGEUR_BRETELLE / 2 + 7.5);
  s.x = S.x; s.z = S.z; s.cap = Math.atan2(P[ic].tx * cote, -P[ic].tz * cote);
  const aire: AireAutoroute = { station: s.id, nom, places: [], garees: [] };
  const p = P[vers(g.parking)], cap = Math.atan2(-p.tz * cote, -p.tx * cote), v = (AXE_AIRE + LARGEUR_BRETELLE / 2 + 7.2 + 2.5) * cote, dec = U(p) - g.parking;
  for (let k = 0; k < PARKING.places; k++) {
    const lo = ((k - (PARKING.places - 1) / 2) * LARGEUR_PLACE - dec) * cote, q = { x: p.x + p.tx * lo - p.tz * v, z: p.z + p.tz * lo + p.tx * v, cap }; aire.places.push(q);
    if (hasard(q.x, q.z) < 0.4) { const h = Math.round(hasard(q.z, q.x) * 1e6), auto = tirerVehicule("auto", "hotel", h, aire.garees.map((o) => o.fiche)); aire.garees.push({ ...auto, ...q, cap: h % 3 ? cap : cap + Math.PI }); }
  }
  // Arbres : au milieu de la bande d'herbe, derrière la glissière, et derrière les places
  const planter = (uA: number, v: number, sel: number) => { const i = vers(uA), q = en(i, v + (hasard(i, sel) - 0.5) * 2.2), h = c.relief(q.x, q.z); if (h > 2 && c.evites.every((o) => D(o, q) > 4)) c.arbres.push({ ...q, e: 0.85 + hasard(sel, i) * 0.4 }); };
  for (let q = -g.avant + 14; q < g.apres - 4; q += 17 + 7 * hasard(q, cote)) planter(q, 20.5, 1);
  for (let q = g.parking - 16; q <= g.parking + 16; q += 8) planter(q, AXE_AIRE + LARGEUR_BRETELLE / 2 + PARKING.prof + 4.5, 2);
  return aire;
}
