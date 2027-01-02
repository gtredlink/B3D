// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Moteur audio temps réel :
 * - Synthèse physique de combustion 4 temps en AudioWorklet (vrais calages d'allumage, pot, rupteur, pétarades)
 * - Une voix par architecture (mono, twins, 3, 4, 5, 6, 8, 10, 12 et 16 cylindres, diesel, électrique), déclinée pour chaque modèle
 * - Turbo + dump valve ("psshhh"), crissement de pneus double-bande, gravier/herbe, roulement, vent, chocs, pompe
 */
import { DEGAGE, Echo, type Lieu } from "./audio/echo.ts";
import { BruitGravier } from "./audio/gravier.ts";
import { BruitsUsure, type Fatigue, releverAllure, SANS_BRUIT } from "./audio/usure.ts";
import { voixElectrique } from "./audio/electrique.ts";
import { BattementAbs, bruitFrein } from "./audio/freinage.ts";
import { type RoleSirene, Sirene } from "./audio/sirene.ts";
import { Talon } from "./audio/talon.ts";
import { filtreHabitacle, isolation } from "./audio/habitacle.ts";
import { siffleTurbo, errance, souffleTurbo, voixTurbo } from "./audio/voix.ts";
import { Enchainement } from "./audio/enchainement.ts";
import { lireCoupures, noterCoupures, reserveSon, trousDe } from "./audio/coupures.ts";
import { VoixVoisins, type Oreille, type Voisin } from "./audio/voisins.ts";
import { decrirePassage, synthetiserPassage, type Passage } from "./audio/passage.ts";
import { aShifter } from "./petarades.ts";
import type { MatiereKart } from "./audio/chocKart.ts";
import { intensiteChoc, synthetiserRaclement, type MatiereChoc } from "./audio/froissement.ts";
import { cleChoc, fabriquerBruit, plusProche, ReserveChocs } from "./audio/reserveChocs.ts";
import type { StyleImpact } from "./audio/impact.ts";
import { CODE_WORKLET, presence, profilPourVehicule, type FicheSonore, type ProfilMoteur } from "./audio/moteurDsp.ts";
import { borne, lisse } from "./physique/maths.ts";
import type { Vehicule } from "./physique/vehicule.ts";

/** Options d'un bruit de choc : matière, glissement et éventuel tintement de verre. */
export interface OptionsChoc {
  matiere?: MatiereChoc | MatiereKart;
  glisse?: number;
  verre?: boolean;
}

const MAX_VOIX_CHOCS = 6;

/** Dépassement admis avant la saturation du moteur. */
const MARGE_SAT = 5;

/** Courbe de saturation douce des détonations. */
const SATURATION = Float32Array.from({ length: 513 }, (_, i) => Math.tanh((i / 256 - 1) * 2.2));

/** Moteur d'hybride entraîné sans essence (position B, batterie pleine en descente) : il n'explose rien, on l'entend à peine. */
const ENTRAINE = 0.28;
export class Son {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  /** Téléphone ou tablette : moins de moteurs voisins à la fois. */ tactile = false;
  muet = false;
  volume = 0.75;
  /** Haut-parleur de téléphone : rien sous 500 Hz environ. */
  petitHp = false;

  private ctx?: AudioContext;
  private sortie!: GainNode;
  private worklet?: AudioWorkletNode;
  private workletPret = false;
  private voisins?: VoixVoisins; private entendus: readonly Voisin[] = []; private oreille: Oreille | null = null; private voixVoulues = 0;
  /** Moteurs des véhicules proches, chacun avec la voix de son modèle. `voix` : combien à la fois, au plus. */
  entourer(l: readonly Voisin[], o: Oreille, voix: number) { this.entendus = l; this.oreille = o; this.voixVoulues = voix; }
  private fallbackOscs: { o: OscillatorNode; g: GainNode; r: number }[] = [];

  private moteurGain!: GainNode;
  private filtreBody!: BiquadFilterNode;
  private filtreBark!: BiquadFilterNode;
  private filtreLP!: BiquadFilterNode;

  private turboOsc!: OscillatorNode;
  private turboGain!: GainNode;
  /** Vue intérieure : dans la voiture, le souffle et le sifflement du turbo ressortent davantage. */
  interieur = false;
  /** Façades ou parois autour de celui qui écoute. */
  lieu: Lieu = DEGAGE;
  echo: Echo | null = null;
  /** Tout ce qui vient du dehors ou de la mécanique ; en vue intérieure, la carrosserie en retient une part. Alertes, sifflement du turbo et freins passent à côté. */
  private dehors!: BiquadFilterNode; private aigus!: BiquadFilterNode; private caisse!: BiquadFilterNode; private isole!: GainNode; private isolement = 0; private ficheIso: unknown = null;
  private turboAigu!: OscillatorNode;
  private turboAiguGain!: GainNode;
  private dernierTurbo = 0;
  /** Fiche dont la force du turbo a été lue : elle change avec le véhicule ou sa motorisation. */
  private ficheTurbo: unknown = null; private voixTurbo = 1;
  /** Une décharge par lever de pied : réarmée en remettant les gaz. */
  private turboArme = false;
  private turboAir!: GainNode;
  private turboAirF!: BiquadFilterNode;
  private compOsc!: OscillatorNode;
  private compGain!: GainNode;

  private vent!: GainNode;
  private ventF!: BiquadFilterNode;
  private roul!: GainNode;
  private roulF!: BiquadFilterNode;
  private gravier!: GainNode; private cailloux?: BruitGravier;
  private pneu!: GainNode; private plainte!: GainNode; private plainteF!: BiquadFilterNode;
  private pneuF1!: BiquadFilterNode;
  private pneuF2!: BiquadFilterNode;
  private antiblocage?: BattementAbs;
  private usure?: BruitsUsure; private rouleDepuis = 0;
  /** Bruits de fatigue du véhicule conduit (`audio/usure.ts`). */
  fatigue: Fatigue = SANS_BRUIT;
  private autre!: GainNode; private autreTon!: BiquadFilterNode;
  private avertisseur!: GainNode;
  private deuxTons?: Sirene;
  /** Deux-tons du véhicule de secours conduit ; null : coupé. */
  sirene: RoleSirene | null = null; sireneForce = 1;
  private pompeGain!: GainNode;
  /** Charge du moteur d'une hybride, lissée : il monte en voix sans marche. */
  private chargeDouce = 0;
  private readonly talon = new Talon();
  private retenue = 0; private enchaine = new Enchainement();
  private veGain!: GainNode;
  private veOsc!: OscillatorNode; private veOsc2!: OscillatorNode; private veGain2!: GainNode;
  private bruitBuf!: AudioBuffer;
  private forceChoc = 0;
  private voixChocs = 0;
  private impacts = new Map<string, AudioBuffer[]>();
  private reserve: ReserveChocs | null = null;
  private racleMetalGain?: GainNode;
  private racleMetalSrc?: AudioBufferSourceNode;
  private racleMetalF?: BiquadFilterNode;
  private racleSolGain?: GainNode;
  private racleSolSrc?: AudioBufferSourceNode;
  private racleSolF?: BiquadFilterNode;

  private vehiculeActif = "";
  private profilActif: ProfilMoteur | null = null;
  private dernierRapport = 1;
  private dernierTours = 0;
  private dernierTemps = 0;
  private dernierChoc = 0;

  demarrer() {
    if (this.ctx) { void this.ctx.resume(); return; }
    // La plus petite réserve de son se vide dès que le processeur est pris, sur téléphone comme sur ordinateur au chargement d'une carte : le son se coupe. Quelques centièmes de plus ne s'entendent pas. Mesure : .reprise/essai-coupures.mjs.
    const c = (this.ctx = new AudioContext({ latencyHint: reserveSon(lireCoupures()) }));
    this.reserve = new ReserveChocs(c.sampleRate, (cle, p) => this.ranger(cle, p));
    this.sortie = c.createGain();
    this.sortie.gain.value = 0;
    this.dehors = c.createBiquadFilter(); this.dehors.type = "lowpass"; this.dehors.frequency.value = 18000; this.dehors.Q.value = 0.5;
    this.aigus = c.createBiquadFilter(); this.aigus.type = "highshelf"; this.aigus.frequency.value = 1500; this.aigus.gain.value = 0; this.isole = c.createGain();
    this.caisse = c.createBiquadFilter(); this.caisse.type = "peaking"; this.caisse.frequency.value = 125; this.caisse.Q.value = 0.7; this.caisse.gain.value = 0;
    this.dehors.connect(this.aigus).connect(this.caisse).connect(this.isole).connect(this.sortie);
    this.echo = new Echo(c, this.dehors, this.aigus);
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    comp.attack.value = 0.015; // plus court, il suivrait la forme de l'onde grave et la salirait
    // Butée douce : moteur, vent et choc ensemble dépassent la pleine échelle, que la carte son couperait net.
    const butee = c.createWaveShaper(), demi = c.createGain(); butee.oversample = "2x";
    butee.curve = Float32Array.from({ length: 4097 }, (_, i) => { const x = (i / 2048 - 1) * 2, m = Math.abs(x); return m < 0.7 ? x : Math.sign(x) * (0.7 + 0.27 * Math.tanh((m - 0.7) / 0.27)); });
    // Volume général : x1,65 pour les casques peu sensibles. Le limiteur retient les scènes chargées avant la butée. Mesure : .reprise/volume.mjs.
    const ampli = c.createGain(), limite = c.createDynamicsCompressor(); ampli.gain.value = 1.7; demi.gain.value = 0.395;
    limite.threshold.value = -4; limite.knee.value = 3; limite.ratio.value = 20; limite.attack.value = 0.004; limite.release.value = 0.2;
    this.sortie.connect(comp).connect(ampli).connect(limite).connect(demi).connect(butee).connect(c.destination);

    // Chaîne moteur : [worklet ou fallback] -> Body -> Bark -> LowPass -> Sat -> Gain -> Sortie
    this.filtreBody = c.createBiquadFilter();
    this.filtreBody.type = "peaking";
    this.filtreBody.Q.value = 1.6;

    this.filtreBark = c.createBiquadFilter();
    this.filtreBark.type = "peaking";
    this.filtreBark.Q.value = 1.9;

    this.filtreLP = c.createBiquadFilter();
    this.filtreLP.type = "lowpass";
    this.filtreLP.Q.value = 1.1;

    // La courbe ne connaît que -1 à 1 et coupe net au-delà : on réduit d'abord le signal, que les filtres poussent bien plus haut à pleine charge.
    const marge = c.createGain(); marge.gain.value = 1 / MARGE_SAT;
    const sat = c.createWaveShaper(); sat.oversample = "2x";
    sat.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i / 1024 - 1) * 1.15 * MARGE_SAT));

    this.moteurGain = c.createGain();
    this.moteurGain.gain.value = 0.65;
    // Assise grave, puis deux échos très courts, un par oreille : la voix reste au centre, l'espace s'ouvre autour.
    const assise = c.createBiquadFilter(); assise.type = "lowshelf"; assise.frequency.value = 120; assise.gain.value = 4.5;
    this.filtreBody.connect(this.filtreBark).connect(this.filtreLP).connect(marge).connect(sat).connect(assise).connect(this.moteurGain).connect(this.dehors);
    for (const [cote, retard, niveau] of [[-1, 0.013, 0.3], [1, 0.019, 0.28], [-1, 0.047, 0.13], [1, 0.061, 0.12]] as const) {
      const d = c.createDelay(0.1), h = c.createBiquadFilter(), g = c.createGain(), pan = c.createStereoPanner();
      // Les graves restent au centre : en mono, sur un téléphone, rien ne s'annule.
      d.delayTime.value = retard; h.type = "bandpass"; h.frequency.value = 650; h.Q.value = 0.45; g.gain.value = niveau; pan.pan.value = cote * 0.85;
      this.moteurGain.connect(d).connect(h).connect(g).connect(pan).connect(this.dehors);
    }

    // Chargement du processeur AudioWorklet via Blob URL autonome
    if (c.audioWorklet) {
      const blob = new Blob([CODE_WORKLET], { type: "application/javascript" });
      const url = URL.createObjectURL(blob);
      c.audioWorklet.addModule(url)
        .then(() => {
          URL.revokeObjectURL(url);
          const node = new AudioWorkletNode(c, "b3d-moteur", { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1] });
          node.connect(this.filtreBody);
          this.worklet = node;
          this.workletPret = true; this.voisins = new VoixVoisins(c, this.dehors);
          if (this.profilActif) node.port.postMessage({ type: "profil", profil: this.profilActif });
        })
        .catch(() => {
          URL.revokeObjectURL(url);
          this.creerFallback(c);
        });
    } else {
      this.creerFallback(c);
    }

    // Sifflement de turbo + sifflement mécanique de compresseur
    this.turboOsc = c.createOscillator();
    this.turboOsc.type = "sine";
    this.turboOsc.frequency.value = 2100;
    this.turboGain = c.createGain();
    this.turboGain.gain.value = 0;
    this.turboOsc.connect(this.turboGain).connect(this.sortie);
    this.turboOsc.start();
    // Gros turbos : un filet d'aigu posé sur le sifflement, à peine audible seul.
    this.turboAigu = c.createOscillator(); this.turboAigu.type = "sine"; this.turboAiguGain = c.createGain(); this.turboAiguGain.gain.value = 0;
    this.turboAigu.connect(this.turboAiguGain).connect(this.sortie); this.turboAigu.start();

    this.compOsc = c.createOscillator();
    this.compOsc.type = "triangle";
    this.compOsc.frequency.value = 1200;
    const compF = c.createBiquadFilter();
    compF.type = "bandpass";
    compF.frequency.value = 2200;
    compF.Q.value = 1.4;
    this.compGain = c.createGain();
    this.compGain.gain.value = 0;
    this.compOsc.connect(compF).connect(this.compGain).connect(this.sortie);
    this.compOsc.start();

    // Buffer de bruit réutilisé (vent, pneus, gravier, roulement, dump valve, chocs)
    const b = (this.bruitBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate));
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const bruit = () => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.start(); return s; };

    // Souffle d'admission des gros turbos : l'air aspiré, sous le sifflement
    this.turboAir = c.createGain(); this.turboAir.gain.value = 0;
    this.turboAirF = c.createBiquadFilter(); this.turboAirF.type = "bandpass"; this.turboAirF.Q.value = 2.2;
    bruit().connect(this.turboAirF).connect(this.turboAir).connect(this.dehors);

    // Vent
    this.vent = c.createGain(); this.vent.gain.value = 0;
    this.ventF = c.createBiquadFilter(); this.ventF.type = "bandpass"; this.ventF.Q.value = 0.5;
    bruit().connect(this.ventF).connect(this.vent).connect(this.dehors);

    // Roulement bitume continu
    this.roul = c.createGain(); this.roul.gain.value = 0;
    this.roulF = c.createBiquadFilter(); this.roulF.type = "lowpass"; this.roulF.frequency.value = 180;
    bruit().connect(this.roulF).connect(this.roul).connect(this.dehors);

    // Gravier / herbe
    this.gravier = c.createGain(); this.gravier.gain.value = 0;
    const gf = c.createBiquadFilter(); gf.type = "bandpass"; gf.frequency.value = 620; gf.Q.value = 0.9;
    bruit().connect(gf).connect(this.gravier).connect(this.dehors);
    this.cailloux = new BruitGravier(c, this.dehors);

    // Crissement de pneus double bande (son beaucoup plus organique)
    this.pneu = c.createGain(); this.pneu.gain.value = 0;
    this.pneuF1 = c.createBiquadFilter(); this.pneuF1.type = "bandpass"; this.pneuF1.frequency.value = 940; this.pneuF1.Q.value = 5.5;
    this.pneuF2 = c.createBiquadFilter(); this.pneuF2.type = "bandpass"; this.pneuF2.frequency.value = 1620; this.pneuF2.Q.value = 7;
    const pSrc = bruit();
    pSrc.connect(this.pneuF1).connect(this.pneu);
    pSrc.connect(this.pneuF2).connect(this.pneu);
    this.pneu.connect(this.dehors);
    // Plainte grave avant la perte d'adhérence : elle monte par les suspensions et la colonne, on l'entend donc aussi bien assis dedans.
    this.plainte = c.createGain(); this.plainte.gain.value = 0; this.plainteF = c.createBiquadFilter(); this.plainteF.type = "bandpass"; this.plainteF.frequency.value = 380; this.plainteF.Q.value = 9;
    const plainteBas = c.createBiquadFilter(); plainteBas.type = "bandpass"; plainteBas.frequency.value = 170; plainteBas.Q.value = 4;
    pSrc.connect(this.plainteF).connect(this.plainte); pSrc.connect(plainteBas).connect(this.plainte); this.plainte.connect(this.sortie);
    this.antiblocage = new BattementAbs(c, bruit, this.sortie);
    this.usure = new BruitsUsure(c, bruit, this.dehors, this.sortie, (moto) => this.bruitDe(moto ? "cloc:1" : "cloc:0"));

    // Circulation voisine + klaxon
    this.autre = c.createGain(); this.autre.gain.value = 0;
    const a = this.autreTon = c.createBiquadFilter(); a.type = "lowpass"; a.frequency.value = 380;
    bruit().connect(a).connect(this.autre).connect(this.dehors);

    this.avertisseur = c.createGain(); this.avertisseur.gain.value = 0;
    const k = c.createBiquadFilter(); k.type = "lowpass"; k.frequency.value = 1800;
    k.connect(this.avertisseur).connect(this.dehors);
    this.deuxTons = new Sirene(c, this.dehors);
    for (const hz of [415, 523]) { const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.value = hz; o.connect(k); o.start(); }

    // Pompe carburant
    this.pompeGain = c.createGain(); this.pompeGain.gain.value = 0;
    const pf = c.createBiquadFilter(); pf.type = "lowpass"; pf.frequency.value = 260;
    const po = c.createOscillator(); po.type = "triangle"; po.frequency.value = 112;
    po.connect(pf).connect(this.pompeGain).connect(this.dehors); po.start();

    // Hybride : note grave du moteur électrique et sa quinte, légères mais audibles
    this.veGain2 = c.createGain(); this.veGain2.gain.value = 0; this.veOsc2 = c.createOscillator(); this.veOsc2.type = "sine"; this.veOsc2.frequency.value = 180; this.veOsc2.connect(this.veGain2).connect(this.dehors); this.veOsc2.start();
    this.veGain = c.createGain(); this.veGain.gain.value = 0;
    this.veOsc = c.createOscillator(); this.veOsc.type = "sine"; this.veOsc.frequency.value = 160;
    this.veOsc.connect(this.veGain).connect(this.dehors); this.veOsc.start();

    // Raclements continus (barrière métallique et bitume/tonneau), bouclés et pilotés par la vitesse.
    const creerBoucleRacle = (matiere: "metal" | "sol", graine: number, freq: number) => {
      const donnees = synthetiserRaclement(c.sampleRate, matiere, graine, 1.6);
      const buf = c.createBuffer(1, donnees.length, c.sampleRate);
      buf.copyToChannel(donnees, 0);
      const src = c.createBufferSource(); src.buffer = buf; src.loop = true; src.start();
      const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = freq; f.Q.value = 0.7;
      const g = c.createGain(); g.gain.value = 0;
      src.connect(f).connect(g).connect(this.sortie);
      return { src, f, g };
    };
    const rM = creerBoucleRacle("metal", 1, 2400);
    this.racleMetalSrc = rM.src; this.racleMetalF = rM.f; this.racleMetalGain = rM.g;
    const rS = creerBoucleRacle("sol", 2, 1800);
    this.racleSolSrc = rS.src; this.racleSolF = rS.f; this.racleSolGain = rS.g;

    this.dernierTemps = c.currentTime;
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && this.ctx) { this.sortie.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02); this.coupuresRepere = true; }
    });
  }

  private creerFallback(c: AudioContext) {
    for (const [r, g] of [[0.5, 0.3], [1, 0.5], [2, 0.2]] as const) {
      const o = c.createOscillator(), n = c.createGain();
      o.type = "sawtooth"; n.gain.value = g;
      o.connect(n).connect(this.filtreBody); o.start();
      this.fallbackOscs.push({ o, g: n, r });
    }
  }

  private dumpValve(intensite: number, voix = 1) {
    if (!this.ctx || this.muet || intensite < 0.25) return;
    if (voix >= 2) { this.turboHoquet(intensite, voix); return; }
    const c = this.ctx, t = c.currentTime;
    const s = c.createBufferSource();
    s.buffer = this.bruitBuf;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 2.6;
    f.frequency.setValueAtTime(2500 + intensite * 900, t);
    f.frequency.exponentialRampToValueAtTime(750, t + 0.22);
    const g = c.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.018 * intensite * siffleTurbo(voix) / voix ** 0.9, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    s.connect(f).connect(g).connect(this.sortie);
    s.start(t); s.stop(t + 0.26);
  }

  /** Gros turbo sans soupape de décharge : l'air refoule à travers les roues, « tchou-tchou-tchou » grave et de plus en plus lent. */
  private turboHoquet(intensite: number, voix: number) {
    const c = this.ctx!, t0 = c.currentTime + 0.01, nb = 4 + Math.round(intensite * 3);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.bruitBuf; f.type = "bandpass"; f.Q.value = 1.3;
    f.frequency.setValueAtTime(1500, t0); g.gain.setValueAtTime(0.0001, t0);
    let t = t0;
    for (let k = 0; k < nb; k++) {
      const pas = 0.042 + k * 0.005, fort = 0.35 * voix * intensite * 0.8 ** k;
      g.gain.linearRampToValueAtTime(fort, t + 0.009); g.gain.exponentialRampToValueAtTime(fort * 0.06, t + pas); t += pas;
    }
    f.frequency.exponentialRampToValueAtTime(620, t); g.gain.linearRampToValueAtTime(0, t + 0.03);
    s.connect(f).connect(g).connect(this.sortie); s.start(t0, Math.random()); s.stop(t + 0.04);
  }

  /**
   * Détonation dans l'échappement au lever de pied : un claquement très bref, puis le corps bas-médium de la ligne qui résonne et un coup grave.
   * Écoutée face au refoulement des turbos, elle doit dominer ce souffle sans dépasser le moteur en charge.
   */
  petarade(force: number, volume = 1) {
    if (!this.ctx || this.muet || force <= 0) return;
    const c = this.ctx, t = c.currentTime + 0.004, h = 0.82 + Math.random() * 0.36, n = 0.2 + 0.5 * force, duree = 0.07 + 0.07 * force;
    // Saturation douce : elle donne le grain d'une explosion ; un coup trop accordé sonnerait comme un tambour.
    const sat = c.createWaveShaper(), sortie = c.createGain(); sat.curve = SATURATION; sortie.gain.value = (0.62 * n + 0.1) * volume; sat.connect(sortie).connect(this.dehors);
    const coup = (t0: number, fort: number, longueur: number) => {
      const s = c.createBufferSource(); s.buffer = this.bruitBuf;
      const voie = (type: BiquadFilterType, freq: number, q: number, gain: number, fin: number) => {
        const f = c.createBiquadFilter(), g = c.createGain(); f.type = type; f.Q.value = q; f.frequency.value = freq * h;
        g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(gain * fort, t0 + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t0 + fin); s.connect(f).connect(g).connect(sat);
      };
      voie("lowpass", 1700, 0.5, 1.7, longueur * 0.4); voie("bandpass", 380, 0.8, 5, longueur); voie("bandpass", 140, 0.9, 12, longueur * 1.35);
      s.start(t0, Math.random()); s.stop(t0 + longueur * 1.35 + 0.01);
    };
    coup(t, 0.75 + Math.random() * 0.5, duree);
    // La flamme se propage dans la ligne : une réplique plus faible suit souvent, à quelques millièmes.
    if (Math.random() < 0.6) coup(t + 0.014 + Math.random() * 0.022, 0.55, duree * 0.7);
  }

  /** Rapport monté gaz ouverts : bouffées graves de la ligne d'origine, moteur retenu le temps de la coupure (`audio/passage.ts`). */
  private passer(p: Passage, volume = 1) {
    const { duree, force } = decrirePassage(p); this.retenue = duree;
    if (!this.ctx || this.muet || force <= 0) return;
    const c = this.ctx, d = synthetiserPassage(c.sampleRate, p), b = c.createBuffer(1, d.length, c.sampleRate), s = c.createBufferSource(), g = c.createGain();
    b.copyToChannel(d, 0); s.buffer = b; g.gain.value = 0.8 * volume; s.connect(g).connect(this.dehors); s.onended = () => g.disconnect(); s.start();
  }

  private ranger(cle: string, paires: readonly (readonly [Float32Array, Float32Array])[]) { const l = paires.map(([a, b]) => this.creerTamponStereo(this.ctx!, a, b)); this.impacts.set(cle, l); return l; }
  /** Chute dans l'eau. `gros` : un véhicule, sinon une pièce. */
  plouf(gros: boolean, volume = 1) {
    const c = this.ctx, l = c && !this.muet ? this.bruitDe(gros ? "plouf:1" : "plouf:0") : null; if (!c || !l?.length || volume < 0.03) return;
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = l[Math.floor(Math.random() * l.length)]; g.gain.value = (gros ? 0.7 : 0.4) * Math.min(1, volume); s.connect(g).connect(this.sortie); s.onended = () => g.disconnect(); s.start();
  }
  /** Airbags qui partent : plus fort de l'intérieur, où tout se passe à un mètre. */
  airbag(interieur: boolean) {
    const c = this.ctx, l = c && !this.muet ? this.bruitDe("airbag") : null; if (!c || !l?.length) return;
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = l[Math.floor(Math.random() * l.length)]; g.gain.value = interieur ? 0.95 : 0.6; s.connect(g).connect(this.sortie); s.onended = () => g.disconnect(); s.start();
  }
  /** Pneu qui éclate. */
  eclater() {
    const c = this.ctx, l = c && !this.muet ? this.bruitDe("eclate") : null; if (!c || !l?.length) return;
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = l[Math.floor(Math.random() * l.length)]; g.gain.value = 0.7; s.connect(g).connect(this.sortie); s.onended = () => g.disconnect(); s.start();
  }
  /** Coup de feu d'un barrage de police : le même éclat, plus sec et plus bref. `force` de 0 à 1 selon la distance. */
  tir(force: number) {
    const c = this.ctx, l = c && !this.muet && force > 0 ? this.bruitDe("eclate") : null; if (!c || !l?.length) return;
    const s = c.createBufferSource(), g = c.createGain(), t = c.currentTime; s.buffer = l[Math.floor(Math.random() * l.length)]; s.playbackRate.value = 1.5; g.gain.setValueAtTime(0.5 * force, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22); s.connect(g).connect(this.sortie); s.onended = () => g.disconnect(); s.start(); s.stop(t + 0.24);
  }
  /** Variantes d'un bruit. Pas encore prêt : le plus proche joue à sa place et le bon passe en tête de la file ; sans second fil, il est calculé sur place. */
  private bruitDe(cle: string): AudioBuffer[] | null {
    const pret = this.impacts.get(cle); if (pret) return pret;
    if (!this.reserve?.vivant) return this.ranger(cle, fabriquerBruit(this.ctx!.sampleRate, cle));
    this.reserve.presser(cle); const k = plusProche(cle, this.impacts.keys()); return k ? this.impacts.get(k)! : null;
  }
  private creerTamponStereo(c: AudioContext, l: Float32Array, r: Float32Array): AudioBuffer {
    const b = c.createBuffer(2, l.length, c.sampleRate);
    const gl = b.getChannelData(0), gr = b.getChannelData(1);
    for (let i = 0; i < l.length; i++) {
      const mid = (l[i] + r[i]) * 0.5, side = (l[i] - r[i]) * 0.2;
      gl[i] = mid + side; gr[i] = mid - side;
    }
    return b;
  }

  /** Alerte de collision : trois notes brèves et rondes, assez graves pour ne pas percer les oreilles. */
  alerter() {
    if (!this.ctx || this.muet) return;
    const c = this.ctx, t = c.currentTime, g = c.createGain(), o = c.createOscillator(), h = c.createOscillator(), n = c.createGain();
    g.gain.value = 0; o.type = h.type = "sine"; o.frequency.value = 740; h.frequency.value = 1110; n.gain.value = 0.3; o.connect(g); h.connect(n).connect(g); g.connect(this.sortie);
    for (let k = 0; k < 3; k++) { const d = t + 0.01 + k * 0.17; g.gain.setTargetAtTime(0.16, d, 0.008); g.gain.setTargetAtTime(0, d + 0.09, 0.015); }
    o.onended = () => g.disconnect(); o.start(t); h.start(t); o.stop(t + 0.7); h.stop(t + 0.7);
  }
  /** Boîtier d'alerte : deux notes douces, bien moins pressantes que l'alerte de collision. */
  signaler() {
    if (!this.ctx || this.muet) return;
    const c = this.ctx, t = c.currentTime, g = c.createGain(), o = c.createOscillator(); g.gain.value = 0; o.type = "sine"; o.connect(g).connect(this.sortie);
    [523, 659].forEach((f, k) => { const d = t + 0.01 + k * 0.16; o.frequency.setValueAtTime(f, d); g.gain.setTargetAtTime(0.11, d, 0.012); g.gain.setTargetAtTime(0, d + 0.1, 0.03); });
    o.onended = () => g.disconnect(); o.start(t); o.stop(t + 0.7);
  }
  choc(intensite: number, opt: StyleImpact | OptionsChoc = "choc") {
    if (!this.ctx || this.muet || intensite < 0.5 || this.voixChocs >= MAX_VOIX_CHOCS) return;
    const now = performance.now();
    // Un choc qui frotte ou rebondit ne relance pas le bruit en rafale, sauf s'il est nettement plus fort.
    const matiere: MatiereChoc | MatiereKart = typeof opt === "string"
      ? (opt === "choc" ? "voiture" : opt)
      : (opt.matiere ?? "voiture");
    // Après un gros choc, la caisse retombe et rebondit : ces petits coups se noient dans le premier. Rejoués un par un, ils font la crécelle.
    const ecart = now - this.dernierChoc, reste = this.forceChoc * Math.exp(-ecart / 900), sol = matiere === "sol";
    if (ecart < (intensite > reste * 1.4 ? (sol ? 220 : 85) : reste > 3.2 ? 320 : sol ? 420 : 180) || (sol && intensite < reste * 0.6)) return;
    this.dernierChoc = now; this.forceChoc = Math.max(intensite, reste);
    const glisse = typeof opt === "string" ? 0 : borne(opt.glisse ?? 0, 0, 1);
    const verre = typeof opt === "string" ? false : Boolean(opt.verre);
    const palier = intensite > 12 ? 2 : intensite > 4 ? 1 : 0;
    const c = this.ctx, variantes = this.bruitDe(cleChoc(matiere, palier, verre, glisse > 0.2)); if (!variantes) return;
    const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter();
    s.buffer = variantes[Math.floor(Math.random() * variantes.length)];
    // Légère variation naturelle sans alourdir en tambour.
    s.playbackRate.value = (1.03 - borne(intensite / 80, 0, 0.12)) * (0.96 + Math.random() * 0.08);
    f.type = "lowpass"; f.frequency.value = 3400 + borne(intensite / 20, 0, 1) * 1100;
    // Calé pour rester à <= +6 dB au-dessus du moteur en charge et garder les autres sons lisibles.
    g.gain.value = borne(0.2 + intensiteChoc(intensite) * 0.52, 0.2, 0.72) * (matiere === "eraflure" ? 0.7 : 1);
    this.voixChocs++;
    s.onended = () => { this.voixChocs = Math.max(0, this.voixChocs - 1); };
    s.connect(f).connect(g).connect(this.dehors); s.start();
  }

  private derniereBordure = -1e9;
  /** Roue qui monte une bordure : un « boum » étouffé par la gomme et la suspension, sans rien d'aigu. */
  bordure(montee: number) {
    const c = this.ctx, now = performance.now(); if (!c || this.muet || now - this.derniereBordure < 90) return;
    const l = this.bruitDe(cleChoc("sol", 0, false, false)); if (!l) return; this.derniereBordure = now;
    const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), f2 = c.createBiquadFilter();
    s.buffer = l[Math.floor(Math.random() * l.length)]; s.playbackRate.value = 0.72 + Math.random() * 0.08;
    f.type = f2.type = "lowpass"; f.frequency.value = f2.frequency.value = 260 + 200 * borne(montee / 10, 0, 1);
    g.gain.value = 0.14 + 0.24 * borne(montee / 10, 0, 1);
    s.onended = () => g.disconnect(); s.connect(f).connect(f2).connect(g).connect(this.dehors); s.start();
  }

  /** Petit tintement d'éclats de verre isolé (éclatement d'une vitre). */
  verre(intensite = 0.6) {
    if (!this.ctx || this.muet || this.voixChocs >= MAX_VOIX_CHOCS) return;
    const c = this.ctx;
    const verres = this.bruitDe("verre"); if (!verres) return;
    const s = c.createBufferSource(), g = c.createGain();
    s.buffer = verres[Math.floor(Math.random() * verres.length)];
    s.playbackRate.value = 0.94 + Math.random() * 0.14;
    g.gain.value = borne(0.14 + intensite * 0.14, 0.14, 0.28);
    this.voixChocs++;
    s.onended = () => { this.voixChocs = Math.max(0, this.voixChocs - 1); };
    s.connect(g).connect(this.dehors); s.start();
  }

  /** Frottement continu le long d'une barrière (metal=true) ou au sol (metal=false). S'arrête net dès que actif=false. */
  racler(vitesse: number, actif: boolean, metal = true) {
    if (!this.ctx || !this.racleMetalGain || !this.racleSolGain || !this.racleMetalSrc || !this.racleSolSrc || !this.racleMetalF || !this.racleSolF) return;
    const t = this.ctx.currentTime;
    const ok = actif && !this.muet && !document.hidden && vitesse > 0.8;
    const u = ok ? borne(vitesse / 25, 0, 1) : 0;
    const vM = ok && metal ? u * 0.26 : 0;
    const vS = ok && !metal ? u * 0.24 : 0;
    this.racleMetalGain.gain.setTargetAtTime(vM, t, vM > 0 ? 0.025 : 0.014);
    this.racleSolGain.gain.setTargetAtTime(vS, t, vS > 0 ? 0.025 : 0.014);
    if (ok) {
      const rate = 0.78 + borne(vitesse / 30, 0, 0.62);
      const fc = 1500 + u * 2100;
      if (metal) { this.racleMetalSrc.playbackRate.setTargetAtTime(rate, t, 0.04); this.racleMetalF.frequency.setTargetAtTime(fc, t, 0.04); }
      else { this.racleSolSrc.playbackRate.setTargetAtTime(rate * 0.9, t, 0.04); this.racleSolF.frequency.setTargetAtTime(fc * 0.8, t, 0.04); }
    }
  }

  pompe(actif: boolean) {
    if (!this.ctx) return;
    this.pompeGain.gain.setTargetAtTime(actif && !this.muet ? 0.14 : 0, this.ctx.currentTime, 0.08);
  }

  /** Coupures de son relevées par le navigateur pendant la conduite, depuis le lancement ; null s'il ne les compte pas. */
  coupures: number | null = null;
  private coupuresVues = 0; private coupuresT = 0; private coupuresMal = 0; private coupuresRepere = true;
  private compterCoupures(dt: number) {
    if ((this.coupuresT += dt) < (this.coupuresRepere ? 0.5 : 5)) return; this.coupuresT = 0; const n = trousDe(this.ctx!); if (n === null) return;
    // Après un silence voulu (menu, chargement, page cachée), le premier relevé sert de repère : ce qui a manqué alors ne s'entendait pas.
    if (this.coupuresRepere) { this.coupures ??= 0; this.coupuresVues = n; this.coupuresRepere = false; return; }
    const de = Math.max(0, n - this.coupuresVues); this.coupuresVues = n; this.coupures = (this.coupures ?? 0) + de;
    if (de && ++this.coupuresMal === 2) noterCoupures();
  }

  suivre(m: Vehicule, gaz: number, pause: boolean, voisin = 0, klaxon = 0) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    const dt = Math.max(0.005, Math.min(0.1, t - this.dernierTemps));
    this.dernierTemps = t;
    const v = (param: AudioParam, x: number, k = 0.03) => param.setTargetAtTime(x, t, k);

    v(this.sortie.gain, this.muet || pause || document.hidden ? 0 : 0.68 * borne(this.volume, 0, 1), 0.05);
    if (this.oreille) this.voisins?.suivre(this.entendus, this.oreille, pause || this.muet ? 0 : this.voixVoulues, dt);
    if (pause) { this.voisins?.preparer(Math.min(8, this.voixVoulues + 2), dt); this.coupuresRepere = true; } else this.compterCoupures(dt);
    // Des moteurs s'entendent pour de bon : il ne reste au souffle commun que le bruit des pneus.
    v(this.autre.gain, Math.max(voisin, pause ? 0 : this.voisins?.souffle ?? 0), 0.2); v(this.autreTon.frequency, 380 * (this.voisins?.pente ?? 1) ** 2, 0.15);
    v(this.avertisseur.gain, klaxon * 0.22, 0.01);
    this.deuxTons?.suivre(t, this.sirene, this.sireneForce);

    // Changement de véhicule -> mise à jour du profil DSP et des formants d'échappement
    const cle = `${m.genre}:${m.fiche.id}:${(m.fiche as unknown as FicheSonore).echappement ?? ""}`;
    if (cle !== this.vehiculeActif) {
      this.vehiculeActif = cle; this.rouleDepuis = 0; this.enchaine.oublier();
      const profil = profilPourVehicule(m.fiche.id, m.fiche.typeSon, m.genre, m.fiche as unknown as FicheSonore);
      this.profilActif = profil;
      this.dernierRapport = m.rapport;
      this.dernierTours = m.tours;
      this.dernierTurbo = m.pressionTurbo;
      v(this.filtreBody.frequency, profil.bodyHz, 0.05);
      v(this.filtreBody.gain, profil.bodyDb, 0.05);
      v(this.filtreBark.frequency, profil.barkHz, 0.05);
      if (this.workletPret && this.worklet) {
        this.worklet.port.postMessage({ type: "profil", profil });
      }
    }

    const p = this.profilActif!;
    // Hybride : on entend la charge du moteur à essence, pas la pédale ; il apparaît et s'efface en fondu, sans bruit de démarreur.
    const hybride = m.energie?.options.modes ? m as unknown as { chargeThermique: number; entraine?: boolean } : null;
    let charge = m.chute || m.panneSeche ? 0 : hybride ? (this.chargeDouce += (hybride.chargeThermique - this.chargeDouce) * 0.06) : borne(gaz, 0, 1);
    const toursAvant = Math.max(m.tours, this.dernierTours), assiste = aShifter(m.fiche) || Boolean((m.fiche as { doubleEmbrayage?: boolean }).doubleEmbrayage);
    const dRpm = (this.dernierTours - m.tours) / dt;
    const decel = m.panneSeche ? 0 : borne(dRpm / 2200, 0, 1.5);
    this.dernierTours = m.tours;

    if (this.ficheTurbo !== m.fiche) { this.ficheTurbo = m.fiche; this.voixTurbo = voixTurbo(m.fiche); }
    const voixT = this.voixTurbo, cabine = this.interieur && m.genre === "voiture" ? 1.4 : 1;
    if (this.ficheIso !== m.fiche) { this.ficheIso = m.fiche; this.isolement = isolation(m.genre, m.fiche as Parameters<typeof isolation>[1]); }
    const filtre = filtreHabitacle(this.interieur ? this.isolement : 0);
    this.echo?.suivre(this.lieu, dt);
    v(this.dehors.frequency, filtre.coupure, 0.08); v(this.aigus.gain, filtre.aigus, 0.08); v(this.isole.gain, filtre.niveau, 0.08); v(this.caisse.gain, m.genre === "voiture" ? filtre.caisse : 0, 0.08);
    v(this.filtreBark.gain, p.barkDb * filtre.timbre, 0.08); // à chaque image : on change de vue bien plus souvent que de véhicule
    // Pop d'échappement au passage de rapport
    if (m.rapport !== this.dernierRapport) {
      const monte = !pause && !m.panneSeche && !p.electrique && charge >= 0.06 && m.rapport > this.dernierRapport && this.dernierRapport > 0, version = m.fiche.famille;
      // Versions d'un modèle décliné : la manuelle coupe puis reprend, la double embrayage ordinaire passe en un souffle, sans bruit ajouté.
      if (monte && version?.boite?.startsWith("Manuelle")) { /* coupe et reprise : `enchaine`, plus bas */ }
      else if (monte && version && !version.sport) this.retenue = 0.05;
      else if (monte && m.fiche.typeSon !== "diesel" && assiste)
        this.passer({ moto: m.genre === "moto", cylindres: p.angles.length * (p.bande ? 2 : 1), tours: toursAvant, regime: toursAvant / m.fiche.rupteur, charge, medium: this.petitHp ? 1 : 0 }, m.genre === "moto" ? 1 : version?.sport ? 2 : 1.7);
      // Embrayage au pied : la main et le volant moteur prennent leur temps. Double embrayage et commande assistée gardent leur passage net.
      if (!pause && !p.electrique && !hybride && !assiste && this.dernierRapport > 0 && m.rapport > 0) this.enchaine.declencher(m.rapport > this.dernierRapport);
      const descend = !!p.talon && m.rapport > 0 && m.rapport < this.dernierRapport;
      if (descend && !pause && !m.panneSeche) this.talon.declencher(p.talon!, m.tours / m.fiche.rupteur, p.talonDuree);
      if (!descend && !pause && !m.panneSeche && p.pop > 0.35 && !assiste && m.tours > m.fiche.rupteur * 0.48) {
        this.worklet?.port.postMessage({ type: "pop", t: performance.now() / 1000, force: (0.45 + p.pop * 0.4) * (m.genre === "moto" ? 1 : 0.5) });
      }
      if (m.fiche.turbo && this.dernierTurbo > 0.35 && !pause) { this.dumpValve(this.dernierTurbo, voixT); this.turboArme = false; }
      this.dernierRapport = m.rapport;
    }

    // Dump valve au lever de gaz sur moteur turbo
    if (charge > 0.4) this.turboArme = true;
    else if (this.turboArme && charge < 0.12) { this.turboArme = false; if (m.fiche.turbo && !pause && this.dernierTurbo > 0.42) this.dumpValve(this.dernierTurbo, voixT); }
    this.dernierTurbo = m.pressionTurbo;

    // Allumage retenu pendant le passage : le moteur s'efface un instant, puis reprend.
    if (this.retenue > 0) { this.retenue -= dt; charge *= 0.22; }
    const passe = this.enchaine.suivre(dt, charge, m.tours); charge = passe.charge;
    // Coup de gaz au rétrogradage
    const entendu = this.talon.suivre(dt, charge, passe.tours, m.fiche.rupteur); charge = entendu.charge;
    // Mise à jour du DSP moteur
    if (this.workletPret && this.worklet) {
      this.worklet.port.postMessage({
        type: "etat", t: performance.now() / 1000,
        rpm: m.panneSeche ? 0 : entendu.tours,
        charge,
        rupteur: m.fiche.rupteur,
        vitesse: m.vitesse,
        decel,
      });
    } else if (this.fallbackOscs.length) {
      const f = Math.max(12, m.tours / 60);
      for (const s of this.fallbackOscs) v(s.o.frequency, f * s.r, 0.02);
    }

    // Ouverture dynamique du filtre passe-bas selon régime et charge
    const fracRpm = borne(m.tours / Math.max(1, m.fiche.rupteur), 0, 1.1);
    const cutoff = p.cutoffBase + (p.cutoffMax - p.cutoffBase) * (0.28 * fracRpm + 0.72 * charge * (0.45 + 0.55 * fracRpm)) * (p.came && charge > 0.3 ? 0.82 + 0.36 * lisse(p.came - 0.01, p.came + 0.02, fracRpm) : 1);
    // Le timbre s'ouvre vite aux gaz et se referme doucement : pas de coupure brutale au lever de pied.
    v(this.filtreLP.frequency, borne(cutoff, 280, 6500), charge < 0.1 ? 0.15 : 0.06);
    v(this.moteurGain.gain, m.panneSeche ? 0 : hybride ? (this.workletPret ? 1.65 : 0.7) * lisse(450, 1050, m.tours) * (0.95 + 0.15 * charge) * (hybride.entraine ? ENTRAINE : 1) : 0.72 * presence(p, m.tours, m.fiche.ralenti), hybride ? 0.3 : 0.05);

    const ve = hybride && !pause && !this.muet && !m.panneSeche ? voixElectrique(m.vitesse, m.energie!.flux.roues, m.tours > 600) : null;
    if (ve) { v(this.veOsc.frequency, ve.hz, 0.12); v(this.veOsc2.frequency, ve.hz2, 0.12); }
    v(this.veGain.gain, ve?.gain ?? 0, 0.18); v(this.veGain2.gain, ve?.gain2 ?? 0, 0.18);

    // Sifflement de turbine turbo + compresseur mécanique proportionnel au régime
    // Le sifflement suit aussi le débit de gaz, donc le régime, et il erre : tenu au hertz près et 26 dB plus fort à fond qu'à mi-gaz, il rendait la Quaranta robotique en accélérant.
    const flux = m.fiche.turbo && p.vie ? (0.9 + 0.13 * fracRpm) * (1 + 0.035 * p.vie * errance(this.ctx!.currentTime)) : 1, elan = m.fiche.turbo && p.vie ? (voixT > 2 ? 0.7 : 1) * (1 + 0.5 * p.vie * errance(this.ctx!.currentTime * 0.8 + 7)) : 1;
    v(this.turboOsc.frequency, flux * ((m.fiche.typeSon === "diesel" ? 1100 : voixT > 1 ? 1000 : 1500) + m.pressionTurbo * (m.fiche.typeSon === "diesel" ? 1200 : voixT > 1 ? 1500 : 1900)), 0.12);
    v(this.turboGain.gain, m.fiche.turbo && !pause && !this.muet && !m.panneSeche ? m.pressionTurbo ** 2 * (m.fiche.typeSon === "diesel" ? 0.006 : 0.003) * siffleTurbo(voixT) * cabine * elan : 0, 0.12);
    v(this.turboAirF.frequency, flux * (700 + m.pressionTurbo * 1500), 0.12);
    v(this.turboAir.gain, voixT > 1 && m.fiche.turbo && !pause && !this.muet && !m.panneSeche ? m.pressionTurbo ** 1.5 * souffleTurbo(voixT) : 0, 0.12);
    v(this.turboAigu.frequency, flux * (2000 + m.pressionTurbo * 2300), 0.12);
    v(this.turboAiguGain.gain, m.fiche.turbo?.aigu && !pause && !this.muet && !m.panneSeche ? m.pressionTurbo ** 2 * m.fiche.turbo.aigu * elan : 0, 0.15);
    const aCompresseur = /compresseur/i.test(m.fiche.architecture);
    v(this.compOsc.frequency, 900 + fracRpm * 3400, 0.04);
    v(this.compGain.gain, aCompresseur && !pause && !this.muet && !m.panneSeche ? charge * fracRpm * 0.011 : 0, 0.05);

    // Vent, roulement bitume, gravier/herbe et crissement double-bande
    v(this.vent.gain, borne((m.vitesse / 62) ** 2, 0, 1) * 0.059 * filtre.vent, 0.1);
    v(this.ventF.frequency, 240 + m.vitesse * 9, 0.1);

    const contacts = m.contacts();
    const horsBitume = contacts.some((k) => k.sol.roulement > 0.045);
    v(this.roul.gain, !horsBitume && m.vitesse > 1 ? borne(m.vitesse / 45, 0, 1) * 0.14 : 0, 0.08);
    v(this.roulF.frequency, 130 + m.vitesse * 4.5, 0.08);
    v(this.gravier.gain, horsBitume && m.vitesse > 1 ? borne(m.vitesse / 18, 0, 1) * 0.32 : 0, 0.06);
    this.cailloux?.suivre(t, m.vitesse, pause || this.muet || m.chute || !contacts.length ? 0 : contacts.filter((k) => k.sol.gravier).length / contacts.length);

    if (!pause) this.rouleDepuis += dt;
    const r = releverAllure(m, gaz, this.rouleDepuis); this.usure?.suivre(t, dt, m.panneSeche ? { ...this.fatigue, moteur: 0, bielle: 0, courroie: 0, fuite: 0 } : this.fatigue, r.allure, r.comp, pause || this.muet || m.chute);
    const f = bruitFrein(m);
    v(this.pneuF1.frequency, f.bas, 0.04);
    v(this.pneuF2.frequency, f.haut, 0.04);
    this.antiblocage?.suivre(t, f, pause || this.muet || m.chute, horsBitume ? 0 : borne((Math.min(1, ...contacts.map((k) => k.sol.mu)) - 0.55) / 0.3, 0, 1));
    v(this.plainteF.frequency, 340 + 130 * f.plainte + 40 * f.crisse, 0.08);
    v(this.plainte.gain, m.chute || horsBitume || pause || this.muet ? 0 : 0.42 * f.plainte * borne((Math.min(1, ...contacts.map((k) => k.sol.mu)) - 0.4) / 0.4, 0.3, 1), 0.08);
    v(this.pneu.gain, m.chute ? (m.vitesse > 1 ? 0.22 : 0) : !horsBitume && m.vitesse > 2 ? f.crisse : 0);
  }
}
