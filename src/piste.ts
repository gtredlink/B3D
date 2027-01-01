// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Piste d'essai : une boucle vallonnée. Le même calcul sert à l'image et à la physique. */
import { tenue } from "./physique/terrains.ts";
import type { Obstacle } from "./chocs.ts";
import type { Carte } from "./carte/types.ts";
import type { Garage } from "./garage.ts";
import type { PointRelais } from "./livraisons.ts";
import type { Sol } from "./physique/vehicule.ts";
import { borne, lisse, melange } from "./physique/maths.ts";
import type { Station } from "./stations.ts";

// x, z, altitude
const POINTS: [number, number, number][] = [
  [0, 0, 2], [0, -160, 2], [0, -320, 4], [30, -450, 7], [130, -520, 11], [250, -500, 15], [330, -420, 18],
  [430, -400, 21], [510, -460, 24], [600, -540, 27], [700, -520, 28], [730, -420, 25], [680, -330, 20],
  [560, -290, 15], [505, -245, 13], [500, -195, 12], [545, -155, 11], [640, -110, 10], [730, -30, 11],
  // Boucle est : grandes courbes en montée, crête, descente, puis 700 m de ligne droite.
  [840, 20, 12], [960, -20, 14], [1030, -130, 17], [1020, -270, 21], [1000, -400, 25], [1060, -520, 29], [1190, -570, 32], [1320, -510, 31], [1370, -390, 27],
  [1320, -280, 23], [1240, -190, 19], [1250, -80, 15], [1350, -10, 12], [1450, 60, 10], [1470, 180, 8], [1380, 270, 7], [1230, 290, 6], [1000, 290, 6], [760, 290, 6],
  [560, 270, 5], [440, 190, 4], [350, 145, 3.5], [270, 160, 3], [170, 230, 1], [60, 210, 1], [0, 120, 1.5],
];
export const LARGEUR = 9;
export const PAS_PISTE = 2;
/** Largeur du bas-côté stabilisé, vibreur compris. */
export const ACCOTEMENT = 2.4;
const CELLULE = 24;

export interface PointPiste { x: number; z: number; y: number; tx: number; tz: number; courbure: number; devers: number; s: number }
export interface Projection { s: number; d: number; y: number; devers: number; index: number }

const catmull = (a: number, b: number, c: number, d: number, t: number) =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

function tracer(): PointPiste[] {
  const n = POINTS.length, fin: number[][] = [];
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map((k) => POINTS[(i + k + n) % n]);
    for (let j = 0; j < 60; j++) fin.push([0, 1, 2].map((k) => catmull(a[k], b[k], c[k], d[k], j / 60)));
  }
  const cumul = [0];
  for (let i = 1; i <= fin.length; i++) {
    const p = fin[i % fin.length], q = fin[i - 1];
    cumul.push(cumul[i - 1] + Math.hypot(p[0] - q[0], p[1] - q[1]));
  }
  const total = cumul[fin.length], nb = Math.round(total / PAS_PISTE), pas = total / nb, pts: PointPiste[] = [];
  let k = 0;
  for (let i = 0; i < nb; i++) {
    const s = i * pas;
    while (cumul[k + 1] < s) k++;
    const t = (s - cumul[k]) / (cumul[k + 1] - cumul[k]), p = fin[k], q = fin[(k + 1) % fin.length];
    pts.push({ x: melange(p[0], q[0], t), z: melange(p[1], q[1], t), y: melange(p[2], q[2], t), tx: 0, tz: 0, courbure: 0, devers: 0, s });
  }
  const a = (i: number) => pts[(i + nb) % nb];
  pts.forEach((p, i) => {
    const dx = a(i + 1).x - a(i - 1).x, dz = a(i + 1).z - a(i - 1).z, l = Math.hypot(dx, dz);
    p.tx = dx / l; p.tz = dz / l;
  });
  pts.forEach((p, i) => { p.courbure = (a(i - 2).tx * a(i + 2).tz - a(i - 2).tz * a(i + 2).tx) / (4 * pas); });
  const brut = pts.map((p) => borne(-p.courbure * 3.2, -0.07, 0.07));
  pts.forEach((p, i) => {
    let s = 0;
    for (let j = -12; j <= 12; j++) s += brut[(i + j + nb) % nb];
    p.devers = s / 25;
  });
  return pts;
}

export const PISTE = tracer();
export const LONGUEUR = PISTE.length * (PISTE[1].s - PISTE[0].s);
const PAS_REEL = PISTE[1].s;

const grille = new Map<string, number[]>();
PISTE.forEach((p, i) => {
  const cle = `${Math.floor(p.x / CELLULE)},${Math.floor(p.z / CELLULE)}`;
  const l = grille.get(cle);
  if (l) l.push(i); else grille.set(cle, [i]);
});

