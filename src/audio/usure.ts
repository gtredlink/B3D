// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Bruits d'un véhicule usé : chaque organe a le sien, il s'installe avec le retard d'entretien et disparaît à la réparation. Rien sur un véhicule suivi.
 *
 * Moteur à fort kilométrage : « tic-tic » rond d'un poussoir qui a du jeu, un coup par tour d'arbre à cames, plus marqué à froid. Vidange très en retard : cognement sourd du
 * bas moteur, un coup par tour, qui grossit en charge. Plaquettes finies : crissement bref du témoin, puis le métal frotte sur le disque, au rythme de la roue.
 * Trains roulants : « cloc » sourd sur une bosse ou au transfert de charge. Roulement fatigué : ronronnement qui suit la vitesse et change en virage.
 * Courroie d'accessoires détendue : couinement des premières secondes, moteur froid. Échappement percé (âge, choc arrière) : souffle haché à chaque explosion, en charge et à froid.
 * Boîte ou réducteur fatigué, électrique compris : chant qui monte avec la vitesse sous les gaz. Cardan usé : « clac-clac » roues braquées, sous les gaz ; à moto, la chaîne détendue bat à bas régime. Pneus en dents de scie : grondement qui bat avec la roue.
 */
import { borne, lisse } from "../physique/maths.ts";
import type { Vehicule } from "../physique/vehicule.ts";
import { METRES_GOMME } from "../crevaison.ts";
import { type Carnet, kmMoteur } from "../usure.ts";
import { synthetiserRaclement } from "./froissement.ts";

/** Où en est le véhicule, chaque valeur de 0 (rien à entendre) à 1. */
export interface Fatigue { moteur: number; bielle: number; temoin: number; ferraille: number; cloc: number; roulement: number; cardan: number; pneus: number;
  /** Après un choc : aile contre le pneu, éléments de carrosserie qui battent. */ frotte: number; tole: number;
  courroie: number; fuite: number; boite: number;
  /** Roue à plat : gomme qui bat, puis jante sur le bitume. */ plat: number; jante: number }
export const SANS_BRUIT: Fatigue = { moteur: 0, bielle: 0, temoin: 0, ferraille: 0, cloc: 0, roulement: 0, cardan: 0, pneus: 0, frotte: 0, tole: 0, courroie: 0, fuite: 0, boite: 0, plat: 0, jante: 0 };

/** `fois` : échelle d'usure choisie par le joueur, 0 = sans usure donc sans bruit. */
export function fatigueDe(c: Carnet, genre: "voiture" | "moto", fois: number, electrique = false): Fatigue {
  if (!fois) return SANS_BRUIT;
  const moto = genre === "moto", { km, use: u } = c, vieux = moto ? lisse(35_000, 110_000, km) : lisse(140_000, 340_000, km);
  // Moteur refait : il a ses propres kilomètres. Jeu aux soupapes réglé, échappement changé : le bruit revient avec les kilomètres.
  const kM = kmMoteur(c), vieuxM = moto ? lisse(35_000, 110_000, kM) : lisse(140_000, 340_000, kM), depuis = (a: number | undefined, x: number, y: number) => (a === undefined ? 1 : lisse(x, y, (km - a) * (moto ? 2.5 : 1))), regle = depuis(c.poussoirs, 20_000, 90_000);
  // Un moteur maltraité cliquette, puis cogne : le même chemin, quel que soit le compteur.
  const abime = c.moteur ?? 0;
  return {
    // Une vidange faite calme un vieux moteur sans le rajeunir.
    moteur: electrique ? 0 : regle * borne(0.55 * vieuxM + (0.25 + 0.45 * vieuxM) * lisse(0.95, 1.7, u.revision) + 0.6 * lisse(0.3, 0.7, abime), 0, 1),
    bielle: electrique ? 0 : borne(lisse(1.7, 2.8, u.revision) * (0.5 + 0.5 * vieuxM) + 0.9 * lisse(0.55, 0.92, abime), 0, 1),
    temoin: lisse(0.92, 1.05, u.freins) * (1 - lisse(1.25, 1.45, u.freins)), ferraille: lisse(1.25, 1.9, u.freins),
    cloc: lisse(0.95, 1.8, u.suspension), roulement: lisse(1.35, 2.4, u.suspension) * (0.5 + 0.5 * vieux), cardan: lisse(1, 1.9, u.transmission), pneus: lisse(1, 1.8, u.pneus), frotte: 0, tole: 0,
    // Une moto n'a pas de courroie d'accessoires.
    courroie: electrique || moto ? 0 : lisse(1.05, 1.8, u.revision), fuite: electrique ? 0 : 0.45 * lisse(0.85, 1, vieux) * depuis(c.silencieux, 120_000, 220_000), boite: lisse(1.3, 2.4, u.transmission),
    plat: c.creve ? 1 - c.creve.air : 0, jante: c.creve && c.creve.metres >= METRES_GOMME[genre] ? 1 : 0,
  };
}

