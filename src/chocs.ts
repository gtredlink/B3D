/** Contacts entre le véhicule du joueur, la circulation et le décor. */
import { contactBoiteFixe, contactBoites, contactRond, contactSegment, corpsDe, heurter, rendre, type Contact2D, type Corps } from "./physique/collisions.ts";
import type { Vehicule } from "./physique/vehicule.ts";
import { TYPES, type Usager } from "./trafic.ts";

export type Obstacle =
  | { forme?: "rond"; x: number; z: number; r: number; nom: string; yMin?: number; yMax?: number }
  | { forme: "segment"; x1: number; z1: number; x2: number; z2: number; r: number; nom: string; yMin?: number; yMax?: number }
  | { forme: "boite"; x: number; z: number; cap: number; dl: number; dL: number; nom: string; yMin?: number; yMax?: number };

export interface TraficChocable {
  usagers: Usager[];
  liberer(o: Usager): void;
}

export function centreObstacle(o: Obstacle): { x: number; z: number; demi: number } {
  if (o.forme === "segment") {
    return { x: (o.x1 + o.x2) / 2, z: (o.z1 + o.z2) / 2, demi: Math.hypot(o.x2 - o.x1, o.z2 - o.z1) / 2 + o.r };
  }
  if (o.forme === "boite") return { x: o.x, z: o.z, demi: Math.hypot(o.dl, o.dL) };
  return { x: o.x, z: o.z, demi: o.r };
}

function testerObstacle(k: Corps, o: Obstacle, y?: number): Contact2D | null {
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
  nom: string;
  usager?: Usager;
}

/** Rend la violence du choc le plus fort (m/s), 0 sans contact. */
export function chocs(
  j: Vehicule,
  trafic: TraficChocable,
  autour: (x: number, z: number) => Obstacle[],
  onImpact?: (info: InfoImpact) => void,
): number {
  const k = corpsDe(j); let pire = 0, nom = "", touche = false, px = j.x, pz = j.z, nx = 0, nz = 1;
  let usager: Usager | undefined;
  const noter = (vn: number, n: string, c: Contact2D, u?: Usager) => {
    touche = true;
    if (vn > pire) { pire = vn; nom = n; px = c.px; pz = c.pz; nx = c.nx; nz = c.nz; usager = u; }
  };
  for (const o of trafic.usagers) {
    const c = contactBoites(k, o);
    if (!c) continue;
    const vn = heurter(k, o, c); noter(vn, TYPES[o.type].nom, c, o);
    if (vn > 1) trafic.liberer(o);
  }
  for (const o of autour(k.x, k.z)) {
    const c = testerObstacle(k, o, j.y);
    if (c) noter(heurter(k, null, c, o.forme === "segment" ? 0.12 : 0.2, o.forme === "segment" ? 0.18 : 0.35), o.nom, c);
  }
  // Les véhicules du trafic déjà accidentés (libre > 0) rebondissent aussi contre le décor fixe.
  for (const o of trafic.usagers) {
    if (!o.libre) continue;
    for (const obs of autour(o.x, o.z)) {
      const c = testerObstacle(o, obs);
      if (c) heurter(o, null, c, obs.forme === "segment" ? 0.12 : 0.2, obs.forme === "segment" ? 0.2 : 0.35);
    }
  }
  if (!touche) return 0;
  const u0 = j.u, v0 = j.v, w0 = j.lacet;
  rendre(j, k);
  j.subirChoc(j.u - u0, j.v - v0, j.lacet - w0, pire);
  if (pire > 0.3) onImpact?.({ px, pz, nx, nz, vn: pire, nom, usager });
  // Les motos chutent sur choc fort ; les voitures encaissent et peuvent caler.
  if (j.genre === "moto" && pire > j.aides.chocs) j.tomber(`choc contre ${nom}`);
  return pire;
}
