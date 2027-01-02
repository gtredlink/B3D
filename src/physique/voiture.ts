// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Dynamique d'une voiture à quatre roues, calculée 1000 fois par seconde.
 * Mêmes repères et mêmes pneus que la moto : chaque roue a sa charge, son glissement et sa vitesse.
 */
import { A_VIDE, AFFAISSEMENT, type Lest, lester, precontrainte } from "./chargement.ts";
import { COIN_AUTO, COIN_CARRE, COIN_KART } from "./collisions.ts";
import { PneuSale } from "./pneuSale.ts";
import { monterArete } from "./sol.ts";
import { BoiteAuto } from "./boite.ts";
import { creerEnergie, type SourceEnergie } from "./energie.ts";
import { CONSO_MAX, debitCarburant, profilConso } from "./consommation.ts";
import type { FicheVoiture, Hybride } from "../voitures.ts";
import { tenueAPlat, traineAPlat } from "../crevaison.ts";
import { BLOC_TOUCHE, type EtatDegats } from "../degats.ts";
import { ENTRETIEN_NEUF, type Entretien } from "../usure.ts";
import { type Ennuis, SANS_ENNUI } from "../pannes.ts";
import { adherenceBornee, AIDES_MESURE, type Aides } from "./aides.ts";
import { cransDe, liberte } from "./crans.ts";
import { fondre, veutBruler } from "./burn.ts";
import { DepartCanon, finesseCanon, pousseTenable, regimeCanon, tenirRegime } from "./departCanon.ts";
import { departCanonDe, electroniqueDe } from "./equipements.ts";
import { G, borne, densiteAir, lisse, melange, table } from "./maths.ts";
import { effetGlissade, effetTemperature, forcePneu, S_SOMMET, tenueMouillee, type Effort } from "./pneu.ts";
import { adoucirFin, type ToucheBordure, COMMANDES_NEUTRES, PAS, type Commandes, type Contact, type LecteurSol, type Sol, type Vehicule } from "./vehicule.ts";

const RPM = 60 / (2 * Math.PI);
/** Part de la puissance de la batterie que la voiture accepte de fournir seule avant de réveiller le thermique. */
const SEUIL_VE = { eco: 0.7, normal: 0.55, power: 0.3, sport: 0.3 } as const;
/** Part de sa puissance que la batterie ajoute au moteur à essence dès une accélération moyenne ; à fond, elle donne tout. */
const APPOINT = { ve: 1, eco: 0.25, normal: 0.45, power: 0.75, sport: 0.75 } as const;
/** Réponse de la pédale de chaque mode d'une hybride. */
const PEDALE_HYBRIDE = { ve: "route", eco: "eco", normal: "route", power: "sport", sport: "sport" } as const;
const EFFORT_NUL: Effort = { fx: 0, fy: 0, usage: 0, part: 0 };
const PLAT: Sol = { hauteur: 0, mu: 1, roulement: 0.015 };

export interface Roue {
  a: number;              // m devant le centre de gravité
  l: number;              // m à droite
  avant: boolean;
  w: number; tour: number; // rad/s, rad
  charge: number; comp: number; compV: number; prevH: number; pentX: number; pentY: number; stat: number; surArete: boolean;
  derive: number; glis: number;
  effort: Effort; sol: Sol;
  /** Huile, terre ou herbe emportées par ce pneu. */ sale: PneuSale;
  mod: number;            // antiblocage : part du freinage conservée
  frein: number;          // freinage ajouté par l'antidérapage, N.m
}

/** Part de l'adhérence du pneu qu'une pédale à fond atteint à haute vitesse. */
/** Sans antiblocage, pied au plancher et sous 65 km/h : freinage demandé rapporté à ce que tiennent les pneus sur sol sec, à l'avant et à l'arrière. */
const RESTE_AV = 1.1, RESTE_AR = 1.1;
/** Poids lourds (plus de 3,5 t) : leur correcteur de freinage suit la charge, et leurs pneus très chargés tiennent moins que leur poids ne le dit. */
const RESTE_LOURD = 0.98;
const MORSURE = 0.88;

/** Part de l'appui aérodynamique sur l'arrière, en plus de sa part du poids. */
const RECUL_APPUI = 0.1;

/** Part du volant que la chasse ramène vers la trajectoire, mains souples. */
const CHASSE = 0.9;
/** Temps que met une voiture saine à suivre un coup de volant, s. */
const RETARD_LACET = 0.1;
/** Et à se redresser quand le volant se rouvre : l'inertie la fait encore tourner, sans qu'elle parte. */
const RETARD_SORTIE = 0.28;
/** Un litre d'essence vaut autant de kWh pris à la batterie. */
const KWH_PAR_LITRE = 4;

export class Voiture implements Vehicule {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly genre = "voiture";
  fiche: FicheVoiture;
  aides: Aides = { ...AIDES_MESURE };
  vent = { x: 0, z: 0 };
  altitudeBase = 0;
  carburant: number;
  consoInst = 0;
  consoHeure = 0; depense = 0;
  consoFacteur = 1;
  masseCargaison = 0; masseAssise = 0; private lestVu: Lest = A_VIDE;
  /** Effet de la cargaison du moment, recalculé seulement quand elle change. */
  get lest(): Lest { const l = this.lestVu, f = this.fiche; return l.kg === this.masseCargaison && l.assis === this.masseAssise ? l : (this.lestVu = this.masseCargaison > 0 ? lester({ ...f, hauteur: f.visuel.hauteur }, this.masseCargaison, this.masseAssise, false) : { ...A_VIDE, kg: this.masseCargaison, assis: this.masseAssise }); }
  x = 0; y = 0; z = 0; cap = 0;
  u = 0; v = 0; vy = 0; lacet = 0;
  roulis = 0; roulisV = 0; tangage = 0; tangageV = 0;
  penteLong = 0; devers = 0;
  braquage = 0;           // rad, aux roues avant
  /** Appui latéral ressenti par le train avant (m/s²), filtré : il fait céder les articulations. */
  private appuiAvant = 0;
  moteur = 0; rapport = 1;
  chute = false; raisonChute = "";
  tempAv = 50; tempAr = 50;
  accelLong = 0; accelLat = 0;
  absActif = 0; tcActif = 0; frottement = 0; stabActive = 0;
  /** Lacet demandé au volant, avec le retard normal de la caisse, rad/s. */
  private lacetSuivi = 0;
  /** Part des gaz laissée par l'antidérapage. */
  private coupeEsp = 1;
  burn = false; /** Part de gomme gardée par les roues motrices : elle fond pendant un burn. */ private fond = 1; readonly canon = new DepartCanon(); private readonly aCanon: boolean;
  /** Réduction de traînée aérodynamique en aspiration (0 à 0,26). */
  aspiration = 0;
  pressionTurbo = 0;
  degats: EtatDegats | null = null;
  /** Effets d'un entretien en retard : 1 partout quand le véhicule est suivi. */
  entretien: Entretien = ENTRETIEN_NEUF;
  ennuis: Readonly<Ennuis> = SANS_ENNUI;
  roues: Roue[];
  private modTc = 1; private coupure = 0; private descend = false; private attente = 0; private arret = 0;
  private boite = new BoiteAuto(); private dtBoite = 0;
  /** Modes, position B, récupération et une pédale ; nul si le modèle n'a rien de tout cela. */
  readonly energie;
  readonly electronique;
  /** Vitesse (m/s) la plus forte de la caisse contre le sol, et des roues contre une bordure, depuis la dernière lecture. */
  chocSol = 0; chocBord = 0; bordures: ToucheBordure[] = [];
  /** Poids lourd ou kart : les efforts de butée, de différentiel et d'assistance, réglés pour une voiture, suivent la masse. 1 pour une voiture, jusqu'à 3,6 t. */
  private ech = 1;
  private freinRelache = true; // le frein a été relâché depuis l'arrêt : l'appui suivant demande la marche arrière

  /** Moteur vu par la boîte : un diesel change de rapport avant l'essoufflement, sans attendre le rupteur. */
  private moteurBoite: FicheVoiture & { montee: readonly number[] };
  constructor(fiche: FicheVoiture) {
    this.fiche = fiche;
    this.energie = creerEnergie("voiture", fiche);
    this.electronique = electroniqueDe("voiture", fiche.id); this.aCanon = departCanonDe("voiture", fiche.id);
    this.ech = fiche.masse > 3600 ? fiche.masse / 1800 : fiche.kart ? ((fiche.masse + fiche.pilote) * fiche.rayonRoue) / 420 : 1;
    this.moteurBoite = { ...fiche, rupteur: fiche.typeSon === "diesel" ? Math.round(fiche.rupteur * 0.9) : fiche.rupteur, montee: passagesIdeaux(fiche) };
    this.mobile = fiche.kart ? 0 : fiche.trainMobile ?? (fiche.transmission === "traction" ? melange(0.12, 0.22, lisse(0.07, 0.14, Math.max(...fiche.couple.map(([t, n]) => (t * n) / 7023.5)) / fiche.masse)) : 0.1);
    const a = fiche.empattement - fiche.cgArriere, l = fiche.voie / 2;
    this.roues = ([[a, -l], [a, l], [-fiche.cgArriere, -l], [-fiche.cgArriere, l]] as const).map(([a, l]) => ({
      a, l, avant: a > 0, w: 0, tour: 0, charge: 0, comp: 0, compV: 0, prevH: 0, pentX: 0, pentY: 0, stat: 0, surArete: false, derive: 0, glis: 0, effort: EFFORT_NUL, sol: PLAT, sale: new PneuSale(), mod: 1, frein: 0 }));
    this.moteur = fiche.hybride ? 0 : fiche.ralenti / RPM;
    this.modeVe = Boolean(fiche.hybride);
    if (fiche.hybride?.prise) this.batterie = 1;
    this.puissance = Math.max(...fiche.couple.map(([t, n]) => (t <= fiche.rupteur ? (n * t) / RPM : 0)));
    this.carburant = fiche.reservoir;
  }

