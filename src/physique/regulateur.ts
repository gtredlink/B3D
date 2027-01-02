// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Régulateur de vitesse, simple ou adaptatif. `EQUIPEMENT` dit, fiche par fiche, ce que porte le modèle dont elle s'inspire, à son millésime,
 * de série ou en option courante. Une fiche absente n'en a pas. Le conducteur électronique passe par les mêmes pédales que le joueur :
 * il ne peut rien que le moteur et les freins ne puissent faire.
 * `voie` : notices et catalogues de l'époque. Laissés sans : les modèles qui n'ont qu'une alerte sonore ou un vibreur, et ceux dont la fonction
 * n'est arrivée qu'après leur millésime (monolithe). Moins sûrs : endurance et urus (contenu exact du pack), puce (selon finition).
 */
import type { TronconRoute } from "../carte/types.ts";
import type { Usager } from "../trafic.ts";
import { borne, lisse, table } from "./maths.ts";
import type { Commandes, Vehicule } from "./vehicule.ts";

export type TypeRegulateur = "aucun" | "simple" | "adaptatif";
/** Maintien de voie : ramène dans la voie au bord de la ligne, ou suit le milieu (`maintienVoie.ts`). */
export type TypeVoie = "bord" | "centrage";
export interface Equipement {
  regulateur: TypeRegulateur;
  /** Première année du modèle à avoir reçu ce régulateur. */
  annee: number;
  /** Mise en marche à partir de cette allure, km/h. */
  min: number;
  max: number;
  /** En dessous, l'électronique rend la main, km/h. */
  coupure: number;
  /** Adaptatif : suit jusqu'à l'arrêt complet et repart. */
  arret?: boolean;
  /** Rapport le plus bas accepté. */
  rapport?: number;
  /** Maintien de voie du modèle à son millésime, de série ou en option courante. Une simple alerte sonore ne compte pas. */
  voie?: TypeVoie;
}
export const SANS_REGULATEUR: Equipement = { regulateur: "aucun", annee: 0, min: 0, max: 0, coupure: 0 };
const simple = (annee: number, plus: Partial<Equipement> = {}): Equipement => ({ regulateur: "simple", annee, min: 30, max: 200, coupure: 25, ...plus });
const adaptatif = (annee: number, plus: Partial<Equipement> = {}): Equipement => ({ regulateur: "adaptatif", annee, min: 30, max: 180, coupure: 25, ...plus });
/** Suit jusqu'à l'arrêt : boîte automatique, double embrayage ou électrique. */
const complet = (annee: number, plus: Partial<Equipement> = {}) => adaptatif(annee, { coupure: 0, arret: true, ...plus });

