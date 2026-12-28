/** Suivi des dégâts véhicule selon l'énergie d'impact. */
import { borne } from "./physique/maths.ts";

export interface EtatDegats {
  total: number;                          // 0..1
  avant: number;                          // 0..1
  arriere: number;                        // 0..1
  gauche: number;                         // 0..1
  droite: number;                         // 0..1
  roues: [number, number, number, number]; // [avG, avD, arG, arD] 0..1
  tirage: number;                         // -1..1 biais de direction (volant tordu)
  moteurCasse: boolean;
  capotPlie: boolean;
  pareChocsAvPerdu: boolean;
  pareChocsArPerdu: boolean;
  aileronPerdu: boolean;
  phareCasse: boolean;
  /** Feux cassés, un bit par coin : avant gauche 1, avant droit 2, arrière gauche 4, arrière droit 8. */
  feuxCasses: number;
  /** Pavillon écrasé par un tonneau, 0..1. */
  toit: number;
}

export type ZoneDegat = "avant" | "arriere" | "gauche" | "droite";

export interface ResultatImpact {
  delta: number;
  zone: ZoneDegat;
  roueTouchee: number;   // -1 sinon 0..3
  rouePerdue: number;    // -1 sinon 0..3
  rouesPerdues: number[]; // liste complète des roues arrachées sur ce choc
  aileronArrache: boolean;
  phareBrise: boolean;
  pareChocsAvArrache: boolean;
  pareChocsArArrache: boolean;
  capotPlie: boolean;
  moteurCasse: boolean;
  pulverise: boolean;    // choc extrême (>= ~115 km/h) : épave totale
}

export const creerDegats = (): EtatDegats => ({
  total: 0,
  avant: 0,
  arriere: 0,
  gauche: 0,
  droite: 0,
  roues: [0, 0, 0, 0],
  tirage: 0,
  moteurCasse: false,
  capotPlie: false,
  pareChocsAvPerdu: false,
  pareChocsArPerdu: false,
  aileronPerdu: false,
  phareCasse: false,
  feuxCasses: 0,
  toit: 0,
});

export function reparerDegats(e: EtatDegats) {
  e.total = e.avant = e.arriere = e.gauche = e.droite = 0;
  e.roues[0] = e.roues[1] = e.roues[2] = e.roues[3] = 0;
  e.tirage = 0;
  e.moteurCasse = false;
  e.capotPlie = false;
  e.pareChocsAvPerdu = false;
  e.pareChocsArPerdu = false;
  e.aileronPerdu = false;
  e.phareCasse = false; e.feuxCasses = 0;
  e.toit = 0;
}

/** Une arête de la caisse cogne le sol pendant un tonneau, à `v` m/s. Bien moins grave qu'un mur à la même vitesse, mais chaque tour compte. */
export function raclerDegats(e: EtatDegats, cote: number, toit: boolean, v: number) {
  const f = borne((v - 0.8) / 9, 0, 1), zone = cote < 0 ? "gauche" : "droite";
  if (toit) { e.toit = borne(e.toit + 0.35 * f, 0, 1); if (v > 3.5) e.aileronPerdu = true; }
  e[zone] = borne(e[zone] + 0.16 * f, 0, 1);
  e.total = borne(e.total + 0.09 * f, 0, 1);
  if (v > 6 && !toit) e.feuxCasses |= cote < 0 ? 4 : 8;
  if (v > 5 && !toit) { const i = cote < 0 ? 2 : 3; e.roues[i] = Math.min(0.9, e.roues[i] + 0.12 * f); }
}

/** En dessous, la peau du pare-chocs plie et revient, m/s (environ 6 km/h). */
export const SEUIL_TOLE = 1.6;
/** Choc encaissé à partir duquel une moto éclate en morceaux, m/s (160 km/h). En dessous : tôle pliée et quelques pièces perdues. */
export const ECLATEMENT_MOTO = 160 / 3.6;
/** Au-delà, la roue avant d'une moto reculée par le choc touche le moteur et freine, m/s encaissés (49 km/h). */
export const FROTTEMENT_ROUE = 13.5;
/** Robustesse : part du choc réellement encaissée par la mécanique. Un peu d'indulgence, pour que le jeu reste jouable après un accrochage. */
export const ROBUSTESSE = 0.8;
/** Au-delà, le choc casse les feux qu'il touche, m/s encaissés (environ 20 km/h). En dessous, on repart avec une bosse et ses phares. */
export const SEUIL_FEUX = 5.6;
/**
 * Feux touchés par un choc de `v` m/s en (x, z) dans le repère du véhicule : ceux du coin, les deux d'un bout si le choc est central ou violent,
 * aucun s'il tombe au milieu d'un flanc. Une moto n'a qu'un phare et qu'un feu.
 */
