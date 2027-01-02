// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Suivi des dégâts véhicule selon l'énergie d'impact. */
import { borne } from "./physique/maths.ts";

export type NomVitre = "pareBrise" | "lunette" | "gauche" | "droite";
/** 0 : intact, 1 : fissuré (feuilleté) ou givré en grains (trempé), 2 : éclaté / absent. */
export type EtatVitre = 0 | 1 | 2;
export type TypeVerre = "feuillete" | "trempe";

export interface ImpactVitre {
  /** Position normalisée sur le pare-brise [0..1] (u gauche->droite, v bas->haut). */
  u: number;
  v: number;
  graine: number;
  /** Taille relative du motif d'étoile (0,32..0,58). */
  taille: number;
}

export interface EtatVitres {
  pareBrise: EtatVitre;
  lunette: EtatVitre;
  gauche: EtatVitre;
  droite: EtatVitre;
  impacts: ImpactVitre[];
}

export interface EtatDegats {
  total: number;                          // 0..1
  avant: number;                          // 0..1
  arriere: number;                        // 0..1
  gauche: number;                         // 0..1
  droite: number;                         // 0..1
  roues: [number, number, number, number]; // [avG, avD, arG, arD] 0..1
  tirage: number;                         // -1..1 biais de direction (volant tordu)
  moteurCasse: boolean;
  /** Moteur arrêté par l'eau, pas par un choc : il se démonte et se nettoie au lieu de se remplacer. */
  noye: boolean;
  /** Ce que les chocs de face ont fait au moteur et au radiateur, 0..1. La tôle froissée (`avant`) n'y compte pas. */
  bloc: number;
  capotPlie: boolean;
  pareChocsAvPerdu: boolean;
  pareChocsArPerdu: boolean;
  aileronPerdu: boolean;
  phareCasse: boolean;
  /** Feux cassés, un bit par coin : avant gauche 1, avant droit 2, arrière gauche 4, arrière droit 8. */
  feuxCasses: number;
  /** Pavillon écrasé par un tonneau, 0..1. */
  toit: number;
  vitres: EtatVitres;
  /** Airbags déjà partis, un bit par groupe (`airbags.ts`) : ils ne repartent qu'une fois changés. */
  airbags: number;
  /** Peinture rayée, un chiffre par case de la caisse (`rayures.ts`) ; vide : intacte. */
  rayures: string;
  /** Part des réparations due par l'assureur d'un autre conducteur, € (`responsabilite.ts`). */
  tiers?: number;
}

export type ZoneDegat = "avant" | "arriere" | "gauche" | "droite";

export interface OptionsImpactDegats {
  annee?: number;
  pays?: string;
  graine?: number;
}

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
  vitresFissurees: NomVitre[];
  vitresBrisees: NomVitre[];
}

/** En dessous (m/s encaissés, 35 km/h), pare-chocs, traverse et capot absorbent tout : ni le moteur ni le radiateur ne sont touchés, même après dix petits chocs. */
export const SEUIL_MOTEUR = 9.7;
/** Moteur atteint : voyant, et puissance qui baisse au-delà. */
export const BLOC_TOUCHE = 0.45;
export const creerVitres = (): EtatVitres => ({
  pareBrise: 0,
  lunette: 0,
  gauche: 0,
  droite: 0,
  impacts: [],
});

export function reparerVitres(v: EtatVitres) {
  v.pareBrise = v.lunette = v.gauche = v.droite = 0;
  v.impacts.length = 0;
}

/**
 * Nature réglementaire du vitrage selon la vitre, le millésime et le pays :
 * - Pare-brise : trempé sur beaucoup d'anciennes avant 1983 hors États-Unis (arrêté français du 20 juin 1983 / CEE-ONU R43) ;
 *   feuilleté depuis (et dès 1968 aux États-Unis sous FMVSS 205).
 * - Lunette arrière et vitres latérales : toujours en verre trempé.
 */
export function typeVerre(vitre: NomVitre, annee = 2020, pays = ""): TypeVerre {
  if (vitre !== "pareBrise") return "trempe";
  if (annee > 0 && annee < 1983 && pays !== "États-Unis") return "trempe";
  return "feuillete";
}

