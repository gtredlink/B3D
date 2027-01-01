// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Réglages d'énergie des hybrides et des électriques, comme sur les vraies : modes de conduite, position B, niveaux de
 * récupération au lever de pied, conduite à une pédale. Chaque fiche dit ce que son modèle propose (`energie`) ; sans ce champ, rien ne
 * s'affiche et rien ne change. Les valeurs de départ sont celles d'usine.
 */
import { borne, lisse } from "./maths.ts";

export type ModeEnergie = "ve" | "eco" | "normal" | "power" | "sport";
export const MODES_ENERGIE: Record<ModeEnergie, { nom: string; court: string }> = {
  ve: { nom: "Électrique", court: "EV" }, eco: { nom: "Éco", court: "ECO" }, normal: { nom: "Normal", court: "NOR" }, power: { nom: "Power", court: "PWR" }, sport: { nom: "Sport", court: "SPT" },
};
/** D'où vient l'énergie d'une hybride rechargeable : batterie seule, batterie puis essence au besoin, hybride à charge conservée, recharge en roulant. */
export type SourceEnergie = "ve" | "auto" | "hv" | "charge";
export const SOURCES_ENERGIE: Record<SourceEnergie, { nom: string; court: string }> = {
  ve: { nom: "Tout électrique", court: "EV" }, auto: { nom: "Électrique, essence au besoin", court: "AUTO" }, hv: { nom: "Hybride, charge conservée", court: "HV" }, charge: { nom: "Recharge en roulant", court: "CHG" },
};

export interface OptionsEnergie {
  /** Modes d'une hybride, dans l'ordre du sélecteur. */
  modes?: readonly ModeEnergie[];
  /** Hybride rechargeable : sources d'énergie au choix, dans l'ordre du bouton. */
  sources?: readonly SourceEnergie[];
  /** Ralentissement au lever de pied, m/s², du plus faible au plus fort. Un seul niveau : rien à régler. */
  retenue: readonly { nom: string; court: string; decel: number; /** Le moteur à essence est entraîné sans carburant : frein moteur. */ entraine?: boolean }[];
  /** Niveau à la livraison. */
  usine: number;
  /** Conduite à une pédale jusqu'à l'arrêt complet, tenu par les freins ; `usine` : active à la livraison. */
  pedale?: { usine: boolean };
  /** Puissance absorbée au lever de pied par la batterie (et, en B, par le moteur entraîné), à la mesure de la masse, kW. */
  kW: number;
  /** Bouton de pleine puissance au volant : tout ce que donne le moteur, quelle que soit la pédale ; secondes d'effet, puis d'attente. */
  boost?: { duree: number; attente: number };
  /** La pédale de frein commence par la récupération, avant les plaquettes. */
  freinMixte?: boolean;
}

/** Position B : la batterie prend ce qu'elle peut, le moteur à essence entraîné sans carburant dissipe le reste. Elle se sent aussi à 110 km/h. */
const HYBRIDE = { modes: ["ve", "eco", "normal", "power"], retenue: [{ nom: "Position D", court: "D", decel: 0.45 }, { nom: "Position B, frein moteur", court: "B", decel: 1.45, entraine: true }], usine: 0, kW: 52 } as const satisfies OptionsEnergie;
/** Dernière génération : en B, trois forces de récupération sans lancer le moteur, jamais jusqu'à l'arrêt complet. */
const RENFORCEE = { ...HYBRIDE, retenue: [HYBRIDE.retenue[0], { nom: "Position B, récupération faible", court: "B1", decel: 1 }, { nom: "Position B, récupération moyenne", court: "B2", decel: 1.5 }, { nom: "Position B, récupération forte", court: "B3", decel: 2 }], kW: 62 } as const satisfies OptionsEnergie;
/** Rechargeable : le mode électrique a son propre bouton, et la grosse batterie retient plus longtemps à vive allure. */
const RECHARGEABLE = { ...RENFORCEE, modes: ["eco", "normal", "sport"], sources: ["ve", "auto", "hv", "charge"], kW: 80 } as const satisfies OptionsEnergie;
/** Première génération : une seule touche électrique, pas encore d'Éco ni de Power. */
const PREMIERES: Record<string, Partial<OptionsEnergie>> = { shizuku2: { modes: ["ve", "normal"] },
  // Double embrayage rechargeable : seulement les positions D et B.
  farallon_hr: { retenue: HYBRIDE.retenue, modes: ["eco", "normal", "sport"] },
  estu3_hr180: { retenue: HYBRIDE.retenue, modes: ["eco", "normal", "sport"] }, estu3_hr225: { retenue: HYBRIDE.retenue, modes: ["eco", "normal", "sport"] } };