export const EQUIPEMENT: { voiture: Record<string, Equipement>; moto: Record<string, Equipement> } = {
  voiture: {
    estu2_12: simple(2014), estu2_12a: adaptatif(2019, { voie: "bord" }), estu2_15d: complet(2018, { voie: "bord" }), estu2_sw: complet(2018, { voie: "bord" }), estu2_thp: simple(2014), estu2_gtd: complet(2017), estu2_s250: simple(2015), estu2_s270: simple(2015), estu2_s263: simple(2018), estu3_12: complet(2021, { voie: "centrage" }), estu3_15d: complet(2021, { voie: "centrage" }), estu3_sw: complet(2021, { voie: "centrage" }), estu3_hr180: complet(2022, { voie: "centrage" }), estu3_hr225: complet(2021, { voie: "centrage" }), estu3_elec: complet(2023, { voie: "centrage" }), arceau_200: simple(2010), arceau_r: simple(2014), 
    berlinette250: simple(2017), berl2_252l: simple(2018), berl2_252v: simple(2018), berl2_292: simple(2019), berl2_292v: simple(2021), berl2_300v: simple(2022), berl2_300: simple(2022), berl2_300a: simple(2022), berl2_300s: simple(2025), berl2_300p: simple(2022), berl2_300c: simple(2023), berl2_300e: simple(2023), berl2_345: simple(2024), citadine: simple(2018), luciole: simple(2012), mirabelle: simple(2014), estuaire: simple(2014), belvedere: simple(2020), plai: simple(2018), pastille: simple(2018), codru: simple(2014), coupe: simple(2012), emissaire: simple(2018), emissaire_elec: simple(2020), onyx: simple(2021), brise: simple(2015), brise_rf: simple(2017), mulet: simple(2018),
    rallye: simple(2008), kitsune_370: simple(2009), ravenscar: simple(2009), selkie_r: simple(2014), godai: simple(2009), isar343: simple(2001), tarn32: simple(2002), abisko: simple(1995), kaminari: simple(1993), raiden: simple(1990),
    gt3rs: simple(2018), gransport: simple(2017), sterling: simple(2018), stingray: simple(2022), vipere: simple(2015), riviera: simple(2016), tirreno_s: simple(2008), sirio_v6: simple(2020),
    baroudeur: simple(2019, { voie: "bord" }), eclair_roadster: simple(2008),
    // Boîte manuelle : la distance est tenue, mais jamais jusqu'à l'arrêt.
    zephyr_r: adaptatif(2022, { voie: "centrage" }), alcyon: adaptatif(2022), muscle_v8: adaptatif(2018, { coupure: 20, voie: "bord" }), versant: adaptatif(2018, { voie: "bord" }), puce: adaptatif(2020, { voie: "centrage" }), colosse: adaptatif(2022, { voie: "bord" }), kazoku: adaptatif(2015, { min: 40, coupure: 35 }),
    berline_l6: complet(2019, { voie: "centrage" }), m4: complet(2021, { voie: "centrage" }), kitsune: complet(2022), "4x4": complet(2018), altair: complet(2021, { voie: "centrage" }), avant_rs: complet(2019, { voie: "centrage" }),
    quadri: complet(2020, { voie: "centrage" }), endurance: complet(2020, { voie: "bord" }), urus: complet(2018, { voie: "centrage" }), ambassade: complet(2016, { voie: "centrage" }),
    crotale5: simple(2013), crotale5_piste: simple(2016), kanade: simple(2010), kanade_piste: simple(2011),
    boxer5_c: simple(1998), boxer5_t: simple(2001),
    boxer6_c: simple(2005), boxer6_s: simple(2005), boxer6_sa: simple(2009), boxer6_t: simple(2007),
    boxer7_s: simple(2012), boxer7_sa: simple(2012), boxer7_s2: complet(2016),
    boxer8_c: complet(2020, { voie: "bord" }), boxer8_s: complet(2019, { voie: "bord" }), boxer8_gts: complet(2021, { voie: "bord" }), boxer8_ts: complet(2020, { voie: "bord" }),
    farallon: adaptatif(2020, { voie: "centrage" }), farallon_a: complet(2020, { voie: "centrage" }), farallon_hr: complet(2021, { voie: "centrage" }), farallon_x: complet(2020, { voie: "centrage" }), farallon_c: complet(2021, { voie: "centrage" }),
    mistral: complet(2017, { voie: "bord" }), tarn7_15sw: complet(2017, { voie: "bord" }), tarn7_15a: complet(2017, { voie: "bord" }), gti7: complet(2013, { voie: "bord" }), tarn7_gtd: complet(2013, { voie: "bord" }), tarn7_10: complet(2017, { voie: "bord" }), tarn7_10a: complet(2017, { voie: "bord" }), tarn7_elec: complet(2017, { voie: "bord" }), tarn7_16d: complet(2017, { voie: "bord" }), tarn7_16da: complet(2017, { voie: "bord" }), tarn7_20d: complet(2017, { voie: "bord" }), tarn7_20da: complet(2017, { voie: "bord" }), tarn7_20sw: complet(2017, { voie: "bord" }), gti7_m: complet(2013, { voie: "bord" }), tarn7_gtdm: complet(2013, { voie: "bord" }), gti7_230: complet(2014, { voie: "bord" }), gti7_265: complet(2014, { voie: "bord" }), gti7_230m: complet(2014, { voie: "bord" }), gti7_265m: complet(2014, { voie: "bord" }), gti7_245: complet(2017, { voie: "bord" }), gti7_290: complet(2017, { voie: "bord" }), gti7_245m: complet(2017, { voie: "bord" }), tarn7_x: complet(2017, { voie: "bord" }), tarn7_xa: complet(2017, { voie: "bord" }), tarn7_xsw: complet(2017, { voie: "bord" }), gti: complet(2020, { voie: "centrage" }), tribu: complet(2015, { voie: "bord" }), massif: complet(2016, { voie: "bord" }), nordmark: complet(2024, { voie: "centrage" }), taxi_elec: complet(2021, { voie: "centrage" }), libellule: complet(2020, { voie: "centrage" }), braise: complet(2024, { voie: "centrage" }), bramwell_s: complet(2025, { voie: "centrage" }), belgrave: complet(2023, { voie: "centrage" }),
    shizuku: complet(2023, { voie: "centrage" }), shizuku_r: complet(2023, { voie: "centrage" }), shizuku2: simple(2006, { min: 40, coupure: 35 }), shizuku3: simple(2009, { min: 40, coupure: 35 }), yamaneko: complet(2019, { voie: "centrage" }), kotori: complet(2020, { voie: "centrage" }), minato: complet(2019, { voie: "centrage" }), hayama: complet(2019, { voie: "centrage" }),
    embrun: complet(2025, { max: 180, voie: "centrage" }), dorade: complet(2025, { max: 150, voie: "centrage" }), otarie: complet(2023, { max: 150, voie: "centrage" }), comete: complet(2022, { max: 150, voie: "centrage" }), iris: complet(2021, { max: 180, voie: "centrage" }), esker: complet(2024, { max: 160, voie: "centrage" }),
    clairiere: complet(2024, { voie: "centrage" }), grelot: complet(2026, { voie: "bord" }), genette: simple(2024, { voie: "bord" }), lucane: complet(2023, { voie: "centrage" }), mugur: simple(2025, { voie: "bord" }), tison: complet(2024, { voie: "centrage" }),
    electrique: complet(2017, { max: 150, voie: "centrage" }), eclair_sr: complet(2017, { max: 150, voie: "centrage" }), arc_perf: complet(2024, { max: 150, voie: "centrage" }), eclair_y: complet(2020, { max: 150, voie: "centrage" }),
    plaid: complet(2021, { max: 150, voie: "centrage" }), foudre_x: complet(2016, { max: 150, voie: "centrage" }), monolithe: complet(2023, { max: 150 }),
  },
  moto: {
    triple: simple(2024, { min: 40, coupure: 35, rapport: 3 }), hayase900: simple(2025, { min: 40, coupure: 35, rapport: 3 }), gt: simple(2013), sportive: simple(2019),
    epervier: simple(2015), bourdon: simple(2021), chamois1200: simple(2013), mouflon: simple(2018), grue: simple(2020), loup1290: simple(2020, { min: 40, coupure: 35, rapport: 3 }),
    nagare560: simple(2020, { min: 50, max: 140, coupure: 40 }), luchs1200: simple(2021),
    mammouth: simple(2023), hibou: simple(2016), circaete: simple(2021), aspic: simple(2017), busard: simple(2021, { min: 31, rapport: 2 }), cigogne: simple(2001),
    electrique: simple(2019), energica: simple(2018),
    gerfaut: adaptatif(2021, { max: 160 }),
  },
};
export const equipementDe = (genre: "moto" | "voiture", id: string): Equipement => EQUIPEMENT[genre][id] ?? SANS_REGULATEUR;