export const creerDegats = (): EtatDegats => ({
  total: 0,
  avant: 0,
  arriere: 0,
  gauche: 0,
  droite: 0,
  roues: [0, 0, 0, 0],
  tirage: 0,
  moteurCasse: false, noye: false, bloc: 0,
  capotPlie: false,
  pareChocsAvPerdu: false,
  pareChocsArPerdu: false, rayures: "",
  aileronPerdu: false,
  phareCasse: false,
  feuxCasses: 0, airbags: 0,
  toit: 0,
  vitres: creerVitres(),
});

/** Copie à enregistrer, ou rien si le véhicule est intact. */
export const garderDegats = (e: EtatDegats): EtatDegats | undefined =>
  e.total > 0.001 || e.rayures || e.airbags || e.moteurCasse || e.feuxCasses || e.roues.some((r) => r > 0) || Object.values(e.vitres).some((x) => typeof x === "number" && x > 0) ? structuredClone(e) : undefined;
/** Remet dans `e` un état enregistré, champ par champ : une valeur absente ou abîmée vaut « intact ». */
export function reprendreDegats(e: EtatDegats, garde: unknown) {
  const lire = (cible: Record<string, unknown>, vu: unknown) => {
    if (!vu || typeof vu !== "object") return;
    for (const [k, x] of Object.entries(cible)) {
      const y = Object.hasOwn(vu, k) ? (vu as Record<string, unknown>)[k] : undefined;
      if (x && typeof x === "object") lire(x as Record<string, unknown>, y);
      else if (typeof y === typeof x && (typeof y !== "number" || Number.isFinite(y))) cible[k] = y;
    }
  };
  reparerDegats(e); e.tiers = 0; lire(e as unknown as Record<string, unknown>, garde);
}

export function reparerDegats(e: EtatDegats) {
  e.tiers = 0;
  e.total = e.avant = e.arriere = e.gauche = e.droite = e.bloc = 0;
  e.roues[0] = e.roues[1] = e.roues[2] = e.roues[3] = 0;
  e.tirage = 0;
  e.moteurCasse = e.noye = false;
  e.capotPlie = false;
  e.pareChocsAvPerdu = false;
  e.pareChocsArPerdu = false;
  e.aileronPerdu = false;
  e.phareCasse = false; e.feuxCasses = e.airbags = 0;
  e.toit = 0; e.rayures = "";
  reparerVitres(e.vitres);
}

function aleaVitre(graine: number): () => number {
  let g = (Math.abs(Math.floor(graine * 7919 + 131)) % 2147483647) || 1;
  return () => {
    g = (g * 16807) % 2147483647;
    return g / 2147483647;
  };
}

/** Place un point d'impact feuilleté du côté touché, sans gêner l'axe central du regard conducteur. */
function ajouterImpactPareBrise(vs: EtatVitres, xLocal: number, intensite: number, graine: number) {
  const rng = aleaVitre(graine + vs.impacts.length * 97 + 7);
  // xLocal < 0 : côté gauche (conducteur). On écarte l'étoile du centre du champ visuel.
  let u: number;
  if (Math.abs(xLocal) < 0.25) u = rng() < 0.55 ? 0.62 + rng() * 0.2 : 0.16 + rng() * 0.14;
  else if (xLocal < 0) u = 0.14 + rng() * 0.2;
  else u = 0.62 + rng() * 0.24;
  let v = 0.22 + rng() * 0.54;
  // Éloigne un deuxième ou troisième impact des précédents.
  for (let essai = 0; essai < 5; essai++) {
    if (vs.impacts.every((p) => Math.hypot(p.u - u, p.v - v) > 0.2)) break;
    u = borne(u + (rng() < 0.5 ? -0.24 : 0.24), 0.12, 0.88);
    v = borne(0.18 + rng() * 0.62, 0.18, 0.82);
  }
  const taille = borne(0.34 + (intensite - 5) / 48 + rng() * 0.08, 0.32, 0.58);
  vs.impacts.push({ u, v, graine: Math.abs(Math.floor(graine + vs.impacts.length * 37)) || 1, taille });
  vs.pareBrise = 1;
}