  /** Hybride : charge de la petite batterie (0 à 1) et roulage électrique seul, thermique coupé. */
  batterie = 0.6;
  modeVe = false;
  /** Rechargeable : charge à tenir en hybride, et source d'énergie pour laquelle elle a été relevée. */
  private tenue = 0; private sourceVue: SourceEnergie | null = null;
  /** Rechargeable : roule-t-elle sur sa batterie, et énergie qui reste avant la réserve, kWh. Nul pour toutes les autres. */
  get prise(): { ve: boolean; utiles: number } | null {
    const h = this.fiche.hybride, p = h?.prise;
    return p ? { ve: this.consoFacteur > 0 && this.carburant <= 1e-4 || this.electriqueVoulu, utiles: (Math.max(0, this.batterie - p.reserve) * h!.batterieWh) / 1000 } : null;
  }
  private get electriqueVoulu() { const s = this.energie!.sourceActive; return s === "ve" || s === "auto"; }
  /** Rechargeable : ce qui empêche cette source en ce moment ; vide si elle est possible. */
  refusSource(s: SourceEnergie): string {
    const h = this.fiche.hybride, p = h?.prise;
    if (!p) return "";
    if (s === "ve" || s === "auto") return this.batterie < p.reprise ? "batterie à la réserve" : s === "ve" && Math.abs(this.u) * 3.6 > h!.boutonVe ? "vitesse trop élevée" : "";
    return this.panneEssence ? "réservoir vide" : s === "charge" && this.batterie >= p.jusqua - 0.01 ? "batterie déjà chargée" : "";
  }
  /** Rechargeable à la borne : rend les kWh pris. */
  brancher(kWh: number): number {
    const h = this.fiche.hybride; if (!h?.prise) return 0;
    // Contact coupé pour brancher : l'hybride et la recharge en roulant sont oubliés.
    if (!this.electriqueVoulu && !this.energie!.repli) this.energie!.source = "ve";
    const avant = this.batterie; this.batterie = Math.min(1, avant + (kWh * 1000) / h.batterieWh);
    return ((this.batterie - avant) * h.batterieWh) / 1000;
  }
  private thermique = false; private regimeThermique = 0; private essence = 0; private chargeForcee = false; private depuisBascule = 9; private sansGaz = 0; private puissance = 0;
  /** Compte-tours : sur une hybride, celui du moteur à essence (0 quand il est coupé), sans lien avec la vitesse. */
  get tours() { return this.fiche.hybride ? this.regimeThermique : this.moteur * RPM; }
  get vitesse() { return Math.hypot(this.u, this.v); }
  get masse() { return (this.fiche.electrique ? this.fiche.masse + this.fiche.pilote : this.fiche.masse + this.fiche.pilote - (this.fiche.reservoir - this.carburant) * 0.74) + this.masseCargaison; }
  get capaciteReservoir() { return this.fiche.reservoir; }
  private get panneEssence() { return this.consoFacteur > 0 && this.carburant <= 1e-4; }
  /** Une rechargeable sans essence finit d'abord sa batterie. */
  get panneSeche() { const p = this.fiche.hybride?.prise; return this.panneEssence && (!p || this.batterie <= p.reserve - 0.018); }
  get electrique() { return Boolean(this.fiche.electrique); }
  /** Embrayage géré par la voiture : aide active, boîte automatique enclenchée, ou aucune pédale d'embrayage sur le vrai modèle. Lui seul évite de caler à l'arrêt. */
  private get embrayeSeul() { return this.aides.embrayageAuto || this.aides.boiteAuto || Boolean(this.fiche.sansPedale); }
  get gabarit() { return { demiLargeur: this.fiche.largeur / 2, demiLongueur: this.fiche.longueur / 2, inertie: this.fiche.inertieLacet, coin: this.fiche.kart ? COIN_KART : this.ech > 1 ? COIN_CARRE : COIN_AUTO }; }
  /** Aides réellement disponibles : le réglage du joueur, borné par l'équipement du modèle quand on le demande. */
  get abs() { return this.aides.abs && !this.ennuis.abs && (!this.aides.origine || this.electronique.abs); }
  get tc() { return this.aides.antipatinage && !this.ennuis.motricite && (!this.aides.origine || this.electronique.tc); }
  get esp() { return this.aides.stabilite && !this.ennuis.motricite && (!this.aides.origine || this.electronique.esp); }
  /**
   * Couple de freinage disponible à cette allure, avant et arrière, rapporté au maximum. Lancée, une voiture ne bloque pas ses roues sur sol sec et plat : la garniture mord moins
   * sur un disque qui file, l'air charge les pneus, et la roue garde son élan. En ralentissant, la même pédale mord davantage : il faut la relâcher peu à peu, sinon ça bloque.
   * La référence est le pneu sec sous sa charge normale : une bosse qui déleste, la pluie, la terre ou un pneu usé font donc toujours bloquer, même vite.
   */
  private mordant(pedale: number): readonly [number, number] {
    const f = this.fiche, k = lisse(18, 36, Math.abs(this.u)), seul = !this.abs; if ((!k && !seul) || !f.freinAvant) return [1, 1];
    const P = (f.masse + f.pilote) * G * this.charge, mu = Math.min(f.pneuAvant.mu, f.pneuArriere.mu) * this.gomme, plonge = (MORSURE * mu * f.cgHauteur) / f.empattement, av = f.cgArriere / f.empattement;
    // Sans antiblocage, le circuit est réglé pour que les roues ne bloquent qu'en fin de course, l'avant d'abord : en bas de vitesse aussi, il reste de la pédale à doser.
    const part = (p: number, pneu: typeof f.pneuAvant, couple: number, reste: number) => { if (couple <= 0) return 1; const tient = (pneu.mu * (pneu.long ?? 1) * this.gomme * P * Math.max(0.12, p) * f.rayonRoue) / (2 * couple); const bout = melange(seul ? Math.min(1, reste * tient) : 1, Math.min(1, MORSURE * tient), k); return seul ? adoucirFin(pedale, bout) : bout; };
    // Sans antiblocage, le répartiteur suit le vrai report de charge à la limite des pneus : les deux trains travaillent ensemble, l'avant juste un peu plus.
    const report = Math.min(0.94 * (1 - av), (mu * Math.min(f.pneuAvant.long ?? 1, f.pneuArriere.long ?? 1) * f.cgHauteur) / f.empattement);
    return seul ? [part(av + report, f.pneuAvant, f.freinAvant, f.masse > 3500 ? RESTE_LOURD : RESTE_AV), part(1 - av - report, f.pneuArriere, f.freinArriere, f.masse > 3500 ? RESTE_LOURD : RESTE_AR)] : [part(av + plonge * 0.9, f.pneuAvant, f.freinAvant, 1), part((1 - av - plonge) * 0.86, f.pneuArriere, f.freinArriere, 1)];
  }
  private pedaleTenue = 0.8;
  get freinTenable(): readonly [number, number] {
    // La pédale ne donne pas tout son couple (voir `mordant`) : on vise le freinage que tiennent les pneus, pas la position.
    const f = this.fiche, mord = [this.mordant(this.pedaleTenue)[0], 0, this.mordant(this.pedaleTenue)[1]], part = (a: number, p: typeof f.pneuAvant, couple: number, temp: number) => {
      const r = this.roues[a], s = this.roues[a + 1], mu = p.mu * (p.long ?? 1) * Math.min(this.tenueSol(r), this.tenueSol(s)) * this.gomme * this.entretien.adherence * effetTemperature(temp, p.temperature);
      return couple > 0 ? (0.96 * mu * Math.min(r.charge, s.charge) * f.rayonRoue) / (couple * mord[a] * this.entretien.frein) : 1;
    }, tout = borne(Math.min(part(0, f.pneuAvant, f.freinAvant, this.tempAv), part(2, f.pneuArriere, f.freinArriere, this.tempAr)), 0.05, 1);
    this.pedaleTenue = tout;
    return [tout, tout];
  }
  get chargeAv() { return this.roues[0].charge + this.roues[1].charge; }
  get chargeAr() { return this.roues[2].charge + this.roues[3].charge; }
  private pire(i: number): Effort { const a = this.roues[i], b = this.roues[i + 1]; return (a.charge > b.charge ? a : b).effort; }
  get effortAv() { return this.pire(0); }
  get effortAr() { return this.pire(2); }
  /** Part de tenue latérale que perd l'arrière quand il se déleste : une traction légère de l'arrière pivote déjà d'elle-même, une propulsion bien assise en a besoin. */
  private get legerete() { const f = this.fiche; return f.kart || this.ech > 1 ? 0 : melange(0.12, 0.7, lisse(0.38, 0.5, 1 - f.cgArriere / f.empattement)); }
  /** Mobilité du train arrière au lever de pied : celle de la fiche ; à défaut, une traction aide un peu à tourner, davantage quand elle est sportive ; les autres à peine. */
  private readonly mobile: number;
  /** Angle entre la direction du nez et la trajectoire. */
  /** Ce que le sol offre à cette roue : l'avantage des tout-terrain ne vaut que sur sol meuble, celui des pneus pluie que sur route mouillée. */
  private tenueSol(r: Voiture["roues"][number]) {
    const f = this.fiche, s = r.sol; if (s.eau) return s.mu * (1 - this.ennuis.pluie) * (this.entretien.mouille ?? 1) * tenueMouillee(r.avant ? f.pneuAvant : f.pneuArriere, r.stat, this.u);
    return f.adherenceTerre && s.mu < 0.85 && s.roulement > 0.025 ? melange(s.mu, 0.90, f.adherenceTerre) : s.mu;
  }
  /** Niveau Arcade seulement : le pilote contrebraque à la place du joueur et une force freine le tête-à-queue. Ailleurs, rien de tel : tout passe par les pneus, pour toutes les voitures. */
  /** Ce que l'électronique laisse passer avant d'agir : 0 sur une familiale, plus sur une sportive née pour la piste, davantage encore au cran le plus libre. */
  get libreTc() { const g = Math.max(liberte(this.aides, "antipatinage", "voiture", this.fiche.id), cransDe("antipatinage", "voiture", this.fiche.id) > 1 ? -1 : liberte(this.aides, "stabilite", "voiture", this.fiche.id)); return this.temperament + (g > 0 ? (1 - this.temperament) * g : 0.6 * g); }
  get libreEsp() { return this.temperament + (1 - this.temperament) * liberte(this.aides, "stabilite", "voiture", this.fiche.id); }
  private get temperament() { const g = this.fiche.pneuArriere.gomme; return g === "semi" ? 0.3 : g === "sport" ? 0.15 : 0; }
  /** Départ arrêté en cours : le pilote dose encore l'embrayage. */
  private demarre = true;
  private get secouru() { return this.aides.rattrapage > 1; }
  get glissade() { return this.vitesse > 3 ? Math.atan2(this.v, Math.abs(this.u)) : 0; }
  /** Dérive du train arrière, rad : la vraie glisse. Dans une épingle au pas, la caisse est de travers sur sa trajectoire sans que rien ne glisse ; les roues arrière, elles, roulent droit. */
  get glisseAr() { return this.vitesse > 3 ? Math.atan2(this.v - this.lacet * this.fiche.cgArriere, Math.abs(this.u)) : 0; }

  remplir(litres: number): number {
    const ajout = Math.max(0, Math.min(litres, this.fiche.reservoir - this.carburant));
    this.carburant += ajout;
    return ajout;
  }

  subirChoc(du: number, dv: number, _dw: number, intensite: number) {
    // Kart : bas, large et ceinturé de pare-chocs ; il rebondit à plat et ne se retourne pas sur un contact.
    if (this.fiche.kart) { this.roulisV += borne(-dv * 0.05, -0.5, 0.5); this.tangageV += borne(du * 0.05, -0.5, 0.5); if (intensite > 3) for (const r of this.roues) { r.derive *= 0.4; r.glis *= 0.4; } return; }
    this.roulisV += borne(-dv * 0.14, -1.8, 1.8);
    this.tangageV += borne(du * 0.12, -1.6, 1.6);
    // Choc très violent : la voiture décolle, et un coup de travers la retourne.
    if (intensite > 14 && !this.tonneau) {
      this.vy += Math.min(4.2, (intensite - 14) * 0.13 + Math.abs(dv) * 0.12);
      if (Math.abs(dv) > 5.5) { this.roulisV += borne(-dv * 0.36, -6.5, 6.5); if (Math.abs(dv) > 8) this.partirEnTonneau(); }
      else this.tangageV += borne(du * 0.05, -1.4, 1.4);
    }
    if (intensite > 3) for (const r of this.roues) { r.derive *= 0.4; r.glis *= 0.4; }
  }