export interface Allure {
  moto: boolean; vitesse: number; tours: number; gaz: number;
  /** Décélération au frein, m/s² ; accélération en travers, m/s² ; roues avant braquées, rad. */
  freine: number; travers: number; braque: number;
  rayon: number; traction: boolean; cylindres: number;
  /** Depuis le démarrage, s : un vieux moteur claque davantage à froid. */
  depuis: number;
  /** Hybride : moteur feutré, que rien ne couvre. Les coups de mécanique se dosent sur lui, sinon ils sonnent comme une panne. */ feutre?: boolean;
}
/** Niveaux (0 à 1) et cadences (coups par seconde) des bruits continus. */
export function bruitsUsure(f: Fatigue, a: Allure) {
  const tourRoue = a.vitesse / (2 * Math.PI * Math.max(0.2, a.rayon)), roule = lisse(1, 5, a.vitesse), tourne = lisse(300, 600, a.tours), froid = 1 - lisse(20, 90, a.depuis), frein = lisse(1.3, 5, a.freine) * lisse(0.4, 2.5, a.vitesse);
  // Une fois lancé, l'air et l'échappement couvrent la mécanique : on l'entend surtout au ralenti et à mi-régime.
  const couvre = 1 - 0.65 * lisse(2500, 5500, a.tours), tics = 1 - lisse(2300, 4200, a.tours), dose = a.feutre ? 0.5 : 1;
  return {
    cliquetis: borne(f.moteur * (0.75 + 0.5 * froid), 0, 1) * tourne * tics * dose, cadenceCames: a.tours / 120,
    cogne: f.bielle * tourne * (0.35 + 0.65 * a.gaz) * (0.4 + 0.6 * dose), cadenceVilebrequin: a.tours / 60,
    // Le témoin crie à petite vitesse, sur un freinage doux ; il se tait quand on appuie fort.
    temoin: f.temoin * frein * (1 - 0.7 * lisse(3, 7, a.freine)) * (1 - lisse(12, 22, a.vitesse)), ferraille: f.ferraille * frein, tourRoue,
    ronron: f.roulement * roule * lisse(5, 18, a.vitesse) * (0.7 + 0.6 * lisse(1, 5, Math.abs(a.travers))), hzRonron: 62 + a.vitesse * 3.1,
    // Voiture : joint homocinétique, roues braquées et sous les gaz, seulement si l'avant est moteur. Moto : chaîne détendue, à basse vitesse.
    claque: f.cardan * (a.moto ? lisse(1, 4, a.vitesse) * (1 - lisse(14, 24, a.vitesse)) * 0.8 : a.traction ? lisse(0.16, 0.36, Math.abs(a.braque)) * lisse(0.08, 0.4, a.gaz) * lisse(0.6, 2, a.vitesse) * (1 - lisse(11, 17, a.vitesse)) : 0),
    cadenceClaque: tourRoue * (a.moto ? 5 : 6),
    courroie: f.courroie * tourne * (1 - lisse(3, 9, a.depuis)) * (0.7 + 0.3 * a.gaz),
    fuite: f.fuite * tourne * (0.3 + 0.7 * a.gaz) * (0.75 + 0.5 * froid) * couvre, cadenceFuite: (a.tours / 120) * a.cylindres,
    // Engrènement : proportionnel à la vitesse de roue, plafonné pour ne jamais devenir strident.
    boite: f.boite * lisse(3, 10, a.vitesse) * (0.35 + 0.65 * lisse(0.05, 0.4, a.gaz)) * (1 - 0.6 * lisse(22, 36, a.vitesse)), hzBoite: Math.min(950, 90 + tourRoue * 38),
    // La gomme claque une fois par tour ; la jante racle, plus grave et plus sourde au pas.
    plat: f.plat * (1 - 0.55 * f.jante) * lisse(0.6, 6, a.vitesse), racle: f.jante * lisse(0.5, 9, a.vitesse),
    dents: f.pneus * roule * lisse(6, 20, a.vitesse),
    // L'aile touche surtout braqué ou en appui ; la tôle bat au ralenti du moteur et avec la vitesse.
    frotte: f.frotte * lisse(0.8, 6, a.vitesse) * (0.55 + 0.45 * Math.max(lisse(0.05, 0.3, Math.abs(a.braque)), lisse(1, 5, Math.abs(a.travers)))),
    tole: f.tole * (0.2 * tourne * (1 - lisse(1100, 1900, a.tours)) + lisse(2, 16, a.vitesse) * 0.9), cadenceTole: 9 + 0.35 * a.vitesse,
  };
}