/** Point de la piste le plus proche, ou null au-delà d'environ 50 m. d > 0 à droite de la piste. */
export function projeter(x: number, z: number): Projection | null {
  const cx = Math.floor(x / CELLULE), cz = Math.floor(z / CELLULE);
  let mieux = -1, d2 = Infinity;
  for (let i = cx - 2; i <= cx + 2; i++) for (let j = cz - 2; j <= cz + 2; j++) {
    const l = grille.get(`${i},${j}`);
    if (l) for (const k of l) {
      const e = (PISTE[k].x - x) ** 2 + (PISTE[k].z - z) ** 2;
      if (e < d2) { d2 = e; mieux = k; }
    }
  }
  if (mieux < 0) return null;
  const n = PISTE.length;
  let p = PISTE[mieux], along = (x - p.x) * p.tx + (z - p.z) * p.tz, i = mieux;
  if (along < 0) { i = (mieux - 1 + n) % n; p = PISTE[i]; }
  const q = PISTE[(i + 1) % n], dx = q.x - p.x, dz = q.z - p.z, l2 = dx * dx + dz * dz;
  const t = borne(((x - p.x) * dx + (z - p.z) * dz) / l2, 0, 1);
  const tx = melange(p.tx, q.tx, t), tz = melange(p.tz, q.tz, t), l = Math.hypot(tx, tz);
  const px = x - (p.x + dx * t), pz = z - (p.z + dz * t);
  const d = (px * -tz + pz * tx) / l;
  return { s: p.s + t * PAS_REEL, d, y: melange(p.y, q.y, t), devers: melange(p.devers, q.devers, t), index: i };
}

export const collines = (x: number, z: number) =>
  12 + 9 * Math.sin(x * 0.0065 + 1.3) * Math.cos(z * 0.0057) + 4 * Math.sin(x * 0.017 + z * 0.013)
  + 60 * lisse(180, 900, Math.hypot(x - borne(x, 360, 1080), z + 170) - 380);

export const STATION_PISTE: Station = {
  id: "piste-paddock",
  nom: "Station du Paddock",
  x: -12.5,
  z: -28,
  cap: 0,
  marque: "Relais Piste",
  prixEssence: 1.9,
  prise: true,
};

export const GARAGE_PISTE: Garage = {
  id: "garage-paddock",
  nom: "L'Atelier du Virage, Paddock",
  lieu: "Paddock",
  enseigne: "virage",
  x: 13.5,
  z: -28,
  cap: 0,
  specialite: "Circuit & Prépa",
};

export const RELAIS_PISTE: readonly PointRelais[] = [
  { id: "rel-paddock", nom: "Dépôt Paddock", zone: "Paddock", x: 7.2, z: -60, cap: 0, difficulte: 1.0 },
  { id: "rel-nord", nom: "Relais Nord", zone: "Virage Nord", x: 332, z: -412, cap: 1.0, difficulte: 1.1 },
  { id: "rel-sud", nom: "Relais Sud", zone: "Épingle Sud", x: 265, z: 142, cap: 2.3, difficulte: 1.1 },
];

/** Aires d'accès bitumées entre la ligne droite de départ, la station et le garage du paddock. */
export const AIRE_STATION = { xMin: -18.5, xMax: -4.5, zMin: -48, zMax: -8 };
export const AIRE_GARAGE = { xMin: 4.5, xMax: 19.5, zMin: -48, zMax: -8 };
function dansAireStation(x: number, z: number): boolean {
  return (x >= AIRE_STATION.xMin && x <= AIRE_STATION.xMax && z >= AIRE_STATION.zMin && z <= AIRE_STATION.zMax)
    || (x >= AIRE_GARAGE.xMin && x <= AIRE_GARAGE.xMax && z >= AIRE_GARAGE.zMin && z <= AIRE_GARAGE.zMax);
}

export function hauteurSol(x: number, z: number, p = projeter(x, z)): number {
  if (!p) return collines(x, z);
  const bord = LARGEUR / 2 + 1.5, a = Math.abs(p.d);
  const route = p.y + p.devers * borne(p.d, -bord, bord);
  let h = a <= bord ? route : melange(route, collines(x, z), lisse(bord, 46, a));
  if (x >= AIRE_STATION.xMin - 8 && x <= AIRE_STATION.xMax && z >= AIRE_STATION.zMin - 8 && z <= AIRE_STATION.zMax + 8) {
    const tX = lisse(AIRE_STATION.xMin - 8, AIRE_STATION.xMin, x);
    const tZ = Math.min(lisse(AIRE_STATION.zMin - 8, AIRE_STATION.zMin, z), 1 - lisse(AIRE_STATION.zMax, AIRE_STATION.zMax + 8, z));
    h = melange(h, 2.0, tX * tZ);
  }
  if (x >= AIRE_GARAGE.xMin && x <= AIRE_GARAGE.xMax + 8 && z >= AIRE_GARAGE.zMin - 8 && z <= AIRE_GARAGE.zMax + 8) {
    const tX = 1 - lisse(AIRE_GARAGE.xMax, AIRE_GARAGE.xMax + 8, x);
    const tZ = Math.min(lisse(AIRE_GARAGE.zMin - 8, AIRE_GARAGE.zMin, z), 1 - lisse(AIRE_GARAGE.zMax, AIRE_GARAGE.zMax + 8, z));
    h = melange(h, 2.0, tX * tZ);
  }
  return h;
}

