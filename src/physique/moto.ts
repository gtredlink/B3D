// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Dynamique de la moto, calculée 1000 fois par seconde.
 *
 * Repère : avant = (sin cap, -cos cap) dans le plan (x, z), droite = (cos cap, sin cap).
 * Roulis, lacet et guidon sont positifs vers la droite, tangage positif quand l'avant se lève.
 *
 * Rien n'oblige la moto à tourner : le guidon crée des forces de pneus, ces forces l'inclinent,
 * et c'est l'inclinaison qui permet de tenir le virage.
 */
import { A_VIDE, AFFAISSEMENT, type Lest, lester, precontrainte } from "./chargement.ts";
import { PneuSale } from "./pneuSale.ts";
import { monterArete } from "./sol.ts";
import { BoiteAuto } from "./boite.ts";
import { creerEnergie } from "./energie.ts";
import { CONSO_MAX, debitCarburant, profilConso } from "./consommation.ts";
import { tenueAPlat, traineAPlat } from "../crevaison.ts";
import { BLOC_TOUCHE, type EtatDegats } from "../degats.ts";
import { ENTRETIEN_NEUF, type Entretien } from "../usure.ts";
import { type Ennuis, SANS_ENNUI } from "../pannes.ts";
import type { FicheMoto } from "../motos.ts";
import { AIDES_MESURE, type Aides } from "./aides.ts";
import { liberte } from "./crans.ts";
import { fondre, veutBruler } from "./burn.ts";
import { DepartCanon, pousseTenable, regimeCanon, tenirRegime } from "./departCanon.ts";
import { departCanonDe, electroniqueDe } from "./equipements.ts";
import { G, borne, densiteAir, lisse, melange, table } from "./maths.ts";
import { Pilote, amortiDirection } from "./pilote.ts";
import { effetGlissade, effetTemperature, forcePneu, type Effort } from "./pneu.ts";
import { COIN_MOTO } from "./collisions.ts";
import { adoucirFin, type ToucheBordure, COMMANDES_NEUTRES, PAS, type Commandes, type Contact, type LecteurSol, type Sol, type Vehicule } from "./vehicule.ts";

export { COMMANDES_NEUTRES, PAS, type Commandes, type LecteurSol, type Sol };

const RPM = 60 / (2 * Math.PI);
/** Sans antiblocage, levier ou pédale à fond et à allure modérée : freinage demandé rapporté à ce que tient le pneu sur sol sec. */
const RESTE = 1.12;
/** Appui sur l'avant au-delà duquel le pilote cherche à lever la roue arrière au frein ; en deçà, il ne fait que charger l'avant. */
const STOPPIE = 0.7;
/** Appui sur l'arrière au-delà duquel le pilote cherche le wheeling ; en deçà, il ne fait que charger l'arrière. */
const FIGURE = -0.6;
const EFFORT_NUL: Effort = { fx: 0, fy: 0, usage: 0, part: 0 };
/** Part du transfert de charge portée par la chaîne et le bras oscillant plutôt que par le ressort (100 % : l'arrière ne bouge plus du tout). */
const ANTI_CABRAGE = 0.7;
/** Sans anticabrage, équilibre tenu : vitesse de montée de la roue (rad/s) au-delà de laquelle le pilote pèse sur l'avant, et part du basculement qu'il retient dans la zone verte. */
/** Angle (rad) pris vers l'intérieur gaz coupés ou au frein arrière, et rendu aux gaz. */
/** Frein avant sur l'angle : part du couple de redressement que le pilote retient au guidon, et couple (N·m) au-delà duquel ses bras cèdent. */
const TENUE_FREIN = 0.85, BRAS = 45;
const PLONGEE = 0.075, RELEVE = 0.03;
/** Part de gomme que la roue arrière perd gaz en grand sur l'angle. */
const PERTE_GAZ = 0.27;
/** Déport du centre de gravité de l'ensemble quand le pilote sort la hanche (m) : 80 kg déplacés d'une vingtaine de centimètres sur 270 kg. */
const HANCHE = 0.085;
/** Moto sur l'angle, stick relâché : vivacité (1/s) avec laquelle elle se redresse, gaz coupés puis ouverts. Elle se pose droite sans passer de l'autre côté. */
const RETOUR_SEUL = 3, RETOUR_GAZ = 5.8;
/** Départ canon : part de la poussée qui lèverait la roue avant. */
const CABRE = 0.98;
const MONTEE_DOUCE = 0.6, FACILITE = 0.4;
/** Zone verte de la jauge, roue avant levée : cabrage (rad) à tenir, juste avant le point d'équilibre. */
export const zoneVerte = (equilibre: number) => [equilibre - 0.42, equilibre - 0.08] as const;
/** Décélération (en g) pour laquelle l'antiblocage est réglé : au-delà, la roue arrière n'a plus assez de poids. Les essais mesurent 37 à 41 m de 100 à 0 pour une moto moderne, montée en pression comprise. */
const FREINAGE_ABS = 1.1;

export class Moto implements Vehicule {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly genre = "moto";
  fiche: FicheMoto;
  aides: Aides = { ...AIDES_MESURE };
  vent = { x: 0, z: 0 };
  altitudeBase = 0;
  carburant: number;
  consoInst = 0;
  consoHeure = 0; depense = 0;
  consoFacteur = 1;
  masseCargaison = 0; masseAssise = 0; private lestVu: Lest = A_VIDE;
  /** Effet de la cargaison du moment, recalculé seulement quand elle change. */
  get lest(): Lest { const l = this.lestVu, f = this.fiche; return l.kg === this.masseCargaison && l.assis === this.masseAssise ? l : (this.lestVu = this.masseCargaison > 0 ? lester(f, this.masseCargaison, this.masseAssise, true) : { ...A_VIDE, kg: this.masseCargaison, assis: this.masseAssise }); }

  x = 0; z = 0; y = 0;          // y : hauteur du centre de gravité, moto droite
  cap = 0;
  vy = 0;
  u = 0; v = 0;                 // vitesses vers l'avant et vers la droite
  lacet = 0;                    // vitesse de lacet
  roulis = 0; roulisV = 0;
  tangage = 0; tangageV = 0;
  guidon = 0; guidonV = 0;
  roueAv = 0; roueAr = 0;       // vitesses de rotation
  tourAv = 0; tourAr = 0;       // angles, pour l'affichage
  moteur = 0;                   // rad/s
  rapport = 1;                  // 0 = point mort
  tempAv = 45; tempAr = 45;
  chute = false;
  raisonChute = "";
  tempsChute = 0;

  // Lus par l'affichage, le son et les tests.
  chargeAv = 0; chargeAr = 0;
  private antiCabrage = 0;
  compAv = 0; compAr = 0;
  effortAv: Effort = EFFORT_NUL;
  effortAr: Effort = EFFORT_NUL;
  accelLat = 0; accelLong = 0;
  absActif = 0; tcActif = 0;
  frottement = 0;               // repose-pieds au sol
  coupleGuidon = 0;
  sauvetage = 0;                // couple de rattrapage du pilote, N.m
  angleVoulu = 0; private angleVouluV = 0;
  /** Buste du pilote : -1 tout à l'arrière, 1 tout à l'avant. */
  appuiPilote = 0;
  /** Réglage du joueur, 0 à 2 : vitesse à laquelle la moto se redresse, stick relâché ; à 0 elle garde son angle, à 2 elle se relève d'un coup. */
  retour = 1;
  /** Réglage du joueur, s : stick relâché, la moto commence par se relever doucement pendant ce temps, puis prend son allure de redressement. 0 : tout de suite. */
  progressif = 0;
  private lache = 0; private angleLache = 0;
  /** Douceur de la bascule quand le pilote pousse le stick : 0 au neutre ; 1, six fois plus lente ; -1, aussi vive que la moto le peut. */
  douceur = 0;
  decalagePilote = 0;           // m, vers la droite
  /** Huile, terre ou herbe emportées par chaque pneu. */
  private saleAv = new PneuSale(); private saleAr = new PneuSale();
  solAv: Sol = { hauteur: 0, mu: 1, roulement: 0.015 };
  solAr: Sol = { hauteur: 0, mu: 1, roulement: 0.015 };
  penteLong = 0; devers = 0;

  private derAv = 0; private derAr = 0;
  private glisAv = 0; private glisAr = 0;
  private coupure = 0; private descend = false;
  private attente = 0;
  private mou = 0; private motte = 0; // terrain meuble sous les roues (0 à 1), distance parcourue dessus
  private modAbsAv = 1; private modAbsAr = 1; private modTc = 1;

  burn = false; /** Part de gomme gardée par la roue arrière : elle fond pendant un burn. */ private fond = 1; readonly canon = new DepartCanon(); private readonly aCanon: boolean;
  private tenueRoue = 0;
  /** Le pilote recule la moto avec les pieds, moteur au point mort ; `foulee` : avancement de la marche, rad. */
  recul = false; foulee = 0;
  private freinRelache = false; private arret = 0; private poussee = 0;
  /** Dégâts partagés avec le jeu : moteur cassé, puissance réduite, guidon tordu. */
  degats: EtatDegats | null = null;
  /** Effets d'un entretien en retard : 1 partout quand le véhicule est suivi. */
  entretien: Entretien = ENTRETIEN_NEUF;
  ennuis: Readonly<Ennuis> = SANS_ENNUI;
  private appuiAvant = 1;
  private patine = 0;           // part de gomme prise par la poussée, 0 à 1
  private tenue = 0;            // glisse tenue par le pilote, 0 à 1
  private derape = 0;           // secondes de glisse de l'arrière
  private enAir = 0;            // secondes depuis que la roue avant a quitté le sol
  private limite = 0.8;         // inclinaison que l'adhérence du moment permet de tenir
  private pilote: Pilote;
  /** Vitesse de montée (m/s) la plus forte contre une bordure depuis la dernière lecture. */
  chocSol = 0; chocBord = 0; bordures: ToucheBordure[] = []; private surArete = [false, false];
  private boite = new BoiteAuto();
  private dtBoite = 0;
  private ratioCvt = 1;
  /** Niveaux de récupération des motos électriques. */
  readonly energie;
  readonly electronique;

  constructor(fiche: FicheMoto) {
    this.fiche = fiche;
    this.energie = creerEnergie("moto", fiche);
    this.electronique = electroniqueDe("moto", fiche.id); this.aCanon = departCanonDe("moto", fiche.id);
    this.pilote = new Pilote(fiche);
    this.ratioCvt = fiche.variateur ?? 1;
    const c = fiche.couple, max = Math.max(...c.map(([, n]) => n));
    // Inutile de monter plus haut que le régime qui suffit à lever la roue avant.
    const assez = Math.min(0.95 * max, (1.05 * G * (fiche.masse + fiche.pilote) * fiche.rayonArriere) / (0.94 * this.demult(1)));
    let t = fiche.ralenti; while (t < 0.8 * fiche.rupteur && table(c, t) < assez) t += 50;
    this.regimeDepart = t;
    const avant = (fiche.masse + fiche.pilote) * G * fiche.cgArriere / fiche.empattement;
    this.cabrageLimite = (avant / fiche.raideurAvant + ((1 - ANTI_CABRAGE) * avant) / fiche.raideurArriere) / fiche.empattement - 0.008;
    this.moteur = fiche.ralenti / RPM;
    this.carburant = fiche.reservoir;
  }