const RENFORCEES = new Set(["shizuku"]);
/** Écarts francs d'un niveau à l'autre : on doit sentir le réglage au premier lever de pied. */
const TROIS = [{ nom: "Récupération faible", court: "R1", decel: 0.5 }, { nom: "Récupération moyenne", court: "R2", decel: 1.2 }, { nom: "Récupération forte", court: "R3", decel: 2.25 }] as const;
/** Berlines et SUV électriques américains : récupération forte et arrêt complet d'origine. */
const MAINTIEN = { retenue: TROIS, usine: 2, pedale: { usine: true }, kW: 150 } as const satisfies OptionsEnergie;
/** Conduite à une pédale, m/s² (environ 0,27 g) : assez pour s'arrêter au feu sans toucher au frein. Mesures publiées : 0,19 à 0,21 g sur des berlines américaines en mode standard, 0,25 à 0,30 g pour les plus fermes ; au-delà de 100 km/h la puissance récupérable limite. */
export const UNE_PEDALE = 2.7;
const COUPEE = { nom: "Récupération coupée", court: "R0", decel: 0.08 } as const;
const TROIS_MOTO = [TROIS[0], { ...TROIS[1], decel: 1.3 }, { ...TROIS[2], decel: 2.5 }] as const;
const MOTO = { retenue: TROIS_MOTO, usine: 1, kW: 40 } as const satisfies OptionsEnergie;

/** Ce que chaque modèle propose dans la réalité. */
const VOITURES: Record<string, OptionsEnergie> = {
  electrique: MAINTIEN, eclair_sr: MAINTIEN, arc_perf: MAINTIEN, eclair_y: MAINTIEN, plaid: { ...MAINTIEN, kW: 220 }, foudre_x: { ...MAINTIEN, kW: 210 }, monolithe: { ...MAINTIEN, kW: 260 }, eclair_r2: MAINTIEN,
  // Premier roadster : récupération franche, sans aucun réglage.
  eclair_roadster: { retenue: [{ nom: "Récupération", court: "", decel: 1.5 }], usine: 0, kW: 40 },
  // Roue libre en D, retenue en B, jamais jusqu'à l'arrêt.
  taxi_elec: { retenue: [{ nom: "Position D, roue libre", court: "D", decel: 0.12 }, { nom: "Position B, récupération", court: "B", decel: 1.3 }], usine: 0, kW: 100, freinMixte: true },
  emissaire_elec: { retenue: [{ nom: "Position D, roue libre", court: "D", decel: 0.12 }, { nom: "Position B, récupération", court: "B", decel: 1.2 }], usine: 0, kW: 100, freinMixte: true },
  // Petite citadine : palettes au volant et bouton « une pédale ».
  libellule: { retenue: TROIS, usine: 1, pedale: { usine: false }, kW: 85, freinMixte: true },
  // Petite sportive électrique : cinq niveaux (roue libre à forte récupération) et arrêt à une pédale.
  estu3_elec: { retenue: [{ nom: "Position D", court: "D", decel: 0.6 }, { nom: "Position B, récupération forte", court: "B", decel: 1.5 }], usine: 0, kW: 80, freinMixte: true },
  braise: { boost: { duree: 10, attente: 30 }, retenue: [COUPEE, ...TROIS], usine: 1, pedale: { usine: false }, kW: 105, freinMixte: true },
  // Roue libre en D, trois niveaux au levier, puis B : jamais jusqu'à l'arrêt.
  tarn7_elec: { retenue: [{ nom: "Position D, roue libre", court: "D", decel: 0.1 }, { ...TROIS[0], court: "D1" }, { ...TROIS[1], court: "D2", decel: 1 }, { ...TROIS[2], court: "D3", decel: 1.5 }, { nom: "Position B, récupération forte", court: "B", decel: 2 }], usine: 0, kW: 80, freinMixte: true },
  // Roue libre ou palettes au volant ; l'arrêt à une pédale n'existe que sur les coréennes et la compacte chinoise.
  embrun: { retenue: [COUPEE, ...TROIS], usine: 1, kW: 110, freinMixte: true },
  dorade: { retenue: [TROIS[0], TROIS[1]], usine: 0, kW: 40, freinMixte: true },
  otarie: { retenue: [TROIS[0], TROIS[1]], usine: 0, kW: 100, freinMixte: true },
  comete: { retenue: [COUPEE, ...TROIS], usine: 1, pedale: { usine: false }, kW: 100, freinMixte: true },
  iris: { retenue: [COUPEE, ...TROIS], usine: 1, pedale: { usine: false }, kW: 160, freinMixte: true },
  esker: { retenue: [COUPEE, ...TROIS], usine: 1, pedale: { usine: false }, kW: 100, freinMixte: true },
  // Palettes : quatre forces, de la roue libre à la forte récupération.
  clairiere: { retenue: [COUPEE, ...TROIS], usine: 1, kW: 90, freinMixte: true },
  grelot: { retenue: [COUPEE, ...TROIS], usine: 1, pedale: { usine: false }, kW: 45, freinMixte: true },
  genette: { retenue: [{ nom: "Récupération", court: "", decel: 0.8 }], usine: 0, kW: 55, freinMixte: true },
  lucane: { retenue: [{ nom: "Position D", court: "D", decel: 0.6 }, { nom: "Position B, récupération forte", court: "B", decel: 1.3 }], usine: 0, kW: 80, freinMixte: true },
  mugur: { retenue: [{ nom: "Position D", court: "D", decel: 0.5 }, { nom: "Position B, récupération forte", court: "B", decel: 1.2 }], usine: 0, kW: 30, freinMixte: true },
  tison: { retenue: [{ nom: "Position D", court: "D", decel: 0.5 }, { nom: "Position B, récupération forte", court: "B", decel: 1.3 }], usine: 0, kW: 75, freinMixte: true },
  nevada: { retenue: [COUPEE, ...TROIS], usine: 2, kW: 300, freinMixte: true },
};
const MOTOS: Record<string, OptionsEnergie> = { electrique: MOTO, etincelle: { ...MOTO, kW: 9 }, energica: { retenue: [COUPEE, ...TROIS_MOTO], usine: 2, kW: 40 },
  klassiker: { ...MOTO, kW: 9 }, vidyut: { ...MOTO, kW: 20 }, shanfeng: { retenue: [TROIS[0]], usine: 0, kW: 3 }, costaud: { ...MOTO, kW: 9 }, ovale: MOTO, castorel: { retenue: [COUPEE, ...TROIS_MOTO], usine: 2, kW: 20 } };