  placer(x: number, z: number, cap: number, sol: LecteurSol, vitesse = 0) {
    const f = this.fiche;
    this.x = x; this.z = z; this.cap = cap; this.u = vitesse;
    this.v = this.vy = this.lacet = this.roulisV = this.tangageV = this.braquage = this.appuiAvant = this.volant = 0;
    const h = this.roues.map((r) => { r.sale.propre(); const s = this.lire(r, sol); r.prevH = s.hauteur; return s.hauteur; });
    this.tangage = Math.atan2((h[0] + h[1] - h[2] - h[3]) / 2, f.empattement);
    this.roulis = -Math.atan2((h[1] + h[3] - h[0] - h[2]) / 2, f.voie);
    const av = (h[0] + h[1]) / 2, ar = (h[2] + h[3]) / 2;
    this.y = ar + ((av - ar) * f.cgArriere) / f.empattement + f.cgHauteur;
    for (const r of this.roues) { r.w = vitesse / f.rayonRoue; r.derive = r.glis = r.frein = 0; r.mod = 1; }
    this.modTc = 1; this.coupure = this.attente = this.arret = this.pressionTurbo = this.aspiration = 0;
    this.freinRelache = true;
    this.energie?.oublier(); this.essence = 0; this.chargeForcee = false;
    this.boite.oublier(); this.dtBoite = 0; this.canon.oublier();
    this.tonneau = false; this.toursTonneau = this.derniereReception = 0; this.raclages.length = 0;
    this.chute = false; this.raisonChute = ""; this.rapport = 1;
    if (f.hybride) {
      this.moteur = (vitesse / f.rayonRoue) * f.hybride.reduction;
      this.thermique = false; this.regimeThermique = 0; this.depuisBascule = 9; this.modeVe = true;
      return;
    }
    if (vitesse > 1) while (this.rapport < f.rapports.length && r2(this) > f.rupteur * 0.6) this.rapport++;
    this.moteur = Math.max(f.ralenti / RPM, vitesse > 1 ? r2(this) / RPM : 0);
  }

  /** `d` : mètres parcourus depuis la lecture précédente. */
  private lire(r: Roue, sol: LecteurSol, d = 0) {
    const s = Math.sin(this.cap), c = Math.cos(this.cap);
    r.sol = r.sale.lire(sol(this.x + s * r.a + c * r.l, this.z - c * r.a + s * r.l), d);
    const m = monterArete(r.sol, this.fiche.rayonRoue, s, c);
    r.pentX = m.long; r.pentY = m.lat;
    if (m.hauteur > 0) r.sol = { ...r.sol, hauteur: r.sol.hauteur + m.hauteur };
    return r.sol;
  }

  demult(r: number) { const f = this.fiche; if (f.hybride) return Math.sign(r) * f.hybride.reduction; return r === 0 ? 0 : r < 0 ? -f.marcheArriere * f.finale : f.rapports[r - 1] * f.finale; }

  /** Passage demandé par le conducteur. En automatique, la boîte le respecte quelques secondes. */
  changerRapport(sens: 1 | -1) { const r = this.rapport; this.passer(sens); if (this.rapport !== r) this.boite.tenir(); }

  private passer(sens: 1 | -1) {
    if (this.coupure > 0 || this.chute || (this.fiche.kart && this.fiche.rapports.length < 2)) return;
    const r = this.rapport + sens, w = (this.roues[2].w + this.roues[3].w) / 2;
    if (r < -1 || r > (this.fiche.hybride ? 1 : this.fiche.rapports.length) || (r < 0 && this.u > 1.5) || (r > 0 && this.u < -1.5)) return;
    if (r > 0 && sens < 0 && w * this.demult(r) * RPM > this.fiche.rupteur * 1.02) return;
    this.descend = r < this.rapport; this.rapport = r; this.coupure = this.fiche.doubleEmbrayage ? 0.05 : this.aides.modeBoite === "sport" ? 0.09 : 0.14; this.coupure *= this.fiche.passage ?? 1; this.coupure += this.ennuis.passage;
  }

  /** Tonneau en cours : la caisse roule sur ses arêtes, sans suspension ni pneus. */
  tonneau = false;
  /** Arêtes de la caisse qui viennent de cogner le sol (tonneau) ; à vider après lecture. */
  raclages: { cote: number; toit: boolean; v: number }[] = [];
  private aretesAuSol = [false, false, false, false];
  /** Tours complets du tonneau en cours ou du dernier. */
  toursTonneau = 0;
  private roulisDepart = 0; private dureeTonneau = 0;
  private partirEnTonneau() {
    if (this.tonneau) return;
    this.tonneau = true; this.roulisDepart = this.roulis; this.dureeTonneau = 0; this.toursTonneau = 0; this.aretesAuSol.fill(false);
    this.tomber("tonneau");
  }

  /** Section de la caisse vue de face : quatre arêtes qui heurtent le sol, rebondissent et accrochent. */
  private roulerSurLaCaisse(sol: LecteurSol, dt: number) {
    const f = this.fiche, L = f.largeur / 2, bas = f.cgHauteur, haut = Math.max(0.5, f.visuel.hauteur - f.cgHauteur);
    const hSol = sol(this.x, this.z).hauteur, sr = Math.sin(this.roulis), cr = Math.cos(this.roulis);
    let N = 0, Fy = 0, C = 0;
    for (const [i, [l, z]] of [[-L, -bas], [L, -bas], [-L * 0.74, haut], [L * 0.74, haut]].entries()) {
      const pen = hSol - (this.y - l * sr + z * cr);
      if (pen <= 0) { if (pen < -0.05) this.aretesAuSol[i] = false; continue; }
      const dy = -l * cr - z * sr, dl = -l * sr + z * cr; // dérivées de la hauteur et du travers par rapport au roulis
      const vc = this.vy + this.roulisV * dy, vt = this.v + this.roulisV * dl;
      if (-vc > this.chocSol) this.chocSol = -vc;
      // Premier contact de cette arête : la tôle encaisse la chute, plus un peu de ce qui racle.
      if (!this.aretesAuSol[i]) { this.aretesAuSol[i] = true; const v = Math.max(0, -vc) + 0.12 * Math.hypot(vt, this.u); if (v > 1 && this.raclages.length < 8) this.raclages.push({ cote: l < 0 ? -1 : 1, toit: i > 1, v }); }
      const n = Math.max(0, 420 * pen - 13 * vc), t = -0.62 * n * borne(vt / 0.6, -1, 1);
      N += n; Fy += t; C += n * dy + t * dl;
    }
    this.vy += (N - G) * dt; this.y += this.vy * dt;
    this.roulisV = borne(this.roulisV + ((C * this.masse) / f.inertieRoulis) * dt, -13, 13); this.roulis += this.roulisV * dt;
    this.v += (Fy - this.u * this.lacet) * dt;
    this.u += (this.v * this.lacet - 0.42 * N * borne(this.u / 0.6, -1, 1)) * dt;
    this.lacet *= Math.exp(-(N > 0 ? 1.6 : 0.1) * dt); this.cap += this.lacet * dt;
    this.tangage += (0 - this.tangage) * Math.min(1, 2.5 * dt); this.tangageV = 0;
    const s = Math.sin(this.cap), c = Math.cos(this.cap);
    this.x += (this.u * s + this.v * c) * dt; this.z += (-this.u * c + this.v * s) * dt;
    this.accelLong = this.accelLat = 0; this.dureeTonneau += dt;
    for (const r of this.roues) { r.charge = r.comp = r.compV = r.derive = r.glis = 0; r.effort = EFFORT_NUL; r.prevH = hSol; r.w *= Math.exp(-0.6 * dt); r.tour += r.w * dt; }
    this.toursTonneau = Math.max(this.toursTonneau, Math.floor((Math.abs(this.roulis - this.roulisDepart) + 1.2) / (2 * Math.PI)));
    // Retombée sur les roues : la voiture repart.
    if (this.dureeTonneau > 0.4 && cr > 0.93 && Math.abs(this.roulisV) < 1.4 && this.y - hSol < bas + 0.12) {
      this.roulis = Math.atan2(sr, cr); this.tonneau = false; this.chute = false; this.raisonChute = "";
      this.derniereReception = this.toursTonneau;
    }
  }
  /** Tours du dernier tonneau terminé sur les roues ; à remettre à zéro après lecture. */
  derniereReception = 0;

  tomber(raison: string) { if (!this.chute) { this.chute = true; this.raisonChute = raison; } }

  contacts(): Contact[] {
    const s = Math.sin(this.cap), c = Math.cos(this.cap);
    return this.roues.flatMap((r, id) => r.charge > 0 ? [{ id, x: this.x + s * r.a + c * r.l, z: this.z - c * r.a + s * r.l, usage: r.effort.usage, sol: r.sol, arriere: !r.avant }] : []);
  }