  /** Aides réellement disponibles : le réglage du joueur, borné par l'équipement du modèle quand on le demande. */
  /** Des pneus usés évacuent mal l'eau. */
  private eau(s: Sol) { return s.eau ? 1 - this.ennuis.pluie : 1; }
  get abs() { return this.aides.abs && !this.ennuis.abs && (!this.aides.origine || this.electronique.abs); }
  get tc() { return this.aides.antipatinage && !this.ennuis.motricite && (!this.aides.origine || this.electronique.tc); }
  private get anticabrage() { return this.aides.cabrage && !this.ennuis.motricite && (!this.aides.origine || this.electronique.cabrage); }
  /** Même principe qu'en voiture (`Voiture.mordant`) : lancé sur sol sec et plat, le levier à fond ne bloque pas ; il faut le relâcher en ralentissant. */
  private mordant(pedaleAv: number, pedaleAr: number): readonly [number, number] {
    const f = this.fiche, k = lisse(16, 30, Math.abs(this.u)), seul = !this.abs; if (!k && !seul) return [1, 1];
    const P = this.masse * G, g = Math.min(0.9 * f.pneuAvant.mu * this.aides.adherence, (0.8 * (f.empattement - f.cgArriere)) / f.cgHauteur), transfert = (g * f.cgHauteur) / f.empattement, av = f.cgArriere / f.empattement;
    // Sans antiblocage, la pédale est réglée pour ne bloquer qu'en fin de course, en bas de vitesse aussi.
    const part = (charge: number, mu: number, rayon: number, couple: number, pedale: number) => { if (couple <= 0) return 1; const tient = (mu * this.aides.adherence * P * charge * rayon) / couple; const bout = melange(seul ? Math.min(1, RESTE * tient) : 1, Math.min(1, 0.88 * tient), k); return seul ? adoucirFin(pedale, bout) : bout; };
    return [part(Math.min(1, av + transfert), f.pneuAvant.mu, f.rayonAvant, f.freinAvant, pedaleAv), part(Math.max(0.06, 0.85 * (1 - av - transfert)), f.pneuArriere.mu, f.rayonArriere, f.freinArriere, pedaleAr)];
  }
  private tenu: readonly [number, number] = [0.8, 0.3];
  get freinTenable(): readonly [number, number] {
    const f = this.fiche, a = f.empattement - f.cgArriere, mu = this.aides.adherence * this.entretien.adherence * this.eau(this.solAv);
    // À l'avant, deux limites : le pneu, et le poids qui quitte la roue arrière.
    const av = Math.min(0.9 * f.pneuAvant.mu * this.solAv.mu * mu * effetTemperature(this.tempAv) * this.chargeAv, (0.8 * this.masse * G * a) / f.cgHauteur);
    const ar = 0.85 * f.pneuArriere.mu * this.solAr.mu * mu * effetTemperature(this.tempAr) * this.chargeAr;
    const [mAv, mAr] = this.mordant(this.tenu[0], this.tenu[1]);
    return this.tenu = [borne((av * f.rayonAvant) / Math.max(1, f.freinAvant * mAv * this.entretien.frein), 0.05, 1), borne((ar * f.rayonArriere) / Math.max(1, f.freinArriere * mAr * this.entretien.frein), 0, 1)];
  }
  get tours() { return this.moteur * RPM; }
  get vitesse() { return Math.hypot(this.u, this.v); }
  get masse() { return (this.fiche.electrique ? this.fiche.masse + this.fiche.pilote : this.fiche.masse + this.fiche.pilote - (this.fiche.reservoir - this.carburant) * 0.74) + this.masseCargaison; }
  get capaciteReservoir() { return this.fiche.reservoir; }
  get panneSeche() { return this.consoFacteur > 0 && this.carburant <= 1e-4; }
  get pressionTurbo() { return 0; }
  get electrique() { return Boolean(this.fiche.electrique); }
  get gabarit() { return { demiLargeur: 0.36, demiLongueur: 1.02, inertie: 1e6, coin: COIN_MOTO }; } // un choc ne la fait pas pivoter : elle rebondit ou tombe

  remplir(litres: number): number {
    const ajout = Math.max(0, Math.min(litres, this.fiche.reservoir - this.carburant));
    this.carburant += ajout;
    return ajout;
  }

  subirChoc(du: number, dv: number, _dw: number, intensite: number) {
    this.roulisV += borne(-dv * 0.3, -2.4, 2.4);
    this.tangageV += borne(du * 0.22, -2.2, 2.2);
    this.guidonV += borne(dv * 0.55, -4, 4);
    if (intensite > 2) { this.derAv *= 0.5; this.derAr *= 0.5; }
  }

  contacts(): Contact[] {
    const s = Math.sin(this.cap), c = Math.cos(this.cap), b = this.fiche.cgArriere, a = this.fiche.empattement - b;
    const l: Contact[] = [];
    if (this.chargeAv > 0) l.push({ id: 0, x: this.x + s * a, z: this.z - c * a, usage: this.effortAv.usage, sol: this.solAv, arriere: false });
    if (this.chargeAr > 0) l.push({ id: 1, x: this.x - s * b, z: this.z + c * b, usage: this.effortAr.usage, sol: this.solAr, arriere: true });
    return l;
  }

  placer(x: number, z: number, cap: number, sol: LecteurSol, vitesse = 0) {
    const f = this.fiche;
    this.x = x; this.z = z; this.cap = cap; this.saleAv.propre(); this.saleAr.propre();
    this.u = vitesse; this.v = this.vy = this.lacet = 0;
    this.roulis = this.roulisV = this.tangageV = this.guidon = this.guidonV = this.patine = this.tenue = this.derape = 0;
    const s = Math.sin(cap), c = Math.cos(cap), a = f.empattement - f.cgArriere;
    const hAv = sol(x + s * a, z - c * a).hauteur;
    const hAr = sol(x - s * f.cgArriere, z + c * f.cgArriere).hauteur;
    this.tangage = Math.atan2(hAv - hAr, f.empattement);
    this.y = hAr + (hAv - hAr) * (f.cgArriere / f.empattement) + f.cgHauteur;
    this.roueAv = vitesse / f.rayonAvant; this.roueAr = vitesse / f.rayonArriere;
    this.derAv = this.derAr = this.glisAv = this.glisAr = 0;
    this.angleVoulu = this.angleVouluV = this.decalagePilote = this.coupure = this.attente = 0;
    this.modAbsAv = this.modAbsAr = this.modTc = 1;
    this.pilote.oublier();
    this.boite.oublier(); this.dtBoite = 0; this.tenueRoue = 0; this.canon.oublier();
    this.chute = false; this.raisonChute = ""; this.tempsChute = 0;
    this.recul = this.freinRelache = false; this.arret = this.poussee = 0;
    this.rapport = 1;
    if (f.variateur) {
      const wBase = f.primaire * f.rapports[0] * f.finale;
      this.ratioCvt = vitesse > 1 ? borne(((f.ralenti + 0.52 * (f.rupteur - f.ralenti)) / RPM) / Math.max(this.roueAr, 1) / wBase, 1, f.variateur) : f.variateur;
      this.moteur = Math.max(f.ralenti / RPM, this.roueAr * this.demult(1));
    } else if (vitesse > 1) {
      while (this.rapport < f.rapports.length && this.roueAr * this.demult(this.rapport) * RPM > f.rupteur * 0.57) this.rapport++;
      this.moteur = Math.max(f.ralenti / RPM, this.roueAr * this.demult(this.rapport));
    } else this.moteur = f.ralenti / RPM;
  }

  /** Ce que le moteur pousse au sol en première, au mieux (N). */
  private get force1() { return (Math.max(...this.fiche.couple.map((c) => c[1])) * this.demult(1) * 0.94) / this.fiche.rayonArriere; }
  demult(r: number) {
    return r === 0 ? 0 : this.fiche.primaire * this.fiche.rapports[r - 1] * this.fiche.finale * (this.fiche.variateur ? this.ratioCvt : 1);
  }

  /** Passage demandé par le pilote. En automatique, la boîte le respecte quelques secondes. */
  changerRapport(sens: 1 | -1) { const r = this.rapport; this.passer(sens); if (this.rapport !== r) this.boite.tenir(); }

  private passer(sens: 1 | -1) {
    if (this.coupure > 0 || this.chute) return;
    const r = this.rapport + sens;
    if (r < 1 || r > this.fiche.rapports.length) return;
    if (sens < 0 && this.roueAr * this.demult(r) * RPM > this.fiche.rupteur * 1.02) return;
    this.rapport = r;
    // Roue en l'air, un passage éclair : le couple revient avant qu'elle ne retombe.
    this.coupure = (sens > 0 ? (this.tenueRoue > 0 ? 0.045 : 0.09) : 0.14) * (this.fiche.passage ?? 1) + this.ennuis.passage; this.descend = sens < 0;
  }

  tomber(raison: string) {
    if (this.chute) return;
    this.chute = true; this.raisonChute = raison; this.tempsChute = 0;
  }

  /** Comme en voiture : un nouvel appui sur le frein, une fois à l'arrêt, fait reculer. Le pilote pousse au sol tant qu'on appuie ; les gaz remettent la première. */
  private pousserAuPied(cmd: Commandes, dt: number): Commandes {
    this.poussee = 0;
    if (this.rapport !== 0) this.recul = false;
    const lent = Math.abs(this.u) < 0.5;
    if (!this.recul) {
      if (!lent || this.chute) this.freinRelache = false; else if (cmd.freinAvant < 0.1) this.freinRelache = true;
      this.arret = lent && !this.chute && this.freinRelache && cmd.freinAvant > 0.3 && cmd.gaz < 0.1 ? this.arret + dt : 0;
      if (this.arret < 0.25) return cmd;
      this.recul = true; this.rapport = 0; this.arret = 0;
    }
    if (this.chute || cmd.gaz > 0.05) { this.recul = this.freinRelache = false; if (!this.chute) this.rapport = 1; return cmd; }
    if (cmd.freinAvant < 0.12) return { ...cmd, freinAvant: 0.25, freinArriere: 0.6 }; // il pose les pieds
    // Petits pas : la poussée vient à chaque appui de pied. 260 N au plus, une forte pente l'arrête.
    this.foulee += Math.max(0.35, Math.abs(this.u)) * dt * 6;
    const allure = -(0.75 + 0.3 * Math.abs(Math.sin(this.foulee))) * melange(0.6, 1, cmd.freinAvant);
    this.poussee = borne((allure - this.u) * this.masse * 2.5, -260, 160);
    // La pente emporte la moto, dans un sens ou dans l'autre : il serre le frein pour rester au pas.
    const file = Math.max(allure - 0.15 - this.u, this.u - 0.1), retenue = borne(file * 1.6, 0, 0.8);
    return { ...cmd, freinAvant: retenue, freinArriere: retenue, gaz: 0, poids: 0 };
  }

