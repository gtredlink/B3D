/** Gestion pure des stations-service et du ravitaillement (sans Three.js ni DOM). */
import type { Obstacle } from "./chocs.ts";
import type { Vehicule } from "./physique/vehicule.ts";

export interface Station {
  id: string;
  nom: string;
  x: number;
  z: number;
  /** Cap (rad) de la voie de ravitaillement : avant = (sin cap, -cos cap), droite = (cos cap, sin cap). */
  cap: number;
  marque?: string;
  prixEssence?: number;
}

export interface EtatRavitaillement {
  enZone: boolean;
  station: Station | null;
  enCours: boolean;
  litresAjoutes: number;
  coutAjoute: number;
  pleinFait: boolean;
}

export const RAYON_STATION = 5.5;
export const DEBIT_POMPE = 2.2; // L/s

export function stationProche(
  x: number,
  z: number,
  stations: readonly Station[],
): { station: Station; dist: number; angle: number } | null {
  if (!stations.length) return null;
  let best = stations[0];
  let bestD = Infinity;
  for (const s of stations) {
    const d = Math.hypot(s.x - x, s.z - z);
    if (d < bestD) { bestD = d; best = s; }
  }
  return { station: best, dist: bestD, angle: Math.atan2(best.x - x, -(best.z - z)) };
}

/**
 * Obstacles solides de la station : îlot de pompes et deux piliers d'auvent placés à gauche
 * de la voie de ravitaillement, laissant une voie libre d'environ 4,5 m centrée sur (s.x, s.z).
 */
export function obstaclesStation(s: Station): Obstacle[] {
  const sin = Math.sin(s.cap), cos = Math.cos(s.cap);
  const vers = (lo: number, la: number) => ({ x: s.x + sin * lo + cos * la, z: s.z - cos * lo + sin * la });
  const ilot = vers(0, -3.1);
  const pAv = vers(4.2, -3.1);
  const pAr = vers(-4.2, -3.1);
  const pExtAv = vers(4.2, 3.2);
  const pExtAr = vers(-4.2, 3.2);
  return [
    { forme: "boite", x: ilot.x, z: ilot.z, cap: s.cap, dl: 0.45, dL: 2.3, nom: "la pompe à essence" },
    { forme: "boite", x: pAv.x, z: pAv.z, cap: s.cap, dl: 0.25, dL: 0.25, nom: "le pilier de la station" },
    { forme: "boite", x: pAr.x, z: pAr.z, cap: s.cap, dl: 0.25, dL: 0.25, nom: "le pilier de la station" },
    { forme: "boite", x: pExtAv.x, z: pExtAv.z, cap: s.cap, dl: 0.25, dL: 0.25, nom: "le pilier de la station" },
    { forme: "boite", x: pExtAr.x, z: pExtAr.z, cap: s.cap, dl: 0.25, dL: 0.25, nom: "le pilier de la station" },
    { forme: "boite", x: vers(-5.2, 3.5).x, z: vers(-5.2, 3.5).z, cap: s.cap, dl: 0.66, dL: 0.34, nom: "le totem de la station" },
  ];
}

export function ravitailler(v: Vehicule, stations: readonly Station[], dt: number): EtatRavitaillement {
  const proche = stationProche(v.x, v.z, stations);
  if (!proche || proche.dist > RAYON_STATION) {
    return { enZone: false, station: null, enCours: false, litresAjoutes: 0, coutAjoute: 0, pleinFait: false };
  }
  const s = proche.station;
  const plein = v.carburant >= v.capaciteReservoir - 0.05;
  if (plein || v.vitesse >= 0.8 || v.chute) {
    return { enZone: true, station: s, enCours: false, litresAjoutes: 0, coutAjoute: 0, pleinFait: plein };
  }
  const debit = v.electrique ? 6.5 : DEBIT_POMPE;
  const litresAjoutes = v.remplir(debit * dt);
  const prix = v.electrique ? 0.45 : (s.prixEssence ?? 1.85);
  return {
    enZone: true,
    station: s,
    enCours: litresAjoutes > 0,
    litresAjoutes,
    coutAjoute: litresAjoutes * prix,
    pleinFait: v.carburant >= v.capaciteReservoir - 0.05,
  };
}
