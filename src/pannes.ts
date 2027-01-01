// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Pannes et ratés d'un véhicule fatigué. Rares, toujours annoncés par un voyant, et jamais au pire moment : une aide ne lâche
 * ni en plein freinage ni en virage, et le véhicule peut toujours rejoindre un garage. Rien n'arrive à un véhicule entretenu.
 * L'état de chaque élément est dans le carnet (`usure.ts`) ; ici, le tirage des pannes et leurs effets sur la conduite.
 */
import type { RoueAPlat } from "./crevaison.ts";
import { electroniqueDe } from "./physique/equipements.ts";
import { equipementDe } from "./physique/regulateur.ts";
import { PALIER_VOYANT, usureMoteur, VIE_MOTEUR } from "./surregime.ts";
import { type Carnet, ELECS, type Elec, FUITE, kmMoteur, LISTE_ELECS, LISTE_ORGANES, ORGANES, type Organe } from "./usure.ts";
import { sansChoc } from "./usureChoc.ts";

type Genre = "voiture" | "moto";
/** Électronique présente sur ce modèle : ce qui n'existe pas ne tombe pas en panne. */
export function elecsDe(genre: Genre, id: string): Elec[] {
  const e = electroniqueDe(genre, id), la: Record<Elec, boolean> = { abs: e.abs, motricite: e.tc || e.esp || e.cabrage, regulateur: equipementDe(genre, id).regulateur !== "aucun", camera: equipementDe(genre, id).voie !== undefined };
  return LISTE_ELECS.filter((k) => la[k]);
}

/**
 * Pannes pour 1000 km roulés : nulles au début de la vie de l'élément, 0,7 à sa durée de vie moyenne, 2 au plus ensuite.
 * Bien plus que dans la réalité (environ 60 fois) : on ne roule que quelques centaines de kilomètres par partie, et un véhicule fatigué doit se faire sentir.
 * Mesure : `.reprise/banc-economie.mts`.
 */
export const tauxPanne = (c: Carnet, k: Elec) => Math.min(2, 0.7 * Math.max(0, (c.elec[k].use - 0.4) / 0.6) ** 2);
/**
 * Même échelle pour ce qui entoure un moteur thermique : bobines, sondes, injecteurs. Ils ont l'âge du moteur, pas celui de la dernière révision :
 * un moteur bien suivi mais très kilométré tombe plus souvent en panne, un moteur refait ou changé repart à zéro. Une révision oubliée aggrave.
 */
export const tauxMoteur = (c: Carnet, genre: Genre) => { const age = Math.max(kmMoteur(c) / VIE_MOTEUR[genre], usureMoteur(c) / 0.6); return Math.min(2, 0.7 * Math.max(0, (age - 0.35) / 0.65) ** 2 * (1 + retard(c, "revision"))); };
/** Gravité d'un organe en retard d'entretien, de 0 à l'échéance à 1 à deux fois l'intervalle. */
export const retard = (c: Carnet, k: Organe) => Math.min(1, Math.max(0, c.use[k] - 1));
/** Risque d'ennui, électronique et mécanique : sert à comparer deux véhicules. */
export const risque = (c: Carnet, elecs: readonly Elec[]) => elecs.reduce((s, k) => s + tauxPanne(c, k) / 58 + (c.elec[k].mal > 0 ? 0.1 : 0), 0) + LISTE_ORGANES.reduce((s, k) => s + 0.1 * retard(c, k), 0);
/** Kilomètres d'usure entre les premiers ratés et la panne franche : le temps de rejoindre un garage. */
const KM_RATES = 60;
/** L'usure accélérée vieillit plus vite, mais ne multiplie pas les pannes au-delà. */
const FOIS_PANNES = 3;