  pas(cmd: Commandes, sol: LecteurSol, dt = PAS) {
    if ((this.fiche.electrique || this.fiche.variateur) && cmd.embrayage) cmd = { ...cmd, embrayage: 0 }; // moteur en prise directe ou variateur : pas d'embrayage à tirer
    const demande = cmd; cmd = this.pousserAuPied(cmd, dt);
    // À l'arrêt, le pilote garde le pied sur le frein : la moto ne repart pas toute seule dans la pente.
    if (cmd === demande && this.aides.equilibre && cmd.gaz < 0.02 && Math.abs(this.u) < 0.7 && cmd.freinArriere < 0.6) cmd = { ...cmd, freinArriere: 0.6, freinAvant: Math.max(cmd.freinAvant, 0.25) };
    if (this.aCanon) this.canon.suivre({ pret: this.tc && !this.chute && !this.recul && !this.panneSeche && !this.degats?.moteurCasse && !this.ennuis.cale && cmd.embrayage < 0.5 && (!this.aides.boiteAuto || this.aides.modeBoite === "sport"), gaz: cmd.gaz, frein: cmd.freinAvant, vitesse: this.vitesse, rapport: this.rapport }, dt);
    const f = this.fiche, m = this.masse, lest = this.lest;
    const b = f.cgArriere, a = f.empattement - b, h = f.cgHauteur;
    const sc = Math.sin(this.cap), cc = Math.cos(this.cap);
    const cp = Math.cos(this.tangage), sp = Math.sin(this.tangage);
    const cr = Math.cos(this.roulis), sr = Math.sin(this.roulis);

    // --- Sol sous chaque roue, pente et dévers
    const bras = { av: a * cp + h * sp, ar: b * cp - h * sp };
    const xAv = this.x + sc * bras.av, zAv = this.z - cc * bras.av;
    const xAr = this.x - sc * bras.ar, zAr = this.z + cc * bras.ar;
    const pas = Math.hypot(this.u, this.v) * dt; this.solAv = this.saleAv.lire(sol(xAv, zAv), pas); this.solAr = this.saleAr.lire(sol(xAr, zAr), pas);
    const arAv = monterArete(this.solAv, f.rayonAvant, sc, cc), arAr = monterArete(this.solAr, f.rayonArriere, sc, cc);
    if (arAv.hauteur > 0) this.solAv = { ...this.solAv, hauteur: this.solAv.hauteur + arAv.hauteur };
    if (arAr.hauteur > 0) this.solAr = { ...this.solAr, hauteur: this.solAr.hauteur + arAr.hauteur };
    for (const [i, ar, bord] of [[0, arAv, this.solAv.arete], [1, arAr, this.solAr.arete]] as const) {
      const touche = ar.hauteur > 0 && Boolean(bord);
      if (touche && !this.surArete[i] && bord && this.bordures.length < 8) this.bordures.push({ roue: i, vitesse: this.vitesse, face: Math.abs(this.u * (sc * bord.nx - cc * bord.nz) + this.v * (cc * bord.nx + sc * bord.nz)), h: bord.h });
      this.surArete[i] = touche;
    }
    this.chocBord = Math.max(this.chocBord, this.u * arAv.long + this.v * arAv.lat, this.u * arAr.long + this.v * arAr.lat);
    this.penteLong = Math.atan2(this.solAv.hauteur - this.solAr.hauteur, bras.av + bras.ar);
    const e = 0.35;
    this.devers = Math.atan2(
      sol(this.x + cc * e, this.z + sc * e).hauteur - sol(this.x - cc * e, this.z - sc * e).hauteur, 2 * e);

    if (this.chute) return this.glisserAuSol(dt);

    // --- Suspensions et charges
    const basAv = this.y - h * cp + a * sp, basAr = this.y - h * cp - b * sp;
    const vBasAv = this.vy + (h * sp + a * cp) * this.tangageV;
    const vBasAr = this.vy + (h * sp - b * cp) * this.tangageV;
    const pvAv = Math.tan(this.penteLong) * this.u, pvAr = pvAv;
    const statAv = (m * G * (b - lest.recul)) / f.empattement, statAr = (m * G * (a + lest.recul)) / f.empattement, mVide = m - lest.kg;
    const tenuAv = lest.kg ? precontrainte(Math.min(statAv, (mVide * G * b) / f.empattement), statAv, f.raideurAvant, AFFAISSEMENT.moto) : statAv, tenuAr = lest.kg ? precontrainte((mVide * G * a) / f.empattement, statAr, f.raideurArriere, AFFAISSEMENT.moto) : statAr;
    this.compAv = this.solAv.hauteur - basAv; this.compAr = this.solAr.hauteur - basAr;
    this.chargeAv = this.suspension(tenuAv, f.raideurAvant, f.amortAvant * this.entretien.amorti, this.compAv, pvAv - vBasAv);
    this.chargeAr = this.suspension(tenuAr, f.raideurArriere, f.amortArriere * this.entretien.amorti, this.compAr, pvAr - vBasAr, this.antiCabrage);
    const nAv = this.chargeAv, nAr = this.chargeAr, n = nAv + nAr;

    // --- Dérive et glissement, avec le temps d'établissement propre au pneu
    const dir = Math.atan((Math.tan(this.guidon) * Math.cos(f.angleColonne)) / Math.max(cr, 0.3));
    const cd = Math.cos(dir), sd = Math.sin(dir);
    const vyAv = this.v + a * this.lacet, vyAr = this.v - b * this.lacet;
    const uAv = this.u * cd + vyAv * sd, latAv = vyAv * cd - this.u * sd;
    const glisse = (val: number, vit: number, roul: number, long: number) =>
      borne(val + ((vit - Math.abs(roul) * val) / long) * dt, -3, 3);
    this.derAv = nAv > 0 ? glisse(this.derAv, latAv, uAv, f.pneuAvant.relaxation) : 0;
    this.derAr = nAr > 0 ? glisse(this.derAr, vyAr, this.u, f.pneuArriere.relaxation) : 0;
    const gAv = this.roueAv * f.rayonAvant - uAv, gAr = this.roueAr * f.rayonArriere - this.u;
    this.glisAv = nAv > 0 ? glisse(this.glisAv, gAv, uAv, 0.1) : 0;
    this.glisAr = nAr > 0 ? glisse(this.glisAr, gAr, this.u, 0.1) : 0;

    // À l'arrêt, la gomme se comporte comme un ressort : on l'amortit.
    const lent = 1 - lisse(1, 5, Math.abs(this.u));
    const amorti = 0.12 * lent;
    const muTerre = (s: Sol) => (f.adherenceTerre && s.mu < 0.85 && !s.sali ? melange(s.mu, 0.92, f.adherenceTerre) : s.mu);
    this.effortAv = forcePneu(f.pneuAvant, nAv, this.glisAv + amorti * gAv, this.derAv + amorti * latAv,
      this.roulis + this.devers + this.guidon * Math.sin(f.angleColonne), muTerre(this.solAv) * this.eau(this.solAv) * tenueAPlat(this.ennuis.plat, 0) * this.tenueSerree * this.aides.adherence * this.entretien.adherence * effetTemperature(this.tempAv) * effetGlissade(gAv));
    // Gaz en grand sur l'angle, sans antipatinage ou au cran le plus libre : la roue arrière qui pousse n'a plus toute sa gomme pour tenir, et l'arrière part.
    const libre = this.glisseLibre, pousse = libre * lisse(0.6, 0.95, cmd.gaz) * lisse(0.45, 0.8, Math.abs(this.roulis)) * lisse(6, 11, this.u) * (1 - lisse(38, 60, this.u)) * Math.min(1, this.nerf * 1.4);
    this.patine += (pousse - this.patine) * Math.min(1, dt / (pousse > this.patine ? 0.3 : 0.15)); // elle décroche en s'échauffant, pas d'un coup
    const gommePousse = 1 - (PERTE_GAZ + 0.22 * lisse(this.tolerance, this.tolerance + 0.7, this.derape)) * this.patine; // gaz gardés trop longtemps : elle finit par partir
    this.fond = fondre(this.fond, this.burn, Math.min(nAv * this.solAv.mu, (cmd.freinAvant * f.freinAvant) / (f.rayonAvant * this.aides.adherence)), nAr * this.solAr.mu, this.force1 / this.aides.adherence, dt);
    this.effortAr = forcePneu(f.pneuArriere, nAr, this.glisAr + amorti * gAr, this.derAr + amorti * vyAr,
      this.roulis + this.devers, this.fond * gommePousse * muTerre(this.solAr) * this.eau(this.solAr) * tenueAPlat(this.ennuis.plat, 1) * this.tenueSerree * this.aides.adherence * this.entretien.adherence * effetTemperature(this.tempAr) * effetGlissade(gAr));
    const { fx: fxAv, fy: fyAv } = this.effortAv, { fx: fxAr, fy: fyAr } = this.effortAr;

    // La traction de la chaîne pousse sur le bras oscillant : elle porte l'essentiel du transfert de charge, l'arrière ne s'écrase pas quand on ouvre.
    this.antiCabrage += ((ANTI_CABRAGE * Math.max(0, this.effortAr.fx) * h) / f.empattement - this.antiCabrage) * Math.min(1, dt * 40);

    // --- Air et vent
    const air = densiteAir(this.altitudeBase + this.y);
    const vx = this.u - (this.vent.x * sc - this.vent.z * cc);
    const vl = this.v - (this.vent.x * cc + this.vent.z * sc);
    const va = Math.hypot(vx, vl);
    const airLong = -0.5 * air * f.scx * va * vx;
    const airLat = -0.5 * air * f.scx * 1.9 * va * vl;

    // --- Bilan dans le plan du sol
    // Terrain meuble (herbe, sable, neige) : le pneu s'enfonce et la moto se freine, bien moins avec des crampons.
    const mou = this.mou = Math.max(lisse(0.045, 0.075, this.solAv.roulement), lisse(0.045, 0.075, this.solAr.roulement)) * (1 - 0.85 * (f.adherenceTerre ?? 0));
    const enfonce = mou * (this.solAr.gras ? 0.4 : 1) * (0.07 + 0.05 * lisse(4, 18, Math.abs(this.u))) + 0.26 * lisse(2, 9, Math.abs(this.u)) * Math.max(this.solAv.profond ?? 0, this.solAr.profond ?? 0);
    const roulement = -Math.sign(this.u) * lisse(0, 0.3, Math.abs(this.u))
      * (nAv * (this.solAv.roulement + enfonce + traineAPlat(this.ennuis.plat, 0)) + nAr * (this.solAr.roulement + enfonce + traineAPlat(this.ennuis.plat, 1)));
    let frot = 0;
    const depasse = Math.abs(this.roulis + this.devers) - f.angleMax - 0.06 * this.serre;
    this.frottement = Math.max(0, depasse);
    if (depasse > 0) frot = Math.min(depasse * 9000, 0.35 * m * G);
    const pAv = Math.min(nAv, 1.8 * statAv), pAr = Math.min(nAr, 1.8 * statAr), bordLong = pAv * arAv.long + pAr * arAr.long;
    const sommeX = fxAv * cd - fyAv * sd + fxAr + airLong + roulement - m * G * Math.sin(this.penteLong)
      - frot * 0.4 * Math.sign(this.u) - bordLong + this.poussee;
    const bordAv = -pAv * arAv.lat, bordAr = -pAr * arAr.lat;
    const pneusY = fxAv * sd + fyAv * cd + fyAr + bordAv + bordAr;
    const sommeY = pneusY + airLat - m * G * Math.sin(this.devers);

    // --- Roulis : le poids fait tomber, la force des pneus redresse
    const k = h - f.arrondiPneu;
    const sRoute = Math.sin(this.roulis + this.devers), cRoute = Math.cos(this.roulis + this.devers);
    const lateral = k * sRoute + this.decalagePilote * cRoute;
    const hz = k * cRoute + f.arrondiPneu;
    const gyroAv = f.inertieRoueAvant * this.roueAv, gyro = gyroAv + f.inertieRoueArriere * this.roueAr;
    let coupleRoulis = n * lateral - pneusY * hz - gyro * this.lacet * cr
      - gyroAv * Math.cos(f.angleColonne) * this.guidonV - airLat * 0.05;
    // Mottes et ornières : la roue avant se dérobe, d'autant plus qu'on va vite.
    if (mou > 0) {
      this.motte += Math.abs(this.u) * dt;
      const d = this.motte;
      coupleRoulis += mou * lisse(4, 22, Math.abs(this.u)) * m * 1.5 * (Math.sin(d * 0.42) + 0.7 * Math.sin(d * 0.97 + 1.3)) * (0.35 + 0.65 * lisse(0.05, 0.4, Math.abs(this.roulis)) + 0.5 * cmd.freinAvant);
    }
    coupleRoulis -= Math.sign(this.roulis) * frot * 0.45;
    // Arrêtée braquée à fond, la moto se redresse sur la jambe au lieu de se coucher.
    // Pied au sol à l'arrêt. L'aide à l'équilibre le prolonge jusqu'à 30 km/h : à cette allure, une vraie moto se rattrape d'un coup de guidon ou de botte.
    const pied = 1 - (this.aides.equilibre ? lisse(2.5, 8.5, Math.abs(this.u)) : lisse(0.5, 2, Math.abs(this.u)));
    if (pied > 0) {
      const cible = this.aides.equilibre ? this.angleVoulu * melange(0.2, 1, lisse(0.4, 4, Math.abs(this.u))) : 0, force = this.aides.equilibre ? Math.max(900, m * G * k * 0.9) : 900;
      coupleRoulis += pied * borne(-3200 * (this.roulis - cible) - 520 * this.roulisV, -force, force);
    }
    // Roue avant en l'air, plus de guidon pour se rattraper : l'aide tient la moto droite et suit la direction en douceur.
    if (this.aides.equilibre && nAv <= 0 && nAr > 0 && this.tangage - this.penteLong > 0.05) {
      const tenue = melange(0.6, 1, Math.min(1, this.aides.rattrapage)), raideur = m * G * k * 2.2;
      coupleRoulis -= tenue * (raideur * (this.roulis - borne(cmd.direction, -1, 1) * 0.22) + 2 * Math.sqrt(f.inertieRoulis * raideur) * 0.8 * this.roulisV);
    }
    this.sauvetage = 0;
    if (this.aides.rattrapage > 0 && Math.abs(this.u) > 1.5) {
      const sens = Math.sign(this.roulis), trop = Math.abs(this.roulis) - borne(this.angleVoulu * sens, 0, this.limite) - 0.04;
      const glisse = lisse(0.75, 1.3, Math.max(this.effortAv.usage, this.effortAr.usage));
      if (trop > 0 && glisse > 0) this.sauvetage = glisse * this.aides.rattrapage * (1 - 0.85 * mou) * borne(2600 * trop + 260 * this.roulisV * sens, 0, 1100) * (1 + 1.5 * this.tenue);
      coupleRoulis -= sens * this.sauvetage;
    }
    const roulisA = coupleRoulis / f.inertieRoulis;

    // --- Lacet : forces des pneus, plus le couple gyroscopique
    const coupleLacet = a * (fyAv * cd + fxAv * sd + bordAv) - b * (fyAr + bordAr)
      + (fxAv * cd + fxAr) * lateral + gyro * this.roulisV * cr + lest.recul * pneusY;
    // Roue avant levée, une moto penchée tourne encore : le carrossage du pneu arrière et les hanches du pilote l'emmènent du côté où elle penche.
    const leveeTenue = this.aides.equilibre && nAv <= 0 && nAr > 0 && this.u > 3 && this.tangage - this.penteLong > 0.05;
    // Glisse aux gaz : pendant le temps de tolérance, le pilote la tient (contre-braquage, hanches) et l'arrière ne part pas plus loin. Ensuite, à lui de rendre la main.
    const deriveAr = Math.atan2(this.v - b * this.lacet, Math.max(3, this.u)), glissade = this.u > 5 && Math.abs(this.roulis) > 0.3 && Math.abs(deriveAr) > 0.1 && this.effortAr.usage > 0.85;
    this.derape = glissade ? this.derape + dt : Math.max(0, this.derape - 1.5 * dt);
    const tenue = this.tenue = this.aides.equilibre ? this.patine * (1 - lisse(this.tolerance, this.tolerance + 0.5, this.derape)) : 0;
    const retient = tenue * f.inertieLacet * 30 * Math.sign(deriveAr) * Math.max(0, Math.abs(deriveAr) - 0.2);
    const lacetA = leveeTenue
      ? borne(((G * Math.tan(this.roulis)) / Math.max(8, this.u) - this.lacet) * 25, -4, 4) + 0.1 * coupleLacet / (f.inertieLacet + lest.lacet)
      : (coupleLacet + retient) / (f.inertieLacet + lest.lacet);

    this.accelLong = sommeX / m;
    this.accelLat = sommeY / m;
    const uA = this.accelLong + (this.v + k * cr * this.roulisV) * this.lacet; // vitesse latérale du centre de gravité
    const vA = this.accelLat - this.u * this.lacet - k * (cr * roulisA - sr * this.roulisV * this.roulisV);

    // --- Hauteur et tangage : cabrage, appui aéro et roue arrière qui décolle en découlent
    const appui = f.appuiAero ? 0.5 * air * f.appuiAero * this.u * Math.abs(this.u) : 0;
    const hAv = this.y - this.solAv.hauteur, hAr = this.y - this.solAr.hauteur;
    const poids = cmd.poids * f.pilote * 0.25 * G; this.appuiPilote = cmd.poids;
    const coupleAppui = appui * (0.45 * bras.ar - 0.55 * bras.av);
    // Coup d'embrayage et rappel du pilote : ils lèvent la roue, d'autant plus fort que la moto est puissante, et de moins en moins avec la vitesse.
    // Rien ne tient l'angle : tant qu'on insiste ça monte, jusqu'à passer derrière le point d'équilibre ; quand on relâche ça redescend.
    let leve = 0;
    if (cmd.leve && cmd.gaz > 0.3 && this.u > 1.5 && nAr > 0 && Math.abs(this.roulis) < 0.42) {
      const cabre = this.tangage - this.penteLong, force = (f.masse + f.pilote) * G * f.cgArriere * melange(0.62, 0.72, this.nerf) * melange(1, 0.35, lisse(18, 50, this.u));
      leve = cmd.leve * (this.tc ? 1 - lisse(0.24, 0.42, Math.abs(this.roulis)) : 1) * force * borne(1.15 - this.tangageV * 1.7 - Math.max(0, cabre - this.pointEquilibre) * 2, 0, 1);
    }
    // Roue en l'air, le corps du pilote amortit le basculement ; plus l'aide est forte, plus le geste est lent et facile à doser.
    const cabre = this.tangage - this.penteLong, [bas, haut] = zoneVerte(this.pointEquilibre), vert = lisse(bas - 0.08, bas + 0.06, cabre) * (1 - lisse(haut, haut + 0.1, cabre));
    const enLair = nAv <= 0 && nAr > 0 && cabre > 0.05;
    // Sans anticabrage, c'est le joueur qui dose les gaz. Équilibre tenu, les jambes et le buste du pilote lui laissent le temps : le basculement est freiné, surtout dans la zone verte.
    const facile = enLair && this.aides.equilibre && !this.anticabrage;
    // Pied sur le frein arrière : le pilote veut reposer. Il n'amortit plus la descente et ramène son poids sur l'avant, la roue arrière qui se retient fait le reste.
    const repose = enLair ? lisse(0.03, 1, cmd.freinArriere) * lisse(1.5, 5, this.u) : 0;
    let freine = 0;
    // Dans la zone verte de la jauge (un peu avant l'équilibre), la moto est nettement plus posée : elle monte et redescend lentement, on a le temps de corriger.
    if (enLair) {
      leve *= 1 - 0.5 * vert;
      freine = f.inertieTangage * ((0.8 + (7 + (facile ? 45 : 60) * vert) * Math.min(1.3, facile ? melange(this.aides.rattrapage, Math.max(1, this.aides.rattrapage), vert) : this.aides.rattrapage)) * this.tangageV + (facile ? 14 * Math.sign(this.tangageV) * Math.max(0, Math.abs(this.tangageV) - MONTEE_DOUCE) : 0));
      if (this.tangageV < 0) freine = freine * (1 - 0.95 * repose) + repose * f.inertieTangage * 9 * (1 - lisse(0.08, 0.32, cabre)) * Math.min(0, this.tangageV + 1.6); // posée, pas jetée au sol
      leve *= 1 - repose;
    }
    const couple = leve + nAv * bras.av - nAr * bras.ar + coupleAppui + (fxAv * cd * (hAv + lest.hausse) + fxAr * (hAr + lest.hausse)) * cr + m * G * (lest.recul * cp + lest.hausse * sp) - poids - repose * 0.3 * f.pilote * G * lisse(0.05, 0.3, cabre);
    const tangageA = (couple * (facile ? 1 - FACILITE * vert * (1 - repose) : 1) - freine) / (f.inertieTangage + lest.tangage);
    const yA = (n - appui) / m - G * Math.cos(this.penteLong);

    // --- Guidon
    const chasse = f.chasse;
    // Le frein avant tire sur le point de contact, décalé vers l'intérieur : il braque et redresse la moto.
    const rappel = -chasse * (fyAv * cRoute - nAv * sRoute) - fxAv * f.arrondiPneu * sRoute;
    this.piloter(cmd, dt);
    const guidonA = (this.coupleGuidon + rappel + gyroAv * Math.cos(f.angleColonne) * this.roulisV - amortiDirection(Math.abs(this.u)) * this.guidonV)
      / f.inertieDirection;

    this.transmission(cmd, fxAv, fxAr, air, dt);

    // --- Intégration
    this.u += uA * dt; this.v += vA * dt;
    this.vy += yA * dt; this.y += this.vy * dt;
    this.lacet += lacetA * dt; this.cap += this.lacet * dt;
    this.roulisV += roulisA * dt; this.roulis += this.roulisV * dt;
    this.tangageV += tangageA * dt; this.tangage += this.tangageV * dt;
    this.guidonV += guidonA * dt; this.guidon += this.guidonV * dt;
    if (Math.abs(this.guidon) > 0.6) { this.guidon = 0.6 * Math.sign(this.guidon); this.guidonV *= -0.2; }
    this.x += (this.u * sc + this.v * cc) * dt;
    this.z += (-this.u * cc + this.v * sc) * dt;
    this.tourAv += this.roueAv * dt; this.tourAr += this.roueAr * dt;
    this.chauffer(dt, gAv, latAv, gAr, vyAr);

    const inclinaison = Math.abs(this.roulis + this.devers);
    if (inclinaison > 1.2) {
      const av = this.effortAv.usage, ar = this.effortAr.usage;
      this.tomber(av > 1 && av > ar ? "perte de l'avant" : ar > 1 ? "perte de l'arrière" : "trop d'angle");
    } else if (this.tangage - this.penteLong > 1.15) this.tomber("moto retournée en cabrage");
    else if (this.tangage - this.penteLong < -0.95) this.tomber("passage par-dessus l'avant");
    else if (Math.min(this.compAv, this.compAr) > 0.32 || Math.max(this.compAv, this.compAr) > 0.38) this.tomber("choc trop violent");
  }

