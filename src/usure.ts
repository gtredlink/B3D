// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Carnet d'entretien : kilométrage, échéances de chaque organe et effets d'un entretien en retard. */
import { type Creve, lireCreve } from "./crevaison.ts";
import { type Cuve, lireCuve } from "./carburants.ts";
import { type Couverture, estCouverture } from "./journeeCircuit.ts";
import { borne } from "./physique/maths.ts";
export type Organe = "revision" | "pneus" | "freins" | "suspension" | "transmission";
export const ORGANES: Record<Organe, { nom: string; dire: string; voiture: number; moto: number; fixe: number; part: number }> = {
  // Intervalles réels, km. `fixe` + `part` du prix neuf : coût de l'intervention.
  revision: { nom: "Vidange et révision", dire: "Moteur moins puissant", voiture: 15_000, moto: 10_000, fixe: 80, part: 0.004 },
  pneus: { nom: "Pneus", dire: "Moins d'adhérence", voiture: 40_000, moto: 12_000, fixe: 160, part: 0.012 },
  freins: { nom: "Freins", dire: "Freinage plus long", voiture: 35_000, moto: 18_000, fixe: 110, part: 0.007 },
  suspension: { nom: "Amortisseurs", dire: "Tenue de route floue", voiture: 80_000, moto: 40_000, fixe: 240, part: 0.014 },
  transmission: { nom: "Embrayage et transmission", dire: "Reprises plus molles", voiture: 120_000, moto: 25_000, fixe: 260, part: 0.016 },
};
export const LISTE_ORGANES = Object.keys(ORGANES) as Organe[];

/** Électronique : calculateurs et capteurs. Seuls les véhicules qui en sont équipés peuvent tomber en panne (`pannes.ts`). */
export type Elec = "abs" | "motricite" | "regulateur" | "camera";
/** `voiture`, `moto` : durée de vie moyenne, km. `piece` + `part` du prix neuf, puis `main` : prix de la réparation. */
export const ELECS: Record<Elec, { nom: string; dire: string; temoin: string; voiture: number; moto: number; piece: number; part: number; main: number }> = {
  abs: { nom: "Capteurs et bloc ABS", dire: "Les roues peuvent se bloquer au freinage", temoin: "ABS", voiture: 220_000, moto: 90_000, piece: 140, part: 0.004, main: 110 },
  motricite: { nom: "Calculateur de motricité", dire: "Plus d'aide contre le patinage et les dérapages", temoin: "Antipatinage", voiture: 240_000, moto: 100_000, piece: 220, part: 0.006, main: 130 },
  regulateur: { nom: "Commande et capteurs du régulateur", dire: "Le régulateur lâche ou refuse de s'enclencher", temoin: "Régulateur", voiture: 200_000, moto: 90_000, piece: 180, part: 0.006, main: 120 },
  camera: { nom: "Caméra du maintien de voie", dire: "Le maintien de voie lâche ou reste coupé", temoin: "Maintien de voie", voiture: 210_000, moto: 90_000, piece: 260, part: 0.007, main: 140 },
};
export const LISTE_ELECS = Object.keys(ELECS) as Elec[];
/** `use` : part de la durée de vie écoulée. `mal` : 0 sain, au-delà la panne va et vient, 1 = franche. */
export interface EtatElec { use: number; mal: number }

/** Un kilomètre roulé en vaut `fois`, au compteur comme pour l'usure. À 60 km/h, la première vidange tombe après une trentaine d'heures en ×10, trois heures en ×100, une demi-heure en ×500. */
export type Echelle = "aucun" | "x1" | "x10" | "x50" | "x100" | "x500";
export const ECHELLES: Record<Echelle, { nom: string; fois: number }> = {
  aucun: { nom: "Aucun", fois: 0 }, x1: { nom: "Réaliste", fois: 1 }, x10: { nom: "×10", fois: 10 }, x50: { nom: "×50", fois: 50 }, x100: { nom: "×100", fois: 100 }, x500: { nom: "×500", fois: 500 },
};
/** Sur circuit, en carrière : un tour de la grande boucle en ×50 prenait près d'un tiers des pneus et de la vidange d'une sportive (`usure-tour.mts`). */
export const USURE_CIRCUIT = 10;
/** Multiplicateur en vigueur : toujours réaliste en bac à sable, le choix du joueur en carrière, plafonné sur circuit. */
export const usureEnVigueur = (choix: Echelle, carriere: boolean, circuit: boolean) => (!carriere ? 1 : circuit ? Math.min(USURE_CIRCUIT, ECHELLES[choix].fois) : ECHELLES[choix].fois);
/** Réglage enregistré, anciennes valeurs comprises. */
const ANCIENNES: Record<string, Echelle> = { x2: "x1", x3: "x1", x5: "x10", x1000: "x500" };
export const lireEchelle = (x: unknown): Echelle => (typeof x !== "string" ? "x1" : Object.hasOwn(ECHELLES, x) ? (x as Echelle) : Object.hasOwn(ANCIENNES, x) ? ANCIENNES[x] : "x1");