  pas(brut: Commandes, sol: LecteurSol, dt = PAS) {
    const f = this.fiche, m = this.masse, h = f.cgHauteur, b = f.cgArriere, a = f.empattement - b, lest = this.lest, mVide = m - lest.kg;
    const cmd = this.chute ? { ...COMMANDES_NEUTRES, freinAvant: 0.6, embrayage: 1 } : { ...this.inverser(brut, dt) };
    if ((f.electrique || f.hybride || f.kart) && !this.chute) cmd.embrayage = 0; // réducteur fixe ou variation continue : pas d'embrayage
    if (this.energie?.options.boost && !this.chute && this.energie.suivreBoost(Math.max(cmd.freinAvant, cmd.freinArriere, cmd.freinMain), this.rapport > 0, dt)) cmd.gaz = 1;
    if (this.energie && !this.chute) { const tenu = this.energie.tenirArret(this.u, cmd.gaz); if (tenu > cmd.freinAvant) cmd.freinAvant = tenu; }
    if (this.aCanon) this.canon.suivre({ pret: !this.chute && !this.panneSeche && !this.degats?.moteurCasse && !this.ennuis.cale && cmd.embrayage < 0.5 && (!this.aides.boiteAuto || this.aides.modeBoite === "sport" || !this.tc), gaz: cmd.gaz, frein: cmd.freinAvant, vitesse: this.vitesse, rapport: this.rapport }, dt);
    if (this.tonneau) { this.roulerSurLaCaisse(sol, dt); return; }
    this.diriger(cmd, dt);

    // --- Sol, suspensions, barres antiroulis
    for (const r of this.roues) this.lire(r, sol, Math.hypot(this.u, this.v) * dt);
    const [g1, d1, g2, d2] = this.roues, H = (r: Roue) => r.sol.hauteur;
    this.penteLong = Math.atan2((H(g1) + H(d1) - H(g2) - H(d2)) / 2, f.empattement);
    this.devers = Math.atan2((H(d1) + H(d2) - H(g1) - H(g2)) / 2, f.voie);
    const st = Math.sin(this.tangage), sr = Math.sin(this.roulis);
    for (const r of this.roues) {
      const hSol = H(r);
      const vSol = borne((hSol - r.prevH) / dt, -6, 6);
      r.prevH = hSol;
      r.comp = hSol - (this.y - h + r.a * st - r.l * sr);
      r.compV = vSol - (this.vy + r.a * this.tangageV - r.l * this.roulisV);
    }
    for (const r of this.roues) {
      const vide = (mVide * G * (r.avant ? b : a)) / f.empattement / 2, stat = lest.kg ? (m * G * (r.avant ? b - lest.recul : a + lest.recul)) / f.empattement / 2 : vide, k = r.avant ? f.raideurAvant : f.raideurArriere;
      const autre = r.avant ? (r === g1 ? d1 : g1) : r === g2 ? d2 : g2, amort = (r.avant ? f.amortAvant : f.amortArriere) * this.entretien.amorti;
      const barre = (r.avant ? f.barreAvant : f.barreArriere) * (r.comp - autre.comp);
      r.stat = stat; const tenu = lest.kg ? precontrainte(Math.min(vide, stat), stat, k, AFFAISSEMENT.voiture) : stat;
      const butee = Math.max(0, r.comp - 0.09) * 160000 * this.ech;
      // Kart : la chasse des roues avant vrille le châssis ; au braquage, l'avant intérieur s'appuie et l'arrière intérieur se déleste.
      const vrille = f.kart ? f.kart.delestage * this.braquage * (r.l < 0 ? -1 : 1) * (r.avant ? 1 : -1) : 0;
      r.charge = r.comp < -0.02 - (tenu + Math.abs(vrille)) / k ? 0 : Math.max(0, tenu + vrille + k * r.comp + barre + butee + amort * (r.compV > 0 ? 0.88 : 1.12) * r.compV);
    }

    // --- Pneus
    const lent = 0.12 * (1 - lisse(1, 5, Math.abs(this.u)));
    const carrossage = (this.roulis * (f.souple ?? 1) + this.devers) * 0.35;
    // Le train avant cède sous l'appui et ouvre un peu les roues : la voiture demande plus de volant quand elle appuie, ce qui la rend stable à haute vitesse.
    this.appuiAvant += (borne(this.accelLat, -16, 16) - this.appuiAvant) * Math.min(1, dt / 0.03);
    const braque = this.braquage - this.souplesse * this.appuiAvant;
    let sx = 0, sy = 0, mz = 0, mroul = 0, mtang = 0, charge = 0, resist = 0;
    // Terre meuble : la roue s'enfonce et la voiture ralentit franchement, surtout lancée ; au pas, elle peut toujours repartir.
    const enfonce = 0.13 * lisse(5, 15, Math.abs(this.u)) * (1 - 0.6 * (f.adherenceTerre ?? 0));
    const labour = 0.30 * lisse(2, 9, Math.abs(this.u));
    let dTempAv = 0, dTempAr = 0;
    // Train arrière qui se soulève : la roue perd son carrossage et sa pince, et tient moins bien en travers que son seul poids ne le dit. Freiner en braquant fait donc partir l'arrière, plus ou moins fort selon le geste.
    const leger = 1 - (this.roues[2].charge + this.roues[3].charge) / Math.max(1, this.roues[2].stat + this.roues[3].stat);
    // Certaines (vieilles tractions sportives, moteur arrière) y sont sensibles dès le lever de pied : leur train arrière prend de l'angle au premier délestage.
    const delest = 1 - Math.max(this.legerete * borne(leger - 0.04, 0, 0.6), 1.7 * this.mobile * borne(leger - 0.012, 0, 0.055) * (1 - lisse(0.02, 0.15, cmd.freinAvant)));
    { const pousse = (r: Roue) => r.avant === (f.transmission === "traction"); let tenir = 0, moteur = 0; for (const r of this.roues) if (pousse(r)) moteur += r.charge * this.tenueSol(r); else tenir += Math.min(r.charge * this.tenueSol(r), this.retient(r, cmd) / (f.rayonRoue * this.gomme));
      this.fond = fondre(this.fond, this.burn, tenir, moteur, (this.force1 * (f.transmission === "integrale" ? 0.6 : 1)) / this.gomme, dt); }
    for (const r of this.roues) {
      const dir = r.avant ? (Math.abs(braque) > 1e-4 ? Math.atan(f.empattement / (f.empattement / Math.tan(braque) - r.l)) : 0) : 0;
      const cd = Math.cos(dir), sd = Math.sin(dir);
      const vx = this.u - this.lacet * r.l, vl = this.v + this.lacet * r.a;
      const roul = vx * cd + vl * sd, lat = vl * cd - vx * sd, g = r.w * f.rayonRoue - roul;
      const p = r.avant ? f.pneuAvant : f.pneuArriere;
      const glisse = (val: number, vit: number, long: number) => borne(val + ((vit - Math.abs(roul) * val) / long) * dt, -3, 3);
      r.derive = r.charge > 0 ? glisse(r.derive, lat, p.relaxation) : 0; r.glis = r.charge > 0 ? glisse(r.glis, g, 0.12) : 0;
      const temp = r.avant ? this.tempAv : this.tempAr;
      const muSol = this.tenueSol(r);
      // Roue voilée : moins d'adhérence. Roue arrachée : le moyeu racle le sol.
      const idx = this.roues.indexOf(r), plat = this.ennuis.plat, usure = this.degats?.roues[idx] ?? 0, etatRoue = usure >= 0.98 ? 0.38 : 1 - 0.22 * usure;
      r.effort = forcePneu(p, r.charge, r.glis + lent * g, r.derive + lent * lat, carrossage,
        (r.avant === (f.transmission === "traction") ? this.fond : 1) * muSol * etatRoue * tenueAPlat(plat, idx) * this.gomme * this.entretien.adherence * effetTemperature(temp, p.temperature) * effetGlissade(Math.hypot(g, lat)));
      if (!r.avant) r.effort.fy *= delest;
      const enLigne = r.effort.fx * this.u > 0 ? p.motricite ?? p.long : p.long; if (enLigne) r.effort.fx *= enLigne;
      const { fx, fy } = r.effort, X = fx * cd - fy * sd, Y = fx * sd + fy * cd;
      // Contre une bordure, l'appui du sol n'est plus vertical : il repousse la roue.
      // Le pneu s'écrase sur l'arête : la poussée ne suit pas les pointes de la butée.
      const appuiBord = Math.min(r.charge, 1.7 * r.stat), bx = -appuiBord * r.pentX, by = -appuiBord * r.pentY;
      if (r.pentX || r.pentY) {
        const montee = vx * r.pentX + vl * r.pentY;
        if (montee > this.chocBord) this.chocBord = montee;
        // La jante encaisse au premier contact, selon la vitesse et la hauteur de la marche.
        if (!r.surArete && montee > 6 && this.degats) this.degats.roues[this.roues.indexOf(r)] = Math.min(0.95, usure + ((montee - 6) / 24) ** 2 * ((r.sol.arete?.h ?? 0) / 0.14));
        const bord = r.sol.arete;
        if (!r.surArete && bord && this.bordures.length < 8) this.bordures.push({ roue: idx, vitesse: this.vitesse, face: Math.abs(vx * (Math.sin(this.cap) * bord.nx - Math.cos(this.cap) * bord.nz) + vl * (Math.cos(this.cap) * bord.nx + Math.sin(this.cap) * bord.nz)), h: bord.h });
        r.surArete = true;
      } else r.surArete = false;
      sx += X + bx; sy += Y + by; mz += r.a * (Y + by) - r.l * (X + bx); mroul -= r.charge * r.l; mtang += r.charge * r.a; charge += r.charge;
      resist += r.charge * (Math.max(0.004, r.sol.roulement + (f.roulementPneus ?? 0)) + enfonce * lisse(0.045, 0.075, r.sol.roulement) * (r.sol.gras ? 0.35 : 1) + labour * (r.sol.profond ?? 0) + (usure >= 0.98 ? 0.3 : usure > 0.25 ? 0.09 * usure : 0) + traineAPlat(plat, idx));
      const dT = ((Math.abs(fx * g) + Math.abs(fy * lat) + 0.006 * r.charge * this.vitesse) / (9000 * this.ech) - (temp - 20) * (0.0015 + 0.0001 * this.vitesse)) * dt / 2;
      if (r.avant) dTempAv += dT; else dTempAr += dT;
    }
    this.tempAv = borne(this.tempAv + dTempAv, 0, 150);
    this.tempAr = borne(this.tempAr + dTempAr, 0, 150);
    const s = Math.sin(this.cap), c = Math.cos(this.cap);
    const air = densiteAir(this.altitudeBase + this.y);
    const vxAir = this.u - (this.vent.x * s - this.vent.z * c);
    const vlAir = this.v - (this.vent.x * c + this.vent.z * s);
    const va = Math.hypot(vxAir, vlAir);
    const airX = -0.5 * air * f.scx * (1 - this.aspiration) * va * vxAir, airY = -0.5 * air * f.scx * 2.2 * va * vlAir;
    const roulant = Math.sign(this.u) * lisse(0, 0.3, Math.abs(this.u)) * resist;
    this.accelLong = (sx + airX - roulant - m * G * Math.sin(this.penteLong)) / m;
    this.accelLat = (sy + airY - m * G * Math.sin(this.devers)) / m;

    // Rattrapage, au niveau Arcade seulement : seule aide qui ajoute une force. Elle freine le tête-à-queue naissant.
    let secours = 0;
    if (this.secouru && this.u > 4 && !this.chute) {
      const trop = Math.max(0, Math.abs(this.glissade) - 0.14 - 0.25 * cmd.freinMain);
      secours = this.aides.rattrapage * borne(trop * 5, 0, 1) * borne(Math.sign(this.glissade) * 2600 - this.lacet * 1500, -5200, 5200) * this.ech;
    }
    else if (this.u > 3 && !this.chute) {
      // Sans retour de force dans les mains, on sent trop tard que l'arrière s'en va : au-delà d'un bel angle de glisse, le pivot qui l'aggrave est amorti, à peine en Simulation pure, un peu en Réaliste, davantage en Accessible.
      // Ça ralentit le départ en tête-à-queue sans redresser la voiture ; stick poussé vers l'intérieur, plus rien ne le retient (un kart, qu'on mène volant à fond dans chaque épingle, garde une part du soutien).
      const g = this.glisseAr, dedans = Math.max(0, -Math.sign(g) * borne(cmd.direction, -1, 1)), empire = this.lacet * g < 0;
      if (empire) secours = -this.lacet * f.inertieLacet * (f.kart ? 6 : 1.8) * melange(0.3, 1, this.aides.rattrapage) * (f.kart ? lisse(0.12, 0.45, Math.abs(g)) : lisse(0.25, 0.7, Math.abs(g))) * (1 - (f.kart ? 0.4 : 1) * lisse(0.3, 0.7, dedans)) * (1 - cmd.freinMain);
    }
    this.transmission(cmd, air, dt);
    this.stabiliser(cmd, dt);

    // --- Intégration (avec appui aérodynamique : 40 % avant / 60 % arrière)
    const appui = f.appuiAero ? 0.5 * air * f.appuiAero * this.u * Math.abs(this.u) : 0;
    // Centre de poussée un dixième d'empattement derrière le centre de gravité : l'arrière se colle un peu plus que l'avant, quelle que soit la place du moteur. Plus en avant, l'arrière décroche sur une bosse prise en courbe rapide.
    const coupleAppui = appui * RECUL_APPUI * (a + b);
    const uA = this.accelLong + this.v * this.lacet, vA = this.accelLat - this.u * this.lacet;
    this.u += uA * dt; this.v += vA * dt;
    this.lacet += ((mz + lest.recul * sy + secours) / (f.inertieLacet + lest.lacet)) * dt; this.cap += this.lacet * dt;
    this.vy += ((charge - appui) / m - G * Math.cos(this.penteLong) * Math.cos(this.devers)) * dt; this.y += this.vy * dt;
    this.roulisV += ((mroul - sy * (h + lest.hausse)) / (f.inertieRoulis + lest.roulis)) * dt; this.roulis += this.roulisV * dt;
    this.tangageV += ((mtang + m * G * lest.recul + coupleAppui + sx * (h + lest.hausse)) / (f.inertieTangage + lest.tangage)) * dt; this.tangage += this.tangageV * dt;
    this.x += (this.u * s + this.v * c) * dt; this.z += (-this.u * c + this.v * s) * dt;

    if (Math.abs(this.roulis + this.devers) > 1.1) { this.partirEnTonneau(); }
  }

  /** Boîte automatique : un nouvel appui sur le frein, une fois à l'arrêt, enclenche la marche arrière. */
  private inverser(cmd: Commandes, dt: number): Commandes {
    if (!this.aides.boiteAuto && !this.fiche.kart) return cmd;
    const lent = Math.abs(this.u) < 0.6;
    if (this.rapport === 0 && cmd.gaz > 0.05 && this.coupure <= 0) this.rapport = 1; // le point mort n'est pas un piège
    if (!lent) this.freinRelache = false;
    else if (cmd.freinAvant < 0.1) this.freinRelache = true;
    this.arret = lent && (this.rapport >= 0 ? this.freinRelache && cmd.freinAvant > 0.3 && cmd.gaz < 0.1 : cmd.gaz > 0.1) ? this.arret + dt : 0;
    if (this.arret > 0.25) { this.rapport = this.rapport >= 0 ? -1 : 1; this.arret = 0; }
    return this.rapport < 0 ? { ...cmd, gaz: cmd.freinAvant * 0.7, freinAvant: cmd.gaz } : cmd;
  }