  private suspension(stat: number, raideur: number, amort: number, comp: number, vComp: number, chaine = 0) {
    const detente = -0.012 - stat / raideur; // roue pendante, suspension détendue
    if (comp < detente) return 0;
    const butee = Math.max(0, comp - 0.085) * 90000;
    return Math.max(0, stat + chaine + raideur * comp + butee + amort * (vComp > 0 ? 0.8 : 1.2) * vComp);
  }

  /** Virage serré à petite allure (tout jusqu’à 50 km/h, plus rien à 80), avec l'aide à l'équilibre : la moto se couche plus vite, un peu plus bas, et ses pneus tiennent un peu mieux une fois sur l'angle. */
  /** Temps pendant lequel une glisse aux gaz se tient toute seule (s) : 1 sans antipatinage, jusqu'à 2 au cran le plus bas. */
  private get tolerance() { return this.tc ? 1 + Math.max(0, liberte(this.aides, "antipatinage", "moto", this.fiche.id)) : 1; }
  /** Liberté de faire glisser l'arrière : entière sans antipatinage, au cran le plus bas aussi ; nulle au réglage de route. */
  private get glisseLibre() { return this.tc ? Math.max(0, liberte(this.aides, "antipatinage", "moto", this.fiche.id)) : 1; }
  private get serre() { return this.aides.equilibre ? 1 - lisse(18, 30, Math.abs(this.u)) : 0; }
  private get tenueSerree() { return 1 + 0.26 * this.serre * (1 - this.mou) * lisse(0.25, 0.7, Math.abs(this.roulis)); }