const hybride = (o: OptionsEnergie, masse: number): OptionsEnergie => ({ ...o, kW: o.kW * Math.max(1, masse / 1455) });
export const optionsEnergie = (genre: "moto" | "voiture", f: { id: string; masse?: number; hybride?: unknown }): OptionsEnergie | null =>
  (genre === "moto" ? MOTOS[f.id] : f.hybride ? hybride({ ...((f.hybride as { prise?: unknown }).prise ? RECHARGEABLE : RENFORCEES.has(f.id) ? RENFORCEE : HYBRIDE), ...PREMIERES[f.id] }, f.masse ?? 0) : VOITURES[f.id]) ?? null;

export interface ReglageEnergie { mode: ModeEnergie; niveau: number; pedale: boolean; /** Nombre de niveaux du modèle à l'enregistrement. */ sur?: number; source?: SourceEnergie }

/** Charge en dessous de laquelle la batterie ne fournit plus la pleine puissance. */
const CHARGE_BOOST = 0.1;

export class Energie {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly options: OptionsEnergie;
  mode: ModeEnergie = "normal";
  niveau: number;
  pedale: boolean;
  /** Rechargeable : choix du conducteur ; électrique au démarrage. */
  source: SourceEnergie = "ve";
  /** Batterie à la réserve : la voiture roule en hybride d'elle-même, jusqu'à ce qu'elle soit assez rechargée. */
  repli = false;
  /** Batterie pleine : ce que la position B perd de sa force, 0 à 1. */
  pleine = 0;
  /** Mode repris quand le mode électrique s'interrompt. */
  private avant: ModeEnergie = "normal";
  /** Message à montrer une fois au conducteur ; à vider après lecture. */
  avis = "";
  /** Puissances du moment, kW : moteur à essence, batterie (positive quand elle se vide), roues (négative en récupération). */
  flux = { essence: 0, batterie: 0, roues: 0 };
  private decel = 0;
  private plafond = Infinity; private plafondReste = 0;
  /** Une aide au volant tient la pédale : pas plus de `max` m/s² au lever de pied, le temps qu'elle le redemande. */
  moderer(max: number) { this.plafond = max; this.plafondReste = 0.15; }