/** Guette les bosses et les transferts de charge : un « cloc » de temps en temps, jamais en rafale. */
export class Clocs {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private avant: number[] = []; private repos = 0;
  /** `comp` : enfoncement de chaque suspension, m. Rend la force du coup, 0 sans bruit. */
  suivre(f: number, comp: readonly number[], dt: number, h: () => number = Math.random): number {
    const vit = this.avant.length === comp.length ? Math.max(0, ...comp.map((c, i) => Math.abs(c - this.avant[i]) / Math.max(0.004, dt))) : 0;
    this.avant = [...comp]; this.repos -= dt;
    // Une réapparition ou un choc déplace les roues d'un coup : ce n'est pas une bosse.
    if (f <= 0 || this.repos > 0 || vit > 6) return 0;
    const seuil = 0.34 - 0.2 * f; if (vit < seuil) return 0;
    this.repos = 0.3 + 1.6 * h() * (1.3 - f);
    // Le jeu n'est pas repris à chaque fois du même côté : un coup sur deux ou trois passe inaperçu.
    return h() < 0.35 + 0.5 * f ? borne((0.35 + 0.65 * f) * (0.55 + (vit - seuil) * 0.9), 0, 1) : 0;
  }
}

/** Bandes d'un cahot relevé dans une vraie voiture qui claque : milieu (Hz), niveau (dB), extinction (s). Le grave porte tout, le haut n'est qu'un frottement. */
const CAHOT: readonly (readonly [number, number, number])[] = [[46, 0, 0.026], [82, -1, 0.022], [150, -6, 0.017], [290, -13, 0.012], [560, -23, 0.008], [1150, -36, 0.006]];
/**
 * « Cloc » d'un silentbloc ou d'une rotule qui a du jeu. Une vraie caisse ne sonne pas : ses modes sont si nombreux que chaque bande est un bruit bref, sans hauteur.
 * On ne met donc ni sinusoïde ni résonance pointue, seulement du souffle filtré large, bande par bande, aux niveaux mesurés.
 */