  /**
   * Gaz coupés ou frein arrière sur l'angle : la fourche s'enfonce, la chasse diminue et la moto plonge vers l'intérieur ; aux gaz, elle se relève un peu.
   * Le pilote accompagne ce mouvement au lieu de figer son angle. Le frein avant n'y participe pas : lui redresse la moto. Rend l'angle à ajouter.
   */
  private plongee = 0;
  private plonger(cmd: Commandes, limite: number, dt: number) {
    const sansAvant = 1 - lisse(0.03, 0.2, cmd.freinAvant), coupe = 1 - lisse(0, 0.12, cmd.gaz);
    // Ce que le frein avant ralentit ne compte pas : sinon la moto plongerait d'un coup quand on finit de le relâcher.
    const ralenti = -this.accelLong + Math.min(0, this.effortAv.fx) / (this.fiche.masse + this.masseCargaison);
    const vise = this.accelLong < 0 ? PLONGEE * lisse(0.3, 2.6, ralenti) * coupe * sansAvant : -RELEVE * lisse(0.8, 4, this.accelLong) * lisse(0.3, 0.8, cmd.gaz);
    this.plongee += (vise - this.plongee) * Math.min(1, dt / 0.22);
    const angle = Math.abs(this.angleVoulu), marge = Math.max(0, limite - angle - 0.02);
    return Math.sign(this.angleVoulu) * lisse(0.12, 0.45, angle) * (this.plongee > 0 ? Math.min(this.plongee, marge + Math.max(0, this.plongee) * 0.2) : this.plongee);
  }

  /** Couple au guidon : direct sans aide, ou calculé pour atteindre l'angle voulu avec l'aide. */
  private piloter(cmd: Commandes, dt: number) {
    if (this.recul) { // au pas en arrière, on tourne le guidon à la main, moto droite
      this.angleVoulu = this.angleVouluV = 0; this.decalagePilote *= Math.exp(-4 * dt);
      this.coupleGuidon = borne(-90 * (this.guidon - borne(cmd.direction, -1, 1) * 0.5), -30, 30) - 5 * this.guidonV; return;
    }
    const f = this.fiche, u = Math.max(Math.abs(this.u), 1);
    const versAngle = borne(cmd.direction, -1, 1);
    // Au-delà de la mi-course seulement : les petites corrections gardent exactement la même réponse.
    const serre = this.serre * lisse(0.5, 0.95, Math.abs(versAngle));
    // Stick à fond en roulant, le pilote sort la hanche côté virage : le centre de gravité passe à l'intérieur, et la moto tourne plus court au même angle (v² / (g·tan φ), φ compté au centre de gravité).
    const hanche = HANCHE * lisse(8, 13, u) * lisse(0.45, 0.95, Math.abs(versAngle)) * lisse(0.3, 0.7, Math.abs(this.roulis)) * (1 - this.mou);
    const cibleCorps = this.aides.equilibre
      ? versAngle * 0.045 + Math.max(0.05 * serre, hanche) * borne(this.roulis / 0.85, -1, 1) + borne((this.angleVoulu - this.roulis) * 0.05 - this.roulisV * 0.02, -0.03, 0.03)
      : versAngle * 0.045 - borne(this.roulisV * 0.05, -0.03, 0.03); // le buste suit avec retard
    this.enAir = this.chargeAv <= 0 ? this.enAir + dt : 0;
    if (this.aides.equilibre && this.enAir > 0.12 && Math.abs(this.u) > 1) { // un simple rebond ne compte pas
      // Roue avant levée : plus de guidon, le pilote ne tient l'équilibre qu'avec son corps.
      const cible = borne((versAngle * 0.1 - this.roulis) * 0.7 - this.roulisV * 0.16, -0.1, 0.1);
      this.decalagePilote += borne(cible - this.decalagePilote, -1.6 * dt, 1.6 * dt);
      this.angleVoulu = this.roulis; this.angleVouluV = 0; this.coupleGuidon = -6 * this.guidonV - 20 * this.guidon;
      return;
    }
    this.decalagePilote += borne(cibleCorps - this.decalagePilote, -0.6 * dt, 0.6 * dt);

    if (!this.aides.equilibre) {
      // Contre-braquage direct : pousser à droite tourne d'abord le guidon à gauche.
      const force = 14 + 22 * lisse(5, 35, u);
      const lance = lisse(1.5, 4, this.u);
      this.coupleGuidon = versAngle * (12 * (1 - lance) - force * lance);
      return;
    }
    const possible = Math.atan((u * u) / (G * 2.7));
    const muTerre = (s: Sol) => (f.adherenceTerre && s.mu < 0.85 && !s.sali ? melange(s.mu, 0.92, f.adherenceTerre) : s.mu);
    const mu = Math.min(
      muTerre(this.solAv) * this.eau(this.solAv) * tenueAPlat(this.ennuis.plat, 0) * f.pneuAvant.mu * effetTemperature(this.tempAv) * this.entretien.adherence,
      muTerre(this.solAr) * this.eau(this.solAr) * tenueAPlat(this.ennuis.plat, 1) * f.pneuArriere.mu * (1 - 0.8 * PERTE_GAZ * this.patine) * effetTemperature(this.tempAr) * this.entretien.adherence,
    ) * this.aides.adherence;
    // Les cale-pieds ne touchent que si l'on force à fond : en dessous, il reste trois degrés de garde.
    const garde = melange(0.055, 0, lisse(0.9, 1, Math.abs(versAngle)));
    const limite = Math.min(f.angleMax + 0.06 * serre - garde, possible, Math.atan(mu * (1 + 0.16 * serre) * (0.90 - 0.1 * lisse(0.5, 1, cmd.gaz) * (1 - lisse(23, 32, u)) + 0.22 * this.mou * lisse(5, 14, u))) - Math.max(0, hanche - 0.05 * serre) * 1.6); // garde une marge d'adhérence, plus grande gaz ouverts tant que la roue arrière pousse fort, sauf sur l'herbe où l'on se fait surprendre
    this.limite = limite;
    // Réponse un peu plus franche au milieu de la course : la trajectoire se referme sans aller à fond. Près du centre, un geste minuscule reste un petit angle.
    const voulu = borne(versAngle * (1.25 - 0.25 * Math.abs(versAngle)) + (this.degats ? this.degats.tirage * 0.18 : 0), -1, 1) * limite + this.plonger(cmd, limite, dt); // guidon tordu : elle tire d'un côté
    // Roue avant délestée : elle ne peut plus inscrire la moto, le pilote attend qu'elle se repose.
    this.appuiAvant = this.chargeAv / ((this.masse * G * f.cgArriere) / f.empattement);
    const redresse = voulu * this.angleVoulu < 0 || Math.abs(voulu) < Math.abs(this.angleVoulu);
    // Stick relâché : la moto se redresse d'elle-même, sans hâte, plus fort aux gaz et un peu aux freins. Stick poussé de l'autre côté : le pilote force au guidon et aux cale-pieds, elle bascule vivement.
    const oppose = lisse(0.02, 0.3, -versAngle * Math.sign(this.angleVoulu)), seule = redresse ? (1 - oppose) * lisse(4, 9, u) * (1 - lisse(0.2, 0.6, Math.abs(versAngle))) : 0;
    // Douceur choisie par le joueur : elle ne joue que sur le geste du stick, jamais sur le retour seul ni sur la limite des pneus.
    // Au-delà de 100 %, le retour s'accélère jusqu'à paraître immédiat ; en dessous, il traîne jusqu'à ne plus venir.
    // Départ progressif : le retour part au ralenti, puis accélère. Plus court pour un petit angle, sinon elle traînerait penchée en ligne droite.
    if (seule < 0.5) { this.lache = 0; this.angleLache = Math.abs(this.angleVoulu); } else this.lache += dt;
    const delai = this.progressif * lisse(0.04, 0.3, this.angleLache), elan = delai > 0 ? melange(1, melange(0.15, 1, lisse(0.5, 1.5, this.lache / delai)), seule) : 1;
    const rend = (this.retour > 1 ? 8 ** (this.retour - 1) : this.retour) * elan;
    const souple = (this.douceur < 0 ? 0.45 : 0.17) ** (this.douceur * (1 - seule)), vive = (2.45 + 0.6 * serre - 1.25 * lisse(22, 65, u)) * (redresse ? 1.35 * melange(1, Math.max(1, rend), seule) : 1) * borne(this.appuiAvant / 0.35, 0.2, 1) * this.aides.vivacite, allure = vive * souple;
    // Une moto a de l'inertie : elle bascule en prenant de l'élan et se pose sans à-coup. Un grand geste passe presque tel quel ; une main qui tremble ne la secoue pas.
    const ecart = voulu - this.angleVoulu, vif = (retour: number) => melange(melange(12, redresse ? 31 : 26, lisse(0.02, 0.05, Math.abs(ecart))), retour * melange(RETOUR_SEUL, RETOUR_GAZ, Math.max(cmd.gaz, 0.6 * cmd.freinAvant)), seule) * (200 / (borne(f.masse, 120, 400) + this.masseCargaison)) ** 0.2 * Math.sqrt(this.aides.vivacite);
    // Redressement réglé au-dessous de 100 % : le rappel faiblit, l'amortissement reste. À zéro, elle garde son angle jusqu'à ce que le pilote la relève ; à très basse vitesse elle se relève toujours.
    const w = vif(rend) * souple, amorti = vif(Math.max(1, rend)) * souple;
    this.angleVouluV = borne(this.angleVouluV + (w * w * ecart - 2 * amorti * this.angleVouluV) * dt, -allure, allure);
    // Près de la limite, on y arrive en douceur : l'élan ne doit pas emporter la moto au-delà de ce que les pneus tiennent.
    const cote = Math.sign(this.angleVouluV), freine = 0.05 + (3.5 + 1.5 * serre) * Math.max(1, souple) * Math.max(0, limite - this.angleVoulu * cote); if (Math.abs(this.angleVouluV) > freine) this.angleVouluV = cote * freine;
    this.angleVoulu += this.angleVouluV * dt;
    // Plus d'adhérence pour tenir cet angle : là, on se redresse tout de suite, l'élan ne compte plus.
    const trop = Math.abs(this.angleVoulu) - limite; if (trop > 0) { const signe = Math.sign(this.angleVoulu); this.angleVoulu -= signe * Math.min(trop, vive * dt); if (this.angleVouluV * signe > 0) this.angleVouluV = 0; }

    if (this.chargeAv <= 0) { this.coupleGuidon = -6 * this.guidonV - 20 * this.guidon; return; }
    const etat = [this.v, this.lacet, this.roulis, this.roulisV, this.guidon, this.guidonV, this.derAv, this.derAr];
    let couple = this.pilote.couple(etat, this.angleVoulu, this.u, dt, seule * lisse(0.03, 0.3, Math.abs(this.angleVouluV)));
    // L'avant commence à glisser : le pilote relâche le guidon au lieu de braquer davantage.
    if (this.effortAv.usage > 0.7) couple += 260 * borne(this.derAv, -0.25, 0.25) * Math.min(1.5, (this.effortAv.usage - 0.7) * 3);
    // Frein avant sur l'angle : le pilote pousse sur le guidon intérieur pour garder son angle. Il compense un filet de frein presque entièrement ; un gros freinage dépasse la force de ses bras et redresse la moto.
    const leve = -this.effortAv.fx * f.arrondiPneu * Math.sin(this.roulis); couple -= Math.sign(leve) * BRAS * (1 - Math.exp((-TENUE_FREIN * Math.abs(leve)) / BRAS));
    const force = 110 * borne(this.appuiAvant / 0.3, 0.08, 1);
    this.coupleGuidon = borne(couple, -force, force);
  }

