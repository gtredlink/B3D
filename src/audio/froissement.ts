// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Synthèse pure de bruits de collision, de froissement de tôle, de raclement et d'éclats de verre.
 * Aucune dépendance Web Audio : rendu en tampon flottant déterministe à graine fixe.
 */

export type MatiereChoc = "voiture" | "moto" | "mur" | "poteau" | "vegetation" | "sol";

export interface ParametresChoc {
  /** Force normalisée du choc dans [0, 1] (0,15 petit choc, 0,5 moyen, 1 frontal ~90 km/h). */
  intensite: number;
  matiere: MatiereChoc;
  /** Part de glissement latéral ou tangentiel dans [0, 1]. */
  glisse?: number;
  /** Ajoute un léger tintement d'éclats de verre (12 dB sous la tôle). */
  verre?: boolean;
  /** Graine entière déterministe (variantes). */
  graine: number;
}

const borner = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));

/** Convertit une vitesse normale d'impact (m/s) en intensité [0,08..1]. */
export function intensiteChoc(vn: number): number {
  return borner((vn - 0.5) / 24.5, 0.08, 1);
}

/** Classe un obstacle du jeu selon sa nature acoustique. */
export function matiereObstacle(
  nom: string,
  forme?: "mur" | "poteau",
  estMoto = false,
  estUsager = false,
): MatiereChoc {
  if (/arbre|haie|buisson|sapin|pin|palmier|olivier|for[eê]t/i.test(nom)) return "vegetation";
  if (forme === "poteau" || /poteau|lampadaire|panneau|borne|balise|cl[oô]ture|pyl[oô]ne/i.test(nom)) return "poteau";
  if (forme === "mur" || /rail|mur|barri[eè]re|b[aâ]timent|immeuble|maison|refuge|phare|atelier|pilier|rocher/i.test(nom)) return "mur";
  if (estMoto && !estUsager) return "moto";
  if (estUsager && /moto/i.test(nom)) return "moto";
  return estMoto ? "moto" : "voiture";
}

/** Suite g × 16807 modulo 2³¹−1, en entiers de 32 bits : mêmes tirages que le reste d'une division, bien plus vite. */
export function suivante(g: number): number {
  const q = (g / 127773) | 0, r = (16807 * (g - q * 127773) - 2836 * q) | 0;
  return r > 0 ? r : r + 2147483647;
}

function creerAlea(graine: number) {
  let g = (Math.abs(Math.floor(graine * 7919 + 1731)) % 2147483647) || 1;
  return () => (g = suivante(g)) / 2147483647;
}

/** Ratios inharmoniques d'une tôle emboutie (aucun accord musical). */
const RATIOS_TOLE = [1, 1.37, 1.83, 2.41, 3.19] as const;

/** Ajoute une rafale de bruit filtré passe-bande (biquad) très amortie. */
function ajouterBruitBP(
  sortie: Float32Array,
  sr: number,
  t0: number,
  freq: number,
  q: number,
  tau: number,
  amp: number,
  alea: () => number,
  montee = 0.002,
  dureeMax?: number,
) {
  const n = sortie.length;
  const i0 = Math.floor(t0 * sr);
  if (i0 >= n || amp <= 0) return;
  const fc = borner(freq, 45, sr * 0.42);
  const w = (2 * Math.PI * fc) / sr;
  const alpha = Math.sin(w) / (2 * q);
  const a0 = 1 + alpha;
  const b0 = alpha / a0;
  const b2 = -alpha / a0;
  const a1 = (-2 * Math.cos(w)) / a0;
  const a2 = (1 - alpha) / a0;
  const maxEch = dureeMax !== undefined ? Math.floor(dureeMax * sr) : Math.floor((tau * 6.5 + montee) * sr);
  const fin = Math.min(n, i0 + maxEch);
  const k = Math.exp(-1 / Math.max(1, tau * sr));
  const iMontee = Math.max(1, Math.floor(montee * sr));
  const iFinDouce = dureeMax !== undefined ? Math.max(1, Math.floor(0.008 * sr)) : 0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, env = amp;
  for (let i = i0; i < fin; i++) {
    const d = i - i0;
    const att = d < iMontee ? d / iMontee : 1;
    const queue = iFinDouce > 0 && fin - i < iFinDouce ? (fin - i) / iFinDouce : 1;
    const x = (alea() * 2 - 1) * env * att * queue;
    env *= k;
    const y = b0 * x + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    sortie[i] += y;
  }
}