/** Vieillit l'électronique et tire les pannes. Rend l'élément qui vient de lâcher, s'il y en a un. */
export function vieillir(c: Carnet, metres: number, genre: Genre, fois: number, elecs: readonly Elec[], h: () => number = Math.random, fiab = 1, thermique = false): Elec | "allumage" | null {
  const km = (metres / 1000) * fois, kmPannes = (metres / 1000) * Math.min(fois, FOIS_PANNES); let neuve: Elec | "allumage" | null = null;
  if (!(km > 0)) return null;
  for (const k of LISTE_ELECS) {
    const e = c.elec[k]; e.use = Math.min(3, e.use + km / ELECS[k][genre]);
    if (!elecs.includes(k)) continue;
    if (e.mal > 0) e.mal = Math.min(1, e.mal + kmPannes / KM_RATES);
    else { const t = tauxPanne(c, k) * fiab; if (t > 0 && h() < 1 - Math.exp((-t * kmPannes) / 1000)) { e.mal = 0.01; neuve = k; } }
  }
  if (thermique) {
    if (c.allumage) c.allumage = Math.min(1, c.allumage + kmPannes / KM_RATES);
    else { const t = tauxMoteur(c, genre) * fiab; if (t > 0 && h() < 1 - Math.exp((-t * kmPannes) / 1000)) { c.allumage = 0.01; neuve = "allumage"; } }
  }
  return neuve;
}

export type Voyant = Elec | "moteur" | "freins" | "pneus" | "entretien";
/** La clé orange s'allume un peu avant l'échéance de la révision, comme un vrai rappel d'entretien, et reste tant qu'elle n'est pas faite. */
export const RAPPEL = 0.9;
/** Voyants rouges : à faire voir sans attendre. */
export const VOYANTS_ROUGES: readonly Voyant[] = ["freins"];
export const NOMS_VOYANTS: Record<Voyant, string> = { abs: ELECS.abs.temoin, motricite: ELECS.motricite.temoin, regulateur: ELECS.regulateur.temoin, camera: ELECS.camera.temoin, moteur: "Moteur", freins: "Freins", pneus: "Pneus", entretien: "Révision" };
/** Voyants allumés au tableau de bord. */
export function voyantsDe(c: Carnet, elecs: readonly Elec[], electrique: boolean, moteurTouche = false): Voyant[] {
  const l: Voyant[] = elecs.filter((k) => c.elec[k].mal > 0);
  if (moteurTouche || (!electrique && (retard(c, "revision") > 0.1 || c.casse || c.allumage || usureMoteur(c) > PALIER_VOYANT))) l.push("moteur");
  if (retard(c, "freins") > 0.1) l.push("freins");
  if (c.creve || retard(c, "pneus") > 0.1 || (c.degonfle ?? 0) >= FUITE.alerte) l.push("pneus");
  // La clé suit l'entretien, pas les chocs : aucun capteur ne voit un bras tordu. Le message du choc, le bruit et le devis le disent.
  if (sansChoc(c, "revision") >= RAPPEL || sansChoc(c, "transmission") > 1 || sansChoc(c, "suspension") > 1) l.push("entretien");
  return l;
}

/** Remplace « Voyant allumé » quand le réservoir est en cause. */
export const DIRE_CUVE = { diesel: "Ratés : il y a de l'essence dans ce diesel. À faire vidanger au garage", gazole: "Ratés : il y a du gazole dans ce moteur à essence. À faire vidanger au garage", e85: "Ratés : trop d'E85 sans boîtier. Complétez avec de l'essence" } as const;
/** Panne installée : l'aide ne revient plus d'elle-même. */
export const panneFranche = (c: Carnet, k: Voyant) => k in ELECS && c.elec[k as Elec].mal >= 1;
/** Ce que veut dire ce voyant : passager ou définitif, et ce qu'il change. */
export function direVoyant(c: Carnet, k: Voyant): string {
  const nom = NOMS_VOYANTS[k];
  if (k in ELECS) return panneFranche(c, k) ? `${nom} en panne : ne marche plus. À réparer au garage` : `${nom} : coupures passagères, puis tout remarche. À faire contrôler au garage`;
  if (k === "entretien") return c.use.revision >= 1 ? "Révision en retard : passez au garage" : c.use.revision >= RAPPEL ? "Révision à prévoir : passez bientôt au garage" : "Entretien à faire : passez au garage";
  if (k === "pneus" && !c.creve && retard(c, "pneus") <= 0.1) return "Pneus sous-gonflés : regonflez-les en station, au garage ou chez vous";
  if (k === "moteur" && c.allumage && !c.casse) return "Voyant moteur : ratés, un capteur fatigue. Il roule encore, à faire contrôler au garage";
  return `Voyant allumé : ${nom}. Faites faire un diagnostic au garage`;
}