  constructor(options: OptionsEnergie) {
    this.options = options;
    this.niveau = options.usine;
    this.pedale = options.pedale?.usine ?? false;
  }

  /** Pleine puissance : secondes restantes, puis secondes avant de pouvoir recommencer. */
  boost = 0; attenteBoost = 0;
  /** Appui sur le bouton : pleine puissance, ou arrêt si elle est en cours. `charge` : batterie, 0 à 1. */
  appuyerBoost(charge: number, avance = true): string {
    const o = this.options.boost; if (!o) return "";
    if (this.boost > 0) { this.couperBoost(); return "Pleine puissance coupée"; }
    if (this.attenteBoost > 0) return `Pleine puissance dans ${Math.ceil(this.attenteBoost)} s`;
    if (charge < CHARGE_BOOST) return "Batterie trop basse pour la pleine puissance";
    if (!avance) return "Pleine puissance : en marche avant seulement";
    this.boost = o.duree; return `Pleine puissance : ${o.duree} s`;
  }
  couperBoost() { if (this.boost > 0) { this.boost = 0; this.attenteBoost = this.options.boost!.attente; } }
  /** À chaque pas ; vrai tant que le moteur doit tout donner. Le moindre coup de frein rend la main au conducteur. */
  suivreBoost(frein: number, avance: boolean, dt: number): boolean {
    if (this.boost <= 0) this.attenteBoost = Math.max(0, this.attenteBoost - dt);
    else if (this.boost <= dt || frein > 0.05 || !avance) this.couperBoost();
    else this.boost -= dt;
    return this.boost > 0;
  }

  /** Le conducteur a-t-il quelque chose à régler ? */
  get reglable() { return Boolean(this.options.modes || this.options.pedale || this.options.retenue.length > 1); }

  /** Change de mode ; `refus` : raison qui empêche le mode électrique en ce moment. */
  choisirMode(m: ModeEnergie, refus = ""): string {
    if (!this.options.modes?.includes(m)) return "";
    if (m === "ve") {
      if (refus) return `Mode électrique indisponible : ${refus}`;
      if (this.mode !== "ve") this.avant = this.mode;
    }
    this.mode = m;
    return m === "ve" ? "Mode électrique" : `Mode ${MODES_ENERGIE[m].nom}`;
  }
  /** Mode suivant ; le mode électrique est sauté quand il est indisponible. */
  modeSuivant(refus = ""): string {
    const l = this.options.modes;
    if (!l) return "";
    let i = (l.indexOf(this.mode) + 1) % l.length;
    if (l[i] !== "ve" || !refus) return this.choisirMode(l[i]);
    i = (i + 1) % l.length;
    return `${this.choisirMode(l[i])} (électrique : ${refus})`;
  }
  /** Ce que la voiture fait vraiment : hybride quand la batterie est à la réserve, quoi que dise le bouton. */
  get sourceActive(): SourceEnergie { return this.repli && this.source !== "charge" ? "hv" : this.source; }
  /** Source suivante ; celles que `refus` écarte sont sautées, avec la raison de la première. */
  sourceSuivante(refus: (s: SourceEnergie) => string): string {
    const l = this.options.sources;
    if (!l) return "";
    const i = l.indexOf(this.sourceActive); let raison = "";
    for (let k = 1; k < l.length; k++) {
      const s = l[(i + k) % l.length], r = refus(s);
      if (r) { raison ||= `${SOURCES_ENERGIE[s].court} : ${r}`; continue; }
      this.source = s; this.repli = false;
      return raison ? `${SOURCES_ENERGIE[s].nom} (${raison})` : SOURCES_ENERGIE[s].nom;
    }
    return raison;
  }
  interrompreVe(raison: string) { if (this.mode === "ve") { this.mode = this.avant; this.avis = `Mode électrique interrompu : ${raison}`; } }