/** Quelque chose retombe sur le pare-brise : étoilé s'il est feuilleté, givré s'il est trempé. Faux si rien ne change. */
export function heurterPareBrise(e: EtatDegats, xLocal: number, v: number, annee = 2020, pays = ""): boolean {
  const vs = e.vitres; if (vs.pareBrise >= 2 || vs.impacts.length >= 3) return false;
  if (typeVerre("pareBrise", annee, pays) === "feuillete") ajouterImpactPareBrise(vs, xLocal, v, Math.round(v * 100) + 29); else vs.pareBrise = 1;
  return true;
}

/** Une arête de la caisse cogne le sol pendant un tonneau, à `v` m/s. Rend les vitres nouvellement éclatées. */
export function raclerDegats(e: EtatDegats, cote: number, toit: boolean, v: number, annee = 2020, pays = ""): NomVitre[] {
  const f = borne((v - 0.8) / 9, 0, 1), zone = cote < 0 ? "gauche" : "droite";
  const brisees: NomVitre[] = [];
  if (toit) { e.toit = borne(e.toit + 0.35 * f, 0, 1); if (v > 3.5) e.aileronPerdu = true; }
  e[zone] = borne(e[zone] + 0.16 * f, 0, 1);
  e.total = borne(e.total + 0.09 * f, 0, 1);
  if (v > 6 && !toit) e.feuxCasses |= cote < 0 ? 4 : 8;
  if (v > 5 && !toit) { const i = cote < 0 ? 2 : 3; e.roues[i] = Math.min(0.9, e.roues[i] + 0.12 * f); }
  const vs = e.vitres;
  if (vs[zone] < 2 && ((toit && v > 2.0) || (!toit && v > 3.5))) {
    vs[zone] = 2;
    brisees.push(zone);
  }
  if (toit && v > 2.5) {
    if (vs.lunette < 2) {
      if (v > 3.5 || e.toit > 0.35) { vs.lunette = 2; brisees.push("lunette"); }
      else vs.lunette = 1;
    }
    if (vs.pareBrise < 2) {
      const nature = typeVerre("pareBrise", annee, pays);
      if (nature === "feuillete") {
        if (e.toit > 0.55 || vs.impacts.length >= 3) { vs.pareBrise = 2; brisees.push("pareBrise"); }
        else ajouterImpactPareBrise(vs, cote * 0.5, 8 + v, Math.round(e.toit * 1000 + cote * 17 + 11));
      } else {
        if (vs.pareBrise === 1 || e.toit > 0.42) { vs.pareBrise = 2; brisees.push("pareBrise"); }
        else vs.pareBrise = 1;
      }
    }
  }
  return brisees;
}

/** En dessous, la peau du pare-chocs plie et revient, m/s (environ 6 km/h). */
export const SEUIL_TOLE = 1.6;
/** Choc encaissé à partir duquel une moto éclate en morceaux, m/s (160 km/h). En dessous : tôle pliée et quelques pièces perdues. */
export const ECLATEMENT_MOTO = 160 / 3.6;
/**
 * Choc encaissé par une moto, m/s. Lancée contre un rail ou un mur, elle s'y accroche au lieu de glisser comme une auto :
 * une part de la vitesse le long de l'obstacle compte aussi, dès que le contact n'est plus un simple frottement.
 */
export const chocMoto = (vn: number, vt: number) => (vn < 9 ? vn : Math.hypot(vn, vt * 0.6 * Math.min(1, (vn - 9) / 5)));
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