export interface Carnet {
  /** Kilomètres au compteur : ceux de la route, multipliés par l'échelle choisie. */
  km: number;
  /** Part de l'intervalle consommée : 1 = échéance atteinte, au-delà on est en retard. */
  use: Record<Organe, number>;
  /** Âge et panne de chaque élément électronique ; une réparation ne remet à neuf que le sien. */
  elec: Record<Elec, EtatElec>;
  /** Acheté très peu cher : la revente et la cote ne dépassent jamais cette part, sinon on gagnerait à revendre. */
  plafond?: number;
  /** Vieux moteur d'un vendeur peu regardant : kilomètres avant qu'il refuse de repartir, tant que la révision n'est pas faite (`pannes.ts`). */
  sursis?: number;
  /** Moteur calé : le véhicule attend la dépanneuse. */
  cale?: boolean;
  /** Prix d'achat, puis entretien payé depuis : bornes du prix de revente (`revente.ts`). */
  paye?: number; investi?: number;
  /** Mise en circulation, en années ; absente sur une ancienne sauvegarde. */
  annee?: number;
  /** Pression perdue par les pneus, bar : regonflés en station ou à tout passage au garage. */
  degonfle?: number;
  /** Carrosserie et mécanique abîmées, pas encore réparées (`degats.ts`) : recharger la page ou faire une épreuve n'y change rien. */
  abime?: unknown;
  /** Ces dégâts datent d'une fuite devant la police : aucune assurance ne les paie. */ fuite?: true;
  /** Dégâts faits sur un circuit : seule l'assurance prise ce jour-là compte, pas celle de la route. */ piste?: Couverture;
  /** Mauvais carburant ou éthanol dans le réservoir (`carburants.ts`). */
  cuve?: Cuve;
  /** Usure ajoutée par les chocs, retirée quand on les répare (`usureChoc.ts`). */
  choc?: Partial<Record<Organe, number>>;
  /** Usure du moteur lui-même, 1 = cassé (`surregime.ts`) ; moteur cassé ; part de chaque excès. */
  /** Pneu à plat (`crevaison.ts`). */ creve?: Creve;
  /** Capteur, bobine ou injecteur d'un moteur très kilométré : ratés, de 0 (absent) à 1 (installés). */ allumage?: number;
  moteur?: number; casse?: boolean; causes?: Partial<Record<"rupteur" | "froid" | "vidange" | "ancien", number>>;
  /** Compteur au moment où le moteur a été refait ou changé, le jeu aux soupapes réglé, l'échappement remplacé. */ refait?: number; poussoirs?: number; silencieux?: number;
}
export const carnetNeuf = (): Carnet => ({ km: 0, use: { revision: 0, pneus: 0, freins: 0, suspension: 0, transmission: 0 }, elec: { abs: { use: 0, mal: 0 }, motricite: { use: 0, mal: 0 }, regulateur: { use: 0, mal: 0 }, camera: { use: 0, mal: 0 } } });
/** Usure d'un moteur suivi à ce kilométrage : 0,6 au bout de sa vie (`VIE_MOTEUR`, `surregime.ts`). Le compteur affiché est le seul juge. */
export const ageMoteur = (km: number, genre: "voiture" | "moto") => Math.min(0.6, (0.6 * km) / (genre === "moto" ? 130_000 : 380_000));
/** Kilomètres du moteur lui-même : il repart de zéro quand on le refait ou le change. */
export const kmMoteur = (c: Pick<Carnet, "km" | "refait">) => Math.max(0, c.km - (c.refait ?? 0));
/** Part laissée par un ancien propriétaire peu soigneux, au plus. */
export const NEGLIGENCE = 0.15;
/**
 * Carnet d'un véhicule d'occasion. `fatigue` 0 : révisé, organes entamés mais bons. `fatigue` 1 : fort kilométrage, des échéances dépassées,
 * parfois une panne d'électronique déjà là, mais aussi des éléments refaits par l'ancien propriétaire.
 */