  /** Palettes : récupération plus forte ou plus faible. Rend le texte à afficher, vide si rien n'a changé. */
  changerNiveau(sens: 1 | -1): string {
    const n = borne(this.niveau + sens, 0, this.options.retenue.length - 1);
    if (n === this.niveau) return "";
    this.niveau = n;
    return this.options.retenue[n].nom;
  }
  /** Palettes au volant : à gauche on retient davantage, et au-delà du plus fort niveau vient la conduite à une pédale. */
  palette(sens: 1 | -1): string {
    if (this.options.pedale && (sens > 0 ? !this.pedale && this.niveau === this.options.retenue.length - 1 : this.pedale)) return this.basculerPedale();
    return this.changerNiveau(sens);
  }
  /** Bouton unique : niveau suivant, puis la conduite à une pédale après le plus fort, puis retour au plus faible. */
  niveauSuivant(): string {
    if (this.options.pedale && !this.pedale && this.niveau === this.options.retenue.length - 1) return this.basculerPedale();
    this.niveau = this.pedale ? 0 : (this.niveau + 1) % this.options.retenue.length; this.pedale = false;
    return this.options.retenue[this.niveau].nom;
  }
  basculerPedale(): string {
    if (!this.options.pedale) return "";
    this.pedale = !this.pedale;
    return this.pedale ? "Une pédale : arrêt complet au lever de pied" : `Une pédale coupée : ${this.options.retenue[this.niveau].nom.toLowerCase()}`;
  }

  /**
   * Ralentissement demandé au moteur électrique, m/s². Il s'efface dans le premier dixième de la course de la pédale et s'installe en
   * une demi-seconde environ : ni à-coup, ni passagers secoués. `prise` : adhérence restante des roues motrices, 0 à 1.
   */
  retenir(u: number, pedale: number, masse: number, prise: number, dt: number): number {
    const v = Math.abs(u), bas = this.pedale ? lisse(0.05, 0.7, v) : lisse(1, 5, v), voulu = this.pedale ? UNE_PEDALE : this.options.retenue[this.niveau].decel * (this.niveau ? 1 - 0.4 * this.pleine : 1);
    const cible = Math.min(voulu, this.plafond, (this.options.kW * 1000) / (masse * Math.max(1, v))) * bas * (1 - lisse(0, this.pedale ? 0.2 : 0.1, pedale)) * borne(prise, 0, 1);
    if ((this.plafondReste -= dt) <= 0) this.plafond = Infinity;
    this.decel += borne(cible - this.decel, -9 * dt, 5 * dt);
    return this.decel;
  }
  /** Une pédale : à l'arrêt, les freins tiennent la voiture, même en côte. */
  tenirArret(u: number, pedale: number): number { return this.pedale && pedale < 0.02 ? (this.plafond < Infinity ? 0.1 : 0.35) * (1 - lisse(0.3, 0.9, Math.abs(u))) : 0; }
  oublier() { this.decel = 0; }

  exporter(): ReglageEnergie { return { mode: this.mode === "ve" ? this.avant : this.mode, niveau: this.niveau, pedale: this.pedale, sur: this.options.retenue.length, ...(this.options.sources ? { source: this.source === "auto" ? "auto" as const : "ve" as const } : {}) }; }
  /** Relit un réglage mémorisé ; toute valeur que ce modèle ne propose pas est ignorée. Le mode électrique ne survit pas à l'arrêt du contact ; sur une rechargeable, l'hybride et la recharge sont oubliés, l'automatique est gardé. */
  importer(r: unknown) {
    const l = (r ?? {}) as Partial<ReglageEnergie>;
    if (l.mode && l.mode !== "ve" && this.options.modes?.includes(l.mode)) this.mode = this.avant = l.mode;
    // Le modèle a gagné ou perdu des niveaux depuis : le plus fort reste le plus fort.
    const n = this.options.retenue.length, k = l.sur !== undefined && l.sur > 1 && l.sur !== n && l.niveau === l.sur - 1 ? n - 1 : l.niveau;
    if (Number.isInteger(k) && this.options.retenue[k!]) this.niveau = k!;
    if (this.options.sources && l.source === "auto") this.source = "auto";
    if (typeof l.pedale === "boolean" && this.options.pedale) this.pedale = l.pedale;
  }
}
export const creerEnergie = (genre: "moto" | "voiture", f: { id: string; masse?: number; hybride?: unknown }) => { const o = optionsEnergie(genre, f); return o ? new Energie(o) : null; };