export function synthetiserCloc(sr: number, moto: boolean, h: () => number = Math.random): Float32Array<ArrayBuffer> {
  const N = Math.ceil(sr * 0.3), o = new Float32Array(N), k = moto ? 1.35 : 1;
  // Le jeu se rattrape dans un sens, puis revient, plus mou et plus sourd.
  const coups = [[0, 1], [0.05 + 0.045 * h(), 0.3 + 0.3 * h()]];
  for (const [hz, dB, tau] of CAHOT) {
    const w = (6.2832 * hz * k * (0.9 + 0.2 * h())) / sr, alpha = Math.sin(w) / (2 * 0.8), a0 = 1 + alpha, a1 = (-2 * Math.cos(w)) / a0, a2 = (1 - alpha) / a0, g = alpha / a0, y = new Float32Array(N);
    for (const [t0, force] of coups) { const n0 = Math.round(t0 * sr); for (let i = n0; i < N; i++) { const t = (i - n0) / sr; y[i] += (h() * 2 - 1) * force * (1 - Math.exp(-t / 0.0025)) * Math.exp(-t / tau); } }
    // Deux passages : un seul laisserait le souffle du grave déborder dans l'aigu.
    let crete = 0;
    for (let passe = 0; passe < 2; passe++) { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; crete = 0; for (let i = 0; i < N; i++) { const x = y[i], z = g * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = z; y[i] = z; crete = Math.max(crete, Math.abs(z)); } }
    const niveau = 10 ** ((dB + 4 * h() - 2) / 20) / (crete || 1); for (let i = 0; i < N; i++) o[i] += y[i] * niveau;
  }
  let crete = 0; for (let i = 0; i < N; i++) { o[i] *= Math.min(1, i / (sr * 0.002), (N - 1 - i) / (sr * 0.05)); crete = Math.max(crete, Math.abs(o[i])); }
  for (let i = 0; i < N; i++) o[i] *= 0.85 / (crete || 1);
  return o;
}

/** Modes d'une pièce qui tape dans un bloc de fonte ou d'alu : hauteur (Hz), part, extinction (s). Aucun souffle : haché à cette cadence, il grésille. */
const TIC: readonly (readonly [number, number, number])[] = [[215, 0.9, 0.014], [430, 1, 0.009], [760, 0.4, 0.006], [1180, 0.08, 0.004]], TOC: readonly (readonly [number, number, number])[] = [[118, 0.8, 0.026], [205, 1, 0.018], [385, 0.45, 0.011], [690, 0.15, 0.006]];
/** Un coup de mécanique usée : « tic » d'un poussoir de soupape, « toc » sourd d'une bielle. */
export function synthetiserCoup(sr: number, quoi: "tic" | "toc", h: () => number = Math.random): Float32Array<ArrayBuffer> {
  const modes = quoi === "tic" ? TIC : TOC, N = Math.ceil(sr * (quoi === "tic" ? 0.06 : 0.12)), o = new Float32Array(N), k = 0.96 + 0.08 * h(), monte = quoi === "tic" ? 0.0014 : 0.0018; let crete = 0;
  for (const [hz, part, tau] of modes) { const w = 6.2832 * hz * k * (0.985 + 0.03 * h()), g = part * (0.8 + 0.4 * h()); for (let i = 0; i < N; i++) { const t = i / sr; o[i] += g * Math.sin(w * t) * (1 - Math.exp(-t / monte)) * Math.exp(-t / tau); } }
  for (let i = 0; i < N; i++) { o[i] *= Math.min(1, (N - 1 - i) / (sr * 0.01)); crete = Math.max(crete, Math.abs(o[i])); }
  for (let i = 0; i < N; i++) o[i] *= 0.9 / (crete || 1); return o;
}
/** Suite de coups à la cadence du moteur, posés à l'instant juste : chacun a sa force, comme une pièce qui a du jeu. */
class Coups {
  private prochain = 0; private readonly c: BaseAudioContext; private readonly vers: AudioNode; private readonly sons: AudioBuffer[];
  constructor(c: BaseAudioContext, quoi: "tic" | "toc", vers: AudioNode) { this.c = c; this.vers = vers; this.sons = Array.from({ length: 4 }, () => { const d = synthetiserCoup(c.sampleRate, quoi), b = c.createBuffer(1, d.length, c.sampleRate); b.copyToChannel(d, 0); return b; }); }
  suivre(t: number, cadence: number, niveau: number) {
    if (niveau < 0.004 || cadence < 1) { this.prochain = 0; return; } if (this.prochain < t) this.prochain = t + 0.01;
    for (let n = 0; this.prochain < t + 0.07 && n < 8; n++) {
      const s = this.c.createBufferSource(), g = this.c.createGain(); s.buffer = this.sons[Math.floor(Math.random() * this.sons.length)]; g.gain.value = 0.6 + 0.4 * Math.random(); s.connect(g).connect(this.vers); s.onended = () => g.disconnect(); s.start(this.prochain);
      this.prochain += (0.985 + 0.03 * Math.random()) / cadence;
    }
  }
}