/** Distances de l'adaptatif, en secondes derrière celui qui précède. */
export const ECARTS = [{ nom: "Distance courte", t: 0.4 }, { nom: "Distance moyenne", t: 0.65 }, { nom: "Distance longue", t: 1 }] as const;
/** Freinage le plus fort que l'électronique se permet, m/s². */
export const FREIN_MAX = { voiture: 3, moto: 2 } as const;
/**
 * Freinage d'urgence d'une voiture, adaptatif enclenché, par paliers comme sur les vraies : l'alerte d'abord (l'adaptatif freine toujours à son
 * maximum), puis un freinage partiel, puis le freinage plein tenu jusqu'au bout. Chaque palier se déclenche sur le ralentissement qu'il
 * faudrait pour éviter le choc (m/s²), ou sur le temps qui en sépare (s).
 */
export const URGENCE_MAX = 9;
export const PALIERS = { partiel: { besoin: 4.2, decel: 5, avant: 4.5 }, plein: { besoin: 5.6, temps: 0.9, avant: 3 } } as const;
/** Montée de la pression, m/s² par seconde ; et relâchement, une fois calé sur celui de devant : la voiture ne se cabre pas d'un coup. */
const MONTEE = 32, RELACHE = 14;
/** La caméra confirme l'obstacle pendant ce temps avant de freiner fort (s). */
const CONFIRME = 0.1;
/** Freinage que la chaussée permet, m/s² (8,5 sous la pluie, mesuré) : sur un sol glissant, les paliers viennent plus tôt. */
export const adherence = (v: Vehicule) => borne(13 * Math.min(1, ...v.contacts().map((k) => k.sol.mu)), 3.5, URGENCE_MAX);
/** Pied qui effleure le frein : sous `leger` rien, au-delà il faut tenir `tenue` seconde ; au-dessus de `franc`, coupure immédiate. */
const PEDALE = { leger: 0.12, franc: 0.3, tenue: 0.18 } as const;
/** Reprise de l'adaptatif selon la boîte, m/s² : douce en Éco, normale en Route et en manuelle, vive en Sport sans aller au plein gaz. */
export const REPRISES = { eco: 0.9, route: 1.5, sport: 2.7, manuelle: 1.5 } as const;
const repriseDe = (v: Vehicule) => REPRISES[v.energie?.options.modes ? ({ ve: "route", eco: "eco", normal: "route", power: "sport", sport: "sport" } as const)[v.energie.mode] : v.aides.boiteAuto ? v.aides.modeBoite : "manuelle"];
/** Angle (rad) au-delà duquel l'adaptatif d'une moto rend la main. */
export const ANGLE_MAX = 0.7;
const PORTEE = 160, LARGEUR_VOIE = 1.5, ARRET_COURT = 3;
/** Même voie : on s'y cherche sur presque toute sa largeur. Voie d'à côté : seulement celui qui mord franchement sur notre passage. */
const MEME_VOIE = 2.4, MORD = 1.1;

/** Où se trouve un point sur la route : `d` à droite du tracé, (tx, tz) sens du tracé. */
/** `voie` : rang de la voie de circulation, signé selon le côté du tracé. `s` : abscisse du point le plus proche sur la route. */
export interface Situation { /** Tronçon et rang du point le plus proche, pour le maintien de voie. */ trace?: { r: TronconRoute; k: number }; route: string; d: number; tx: number; tz: number; voie?: number; s?: number }
export type LecteurVoie = (x: number, z: number, y?: number, route?: string) => Situation | null;
export interface Devant { gap: number; vit: number; usager: Usager; /** Le choc n'aura pas lieu : on sera passé à côté (dépassement engagé, voiture qui sort). */ evite?: boolean }

const ecartAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/**
 * Celui qui précède dans la même voie, ou null. Sur une même route, on compare les places en travers de la chaussée. Sinon (carrefour, route
 * inconnue), on se sert d'une propriété du cercle : entre deux points d'une même voie, la corde fait avec le nez la moitié du changement de cap.
 */
export function vehiculeDevant(v: Vehicule, usagers: readonly Usager[], voie: LecteurVoie | null = null, suivi: Usager | null = null): Devant | null {
  const s = Math.sin(v.cap), c = Math.cos(v.cap), ici = voie?.(v.x, v.z, v.y) ?? null;
  let mieux: Devant | null = null;
  // Pente de la chaussée devant soi : elle dit à quelle altitude roule celui qui précède, et écarte qui passe sur le pont ou dessous.
  const P = ici?.trace?.r.points, i = ici?.trace?.k ?? 0, p0 = P?.[Math.max(0, i - 1)], p1 = P?.[Math.min(P.length - 1, i + 1)];
  const pente = p0 && p1 && p1.s > p0.s ? ((p1.y - p0.y) / (p1.s - p0.s)) * (s * ici!.tx - c * ici!.tz >= 0 ? 1 : -1) : null;
  for (const o of usagers) {
    const dx = o.x - v.x, dz = o.z - v.z, dist = Math.hypot(dx, dz);
    if (dist > PORTEE || dist < 0.5 || Math.abs((o.y ?? v.y) - v.y) > 4 + dist * 0.12) continue;
    const vue = Math.atan2(dx * c + dz * s, dx * s - dz * c);
    if (Math.abs(vue) > 0.9) continue;
    let cote = 0, glisse = 0; // place de l'autre en travers de la route, et vitesse à laquelle elle change
    const libre = o.libre > 0, tourne = ecartAngle(o.cap - v.cap), marge = LARGEUR_VOIE + (o === suivi ? 0.35 : 0);
    const la = ici && voie!(o.x, o.z, o.y, ici.route);
    if (la) {
      const sens = (cap: number, p: Situation) => Math.sin(cap) * p.tx - Math.cos(cap) * p.tz;
      if (!libre && sens(o.cap, la) * sens(v.cap, ici) < 0.2) continue; // il vient en face, ou il traverse
      const place = la.voie === undefined || ici.voie === undefined ? marge : (la.voie === ici.voie ? MEME_VOIE : Math.max(MORD, v.gabarit.demiLargeur + o.dl - 0.2)) + (o === suivi ? 0.3 : 0);
      cote = la.d - ici.d; if (Math.abs(cote) > place) continue;
      const travers = (cap: number, u: number, q: Situation) => u * (-Math.sin(cap) * q.tz - Math.cos(cap) * q.tx);
      glisse = (libre ? 0 : travers(o.cap, o.vit, la)) - travers(v.cap, v.u, ici);
    } else {
      if (pente !== null && Math.abs((o.y ?? v.y) - v.y - pente * dist) > Math.min(4.5, 2 + dist * 0.04)) continue;
      if (!libre && Math.cos(tourne) < 0.5) continue;
      if (Math.abs(dist * Math.sin(vue - (libre ? 0 : tourne / 2))) > marge) continue;
    }
    const gap = dist - v.gabarit.demiLongueur - o.dL;
    if (mieux && gap >= mieux.gap) continue;
    const vit = libre ? Math.max(0, o.vx * s - o.vz * c) : Math.max(0, o.vit), delai = v.u > vit ? borne(gap / (v.u - vit), 0, 1.5) : 0;
    mieux = { gap, vit, usager: o, evite: Math.abs(cote + glisse * delai) > v.gabarit.demiLargeur + o.dl + 0.15 };
  }
  return mieux;
}

/** Accélération que donne la pédale enfoncée sur le rapport engagé, m/s² : la même demande donne le même effort sur une citadine et une supercar. */
export function autorite(v: Vehicule): number {
  const f = v.fiche as unknown as { couple: readonly (readonly [number, number])[]; rayonRoue?: number; rayonArriere?: number }, r = f.rayonRoue ?? f.rayonArriere ?? 0.3;
  const d = Math.abs((v as unknown as { demult(r: number): number }).demult(v.rapport)) || 5;
  return borne((table(f.couple, Math.max(v.fiche.rupteur * 0.15, ((v.u / r) * d * 60) / (2 * Math.PI))) * d) / (r * v.masse), 0.5, 12);
}
export function autoriteFrein(v: Vehicule): number {
  const f = v.fiche as unknown as { freinAvant: number; freinArriere: number; rayonRoue?: number; rayonAvant?: number };
  return borne(v.genre === "voiture" ? (2 * (f.freinAvant + f.freinArriere)) / (f.rayonRoue! * v.masse) : f.freinAvant / (f.rayonAvant! * v.masse), 4, 30);
}

/** Conduite autonome : montée de l'accélération, m/s³, et poussée gardée en plus pour la côte et l'air, m/s². */
const ELAN_MONTEE = 2.6, RESERVE = 2.5;

