// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Ce qu'un choc fait à un corps. Le risque suit la variation de vitesse subie (ce que le choc retire ou ajoute à l'allure), pas la vitesse affichée :
 * freiner de 130 à 0 en cent mètres ne blesse pas, perdre 60 km/h en un dixième de seconde oui.
 *
 * Courbes : Lubbe, Wu, Jeppsson 2022 (doi 10.55329/vfma7555), accidents relevés en Allemagne, risque selon la vitesse de rapprochement et l'âge. Entre deux voitures
 * de même masse, chacune subit la moitié de cette vitesse. Côté et arrière : Augenstein et al. 2003 donne une courbe par sens de choc ; on n'en garde que le rapport à la face,
 * ses risques absolus (voitures des années 1990) étant bien plus hauts.
 */
export type Sens = "face" | "cote" | "oppose" | "arriere";
export type Blessure = "indemne" | "legere" | "serieuse" | "grave";
/** Conducteur d'âge moyen. */
const AGE = 40, MS = 3.6;
const logit = (z: number) => 1 / (1 + Math.exp(-z));

/** Choc de face aussi dangereux, m/s. `cote` : côté du conducteur ; `oppose` : côté passager. */
export function equivalentFace(dv: number, sens: Sens): number {
  // Droites de l'étude de 2003, ramenées de milles par heure en m/s : même risque de face et dans ce sens.
  const v = Math.max(0, dv), r = sens === "cote" ? 0.26 + 1.55 * v : sens === "oppose" ? 1.194 * v - 1.27 : sens === "arriere" ? 1.16 * v - 5.54 : v;
  return v === 0 ? 0 : Math.max(0, r);
}
/** Le même, pour un choc reçu suivant la normale locale (x à droite, z vers l'arrière) : en biais, chaque sens compte pour sa part. Conducteur à gauche. */
export function equivalentChoc(dv: number, nx: number, nz: number): number {
  const l = nx * nx + nz * nz; if (l < 1e-9) return equivalentFace(dv, "face"); const f = (nz * nz) / l;
  return f * equivalentFace(dv, nz > 0 ? "face" : "arriere") + (1 - f) * equivalentFace(dv, nx > 0 ? "cote" : "oppose");
}
/** Risques, de 0 à 1 : blessure au moins modérée, au moins grave. En voiture, `v` est l'équivalent de face ; à deux-roues, la vitesse de rapprochement : rien n'amortit. */
export function risques(v: number, qui: "voiture" | "moto" | "velo"): { moderee: number; grave: number } {
  const k = Math.max(0, v) * MS; if (k < 1) return { moderee: 0, grave: 0 };
  if (qui === "moto") return { moderee: logit(-2.965 + 0.047 * k + 0.01 * AGE), grave: logit(-4.555 + 0.04 * k + 0.011 * AGE) };
  if (qui === "velo") return { moderee: logit(-3.231 + 0.052 * k + 0.019 * AGE), grave: logit(-7.467 + 0.079 * k + 0.047 * AGE) };
  return { moderee: logit(-4.255 + 0.06 * k + 0.01 * AGE), grave: logit(-7.654 + 0.082 * k + 0.021 * AGE) };
}
/** Un blessé grave sur cinq : le seuil des secours américains pour viser un grand hôpital. Un sur dix à deux-roues, où l'on se méfie plus tôt. */
export function blessure(v: number, qui: "voiture" | "moto" | "velo"): Blessure {
  const r = risques(v, qui);
  return r.grave >= (qui === "voiture" ? 0.2 : 0.1) ? "grave" : r.moderee >= 0.3 ? "serieuse" : r.moderee >= 0.1 ? "legere" : "indemne";
}
const ORDRE: Blessure[] = ["indemne", "legere", "serieuse", "grave"];
export const pire = (a: Blessure | undefined, b: Blessure): Blessure => (a && ORDRE.indexOf(a) > ORDRE.indexOf(b) ? a : b);
/** Décélération moyenne, en g, si la vitesse change en un dixième de seconde, durée courante d'un choc de voiture. */
export const gMoyen = (dv: number) => dv / 0.1 / 9.81;