  private transmission(cmd: Commandes, fxAv: number, fxAr: number, air: number, dt: number) {
    const f = this.fiche, { tenu, part } = this.canon;
    if (this.coupure > 0) this.coupure -= dt;
    if (this.attente > 0) this.attente -= dt;
    if (f.variateur && !this.recul && this.rapport === 1) {
      const wBase = f.primaire * f.rapports[0] * f.finale;
      const cibleTr = melange(f.ralenti * 2.1, f.rupteur * 0.86, borne(cmd.gaz, 0, 1)) * melange(0.76, 1, lisse(4, 28, Math.abs(this.u)));
      const cibleRatio = this.roueAr > 2 ? borne((cibleTr / RPM) / (this.roueAr * wBase), 1, f.variateur) : f.variateur;
      this.ratioCvt += (cibleRatio - this.ratioCvt) * Math.min(1, dt * 6);
    }
    const demult = this.demult(this.rapport);
    const entree = this.roueAr * demult;

    // Roue levée aux gaz : la boîte automatique garde le rapport le temps de doser, mais passe le suivant avant le rupteur, comme un pilote.
    this.tenueRoue = this.chargeAv <= 0 && this.tangage - this.penteLong > 0.1 ? 1.5 : this.tenueRoue - dt;
    const roueLevee = this.tenueRoue > 0, boutLevee = roueLevee && Math.max(this.tours, entree * RPM) > f.ralenti + 0.93 * (f.rupteur - f.ralenti);
    if (boutLevee && this.aides.boiteAuto && !this.recul && this.coupure <= 0 && this.attente <= 0 && this.rapport < f.rapports.length) { this.passer(1); this.attente = 0.4; this.boite.tenir(); }
    if (this.aides.boiteAuto && this.rapport > 0 && f.rapports.length > 1 && this.coupure <= 0 && this.attente <= 0 && !roueLevee) {
      const sens = this.boite.choisir({
        // En wheeling, on tient le rapport : passer la vitesse ferait retomber la roue.
        regime: entree * RPM, rapport: this.rapport, demult: (r) => this.demult(r), gaz: cmd.poids < FIGURE ? 1 : cmd.gaz, frein: cmd.freinAvant,
        accelLat: this.u * this.lacet, pente: this.penteLong, accel: this.accelLong, patine: this.roueAr * f.rayonArriere - this.u > Math.max(2.5, 0.06 * Math.abs(this.u)),
      }, f, this.aides.modeBoite, dt + this.dtBoite);
      this.dtBoite = 0;
      if (sens) { this.passer(sens); this.attente = this.aides.modeBoite === "sport" ? 0.22 : sens > 0 ? 0.42 : 0.3; }
      // Bout du rapport : dès que le suivant pousse plus fort à la roue, on le passe, même loin du rupteur (moteurs qui s'essoufflent, vitesse maxi).
      else if (cmd.gaz > 0.9 && cmd.poids > FIGURE && this.aides.modeBoite !== "eco" && this.rapport < f.rapports.length && Math.abs(this.roulis) < 0.4 && this.suivantMieux(entree * RPM)) { this.passer(1); this.attente = 0.5; }
    } else this.dtBoite += dt;

    this.burn = veutBruler(cmd.gaz, cmd.freinAvant, this.vitesse, this.rapport) && !this.tc && !tenu && !part;
    const freine = !this.burn && !tenu && !part && veutBruler(cmd.gaz, cmd.freinAvant, this.vitesse, this.rapport); // antipatinage en service : au frein, le moteur est retenu
    const figure = cmd.poids < FIGURE && (this.tc || this.anticabrage);
    // Antipatinage : agit si la roue arrière patine ou si l'avant se lève trop.
    const tc = this.tc && !part, anticabrage = this.anticabrage || part, lt = liberte(this.aides, "antipatinage", "moto", f.id), lc = liberte(this.aides, "cabrage", "moto", f.id), lg = lisse(0.4, 1, lt); // au cran le plus libre, l'arrière peut glisser jusqu'à une dizaine de degrés
    // Modèle qui n'a pas l'aide, équilibre tenu : c'est le poignet du pilote qui rend la main si l'arrière bouge, plus tard et plus lentement que l'électronique. La roue avant, elle, se dose à la poignée : rien ne la retient.
    const poignet = !part && this.aides.origine && this.aides.equilibre && this.aides.antipatinage && !this.burn;
    if (tc || anticabrage || poignet) {
      const patin = this.glisAr > 0.1 && this.u > 1.5 ? (tc ? Math.max(0, this.glisAr - 0.1 - 0.06 * lt) * 9 : Math.max(0, this.glisAr - 0.14) * 6) : 0;
      const cabre = this.tangage - this.penteLong;
      // Seuil juste avant que la fourche détendue ne lâche la roue : plus une moto est souple, plus son nez monte avant de décoller.
      const seuil = this.cabrageLimite + (lc > 0 ? 0.16 : 0.03) * lc, leve = anticabrage && cabre > seuil ? (cabre - seuil) * 7 + Math.max(0, this.tangageV) * 1.1 : 0;
      const incl = Math.max(Math.abs(this.roulis), Math.abs(cmd.direction) * 0.3);
      const allege = Math.max(0, 0.42 - this.chargeAv / ((this.masse * G * f.cgArriere) / f.empattement)) * 5 * lisse(0.04, 0.25, incl);
      const angle = allege * (1 - 0.5 * lt) + Math.max(0, this.effortAr.usage - 0.45 - 0.3 * lt - 0.5 * lg - (lg > 0 ? 9 * lg * Math.max(0, 0.2 - Math.abs(this.derAr)) : 0)) * 2.2 + Math.max(0, this.effortAv.usage - 0.5) * 3 * lisse(0.3, 0.6, Math.abs(this.roulis));
      let cible = borne(1 - patin - leve - (tc ? angle : poignet ? 0.3 * allege + Math.max(0, this.effortAr.usage - 0.7) * 2 : 0), 0, 1);
      if (this.burn) cible = 1;
      else if (figure) {
        // Sur l'angle, lever la roue ferait décrocher l'arrière et éjecterait le pilote de l'autre côté : l'électronique garde la main tant que la moto n'est pas redressée.
        const libre = borne(1.45 - (0.6 + 0.9 * Math.min(1.3, this.aides.rattrapage)) * this.tangageV - patin, 0.15, 1);
        cible = melange(libre, cible, lisse(0.12, 0.34, Math.abs(this.roulis)));
      }
      this.modTc += borne(cible - this.modTc, -(tc || (anticabrage && patin <= 0) ? 25 : 12) * dt, 7 * dt);
      this.tcActif = tc || (anticabrage && leve > 0) ? 1 - this.modTc : 0;
    } else { this.modTc = 1; this.tcActif = 0; }

    // Sur l'angle, l'antipatinage bride la puissance, comme les centrales inertielles des motos récentes.
    const bride = this.tc && !this.burn ? 1 - 0.72 * (1 - 0.9 * lt) * lisse(0.4, 0.85, Math.abs(this.roulis)) : 1;
    let gaz = this.coupure > 0 ? 0 : Math.min((this.aides.boiteAuto ? BoiteAuto.pedale(cmd.gaz, this.aides.modeBoite) : cmd.gaz), bride) * this.modTc;
    const t = this.tours;
    if (freine) gaz = Math.min(gaz, f.electrique ? 0 : 0.3 * (1 - lisse(2000, 2600, t)));
    if (t > f.rupteur) gaz = 0;
    if (f.vmaxBride) gaz *= 1 - lisse(f.vmaxBride - 3, f.vmaxBride, this.u * 3.6);
    if (tenu) gaz = f.electrique ? 0 : tenirRegime(t, regimeCanon(this.regimeDepart, f.rupteur));
    else if (part && this.canon.sature) gaz = Math.min(gaz, tenirRegime(t, Math.max(regimeCanon(this.regimeDepart, f.rupteur), entree * RPM + 300)));
    const vide = this.panneSeche || Boolean(this.degats?.moteurCasse || this.ennuis.cale);
    if (vide) gaz = 0;
    else if (!f.electrique && t < f.ralenti * this.ennuis.ralenti) gaz = Math.max(gaz, borne((f.ralenti * this.ennuis.ralenti - t) / 350, 0, 0.5));
    const facDegats = this.ennuis.gaz * this.entretien.puissance * (this.degats && this.degats.bloc > BLOC_TOUCHE ? Math.max(0.25, 1 - (this.degats.bloc - BLOC_TOUCHE) * 0.85) : 1);
    const facAlti = f.electrique ? 1 : (air / 1.2) ** 0.85;
    const coefFm = f.freinMoteur ?? 1;
    // Récupération réglée par le pilote : elle s'adoucit sur l'angle et lâche si la roue arrière glisse.
    const e = this.energie, retenue = e && demult ? (vide ? 0 : e.retenir(this.u, cmd.gaz, this.masse, (1 - Math.max(0, -this.glisAr - 0.04) * 14) * (1 - 0.6 * lisse(0.35, 0.8, Math.abs(this.roulis))), dt)) * this.masse * f.rayonArriere / (demult * 0.94) : 0;
    const freinMoteur = e ? retenue : f.electrique
      ? (gaz < 0.05 && this.u > 2 && !vide ? 12 * coefFm : 0)
      : (5 + 0.0016 * t) * coefFm;
    // Un filet de gaz au ralenti s'ajoute à ce qui tient déjà le moteur : même une 125 démarre sur un appui léger.
    if (!f.electrique && gaz > 0.01 && t < 2.4 * f.ralenti && !this.panneSeche) {
      const tenue = freinMoteur / (freinMoteur + Math.max(1, table(f.couple, t)));
      gaz = melange(gaz, tenue + (1 - tenue) * gaz, 1 - lisse(1.3, 2.4, t / f.ralenti));
    }
    const coupleBrut = gaz * (table(f.couple, t) * facAlti * facDegats + (f.electrique ? 0 : freinMoteur));
    const coupleMoteur = coupleBrut - freinMoteur * (e ? 1 : f.electrique ? lisse(1, 5, this.u) : lisse(0, 500, t));
    // Consommation de carburant (L) ou d'énergie électrique (kWh)
    if (!vide) {
      let debitBase = 0;
      if (f.electrique) {
        const p = coupleMoteur * this.moteur; // à l'arbre : positif en traction, négatif en récupération
        debitBase = ((p > 0 ? p / 0.94 : p * 0.8) + 60) / 3_600_000; // 60 W : électronique, phares
        if (e) { e.flux.roues = p / 1000; e.flux.batterie = debitBase * 3600; }
        this.carburant = borne(this.carburant - debitBase * this.consoFacteur * dt, 0, f.reservoir);
      } else {
        debitBase = debitCarburant(profilConso(f, "moto"), coupleMoteur, this.moteur, gaz, this.rapport !== 0 && cmd.embrayage < 0.5 && this.u > 2) * this.ennuis.conso;
        this.carburant = Math.max(0, this.carburant - debitBase * this.consoFacteur * dt);
      }
      this.depense += (f.electrique ? debitBase / 4 : debitBase) * dt;
      this.consoHeure += (Math.max(0, debitBase) * 3600 - this.consoHeure) * Math.min(1, 3 * dt);
      const inst = this.vitesse > 1 ? borne((Math.max(0, debitBase) / this.vitesse) * 1e5, 0, CONSO_MAX) : 0;
      this.consoInst += (inst - this.consoInst) * Math.min(1, 3 * dt);
    } else { this.consoInst *= Math.exp(-3 * dt); this.consoHeure *= Math.exp(-3 * dt); }

    let prise = 1 - borne(cmd.embrayage, 0, 1), elan = 0;
    // À tous les niveaux : on débraye toujours avant de caler, sinon un simple arrêt frein en main coupait le moteur en Simulation pure.
    if (!f.electrique) {
      const r0 = Math.max(800, f.ralenti), seuilDoux = r0 * 1.77, roule = (Math.max(0, this.u) / f.rayonArriere) * demult * RPM;
      // Départ franc : le pilote laisse patiner l'embrayage au régime où le moteur tire vraiment, au lieu de le coller au ralenti.
      // Seulement arrêté ou presque, en première. En roulant, le levier est lâché : gaz ouverts en bas du compte-tours, le moteur tire de là où il est.
      if (this.u < 2.5 && this.rapport <= 1) this.demarre = true;
      const lance = !this.demarre ? 0 : lisse(0.55, 0.95, cmd.gaz), plein = Math.max(seuilDoux, melange(seuilDoux, part ? regimeCanon(this.regimeDepart, f.rupteur) : this.regimeDepart, lance));
      // La main finit de lâcher le levier à mesure que la moto prend de l'allure : le régime redescend vers celui de la roue, puis remonte avec elle. Un régime figé pendant que la vitesse grimpe, c'est un scooter.
      const seuil = plein * (1 - 0.22 * lisse(0.12, 0.7, roule / plein));
      // Gaz ouverts, il ne lâche pas tout d'un coup : la moto se cabrerait ou l'arrière patinerait.
      const mord = lance > 0 && t - roule > 350 ? melange(1, Math.min(1, (1.3 * table(f.couple, t)) / f.coupleEmbrayage), lance) : 1;
      const depart = Math.max(melange(1, 0, lance) * lisse(r0 * 0.96, r0 * 3.23, t * plein / seuil), lance * Math.max((0.2 * table(f.couple, t)) / f.coupleEmbrayage, lisse(seuil * 0.85, seuil * 1.2, t))) * melange(0.75, 1, lance);
      if (this.demarre && this.u >= 2.5 && (roule > seuil || this.rapport > 1 || cmd.gaz < 0.3)) this.demarre = false;
      // Poignée ouverte d'un coup au-delà de la mi-course : c'est un départ franc, le moteur monte sans attendre qu'elle arrive en butée. Un appui dosé n'y touche pas.
      // Une seule montée par départ : dès que la moto est lancée, le moteur n'a plus que son couple.
      if (!this.demarre || cmd.gaz < 0.3) this.lance = false; else if (t > 0.85 * this.regimeDepart || this.u > 0.8) this.lance = true;
      if (!vide && !part && !this.lance && !this.burn && this.demarre) elan = Math.max(lance, lisse(1.6, 2.4, (cmd.gaz - this.gazAvant) / dt) * lisse(0.4, 0.5, cmd.gaz));
      this.gazAvant = cmd.gaz;
      prise = Math.min(prise, roule > seuil || (lance <= 0 && entree * RPM > seuil) ? mord : cmd.gaz > 0.02 ? depart : lisse(r0 * 0.85, seuil, entree * RPM));
    }
    if (this.coupure > 0 || this.rapport === 0 || ((tenu || freine) && !f.electrique)) prise = 0;
    const ecart = this.moteur - entree;
    // Embrayage anti-dribble et contrôle du frein moteur : au rétrogradage ou au lever de pied, le moteur ne bloque pas la roue arrière délestée.
    let relache = 0;
    const retard = Math.max(-this.glisAr, (this.u - this.roueAr * f.rayonArriere) / Math.max(this.u, 3));
    if ((this.abs || this.aides.origine) && this.u > 1.5 && (ecart < 0 || cmd.gaz < 0.05) && !this.burn) relache = cmd.freinAvant + cmd.freinArriere > 0.05 ? lisse(0.03, 0.1, retard) : lisse(0.008, 0.035, retard); // freins lâchés : la roue reprend sa vitesse aussitôt
    prise *= 1 - 0.98 * relache;
    // Couple qui annule l'écart en deux pas : embrayage réellement collé, sans oscillation. `passe` est celui qui traverse un embrayage collé : il pousse la moto sans qu'aucun écart
    // ne se creuse. Sans lui, l'embrayage patinait en permanence aux gaz, comme un coupleur à huile, d'autant plus que la démultiplication est courte.
    const colle = 0.5 / dt / (1 / f.inertieMoteur + (demult * demult) / f.inertieRoueArriere);
    const passe = Math.max(0, (coupleMoteur / f.inertieMoteur + (demult * fxAr * f.rayonArriere) / f.inertieRoueArriere) / (1 / f.inertieMoteur + (0.94 * demult * demult) / f.inertieRoueArriere));
    let tient = f.coupleEmbrayage * prise;
    if (part) {
      // Son propre calculateur remplace l'antipatinage. Deux limites : le pneu arrière, et la poussée qui soulèverait la roue avant.
      const force = Math.min(pousseTenable(this.effortAr, this.chargeAr), (CABRE * this.masse * G * (f.cgArriere - this.lest.recul)) / f.cgHauteur), limite = (force * f.rayonArriere) / (demult * 0.94);
      this.canon.sature = ecart * colle + passe > limite && tient > limite; tient = Math.min(tient, limite);
    }
    const embr = borne(ecart * colle + passe, -tient, tient);
    this.moteur = Math.max(0, this.moteur + ((coupleMoteur - embr) / f.inertieMoteur) * dt);
    // Départ franc : le pilote ouvre d'un coup, levier tiré. Le moteur monte au régime de départ avec tout son couple, sur sa seule inertie ; ni la poignée encore en route ni l'embrayage qui commence à mordre ne le retiennent.
    if (elan > 0) this.moteur += Math.max(0, (elan * (table(f.couple, t) * facAlti * facDegats - freinMoteur * lisse(0, 500, t) - coupleMoteur + embr)) / f.inertieMoteur) * dt;
    // Montée de rapport : la coupure d'allumage cale le moteur sur le rapport suivant. Sans elle, son volant ferait patiner la roue et réveillerait l'antipatinage.
    if (this.coupure > 0 && !this.descend && ecart > 0 && this.rapport > 1 && !vide) this.moteur -= ecart * Math.min(1, dt / 0.025);

    // Rétrogradage : le pilote (ou le calculateur) donne un coup de gaz qui amène le moteur au régime du rapport inférieur. Sans lui, il retombait débrayé et la roue devait le relancer.
    if ((this.aides.embrayageAuto || this.aides.boiteAuto) && !f.electrique && !vide && this.rapport > 0) {
      // Roue arrière qui bloque : le régime tenu est celui de l'allure, pas celui de la roue arrêtée.
      const allure = 0.94 * Math.max(entree, (this.u / f.rayonArriere) * demult), tient = relache > 0.02 && allure * RPM > f.ralenti && allure * RPM < f.rupteur;
      // L'anti-dribble laisse patiner l'embrayage, il ne débraye pas : un filet de gaz garde le moteur dans les tours pendant que la roue délestée se rétablit.
      if (tient) this.moteur += Math.max(0, allure - this.moteur) * Math.min(1, dt / 0.03);
      else if (this.coupure > 0 && this.descend && entree * RPM > f.ralenti) this.moteur += (entree - this.moteur) * Math.min(1, dt / 0.035);
    }

    // Freins, avec antiblocage éventuel
    const [mordAv, mordAr] = this.mordant(cmd.freinAvant, cmd.freinArriere);
    let av = cmd.freinAvant * f.freinAvant * mordAv * this.entretien.frein, ar = cmd.freinArriere * f.freinArriere * mordAr * this.entretien.frein;
    if (this.burn) ar = 0;
    const cabrage = this.tangage - this.penteLong;
    if (this.abs && this.u > 1.5) {
      const h = f.cgHauteur, a = f.empattement - f.cgArriere;
      // Stoppie assisté (poids vers l'avant) : le frein avant est dosé pour tenir l'angle au lieu d'interdire le lever.
      const leve = cmd.poids > STOPPIE ? borne(0.35 - 2.6 * (cabrage + 0.4 * cmd.poids) - 0.9 * this.tangageV, 0, 1)
        : Math.max(borne((-cabrage - 0.075) * 7 - Math.max(-0.5, Math.min(0, this.tangageV + 0.1)) * 0.5, 0, 0.7),
          // L'antiblocage garde un peu de poids sur la roue arrière : c'est ce qui limite une vraie sportive à 1 g environ, pas ses pneus.
          borne((Math.max(0.05, 1 - (FREINAGE_ABS * h) / a) - this.chargeAr / ((this.masse * G * a) / f.empattement)) * 8, 0, 0.6));
      const cAv = borne(1 - (Math.max(0, -this.glisAv - 0.08) * 12 + leve + Math.max(0, this.effortAv.usage - 0.85) * 2.5), 0, 1);
      // Freinage réparti : l'arrière ne reçoit que ce que son appui du moment peut passer au sol, il n'a plus à se bloquer pour qu'on le relâche.
      ar = Math.min(ar, 0.85 * this.solAr.mu * f.pneuArriere.mu * Math.max(0, this.chargeAr) * f.rayonArriere);
      const cAr = borne(1 - (Math.max(0, retard - 0.07) * 12 + Math.max(0, this.effortAr.usage - 0.85) * 2.5), 0, 1);
      this.modAbsAv += borne(cAv - this.modAbsAv, -30 * dt, 7 * dt);
      this.modAbsAr += borne(cAr - this.modAbsAr, -30 * dt, 7 * dt);
      this.absActif = Math.max(cmd.freinAvant * (1 - this.modAbsAv), cmd.freinArriere * (1 - this.modAbsAr));
      av *= this.modAbsAv; ar *= this.modAbsAr;
    } else {
      this.absActif = 0; this.modAbsAv = this.modAbsAr = 1;
      // Sans antiblocage, sur l'angle, un pilote qui sent l'arrière partir lève un peu le pied. Moto droite, la roue bloque si l'on écrase la pédale.
      if (this.aides.equilibre && this.u > 3) { const pied = lisse(0.2, 0.45, Math.abs(this.roulis)); ar = Math.min(ar, melange(ar, 0.8 * this.solAr.mu * f.pneuArriere.mu * Math.max(0, this.chargeAr) * f.rayonArriere, pied)) * (1 - 0.85 * pied * lisse(0.06, 0.16, retard)); }
      // Sans antiblocage, la roue peut bloquer. Mais dès que l'arrière se soulève franchement, un pilote qui tient l'équilibre rend du levier : il ne passe pas par-dessus le guidon.
      if (this.aides.origine && this.aides.equilibre && cmd.poids <= STOPPIE && this.u > 1.5) av *= 1 - borne((-cabrage - 0.09) * 6 - Math.min(0, this.tangageV + 0.15) * 0.7, 0, 0.92);
    }

    // Roue avant serrée contre le moteur après un gros choc : elle frotte de plus en plus avec la vitesse. Presque rien au pas : même la plus petite moto repart toujours.
    av += (this.degats?.roues[0] ?? 0) * 0.14 * lisse(3, 14, this.u) * this.chargeAv * f.rayonAvant;
    this.roueAv = this.roue(this.roueAv, -fxAv * f.rayonAvant, av, f.inertieRoueAvant, dt);
    this.roueAr = this.roue(this.roueAr, embr * demult * 0.94 - fxAr * f.rayonArriere, ar, f.inertieRoueArriere, dt);
  }