/** Excite un micro-pli de panneau métallique : plusieurs modes inharmoniques amortis vite. */
function ajouterPliTole(
  sortie: Float32Array,
  sr: number,
  t0: number,
  fBase: number,
  tau: number,
  amp: number,
  qBase: number,
  alea: () => number,
) {
  const nbModes = 4 + (alea() > 0.55 ? 1 : 0);
  // Transitoire sec d'amorce de pli (bruit large bande court)
  ajouterBruitBP(sortie, sr, t0, fBase * (1.25 + alea() * 0.45), 1.3 + alea() * 0.6, tau * 0.55, amp * 1.1, alea, 0.0012);
  for (let m = 0; m < nbModes; m++) {
    const ratio = RATIOS_TOLE[m] * (0.94 + alea() * 0.12);
    const freq = fBase * ratio;
    if (freq > 2500 || freq < 175) continue;
    const poids = m === 0 ? 0.58 : 0.72 / (1 + m * 0.5);
    const tauMode = tau * (0.9 - m * 0.12) * (0.85 + alea() * 0.3);
    const q = borner(qBase * (0.78 + alea() * 0.28), 1.05, 1.9);
    ajouterBruitBP(sortie, sr, t0 + alea() * 0.0025, freq, q, tauMode, amp * poids, alea, 0.0015);
  }
}

/** Souffle saccadé (tôle qui frotte/se déchire ou feuillage), modulé en amplitude. */
function ajouterTexture(
  sortie: Float32Array,
  sr: number,
  t0: number,
  duree: number,
  f0: number,
  q: number,
  tau: number,
  amp: number,
  rugosite: number,
  pasMs: number,
  alea: () => number,
) {
  const n = sortie.length;
  const i0 = Math.floor(t0 * sr);
  const fin = Math.min(n, i0 + Math.floor(duree * sr));
  if (i0 >= fin || amp <= 0) return;
  const fc = borner(f0, 60, sr * 0.42);
  const w = (2 * Math.PI * fc) / sr;
  const alpha = Math.sin(w) / (2 * q);
  const a0 = 1 + alpha;
  const b0 = alpha / a0;
  const b2 = -alpha / a0;
  const a1 = (-2 * Math.cos(w)) / a0;
  const a2 = (1 - alpha) / a0;
  const pasM = Math.max(1, Math.floor((pasMs / 1000) * sr));
  const lisseM = 1 / Math.max(1, 0.0028 * sr);
  const iMontee = Math.max(1, Math.floor(0.006 * sr));
  const iFin = Math.max(1, Math.floor(0.03 * sr));
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, mod = 0.6, cible = 0.6;
  for (let i = i0; i < fin; i++) {
    const d = i - i0;
    if (d % pasM === 0) cible = Math.max(0.04, 1 - rugosite * Math.pow(alea(), 0.7));
    mod += (cible - mod) * lisseM;
    const t = d / sr;
    const att = d < iMontee ? d / iMontee : 1;
    const finEnv = fin - i < iFin ? (fin - i) / iFin : 1;
    const env = amp * mod * att * finEnv * Math.exp(-t / Math.max(0.015, tau));
    const x = alea() * 2 - 1;
    const y = b0 * x + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    sortie[i] += y * env;
  }
}