  /** Ouverture des roues avant sous l'appui, rad par m/s² : ferme sur une voiture de piste, souple sur une familiale ou un utilitaire, davantage en traction. */
  get souplesse(): number {
    const f = this.fiche; if (f.kart) return 0;
    const base = f.categorie === "Piste" ? 0.0005 : /Supercar|Hypercar/.test(f.categorie) ? 0.0009 : /Sportive|GT|Coupé|Cabriolet|Rallye/.test(f.categorie) ? 0.0013 : /Utilitaire|Bus|Secours|4×4/.test(f.categorie) ? 0.0028 : /Classique|Muscle/.test(f.categorie) ? 0.0022 : 0.0018;
    return base + (f.transmission === "traction" ? 0.0007 : f.transmission === "integrale" ? 0.0003 : 0);
  }
  /** Gradient de sous-virage (rad par m/s²) en appui modéré : souplesse du train avant, plus l'écart de dérive des pneus. */
  get sousVirage(): number { return this.fiche.kart ? 0.0035 : this.souplesse + 0.0008; } // kart : essieu arrière rigide, il tire tout droit

  /** Angle des roues volant à fond : celui de la fiche technique ; l'arrière parti, le contre-braquage a la réserve de la glisse validée. */
  private get boutDuVolant() { const f = this.fiche; return f.braquage + ((f.contreBraquage ?? f.braquage) - f.braquage) * (this.u > 3 ? lisse(0.05, 0.15, Math.abs(this.glisseAr)) : 0); }
  /** Angle des roues au bout du volant à cette allure, rad : avec l'aide à l'équilibre, le pilote ne braque pas au-delà de ce que les pneus avant peuvent suivre. */
  get butee(): number {
    const f = this.fiche, u = Math.max(1, Math.abs(this.u)); 
    const mu = f.pneuAvant.mu * this.gomme * this.entretien.adherence * Math.min(this.tenueSol(this.roues[0]), this.tenueSol(this.roues[1]));
    // La marge est la dérive utile du pneu : au-delà, le volant ne fait plus que riper, et la moitié de la course ne servirait à rien à 90 km/h.
    const bout = this.boutDuVolant, plein = Math.min(bout, Math.atan((f.empattement * G * mu * this.charge) / (u * u)) + 0.5 * this.souplesse * G * mu * this.charge + melange(0.115, 0.045, lisse(6, 20, u)));
    return this.aides.equilibre ? plein : Math.min(bout, 1.35 * plein); // simulation pure : on peut braquer trop et faire riper l'avant, sans que la moitié du stick ne soit déjà de trop
  }
  /** Charge sur les pneus rapportée au poids : au-dessus de 1 quand l'air plaque la voiture (carré de la vitesse). Le volant et l'antidérapage en tiennent compte, sinon l'appui ne servirait à rien. */
  private get charge() { const f = this.fiche; return f.appuiAero ? 1 + (0.6 * f.appuiAero * this.u * this.u) / ((f.masse + f.pilote) * G) : 1; }
  /** Dérive du pneu avant au sommet de sa courbe, rad : au-delà, il ripe. */
  private get gomme() { return adherenceBornee(this.fiche, this.aides.adherence); }
  private get deriveUtile() { const p = this.fiche.pneuAvant; return Math.atan((S_SOMMET * p.mu * this.gomme * Math.min(this.tenueSol(this.roues[0]), this.tenueSol(this.roues[1]))) / p.derive); }
  /**
   * Des mains aux roues avant, dans l'ordre. Chaque étage a un seul rôle ; en ajouter un demande de vérifier qu'aucun ne le fait déjà.
   *  0. Avant d'arriver ici (`manette.ts`, `entrees.ts`) : courbe du stick, plus douce avec l'allure ; puis `tenirVolant`, le temps que met un volant à tourner et à revenir.
   *  1. `butee` : angle des roues au bout de la course, selon l'allure et l'adhérence.
   *  2. En glisse, une loi et une seule selon le niveau : `volantArcade`, `volantEffort` (Accessible, Réaliste) ou `volantBrut` (Simulation pure).
   *  3. `rendreVolant` : l'avant ripe sans que l'arrière ne glisse, le pilote rouvre un peu.
   *  4. Pneu à plat, tirage après un choc, puis vitesse de rotation du volant.
   * Hors volant : amorti du pivot au-delà d'un bel angle (`rouler`, `secours`) et antidérapage (`stabiliser`), qui freine une roue.
   */
  private diriger(cmd: Commandes, dt: number) {
    this.tenirVolant(borne(cmd.direction, -1, 1), dt);
    const f = this.fiche, u = Math.max(1, Math.abs(this.u)), main = this.volant, g = this.u > 3 ? this.glisseAr : 0, travers = Math.abs(g);
    const vers = Math.atan2(this.v + this.lacet * (f.empattement - f.cgArriere), this.u); // trajectoire des roues avant, vue de la caisse
    let cible = main * this.butee;
    cible = !this.aides.equilibre ? this.volantBrut(cible, main, g, vers) : this.secouru ? this.volantArcade(cible, g, vers) : this.volantEffort(cible, main, g, vers);
    if (this.aides.equilibre && !f.kart && this.u > 5 && cible * this.braquage > 0) cible = this.rendreVolant(cible, vers, travers);
    // Pneu à plat : la voiture tire du côté qui traîne, surtout à l'avant.
    const p = this.ennuis.plat, tirePlat = p ? (p.roue % 2 ? 1 : -1) * p.mou * (p.roue < 2 ? 0.022 : 0.008) * lisse(1, 8, u) : 0;
    cible = borne(cible + (this.degats ? this.degats.tirage * 0.14 : 0) + tirePlat, -this.boutDuVolant, this.boutDuVolant);
    const allure = (1.5 - 0.9 * lisse(8, 40, u)) * this.aides.vivacite * dt * (cible * this.braquage < 0 || Math.abs(cible) < Math.abs(this.braquage) ? 1.6 : 1) * (!this.secouru ? 1 + 0.8 * lisse(0.1, 0.3, travers) : 1);
    this.braquage += borne(cible - this.braquage, -allure, allure);
  }

  /** Volant du joueur : `retour` 1 naturel, 2 immédiat, 0 le volant reste où il est une fois lâché ; `douceur` du braquage, 0 immédiat à 1. Nul : le volant suit la commande (pilotes, conduite autonome). */
  mains: { retour: number; douceur: number } | null = null;
  private volant = 0;
  /**
   * Un stick lâché revient d'un coup, un volant non : la chasse le rappelle, vite d'abord, puis de plus en plus doucement jusqu'au centre.
   * Moins de 100 % ne freine que le volant lâché : les mains qui redressent à moitié gardent leur allure.
   * Braquer de l'autre côté reste immédiat, et voiture en travers rien ne retarde les mains : le contre-braquage est celui de la glisse validée.
   */
  private tenirVolant(voulu: number, dt: number) {
    const m = this.mains, d = this.volant, e = voulu - d; if (!m || !e) { this.volant = voulu; return; }
    const libre = this.u > 3 ? lisse(0.05, 0.12, Math.abs(this.glisseAr)) : 0, rend = voulu * d >= 0 && Math.abs(voulu) < Math.abs(d);
    const lent = rend ? (m.retour >= 1 ? 2 - m.retour : Math.abs(voulu) > 0.02 ? 1 : 4 ** (1 / Math.max(1e-9, m.retour) - 1)) : m.douceur, v = rend ? (Math.abs(e) / 0.22 + 0.5) / Math.max(1e-3, lent) : voulu * d < 0 || !lent ? Infinity : 6 * 0.17 ** lent;
    this.volant = melange(d + borne(e, -v * dt, v * dt), voulu, libre);
  }

  /** Arcade : elle laisse le volant revenir vers la trajectoire, c'est le contre-braquage. Et jamais plus de dérive que le pneu avant n'en encaisse. */
  private volantArcade(cible: number, g: number, vers: number) {
    const travers = Math.abs(g), utile = this.deriveUtile;
    if (travers > 0.05) cible += (g - 0.05 * Math.sign(g)) * 0.85;
    return travers > 0.08 ? melange(cible, borne(cible, vers - utile, vers + utile), lisse(0.08, 0.2, travers)) : cible;
  }
  /**
   * Accessible et Réaliste. Une manette ne rend pas l'effort du volant : voiture en travers, le stick commande cet effort au lieu d'un angle, comme les mains d'un pilote. La chasse aligne
   * d'elle-même les roues avant sur leur trajectoire ; pousser le stick d'un côté leur donne de la dérive de ce côté. Aucune force ajoutée : gaz ouverts et stick tenu vers l'intérieur, elle part en tête-à-queue.
   * Stick tenu vers l'intérieur, la loi n'entre qu'au-delà de l'appui normal (l'arrière y prend déjà 8 à 9°) : plus tôt, elle ferait tourner davantage une traction qui élargissait.
   */
  private volantEffort(cible: number, main: number, g: number, vers: number) {
    const contre = main * g > 0, tenu = Math.max(0, -Math.sign(g) * main);
    return melange(cible, CHASSE * vers + main * this.deriveUtile * (contre ? 0.65 : 0.95), lisse(0.05 + 0.11 * tenu, 0.16 + 0.16 * tenu, Math.abs(g)));
  }
  /** Simulation pure : le stick reste un angle de volant, la chasse ne ramène qu'une partie de ce que les mains lâchent. */
  private volantBrut(cible: number, main: number, g: number, vers: number) {
    const contre = main * g > 0;
    return cible + 0.6 * vers * lisse(0.08, 0.2, Math.abs(g)) * (contre || !main ? 1 : Math.max(0, 1 - 1.5 * Math.abs(main)));
  }
  /** Avant qui ripe sous le volant tenu à fond (lever de pied, entrée trop rapide) : le pilote rend de l'angle jusqu'au sommet du pneu, et l'avant remord. */
  private rendreVolant(cible: number, vers: number, travers: number) {
    const part = lisse(1.05, 1.5, this.effortAv.usage) * lisse(5, 9, this.u) * (1 - lisse(0.06, 0.15, travers)); if (part <= 0) return cible;
    const flux = vers + this.souplesse * this.appuiAvant, marge = 1.1 * this.deriveUtile;
    return melange(cible, borne(cible, flux - marge, flux + marge), part);
  }