export function feuxTouches(x: number, z: number, v: number, moto: boolean, demiLongueur = 2.1): number {
  if (v <= SEUIL_FEUX) return 0;
  const bout = z <= 0 ? 1 : 4, long = Math.abs(z) >= Math.abs(x) * 1.1;
  if (moto) return long || Math.abs(z) > 0.6 ? bout * 3 : 0;
  if (Math.abs(z) < demiLongueur - 0.9) return 0;
  return bout * (long && (Math.abs(x) < 0.3 || v > 14) ? 3 : x < 0 ? 1 : 2);
}

/**
 * Force de déformation d'un choc à `v` m/s (1 = 34 cm d'enfoncement). Comme aux essais de choc, l'écrasement croît
 * en ligne droite avec la vitesse, un tiers moins fort qu'en vrai : 3 cm à 9 km/h, 8 cm à 15 km/h, 21 cm à 30 km/h, 43 cm à 56 km/h.
 */
export const enfoncementChoc = (v: number) => (v <= SEUIL_TOLE ? 0 : borne(((v - SEUIL_TOLE) * 0.031) / 0.34, 0.05, 1.9));

/**
 * Applique un impact exprimé dans le repère local du véhicule :
 * xLocal > 0 à droite, zLocal < 0 vers l'avant (convention Three.js du modèle).
 * intensite = vitesse normale d'impact en m/s.
 * La tôle marque dès l'allure du pas (enfoncementChoc) ; la mécanique, elle, ne souffre vraiment qu'à partir d'une trentaine de km/h.
 */
