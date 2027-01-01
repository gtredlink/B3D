// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Gestion pure des stations-service et du ravitaillement (sans Three.js ni DOM). */
import type { Obstacle } from "./chocs.ts";
import type { Vehicule } from "./physique/vehicule.ts";
import { voixDe } from "./audio/voix.ts";
import { type Carburant, prixCarburant } from "./carburants.ts";

export interface Station {
  id: string;
  nom: string;
  x: number;
  z: number;
  /** Cap (rad) de la voie de ravitaillement : avant = (sin cap, -cos cap), droite = (cos cap, sin cap). */
  cap: number;
  marque?: string;
  prixEssence?: number;
  /** Borne au bout de la pompe : paddock, circuits et lieux réels, où aucune borne à part n'existe. Ailleurs, une station ne vend que du carburant. */
  prise?: true;
  /** Bord de la chaussée, en m à droite (+) ou à gauche (−) du centre : le totem se dresse de ce côté, la boutique en face. Absent au paddock et sur les circuits, sans boutique. */
  bord?: number;
}

export interface EtatRavitaillement {
  enZone: boolean;
  station: Station | null;
  enCours: boolean;
  litresAjoutes: number;
  /** Hybride rechargeable branchée pendant le plein. */
  kWhAjoutes: number;
  coutAjoute: number;
  pleinFait: boolean;
  /** Électrique devant une pompe : rien à y prendre. */
  sansPrise?: boolean;
}

export const RAYON_STATION = 5.5;
export const DEBIT_POMPE = 2.2; // L/s
/** Hybride rechargeable, kWh/s de jeu : chargeur bien plus modeste que celui d'une électrique (6,5), une batterie vide se remplit le temps d'un plein. */
export const DEBIT_PRISE = 0.7;

/** Prix moyens en France, décembre 2026 : SP95-E10 et gazole en €/L, recharge publique en €/kWh. */
export const PRIX_ENERGIE = { essence: 1.9, gazole: 1.94, kWh: 0.43 };
/** Prix payé à cette station : chacune s'écarte de la moyenne nationale, dans la même proportion pour les trois énergies. */
export function prixEnergie(v: Pick<Vehicule, "electrique" | "genre"> & { fiche: { architecture: string } }, s: Station): number {
  const e = v.electrique ? "kWh" : voixDe(v.fiche.architecture, v.genre).type === "diesel" ? "gazole" : "essence";
  return PRIX_ENERGIE[e] * ((s.prixEssence ?? PRIX_ENERGIE.essence) / PRIX_ENERGIE.essence);
}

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

/** Totem des prix (m devant, m à droite) : hors de l'auvent, côté chaussée, à l'entrée de l'aire. Aucun pilier devant, dans les deux sens. */
export function placeTotem(s: Station): { lo: number; la: number } {
  if (s.bord === undefined) return { lo: -7.4, la: 4.6 };
  const c = Math.sign(s.bord); return { lo: 8.2 * c, la: c * Math.min(5.6, Math.abs(s.bord) - 0.8) };
}
/** Boutique, dos à la campagne et vitrine vers les pompes. */
export const placeBoutique = (s: Station) => (s.bord === undefined ? null : { la: -Math.sign(s.bord) * 7.55, dl: 2.1, dL: 3.95 });

/**
 * Obstacles solides de la station : îlot de pompes et deux piliers d'auvent placés à gauche
 * de la voie de ravitaillement, laissant une voie libre d'environ 4,5 m centrée sur (s.x, s.z).
 */
export function obstaclesStation(s: Station): Obstacle[] {
  const sin = Math.sin(s.cap), cos = Math.cos(s.cap);
  const vers = (lo: number, la: number) => ({ x: s.x + sin * lo + cos * la, z: s.z - cos * lo + sin * la });
  const ilot = vers(0, -3.1);
  const t = placeTotem(s), b = placeBoutique(s);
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
    { forme: "boite", ...vers(t.lo, t.la), cap: s.cap, dl: 0.75, dL: 0.3, nom: "le totem de la station" },
    ...(b ? [{ forme: "boite" as const, ...vers(0, b.la), cap: s.cap, dl: b.dl, dL: b.dL, nom: "la boutique de la station" }] : []),
  ];
}

/** `choix` : carburant choisi au menu de la pompe ; null, pas encore choisi, rien ne coule ; absent, le bon carburant d'office (véhicule prêté). */
export function ravitailler(v: Vehicule, stations: readonly Station[], dt: number, choix?: Carburant | null): EtatRavitaillement {
  const proche = stationProche(v.x, v.z, stations);
  if (!proche || proche.dist > RAYON_STATION) {
    return { enZone: false, station: null, enCours: false, litresAjoutes: 0, kWhAjoutes: 0, coutAjoute: 0, pleinFait: false };
  }
  const s = proche.station;
  const h = v as Vehicule & { batterie?: number; brancher?(kWh: number): number; fiche: { hybride?: { prise?: unknown } } };
  if (v.electrique && !s.prise) return { enZone: true, station: s, enCours: false, litresAjoutes: 0, kWhAjoutes: 0, coutAjoute: 0, pleinFait: false, sansPrise: true };
  const branchee = Boolean(s.prise && h.fiche.hybride?.prise), charge = () => !branchee || h.batterie! >= 0.999;
  const plein = v.carburant >= v.capaciteReservoir - 0.05 && charge();
  if (plein || v.vitesse >= 0.8 || v.chute) {
    return { enZone: true, station: s, enCours: false, litresAjoutes: 0, kWhAjoutes: 0, coutAjoute: 0, pleinFait: plein };
  }
  const debit = v.electrique ? 6.5 : DEBIT_POMPE;
  const litresAjoutes = choix === null && !v.electrique ? 0 : v.remplir(debit * dt), kWhAjoutes = branchee ? h.brancher!(DEBIT_PRISE * dt) : 0;
  const prix = choix && !v.electrique ? prixCarburant(s, choix) : prixEnergie(v, s);
  return {
    enZone: true,
    station: s,
    enCours: litresAjoutes + kWhAjoutes > 0,
    litresAjoutes,
    kWhAjoutes,
    coutAjoute: litresAjoutes * prix + (kWhAjoutes ? kWhAjoutes * PRIX_ENERGIE.kWh * ((s.prixEssence ?? PRIX_ENERGIE.essence) / PRIX_ENERGIE.essence) : 0),
    pleinFait: v.carburant >= v.capaciteReservoir - 0.05 && charge(),
  };
}