export function carnetOccasion(genre: "voiture" | "moto", h: () => number = Math.random, fatigue = 0): Carnet {
  const c = carnetNeuf(); c.km = Math.round((genre === "moto" ? 9_000 + h() * 31_000 : 35_000 + h() * 95_000) * (1 + fatigue) + fatigue * (genre === "moto" ? 10_000 : 30_000));
  for (const k of LISTE_ORGANES) c.use[k] = 0.25 + h() * 0.5 + 0.55 * fatigue;
  for (const k of LISTE_ELECS) c.elec[k].use = (c.km / ELECS[k][genre]) * (0.9 + 0.3 * h());
  c.moteur = ageMoteur(c.km, genre) + NEGLIGENCE * fatigue * h();
  if (fatigue > 0) {
    // Un organe et un élément électronique refaits récemment, une fois sur deux ; un voyant déjà allumé de temps en temps.
    if (h() < 0.5) c.use[LISTE_ORGANES[Math.floor(h() * LISTE_ORGANES.length)]] = 0.03 + 0.07 * h();
    const a = Math.floor(h() * LISTE_ELECS.length); if (h() < 0.5) c.elec[LISTE_ELECS[a]].use = 0.02 + 0.06 * h();
    if (h() < 0.5 * fatigue) c.elec[LISTE_ELECS[(a + 1) % LISTE_ELECS.length]].mal = 0.2 + h();
  }
  return c;
}
/** Remet d'aplomb un carnet lu dans une sauvegarde, complet ou non. Champs et organes inconnus (version plus récente) sont gardés tels quels. */
export function lireCarnet(b: unknown, genre: "voiture" | "moto" = "voiture"): Carnet {
  const c = carnetNeuf(), o = (b && typeof b === "object" ? b : {}) as Partial<Carnet>, bon = (x: unknown, max: number) => (typeof x === "number" && Number.isFinite(x) ? Math.min(max, Math.max(0, x)) : 0);
  const use = o.use && typeof o.use === "object" ? o.use : {} as Partial<Carnet["use"]>;
  c.km = bon(o.km, 1e7); for (const k of LISTE_ORGANES) c.use[k] = bon(use[k], 3);
  // Ancienne sauvegarde : l'électronique a l'âge du compteur, sans panne.
  const elec = o.elec && typeof o.elec === "object" ? o.elec : {} as Partial<Carnet["elec"]>;
  for (const k of LISTE_ELECS) { const e = elec[k]; c.elec[k] = e && typeof e === "object" ? { use: bon(e.use, 3), mal: bon(e.mal, 1) } : { use: Math.min(1, c.km / ELECS[k][genre]), mal: 0 }; }
  if (o.plafond !== undefined) c.plafond = Math.min(1, bon(o.plafond, 1)) || undefined;
  if (o.sursis !== undefined) c.sursis = bon(o.sursis, 1e4);
  // Anciennes parties : un compteur pouvait avoir été rajeuni ; il retrouve ses vrais kilomètres.
  const vieux = o as { trafique?: unknown }; if (vieux.trafique !== undefined) { c.km = Math.round(c.km + bon(vieux.trafique, 1e7)); delete vieux.trafique; }
  if (o.choc !== undefined) { const x = o.choc && typeof o.choc === "object" ? o.choc : {}, l = LISTE_ORGANES.filter((k) => bon(x[k], 3) > 0); if (l.length) o.choc = Object.fromEntries(l.map((k) => [k, bon(x[k], 3)])); else delete o.choc; }
  // Ancienne partie : le moteur a l'âge du compteur.
  c.moteur = o.moteur === undefined ? Math.min(0.45, ageMoteur(c.km, genre)) : bon(o.moteur, 1);
  // Avant la 0.1.67, une occasion gardait l'usure d'un autre kilométrage que le sien : on retire ce que ni l'âge, ni les excès notés n'expliquent.
  if (!o.casse) c.moteur = Math.min(c.moteur, ageMoteur(c.km, genre) + NEGLIGENCE + Object.values(o.causes && typeof o.causes === "object" ? o.causes : {}).reduce((s: number, x) => s + bon(x, 1), 0));
  for (const k of ["refait", "poussoirs", "silencieux"] as const) if (o[k] !== undefined) o[k] = Math.min(c.km, bon(o[k], 1e7));
  if (o.allumage !== undefined) { o.allumage = bon(o.allumage, 1); if (!o.allumage) delete o.allumage; }
  if (o.fuite !== true) delete o.fuite;
  if (!estCouverture(o.piste)) delete o.piste;
  if (o.creve !== undefined) { o.creve = lireCreve(o.creve); if (!o.creve) delete o.creve; }
  if (o.degonfle !== undefined) o.degonfle = bon(o.degonfle, FUITE.max);
  if (o.cuve !== undefined) { o.cuve = lireCuve(o.cuve); if (!o.cuve) delete o.cuve; }
  if (o.casse !== undefined && o.casse !== true) delete o.casse;
  if (o.causes !== undefined) { const x = (o.causes && typeof o.causes === "object" ? o.causes : {}) as Record<string, unknown>; o.causes = { rupteur: bon(x.rupteur, 9), froid: bon(x.froid, 9), vidange: bon(x.vidange, 9), ...(bon(x.ancien, 9) ? { ancien: bon(x.ancien, 9) } : {}) }; }
  if (o.annee !== undefined && !(typeof o.annee === "number" && o.annee > 1900 && o.annee < 2200)) delete o.annee;
  if (o.paye !== undefined) o.paye = bon(o.paye, 1e9); if (o.investi !== undefined) o.investi = bon(o.investi, 1e9);
  return { ...o, ...(o.plafond === undefined ? {} : { plafond: c.plafond }), ...(o.sursis === undefined ? {} : { sursis: c.sursis }), km: c.km, moteur: c.moteur, use: { ...use, ...c.use }, elec: { ...elec, ...c.elec } };
}

