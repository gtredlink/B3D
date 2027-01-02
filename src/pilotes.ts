// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Cœur commun des pilotes de circuit : Boucle de l'Eifel, karting, Autodrome d'Azur et piste d'essai.
 * Distinct de la circulation de route (`src/trafic.ts`). Sans DOM ni hasard interne.
 */
import { borne, lisse } from "./physique/maths.ts";

export type NiveauConduite = "prudents" | "realistes" | "imprudents";
export type ModeCircuit = "libre" | "course";
export type GenreErreur = "freinTard" | "corde" | "large" | "sortie" | "arret" | "virgule" | ErreurGrave;
/** Vraies erreurs, rares : freinage trop tardif, trop de gaz en sortie, distance mal jugée, porte fermée trop tard. Seule l'adhérence décide de la suite. */
export type ErreurGrave = "bloque" | "gaz" | "distance" | "porte";
export const estGrave = (f: GenreErreur | null): boolean => f === "bloque" || f === "gaz" || f === "distance" || f === "porte";
/** Erreurs graves par virage pour un pilote moyen ; `FACTEUR_FAUTES` les règle selon le choix fait pour les conducteurs, en plus de leur caractère : au total environ un tiers, un, et deux fois. */
const GRAVES = 0.0026;
export const FACTEUR_FAUTES: Readonly<Record<NiveauConduite, number>> = { prudents: 0.45, realistes: 1, imprudents: 1.8 };

/** Tempérament stable d'un pilote sur circuit. */
export interface Temperament {
  /** 0 : débutant ; 1 : habitué très rapide. */
  niveau: number;
  /** Part de la vitesse possible en virage, et de la puissance employée. */
  part: number; pied: number;
  /** Secondes gardées derrière un autre. */
  distance: number;
  /** Biais personnel de point de freinage (−0,03 tôt à +0,03 tard). */
  freinage: number;
  /** 0 : sage ; 1 : opportuniste. */
  agressivite: number;
  /** 0 : irrégulier ; 1 : très constant. */
  constance: number;
  /** Qualité de ses trajectoires, 0 à 1 : liée au niveau, sans s'y confondre. Un rapide peut couper trop tôt, un lent être très propre. */
  trajectoire: number;
  /** Bonne volonté pour laisser passer : 0 défend sa place, 1 se range dès qu'il vous voit. */
  cooperation: number;
  conduite: NiveauConduite;
  /** Usages oubliés : ne se range pas, colle, double à droite, freine tard, se rabat court. */
  bouche: boolean; colle: boolean; droite: boolean; tard: boolean; rabat: boolean;
}

export interface EtatPilote {
  rythme: number;
  /** Variation du point de freinage au virage en cours. */
  decalFrein: number;
  /** Se range à droite (s restantes). */
  cede: number;
  /** Rétroviseur : secondes avant le prochain coup d'œil, et secondes pendant lesquelles on sait qu'un autre arrive. */
  regard: number; vu: number;
  /** Depuis combien de temps le même est derrière sans vraiment aller plus vite (s). */
  talonne: number;
  /** Appel de phares remarqué (s restantes). */
  appele: number;
  /** Dépassement ou attaque en cours (s restantes) et côté (-1 gauche, +1 droite). */
  double: number; cote: -1 | 1; envie: number;
  /** Attaque préparée au freinage. */
  attaque: boolean;
  /** Défense en course : un seul changement de ligne par approche. */
  defenseCote: -1 | 0 | 1; defenseFaite: boolean; defenseRepos: number;
  drapeauBleu: boolean;
  /** Réduction de traînée aéro actuelle (0 à aspiMax). */
  aspiration: number;
  faute: GenreErreur | null; fauteT: number;
  /** Ampleur de l'erreur grave en cours, 0 à 1, et temps passé au contact d'un autre (s) : le duel fatigue. */
  gravite: number; duel: number;
  /** Un freinage s'annonce dans les secondes qui viennent. */
  annonce: boolean;
  /** Quelqu'un est à hauteur. */
  cotoie: boolean;
  /** Retenue temporaire (s) pour revenir proprement sur la ligne après une erreur. */
  rattrapage: number;
  virage: boolean; hors: boolean;
  /** Accélération lissée (m/s²) et vitesse précédente : au freinage, qui suit paraît arriver vite sans aller plus vite. */
  acc: number; vPrec: number;
  /** Vitesse d'un côté à l'autre de la piste (m/s), et place précédente. */
  lat: number; dPrec: number;
  /** 0 à 1 : certitude acquise que celui de derrière va nettement plus vite. `approche` : depuis combien de temps il fond sur nous (s). */
  vif: number; approche: number;
  /** Temps passé à céder, puis repos si l'autre n'en profite pas (s). */
  cedeT: number; cedeRepos: number;
  /** Ouverture vue depuis (s), véhicule visé, durée de la tentative, échecs face à lui, attente avant la suivante (s). */
  pret: number; cible: number; tentative: number; essais: number; repit: number;
  /** Celui qui suit, celui qui est monté à hauteur ; `rival` vient de doubler : envie de le repasser (s restantes), ou temps pendant lequel on le laisse partir. */
  suiveur: number; flanc: number; rival: number; revanche: number; laisse: number;
  /** Duel avec quelqu'un d'allure proche (s), et ce qu'il en reste dans le sang, 0 à 1 : il roule un peu plus près de sa limite. Secondes laissées pour croiser juste après avoir été doublé. */
  lutte: number; adrenaline: number; croise: number;
  /** Poussée passagère : il freine un peu plus tard, ose un intérieur (s restantes), puis se calme longtemps. */
  elan: number; elanRepos: number;
}

/** Aucun véhicule : le joueur porte déjà le numéro -1. */
const PERSONNE = -2;

export interface VoisinPiste {
  s: number; d: number; v: number; dl: number; dL: number;
  /** -1 pour le joueur, >= 0 pour une autre IA. */
  qui: number;
  lent: boolean;
  double: boolean;
  tours?: number;
  estJoueur?: boolean;
  /** Appels de phares ou pleins phares. */
  phares?: boolean;
}

export interface DangerPiste { s: number; d: number }

export interface ParamsPilote {
  margeLat: number; margeJoueur: number; margeLong: number; margeArret: number; margeBord: number;
  seuilDroit: number; seuilVirage: number; seuilVirageCede: number;
  vMinAspi: number; distAspiMin: number; distAspiMax: number; aspiMax: number;
  distJauneAv: number; distJauneContourne: number; vMinJaune: number; vMinCede: number;
  distBleu: number; distVoisinMax: number; freinRef: number; dureeDouble: number;
  autoriseSortie: boolean; ampFaute: number;
}