/** Ce que les pannes changent à cet instant dans la physique. */
export interface Ennuis {
  abs: boolean; motricite: boolean; regulateur: boolean; camera: boolean;
  /** Part du couple moteur pendant un raté d'allumage, et régime de ralenti. */
  gaz: number; ralenti: number;
  conso: number;
  /** Secondes ajoutées à chaque passage de rapport. */
  passage: number;
  /** Course de pédale perdue, de 0 à 1 : à fond, elle freine autant. */
  course: number;
  /** Adhérence perdue sur l'eau. */
  pluie: number;
  /** Moteur calé, il ne repart pas : dépanneuse. */
  cale?: boolean;
  /** Roue à plat. */
  plat?: RoueAPlat;
}

/**
 * Décompte avant qu'un moteur jamais révisé cale, sur les seuls véhicules qui en portent un (vendeurs peu regardants).
 * Faire la révision l'annule. Jamais en virage ni au freinage. Rend vrai à l'instant où le moteur cale.
 */
export function userSursis(c: Carnet, metres: number, calme: boolean): boolean {
  if (c.sursis === undefined || c.cale || !(metres > 0) || retard(c, "revision") <= 0) return false;
  c.sursis -= metres / 1000; if (c.sursis > 0 || !calme) return false;
  c.cale = true; return true;
}
/** Le dépanneur le fait repartir : quelques kilomètres de répit, même si l'on refuse le devis. */
export function relancer(c: Carnet, h: () => number = Math.random) { if (!c.cale) return; delete c.cale; c.sursis = 8 + 10 * h(); }
export const SANS_ENNUI: Readonly<Ennuis> = Object.freeze({ abs: false, motricite: false, regulateur: false, camera: false, gaz: 1, ralenti: 1, conso: 1, passage: 0, course: 0, pluie: 0 });
/** Pédale à longue course : il faut appuyer plus, et tout le freinage reste au bout. */
export const presser = (x: number, course: number) => x * (1 - course * (1 - x));

/** Instant de conduite vu par les pannes. */
export interface Instant { gaz: number; frein: number; lateral: number; rapport: number; electrique: boolean; sansBoite: boolean; elecs: readonly Elec[] }
const entre = (a: number, b: number, h: () => number) => a + (b - a) * h();

/** Déroulement des ratés dans le temps, pour le véhicule conduit. */
export class Pannes {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly ennuis: Ennuis = { ...SANS_ENNUI };
  /** Vrai pendant l'image où la boîte vient de craquer. */
  craque = false;
  private hasard: () => number;
  private horloge: Record<Elec, number> = { abs: 0, motricite: 0, regulateur: 0, camera: 0 };
  private lache: Record<Elec, boolean> = { abs: false, motricite: false, regulateur: false, camera: false };
  private coups = 0; private coupure = 0; private pause = 0; private t = 0; private rapport = 0; private dur = false;
  constructor(hasard: () => number = Math.random) { this.hasard = hasard; }