/** Éclatement d'un pneu : détonation sourde et brève, puis l'air qui s'échappe dans le grave. */
export function synthetiserEclatement(sr: number, h: () => number = Math.random): Float32Array<ArrayBuffer> {
  const N = Math.round(sr * 0.7), o = new Float32Array(N), k = 1 - Math.exp((-6.2832 * 620) / sr), k2 = 1 - Math.exp((-6.2832 * 260) / sr); let a = 0, b = 0, s = 0, crete = 0;
  for (let i = 0; i < N; i++) {
    const t = i / sr, x = h() * 2 - 1; a += k * (x - a); b += k * (a - b); s += k2 * (x - s);
    o[i] = b * 2.4 * Math.exp(-t / 0.045) + Math.sin(6.2832 * (58 * t + 1.5 * (1 - Math.exp(-t / 0.03)))) * 0.75 * Math.exp(-t / 0.09) + s * 0.5 * Math.exp(-t / 0.22); o[i] *= Math.min(1, t / 0.0015, (N - 1 - i) / (sr * 0.05)); crete = Math.max(crete, Math.abs(o[i]));
  }
  for (let i = 0; i < N; i++) o[i] *= 0.9 / (crete || 1); return o;
}

/** Airbag : la charge claque (un coup large et mat, sans note), la toile se tend avec un choc sourd, puis le gaz s'échappe par les évents. Le vrai dépasse 160 dB : ici il domine le choc sans percer les oreilles, rien de fort au-dessus de 4 kHz. */
export function synthetiserAirbag(sr: number, h: () => number = Math.random): Float32Array<ArrayBuffer> {
  const N = Math.round(sr * 1.1), o = new Float32Array(N), k = (f: number) => 1 - Math.exp((-6.2832 * f) / sr), kc = k(1900), kt = k(330), kg = k(1150), kb = k(260); let c = 0, c2 = 0, t1 = 0, t2 = 0, g = 0, g2 = 0, b = 0, crete = 0;
  for (let i = 0; i < N; i++) {
    const t = i / sr, x = h() * 2 - 1, u = t - 0.022; c += kc * (x - c); c2 += kc * (c - c2); t1 += kt * (x - t1); t2 += kt * (t1 - t2); g += kg * (x - g); g2 += kg * (g - g2); b += kb * (g2 - b);
    o[i] = c2 * 1.5 * Math.exp(-t / 0.011) + t2 * 6 * Math.exp(-t / 0.05) + Math.sin(6.2832 * (46 * t + 2.2 * (1 - Math.exp(-t / 0.018)))) * 0.9 * Math.exp(-t / 0.07)
      + (u > 0 ? t2 * 3.4 * Math.exp(-u / 0.03) + (g2 - b) * 0.85 * Math.min(1, u / 0.03) * Math.exp(-u / 0.26) : 0);
    o[i] = Math.tanh(o[i] * 1.2) * Math.min(1, t / 0.0008, (N - 1 - i) / (sr * 0.1)); crete = Math.max(crete, Math.abs(o[i]));
  }
  for (let i = 0; i < N; i++) o[i] *= 0.92 / (crete || 1); return o;
}