export class Regulateur {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly equipement: Equipement;
  actif = false;
  /** Vitesse demandée, km/h ; gardée en mémoire après une coupure, 0 si aucune. */
  consigne = 0;
  /** Rang dans `ECARTS`. */
  ecart = 1;
  devant: Devant | null = null;
  /** Le freinage permis ne suffit pas : au conducteur d'agir. */
  alerte = false;
  /** À l'arrêt derrière un véhicule. */
  arrete = false;
  /** Message à montrer une fois ; à vider après lecture. */
  avis = "";
  /** Limitation du tronçon, km/h, quand le jeu la connaîtra. */
  limite: number | null = null;
  private effort = 0; private accel = 0; private voulue = 0; private uAvant: number | null = null; private xAvant = 0; private zAvant = 0;
  private urgence: Usager | null = null; private pression = 0; private aveugle = 0; private repit = 0; private evite = 0; private appuiFrein = 0;
  private bete: (() => number | null) | null = null;
  private vuDepuis = 0; private relache = 0; private aide: Usager | null = null; private feux = 0;
  private vitDevant = 0; private accelDevant = 0; private suivi: Usager | null = null;
  private vu = 0; private perdu = 0; private glisse = 0; private tempsArret = 0; private final = 0; private invite = false;

  constructor(e: Equipement) { this.equipement = e; }
  get present() { return this.equipement.regulateur !== "aucun"; }
  get adaptatif() { return this.equipement.regulateur === "adaptatif"; }

  private refus(v: Vehicule): string {
    const e = this.equipement;
    if (!this.present) return "Ce véhicule n'a pas de régulateur";
    if (v.ennuis?.regulateur) return "Régulateur en panne";
    if (v.chute || v.panneSeche || v.rapport < 1 || v.u * 3.6 < e.min - 0.5) return `Régulateur : à partir de ${e.min} km/h`;
    if (e.rapport && v.rapport < e.rapport) return `Régulateur : à partir du rapport ${e.rapport}`;
    return "";
  }
  /** Accélération voulue par la conduite autonome, m/s², à la place de celle du mode de conduite. */
  elan: number | null = null;
  private lancer(v: Vehicule, gaz: number) {
    this.actif = true; this.urgence = null; this.appuiFrein = this.pression = 0; this.alerte = this.arrete = false; this.final = this.glisse = this.tempsArret = 0;
    this.effort = gaz * autorite(v); this.uAvant = null; this.xAvant = v.x; this.zAvant = v.z; this.voulue = this.accel = v.accelLong;
  }
  /** Bouton principal : tient l'allure du moment, ou coupe. */
  basculer(v: Vehicule, gaz = 0): string {
    if (this.actif) { this.couper(); return "Régulateur coupé"; }
    const r = this.refus(v); if (r) return r;
    this.consigne = Math.round(borne(v.u * 3.6, this.equipement.min, this.equipement.max));
    this.lancer(v, gaz);
    return `Régulateur : ${this.consigne} km/h`;
  }
  /** Reprend la dernière vitesse demandée ; à l'arrêt derrière un véhicule, redonne le départ. */
  reprendre(v: Vehicule, gaz = 0): string {
    if (this.actif) { if (!this.arrete) return ""; this.tempsArret = 0; return "Régulateur : départ"; }
    if (this.present && !this.consigne) return "Aucune vitesse en mémoire";
    const r = this.refus(v); if (r) return r;
    this.lancer(v, gaz);
    return `Régulateur : ${this.consigne} km/h`;
  }
  /** Consigne plus haute ou plus basse. Par pas de 5, on tombe sur un compte rond. */
  regler(pas: number): string {
    if (!this.present || !this.consigne) return "";
    const p = Math.abs(pas), n = p > 1 ? (pas > 0 ? Math.floor(this.consigne / p + 1) : Math.ceil(this.consigne / p - 1)) * p : this.consigne + pas;
    this.consigne = borne(n, this.equipement.min, this.equipement.max);
    return `Régulateur : ${this.consigne} km/h`;
  }
  ecartSuivant(): string { if (!this.adaptatif) return ""; this.ecart = (this.ecart + 1) % ECARTS.length; return ECARTS[this.ecart].nom; }
  /** Bouton de rappel. Coupé : la vitesse en mémoire, sinon l'allure du moment. Déjà enclenché : la limitation de la route. C'est le frein qui coupe. */
  appuyer(v: Vehicule, gaz: number): string {
    if (this.actif && !this.arrete) return this.calerSurLimite(v, gaz);
    return this.present && !this.consigne ? this.basculer(v, gaz) : this.reprendre(v, gaz);
  }
  /** Tient la limitation de la route où l'on roule. */
  calerSurLimite(v: Vehicule, gaz = 0): string {
    const r = this.actif ? "" : this.refus(v); if (r) return r;
    if (!this.limite) return "Limitation inconnue ici";
    if (this.limite < this.equipement.min) return `Régulateur : à partir de ${this.equipement.min} km/h`;
    this.consigne = Math.min(this.limite, this.equipement.max); if (!this.actif) this.lancer(v, gaz);
    return `Régulateur : ${this.consigne} km/h, limitation`;
  }
  get enUrgence() { return this.urgence !== null || this.bete !== null; }
  /** Obstacle vu par la caméra hors véhicules (gros gibier), adaptatif enclenché : freinage d'urgence tant que `gap` rend une distance. */
  freinerPour(v: Vehicule, gap: () => number | null) {
    if (!this.actif || !this.adaptatif || v.genre !== "voiture") return;
    this.couper(); this.alerte = true; this.avis = "Freinage d'urgence"; this.bete = gap; this.pression = 0;
  }
  /** Feux de détresse : allumés par un freinage d'urgence plein, jusqu'à ce que le conducteur reparte. */
  get detresse() { return this.feux > 0; }
  /** Le conducteur freine face à un choc imminent, mais pas assez : la voiture complète. */
  get assiste() { return this.aide !== null; }
  /** Tout s'arrête sans message, freinage d'urgence compris : choc. */
  arreter() { this.couper(); this.urgence = this.aide = this.bete = null; this.pression = this.relache = 0; }
  couper(raison = "") {
    if (this.actif && raison) this.avis = `Régulateur coupé : ${raison}`;
    this.actif = this.arrete = this.alerte = false; this.devant = null; this.vu = this.perdu = this.final = 0;
  }