/**
 * Synthétise un léger bruit d'éclats de verre (quelques tintements brefs entre 2,1 et 4,5 kHz).
 * Utilisable seul (éclatement d'une vitre) ou mélangé très bas sous la tôle.
 */
export function synthetiserVerre(sr: number, intensite: number, graine: number): Float32Array<ArrayBuffer> {
  const u = borner(intensite, 0.1, 1);
  const alea = creerAlea(graine * 31 + 917);
  const duree = 0.22 + 0.16 * u;
  const n = Math.floor(duree * sr);
  const out = new Float32Array(n);
  const nb = Math.round(7 + 7 * u);
  for (let i = 0; i < nb; i++) {
    // Premiers fragments groupés, puis quelques petits éclats dispersés
    const t = Math.pow(alea(), 1.35) * (duree - 0.045);
    const freq = 2150 + alea() * 2250;
    const tau = 0.0055 + alea() * 0.011;
    const amp = (0.35 + alea() * 0.65) * (1 - 0.45 * (t / duree));
    // Double partiel cristallin très amorti (pas de cloche)
    ajouterBruitBP(out, sr, t, freq, 9.5 + alea() * 6, tau, amp, alea, 0.0005);
    if (freq * 1.41 < 4650) {
      ajouterBruitBP(out, sr, t + 0.0008, freq * (1.32 + alea() * 0.18), 8 + alea() * 5, tau * 0.72, amp * 0.42, alea, 0.0005);
    }
  }
  // Passe-haut 1,5 kHz et passe-bas 4,7 kHz : fin et léger, jamais perçant
  const kh = Math.exp((-2 * Math.PI * 1500) / sr);
  const kl = 1 - Math.exp((-2 * Math.PI * 4650) / sr);
  let hpX = 0, hpY = 0, lp1 = 0, lp2 = 0, pic = 1e-6;
  for (let i = 0; i < n; i++) {
    const x = out[i];
    hpY = kh * (hpY + x - hpX);
    hpX = x;
    lp1 += (hpY - lp1) * kl;
    lp2 += (lp1 - lp2) * kl;
    out[i] = lp2;
    const a = Math.abs(lp2);
    if (a > pic) pic = a;
  }
  const sortie = Math.floor(0.025 * sr);
  const norm = 0.85 / pic;
  for (let i = 0; i < n; i++) out[i] *= norm * Math.min(1, (n - 1 - i) / sortie);
  return out;
}

function rms(buf: Float32Array): number {
  let e = 0;
  for (let i = 0; i < buf.length; i++) e += buf[i] * buf[i];
  return Math.sqrt(e / Math.max(1, buf.length));
}

/**
 * Synthétise un bruit de collision réaliste :
 * - Grave limité au tout premier instant (< 60 ms, sans descente de hauteur)
 * - Transitoire bref selon la matière
 * - Froissement irrégulier de tôle (modes inharmoniques amortis vite, 180–2 500 Hz)
 * - Plastique cassant, raclement si glisse > 0, verre très discret si verre === true
 */