  /** Autre véhicule : on repart sans raté en cours. */
  oublier() { this.coups = this.coupure = this.pause = 0; for (const k of LISTE_ELECS) { this.horloge[k] = 0; this.lache[k] = false; } Object.assign(this.ennuis, SANS_ENNUI); this.dur = this.craque = false; }

  suivre(dt: number, c: Carnet, i: Instant): Ennuis {
    const E = this.ennuis, h = this.hasard, calme = i.frein < 0.05 && Math.abs(i.lateral) < 2.5; this.t += dt; this.craque = false;
    // Électronique : par intermittence d'abord, puis pour de bon. Elle ne lâche qu'en ligne droite, freins relâchés ; elle revient n'importe quand.
    for (const k of LISTE_ELECS) {
      const mal = i.elecs.includes(k) ? c.elec[k].mal : 0;
      if (mal <= 0) this.lache[k] = false;
      else if (mal >= 1) this.lache[k] = true;
      else if ((this.horloge[k] -= dt) <= 0) { this.lache[k] = !this.lache[k]; this.horloge[k] = this.lache[k] ? entre(10, 20 + 40 * mal, h) : entre(30, 140 - 90 * mal, h); }
      if (!this.lache[k]) E[k] = false; else if (calme) E[k] = true;
    }
    // Moteur : quelques coups manqués en rafale, sous charge, jamais en plein virage. Un moteur électrique n'en a pas.
    const m = i.electrique ? 0 : Math.max(retard(c, "revision"), c.allumage ? 0.25 + 0.55 * c.allumage : 0);
    if (this.coups > 0) {
      if (this.coupure > 0) { this.coupure -= dt; if (this.coupure <= 0) { this.coups--; this.pause = entre(0.08, 0.2, h); } }
      else if ((this.pause -= dt) <= 0) this.coupure = entre(0.05, 0.1, h);
      if (Math.abs(i.lateral) > 4) this.coups = this.coupure = 0;
    } else if (m > 0.1 && i.gaz > 0.15 && calme && h() < 1 - Math.exp((-dt * m) / 22)) { this.coups = 2 + Math.floor(h() * 3); this.coupure = entre(0.05, 0.1, h); }
    E.gaz = this.coups > 0 && this.coupure > 0 ? 0.25 : 1;
    E.ralenti = 1 + (m > 0.1 ? 0.12 * m * (Math.sin(this.t * 3.1) * 0.6 + Math.sin(this.t * 7.7) * 0.4) : 0);
    E.conso = (1 + 0.08 * m) * (1 + 0.03 * (c.degonfle ?? 0));
    // Boîte : passages plus lents ; de temps en temps, un rapport rentre mal et craque.
    const b = i.sansBoite ? 0 : retard(c, "transmission");
    if (i.rapport !== this.rapport) { if (i.rapport > 0 && this.rapport > 0) this.craque = this.dur; this.rapport = i.rapport; this.dur = b > 0.1 && h() < 0.2 * b; }
    E.passage = 0.22 * b + (this.dur && b > 0 ? 0.35 : 0);
    E.course = 0.4 * retard(c, "freins"); E.pluie = 0.15 * retard(c, "pneus");
    return E;
  }
}

/** Ce qu'un acheteur ou un mécanicien voit : éléments fatigués ou en panne, éléments refaits il y a peu. */
export function bilanCarnet(c: Carnet, genre: Genre, elecs: readonly Elec[]) {
  const fatigues: (Organe | Elec)[] = [...LISTE_ORGANES.filter((k) => c.use[k] >= 0.9), ...elecs.filter((k) => c.elec[k].mal > 0 || c.elec[k].use >= 1)];
  const refaits: (Organe | Elec)[] = [...LISTE_ORGANES.filter((k) => c.use[k] < 0.15 && c.km > ORGANES[k][genre] * 0.5), ...elecs.filter((k) => c.elec[k].use < 0.3 * (c.km / ELECS[k][genre]) && c.km > ELECS[k][genre] * 0.3)];
  return { fatigues, refaits };
}