  /** Pédales réellement appliquées : celles du joueur, complétées par l'électronique. À appeler une fois par image. */
  conduire(cmd: Commandes, v: Vehicule, dt: number, usagers: readonly Usager[] = [], voie: LecteurVoie | null = null): Commandes {
    const du = this.uAvant === null ? 0 : v.u - this.uAvant; this.uAvant = v.u;
    const saut = Math.hypot(v.x - this.xAvant, v.z - this.zAvant) > 8 + v.vitesse * dt * 2; this.xAvant = v.x; this.zAvant = v.z;
    if (dt <= 0) return cmd;
    const pied = Math.max(cmd.freinAvant, cmd.freinArriere, cmd.freinMain), appui = pied > PEDALE.leger;
    this.appuiFrein = appui ? this.appuiFrein + dt : 0;
    const freine = pied > PEDALE.franc || this.appuiFrein > PEDALE.tenue;
    this.repit = Math.max(0, this.repit - dt); this.evite = Math.abs(cmd.direction) > 0.7 && v.u > 6 ? this.evite + dt : 0;
    this.feux = cmd.gaz > 0.3 || v.chute ? 0 : Math.max(0, this.feux - dt);
    if (this.bete) {
      const gap = this.bete(), repris = cmd.gaz > 0.5 || this.evite > 0.2;
      if (saut || v.chute || repris || gap === null || v.u < 0.3) {
        const arret = !saut && !repris && !v.chute && v.u < 1.5;
        if (arret) { this.avis = "Arrêt d'urgence : reprenez la main"; this.final = 2; }
        this.relache = arret || saut || repris || v.chute ? 0 : this.pression;
        this.bete = null; this.pression = 0; this.alerte = false;
      } else {
        this.pression = Math.min(adherence(v), this.pression + MONTEE * dt); if (this.pression >= 5.5) this.feux = 5;
        return this.freiner(cmd, v, this.pression, 1);
      }
    }
    if (this.urgence) {
      if (this.pression >= 5.5) this.feux = 5;
      // Freinage plein : il va jusqu'au bout, même si le conducteur freine aussi. Un coup d'accélérateur ou de volant franc le lève.
      const d = vehiculeDevant(v, usagers, voie, this.urgence); this.aveugle = d ? 0 : this.aveugle + dt;
      const repris = cmd.gaz > 0.5 || this.evite > 0.2;
      if (saut || v.chute || repris || this.aveugle > 0.3 || v.u < 0.3 || (d && v.u - d.vit < 0.3)) {
        if (!saut && !repris && !v.chute && v.u < 1.5) this.avis = "Arrêt d'urgence : reprenez la main";
        this.relache = saut || repris || v.chute || v.u < 1.5 ? 0 : Math.min(this.pression, adherence(v));
        this.urgence = null; this.pression = 0; this.repit = repris ? 2 : 0; this.final = !saut && !repris && v.u < 1.5 ? 2 : 0; this.alerte = false;
      } else { 
        // Le frein se dose sur la place qui reste, avec de la réserve : on s'arrête à deux ou trois mètres, pas à dix.
        const a = d ? v.u - d.vit : 0, vise = d ? borne((1.15 * a ** 2) / (2 * Math.max(0.3, d.gap - 2.5)), 6, URGENCE_MAX) : this.pression; this.pression += borne(vise - this.pression, -RELACHE * dt, MONTEE * dt);
        return this.freiner(cmd, v, this.pression, 1); }
    }
    if (this.aide) {
      const d = vehiculeDevant(v, usagers, voie, this.aide), approche = d ? v.u - d.vit : 0;
      if (saut || v.chute || !d || !appui || cmd.gaz > 0.3 || this.evite > 0.2 || approche < 0.3) this.aide = null;
      else return this.freiner(cmd, v, Math.min(adherence(v), (1.2 * approche ** 2) / (2 * Math.max(0.3, d.gap - 1.5))), 1);
    }
    if (this.relache > 0) {
      this.relache = cmd.gaz > 0.05 || v.chute || saut ? 0 : this.relache - RELACHE * dt;
      if (this.relache > 0) return this.freiner(cmd, v, this.relache, 1);
    }
    if (!this.actif) {
      // Arrêté par le freinage d'urgence : les freins restent serrés deux secondes, le temps que le conducteur reprenne la main.
      if (this.final > 0) {
        this.final -= dt;
        if (freine || cmd.gaz > 0.05 || v.chute) this.final = 0;
        else return this.freiner(cmd, v, FREIN_MAX[v.genre] * Math.min(1, this.final / 0.6));
      }
      return cmd;
    }
    const e = this.equipement, max = FREIN_MAX[v.genre], kmh = v.u * 3.6;
    // Un petit à-coup d'antiblocage sur une bosse ne compte pas, ni celui que provoque un freinage d'urgence.
    this.glisse = !this.alerte && (v.absActif > 0.35 || Math.max(v.tcActif, v.stabActive ?? 0) > 0.5) ? this.glisse + dt : 0;
    if (saut) this.couper(); // véhicule replacé ailleurs
    else if (v.chute) this.couper("chute");
    else if (v.ennuis?.regulateur) this.couper("capteur défaillant");
    else if (Math.abs(du) > 1.2 + 14 * dt) this.couper("choc");
    else if (freine || cmd.embrayage > 0.5) {
      // Il freine parce que ça presse : l'aide au freinage prend la suite si son pied ne suffit pas.
      const d = this.devant, a = d ? v.u - d.vit : 0; if (freine && v.genre === "voiture" && this.adaptatif && d && !d.evite && a > 1 && a ** 2 / (2 * Math.max(0.3, d.gap - 1)) > max * 0.9) this.aide = d.usager;
      this.couper();
    }
    else if (v.rapport < 1) this.couper("point mort");
    else if (v.panneSeche) this.couper("panne");
    else if (this.glisse > 0.5) this.couper("adhérence");
    else if (v.genre === "moto" && this.adaptatif && Math.abs(v.roulis) > ANGLE_MAX) this.couper("inclinaison");
    else if (!e.arret && kmh < e.coupure) this.couper("vitesse trop basse");
    if (!this.actif) return cmd;

    this.accel += (du / dt - this.accel) * Math.min(1, dt / 0.2);
    const reprise = this.adaptatif ? this.elan ?? repriseDe(v) : 1.2, allant = reprise / 1.5;
    let voulue = borne(0.4 * Math.max(1, allant) * (this.consigne / 3.6 - v.u), -1.2, reprise), vif = this.adaptatif ? 2.2 * allant : 1.3;
    if (this.adaptatif) {
      this.suivre(v, dt, usagers, voie);
      const d = this.devant;
      if (d) {
        if (d.usager !== this.suivi) { this.suivi = d.usager; this.vitDevant = d.vit; this.accelDevant = this.vuDepuis = 0; }
        this.vuDepuis += dt;
        this.accelDevant += (borne((d.vit - this.vitDevant) / dt, -9, 5) - this.accelDevant) * Math.min(1, dt / 0.25); this.vitDevant = d.vit;
        // Modèle du conducteur : quelques mètres, un temps d'avance, de quoi effacer l'écart de vitesse sans dépasser 2,2 m/s² ; et il imite
        // aussitôt celui de devant quand il ralentit ou repart.
        const approche = v.u - d.vit, but = 2.4 + ECARTS[this.ecart].t * v.u, vise = but + Math.max(-0.5 * but, (v.u * approche) / (2 * Math.sqrt(1.8 * 2.2)));
        const proche = 1 - lisse(1.5, 3, d.gap / but);
        let suit = 1.8 * Math.max(1, allant) * (1 - (vise / Math.max(0.5, d.gap)) ** 2) + 0.6 * proche * borne(this.accelDevant, -3, 1.5);
        // Derniers mètres derrière un véhicule arrêté : on finit de s'arrêter, sans ramper jusqu'à lui.
        if (d.vit < 0.3 && v.u < 2 && d.gap < 5) suit = Math.min(suit, -0.7);
        if (suit < voulue) { voulue = Math.max(-max, suit); vif = suit < -0.6 ? 8 : 4; }
        const besoin = approche > 0 ? approche ** 2 / (2 * Math.max(0.3, d.gap - 1)) : 0;
        const temps = approche > 0 ? d.gap / approche : 99;
        if (besoin > max * 1.08 && v.u > 2) { if (!this.alerte) this.avis = "Freinez !"; this.alerte = true; } else if (besoin < max * 0.6) this.alerte = false;
        if (v.genre === "voiture" && v.u > 1.5 && !this.repit && cmd.gaz < 0.5 && !d.evite && this.vuDepuis >= CONFIRME) {
          const { partiel, plein } = PALIERS, sol = borne(adherence(v) / 8, 0.6, 1);
          if ((besoin > plein.besoin * sol && temps < plein.avant / sol) || (temps < plein.temps && besoin > partiel.besoin * sol)) {
            this.pression = Math.max(this.pression, max); this.couper(); this.alerte = true; this.urgence = d.usager; this.aveugle = 0; this.avis = "Freinage d'urgence";
            return this.freiner(cmd, v, this.pression, 1);
          }
          if ((besoin > partiel.besoin * sol && temps < partiel.avant / sol) || (this.pression > 0 && besoin > max * 0.8)) {
            this.pression = Math.min(partiel.decel, Math.max(this.pression, max) + MONTEE * dt); this.voulue = this.accel; this.effort = -this.pression;
            return this.freiner(cmd, v, this.pression, 1);
          }
        }
        this.pression = 0;
      } else if (this.alerte = false, this.pression = 0, this.perdu > 0) voulue = Math.min(voulue, 0); // cible perdue dans un virage serré : on attend avant de relancer
      if (this.tenirArret(v, d, cmd, dt)) return { ...cmd, gaz: 0, freinAvant: 0.25, freinArriere: 0.25, freinMain: Math.min(1, this.tempsArret * 2) };
    }
    // En virage appuyé, on ne relance pas.
    voulue = Math.min(voulue, ((this.adaptatif && this.elan) || Math.min(1.8, 1.2 * Math.max(1, allant))) * (1 - lisse(2.5, 5, Math.abs(v.u * v.lacet))));
    this.voulue += borne(voulue - this.voulue, -vif * dt, Math.min(vif, this.elan === null ? 4 : ELAN_MONTEE) * dt);

    const pleine = autorite(v), manque = this.voulue - this.accel, demande = this.effort + 0.35 * manque, gaz = borne(demande / pleine, 0, 1);
    if (cmd.gaz > gaz + 0.01 && cmd.gaz > 0.03) { this.voulue = Math.min(this.accel, 0); return cmd; } // le conducteur accélère lui-même : il passe devant, la consigne attend
    this.effort = borne(this.effort + 1.7 * manque * dt, this.adaptatif ? -max * 1.4 : -0.25, this.elan === null ? pleine : Math.min(pleine, Math.max(0, this.voulue) + RESERVE));
    if (this.adaptatif && demande < -0.3) return this.freiner(cmd, v, Math.min(max * 1.3, -demande - 0.3));
    return { ...cmd, gaz: Math.max(cmd.gaz, gaz) };
  }