export function synthetiserFroissement(sr: number, p: ParametresChoc): Float32Array<ArrayBuffer> {
  const u = borner(p.intensite, 0.08, 1);
  const glisse = borner(p.glisse ?? 0, 0, 1);
  const alea = creerAlea(p.graine * 131 + 17 + (p.matiere.charCodeAt(0) * 97));

  const dureeBase =
    p.matiere === "sol" ? 0.14 + 0.24 * u :
    p.matiere === "moto" ? 0.15 + 0.34 * u :
    p.matiere === "poteau" ? 0.18 + 0.35 * u :
    p.matiere === "vegetation" ? 0.18 + 0.34 * u :
    0.16 + 0.44 * u; // voiture / mur : 195 ms (petit) -> 380 ms (moyen) -> 600 ms (frontal 90)
  const duree = Math.min(0.62, dureeBase + glisse * 0.04);
  const n = Math.floor(duree * sr);
  const corps = new Float32Array(n);

  // 1) Épaississement grave strictement confiné à < 60 ms, SANS descente de fréquence.
  const ampGrave =
    p.matiere === "vegetation" ? 0.85 :
    p.matiere === "moto" ? 1.85 :
    p.matiere === "poteau" ? 1.75 :
    p.matiere === "sol" ? 2.6 :
    2.45;
  ajouterBruitBP(corps, sr, 0, 86 + alea() * 14, 0.9, 0.017 + 0.004 * u, ampGrave * (0.9 + 0.35 * u), alea, 0.0022, 0.056);

  // 2) Impact initial très bref (0–25 ms) + corps bas-médium (160–550 Hz).
  ajouterBruitBP(corps, sr, 0, 210 + alea() * 75, 0.65, 0.028 + 0.024 * u, 1.7 + 0.5 * u, alea, 0.0016, 0.105);
  ajouterBruitBP(corps, sr, 0.002, 760 + alea() * 480, 0.55, 0.015 + 0.016 * u, 1.0 + 0.25 * u, alea, 0.0012);

  if (p.matiere === "vegetation") {
    // Bois sec qui casse + frottement de feuillage doux (pas de tôle).
    const nbBranches = Math.round(4 + 18 * u);
    for (let i = 0; i < nbBranches; i++) {
      const t = 0.008 + Math.pow(alea(), 1.3) * (duree * 0.72);
      const f = 550 + alea() * 1650;
      const tau = 0.006 + alea() * 0.014;
      ajouterBruitBP(corps, sr, t, f, 1.8 + alea() * 1.4, tau, (0.45 + alea() * 0.6) * (1 - 0.55 * (t / duree)), alea, 0.001);
    }
    ajouterTexture(corps, sr, 0.01, duree - 0.03, 950 + alea() * 250, 0.65, duree * 0.42, 1.05 + 0.4 * u, 0.78, 12, alea);
    ajouterTexture(corps, sr, 0.02, duree - 0.04, 1850 + alea() * 350, 0.8, duree * 0.32, 0.65 + 0.25 * u, 0.85, 9, alea);
  } else if (p.matiere === "sol") {
    // Butée de suspension + gomme/bas de caisse sur bitume (spectre large, aucun pic).
    ajouterBruitBP(corps, sr, 0.004, 240 + alea() * 60, 0.55, 0.036 + 0.02 * u, 1.35, alea, 0.003);
    ajouterTexture(corps, sr, 0.01, duree - 0.03, 560 + alea() * 140, 0.55, 0.07 + 0.055 * u, 1.05 + 0.45 * u, 0.76, 10, alea);
    ajouterTexture(corps, sr, 0.012, duree - 0.035, 1180 + alea() * 220, 0.65, 0.055 + 0.04 * u, 0.65 + 0.3 * u, 0.82, 8, alea);
    const nbTicks = Math.round(4 + 10 * u);
    for (let i = 0; i < nbTicks; i++) {
      const t = 0.01 + alea() * Math.min(0.16, duree * 0.6);
      ajouterPliTole(corps, sr, t, 320 + alea() * 540, 0.01 + alea() * 0.012, (0.3 + alea() * 0.35) * (1 - t / duree), 1.75, alea);
    }
  } else if (p.matiere === "poteau") {
    // Choc tubulaire métallique creux (Q modéré, zéro cloche) + petits rebonds de mât.
    ajouterPliTole(corps, sr, 0.012, 330 + alea() * 90, 0.032 + 0.014 * u, 1.05, 1.85, alea);
    ajouterPliTole(corps, sr, 0.026, 520 + alea() * 140, 0.024 + 0.012 * u, 0.85, 1.8, alea);
    ajouterTexture(corps, sr, 0.014, Math.min(0.26, duree * 0.6), 560, 0.6, 0.085 + 0.055 * u, 1.05, 0.82, 9, alea);
    const nbPlis = Math.round(5 + 16 * u);
    for (let i = 0; i < nbPlis; i++) {
      const t = 0.02 + Math.pow(alea(), 1.2) * (duree * 0.56);
      ajouterPliTole(corps, sr, t, 310 + alea() * 680, 0.012 + alea() * 0.016, (0.36 + alea() * 0.45) * (1 - 0.55 * (t / duree)), 1.8, alea);
    }
    // Un ou deux petits rebonds sourds de poteau couché sur le choc fort
    if (u > 0.35) {
      const tb = 0.21 + alea() * 0.09;
      if (tb < duree - 0.06) {
        ajouterPliTole(corps, sr, tb, 290 + alea() * 110, 0.018, 0.42 * u, 1.8, alea);
        ajouterBruitBP(corps, sr, tb, 190 + alea() * 60, 0.75, 0.02, 0.38 * u, alea, 0.002);
      }
    }
  } else {
    // Voiture, mur ou moto : froissement de tôle structuré en vagues irrégulières.
    const estMoto = p.matiere === "moto";
    const estMur = p.matiere === "mur";

    // Couche de tôle qui se plisse (texture très saccadée, spectre large sans bosse).
    ajouterTexture(corps, sr, 0.008, Math.min(0.32 + 0.24 * u, duree - 0.03), estMoto ? 540 + alea() * 140 : 390 + alea() * 110, 0.55, 0.06 + 0.085 * u, 0.85 + 0.45 * u, 0.96, estMoto ? 7 : 8, alea);
    ajouterTexture(corps, sr, 0.016, Math.min(0.26 + 0.22 * u, duree - 0.04), estMoto ? 1320 + alea() * 260 : 980 + alea() * 260, 0.58, 0.048 + 0.065 * u, 0.58 + 0.35 * u, 0.97, 5.5, alea);
    ajouterTexture(corps, sr, 0.012, Math.min(0.24 + 0.2 * u, duree - 0.04), estMoto ? 2250 : 1950, 0.62, 0.042 + 0.055 * u, 0.38 + 0.25 * u, 0.95, 5, alea);
    if (estMur) {
      // Choc contre surface dure : attaque bas-médium plus compacte et sèche.
      ajouterBruitBP(corps, sr, 0, 175 + alea() * 40, 0.9, 0.024, 1.65, alea, 0.0015, 0.075);
    }

    // Nombre et étalement des micro-craquements : petit = simple "toc", grand = dense et long.
    const nbPlis = estMoto
      ? Math.round(7 + 36 * Math.pow(u, 1.15))
      : Math.round(6 + 62 * Math.pow(u, 1.18));
    const nbVagues = u < 0.28 ? 1 : u < 0.68 ? 2 : 3;
    const centres = [0.02, 0.095 + alea() * 0.035, 0.22 + alea() * 0.055];
    const fenetres = [0.085 + 0.055 * u, 0.13 + 0.08 * u, 0.16 + 0.1 * u];

    for (let i = 0; i < nbPlis; i++) {
      const v = i % nbVagues;
      const spread = alea() * fenetres[v] * (0.6 + 0.65 * alea());
      const t = Math.min(duree - 0.05, Math.max(0.006, centres[v] + spread * (alea() < 0.3 ? 0.35 : 1)));
      // Plus d'énergie dans les 130 premières ms, queue encore riche et craquante
      const poidsTemps = Math.exp(-t / (0.095 + 0.145 * u));
      const fBase = estMoto ? 300 + alea() * 680 : 190 + alea() * 560;
      const tau = (estMoto ? 0.007 : 0.009) + alea() * (0.013 + 0.008 * u);
      const amp = (0.4 + alea() * 0.6) * (0.55 + 0.65 * poidsTemps) * (v === 0 ? 1 : v === 1 ? 0.82 : 0.6);
      ajouterPliTole(corps, sr, t, fBase, tau, amp, estMoto ? 2.1 : 1.95, alea);
    }

    // Plastique de pare-chocs qui casse (craquements secs et brefs dans l'attaque).
    const nbPlastique = Math.round(1 + 6 * u);
    for (let i = 0; i < nbPlastique; i++) {
      const t = 0.005 + Math.pow(alea(), 1.5) * Math.min(0.14, 0.045 + 0.1 * u);
      const f = 820 + alea() * 1450;
      ajouterBruitBP(corps, sr, t, f, 1.5 + alea() * 1.1, 0.004 + alea() * 0.0065, 0.52 + alea() * 0.48, alea, 0.0006);
    }

    // Quelques petits rebonds de débris légers à la fin sur choc moyen/fort.
    if (u > 0.42) {
      let tr = 0.24 + alea() * 0.06;
      const finReb = duree - 0.06;
      let ar = 0.34 * u;
      while (tr < finReb && ar > 0.08) {
        ajouterBruitBP(corps, sr, tr, 540 + alea() * 720, 1.9, 0.008 + alea() * 0.009, ar, alea, 0.001);
        tr += 0.055 + alea() * 0.075;
        ar *= 0.66;
      }
    }
  }

  // 3) Part de glissement (raclement métallique court intégré au choc).
  if (glisse > 0.08) {
    const fBase = p.matiere === "vegetation" ? 760 : 1150;
    ajouterTexture(corps, sr, 0.015, duree - 0.035, fBase, 1.1, duree * 0.65, glisse * 1.15, 0.88, 6, alea);
    ajouterTexture(corps, sr, 0.02, duree - 0.04, fBase * 1.72, 1.25, duree * 0.55, glisse * 0.62, 0.9, 5, alea);
  }

  // Filtrage de la couche tôle/impact : passe-haut 38 Hz (zéro rumble/DC) + passe-bas doux 2 pôles à 3,6 kHz.
  const kh = Math.exp((-2 * Math.PI * 38) / sr);
  const fcLP = p.matiere === "moto" ? 3750 : 3450;
  const kl = 1 - Math.exp((-2 * Math.PI * fcLP) / sr);
  let hpX = 0, hpY = 0, lp1 = 0, lp2 = 0, picCorps = 1e-6;
  for (let i = 0; i < n; i++) {
    const sat = Math.tanh((corps[i] + 0.08 * corps[i] * Math.abs(corps[i])) * 1.18);
    hpY = kh * (hpY + sat - hpX);
    hpX = sat;
    lp1 += (hpY - lp1) * kl;
    lp2 += (lp1 - lp2) * kl;
    corps[i] = lp2;
    const a = Math.abs(lp2);
    if (a > picCorps) picCorps = a;
  }
  const sortie = Math.floor(0.038 * sr);
  const normCorps = 0.88 / picCorps;
  for (let i = 0; i < n; i++) corps[i] *= normCorps * Math.min(1, (n - 1 - i) / sortie);

  // 4) Verre très discret (12,5 dB sous la tôle, retardé de 25 à 45 ms), seulement si vitre/optique cassée.
  if (p.verre) {
    const vRaw = synthetiserVerre(sr, u, p.graine + 503);
    const vAlign = new Float32Array(n);
    const decal = Math.floor((0.028 + alea() * 0.018) * sr);
    for (let i = 0; i < vRaw.length && decal + i < n; i++) vAlign[decal + i] = vRaw[i];
    const rCorps = rms(corps);
    const rVerre = rms(vAlign);
    if (rVerre > 1e-6 && rCorps > 1e-6) {
      // Cale le verre exactement à -12,5 dB sous le RMS de la couche tôle/impact.
      const gainVerre = (rCorps * Math.pow(10, -12.5 / 20)) / rVerre;
      for (let i = 0; i < n; i++) corps[i] += vAlign[i] * gainVerre;
    }
  }

  // Sécurité finale : retrait du DC et normalisation douce si verre a légèrement relevé la crête.
  let moy = 0, pic = 1e-6;
  for (let i = 0; i < n; i++) moy += corps[i];
  moy /= Math.max(1, n);
  for (let i = 0; i < n; i++) {
    corps[i] -= moy;
    const a = Math.abs(corps[i]);
    if (a > pic) pic = a;
  }
  const echelle = pic > 0.92 ? 0.92 / pic : 1;
  if (echelle < 1) for (let i = 0; i < n; i++) corps[i] *= echelle;
  return corps;
}