  /**
   * Antidérapage : compare le lacet mesuré à celui que demandent l'angle du volant et l'allure, borné par l'adhérence, et freine une seule roue pour les
Dans les deux cas le moteur lève aussi le pied (`rouler`).
   * Une voiture saine suit le volant avec un léger retard : tant que son lacet reste entre la demande d'il y a un instant et celle de maintenant, rien à corriger.
 Survirage : roue avant extérieure. Sous-virage : roue arrière intérieure. Dans les deux cas le moteur lève aussi le pied (`rouler`).
   */
  private stabiliser(cmd: Commandes, dt: number) {
    for (const r of this.roues) r.frein = 0;
    this.stabActive = 0; const suivi = this.lacetSuivi; this.lacetSuivi = this.lacet;
    if (!this.esp || this.u < 6 || this.chute || cmd.freinMain > 0.3) return;
    const f = this.fiche, mu = f.pneuArriere.mu * this.gomme * this.entretien.adherence * this.tenueSol(this.roues[2]);
    const max = (mu * G * this.charge * 1.02) / this.u, voulu = borne((this.u * Math.tan(this.braquage)) / (f.empattement + this.sousVirage * this.u * this.u), -max, max);
    this.lacetSuivi = suivi + (voulu - suivi) * Math.min(1, dt / (Math.abs(voulu) < Math.abs(suivi) || voulu * suivi < 0 ? RETARD_SORTIE : RETARD_LACET));
    const ecart = this.lacet - borne(this.lacet, Math.min(voulu, this.lacetSuivi), Math.max(voulu, this.lacetSuivi));
    // Un écart de lacet seul ne prouve rien : en entrée de virage sur les freins ou volant qui se rouvre, la voiture pivote sainement. Il faut aussi que l'essieu fautif ait mangé sa réserve.
    // Ce que le patinage prend au pneu regarde l'antipatinage ; un arrière retenu par les freins ou la récupération compte à moitié.
    const pris = ({ derive, glis, effort: e }: Roue) => { const t = Math.abs(e.fy) / Math.max(1, Math.hypot(e.fx, e.fy)); return Math.sign(derive) * e.usage * (glis > 0 ? t : 0.5 + 0.5 * t); };
    const reserve = (i: number) => { const g = this.roues[i], d = this.roues[i + 1]; return melange(pris(g), pris(d), d.charge / Math.max(1, g.charge + d.charge)); };
    const arriere = reserve(2), avant = reserve(0), m = this.libreEsp, travers = lisse(0.11 + 0.08 * m, 0.2 + 0.1 * m, Math.abs(this.glisseAr)), part = Math.max(travers, lisse(1.05 + 0.4 * m, 1.5 + 0.6 * m, Math.abs(arriere) + 1.6 * borne(Math.abs(ecart) - 0.12, 0, 0.4)));
    const lourd = this.ech * Math.max(1, f.masse / (1700 * this.ech)), survire = ecart * this.lacet > 0 ? Math.max(0, Math.abs(ecart) - (0.08 + 0.08 * m) * (1 - 0.7 * travers)) * part : 0, glisse = Math.max(0, Math.abs(arriere) - 1.45 - 0.6 * m + 0.45 * travers);
    const sousvire = survire + glisse === 0 && Math.abs(voulu) > 0.12 && ecart * voulu < 0 ? Math.max(0, Math.abs(ecart) - 0.02 - 0.2 * Math.abs(voulu)) * lisse(1.3 + 0.4 * m, 1.8 + 0.4 * m, Math.abs(avant)) : 0;
    if (sousvire > 0) {
      const force = borne(sousvire * 5000, 0, 900) * this.ech;
      this.roues[voulu > 0 ? 3 : 2].frein = force; this.stabActive = borne(force / (600 * this.ech), 0, 1); return;
    }
    if (survire + glisse === 0) return;
    const force = borne(survire * 6000 + glisse * 1100, 0, 1700 + 2600 * lisse(0.12, 0.35, Math.abs(ecart))) * lourd;
    // L'arrière part vers la gauche (voiture qui pivote à droite) : on freine la roue avant gauche, et inversement.
    this.roues[(survire > 0 ? ecart : -arriere) > 0 ? 0 : 1].frein = force;
    this.stabActive = borne(force / (900 * lourd), 0, 1);
  }

  /** Ce qui empêche le mode électrique en ce moment ; vide s'il est possible. */
  get refusVe(): string {
    const h = this.fiche.hybride;
    return !h ? "" : this.batterie < 0.45 ? "batterie trop faible" : Math.abs(this.u) * 3.6 > h.boutonVe ? "vitesse trop élevée" : "";
  }

  /**
   * Hybride rechargeable : choisit entre batterie et essence. Rend la charge vue par `hybrider`, ramenée à celle d'une petite batterie quand la
   * voiture roule en hybride, et si elle roule sur sa batterie. En électrique, rien ne réveille l'essence que la vitesse et, en automatique, le pied au plancher.
   */
  private gererPrise(h: Hybride, p: NonNullable<Hybride["prise"]>): { soc: number; ve: boolean } {
    const e = this.energie!, b = this.batterie;
    if (e.source === "charge" && b >= p.jusqua) { e.source = "hv"; e.avis = "Batterie à 80 % : hybride, charge conservée"; }
    if (e.source !== this.sourceVue) { this.sourceVue = e.source; this.tenue = Math.max(p.reserve, b); }
    const veut = e.source === "ve" || e.source === "auto";
    if (!veut) e.repli = false;
    else if (!e.repli && b < p.reserve) { e.repli = true; e.avis = "Batterie à la réserve : la voiture roule en hybride"; }
    else if (e.repli && b > p.reprise) { e.repli = false; e.avis = "Batterie rechargée : retour en électrique"; }
    e.pleine = lisse(0.95, 1, b);
    if (this.panneEssence || this.electriqueVoulu) return { soc: 1, ve: true };
    if (e.source === "charge") return { soc: 0.39, ve: false };
    return { soc: borne(0.6 + ((b - (e.repli ? p.reserve : this.tenue)) * h.batterieWh) / p.tamponWh, 0, 1), ve: false };
  }

  /**
   * Hybride à répartition de puissance : un train épicycloïdal relie moteur à essence, génératrice et moteur électrique. Le régime du
   * thermique est donc libre et suit la seule puissance qu'on lui demande. Il s'arrête à faible demande (seuil selon le mode et la charge),
   * se remet en route dès que la batterie ne suffit plus, et tourne alors assez chargé pour rester sobre : l'excédent va en batterie.
   * `gaz` : demande dosée ; `retenue` : couple de lever de pied à l'arbre (N.m). Rend le couple moteur et le débit d'essence (L/s).
   */
  private hybrider(gaz: number, frein: number, retenue: number, etat: number, vide: boolean, dt: number) {
    const f = this.fiche, h = f.hybride!, e = this.energie!, w = Math.max(1, Math.abs(this.moteur)), v = Math.abs(this.u), kmh = v * 3.6, recule = this.rapport < 0;
    const p = h.prise, { soc, ve } = p ? this.gererPrise(h, p) : { soc: this.batterie, ve: false }, sec = Boolean(p) && this.panneEssence;
    const maxi = h.thermiqueKW * 1000, reste = p ? lisse(p.reserve - 0.02, p.reserve - 0.012, this.batterie) : lisse(0.3, 0.42, soc);
    const fournit = (p ? p.kW : h.batterieKW) * 1000 * reste;
    let couple = gaz * Math.min(h.coupleNm, this.puissance / w) * etat;
    const demande = couple * w;
    this.depuisBascule += dt;
    if (e.mode === "ve") {
      const raison = soc < 0.42 ? "batterie trop faible" : kmh > h.boutonVe + 5 ? "vitesse trop élevée" : gaz > 0.85 && v > 1 ? "accélération franche" : "";
      if (raison) e.interrompreVe(raison);
    }
    const seuil = e.mode === "ve" ? Infinity : (p ? p.appelKW : h.batterieKW) * 1000 * SEUIL_VE[e.mode] * (0.45 + 0.55 * lisse(0.42, 0.58, soc));
    // Charge forcée : elle va au bout, sinon le moteur battrait la mesure à l'arrêt.
    // Pied levé en roulant, la récupération suffit : l'essence se coupe, même batterie basse.
    // Un pied qui hésite n'est pas un pied levé : il faut une demi-seconde franche.
    this.sansGaz = gaz < 0.02 ? this.sansGaz + dt : 0;
    const leve = this.sansGaz > 0.5 && v > 4 && !recule && !(p && e.source === "charge"); this.chargeForcee = !leve && (soc < 0.4 || (this.chargeForcee && soc < 0.5));
    const pousse = ve && !sec && !recule && ((kmh > h.boutonVe && gaz > 0.05) || (e.source === "auto" && gaz > 0.85 && v > 1));
    const marche = ve ? pousse : this.chargeForcee || (!recule && (demande > seuil || (kmh > h.seuilVe && gaz > 0.05 && e.mode !== "ve")));
    const arret = ve ? !pousse && (recule || sec || e.source === "ve" || gaz < 0.5) && (kmh < h.boutonVe - 5 || gaz < 0.02 || sec) : !this.chargeForcee && (recule || (demande < seuil * 0.5 && (kmh < h.seuilVe - 8 || gaz < 0.02)));
    const bascule = vide ? this.thermique : this.thermique ? arret && (this.depuisBascule > (leve ? 1.2 : 3.5) || sec) : marche && (this.depuisBascule > 1 || gaz > 0.8);
    if (bascule) { this.thermique = !this.thermique; this.depuisBascule = 0; }
    let cible = 0; // puissance demandée au moteur à essence, W
    if (this.thermique) {
      // Autour de 60 % de charge, l'équilibre ; en dessous l'essence recharge, au-dessus la batterie aide.
      const recharge = p && e.source === "charge" ? p.chargeKW * 1000 : borne((0.6 - soc) * 90e3, -8e3, 12e3), sobre = soc < 0.68 ? 0.13 * maxi : 0;
      // Les deux moteurs poussent ensemble quand on accélère ; à allure tenue, l'essence suffit et regarnit la batterie. Pied au plancher,
      // l'essence monte tout de suite en régime : la batterie complète, elle ne la retient plus.
      const appoint = h.batterieKW * 1000 * reste * APPOINT[e.mode] * lisse(0.18, 0.65, demande / maxi) * (1 - lisse(0.8, 1, gaz));
      cible = borne(Math.max(demande + recharge - appoint, sobre), 0, maxi);
    }
    this.essence += (cible - this.essence) * Math.min(1, dt / (cible > this.essence ? 0.4 : 0.22));
    couple = Math.min(couple, ((recule ? Math.min(fournit, h.kW * 1000) : Math.min(this.essence, demande + 12e3) + fournit)) / w);
    // Batterie : ce que l'essence ne fournit pas en sort, l'excédent y rentre ; lever le pied et freiner la rechargent, dans la limite de ce qu'elle accepte.
    const electrique = couple * w - this.essence, accepte = p ? p.recupKW * 1000 * (1 - lisse(0.96, 1, this.batterie)) : h.batterieKW * 1000 * (1 - lisse(0.74, 0.82, soc));
    const perdu = v > 1.5 ? retenue * w + (2 * frein * (f.freinAvant + f.freinArriere) * v) / f.rayonRoue : 0, recup = Math.min(accepte, perdu);
    const flux = (electrique > 0 ? -electrique / 0.92 : Math.min(accepte, -electrique) * 0.9) + 0.85 * recup - (e.mode === "eco" ? 280 : 420);
    // Une grosse batterie est une réserve d'énergie comme le réservoir : elle suit le réglage de consommation du jeu.
    this.batterie = borne(this.batterie + ((p ? (vide ? 0 : flux * this.consoFacteur) : flux) * dt) / (h.batterieWh * 3600), 0, 1);
    e.flux.essence = this.essence / 1000; e.flux.batterie = -flux / 1000; e.flux.roues = (couple * w - Math.min(perdu, 99e3)) / 1000;
    // Lancé sans essence par la génératrice : frein moteur en B, batterie pleine en descente, ou allure trop haute pour le garder arrêté.
    const lance = this.thermique || vide || recule ? 0 : e.options.retenue[e.niveau].entraine && v > 2 && gaz < 0.03 ? Math.min(3600, 1050 + 23 * kmh)
      : retenue > 0 && (p ? this.batterie > 0.97 : soc > 0.79) && v > 6 && (e.niveau > 0 || this.penteLong < -0.025) ? (p && e.niveau ? 2600 : 1900) : kmh > (ve ? h.boutonVe : h.seuilVe) && !vide ? 1050 : 0;
    const part = this.essence / maxi, regime = this.thermique ? 1050 + ((f.zoneRouge ?? f.rupteur) - 1050) * part ** 0.92 : lance;
    this.regimeThermique += (regime - this.regimeThermique) * Math.min(1, dt / (regime > this.regimeThermique ? 0.5 : 0.3));
    if (!regime && this.regimeThermique < 120) this.regimeThermique = 0;
    this.modeVe = !this.thermique && !lance;
    const omega = this.regimeThermique / RPM;
    // Cycle Atkinson : peu de pertes au papillon, même à petite charge.
    const debit = this.thermique && omega > 50 ? debitCarburant(profilConso(f, "voiture"), this.essence / 0.95 / omega, omega, Math.max(0.7, part), false) : 0;
    return { couple, debit };
  }
  /** Le moteur à essence tourne sans rien brûler : un souffle mécanique, pas un échappement. */
  get entraine() { return Boolean(this.fiche.hybride) && !this.thermique && this.regimeThermique > 0; }
  /** Charge du moteur à essence, 0 à 1 : c'est elle qu'on entend, pas la pédale. */
  get chargeThermique() { return this.fiche.hybride && this.thermique ? borne(this.essence / (this.fiche.hybride.thermiqueKW * 1000), 0, 1) : 0; }