export let mouille = false;
export const mettrePluie = (v: boolean) => { mouille = v; };

export function lireSol(x: number, z: number): Sol {
  const p = projeter(x, z), a = p ? Math.abs(p.d) : 99, bord = LARGEUR / 2;
  const h = hauteurSol(x, z, p);
  if (a < bord) {
    const grain = 0.0012 * Math.sin(p!.s * 3.1 + p!.d) + 0.0025 * Math.sin(p!.s * 0.9);
    const peinture = a > bord - 0.35 && a < bord - 0.2;
    return { hauteur: h + grain, mu: (mouille ? 0.65 : 1) * (peinture ? (mouille ? 0.7 : 0.9) : 1), roulement: 0.015, eau: mouille };
  }
  if (dansAireStation(x, z)) {
    return { hauteur: h, mu: mouille ? 0.65 : 1, roulement: 0.015, eau: mouille };
  }
  if (a < bord + 0.9 && Math.abs(PISTE[p!.index].courbure) > 0.006) // vibreur
    return { hauteur: h + 0.012 + 0.01 * Math.sin(p!.s * 5), mu: mouille ? 0.56 : 0.9, roulement: 0.02, eau: mouille };
  if (a < bord + ACCOTEMENT) // bas-côté en grave compactée
    return { hauteur: h + 0.006 * Math.sin(x * 2.3) * Math.sin(z * 2.1), mu: mouille ? 0.5 : 0.74, roulement: 0.03 };
  return { hauteur: h + 0.02 * Math.sin(x * 1.7) * Math.sin(z * 1.9) - 0.02, ...tenue("herbe", mouille) };
}

export function creerCartePiste(autour: (x: number, z: number) => Obstacle[]): Carte {
  const routes = [{
    id: "piste-essai",
    nom: "Piste d'essai",
    zone: "Piste d'essai",
    points: PISTE,
    largeur: LARGEUR,
    voies: 2,
    sensUnique: false,
    vitesseMax: 130,
    surface: "bitume" as const,
    niveau: 0,
    importance: 1,
  }];
  const dep = () => {
    const p = PISTE[0];
    return { x: p.x - p.tz * 2.25, z: p.z + p.tx * 2.25, cap: capPiste(0) };
  };
  return {
    id: "piste",
    nom: `Piste d'essai (${(LONGUEUR / 1000).toFixed(1).replace(".", ",")} km)`,
    rayon: 1700,
    altitudeBase: 0,
    longueurTotale: LONGUEUR,
    estPiste: true,
    stations: [STATION_PISTE],
    garages: [GARAGE_PISTE],
    relais: RELAIS_PISTE,
    lieux: [],
    routes,
    departs: [{ id: "depart-piste", nom: "Ligne de départ", ...dep(), zone: "Piste d'essai" }],
    hauteurSol: (x, z) => hauteurSol(x, z),
    lireSol,
    depart: dep,
    surPlace: () => null, // la piste a son propre repérage (`placer`, main.ts)
    recaler: (x, z) => {
      const i = projeter(x, z)?.index ?? 0;
      const p = PISTE[(i + PISTE.length) % PISTE.length];
      return { x: p.x - p.tz * 2.25, z: p.z + p.tx * 2.25, cap: capPiste((i + PISTE.length) % PISTE.length) };
    },
    autour,
    zoneEn: () => "Piste d'essai",
  };
}

export const capPiste = (i: number) => Math.atan2(PISTE[i].tx, -PISTE[i].tz);

/** Point situé à l'abscisse s et à d mètres à droite de l'axe. */
export function surPiste(s: number, d: number) {
  const n = PISTE.length, r = (((s % LONGUEUR) + LONGUEUR) % LONGUEUR) / PAS_REEL, i = Math.floor(r) % n, t = r - Math.floor(r);
  const p = PISTE[i], q = PISTE[(i + 1) % n], tx = melange(p.tx, q.tx, t), tz = melange(p.tz, q.tz, t);
  return { x: melange(p.x, q.x, t) - tz * d, z: melange(p.z, q.z, t) + tx * d, cap: Math.atan2(tx, -tz), courbure: melange(p.courbure, q.courbure, t) };
}