/**
 * Un pneu sain perd environ 0,1 bar par mois, soit un millier de kilomètres pour un conducteur moyen ; un peu plus s'il est vieux.
 * À 0,5 bar sous la pression conseillée, il dure 20 % de moins.
 */
export const FUITE = { barParKm: 0.1 / 1000, max: 1, alerte: 0.5, usure: 0.5 } as const;
/** Hybride ou électrique : ses plaquettes durent en moyenne trois fois plus, le moteur freine à leur place. */
export const RECUPERATION = { duree: 3, max: 2.6, coupe: [1.2, 3] } as const;
/**
 * Part du ralentissement que prennent les plaquettes, m/s². La récupération passe d'abord, jusqu'à ce que la batterie accepte (`kW`) et sans dépasser
 * un freinage de tous les jours ; un appui franc, les derniers mètres et une batterie pleine font travailler les disques.
 */
export function auxPlaquettes(ralentit: number, vitesse: number, masse: number, kW: number, charge: number): number {
  const pleine = borne((1 - charge) / 0.04, 0, 1), lent = borne((vitesse - RECUPERATION.coupe[0]) / (RECUPERATION.coupe[1] - RECUPERATION.coupe[0]), 0, 1);
  return Math.max(0, ralentit - Math.min(RECUPERATION.max, (kW * 1000) / (masse * Math.max(3, vitesse))) * pleine * lent);
}
/** Façon de conduire pendant la distance parcourue, chaque valeur de 0 à 1. `frein` : ce que prennent les plaquettes ; `recupere` : le moteur en prend sa part. */
export interface Conduite { recupere?: boolean; frein: number; regime: number; glisse: number; secousses: number }
/** Ajoute `metres` parcourus. Conduite coulée : un peu mieux que les intervalles ; conduite sportive : deux à cinq fois plus vite. */
export function rouler(c: Carnet, metres: number, genre: "voiture" | "moto", fois: number, a: Conduite, fiab = 1, intervalles?: Record<Organe, number>) {
  // Compteur et usure avancent ensemble : l'échéance d'une vidange tombe toujours au même kilométrage affiché.
  c.km += (metres / 1000) * Math.max(1, fois);
  if (!fois) return;
  const d = (metres / 1000) * fois, plus: Record<Organe, number> = { revision: 0.7 + 2.2 * a.regime ** 4, pneus: 0.8 + 1.5 * a.glisse + 5 * a.glisse ** 2, freins: 0.55 + 3 * a.frein + 5 * a.frein ** 2, suspension: 0.85 + 2 * a.secousses, transmission: 0.8 + 1.6 * a.regime ** 3 };
  // Intervalle allongé par la récupération : un freinage appuyé use alors autant qu'ailleurs, seul le quotidien est épargné.
  if (a.recupere) plus.freins = 0.55 + RECUPERATION.duree * (3 * a.frein + 5 * a.frein ** 2);
  // Mécanique plus ou moins solide : l'écart de fiabilité compte pour moitié sur le moteur et la transmission.
  plus.revision *= 1 + (fiab - 1) / 2; plus.transmission *= 1 + (fiab - 1) / 2;
  plus.pneus *= 1 + FUITE.usure * (c.degonfle ?? 0); c.degonfle = Math.min(FUITE.max, (c.degonfle ?? 0) + d * FUITE.barParKm * (1 + 0.2 * Math.min(1, c.use.pneus)));
  for (const k of LISTE_ORGANES) c.use[k] = Math.min(3, c.use[k] + (d * plus[k]) / (intervalles?.[k] ?? ORGANES[k][genre]));
}