/** Plouf : le claquement mou de la surface, le creux d'air qui se referme (une bulle dont la note monte), puis les gouttes. Tout reste sous 1,5 kHz : ni souffle ni sifflement. */
export function synthetiserPlouf(sr: number, gros: number, h: () => number = Math.random): Float32Array<ArrayBuffer> {
  const N = Math.round(sr * (0.9 + 0.7 * gros)), o = new Float32Array(N), f0 = 150 - 85 * gros, k = 1 - Math.exp((-6.2832 * (900 - 450 * gros)) / sr); let a = 0, b = 0, ph = 0, crete = 0;
  const gouttes = Array.from({ length: 14 }, () => ({ t: 0.25 + h() * (0.45 + 0.6 * gros), f: 380 + h() * 520, v: 0.03 + h() * 0.05, p: 0 }));
  for (let i = 0; i < N; i++) {
    const t = i / sr, x = h() * 2 - 1; a += k * (x - a); b += k * (a - b);
    const t2 = t - 0.09; ph += (6.2832 * f0 * (1 + 0.7 * Math.min(1, Math.max(0, t2) / 0.25))) / sr;
    o[i] = b * (1.9 * Math.exp(-t / 0.06) + 1.1 * Math.min(1, t / 0.12) * Math.exp(-t / (0.2 + 0.16 * gros))) + (t2 > 0 ? Math.sin(ph) * 0.6 * Math.min(1, t2 / 0.03) * Math.exp(-t2 / 0.13) : 0);
    for (const g of gouttes) { const u = t - g.t; if (u > 0 && u < 0.09) { g.p += (6.2832 * g.f * (1 + 3 * u)) / sr; o[i] += Math.sin(g.p) * g.v * Math.min(1, u / 0.004) * Math.exp(-u / 0.018); } }
    o[i] *= Math.min(1, t / 0.004, (N - 1 - i) / (sr * 0.08)); crete = Math.max(crete, Math.abs(o[i]));
  }
  for (let i = 0; i < N; i++) o[i] *= 0.85 / (crete || 1); return o;
}

/** Bosse étroite, une par période : une percussion, sans clic. `part` : durée du coup dans la période. */
const coup = (part: number) => Float32Array.from({ length: 1025 }, (_, i) => { const u = (i / 512 - 1 + part) / part; return u <= 0 ? 0 : Math.sin((Math.PI * u) / 2) ** 3; });
/** Plafonds de chaque bruit, sous le moteur et sans rien de strident. */
export const NIVEAUX_USURE = { cliquetis: 0.42, cogne: 0.65, temoin: 0.026, ferraille: 0.36, ronron: 0.28, claque: 0.9, dents: 0.36, cloc: 0.95, frotte: 0.5, tole: 0.7, courroie: 0.02, fuite: 0.55, boite: 0.045, plat: 1.1, racle: 0.62 } as const;