  /** Part de la gomme que le départ canon sait prendre, jugée à l'arrêt. */
  private finesse = 1;
  private finesseDepart(regime: number) {
    const f = this.fiche, avant = f.transmission === "traction", p = avant ? f.pneuAvant : f.pneuArriere, k = this.demult(1);
    if (f.electrique || f.hybride) return 1;
    const mu = p.mu * (p.motricite ?? p.long ?? 1) * this.gomme * this.tenueSol(this.roues[2]), transfert = (mu * f.cgHauteur) / f.empattement;
    const charge = f.transmission === "integrale" ? this.chargeAv + this.chargeAr : avant ? this.chargeAv / (1 + transfert) : this.chargeAr / Math.max(0.3, 1 - transfert);
    return finesseCanon((table(f.couple, regime) * k * 0.92 * (f.rendement ?? 1)) / (mu * charge * f.rayonRoue), (f.inertieMoteur * k * k) / ((f.transmission === "integrale" ? 4 : 2) * f.inertieRoue));
  }

  /** Ce que le moteur pousse au sol en première, au mieux (N). */
  private get force1() { const f = this.fiche; return (Math.max(...f.couple.map((c) => c[1])) * Math.abs(this.demult(1)) * 0.92 * (f.rendement ?? 1)) / f.rayonRoue; }

  /** Couple qui retient cette roue pendant un burn (N·m) : le pied, et le frein à main sur une traction. */
  private retient(r: Roue, cmd: Commandes) { const f = this.fiche; return this.entretien.frein * cmd.freinAvant * (r.avant ? f.freinAvant : f.freinArriere + f.freinMain); }