/** Un mètre de gomme qui frotte use comme 500 m de route : un train de pneus tient quelques dizaines de kilomètres de dérapage. La transmission souffre aussi, bien moins. */
const GOMME = 500, SECOUSSE = 25;
/** Glissement des pneus : `metres` frottés, en dérive, roues bloquées ou patinage à l'arrêt. `dur` : 1 sur route, moins sur la terre. Une gomme tendre part plus vite en glisse aussi, l'écart étant moindre qu'en roulant. */
export function deraper(c: Carnet, metres: number, genre: "voiture" | "moto", fois: number, dur = 1, intervalles?: Record<Organe, number>) {
  if (!fois || !(metres > 0)) return;
  const d = (metres / 1000) * fois * dur;
  c.use.pneus = Math.min(3, c.use.pneus + (d * GOMME) / Math.sqrt(ORGANES.pneus[genre] * (intervalles?.pneus ?? ORGANES.pneus[genre]))); c.use.transmission = Math.min(3, c.use.transmission + (d * SECOUSSE) / ORGANES.transmission[genre]);
}
/** Vitesse de frottement des pneus, m/s : travers au-delà de la dérive normale d'un virage, ou roue qui tourne trop vite ou trop lentement. `roues` : vitesse de chaque bande de roulement. */
export function frottement(u: number, v: number, roues: readonly number[]) {
  const vit = Math.hypot(u, v), travers = Math.max(0, Math.atan2(Math.abs(v), Math.abs(u)) - 0.12) * vit * Math.min(1, Math.max(0, (vit - 3) / 3)); // braquée au pas, une voiture se met de biais sans frotter
  return travers + Math.max(0, ...roues.map((w) => Math.abs(w - u) - 0.15 * Math.abs(u) - 0.8));
}

/** Multiplicateurs appliqués à la physique. */
export interface Entretien { puissance: number; frein: number; adherence: number; amorti: number; /** Tenue sous la pluie des sculptures usées, voitures seulement. 1 si absent. */ mouille?: number }
export const ENTRETIEN_NEUF: Entretien = { puissance: 1, frein: 1, adherence: 1, amorti: 1 };
/** Aucun effet jusqu'à l'échéance ; ensuite la baisse est progressive et atteint son plafond à deux fois l'intervalle. */
export function effets(c: Carnet, electrique = false): Entretien {
  const r = (k: Organe) => Math.min(1, Math.max(0, c.use[k] - 1)), mou = c.degonfle ?? 0;
  return { puissance: (1 - (electrique ? 0 : 0.25) * r("revision")) * (1 - 0.12 * r("transmission")), frein: 1 - 0.3 * r("freins"), adherence: (1 - 0.18 * r("pneus")) * (1 - 0.08 * mou), amorti: (1 - 0.45 * r("suspension")) * (1 - 0.12 * mou), mouille: 1 - 0.2 * Math.min(1, c.use.pneus) ** 1.6 };
}
/** Coût d'une intervention, arrondi à 10 €. */
export const coutEntretien = (k: Organe, prix: number) => Math.round((ORGANES[k].fixe + ORGANES[k].part * prix) / 10) * 10;
/** Décote à la revente : 1 à neuf, jusqu'à 0,55 pour un véhicule très roulé et mal suivi. */
export const decote = (c: Carnet) => Math.min(c.plafond ?? 1, Math.max(0.55, 1 - Math.min(0.3, c.km / 600_000) - 0.03 * LISTE_ORGANES.filter((k) => c.use[k] > 1).length - 0.03 * LISTE_ELECS.filter((k) => c.elec[k].mal > 0).length - (c.casse ? 0.3 : 0.2 * Math.max(0, (c.moteur ?? 0) - 0.5))));

/** Prix d'une réparation d'électronique : pièce et main-d'œuvre, à la dizaine d'euros. */
export const coutElec = (k: Elec, prix: number) => ({ piece: Math.round((ELECS[k].piece + ELECS[k].part * prix) / 10) * 10, main: ELECS[k].main });
/** Part de main-d'œuvre dans le prix de chaque entretien. */
const MAIN: Record<Organe, number> = { revision: 0.45, pneus: 0.2, freins: 0.4, suspension: 0.4, transmission: 0.55 };
export function detailEntretien(k: Organe, prix: number) { const t = coutEntretien(k, prix), main = Math.round((t * MAIN[k]) / 10) * 10; return { piece: t - main, main }; }