/** Chute (m/s, une douzaine de mètres) au-delà de laquelle le moteur lui-même casse à la réception. */
export const CHUTE_MOTEUR = 15;
/** Réception d'un saut : la coque et les roues prennent, le moteur reste en marche. Posé sur ses supports, il ne reçoit rien de face, même au dixième saut. */
export function encaisserReception(e: EtatDegats, demiLongueur: number, chute: number, intensite: number, moto: boolean): ReturnType<typeof appliquerImpactDegats> {
  const { moteurCasse, bloc } = e, r = appliquerImpactDegats(e, 0, -demiLongueur, intensite, moto);
  if (chute < CHUTE_MOTEUR) { e.moteurCasse = moteurCasse; e.bloc = bloc; r.moteurCasse = false; }
  return r;
}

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
  opt?: OptionsImpactDegats,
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
      vitresFissurees: [],
      vitresBrisees: [],
    };
  }

  const vRef = estMoto ? 21.0 : 26.5; // ~76 km/h moto, ~95 km/h voiture = 100 % dégâts
  const norm = Math.max(0, (intensite - vSeuil) / (vRef - vSeuil));
  e.feuxCasses |= feuxTouches(xLocal, zLocal, choc, estMoto);
  const delta = borne(Math.pow(norm, 1.6), 0.004, 1.0);
  e[zone] = borne(e[zone] + delta * 1.35, 0, 1);
  e.total = borne(e.total + delta, 0, 1);
  const profond = choc >= SEUIL_MOTEUR; if (zone === "avant" && profond) e.bloc = borne(e.bloc + delta * 1.35, 0, 1);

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
  const vitresFissurees: NomVitre[] = [];
  const vitresBrisees: NomVitre[] = [];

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
      if (!e.moteurCasse && (intensite > 18.0 || (profond && e.bloc > 0.88))) {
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

    // Vitrages : aucun dégât sur frôlement / choc de parking (< 4,8 m/s encaissés).
    const vs = e.vitres;
    const graine = opt?.graine ?? Math.abs(Math.round(xLocal * 100 + zLocal * 37 + choc * 19 + e.total * 1000));
    const annee = opt?.annee ?? 2020;
    const pays = opt?.pays ?? "";
    const toucherPareBrise = () => {
      if (vs.pareBrise >= 2) return;
      if (typeVerre("pareBrise", annee, pays) === "feuillete") {
        if (intensite >= 19 || vs.impacts.length >= 3) {
          vs.pareBrise = 2;
          vitresBrisees.push("pareBrise");
        } else {
          ajouterImpactPareBrise(vs, xLocal, intensite, graine);
          vitresFissurees.push("pareBrise");
        }
      } else {
        if (intensite >= 13.5 || vs.pareBrise === 1) {
          vs.pareBrise = 2;
          vitresBrisees.push("pareBrise");
        } else {
          vs.pareBrise = 1;
          vitresFissurees.push("pareBrise");
        }
      }
    };
    const toucherTrempe = (nom: "lunette" | "gauche" | "droite", seuil: number, eclat: number) => {
      if (vs[nom] >= 2 || intensite < seuil) return;
      if (intensite >= eclat || vs[nom] === 1) {
        vs[nom] = 2;
        vitresBrisees.push(nom);
      } else {
        vs[nom] = 1;
        vitresFissurees.push(nom);
      }
    };
    if (zone === "avant" && intensite >= 5.0) toucherPareBrise();
    else if (zone === "arriere") toucherTrempe("lunette", 5.5, 11.5);
    else if (zone === "gauche") { toucherTrempe("gauche", 5.2, 11.0); if (intensite >= 14) toucherPareBrise(); }
    else if (zone === "droite") { toucherTrempe("droite", 5.2, 11.0); if (intensite >= 14) toucherPareBrise(); }

    // Pulvérisation totale à haute vitesse (>= 32 m/s = ~115 km/h, et jusqu'à 200+ km/h)
    if (intensite >= 32) {
      pulverise = true;
      e.total = 1.0;
      e.avant = Math.max(e.avant, 0.96); e.bloc = 1;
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
      for (const nom of ["pareBrise", "lunette", "gauche", "droite"] as const) {
        if (e.vitres[nom] < 2) {
          e.vitres[nom] = 2;
          if (!vitresBrisees.includes(nom)) vitresBrisees.push(nom);
        }
      }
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
    if (!e.moteurCasse && (intensite > 22.0 || (profond && e.total > 0.92))) {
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
    vitresFissurees,
    vitresBrisees,
  };
}