/**
 * Synthétise une boucle sans couture de frottement continu (barrière métallique ou bitume).
 * Douce, rugueuse et sans sifflement strident.
 */
export function synthetiserRaclement(
  sr: number,
  matiere: "metal" | "sol",
  graine: number,
  duree = 1.6,
): Float32Array<ArrayBuffer> {
  const n = Math.floor(duree * sr);
  const fondu = Math.floor(0.09 * sr);
  const brut = new Float32Array(n + fondu);
  const alea = creerAlea(graine * 197 + (matiere === "metal" ? 13 : 71));
  const dureeBrute = brut.length / sr;

  const bandes: readonly [number, number, number, number][] =
    matiere === "metal"
      ? [
          [290, 0.85, 0.72, 13],
          [690, 0.95, 0.68, 8],
          [1180, 1.0, 0.58, 5.5],
          [1820, 1.05, 0.48, 4.5],
          [2520, 1.05, 0.32, 4.0],
        ]
      : [
          [240, 0.65, 0.82, 16],
          [560, 0.7, 0.68, 10],
          [1120, 0.8, 0.48, 7.5],
          [1880, 0.9, 0.3, 6.0],
        ];

  for (const [f, q, amp, pasMs] of bandes) {
    ajouterTexture(brut, sr, 0, dureeBrute, f + (alea() - 0.5) * 35, q, 1000, amp, 0.94, pasMs, alea);
  }

  // Broutage d'adhérence-glissement (petites dents métalliques irrégulières contre la glissière).
  const nbAccrocs = matiere === "metal" ? 68 : 24;
  for (let i = 0; i < nbAccrocs; i++) {
    const t = alea() * (dureeBrute - 0.05);
    const f = matiere === "metal" ? 420 + alea() * 1950 : 320 + alea() * 980;
    ajouterBruitBP(brut, sr, t, f, matiere === "metal" ? 2.0 : 1.35, 0.006 + alea() * 0.012, 0.45 + alea() * 0.55, alea, 0.0012);
    if (matiere === "metal" && alea() > 0.55) {
      ajouterPliTole(brut, sr, t + 0.002, 260 + alea() * 520, 0.008 + alea() * 0.009, 0.28 + alea() * 0.28, 1.9, alea);
    }
  }

  // Fondu croisé circulaire pour une boucle sans couture.
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = brut[i];
  for (let i = 0; i < fondu; i++) {
    const u = i / fondu;
    out[i] = brut[i] * u + brut[n + i] * (1 - u);
  }

  // Filtrage propre (passe-haut 110 Hz, passe-bas 3,2 kHz) et normalisation douce.
  const kh = Math.exp((-2 * Math.PI * 110) / sr);
  const kl = 1 - Math.exp((-2 * Math.PI * (matiere === "metal" ? 3150 : 2650)) / sr);
  let hpX = 0, hpY = 0, lp1 = 0, lp2 = 0, pic = 1e-6;
  for (let i = 0; i < n; i++) {
    hpY = kh * (hpY + out[i] - hpX);
    hpX = out[i];
    lp1 += (hpY - lp1) * kl;
    lp2 += (lp1 - lp2) * kl;
    out[i] = lp2;
    const a = Math.abs(lp2);
    if (a > pic) pic = a;
  }
  const norm = 0.72 / pic;
  for (let i = 0; i < n; i++) out[i] *= norm;
  return out;
}
