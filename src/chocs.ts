// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Contacts entre le véhicule du joueur, la circulation et le décor. */
import { contactBoiteFixe, contactBoites, contactRond, contactSegment, corpsDe, heurter, rendre, type Contact2D, type Corps } from "./physique/collisions.ts";
import type { Vehicule } from "./physique/vehicule.ts";
import { tientDebout, TYPES, type Usager } from "./trafic.ts";

export type Obstacle =
  | { forme?: "rond"; x: number; z: number; r: number; nom: string; yMin?: number; yMax?: number; /** Altitude du pied, pour distinguer ce qui est sur un pont de ce qui est dessous. */ pose?: number;
    /** Mobilier qui cède : énergie absorbée (J), masse (kg) et hauteur (m). */
    casse?: { energie: number; masse: number; hauteur: number };
    mobilier?: { famille: "borne" | "lampadaire" | "panneau" | "cloture"; i: number };
    /** Déjà couché : ne gêne plus personne. */
    tombe?: boolean }
  | { forme: "segment"; x1: number; z1: number; x2: number; z2: number; r: number; nom: string; yMin?: number; yMax?: number; pose?: number; /** Altitude de son bout le plus haut, quand il monte vers un pont. */ haut?: number;
    /** Bras de barrière en mousse : il arrête, mais le choc ressenti (m/s) ne dépasse jamais cette valeur. */
    souple?: number;
    /** Travée de clôture : elle cède comme un poteau. */
    casse?: { energie: number; masse: number; hauteur: number }; mobilier?: { famille: "cloture"; i: number }; tombe?: boolean }
  | { forme: "boite"; x: number; z: number; cap: number; dl: number; dL: number; nom: string; yMin?: number; yMax?: number; pose?: number };

export interface TraficChocable {
  usagers: Usager[];
  liberer(o: Usager): void;
  /** Vrai s'il encaisse ce contact et continue sa route. */
  toucher?(o: Usager, vn: number, c?: Contact2D): boolean;
  /** Appelé avant que le choc ne dévie personne. */
  temoigner?(o: Usager): void;
  /** Circulation tenue par un autre joueur. */
  miroir?: boolean;
}

export function centreObstacle(o: Obstacle): { x: number; z: number; demi: number } {
  if (o.forme === "segment") {
    return { x: (o.x1 + o.x2) / 2, z: (o.z1 + o.z2) / 2, demi: Math.hypot(o.x2 - o.x1, o.z2 - o.z1) / 2 + o.r };
  }
  if (o.forme === "boite") return { x: o.x, z: o.z, demi: Math.hypot(o.dl, o.dL) };
  return { x: o.x, z: o.z, demi: o.r };
}

export function testerObstacle(k: Corps, o: Obstacle, y?: number): Contact2D | null {
  if (y !== undefined) {
    if (o.yMin !== undefined && y < o.yMin) return null;
    if (o.yMax !== undefined && y > o.yMax) return null;
  }
  if (o.forme === "segment") return contactSegment(k, o.x1, o.z1, o.x2, o.z2, o.r);
  if (o.forme === "boite") return contactBoiteFixe(k, o.x, o.z, o.cap, o.dl, o.dL);
  return contactRond(k, o.x, o.z, o.r);
}

export interface InfoImpact {
  px: number;
  pz: number;
  nx: number;
  nz: number;
  vn: number;
  /** Vitesse le long de l'obstacle fixe, m/s ; nulle contre un usager. */
  vt?: number;
  nom: string;
  usager?: Usager;
  /** Un mur aplatit toute la face touchée, un poteau s'enfonce en V. */
  forme?: "mur" | "poteau";
}

/**
 * Un poteau qui cède freine le véhicule de l'énergie de sa rupture et de la masse qu'il emporte, sans l'arrêter.
 * Rend la vitesse perdue (m/s), ou -1 s'il tient bon.
 */
export function faucher(k: Corps, o: Obstacle, c: Contact2D): number {
  if (o.forme === "boite" || !o.casse) return -1;
  const { energie, masse } = o.casse, s = k.vx * c.nx + k.vz * c.nz, vn = Math.abs(s);
  if (0.5 * k.m * vn * vn < energie) return -1;
  // Collision parfaitement inélastique avec le poteau, puis énergie de rupture.
  const v1 = (vn * k.m) / (k.m + masse), v2 = Math.sqrt(Math.max(0, v1 * v1 - (2 * energie) / k.m)), perte = vn - v2;
  k.vx -= Math.sign(s) * perte * c.nx; k.vz -= Math.sign(s) * perte * c.nz;
  o.tombe = true;
  return perte;
}