export const PARAMS_CIRCUIT: ParamsPilote = {
  margeLat: 0.5, margeJoueur: 0.6, margeLong: 1.5, margeArret: 2, margeBord: 0.3,
  seuilDroit: 1 / 140, seuilVirage: 1 / 140, seuilVirageCede: 1 / 70,
  vMinAspi: 18, distAspiMin: 1.5, distAspiMax: 34, aspiMax: 0.24,
  distJauneAv: 60, distJauneContourne: 90, vMinJaune: 9, vMinCede: 10,
  distBleu: 110, distVoisinMax: 320, freinRef: 8, dureeDouble: 9,
  autoriseSortie: true, ampFaute: 1.5,
};

export const PARAMS_KART: ParamsPilote = {
  margeLat: 0.35, margeJoueur: 0.42, margeLong: 0.6, margeArret: 0.7, margeBord: 0.15,
  seuilDroit: 1 / 40, seuilVirage: 1 / 35, seuilVirageCede: 1 / 25,
  vMinAspi: 11, distAspiMin: 0.6, distAspiMax: 13, aspiMax: 0.26,
  distJauneAv: 24, distJauneContourne: 35, vMinJaune: 5, vMinCede: 5,
  distBleu: 40, distVoisinMax: 90, freinRef: 5, dureeDouble: 5,
  autoriseSortie: false, ampFaute: 0.9,
};

export interface ResultatAspiration { facteur: number; cibleD: number; ecart: number }

export interface MoiPiste {
  s: number; d: number; v: number; dl: number; dL: number; tours?: number;
}

export interface EntreeDecision {
  moi: MoiPiste;
  temp: Temperament;
  st: EtatPilote;
  voisins: readonly VoisinPiste[];
  dangers: readonly DangerPiste[];
  params: ParamsPilote;
  longueur: number;
  demi: number;
  ligneIci: number;
  kIci: number;
  kAvant: number;
  kAxe: number;
  aveugle: boolean;
  vLibre: number;
  freinMax: number;
  mode: ModeCircuit;
  dt: number;
  zoneCones: boolean;
  alea: () => number;
  ligneEn?: (s: number) => number;
  /** Allure permise la plus basse des prochaines secondes : on ne déboîte pas juste avant un freinage si l'on n'est pas dans ses roues. */
  vLoin?: number;
  /** Part des erreurs graves : 0 sans erreur, 1 pour des pilotes réalistes sur piste sèche ; la pluie et des pneus fatigués l'augmentent. */
  risque?: number;
}

export interface DecisionPilote {
  /** Écart visé par rapport à la trajectoire de référence (m). */
  viseEcart: number;
  /** Place absolue tenue sur la piste, ou null si la trajectoire libre est suivie. */
  tenu: number | null;
  plafond: number;
  /** Multiplicateur appliqué à l'anticipation de freinage (> 1 freine plus tard). */
  multFrein: number;
  clignotant: -1 | 0 | 1;
  detresse: boolean;
  deport: boolean;
  aspiration: number;
  /** Vrai si le pilote freine derrière un véhicule presque arrêté. */
  bloqueDevant: boolean;
  pris: boolean;
}

/** Au-dessous de cet écart de vitesse (m/s, environ 18 km/h), celui de devant garde sa trajectoire. */
const ECART_FRANC = 5;

/** Normalise un réglage numérique ou textuel en niveau de conduite. */
export function niveauDe(e: number | string): NiveauConduite {
  if (typeof e === "string") {
    if (e === "prudents" || e === "corrects") return "prudents";
    if (e === "realistes" || e === "accrocheurs") return "realistes";
    return "imprudents";
  }
  return e < 0.5 ? "prudents" : e < 2 ? "realistes" : "imprudents";
}

/** Distance signée minimale de `b` à `a` sur une boucle fermée de longueur `L`. */
export function ecartBoucle(a: number, b: number, L: number): number {
  const q = (((a - b) % L) + L) % L;
  return q > L * 0.5 ? q - L : q;
}

export function creerEtatPilote(): EtatPilote {
  return {
    rythme: 1, decalFrein: 0, cede: 0, regard: 0, vu: 0, talonne: 0, appele: 0, double: 0, cote: -1, envie: 0,
    attaque: false, defenseCote: 0, defenseFaite: false, defenseRepos: 0,
    drapeauBleu: false, aspiration: 0, faute: null, fauteT: 0, rattrapage: 0,
    virage: false, hors: false,
    gravite: 0, duel: 0, annonce: false, cotoie: false,
    acc: 0, vPrec: -1, lat: 0, dPrec: 0, vif: 0, approche: 0, cedeT: 0, cedeRepos: 0, pret: 0, cible: PERSONNE, tentative: 0, essais: 0, repit: 0,
    suiveur: PERSONNE, flanc: PERSONNE, rival: PERSONNE, revanche: 0, laisse: 0, lutte: 0, adrenaline: 0, croise: 0, elan: 0, elanRepos: 0,
  };
}

/** Journée de roulage : de moyens à bons, et un pilote sur dix très bon, qui exploite son véhicule à fond. */
export function niveauPilote(alea: () => number, promeneur = false): number {
  if (promeneur) return 0.15 + 0.35 * alea();
  const h = alea();
  return h < 0.1 ? 0.92 + 0.8 * h : 0.3 + 0.56 * ((h - 0.1) / 0.9);
}

/** Trajectoire propre à chaque niveau : part de la largeur utilisée, et mètres d'avance (mise en virage trop tôt) ou de retard à la corde. */
export function styleLigne(niveau: number, rang: number): { ampleur: number; avance: number } {
  const q = lisse(0.2, 0.92, niveau);
  return { ampleur: 0.5 + 0.5 * q, avance: (rang % 3 === 2 ? -9 : 12) * (1 - q) };
}

/** Temps d'une glissade de l'arrière rattrapée au contre-braquage (s). */
export const DUREE_VIRGULE = 1.7;
/** Lacet d'une virgule, de 0 à 1 vers l'intérieur puis un petit rappel de l'autre côté, `reste` secondes avant la fin. */
export const lacetVirgule = (reste: number): number => { const u = 1 - reste / DUREE_VIRGULE; return u <= 0 || u >= 1 ? 0 : Math.sin(2 * Math.PI * u ** 0.8) * (1 - u) ** 0.8 * 1.45; };

