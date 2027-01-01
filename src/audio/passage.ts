// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Passage d'un rapport gaz ouverts, boîte à double embrayage ou commande assistée de moto : l'échappement d'origine, et rien d'autre.
 *
 * Pour faire tomber le régime sans lever le pied, le calculateur retarde l'allumage et en saute une partie. Les explosions qui restent finissent
 * dans la ligne : des bouffées de pression rondes et graves, à une fraction de la cadence du moteur, d'où le « prrout ». Sur un filet de gaz la
 * boîte prend son temps : à bas régime on n'entend rien ou presque, à mi-régime un roulement long et feutré. Plus le couple à effacer est grand,
 * plus la coupure est franche et brève : à pleine charge près du rupteur, un coup court, plein et un peu explosif.
 * Le catalyseur et les silencieux de série étouffent tout ce qui dépasse 900 Hz : pas de claquement sec, qui serait celui d'une ligne libre. Une bonne part du son
 * tient entre 150 et 800 Hz : plus bas, un téléphone ou une console ne le rendrait pas et le moteur le couvrirait.
 */
export interface Passage {
  moto: boolean; cylindres: number;
  /** Régime au moment du passage (tr/min) et en part du rupteur ; gaz de 0 à 1. */
  tours: number; regime: number; charge: number;
  /** Petit haut-parleur (téléphone) : les mêmes bouffées sonnent aussi dans le médium, seul registre qu'il rende. 0 ailleurs. */
  medium?: number;
}
const borne = (x: number) => Math.min(1, Math.max(0, x));

/** Durée de la coupure (s), puissance du coup (0 à 1), part explosive (0 à 1), cadence des bouffées (Hz) et haut du spectre (Hz). */
export function decrirePassage(p: Passage) {
  const g = borne(p.charge), r = borne((p.regime - 0.15) / 0.8), feux = (p.tours * p.cylindres) / 120;
  // Peu de gaz brûlés à bas régime, donc rien à entendre ; sous charge le bruit naît plus tôt dans le compte-tours.
  const e = borne((p.regime - 0.24 + 0.1 * g) / 0.26), eveil = e * e * (3 - 2 * e);
  return {
    duree: (0.32 - 0.19 * g ** 0.6) * (1.12 - 0.3 * r) * (p.moto ? 0.62 : 1),
    force: g < 0.06 ? 0 : eveil * (p.moto ? (0.24 + 0.68 * g) * (0.5 + 0.5 * r ** 1.2) : (0.16 + 0.84 * g ** 0.75) * (0.55 + 0.45 * r)),
    explosif: (g * r) ** 2,
    cadence: feux / Math.max(1, Math.round(feux / (p.moto ? 74 : 62))),
    haut: (p.moto ? 280 : 510) + (p.moto ? 240 : 340) * g * (0.35 + 0.65 * r),
  };
}

/** Son complet, crête inférieure à 1, entre -1 et 1. */
export function synthetiserPassage(sr: number, p: Passage, alea: () => number = Math.random): Float32Array<ArrayBuffer> {
  const { duree, force, explosif, cadence, haut } = decrirePassage(p), g = borne(p.charge), N = Math.ceil(sr * (duree + 0.14)), o = new Float32Array(N);
  if (force <= 0) return o;
  // Corps de la ligne : longue et large sur une auto, courte sur une moto ; les gros moteurs respirent plus bas.
  const taille = p.moto ? 1.42 : p.cylindres > 6 ? 0.88 : 1, f1 = (p.moto ? 68 : 84) * taille, f2 = (p.moto ? 138 : 176) * taille, f3 = 372 * taille, haute = p.moto ? 0 : 1, k = 1 - Math.exp((-6.2831853 * haut) / sr), kb = 1 - Math.exp((-6.2831853 * 190 * taille) / sr);
  const medium = p.moto ? 0 : (p.medium ?? 0) * (0.35 + 0.65 * g), m1 = 690 * taille, m2 = 1130 * taille, km = 1 - Math.exp((-6.2831853 * 1500) / sr);
  const montee = 0.0045 - 0.0016 * explosif;
  const bouffees: { t: number; a: number; h: number; m: number }[] = [];
  for (let t = 0.002, i = 0; t < duree; i++) {
    const u = t / duree;
    // À pleine charge le premier coup porte tout ; sur un filet de gaz les bouffées s'éteignent doucement, de façon inégale.
    bouffees.push({ t, a: (Math.exp(-u * (0.9 + 2.2 * g)) * (1 - 0.35 * u)) * (0.7 + 0.6 * alea()) * (i ? 1 : 1 + 0.9 * explosif), h: 0.95 + 0.1 * alea(), m: 0.6 + 0.8 * alea() });
    t += (1 / cadence) * (1 + 0.3 * u) * (0.87 + 0.26 * alea());
  }
  let b1 = 0, b2 = 0, l1 = 0, l2 = 0, h1 = 0, h2 = 0;
  for (let i = 0; i < N; i++) {
    const t = i / sr; let y = 0, souffle = 0, z = 0;
    for (const b of bouffees) {
      const d = t - b.t; if (d < 0 || d > 0.11) continue;
      const m = 1 - Math.exp(-d / montee);
      y += b.a * m * ((p.moto ? 1 : 0.55) * Math.sin(6.2831853 * f1 * b.h * d) * Math.exp(-d * 34) + (p.moto ? 0.46 : 1.05) * Math.sin(6.2831853 * f2 * b.h * d) * Math.exp(-d * 48) + haute * Math.sin(6.2831853 * f3 * b.h * d) * Math.exp(-d * 62));
      if (medium) z += b.a * m * (Math.sin(6.2831853 * m1 * b.h * d) + 0.55 * Math.sin(6.2831853 * m2 * b.h * d)) * Math.exp(-d * 105);
      souffle += b.a * b.m * m * Math.exp(-d * 85);
    }
    // Souffle des gaz, tout en bas du spectre : la texture du « prrout », jamais un chuintement.
    b1 += (alea() * 2 - 1 - b1) * kb; b2 += (b1 - b2) * kb;
    y = Math.tanh((y + b2 * souffle * 3.4) * 1.25);
    l1 += (y - l1) * k; l2 += (l1 - l2) * k;
    h1 += (z - h1) * km; h2 += (h1 - h2) * km;
    o[i] = (l2 + h2 * medium * 0.38) * force * Math.min(1, (N - i) / (sr * 0.02));
  }
  return o;
}