  private suivantMieux(t: number) {
    const f = this.fiche, ici = this.demult(this.rapport), apres = this.demult(this.rapport + 1), t2 = (t * apres) / ici;
    return t > f.ralenti + 0.6 * (f.rupteur - f.ralenti) && t2 > f.ralenti + 0.55 * (f.rupteur - f.ralenti) && table(f.couple, t2) * apres > table(f.couple, t) * ici * 1.02;
  }

  /** Cabrage où le centre de gravité passe à la verticale du pneu arrière : au-delà, la moto part en arrière. */
  get pointEquilibre() { return Math.atan2(this.fiche.cgArriere, this.fiche.cgHauteur); }
  /** Régime où l'embrayage patine au départ, gaz ouverts : le plus bas qui donne presque tout le couple. */
  private regimeDepart: number;
  /** Départ arrêté en cours : le pilote dose encore l'embrayage. */
  private demarre = true;
  /** Régime de départ déjà atteint depuis que la poignée est ouverte. */
  private lance = false;
  /** Poignée au pas précédent : ouverte d'un coup, c'est un départ franc. */
  private gazAvant = 0;
  /** Tangage (rad) où l'anticabrage commence à retenir le moteur. */
  private cabrageLimite: number;
  /** Puissance rapportée au poids, de 0 (125) à 1 (hypersport). */
  private get nerf() { const f = this.fiche; return borne((Math.max(...f.couple.map(([t, c]) => t * c)) / 9550 / (f.masse + f.pilote) - 0.04) / 0.4, 0, 1); }