  /** Une autre aide freine : l'effort demandé au moteur retombe au lieu de grimper contre elle, sinon les roues patinent dès qu'elle relâche. */
  ceder(dt: number) { this.effort = Math.min(this.effort, Math.max(0, this.effort - 6 * dt)); this.voulue = Math.min(this.voulue, borne(this.accel, -1.2, 0)); }

  private freiner(cmd: Commandes, v: Vehicule, decel: number, plafond = 0.6): Commandes {
    const f = borne(decel / autoriteFrein(v), 0, plafond);
    return { ...cmd, gaz: 0, freinAvant: Math.max(cmd.freinAvant, f), freinArriere: Math.max(cmd.freinArriere, v.genre === "moto" ? f * 0.4 : f) };
  }

  /** Une cible compte après un dixième de seconde dans la voie, tout de suite si elle est proche ; perdue, elle est oubliée après un tiers de seconde. */
  private suivre(v: Vehicule, dt: number, usagers: readonly Usager[], voie: LecteurVoie | null) {
    const d = vehiculeDevant(v, usagers, voie, this.devant?.usager ?? null);
    if (d) {
      this.vu += dt; this.perdu = 0.7;
      if (this.devant || this.vu > 0.1 || d.gap < v.u * 0.8) this.devant = d;
    } else {
      this.vu = 0; this.perdu = Math.max(0, this.perdu - dt);
      if (this.devant && this.perdu < 0.37) this.devant = null;
    }
  }

