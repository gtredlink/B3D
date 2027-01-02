// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Barème de carrosserie : prix des pièces, temps de pose et peinture d'un accident, élément par élément, pour chaque véhicule. Euros TTC.
 *
 * Repères : pièces 51 %, main-d'œuvre 39 % et peinture 10 % d'une facture moyenne ; bouclier avant complet de 860 à 2 000 € et jeu d'optiques de 2 000 à 5 500 €
 * sur une voiture courante récente ; coussins de 400 à 1 000 € pièce, plus leur calculateur. Une pièce ne suit pas tout à fait le prix de la voiture :
 * dix fois plus chère, elle coûte environ sept fois plus à habiller. L'heure de carrossier, elle, varie peu.
 */
import type { EtatDegats } from "./degats.ts";
import { FRONTAUX, RIDEAU_D, RIDEAU_G } from "./airbags.ts";
import { A_PEINDRE, A_POLIR, partsRayees } from "./rayures.ts";

export interface Bareme {
  /** Valeur du véhicule : au-delà d'une part, on ne répare plus. */ prix: number; /** Prix d'époque du modèle, qui fait celui des pièces. */ base: number; genre: "voiture" | "moto";
  /** Prix des pièces face à une voiture courante de même valeur. */ indice: number;
  electrique: boolean;
}
export interface LignePiece { nom: string; cout: number; piece: number; main: number }

/** Écarts connus entre constructeurs : pièces bon marché ou, à l'inverse, faites à la demande. 1 pour les autres. */
const INDICES: Record<string, number> = {
  Dumbrava: 0.75, Fornace: 0.9, Cévenole: 0.95, Rochevert: 1.05, Arnfeld: 1.15, Brennwald: 1.15, Markstein: 1.15, Pfalzer: 1.3, Solvang: 1.2, Vintersund: 1.1, Sumavia: 1.0, Bixiao: 1.0, Muyun: 0.95, Haneul: 1.1, Karam: 1.05,
  Fioravalle: 1.35, Leonazzi: 1.35, Montaldi: 1.2, Baronval: 1.4, Rovinska: 1.4, Ashdown: 1.25, Jevington: 1.2, Larkmoor: 1.15, Domenara: 1.25, Adrasto: 1.2, Karwendel: 1.1,
};
/** `annee` : millésime du modèle, 0 si inconnu. */
export const baremeDe = (genre: Bareme["genre"], prix: number, marque = "", annee = 0, electrique = false, base = prix): Bareme => ({ prix, base, genre, indice: INDICES[marque] ?? 1, electrique });

/** Une pièce à `base` euros sur une voiture courante de 20 000 €, transposée à ce véhicule. */
export const prixPiece = (b: Bareme, base: number) => base * b.indice * (b.base / (b.genre === "moto" ? 10_000 : 20_000)) ** 0.85;
/** Heure de carrossier, de 70 € au garage du coin à 190 € dans un atelier spécialisé. */
export const tauxHoraire = (b: Bareme) => Math.max(70, Math.min(190, 85 * (b.base / 20_000) ** 0.3));
/** Produits de peinture d'un élément. */
const PRODUITS = 65;

/** Élément : pièce pour une voiture à 20 000 €, heures de pose, éléments à peindre (deux heures chacun, plus les produits). */
type Element = readonly [nom: string, piece: number, heures: number, peints?: number];
/** Part de choc à partir de laquelle un élément se remplace au lieu de se reprendre. */
const RAYURE = 0.012, REMPLACE = 0.05;