/** Rend la violence du choc le plus fort (m/s), 0 sans contact. */
export function chocs(
  j: Vehicule,
  trafic: TraficChocable,
  autour: (x: number, z: number) => Obstacle[],
  onImpact?: (info: InfoImpact) => void,
  onFauche?: (o: Obstacle, vx: number, vz: number, vitesse: number) => void,
  /** Un usager accidenté heurte le décor à `vn` m/s. */
  onDecor?: (o: Usager, c: Contact2D, vn: number) => void,
  /** Frottement continu le long d'une surface (vitesse tangentielle en m/s). */
  onFrotti?: (vt: number, nom: string, forme: InfoImpact["forme"], c: Contact2D, usager?: Usager) => void,
): number {
  const k = corpsDe(j); let pire = 0, vtPire = 0, nom = "", touche = false, px = j.x, pz = j.z, nx = 0, nz = 1;
  let usager: Usager | undefined, forme: InfoImpact["forme"];
  let frotti = 0, frottiNom = "", frottiForme: InfoImpact["forme"], frottiC: Contact2D | undefined, frottiU: Usager | undefined;
  const formeDe = (o: Obstacle): InfoImpact["forme"] => (o.forme === "segment" || o.forme === "boite" ? "mur" : o.r < 0.6 ? "poteau" : undefined);
  const noter = (vn: number, n: string, c: Contact2D, u?: Usager, f?: InfoImpact["forme"]) => {
    touche = true;
    const vt = Math.abs(k.vx * c.nz - k.vz * c.nx);
    if (vt > frotti) { frotti = vt; frottiNom = n; frottiForme = f; frottiC = c; frottiU = u; }
    if (vn > pire) { pire = vn; vtPire = u ? 0 : vt; nom = n; px = c.px; pz = c.pz; nx = c.nx; nz = c.nz; usager = u; forme = f; }
  };
  for (const o of trafic.usagers) {
    if (o.y !== undefined && Math.abs(o.y - j.y) > 2.5) continue; // sur le pont, ou dessous
    const c = contactBoites(k, o);
    if (!c) continue;
    trafic.temoigner?.(o);
    const vn = heurter(k, o, c); noter(vn, o.nom ?? TYPES[o.type].nom, c, o);
    // Chez un invité, l'hôte décide d'une chute incertaine : en attendant, il vacille.
    if (vn > 1 && !trafic.toucher?.(o, vn, c) && !tientDebout(o, vn, trafic.miroir ? () => 0.999 : undefined)) trafic.liberer(o);
  }
  for (const o of autour(k.x, k.z)) {
    if ("tombe" in o && o.tombe) continue;
    const c = testerObstacle(k, o, j.y);
    if (!c) continue;
    const vx = k.vx, vz = k.vz, perte = faucher(k, o, c);
    if (perte >= 0) {
      const v = Math.hypot(vx, vz), lourd = (o as { casse?: { masse: number } }).casse!.masse > 8;
      // Une auto s'en tire avec une bosse, plus marquée si elle traverse vite une clôture ou son portail. À moto un vrai mât fait tomber, pas une balise souple.
      noter(lourd ? (j.genre === "moto" ? Math.min(v, Math.max(14, v * 0.65)) : o.forme === "segment" ? Math.min(4.8, 2.7 + perte * 0.4 + v * 0.055) : Math.min(3.6, 2.6 + perte * 0.4)) : 0.5, o.nom, c, undefined, "poteau");
      onFauche?.(o, vx, vz, v);
      continue;
    }
    const vn = heurter(k, null, c, o.forme === "segment" ? 0.12 : 0.2, o.forme === "segment" ? 0.18 : 0.35);
    noter(o.forme === "segment" && o.souple !== undefined ? Math.min(vn, o.souple) : vn, o.nom, c, undefined, formeDe(o));
  }
  // Les véhicules du trafic déjà accidentés (libre > 0) rebondissent aussi contre le décor fixe.
  for (const o of trafic.usagers) {
    if (!o.libre) continue;
    for (const obs of autour(o.x, o.z)) {
      if ("tombe" in obs && obs.tombe) continue;
      const c = testerObstacle(o, obs);
      if (!c) continue;
      const vx = o.vx, vz = o.vz;
      if (faucher(o, obs, c) >= 0) onFauche?.(obs, vx, vz, Math.hypot(vx, vz));
      else { const vn = heurter(o, null, c, obs.forme === "segment" ? 0.12 : 0.2, obs.forme === "segment" ? 0.2 : 0.35); if (vn > 1) onDecor?.(o, c, vn); }
    }
  }
  if (!touche) return 0;
  const u0 = j.u, v0 = j.v, w0 = j.lacet;
  rendre(j, k);
  j.subirChoc(j.u - u0, j.v - v0, j.lacet - w0, pire);
  if (frotti > 1 && frottiC) onFrotti?.(frotti, frottiNom, frottiForme, frottiC, frottiU);
  if (pire > 0.3) onImpact?.({ px, pz, nx, nz, vn: pire, vt: vtPire, nom, usager, forme });
  // Les motos chutent sur choc fort ; les voitures encaissent et peuvent caler.
  if (j.genre === "moto" && pire > j.aides.chocs) j.tomber(`choc contre ${nom}`);
  return pire;
}
