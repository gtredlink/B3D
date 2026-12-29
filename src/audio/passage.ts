/**
 * Passage d'un rapport gaz ouverts, boîte à double embrayage ou commande assistée de moto : l'échappement d'origine, et rien d'autre.
 *
 * Pour faire tomber le régime sans lever le pied, le calculateur retarde l'allumage et en saute une partie. Les explosions qui restent finissent
 * dans la ligne : des bouffées de pression rondes et graves, à une fraction de la cadence du moteur, d'où le « prrout ». Sur un filet de gaz la
 * boîte prend son temps : un roulement long et feutré. À pleine charge près du rupteur le passage est expédié : un coup court et plein.
 * Le catalyseur et les silencieux de série étouffent tout ce qui dépasse 900 Hz : pas de claquement sec, qui serait celui d'une ligne libre. Une bonne part du son
 * tient entre 150 et 800 Hz : plus bas, un téléphone ou une console ne le rendrait pas et le moteur le couvrirait.
 */
export interface Passage {
  moto: boolean; cylindres: number;
  /** Régime au moment du passage (tr/min) et en part du rupteur ; gaz de 0 à 1. */
  tours: number; regime: number; charge: number;
}
const borne = (x: number) => Math.min(1, Math.max(0, x));

/** Durée de la coupure (s), puissance du coup (0 à 1), cadence des bouffées (Hz) et haut du spectre (Hz). */
export function decrirePassage(p: Passage) {
  const g = borne(p.charge), r = borne((p.regime - 0.15) / 0.8), feux = (p.tours * p.cylindres) / 120;
  return {
    duree: (0.30 - 0.16 * g ** 0.7) * (1.12 - 0.3 * r) * (p.moto ? 0.62 : 1),
    force: g < 0.06 ? 0 : p.moto ? (0.48 + 0.44 * g ** 1.3) * (0.5 + 0.5 * r ** 1.2) : (0.42 + 0.56 * g ** 0.6) * (0.6 + 0.4 * r),
    cadence: feux / Math.max(1, Math.round(feux / (p.moto ? 74 : 62))),
    haut: (p.moto ? 280 : 510) + (p.moto ? 240 : 340) * g * (0.35 + 0.65 * r),
  };
}

/** Son complet, crête inférieure à 1, entre -1 et 1. */
export function synthetiserPassage(sr: number, p: Passage, alea: () => number = Math.random): Float32Array<ArrayBuffer> {
  const { duree, force, cadence, haut } = decrirePassage(p), g = borne(p.charge), N = Math.ceil(sr * (duree + 0.14)), o = new Float32Array(N);
  if (force <= 0) return o;
  // Corps de la ligne : longue et large sur une auto, courte sur une moto ; les gros moteurs respirent plus bas.
  const taille = p.moto ? 1.42 : p.cylindres > 6 ? 0.88 : 1, f1 = (p.moto ? 68 : 84) * taille, f2 = (p.moto ? 138 : 176) * taille, f3 = 372 * taille, haute = p.moto ? 0 : 1, k = 1 - Math.exp((-6.2831853 * haut) / sr), kb = 1 - Math.exp((-6.2831853 * 190 * taille) / sr);
  const bouffees: { t: number; a: number; h: number; m: number }[] = [];
  for (let t = 0.002, i = 0; t < duree; i++) {
    const u = t / duree;
    // À pleine charge le premier coup porte tout ; sur un filet de gaz les bouffées s'éteignent doucement, de façon inégale.
    bouffees.push({ t, a: (Math.exp(-u * (0.9 + 2.2 * g)) * (1 - 0.35 * u)) * (0.7 + 0.6 * alea()), h: 0.95 + 0.1 * alea(), m: 0.6 + 0.8 * alea() });
    t += (1 / cadence) * (1 + 0.3 * u) * (0.87 + 0.26 * alea());
  }
  let b1 = 0, b2 = 0, l1 = 0, l2 = 0;
  for (let i = 0; i < N; i++) {
    const t = i / sr; let y = 0, souffle = 0;
    for (const b of bouffees) {
      const d = t - b.t; if (d < 0 || d > 0.11) continue;
      const m = 1 - Math.exp(-d / 0.0045);
      y += b.a * m * ((p.moto ? 1 : 0.55) * Math.sin(6.2831853 * f1 * b.h * d) * Math.exp(-d * 34) + (p.moto ? 0.46 : 1.05) * Math.sin(6.2831853 * f2 * b.h * d) * Math.exp(-d * 48) + haute * Math.sin(6.2831853 * f3 * b.h * d) * Math.exp(-d * 62));
      souffle += b.a * b.m * m * Math.exp(-d * 85);
    }
    // Souffle des gaz, tout en bas du spectre : la texture du « prrout », jamais un chuintement.
    b1 += (alea() * 2 - 1 - b1) * kb; b2 += (b1 - b2) * kb;
    y = Math.tanh((y + b2 * souffle * 3.4) * 1.25);
    l1 += (y - l1) * k; l2 += (l1 - l2) * k;
    o[i] = l2 * force * Math.min(1, (N - i) / (sr * 0.02));
  }
  return o;
}