/** Le rare pilote qui a vu et ne se rangera pas, appels de phares ou non. */
export const refuse = (t: Temperament): boolean => t.bouche && t.agressivite > (t.conduite === "imprudents" ? 0.8 : 0.58);
/** Temps passé derrière quelqu'un à allure voisine avant qu'il ne laisse passer de lui-même (s). */
export const patienceDe = (t: Temperament): number => 40 + 60 * (1 - t.cooperation);
/** Temps de réaction à une ouverture ou à un véhicule qui fond sur lui (s). */
export const reactionDe = (t: Temperament): number => 0.25 + 0.35 * borne(1 - 0.6 * t.niveau - 0.4 * t.constance, 0, 1);
/** La minorité qui tente de reprendre sa place ; les autres roulent tranquilles. En course, la plupart des bons s'y essaient. */
export const bagarreur = (t: Temperament, mode: ModeCircuit): boolean => t.niveau > 0.5 && t.agressivite > (mode === "course" ? 0.52 : 0.7);

/** Chance de ne pas se laisser faire : répondre à qui vient de passer, fermer la porte une fois. Presque rien chez un prudent, souvent chez un fonceur, et il faut savoir tenir sa voiture. */
export const hargne = (t: Temperament, mode: ModeCircuit): number => borne((0.02 + t.agressivite ** 1.5) * (0.35 + 0.65 * lisse(0.2, 0.6, t.niveau)) * (mode === "course" ? 1.15 : 1), 0, 0.95);
/** Duel au bout duquel, en roulage libre, celui de devant laisse passer de bon cœur (s). */
const beauJeu = (t: Temperament): number => 45 + 45 * (1 - t.cooperation) + 30 * t.agressivite;

/** Tire un tempérament stable : majorité de bons conducteurs, rares fautifs en réalistes. */
export function tirerTemperament(
  alea: () => number,
  opts: { conduite?: NiveauConduite | number | string; niveau?: number; promeneur?: boolean; plagePart?: readonly [number, number] } = {},
): Temperament {
  const conduite = niveauDe(opts.conduite ?? "realistes");
  const n = opts.niveau ?? niveauPilote(alea, opts.promeneur);
  const galeux = conduite === "prudents" ? 0 : conduite === "realistes" ? 0.08 : 0.40;
  const q = () => alea() < galeux;
  const plage = opts.plagePart;
  const part = plage ? plage[0] + (plage[1] - plage[0]) * n : n > 0.9 ? 0.97 + 0.02 * ((n - 0.9) / 0.1) : 0.82 + 0.13 * (n / 0.9); // journée de roulage : même les moins habiles tiennent un vrai rythme
  const agBase = conduite === "prudents" ? 0.15 + 0.2 * alea() : conduite === "realistes" ? 0.3 + 0.35 * alea() + 0.3 * alea() : 0.6 + 0.4 * alea();
  const consBase = conduite === "prudents" ? 0.84 + 0.13 * n : conduite === "realistes" ? 0.68 + 0.24 * n : 0.48 + 0.28 * n;
  const varFrein = conduite === "prudents" && n > 0.95 ? 0 : (alea() * 2 - 1) * 0.03 * (1 - 0.5 * n);
  // Trois traits tirés à part : deux pilotes de même niveau ne roulent, ne doublent ni ne cèdent de la même façon.
  const trajectoire = borne(n + (alea() + alea() - 1) * 0.35, 0.1, 1), cooperation = borne((conduite === "prudents" ? 0.6 : conduite === "realistes" ? 0.25 : 0.05) + 0.6 * alea() + 0.15 * (0.5 - agBase), 0, 1);
  return {
    niveau: n, trajectoire, cooperation,
    // Un pilote mordant va chercher un peu plus de vitesse, sans jamais dépasser ce que son véhicule permet.
    part: plage ? part : Math.min(Math.max(part, 0.98), part + 0.03 * Math.max(0, agBase - 0.3)),
    pied: 0.84 + 0.16 * lisse(0, 0.6, n),
    distance: (1.5 - 0.95 * n) * (1.15 - 0.5 * agBase),
    freinage: varFrein,
    agressivite: borne(agBase, 0, 1),
    constance: borne(consBase, 0.3, 0.98),
    conduite,
    bouche: q(), colle: q(), droite: q(), tard: q(), rabat: q(),
  };
}

/** Aspiration en ligne droite derrière un véhicule proche dans le même sillage. */
export function calculerAspiration(
  moi: MoiPiste,
  voisins: readonly VoisinPiste[],
  L: number,
  kIci: number,
  params: ParamsPilote,
  out: ResultatAspiration = { facteur: 0, cibleD: moi.d, ecart: 0 },
): ResultatAspiration {
  out.facteur = 0; out.cibleD = moi.d; out.ecart = 0;
  if (Math.abs(kIci) >= params.seuilDroit || moi.v <= params.vMinAspi) return out;
  const dMin = params.distAspiMin, dMax = params.distAspiMax;
  for (let q = 0; q < voisins.length; q++) {
    const a = voisins[q];
    const e = ecartBoucle(a.s, moi.s, L) - a.dL - moi.dL;
    if (e < dMin || e > dMax || a.v < params.vMinAspi * 0.6) continue;
    const lat = Math.abs(a.d - moi.d), maxLat = (a.dl + moi.dl) * 1.15;
    if (lat > maxLat) continue;
    const profilLong = e < 4 ? lisse(dMin, 4, e) : 1 - lisse(dMax * 0.45, dMax, e);
    const profilLat = 1 - lisse(maxLat * 0.35, maxLat, lat);
    const f = params.aspiMax * profilLong * profilLat;
    if (f > out.facteur) { out.facteur = f; out.cibleD = a.d; out.ecart = e; }
  }
  return out;
}

const _aspiTmp: ResultatAspiration = { facteur: 0, cibleD: 0, ecart: 0 };