/** Nœuds sonores. `dehors` : étouffé par la carrosserie ; `caisse` : monte par les trains et s'entend autant assis dedans. */
export class BruitsUsure {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private readonly c: BaseAudioContext; private readonly caisse: AudioNode; private readonly guet = new Clocs(); private readonly clocs: (moto: boolean) => AudioBuffer[] | null;
  private readonly n: Record<"cliquetis" | "cogne" | "temoin" | "ferraille" | "ronron" | "claque" | "dents" | "frotte" | "tole" | "courroie" | "fuite" | "boite" | "plat" | "racle", GainNode>; private readonly bouffees: OscillatorNode; private readonly dentures: OscillatorNode; private readonly dentures2: OscillatorNode; private readonly battement: OscillatorNode;
  private readonly tics: Coups; private readonly tocs: Coups; private readonly roue: OscillatorNode; private readonly joint: OscillatorNode; private readonly palier: OscillatorNode; private readonly palier2: OscillatorNode;
  private actif = false;
  constructor(c: BaseAudioContext, bruit: () => AudioNode, dehors: AudioNode, caisse: AudioNode, clocs: (moto: boolean) => AudioBuffer[] | null = () => null) {
    this.clocs = clocs;
    this.c = c; this.caisse = caisse;
    const gain = (vers: AudioNode | AudioParam, g = 0) => { const x = c.createGain(); x.gain.value = g; if (vers instanceof AudioParam) x.connect(vers); else x.connect(vers); return x; };
    const osc = (hz: number, type: OscillatorType = "sine") => { const o = c.createOscillator(); o.type = type; o.frequency.value = hz; o.start(); return o; };
    const bande = (src: AudioNode, hz: number, q: number, g: number, vers: AudioNode) => { const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = hz; f.Q.value = q; src.connect(f).connect(gain(vers, g)); };
    /** Bruit haché par un oscillateur : `part` règle la brièveté des coups, `fond` ce qui reste entre deux. */
    const hache = (o: OscillatorNode, part: number, fond: number, vers: AudioNode) => { const h = gain(vers, fond), f = c.createWaveShaper(); f.curve = coup(part); o.connect(f).connect(h.gain); return h; };
    this.n = { cliquetis: gain(dehors), cogne: gain(dehors), temoin: gain(dehors), ferraille: gain(caisse), ronron: gain(caisse), claque: gain(dehors), dents: gain(caisse), frotte: gain(caisse), tole: gain(dehors), courroie: gain(dehors), fuite: gain(dehors), boite: gain(caisse), plat: gain(caisse), racle: gain(caisse) };
    const src = bruit();
    this.tics = new Coups(c, "tic", this.n.cliquetis); this.tocs = new Coups(c, "toc", this.n.cogne);
    this.joint = osc(8); const clac = hache(this.joint, 0.22, 0, this.n.claque); bande(src, 620, 4, 1, clac); bande(src, 1300, 5, 0.4, clac);
    // Disque voilé ou rayé : le frottement monte et descend à chaque tour de roue.
    this.roue = osc(5); const racle = hache(this.roue, 1, 0.45, this.n.ferraille), donnees = synthetiserRaclement(c.sampleRate, "metal", 7, 1.6), b = c.createBuffer(1, donnees.length, c.sampleRate); b.copyToChannel(donnees, 0);
    const boucle = c.createBufferSource(), doux = c.createBiquadFilter(); boucle.buffer = b; boucle.loop = true; boucle.playbackRate.value = 0.62; doux.type = "lowpass"; doux.frequency.value = 1500; boucle.connect(doux).connect(racle); boucle.start(); bande(src, 430, 1.4, 0.7, racle);
    for (const [hz, g] of [[1480, 1], [2220, 0.25]] as const) osc(hz).connect(gain(this.n.temoin, g));
    this.palier = osc(90, "triangle"); this.palier.connect(gain(this.n.ronron, 0.55)); this.palier2 = osc(137); this.palier2.connect(gain(this.n.ronron, 0.3)); bande(src, 210, 1.6, 1.1, this.n.ronron);
    // Gomme contre tôle : un « frrt » par tour de roue. Tôle qui bat : deux cadences sans rapport, donc jamais régulière.
    const frrt = hache(this.roue, 0.75, 0.12, this.n.frotte); bande(src, 480, 1.6, 1, frrt); bande(src, 980, 2.5, 0.35, frrt);
    this.battement = osc(11); const lent = gain(this.n.tole, 0.5), lfo = osc(2.3); lfo.connect(gain(lent.gain, 0.5)); const bat = hache(this.battement, 0.28, 0, lent); bande(src, 760, 5, 1, bat); bande(src, 1540, 6, 0.4, bat);
    // Courroie qui patine : une note tremblée, pas un cri. Fuite : une bouffée par explosion. Boîte : deux dentures, légèrement ronflantes.
    const glisse = osc(1650), tremble = osc(27), v = gain(this.n.courroie, 0.6); tremble.connect(gain(glisse.frequency, 45)); tremble.connect(gain(v.gain, 0.4)); glisse.connect(v);
    this.bouffees = osc(30); const pff = hache(this.bouffees, 0.45, 0, this.n.fuite); bande(src, 190, 1.4, 1.2, pff); bande(src, 380, 1.8, 0.4, pff);
    this.dentures = osc(300, "triangle"); this.dentures.connect(this.n.boite); this.dentures2 = osc(451); this.dentures2.connect(gain(this.n.boite, 0.35));
    const wou = hache(this.roue, 1, 0.3, this.n.dents); bande(src, 175, 1.5, 1.6, wou); bande(src, 330, 2, 0.6, wou);
    // Pneu à plat : « flop » grave au rythme de la roue. Jante : raclement grenu, jamais aigu.
    const flop = hache(this.roue, 0.42, 0.06, this.n.plat); bande(src, 120, 1.6, 1.8, flop); bande(src, 300, 2, 0.8, flop);
    const fer = hache(this.roue, 1, 0.55, this.n.racle), lame = c.createBufferSource(), sourd = c.createBiquadFilter(); lame.buffer = b; lame.loop = true; lame.playbackRate.value = 0.42; sourd.type = "lowpass"; sourd.frequency.value = 1100; lame.connect(sourd).connect(fer); lame.start(); bande(src, 260, 1.4, 1.1, fer);
  }
  suivre(t: number, dt: number, f: Fatigue, a: Allure, comp: readonly number[], muet: boolean) {
    const b = bruitsUsure(f, a), choc = this.guet.suivre(muet ? 0 : f.cloc, comp, dt), rien = muet || f === SANS_BRUIT;
    if (rien && !this.actif) return;
    this.actif = !rien;
    for (const k of Object.keys(this.n) as (keyof typeof this.n)[]) this.n[k].gain.setTargetAtTime(rien ? 0 : b[k] * NIVEAUX_USURE[k], t, k === "temoin" ? 0.09 : 0.05);
    this.tics.suivre(t, b.cadenceCames, rien ? 0 : b.cliquetis); this.tocs.suivre(t, b.cadenceVilebrequin, rien ? 0 : b.cogne); this.roue.frequency.setTargetAtTime(Math.max(0.3, b.tourRoue), t, 0.05); this.joint.frequency.setTargetAtTime(Math.max(0.5, b.cadenceClaque), t, 0.05);
    this.battement.frequency.setTargetAtTime(b.cadenceTole * (0.9 + 0.2 * Math.random()), t, 0.1);
    this.bouffees.frequency.setTargetAtTime(Math.max(1, b.cadenceFuite), t, 0.04); this.dentures.frequency.setTargetAtTime(b.hzBoite, t, 0.06); this.dentures2.frequency.setTargetAtTime(b.hzBoite * 1.503, t, 0.06);
    this.palier.frequency.setTargetAtTime(b.hzRonron, t, 0.08); this.palier2.frequency.setTargetAtTime(b.hzRonron * 1.52, t, 0.08);
    if (choc > 0) this.cloc(choc, a.moto);
  }
  private cloc(force: number, moto: boolean) {
    const l = this.clocs(moto); if (!l?.length) return;
    const s = this.c.createBufferSource(), g = this.c.createGain(); s.buffer = l[Math.floor(Math.random() * l.length)]; s.playbackRate.value = 0.92 + 0.16 * Math.random(); g.gain.value = force * NIVEAUX_USURE.cloc; s.connect(g).connect(this.caisse); s.onended = () => g.disconnect(); s.start();
  }
}

/** Relevé sur le véhicule conduit : allure et enfoncement de chaque suspension. */
export function releverAllure(v: Vehicule, gaz: number, depuis: number): { allure: Allure; comp: number[] } {
  const x = v as Vehicule & { roues?: { comp: number }[]; braquage?: number; compAv?: number; compAr?: number }, f = v.fiche as { cylindres?: number; transmission?: string; rayonRoue?: number; rayonAvant?: number; hybride?: unknown };
  return {
    allure: { moto: v.genre === "moto", vitesse: v.vitesse, tours: v.tours, gaz: borne(gaz, 0, 1), freine: Math.max(0, -v.accelLong) * (gaz < 0.05 ? 1 : 0), travers: v.accelLat, braque: x.braquage ?? 0, rayon: f.rayonRoue ?? f.rayonAvant ?? 0.31, traction: f.transmission !== "propulsion", cylindres: f.cylindres ?? (v.genre === "moto" ? 2 : 4), depuis, feutre: Boolean(f.hybride) },
    comp: x.roues ? x.roues.map((r) => r.comp) : [x.compAv ?? 0, x.compAr ?? 0],
  };
}
