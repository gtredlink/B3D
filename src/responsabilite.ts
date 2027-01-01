// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Qui paie après un accrochage ? Règles du constat amiable, simplifiées : arrière contre avant, sens inverse, changement de file, priorité au carrefour.
 * Logique pure : `trafic.ts` témoigne de ce que faisait l'usager juste avant le choc, `main.ts` applique le verdict à la facture.
 */
/** Ce que la circulation sait de l'usager et du carrefour, relevé avant que le choc ne dévie tout le monde. */
export interface Temoignage {
  /** Déjà accidenté avant ce choc. */
  epave: boolean;
  /** Faute de conduite en cours. */
  faute: "distrait" | "priorite" | "ecart" | "vite" | null;
  /** Écart à l'axe de la route, positif du bon côté ; `null` sur une bretelle à sens unique. */
  axe: number | null;
  /** En train de changer de file, de doubler ou de contourner. */
  deboite: boolean;
  /** Carrefour où cela se passe. `feuJ`, `feuO` : au rouge en entrant. `rangJ`, `rangO` : importance des routes, 1 pour la plus grande. */
  noeud: { giratoire: boolean; engageO: boolean; dansAnneauJ: boolean; feuJ: boolean; feuO: boolean; rangJ: number | null; rangO: number; gaucheO: boolean } | null;
}
export interface Mobile { x: number; z: number; cap: number; vx: number; vz: number; dl: number; dL: number }
export interface Constat { joueur: Mobile; autre: Mobile; temoin: Temoignage; /** Le joueur vient de changer de file. */ deporteJ: boolean; /** Le joueur roulait hors de la chaussée. */ horsRoute: boolean }
/** `part` : ce qui reste à la charge du joueur, 0 = l'autre a tous les torts. */
export interface Verdict { part: 0 | 0.5 | 1; motif: string }

const ARRET = 1, tourner = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const non = (motif: string): Verdict => ({ part: 0, motif }), oui = (motif: string): Verdict => ({ part: 1, motif });

export function juger({ joueur: j, autre: o, temoin: t, deporteJ, horsRoute }: Constat): Verdict {
  const s = Math.sin(o.cap), c = Math.cos(o.cap), dx = j.x - o.x, dz = j.z - o.z, lo = dx * s - dz * c, la = dx * c + dz * s, ecart = Math.abs(tourner(j.cap - o.cap));
  const vJ = Math.hypot(j.vx, j.vz), avance = j.vx * Math.sin(j.cap) - j.vz * Math.cos(j.cap), partage: Verdict = t.faute ? non("l'autre conducteur a fait une faute") : { part: 0.5, motif: "torts partagés" };
  if (t.epave) {
    // Une épave qui glisse encore sur nous, ou un accident dans lequel on arrive.
    const L = Math.hypot(dx, dz) || 1, versJ = (o.vx * dx + o.vz * dz) / L, versO = -(j.vx * dx + j.vz * dz) / L;
    return versJ > versO ? non("un véhicule accidenté vous a percuté") : oui("vous avez heurté un véhicule accidenté");
  }
  const face = ecart > 2.3 && !t.noeud?.engageO;
  if (face) {
    if (t.axe === null) return oui("vous rouliez à contresens");
    // Même axe vu des deux côtés : chacun doit garder tout son gabarit à droite, à un rétroviseur près.
    const empieteO = t.axe - o.dl < -0.25, empieteJ = -(la + t.axe) - j.dl < -0.25;
    if (empieteO !== empieteJ) return empieteO ? non("l'autre véhicule roulait de votre côté") : oui("vous rouliez du mauvais côté");
    return vJ < ARRET && !empieteJ ? non("vous étiez à l'arrêt") : partage;
  }
  if (avance < -0.5) return oui("vous reculiez");
  if (vJ < ARRET) return non("vous étiez à l'arrêt");
  if (ecart < 0.8) {
    const bout = (j.dL + o.dL) * 0.6;
    if (lo > bout) return deporteJ && !t.deboite ? oui("vous lui avez coupé la route") : non("il vous a percuté par l'arrière");
    if (lo < -bout) return oui("vous l'avez percuté par l'arrière");
    if (t.deboite !== deporteJ) return t.deboite ? non("l'autre véhicule changeait de file") : oui("vous changiez de file");
    return partage;
  }
  const n = t.noeud;
  if (n) {
    if (n.feuJ !== n.feuO) return n.feuJ ? oui("vous êtes passé au feu rouge") : non("l'autre véhicule est passé au feu rouge");
    if (n.giratoire) return n.dansAnneauJ === n.engageO ? partage : n.dansAnneauJ ? non("vous étiez déjà dans le rond-point") : oui("il était déjà dans le rond-point");
    if (t.faute === "priorite") return non("il vous a refusé la priorité");
    if (horsRoute) return oui("vous arriviez de l'extérieur de la route");
    // Sens inverse : qui tourne à gauche laisse passer.
    if (ecart > 2.3) return n.gaucheO ? non("il a tourné à gauche devant vous") : partage;
    if (n.rangJ === null) return partage;
    if (n.rangJ !== n.rangO) return n.rangJ > n.rangO ? oui("il était sur la route prioritaire") : non("vous étiez sur la route prioritaire");
    return tourner(o.cap - j.cap) < 0 ? oui("il venait de votre droite") : non("vous veniez de sa droite");
  }
  if (horsRoute) return oui("vous arriviez de l'extérieur de la route");
  if (t.deboite) return non("l'autre véhicule changeait de file");
  return deporteJ ? oui("vous avez coupé sa trajectoire") : partage;
}
/** Réparation du véhicule d'en face selon ce qu'il encaisse (m/s) : une aile vers 5, une épave au-delà de 20. Sans assurance, c'est au responsable de la payer. */
export function coutAutrui(vn: number, o: { lourd?: boolean; deux?: boolean; velo?: boolean }): number {
  if (vn < 1.5) return 0; const valeur = o.velo ? 900 : o.deux ? 7_000 : o.lourd ? 60_000 : 14_000, c = (300 + 22 * vn * vn) * (o.velo ? 0.3 : o.deux ? 0.7 : o.lourd ? 1.8 : 1);
  return Math.round(Math.min(valeur, c) / 10) * 10;
}
/** Un même accident : les chocs qui suivent le premier, contre un mur ou une autre voiture, gardent son verdict. */
export const SUITE_ACCIDENT = 4;