/** Décision complète d'un pilote de circuit ; écrit dans `out` pour éviter les allocations par pas. */
export function deciderPilote(
  e: EntreeDecision,
  out: DecisionPilote = { viseEcart: 0, tenu: null, plafond: 99, multFrein: 1, clignotant: 0, detresse: false, deport: false, aspiration: 0, bloqueDevant: false, pris: false },
): DecisionPilote {
  const { moi, temp, st, voisins, dangers, params, longueur: L, demi, ligneIci, kIci, kAvant, kAxe, aveugle, vLibre, freinMax, mode, dt, zoneCones, alea, ligneEn } = e;
  const droite = demi - moi.dl - params.margeBord, gauche = -droite;
  const kv = Math.abs(kAxe), virage = Math.abs(kAvant) > params.seuilVirage;
  let plafond = 99, vise = 0, pris = false, multFrein = 1;

  if (st.rattrapage > 0) st.rattrapage = Math.max(0, st.rattrapage - dt);
  if (st.defenseRepos > 0) st.defenseRepos = Math.max(0, st.defenseRepos - dt);
  const reaction = reactionDe(temp), combatif = bagarreur(temp, mode);
  if (st.vPrec >= 0) st.acc += (borne((moi.v - st.vPrec) / dt, -12, 12) - st.acc) * Math.min(1, dt / 0.25);
  st.lat = st.vPrec >= 0 ? borne((moi.d - st.dPrec) / dt, -6, 6) : 0;
  st.vPrec = moi.v; st.dPrec = moi.d;
  st.repit = Math.max(0, st.repit - dt); st.revanche = Math.max(0, st.revanche - dt); st.laisse = Math.max(0, st.laisse - dt); st.cedeRepos = Math.max(0, st.cedeRepos - dt);
  st.croise = Math.max(0, st.croise - dt); st.elanRepos = Math.max(0, st.elanRepos - dt); st.elan = Math.max(0, st.elan - dt);
  if (!virage && st.defenseRepos <= 0 && st.defenseFaite) { st.defenseFaite = false; st.defenseCote = 0; }

  // 1. Drapeau jaune : priorité absolue, annule attaque et défense.
  let danger: DangerPiste | null = null, eDanger = Infinity;
  const porteeJ = params.distJauneAv + moi.v * 4.5;
  for (let q = 0; q < dangers.length; q++) {
    const dg = dangers[q], ec = ecartBoucle(dg.s, moi.s, L);
    if (ec > -15 && ec < porteeJ && ec < eDanger) { danger = dg; eDanger = ec; }
  }
  if (danger) {
    st.double = 0; st.attaque = false; st.defenseCote = 0;
    plafond = Math.max(params.vMinJaune, vLibre * (temp.niveau > 0.9 && temp.tard ? 0.72 : 0.55));
    if (Math.abs(eDanger) < params.distJauneContourne) {
      vise = (danger.d > 0 ? gauche : droite) * 0.9 - ligneIci;
      pris = true;
    }
  }

  // 2. Drapeau bleu en course, et cession à droite en roulage libre.
  // Dans un virage ou à son entrée, on regarde la route : le rétroviseur attend la sortie.
  const occupe = virage || Math.abs(kIci) > params.seuilVirage || !!st.faute;
  let presse = false, sousPression = false, arriveVite = false, talonne = false, phares = false, bleu = false, procheCote = false, rivalAttaque = false, pareil = false, allure = 0, suiveur = PERSONNE, eSuiveur = 25;
  for (let q = 0; q < voisins.length; q++) {
    const a = voisins[q], dS = ecartBoucle(moi.s, a.s, L);
    const ec = dS - moi.dL - a.dL;
    if (Math.abs(dS) < moi.dL + a.dL + params.margeLong * 0.6 && Math.abs(a.d - moi.d) < moi.dl + a.dl + params.margeLat * 1.4) procheCote = true;
    const long = moi.dL + a.dL;
    if (ec > 0 && ec < eSuiveur) { eSuiveur = ec; suiveur = a.qui; }
    if (a.qui === st.suiveur && Math.abs(dS) <= long) st.flanc = a.qui;
    if (a.qui === st.flanc && dS > long + 2) st.flanc = PERSONNE;
    else if (a.qui === st.flanc && dS < -long - 1) {
      // Doublé. L'élan du dépassement ne dit pas l'allure : quelqu'un resté un moment dans les rétroviseurs est du même niveau. Le bagarreur reste accroché et prépare sa réponse ; les autres, ou face à bien plus rapide, laissent partir.
      st.flanc = PERSONNE; st.rival = a.qui; st.cede = 0; st.talonne = 0;
      if (st.cedeT <= 0 && (st.vif < 0.75 || st.lutte > 5) && alea() < hargne(temp, mode)) { st.adrenaline = Math.min(1, st.adrenaline + 0.3); st.croise = 7; st.laisse = 0; st.revanche = 40 + 40 * temp.agressivite; st.essais = 0; st.cible = a.qui; st.repit = Math.max(st.repit, (mode === "course" ? 0.6 : 2.5) + 5 * (1 - temp.agressivite)); }
      else { st.revanche = 0; st.laisse = mode === "course" ? 6 : 20; }
      st.vif = 0;
    }
    if (ec < -moi.dL * 2 - 6 || a.v < 4 || Math.abs(a.d) > demi + 0.6) continue;
    // En course, un leader qui revient prendre un tour déclenche le drapeau bleu.
    if (mode === "course" && a.tours !== undefined && moi.tours !== undefined && a.tours > moi.tours && ec < params.distBleu) {
      bleu = true; presse = true; continue;
    }
    if (ec > 0.5 && ec < 14 && a.v > moi.v - 1.5) sousPression = true;
    if (!a.lent && Math.abs(a.v - moi.v) < 4 && Math.abs(dS) < long + 5 + 0.6 * moi.v) pareil = true;
    if (ec > 0.5 && ec < moi.dL * 2 + 8 + moi.v * 0.45 && a.v > moi.v - 0.5) rivalAttaque = true;
    if (mode === "libre") {
      const temps = ec / Math.max(1, a.v);
      // Gros écart de vitesse : le rétroviseur prévient plus tôt, on est rangé avant que l'autre n'arrive.
      const dv = a.v - moi.v, vrai = dv + st.acc * Math.min(4, dS / Math.max(5, a.v)); // écart d'allure au même endroit de la piste
      const vite = dv > ECART_FRANC && vrai > ECART_FRANC * 0.7 && ec / Math.max(0.5, dv) < 2.1 + 2.3 * lisse(8, 22, dv);
      if (ec > 0 && temps < 5) allure = Math.max(allure, lisse(0.045, 0.125, vrai / Math.max(8, moi.v)));
      const colle = ec < 6 + 0.7 * a.v && (a.double || a.v > moi.v - 0.7);
      if (temps < 3.5 && vite) arriveVite = true;
      if (temps < 6 && colle) talonne = true;
      if (a.phares && ec > -moi.dL && ec < 90 && dv > -1.5) phares = true;
    }
  }
  if (st.flanc === PERSONNE) st.suiveur = suiveur;
  if (mode === "libre") {
    st.vu = Math.max(0, st.vu - dt); st.appele = Math.max(0, st.appele - dt);
    st.talonne = talonne ? st.talonne + dt : Math.max(0, st.talonne - dt * 0.4);
    st.vif = allure > st.vif ? st.vif + (allure - st.vif) * Math.min(1, dt / 1.2) : Math.max(0, st.vif - dt / (talonne ? 60 : 6));
    st.approche = arriveVite ? st.approche + dt : Math.max(0, st.approche - dt * 2);
    // L'étourdi ne regarde derrière lui que si l'on y piaffe depuis longtemps ; les autres d'autant plus souvent qu'ils ont de l'aisance.
    if (occupe) st.regard = 0.4 + 0.9 * (1 - temp.niveau);
    else if ((st.regard -= dt) <= 0) { st.regard = (0.6 + 0.7 * (1 - temp.niveau) + 0.8 * (1 - temp.cooperation)) * (0.6 + 0.8 * alea()); if ((!temp.bouche || (st.vif > 0.6 && st.talonne > 45)) && (arriveVite || talonne)) st.vu = 3; }
    // Les phares attirent l'œil, bien moins en plein virage ; remarqués là, ils font se ranger à la sortie.
    if (phares && st.appele < 4 && alea() < 1 - Math.exp(-dt * (occupe ? 0.35 : 2.2) * (temp.bouche ? 0.35 : 1))) st.appele = 6;
    const engage = st.cede > 0 && (arriveVite || talonne);
    presse = (!refuse(temp) || (st.vif > 0.6 && st.talonne > 80)) && (engage || (st.vu > 0 && ((arriveVite && st.approche >= reaction) || (talonne && st.talonne > patienceDe(temp) * (combatif ? 1.4 : 1) * (1 - 0.97 * st.vif)))) || (st.appele > 0 && (arriveVite || talonne || phares)));
  }
  // Le duel échauffe, plus vite chez le fonceur ; seul, on redescend en une demi-minute.
  const sang = hargne(temp, mode);
  if (pareil && !danger && !zoneCones) { st.lutte = Math.min(300, st.lutte + dt); st.adrenaline = Math.min(1, st.adrenaline + (dt * (0.15 + 1.6 * sang)) / 40); } else { st.lutte = Math.max(0, st.lutte - dt * 2); st.adrenaline = Math.max(0, st.adrenaline - dt / 30); }
  // Beau duel, mais assez long : en roulage libre, celui de devant laisse passer de bon cœur à la prochaine ligne droite.
  if (mode === "libre" && talonne && st.lutte > beauJeu(temp) && st.talonne > 12 && st.revanche <= 0) presse = true;
  st.drapeauBleu = bleu || (mode === "libre" && presse && !zoneCones && st.double <= 0);
  const peutCeder = mode === "course" ? bleu : presse;
  // Jamais au freinage : on se range en ligne droite, l'allure stabilisée. Si personne n'en profite, on reprend sa place un moment.
  if (peutCeder && !zoneCones && st.double <= 0 && (bleu || st.cedeRepos <= 0) && (st.cede > 0 || bleu || st.acc > -2) && ((kv < params.seuilVirageCede && (mode === "course" || !occupe)) || st.cede > 0)) {
    st.cede = Math.max(st.cede, 1.4);
    if (bleu) st.defenseCote = 0;
  }
  if (st.cede > 0 && !pris && !st.faute) {
    st.cede = Math.max(0, st.cede - dt);
    st.cedeT += dt;
    if (mode === "libre" && st.cedeT > 5 && !arriveVite && !procheCote) { st.cede = 0; st.cedeRepos = 30; st.talonne = 0; }
    vise = droite - ligneIci;
    pris = true;
    plafond = Math.min(plafond, Math.max(params.vMinCede, vLibre * ((kv > params.seuilVirageCede * 0.32 ? 0.95 : 0.9) + 0.08 * (0.5 - temp.cooperation))));
  }

  if (st.cede <= 0) st.cedeT = 0; else { st.adrenaline = Math.max(0, st.adrenaline - dt / 6); st.revanche = 0; if (st.cedeT > 4) st.lutte = 0; }

  // 3. Défense : un seul changement de ligne vers l'intérieur, et pas à chaque virage. En roulage libre, seulement face à une allure voisine.
  if ((mode === "course" || (st.vif < 0.5 && !arriveVite && !phares)) && !danger && !st.drapeauBleu && st.cede <= 0 && st.double <= 0 && !procheCote && rivalAttaque && virage && !st.defenseFaite && temp.agressivite > 0.25) {
    const inter = (Math.sign(kAvant) || 1) as -1 | 1;
    st.defenseFaite = true; st.defenseRepos = mode === "course" ? 5 : 12;
    if (mode === "course" || alea() < sang) st.defenseCote = inter;
  }
  if (st.defenseCote !== 0 && !pris && !danger && !st.drapeauBleu && !procheCote && virage) {
    const cibleDef = borne(ligneIci + st.defenseCote * Math.min(demi * 0.55, 2.2), gauche, droite);
    vise = cibleDef - ligneIci;
    pris = true;
  }

  // 4. Aspiration en ligne droite.
  const aspi = calculerAspiration(moi, voisins, L, kIci, params, _aspiTmp);
  st.aspiration = aspi.facteur;
  if (aspi.facteur > 0.02 && !pris && !danger && st.cede <= 0 && st.double <= 0 && !st.faute && Math.abs(aspi.cibleD - moi.d) > 0.25) {
    vise = borne(aspi.cibleD, gauche, droite) - ligneIci;
    pris = true;
  }

  // 5. Devant : attaque préparée au freinage, dépassement, ou abandon si la place manque.
  let mene: VoisinPiste | null = null, eMene = Infinity;
  const porteeMene = (mode === "course" ? 18 : 30) + moi.v * (mode === "course" ? 2.2 : 4.5);
  for (let q = 0; q < voisins.length; q++) {
    const a = voisins[q], ec = ecartBoucle(a.s, moi.s, L) - moi.dL - a.dL;
    if (ec < -1 || ec > eMene || ec > porteeMene) continue;
    const latMoi = Math.abs(a.d - moi.d);
    const latVise = Math.abs(a.d - ligneIci - vise);
    const lMene = ligneEn ? ligneEn(a.s + a.v * borne(ec / Math.max(1, moi.v - a.v), 0, 4)) : ligneIci;
    if (latMoi > a.dl + moi.dl + params.margeLat * 0.9 && latVise > a.dl + moi.dl + params.margeLat * 0.6 && (pris || Math.abs(a.d - lMene) > a.dl + moi.dl + params.margeLat * 0.9)) continue;
    mene = a; eMene = ec;
  }
  const surplus = mene ? vLibre - mene.v : 0;
  st.envie = mene && surplus > 1 && eMene < 12 + 1.3 * moi.v ? st.envie + dt : Math.max(0, st.envie - dt * 2);
  const il = 2 * moi.dl + params.margeLat + 0.2;
  const peutDoubler = mene !== null && st.double <= 0 && !danger && st.cede <= 0 && !zoneCones && st.rattrapage <= 0.4 && (!pris || aspi.facteur > 0.02);
  // Le mordant tente sa chance pour un plus petit avantage, et prépare son attaque de plus loin.
  const ferme = mene ? moi.v - mene.v : 0;
  if (st.revanche > 0 && mene && mene.qui === st.rival && eMene > 10 + 1.5 * moi.v) st.revanche = 0; // il s'en va : on le laisse
  const revanche = st.revanche > 0 && mene !== null && mene.qui === st.rival;
  const mordant = Math.min(1, temp.agressivite + (revanche ? 0.25 : 0) + (st.elan > 0 ? 0.3 : 0.12 * st.adrenaline)), seuilSurplus = mene?.lent ? 0.5 : (mode === "course" && virage ? 1.1 : aspi.facteur > 0.03 ? 1 : 1.5) * (1.35 - 0.95 * mordant);
  const seuilDist = Math.max(mode === "course" ? 7 : 9, (moi.v - (mene?.v ?? 0)) * 3.4 + 6 + 8 * mordant + (aspi.facteur > 0.03 ? 6 : 0));
  // Après un échec, on souffle avant d'y revenir ; un véhicule qui cède, presque arrêté ou rattrapé franchement se double sans attendre.
  const facile = mene !== null && (mene.lent || mene.v < 5 || ferme > 4), inter = (Math.sign(kAvant) || 1) as -1 | 1;
  const ouvert = peutDoubler && mene !== null && (surplus > seuilSurplus || (revanche && st.acc < -2 && surplus > -1)) && eMene < seuilDist && (facile || (st.repit <= 0 && st.laisse <= 0 && ferme > (revanche ? -1.5 : -0.7))) // jamais pendant que l'autre s'échappe
    && (!aveugle || (temp.droite && temp.tard && mene.v > 5) || mene.v < 5)
    // Le bon moment : de quoi accélérer devant soi, de l'élan, ou déjà dans ses roues au freinage.
    && (facile || ferme > 2.5 || (e.vLoin ?? 99) > moi.v + (mode === "course" ? 1 : 4) || (eMene < 5 + 0.12 * moi.v))
    // Roulage libre : on passe à gauche, donc pas par l'extérieur à l'entrée d'une droite, sauf gros écart.
    && (mode === "course" || !virage || inter < 0 || facile || st.elan > 0);
  st.pret = ouvert ? st.pret + dt : 0;
  if (ouvert && mene && st.pret >= reaction) {
    const placeG = mene.d - mene.dl + demi, placeD = demi - mene.d - mene.dl;
    if ((mode === "course" || st.elan > 0) && virage) {
      const pInter = inter < 0 ? placeG : placeD, pExt = inter < 0 ? placeD : placeG;
      if (pInter > il) { st.double = params.dureeDouble; st.cote = inter; st.attaque = true; st.defenseCote = 0; }
      else if (mode === "course" && pExt > il && ferme > 3) { st.double = params.dureeDouble * 0.75; st.cote = (-inter) as -1 | 1; st.attaque = true; st.defenseCote = 0; }
    } else if (placeG > il && !(mode === "course" && revanche && placeD > placeG + 0.5)) {
      st.double = params.dureeDouble; st.cote = -1; st.attaque = virage && surplus > 1.5;
    } else if ((temp.droite || (revanche && st.croise > 0 && !virage) || mene.v < 3 || (mode === "course" && (mordant > 0.62 || st.envie > 3) && !virage && !mene.lent)) && placeD > il + 0.3) {
      st.double = params.dureeDouble * 0.67; st.cote = 1; st.attaque = false; // en course, croisement de trajectoire en sortie
    }
    if (st.double > 0) { if (st.cible !== mene.qui) { st.cible = mene.qui; st.essais = 0; } st.tentative = 0; }
  }
  const tentait = st.double > 0;
  if (zoneCones && st.double > 0) { st.double = 0; st.attaque = false; } // file unique
  if (st.double > 0) {
    st.double = Math.max(0, st.double - dt);
    const loin = temp.rabat ? params.margeLong * 1.2 : params.margeLong * 4.5;
    st.tentative += dt;
    let suivi = false, cibleDbl = 0, abandon = false;
    for (let q = 0; q < voisins.length; q++) {
      const a = voisins[q], ec = ecartBoucle(a.s, moi.s, L) - a.dL - moi.dL;
      if (ec > 14 + moi.v * 1.1 || ec < -2 * (a.dL + moi.dL) - loin || (a.v > moi.v + (ec < 12 ? 3 : 1) && ec > 0)) continue;
      if (a.qui >= 0 && a.double && ec > 0) continue;
      // Abandon si la place manque alors qu'on n'est pas encore à côté.
      if (ec > 0.4) {
        const placeCote = st.cote < 0 ? a.d - a.dl + demi : demi - a.d - a.dl;
        if (placeCote <= il - 0.15 || (aveugle && mode === "libre" && a.v > 5 && !temp.droite) || (virage && ec > 1 && st.cote !== inter && moi.v - a.v < 3 && a.v > 5 && !a.lent)) { abandon = true; break; }
      }
      const place = st.cote < 0 ? a.d - a.dl - moi.dl - params.margeLat * 1.1 : a.d + a.dl + moi.dl + params.margeLat * 1.1;
      cibleDbl = suivi ? (st.cote < 0 ? Math.min(cibleDbl, place) : Math.max(cibleDbl, place)) : place;
      suivi = true;
    }
    if (abandon) {
      st.double = 0; st.attaque = false;
      if (mene) plafond = Math.min(plafond, Math.max(2, mene.v - 0.8));
    } else if (!suivi) {
      st.double = 0; st.attaque = false;
    } else {
      vise = borne(cibleDbl + 0.25 * st.cote, gauche, droite) - ligneIci;
      pris = true;
    }
  }

  // Porte refermée ou élan insuffisant : il attend nettement avant de réessayer, puis renonce après quelques échecs.
  if (tentait && st.double <= 0) {
    let devant = false;
    for (let q = 0; q < voisins.length; q++) if (voisins[q].qui === st.cible) devant = ecartBoucle(voisins[q].s, moi.s, L) > 0;
    if (devant) {
      st.essais++;
      const vif = st.revanche > 0 && st.rival === st.cible, las = st.essais >= (mode === "course" ? 4 : vif ? 3 : 2);
      st.repit = las ? (mode === "course" ? 25 : 40) : (mode === "course" ? 6 + 8 * (1 - temp.agressivite) : (14 + 16 * (1 - temp.agressivite)) * (vif ? 0.5 : 1));
      if (las) { st.essais = 0; st.revanche = 0; }
    } else { st.essais = 0; st.repit = 0; if (st.rival === st.cible) st.revanche = 0; }
  }

  // 6. Distance de sécurité longitudinale.
  const bloqueDevant = mene !== null && mene.v < 1 && eMene < Math.max(4, params.margeLong * 4);
  const b = Math.max(1.5, freinMax) * (temp.colle ? 0.62 : 0.5);
  const T = temp.colle ? 0.22 : temp.distance * (revanche || st.elan > 0 ? 0.45 : st.repit > 12 ? 0.9 : 0.55); // las d'essayer, il souffle un peu plus loin
  for (let q = 0; q < voisins.length; q++) {
    // Distance mal jugée : il se croit plus loin qu'il n'est.
    const a = voisins[q], ec = ecartBoucle(a.s, moi.s, L) - moi.dL - a.dL + (st.faute === "distance" && a.qui >= 0 && !a.estJoueur ? 6 + 10 * st.gravite : 0);
    const face = Math.abs(a.d - moi.d) < a.dl + moi.dl + params.margeLat * 0.7;
    // Décalé dans ses roues sans avoir décidé de doubler : il reste derrière, sans glisser son nez à hauteur de la roue arrière.
    if (!face && st.double <= 0 && !zoneCones && !a.lent && a.v > 5 && ec > -0.5 && ec < 8 && Math.abs(a.d - moi.d) < a.dl + moi.dl + 1.3) {
      const v = Math.sqrt(a.v * a.v + 2 * b * Math.max(0, ec - params.margeLong)) - Math.max(0, params.margeLong - ec) * 1.5;
      if (v < plafond) plafond = Math.max(0, v);
      continue;
    }
    if (a !== mene && (!face || ec < -1 || ec > porteeMene)) continue;
    if (a === mene && st.double > 0 && !face) continue;
    const dArret = params.margeArret + (st.double > 0 ? 0 : T * moi.v * 0.5);
    const vSecu = ec < params.margeArret ? Math.max(0, a.v - (params.margeArret - ec) * 1.6)
      : ec < dArret ? Math.max(0, a.v - (dArret - ec) * (st.acc < -2 ? 0.5 : 0.15)) // trop près : il reprend sa distance, surtout au freinage
      : Math.sqrt(a.v * a.v + 2 * b * (ec - dArret));
    if (vSecu < plafond) plafond = vSecu;
  }

  // 7. Points de freinage variables et petites erreurs avec rattrapage.
  if (virage && !st.virage) {
    const instab = 1 - temp.constance;
    st.rythme = 1 + (alea() - 0.55) * (0.06 * (1.1 - temp.niveau) + 0.07 * instab);
    st.decalFrein = temp.conduite === "prudents" && temp.niveau > 0.95 ? 0 : borne(temp.freinage + (alea() - 0.5) * 0.05 * instab, -0.05, 0.06);
    const proba = temp.conduite === "prudents" ? 0 : (0.012 + 0.03 * (1 - temp.niveau)) * (temp.conduite === "realistes" ? 1 : 1.8) * (sousPression ? 1 + 2 * instab : 1) * (st.revanche > 0 ? 1.4 : 1); // suivi de près, l'irrégulier se trompe plus souvent
    if (proba > 0 && !st.faute && !zoneCones && !danger && !procheCote && alea() < proba) {
      const h = alea();
      if (params.autoriseSortie && h < 0.3) { st.faute = "virgule"; st.fauteT = DUREE_VIRGULE + 0.5 + 0.9 * alea(); }
      else if (h < 0.5) { st.faute = "freinTard"; st.fauteT = 2.4; }
      else if (h < 0.74) { st.faute = "large"; st.fauteT = 2.6; }
      else { st.faute = "corde"; st.fauteT = 2.6; }
    }
  }
  // Vraies erreurs : plus souvent chez l'irrégulier, après un long duel, sous la pluie. Jamais quand un joueur est trop près pour l'éviter.
  const mordu = mene !== null && eMene < 6 + 0.5 * moi.v;
  st.duel = mordu || sousPression ? Math.min(90, st.duel + dt) : Math.max(0, st.duel - dt * 0.5);
  const annonce = (e.vLoin ?? 99) < moi.v * (st.annonce ? 0.95 : 0.82), freinage = annonce && !st.annonce, reprise = !virage && st.virage, arrive = procheCote && !st.cotoie; st.annonce = annonce; st.cotoie = procheCote;
  if (e.risque && (freinage || reprise || arrive) && !st.faute && !zoneCones && !danger && alea() < GRAVES * e.risque * (1.7 - temp.niveau) * (1 + 1.5 * (1 - temp.constance)) * (1 + st.duel / 60)
    * (arrive ? 4 + 8 * temp.agressivite : freinage && mordu ? 4 : reprise ? 0.5 : 1)) { // à deux dans le même virage, il y a plus à mal juger
    let pres = false, flanc = false;
    for (let q = 0; q < voisins.length; q++) {
      const a = voisins[q], ec = ecartBoucle(a.s, moi.s, L);
      if (a.estJoueur || a.qui < 0) { if (ec > -(20 + 1.8 * a.v) && ec < 20 + 1.2 * moi.v) pres = true; }
      else if (Math.abs(ec) < a.dL + moi.dL + 2) flanc = true;
    }
    if (!pres) {
      const h = alea(); st.gravite = alea();
      st.faute = arrive || (flanc && h < 0.6) ? "porte" : !freinage ? "gaz" : mordu && h < 0.75 ? "distance" : "bloque";
      st.fauteT = st.faute === "bloque" ? 5 : st.faute === "distance" ? 5 : st.faute === "gaz" ? 2 : 0.8 + 0.8 * st.gravite;
    }
  }
  // Poussée d'adrénaline : rare, au cœur d'un duel, puis plus rien avant longtemps.
  if ((freinage || reprise) && pareil && st.elanRepos <= 0 && st.adrenaline > 0.35 && !st.faute && !danger && !zoneCones && st.cede <= 0 && alea() < 0.2 * sang * st.adrenaline) { st.elan = 5 + 6 * alea(); st.elanRepos = 90 + 90 * alea(); }
  if (st.elan > 0 && st.elan <= dt) st.adrenaline *= 0.4;
  st.virage = virage;
  multFrein = 1 + st.decalFrein * 2.5 + (st.double > 0 ? 0.08 * temp.agressivite : 0) + (st.elan > 0 ? 0.03 : 0); // en plein dépassement, on retarde le freinage
  if (st.rattrapage > 0) plafond = Math.min(plafond, vLibre * (0.95 + 0.03 * (1 - st.rattrapage / 1.2)));
  if (st.faute && !estGrave(st.faute) && !(pris && (st.faute === "large" || st.faute === "corde" || st.faute === "freinTard" || st.faute === "virgule"))) {
    const sens = Math.sign(kAxe) || 1;
    if (st.faute === "freinTard") {
      if (st.fauteT > 1.6) { multFrein = 1.04; }
      else { vise = borne(ligneIci - sens * params.ampFaute * 0.9, gauche, droite) - ligneIci; plafond = Math.min(plafond, vLibre * 0.89); }
    } else if (st.faute === "large") {
      vise = borne(ligneIci - sens * params.ampFaute, gauche, droite) - ligneIci;
      plafond = Math.min(plafond, vLibre * 0.9);
    } else if (st.faute === "corde") {
      vise = borne(ligneIci - sens * params.ampFaute * 0.75, gauche, droite) - ligneIci;
      plafond = Math.min(plafond, vLibre * 0.95);
    } else if (st.faute === "virgule") {
      // L'arrière décroche à la remise des gaz : on lève le pied, la voiture s'élargit un peu.
      if (st.fauteT < DUREE_VIRGULE) { vise = borne(ligneIci - sens * params.ampFaute * 0.45, gauche, droite) - ligneIci; plafond = Math.min(plafond, vLibre * 0.88); }
    } else {
      const bas = st.faute === "arret" ? 0 : 6;
      if (!st.hors) { st.hors = true; st.cote = sens > 0 ? -1 : 1; }
      vise = st.cote * (demi + 1.05) - ligneIci;
      plafond = Math.min(plafond, bas);
    }
  }

  // 8. Place laissée aux voisins à côté (en particulier au joueur) : jamais de contact volontaire.
  const but = ligneIci + vise;
  let mini = -Infinity, maxi = Infinity;
  for (let q = 0; q < voisins.length; q++) {
    const a = voisins[q], ec = ecartBoucle(a.s, moi.s, L), entre = Math.abs(ec) - a.dL - moi.dL;
    const ferme = ec > 0 ? moi.v - a.v : a.v - moi.v;
    if (st.faute === "porte" && a.qui >= 0 && !a.estJoueur) continue; // il ne l'a pas vu, et reprend sa ligne
    // Tant qu'un véhicule décalé reste à portée, on ne referme pas la voie devant ou derrière lui ; plus loin encore s'il s'est rangé pour laisser passer.
    if (entre > params.margeLong + Math.max(0, ferme) * 1.8 + (zoneCones ? 0 : moi.v) * (ec > 0 && a.lent && st.cede <= 0 ? 0.6 : ec > 0 ? 0.12 : 0.08)) continue;
    if (entre > 0 && Math.abs(a.d - moi.d) < (a.dl + moi.dl) * 0.7) continue;
    const marge = a.dl + moi.dl + (a.estJoueur ? params.margeJoueur : params.margeLat) * (zoneCones ? 1 : a.v < 1 ? 2 : entre < params.margeLong ? 1.5 : 1.2)
      + (zoneCones ? 0 : 0.45) * Math.max(0, a.d < moi.d ? -st.lat : st.lat); // la trajectoire l'emmène vers l'autre : il la quitte avant d'y être
    if (zoneCones && entre < 0.5 && ec > 0) plafond = Math.min(plafond, a.v * 0.7); // file unique : celui de derrière s'efface
    if (a.d < moi.d) mini = Math.max(mini, a.d + marge);
    else maxi = Math.min(maxi, a.d - marge);
  }
  if (mini > maxi && maxi - mini > -0.4) mini = maxi = (mini + maxi) * 0.5;
  const viseBorne = (mini > maxi ? moi.d : borne(but, mini, maxi)) - ligneIci;
  if (mini > maxi) plafond = Math.min(plafond, Math.max(2, moi.v - 1.5));

  // 9. Clignotants et détresse.
  out.viseEcart = viseBorne;
  // Quelqu'un à côté : il tient une place sur la piste au lieu de se laisser porter par sa trajectoire, qui le ramènerait sur l'autre.
  out.tenu = pris || viseBorne !== vise || (!zoneCones && (mini > -Infinity || maxi < Infinity)) ? ligneIci + viseBorne : null;
  out.plafond = plafond;
  out.multFrein = multFrein;
  out.clignotant = st.cede > 0 && !st.faute ? 1 : mode === "libre" && st.double > 0 && st.cote < 0 && moi.d > -0.5 && temp.niveau > 0.25 && !temp.rabat ? -1 : 0;
  out.detresse = st.faute === "arret" || (st.faute === "sortie" && moi.v < 7);
  out.deport = st.double > 0;
  out.aspiration = st.aspiration;
  out.bloqueDevant = bloqueDevant;
  out.pris = pris;
  return out;
}