function elementsVoiture(d: EtatDegats, b: Bareme): Element[] {
  const l: Element[] = [], feu = (bits: number) => [1, 2, 4, 8].filter((k) => d.feuxCasses & bits & k).length, { avant: av, arriere: ar } = d;
  if (d.pareChocsAvPerdu || av >= REMPLACE) l.push(["pare-chocs avant", 780, 2, 1]); else if (av >= RAYURE) l.push(["raccord de peinture avant", 0, 1.5, 1]);
  const phares = Math.max(feu(3), Number(d.phareCasse)); if (phares) l.push([phares > 1 ? "phares" : "phare", 620 * phares, 0.6 * phares]);
  if (d.capotPlie || av > 0.35) l.push(["capot", 520, 1, 1]);
  if (av > 0.15) { const n = av > 0.32 ? 2 : 1; l.push([n > 1 ? "ailes avant" : "aile avant", 240 * n, 1.5 * n, n], ["radiateur et face avant", b.electrique ? 1150 : 950, 4]); }
  // Coussin du volant, du passager, ceintures à prétension et calculateur : seulement s'ils sont partis.
  if (d.airbags & FRONTAUX) l.push(["airbags et ceintures", 2300, 4]);
  if (d.pareChocsArPerdu || ar >= REMPLACE) l.push(["pare-chocs arrière", 620, 1.8, 1]); else if (ar >= RAYURE) l.push(["raccord de peinture arrière", 0, 1.5, 1]);
  const feux = feu(12); if (feux) l.push([feux > 1 ? "feux arrière" : "feu arrière", 260 * feux, 0.4 * feux]);
  if (ar > 0.2) l.push(["coffre", 780, 2.5, 1]);
  for (const [x, nom] of [[d.gauche, "côté gauche"], [d.droite, "côté droit"]] as const) {
    if (x >= REMPLACE) l.push([nom, x > 0.3 ? 1450 : 720, x > 0.3 ? 9 : 4, x > 0.3 ? 3 : 1]); else if (x >= RAYURE) l.push([nom, 0, 2, 1]);
  }
  { const n = Number((d.airbags & RIDEAU_G) > 0) + Number((d.airbags & RIDEAU_D) > 0); if (n) l.push(["airbags latéraux", 1000 * n + 300, 3 * n]); }
  // Rayures sans bosse : un polissage suffit tant que l'apprêt n'est pas à nu.
  const r = partsRayees(d.rayures);
  for (const [part, bosse, nom] of [[r.gauche, d.gauche, "du côté gauche"], [r.droite, d.droite, "du côté droit"], [r.avant, av, "avant"], [r.arriere, ar, "arrière"], [r.toit, d.toit, "du toit"]] as const)
    if (bosse < RAYURE && part >= A_POLIR) l.push(part < A_PEINDRE ? [`polissage ${nom}`, 0, 1.5] : [`peinture ${nom}`, 0, 1.5, 1]);
  if (d.toit > 0.12) l.push(["toit", 650, 12, 1]);
  const pire = Math.max(av, ar, d.gauche, d.droite); if (pire > 0.4) l.push(["passage au marbre", 700 * pire, 16 * pire, 1]);
  const v = d.vitres; if (v.pareBrise) l.push(["pare-brise", 480, 2]); if (v.lunette) l.push(["lunette arrière", 320, 1.5]);
  const cotes = Number(v.gauche > 0) + Number(v.droite > 0); if (cotes) l.push(["vitres latérales", 170 * cotes, cotes]);
  const roues = d.roues.filter((r) => r > 0.05), trains = d.roues.filter((r) => r > 0.25);
  if (roues.length) l.push(["roues", roues.reduce((s, r) => s + 330 * Math.min(1, 0.35 + r), 0), 0.4 * roues.length]);
  if (trains.length) l.push(["trains roulants", trains.reduce((s, r) => s + 850 * r, 0), 2.5 * trains.length]);
  if (Math.abs(d.tirage) > 0.05) l.push(["direction", 480 * Math.min(1, Math.abs(d.tirage)), 1.5]);
  if (d.moteurCasse) l.push(d.noye ? [b.electrique ? "batterie et électronique noyées" : "moteur et électronique noyés", 1900, 18] : ["moteur", 4000, 16]); if (d.aileronPerdu) l.push(["aileron", 260, 0.8, 1]);
  // Dégâts notés sans endroit : redressage et peinture au prorata.
  const vague = d.total - av - ar - d.gauche - d.droite; if (vague >= 0.03) l.push(["carrosserie", 3800 * vague, 24 * vague, Math.ceil(6 * vague)]);
  return l;
}
function elementsMoto(d: EtatDegats, electrique: boolean): Element[] {
  const l: Element[] = [], { avant: av, arriere: ar } = d, flanc = Math.max(d.gauche, d.droite);
  if (av >= REMPLACE) l.push(["carénage avant et compteur", 780, 2, 1]); if (av > 0.2) l.push(["fourche", 1300, 4]); if (av > 0.45) l.push(["contrôle du cadre", 500, 5]);
  if (d.phareCasse || d.feuxCasses & 3) l.push(["phare", 480, 0.6]); if (d.feuxCasses & 12) l.push(["feu arrière", 140, 0.4]);
  if (flanc >= RAYURE) l.push(["leviers, pédale et rétroviseur", 230, 1]); if (flanc >= REMPLACE) l.push(["flancs et réservoir", 850, 2.5, 2]); if (flanc > 0.25) l.push(["échappement", 650, 1]);
  if (ar >= REMPLACE) l.push(["coque arrière", 380, 1.2, 1]);
  const roues = d.roues.filter((r) => r > 0.05); if (roues.length) l.push(["roues", roues.reduce((s, r) => s + 620 * Math.min(1, 0.35 + r), 0), roues.length]);
  if (Math.abs(d.tirage) > 0.05) l.push(["direction", 260 * Math.min(1, Math.abs(d.tirage)), 1.2]); if (d.moteurCasse) l.push(d.noye ? [electrique ? "batterie et électronique noyées" : "moteur et électronique noyés", 750, 9] : ["moteur", 2200, 10]); if (d.aileronPerdu) l.push(["aileron", 160, 0.4]);
  const vague = d.total - av - ar - d.gauche - d.droite; if (vague >= 0.03) l.push(["carrosserie", 2600 * vague, 8 * vague, Math.ceil(3 * vague)]);
  return l;
}
const dizaine = (x: number) => Math.round(x / 10) * 10;
/** Devis complet, pièce par pièce. */
export function chiffrer(d: EtatDegats, b: Bareme): LignePiece[] {
  const taux = tauxHoraire(b), l = b.genre === "moto" ? elementsMoto(d, b.electrique) : elementsVoiture(d, b);
  // Le moindre creux se redresse : un véhicule marqué sort toujours de l'atelier sans une bosse.
  if (!l.length && d.total > 0) l.push(["débosselage", 0, 1]);
  return l.map(([nom, base, heures, peints = 0]) => {
    const piece = dizaine(prixPiece(b, base) + peints * PRODUITS), main = dizaine((heures + 2 * peints) * taux); return { nom, piece, main, cout: piece + main };
  }).filter((l) => l.cout > 0);
}