export function appliquerImpactDegats(
  e: EtatDegats,
  xLocal: number,
  zLocal: number,
  choc: number,
  estMoto: boolean,
): ResultatImpact {
  const intensite = choc * ROBUSTESSE;
  const zone: ZoneDegat = Math.abs(zLocal) >= Math.abs(xLocal) * 1.1
    ? (zLocal <= 0 ? "avant" : "arriere")
    : (xLocal >= 0 ? "droite" : "gauche");

  const vSeuil = (estMoto ? 1.8 : SEUIL_TOLE) * ROBUSTESSE;
  if (intensite < vSeuil) {
    return {
      delta: 0,
      zone,
      roueTouchee: -1,
      rouePerdue: -1,
      rouesPerdues: [],
      aileronArrache: false,
      phareBrise: false,
      pareChocsAvArrache: false,
      pareChocsArArrache: false,
      capotPlie: false,
      moteurCasse: false,
      pulverise: false,
    };
  }

  const vRef = estMoto ? 21.0 : 26.5; // ~76 km/h moto, ~95 km/h voiture = 100 % dégâts
  const norm = Math.max(0, (intensite - vSeuil) / (vRef - vSeuil));
  e.feuxCasses |= feuxTouches(xLocal, zLocal, choc, estMoto);
  const delta = borne(Math.pow(norm, 1.6), 0.004, 1.0);
  e[zone] = borne(e[zone] + delta * 1.35, 0, 1);
  e.total = borne(e.total + delta, 0, 1);

  let roueTouchee = -1;
  let rouePerdue = -1;
  const rouesPerdues: number[] = [];
  let phareBrise = false;
  let aileronArrache = false;
  let pareChocsAvArrache = false;
  let pareChocsArArrache = false;
  let capotPlie = false;
  let moteurCasse = false;
  let pulverise = false;

  if (!estMoto) {
    const cote = xLocal >= 0 ? 1 : 0; // 0 = gauche, 1 = droite
    const avant = zLocal <= 0;
    const idx = avant ? cote : 2 + cote;

    if (intensite > 6) {
      roueTouchee = idx;
      const gain = borne(Math.pow((intensite - 5.5) / 16.0, 1.6), 0.02, 0.95);
      e.roues[idx] = borne(e.roues[idx] + gain, 0, 1);
      if (avant) {
        const signe = cote === 0 ? -1 : 1;
        e.tirage = borne(e.tirage + signe * gain * 0.65, -1, 1);
      }
      if (e.roues[idx] > 0.88 && intensite > 17.5) {
        e.roues[idx] = 1;
        rouePerdue = idx;
        rouesPerdues.push(idx);
      }
    }
    if (zone === "avant") {
      if (!e.phareCasse && (intensite > 4.8 || e.avant > 0.30)) {
        e.phareCasse = true;
        phareBrise = true;
      }
      if (!e.capotPlie && (intensite > 7.5 || e.avant > 0.38)) {
        e.capotPlie = true;
        capotPlie = true;
      }
      if (!e.pareChocsAvPerdu && (intensite > 10 || e.avant > 0.6)) {
        e.pareChocsAvPerdu = true;
        pareChocsAvArrache = true;
      }
      if (!e.moteurCasse && (intensite > 18.0 || e.avant > 0.88)) {
        e.moteurCasse = true;
        moteurCasse = true;
      }
    }
    if (zone === "arriere" && !e.pareChocsArPerdu && (intensite > 10 || e.arriere > 0.58)) {
      e.pareChocsArPerdu = true;
      pareChocsArArrache = true;
    }
    if (!e.aileronPerdu && ((zone === "arriere" && intensite > 12.5) || e.arriere > 0.58 || e.total > 0.80)) {
      e.aileronPerdu = true;
      aileronArrache = true;
    }

    // Pulvérisation totale à haute vitesse (>= 32 m/s = ~115 km/h, et jusqu'à 200+ km/h)
    if (intensite >= 32) {
      pulverise = true;
      e.total = 1.0;
      e.avant = Math.max(e.avant, 0.96);
      e.arriere = Math.max(e.arriere, 0.88);
      e.gauche = Math.max(e.gauche, 0.90);
      e.droite = Math.max(e.droite, 0.90);
      if (intensite >= 44) {
        e.avant = e.arriere = e.gauche = e.droite = 1.0;
      }
      for (let i = 0; i < 4; i++) e.roues[i] = Math.max(e.roues[i], 0.92);
      const aArracher = intensite >= 44 ? [0, 1, 2, 3] : (avant ? [0, 1] : [2, 3]);
      for (const rIdx of aArracher) {
        e.roues[rIdx] = 1.0;
        if (!rouesPerdues.includes(rIdx)) rouesPerdues.push(rIdx);
      }
      if (rouePerdue < 0 && rouesPerdues.length > 0) rouePerdue = rouesPerdues[0];
      if (!e.moteurCasse) { e.moteurCasse = true; moteurCasse = true; }
      if (!e.capotPlie) { e.capotPlie = true; capotPlie = true; }
      if (!e.pareChocsAvPerdu) { e.pareChocsAvPerdu = true; pareChocsAvArrache = true; }
      if (!e.pareChocsArPerdu) { e.pareChocsArPerdu = true; pareChocsArArrache = true; }
      if (!e.aileronPerdu) { e.aileronPerdu = true; aileronArrache = true; }
      if (!e.phareCasse) { e.phareCasse = true; phareBrise = true; }
    }
  } else {
    if (intensite > 5.5) {
      e.tirage = borne(e.tirage + (xLocal >= 0 ? 1 : -1) * delta * 0.55, -1, 1);
    }
    // Gros choc de face : la roue avant frotte contre le moteur dès 50 km/h environ, au plus fort vers 80. Un petit choc n'y touche pas.
    if (zone === "avant" && choc > FROTTEMENT_ROUE) { roueTouchee = 0; e.roues[0] = borne(Math.hypot(e.roues[0], (choc - FROTTEMENT_ROUE) / 9), 0, 1); }
    if (!e.phareCasse && (intensite > 7.5 || e.avant > 0.45)) {
      e.phareCasse = true;
      phareBrise = true;
    }
    if (!e.moteurCasse && (intensite > 22.0 || e.total > 0.92)) {
      e.moteurCasse = true;
      moteurCasse = true;
    }
    if (choc >= ECLATEMENT_MOTO) {
      pulverise = true;
      e.total = 1.0;
      e.avant = e.arriere = e.gauche = e.droite = 1.0;
      if (!e.moteurCasse) { e.moteurCasse = true; moteurCasse = true; }
    }
  }

  return {
    delta,
    zone,
    roueTouchee,
    rouePerdue,
    rouesPerdues,
    aileronArrache,
    phareBrise,
    pareChocsAvArrache,
    pareChocsArArrache,
    capotPlie,
    moteurCasse,
    pulverise,
  };
}