  private roue(w: number, couple: number, frein: number, inertie: number, dt: number) {
    const libre = w + (couple / inertie) * dt, max = (frein / inertie) * dt;
    return Math.abs(libre) <= max ? 0 : libre - Math.sign(libre) * max;
  }

  private chauffer(dt: number, gAv: number, lAv: number, gAr: number, lAr: number) {
    const un = (t: number, e: Effort, g: number, l: number, charge: number) => {
      const puissance = Math.abs(e.fx * g) + Math.abs(e.fy * l) + 0.006 * charge * this.vitesse;
      return t + (puissance / 2600 - (t - 20) * (0.0035 + 0.00022 * this.vitesse)) * dt;
    };
    this.tempAv = Math.min(150, un(this.tempAv, this.effortAv, gAv, lAv, this.chargeAv));
    this.tempAr = Math.min(150, un(this.tempAr, this.effortAr, gAr, lAr, this.chargeAr));
  }

  /** Après la chute : la moto glisse sur le flanc jusqu'à l'arrêt. */
  private glisserAuSol(dt: number) {
    this.tempsChute += dt;
    const sc = Math.sin(this.cap), cc = Math.cos(this.cap);
    const vit = this.vitesse;
    const frein = Math.min(vit, (0.45 + this.solAr.roulement) * G * dt);
    if (vit > 1e-6) { this.u -= (this.u / vit) * frein; this.v -= (this.v / vit) * frein; }
    this.x += (this.u * sc + this.v * cc) * dt; this.z += (-this.u * cc + this.v * sc) * dt;
    // Le cap tourne sans changer la trajectoire.
    this.lacet *= Math.exp(-1.5 * dt);
    const d = this.lacet * dt, u = this.u;
    this.cap += d; this.u = u * Math.cos(d) + this.v * Math.sin(d); this.v = this.v * Math.cos(d) - u * Math.sin(d);
    const flanc = 1.42 * (this.roulis >= 0 ? 1 : -1) - this.devers;
    this.roulisV += ((flanc - this.roulis) * 60 - this.roulisV * 14) * dt; this.roulis += this.roulisV * dt;
    this.tangage += (this.penteLong - this.tangage) * 6 * dt;
    const sol = (this.solAv.hauteur + this.solAr.hauteur) / 2 + this.fiche.cgHauteur;
    if (this.y > sol) { this.vy -= G * dt; this.y = Math.max(sol, this.y + this.vy * dt); }
    else { this.y = sol; this.vy = 0; }
    this.roueAv *= Math.exp(-0.7 * dt); this.roueAr *= Math.exp(-0.9 * dt);
    this.moteur += (this.fiche.ralenti / RPM - this.moteur) * 2 * dt;
    this.effortAv = this.effortAr = EFFORT_NUL; this.antiCabrage = 0;
    this.absActif = this.tcActif = this.accelLat = 0; this.frottement = vit > 0.5 ? 0.2 : 0;
    this.accelLong = 0;
  }
}