  private transmission(cmd: Commandes, air: number, dt: number) {
    const f = this.fiche, m = this.masse, [gaAv, drAv, ga, dr] = this.roues;
    const trans = f.transmission, hyb = f.hybride, sansEmbrayage = Boolean(f.electrique || hyb);
    const { tenu: retenu, part } = this.canon;
    if (this.coupure > 0) this.coupure -= dt;
    if (this.attente > 0) this.attente -= dt;
    const wAv = (gaAv.w + drAv.w) / 2, wAr = (ga.w + dr.w) / 2;
    const w = trans === "traction" ? wAv : trans === "integrale" ? (wAv + wAr) / 2 : wAr;
    const demult = this.demult(this.rapport), entree = w * demult;
    this.burn = veutBruler(cmd.gaz, cmd.freinAvant, this.vitesse, this.rapport) && !this.tc && !f.kart && !this.canon.pret;
    // Antipatinage en service : au frein, le moteur est retenu, il ne pousse pas la voiture roues bloquées.
    const freine = !this.burn && !f.kart && !retenu && !part && veutBruler(cmd.gaz, cmd.freinAvant, this.vitesse, this.rapport);
    const patin = trans === "traction" ? Math.max(gaAv.glis, drAv.glis) : trans === "integrale" ? Math.max(gaAv.glis, drAv.glis, ga.glis, dr.glis) : f.kart ? Math.min(ga.glis, dr.glis) : Math.max(ga.glis, dr.glis); // essieu rigide : la roue délestée glisse toujours un peu en virage
    if (this.aides.boiteAuto && !this.burn && !hyb && f.rapports.length > 1 && this.rapport > 0 && this.coupure <= 0 && this.attente <= 0) {
      const sens = this.boite.choisir({
        regime: entree * RPM, rapport: this.rapport, demult: (r) => this.demult(r), gaz: cmd.gaz, frein: cmd.freinAvant,
        accelLat: this.u * this.lacet, pente: this.penteLong, accel: this.accelLong, patine: w * f.rayonRoue - this.u > Math.max(2.5, 0.06 * Math.abs(this.u)),
      }, this.moteurBoite, this.aides.modeBoite, dt + this.dtBoite);
      this.dtBoite = 0;
      if (sens) { this.passer(sens); this.attente = this.aides.modeBoite === "sport" ? 0.26 : sens > 0 ? 0.5 : 0.36; }
    } else this.dtBoite += dt;
    if (this.tc && !part) {
      // Il compare chaque essieu moteur à l'allure de la voiture, roues pesées par leur charge : la roue intérieure délestée qui patine en virage est l'affaire du différentiel, pas des gaz.
      // Et il ne juge que ce que le moteur prend au pneu : un essieu chargé par le seul virage, même à sa limite, ne coupe rien.
      const m = this.libreTc; let exces = 0;
      for (const [g, d] of trans === "traction" ? [[gaAv, drAv]] : trans === "integrale" ? [[gaAv, drAv], [ga, dr]] : [[ga, dr]]) {
        const q = f.kart ? (g.glis < d.glis ? 0 : 1) : d.charge / Math.max(1, g.charge + d.charge), pris = ({ effort: e }: Roue) => Math.max(0, e.usage - 1.05 - 0.6 * m) * Math.min(1, (2 * Math.max(0, e.fx)) / Math.max(1, Math.hypot(e.fx, e.fy)));
        exces = Math.max(exces, Math.max(0, melange(g.glis, d.glis, q) - 0.11 - 0.08 * m) * 6 + melange(pris(g), pris(d), q) * 2.5);
      }
      const cible = borne(1 - exces, 0.02, 1);
      this.modTc += borne(cible - this.modTc, -20 * dt, 7 * dt);
    } else this.modTc = 1;
    this.tcActif = 1 - this.modTc;
    this.coupeEsp += borne(1 - 0.6 * this.stabActive - this.coupeEsp, -20 * dt, 7 * dt);

    // Départ pied au plancher en première : on lance le moteur au régime où il tire, au lieu de l'étouffer juste au-dessus du ralenti.
    // Départ arrêté seulement : en roulant, le levier est lâché et le moteur tire de là où il est.
    if (Math.abs(this.u) < 2.5) this.demarre = Math.abs(this.rapport) <= 1; else if (cmd.gaz < 0.3 || Math.abs(this.rapport) > 1) this.demarre = false;
    const lance = this.demarre && this.embrayeSeul && !sansEmbrayage && Math.abs(this.rapport) === 1 ? lisse(0.6, 0.95, cmd.gaz) * (1 - lisse(9, 14, Math.abs(this.u))) : 0;
    const auPied = Math.max(f.rupteur * (f.typeSon === "diesel" ? 0.42 : 0.46), (f.turbo?.seuilRpm ?? 0) * 1.12), depart = retenu || part ? regimeCanon(auPied, f.rupteur) : auPied;
    // Double embrayage : le rapport suivant est déjà engagé, la poussée ne s'arrête pas.
    const continu = Boolean(f.doubleEmbrayage) && this.ennuis.passage < 0.1 && this.rapport > 1 && this.aides.boiteAuto;
    let gaz = this.coupure > 0 && !continu ? 0 : (hyb ? BoiteAuto.pedale(cmd.gaz, PEDALE_HYBRIDE[this.energie!.mode]) : this.aides.boiteAuto ? BoiteAuto.pedale(cmd.gaz, this.aides.modeBoite) : cmd.gaz) * Math.min(this.coupeEsp, 1) * melange(this.modTc, 1, 0.8 * lance * (1 - lisse(depart * 1.05, depart * 1.35, this.tours)));
    const t = this.tours;
    if (freine) gaz = Math.min(gaz, sansEmbrayage ? 0 : 0.3 * (1 - lisse(2000, 2600, t)));
    if (t > f.rupteur) gaz = 0;
    // Pas de marche arrière sur un kart : on le recule au pas, comme en le poussant.
    if (f.kart && this.rapport < 0) gaz *= 1 - lisse(1.2, 2.2, -this.u);
    if (f.bride) gaz *= 1 - lisse(f.bride - 2, f.bride + 1, this.u * 3.6);
    if (retenu && !this.canon.arme) this.finesse = this.finesseDepart(depart);
    if (retenu) gaz = sansEmbrayage ? 0 : tenirRegime(t, depart);
    else if (part && this.canon.sature) gaz = Math.min(gaz, tenirRegime(t, Math.max(depart, entree * RPM + 300)));
    const vide = this.panneSeche || Boolean(this.degats?.moteurCasse || this.ennuis.cale);
    if (vide) gaz = 0;
    else if (!sansEmbrayage && t < f.ralenti * this.ennuis.ralenti) gaz = Math.max(gaz, borne((f.ralenti * this.ennuis.ralenti - t) / 300, 0, 0.5));
    // Suralimentation turbo avec temps de réponse
    if (f.turbo && !vide) {
      // À allure stabilisée, le moteur respire presque comme un atmosphérique : la pression ne vient qu'en appuyant pour de bon.
      const cibleBoost = lisse(f.typeSon === "diesel" ? 0.2 : 0.3, 0.95, cmd.gaz) * lisse(f.turbo.seuilRpm * 0.6, f.turbo.seuilRpm, t);
      // Au départ plein gaz, l'embrayage patine et le moteur force : la pression monte bien plus vite qu'en roulant.
      this.pressionTurbo += (cibleBoost - this.pressionTurbo) * Math.min(1, dt / (f.turbo.tempsReponse * (1 - 0.6 * lance)));
    } else this.pressionTurbo *= Math.exp(-4 * dt);
    const facTurbo = f.turbo ? 1 - f.turbo.boost * 0.5 + f.turbo.boost * 0.5 * this.pressionTurbo : 1;
    const facAlti = sansEmbrayage ? 1 : f.turbo ? (air / 1.2) ** 0.35 : (air / 1.2) ** 0.85;
    const coefFm = f.freinMoteur ?? 1;
    // Électriques et hybrides : ralentissement choisi par le conducteur, ramené à l'arbre du moteur. Il lâche si les roues motrices glissent.
    const e = this.energie, fuite = e ? Math.min(...this.roues.map((r) => (r.avant ? trans === "propulsion" : trans === "traction") ? 0 : r.glis)) : 0;
    // La récupération s'efface quand le train arrière travaille déjà en virage : aucune électrique ne retient à plein sur des roues qui tiennent la voiture.
    const appuiAr = e && f.transmission !== "traction" ? 1 - 0.75 * lisse(0.5, 0.95, this.effortAr.usage) : 1;
    const retenue = e && demult ? (vide || this.rapport === 0 ? 0 : e.retenir(this.u, cmd.gaz, m, 1 - Math.max(0, -fuite - 0.05) * 14, dt)) * appuiAr * Math.max(0, 1 - 1.67 * (1 - Math.min(1, this.coupeEsp))) * m * f.rayonRoue / (Math.abs(demult) * 0.92 * (f.rendement ?? 1)) : 0;
    const pertes = e ? retenue : sansEmbrayage
      ? (gaz < 0.05 && this.u > 2 && !vide ? 28 * coefFm : 0)
      : (14 + 0.0055 * t) * coefFm;
    const facDegats = this.ennuis.gaz * this.entretien.puissance * (this.degats && this.degats.bloc > BLOC_TOUCHE ? Math.max(0.25, 1 - (this.degats.bloc - BLOC_TOUCHE) * 0.85) : 1);
    // Un filet de gaz au ralenti s'ajoute à ce qui tient déjà le moteur : même une 125 démarre sur un appui léger.
    if (!sansEmbrayage && gaz > 0.01 && t < 2.4 * f.ralenti && !this.panneSeche) {
      const tenue = pertes / (pertes + Math.max(1, table(f.couple, t)));
      gaz = melange(gaz, tenue + (1 - tenue) * gaz, 1 - lisse(1.3, 2.4, t / f.ralenti));
    }
    const motrice = hyb ? this.hybrider(gaz, cmd.freinAvant, pertes, facDegats, vide, dt) : null;
    const coupleBrut = motrice ? motrice.couple : gaz * (table(f.couple, t) * facAlti * facTurbo * facDegats + (f.electrique ? 0 : pertes));
    let couple = coupleBrut - (e ? pertes * (this.u < 0 ? -1 : 1) * (this.rapport < 0 ? -1 : 1) : pertes) * (e ? 1 : sansEmbrayage ? lisse(1, 5, this.u) : lisse(0, 400, t));
    if (!vide) {
      let debitBase = 0;
      if (motrice) {
        debitBase = motrice.debit * this.ennuis.conso;
        this.carburant = Math.max(0, this.carburant - debitBase * this.consoFacteur * dt);
      } else if (f.electrique) {
        const freine = e?.options.freinMixte && this.u > 2 ? Math.min(e.options.kW * 1000, (2 * cmd.freinAvant * (f.freinAvant + f.freinArriere) * this.u) / f.rayonRoue) : 0;
        const p = couple * this.moteur - freine; // à l'arbre : positif en traction, négatif en récupération
        debitBase = ((p > 0 ? (p * 0.92 * (f.rendement ?? 1)) / 0.9 : p * 0.85) + 400) / 3_600_000; // de la batterie à la roue, 10 % de pertes en tout ; 400 W : électronique, phares, climatisation
        if (e) { e.flux.roues = p / 1000; e.flux.batterie = debitBase * 3600; }
        this.carburant = borne(this.carburant - debitBase * this.consoFacteur * dt, 0, f.reservoir);
      } else {
        debitBase = debitCarburant(profilConso(f, "voiture"), couple, this.moteur, gaz, this.rapport !== 0 && cmd.embrayage < 0.5 && this.u > 2) * this.ennuis.conso;
        this.carburant = Math.max(0, this.carburant - debitBase * this.consoFacteur * dt);
      }
      this.depense += (motrice ? debitBase + this.energie!.flux.batterie / (3600 * KWH_PAR_LITRE) : f.electrique ? debitBase / KWH_PAR_LITRE : debitBase) * dt;
      this.consoHeure += (Math.max(0, debitBase) * 3600 - this.consoHeure) * Math.min(1, 3 * dt);
      const inst = this.vitesse > 1 ? borne((Math.max(0, debitBase) / this.vitesse) * 1e5, 0, CONSO_MAX) : 0;
      this.consoInst += (inst - this.consoInst) * Math.min(1, 3 * dt);
    } else { this.consoInst *= Math.exp(-3 * dt); this.consoHeure *= Math.exp(-3 * dt); }
    // Pendant le passage, le calculateur cale le moteur sur le nouveau rapport : l'embrayage recolle sans à-coup.
    // En manuelle, le conducteur fait de même au rétrogradage : petit coup de gaz avant de relâcher la pédale.
    if (this.coupure > 0 && (this.aides.boiteAuto || this.descend) && this.embrayeSeul && this.rapport > 0 && !vide) this.moteur += (Math.max(entree, hyb ? 0 : f.ralenti / RPM) - this.moteur) * Math.min(1, dt / 0.03);
    let prise = 1 - borne(cmd.embrayage, 0, 1);
    // À tous les niveaux : on débraye toujours avant de caler, sinon un simple arrêt frein en main coupait le moteur en Simulation pure.
    if (!sansEmbrayage) {
      const r0 = Math.max(700, f.ralenti), seuil = melange(r0 * 1.76, depart, lance);
      // Diesel : le convertisseur laisse monter le moteur jusqu'au souffle du turbo avant de mordre.
      const mord = melange(f.typeSon === "diesel" ? lisse(r0 * 1.2, r0 * 3.4, t) : lisse(r0, r0 * 4, t), lisse(depart * 0.62, depart * 1.3, t), lance);
      prise = Math.min(prise, entree * RPM > seuil ? 1 : cmd.gaz > 0.02 ? mord * 0.9 : lisse(r0 * 0.94, seuil, entree * RPM));
    }
    // Embrayage centrifuge : seul le régime le ferme, le pilote n'y peut rien et le moteur ne cale pas.
    if (f.kart) prise = lisse(f.kart.embrayage[0], f.kart.embrayage[1], t);
    if ((this.coupure > 0 && !continu) || this.rapport === 0 || ((retenu || freine) && !sansEmbrayage)) prise = 0;
    const nbMotrices = trans === "integrale" ? 4 : 2;
    // Antipatinage au départ : c'est l'embrayage qui dose, le moteur garde son régime.
    prise *= 1 - lance * (1 - this.modTc);
    // Couple qui garde le moteur et les roues à la même vitesse, effort des pneus compris : embrayage collé, rien ne patine.
    const inv = (demult * demult * 0.92) / (nbMotrices * f.inertieRoue), charge = trans === "traction" ? gaAv.effort.fx + drAv.effort.fx : trans === "integrale" ? gaAv.effort.fx + drAv.effort.fx + ga.effort.fx + dr.effort.fx : ga.effort.fx + dr.effort.fx;
    // Intégrale : 40 % à l'avant, moins quand le nez se déleste, pour que les quatre pneus travaillent ensemble.
    const partAv = Math.min(0.4, this.chargeAv / Math.max(1, this.chargeAv + this.chargeAr));
    let limite = Infinity;
    if (part) {
      const avant = pousseTenable(gaAv.effort, gaAv.charge) + pousseTenable(drAv.effort, drAv.charge), arriere = pousseTenable(ga.effort, ga.charge) + pousseTenable(dr.effort, dr.charge);
      const force = trans === "traction" ? avant : trans === "integrale" ? Math.min(avant / Math.max(0.01, partAv), arriere / (1 - partAv)) : arriere;
      limite = (this.finesse * force * f.rayonRoue) / (Math.abs(demult) * 0.92 * (f.rendement ?? 1));
      // Sans embrayage, c'est le moteur qui se dose.
      if (sansEmbrayage) { couple = Math.min(couple, limite); limite = Infinity; }
    }
    const tenu = ((0.5 / dt) * (this.moteur - entree) + couple / f.inertieMoteur + (charge * f.rayonRoue * demult) / (nbMotrices * f.inertieRoue)) / (1 / f.inertieMoteur + inv);
    // Double embrayage pendant le passage : l'embrayage glisse et ne transmet que la poussée du moteur, pas l'élan de son volant, qui secouerait les roues.
    let tient = this.coupure > 0 && continu ? Math.min(f.coupleEmbrayage * prise, Math.abs(couple)) : f.coupleEmbrayage * prise;
    this.canon.sature = tenu > limite && tient > limite; // le moteur pousse plus que les pneus ne passent
    tient = Math.min(tient, limite);
    const embr = borne(tenu, -tient, tient);
    this.moteur = Math.max(0, this.moteur + ((couple - embr) / f.inertieMoteur) * dt);

    const coupleTotal = embr * demult * 0.92 * (f.rendement ?? 1);
    // Vrai autobloquant à l'avant : sous l'accélérateur il laisse la roue extérieure aller à sa vitesse de virage et retient l'autre, la voiture tire son nez vers la corde au lieu de partir tout droit.
    const pousse = trans === "traction" && f.autobloquant >= PONT_MORDANT ? lisse(0.6, 1, cmd.gaz) : 0;
    const pontAv = trans === "traction" || trans === "integrale" ? borne((gaAv.w - drAv.w - (pousse * this.lacet * f.voie) / f.rayonRoue) * f.autobloquant * (1 + 6 * pousse), -900 * this.ech, 900 * this.ech) : 0;
    const pontAr = trans === "propulsion" || trans === "integrale" ? borne((ga.w - dr.w) * f.autobloquant, -900 * this.ech, 900 * this.ech) : 0;
    const tracAv = trans === "traction" ? coupleTotal / 2 : trans === "integrale" ? (coupleTotal * partAv) / 2 : 0;
    const tracAr = trans === "propulsion" ? coupleTotal / 2 : trans === "integrale" ? (coupleTotal * (1 - partAv)) / 2 : 0;
    this.absActif = 0;
    const [mordAv, mordAr] = this.mordant(cmd.freinAvant);
    // Répartiteur (électronique depuis la fin des années 90, hydraulique sur un moteur arrière) : à freinage modéré, l'arrière prend sa part selon le poids qu'il porte à cet instant, et l'avant garde de quoi tourner. Pied au plancher, l'antiblocage décide seul.
    let plusAr = 0;
    if (this.abs && (this.electronique.annee >= 1998 || f.cgArriere < 0.45 * f.empattement) && f.freinAvant > 0 && f.freinArriere > 0) {
      const av = f.freinAvant * mordAv, ar = f.freinArriere * mordAr, poids = this.chargeAr / Math.max(1, this.chargeAv + this.chargeAr);
      plusAr = Math.max(0, (av + ar) * poids - ar) * (1 - lisse(0.7, 0.95, cmd.freinAvant));
    }
    for (const r of this.roues) {
      let frein = this.entretien.frein * cmd.freinAvant * (this.burn && r.avant === (trans === "traction") ? 0 : r.avant ? f.freinAvant * mordAv - plusAr : f.freinArriere * mordAr + plusAr) + r.frein;
      if (this.burn && trans === "traction" && !r.avant) frein = this.retient(r, cmd); // une traction se retient au frein à main
      if (this.abs && this.u > 1.5) {
        const cible = borne(1 - Math.max(0, -r.glis - 0.09) * 7 - Math.max(0, r.effort.usage - 0.97), 0.12, 1);
        // Moderne et discret : il relâche juste ce qu'il faut, sans à-coups.
        r.mod += borne(cible - r.mod, -16 * dt, 5 * dt); this.absActif = Math.max(this.absActif, frein > 50 ? 1 - r.mod : 0); frein *= r.mod;
      } else r.mod = 1;
      if (!r.avant) frein += cmd.freinMain * f.freinMain;
      const moteur = r.avant ? tracAv + (r === gaAv ? -pontAv : pontAv) : tracAr + (r === ga ? -pontAr : pontAr);
      const libre = r.w + ((moteur - r.effort.fx * f.rayonRoue) / f.inertieRoue) * dt, max = (frein / f.inertieRoue) * dt;
      r.w = Math.abs(libre) <= max ? 0 : libre - Math.sign(libre) * max;
      r.tour += r.w * dt;
    }
    // Essieu arrière d'une seule pièce : les deux roues tournent toujours ensemble.
    if (f.kart) ga.w = dr.w = (ga.w + dr.w) / 2;
  }
}
/** À partir de là (N·m par rad/s), une traction a un vrai différentiel autobloquant, et non un simple pont freiné. */
export const PONT_MORDANT = 110;
/** Régime où le rapport suivant pousse autant que le rapport engagé : pied au plancher, inutile d'aller au-delà. */
function passagesIdeaux(f: FicheVoiture): number[] {
  return f.rapports.slice(0, -1).map((r, i) => {
    let t = f.rupteur * 0.985; const k = f.rapports[i + 1] / r;
    while (t > f.rupteur * 0.6 && table(f.couple, t - 50) < table(f.couple, (t - 50) * k) * k) t -= 50;
    return t;
  });
}
const r2 = (v: Voiture) => (v.u / v.fiche.rayonRoue) * v.demult(v.rapport) * RPM;