/** Danger devant le joueur à portée de drapeau jaune. */
export function drapeauJauneDe(
  dangers: readonly DangerPiste[],
  sJoueur: number,
  L: number,
  minDist = 25,
  maxDist = 420,
): { s: number; reste: number } | null {
  let m: { s: number; reste: number } | null = null;
  for (let q = 0; q < dangers.length; q++) {
    const dg = dangers[q], ec = ecartBoucle(dg.s, sJoueur, L);
    if (ec > minDist && ec < maxDist && (!m || ec < m.reste)) m = { s: dg.s, reste: ec };
  }
  return m;
}

/** Pilote plus rapide (ou leader prenant un tour) derrière le joueur à portée de drapeau bleu. */
export function drapeauBleuDe(
  voisins: readonly VoisinPiste[],
  joueur: MoiPiste,
  L: number,
  mode: ModeCircuit,
  maxDist = 110,
): { s: number; reste: number } | null {
  if (joueur.v < 4) return null;
  let m: { s: number; reste: number } | null = null;
  for (let q = 0; q < voisins.length; q++) {
    const a = voisins[q], ec = ecartBoucle(joueur.s, a.s, L);
    if (ec <= (mode === "course" ? 4 : 8) || ec >= maxDist) continue;
    const valide = mode === "course"
      ? (a.tours !== undefined && joueur.tours !== undefined && a.tours > joueur.tours && a.v > joueur.v - 1)
      : (a.v > joueur.v + 4.5 && ec / Math.max(0.5, a.v - joueur.v) < 3.5);
    if (valide && (!m || ec < m.reste)) m = { s: a.s, reste: ec };
  }
  return m;
}