  /** Arrêt derrière un véhicule : tenu au frein, repart seul si l'arrêt est bref, sinon sur un appui de reprise ou d'accélérateur. */
  private tenirArret(v: Vehicule, d: Devant | null, cmd: Commandes, dt: number): boolean {
    if (!this.equipement.arret) return false;
    if (!this.arrete) {
      if (v.u > 0.25 || !d || d.vit > 0.6 || d.gap > 7) return false;
      this.arrete = true; this.tempsArret = 0;
    }
    this.tempsArret += dt;
    const part = !d || d.vit > 0.8 || d.gap > 7;
    if (cmd.gaz > 0.05 || (part && this.tempsArret < ARRET_COURT)) { this.arrete = false; this.effort = 0; this.voulue = 0; return false; }
    if (part && !this.invite) { this.avis = "Reprise ou accélérateur pour repartir"; this.invite = true; }
    if (!part) this.invite = false;
    return true;
  }
}

/** Bouton + ou − : un appui bref vaut 5 km/h, un appui tenu défile de 1 en 1. */
export class AppuiLong {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private sens = 0; private t = 0; private defile = false;
  suivre(sens: number, dt: number): number {
    if (sens !== this.sens) {
      const bref = this.sens && !this.defile ? this.sens * 5 : 0;
      this.sens = sens; this.t = 0; this.defile = false;
      return bref;
    }
    if (!sens) return 0;
    this.t += dt;
    if (this.t < (this.defile ? 0.14 : 0.45)) return 0;
    this.t = 0; this.defile = true;
    return sens;
  }
}
