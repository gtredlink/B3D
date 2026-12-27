/** Habillage des motos : réservoir, selle, coque arrière, carénages, optiques, bagagerie — une silhouette par genre et variante. */
import * as THREE from "three";
import { ALU, BLANC_LED, CARBONE, CHROME, Forge, GOMME, NOIRBRILLANT, NOIRMAT, ORANGE, PLASTIQUE, REFLECTEUR, ROUGE, matiere, type Matiere, type P3, type Section } from "./motoFormes.ts";
import type { Gabarit } from "./motoGabarit.ts";
import { tableauDeBord } from "./motoPieces.ts";

export interface Habit { stop: P3; stopTaille: P3; tableauFixe: boolean }
const VITRE = matiere(0xbfd4e6, 0.05), VITRE_FUMEE = matiere(0x2a3038, 0.05), BLANC = matiere(0xf2f2ee, 0.5), LENTILLE = matiere(0xe8f2ff, 0.05, 0, 1, 1.4);
const hv = (v: number) => Math.sin(v * 2 * Math.PI), dessus = (v: number, n: number) => Math.abs(v - 0.25) < 1 / n;

/** Phare rond classique : cuvelage, cerclage, réflecteur, ampoule et verre bombé. Axe vers -z. */
function phareRond(F: Forge, V: Forge, p: P3, r: number, coque: Matiere, cercle: Matiere = CHROME, prof = 1) {
  const o = { seg: 24, p, rot: [0, Math.PI / 2, 0] as P3 };
  F.de(coque).tour([[-r * 1.15 * prof, 0], [-r * 1.1 * prof, r * 0.45], [-r * 0.7 * prof, r * 0.86], [-r * 0.1, r], [0, r * 1.02]], o);
  F.de(cercle).tour([[0, r * 1.02], [r * 0.14, r * 1.04], [r * 0.2, r * 0.95]], o);
  F.de(REFLECTEUR).tour([[r * 0.08, r * 0.94], [-r * 0.3, r * 0.66], [-r * 0.5, r * 0.2], [-r * 0.52, 0]], o);
  F.de(BLANC_LED).bille(r * 0.27, [p[0], p[1], p[2] + r * 0.22], [1, 1, 0.7], [0, 0, 0], 10);
  V.de(VITRE).tour([[r * 0.16, r * 0.95], [r * 0.27, r * 0.62], [r * 0.32, 0]], o);
}

/** Clignotant fin sur tige : pied, bout de la tige, vers l'extérieur. */
function clignotant(F: Forge, a: P3, b: P3, rond = false) {
  F.de(rond ? CHROME : PLASTIQUE).barre(a, b, 0.005, 0.005, 6);
  const s = Math.sign(b[0] - a[0]) || 1;
  if (rond) F.de(CHROME).bille(0.024, [b[0] + s * 0.015, b[1], b[2]], [1.1, 1, 1], [0, 0, 0], 10).de(ORANGE).bille(0.019, [b[0] + s * 0.017, b[1], b[2] - Math.sign(-a[2] || 1) * 0.012], [1, 1, 0.7], [0, 0, 0], 8);
  else F.de(PLASTIQUE).galet([0.055, 0.016, 0.022], [b[0] + s * 0.02, b[1], b[2]], [0, 0, 0], 0.007, 1).de(ORANGE).galet([0.045, 0.01, 0.008], [b[0] + s * 0.021, b[1], b[2] + (a[2] < 0 ? -0.011 : 0.011)], [0, 0, 0], 0.004, 1);
}

/** Plaque d'immatriculation sur son support, clignotants arrière et catadioptre. */
function supportPlaque(F: Forge, G: Gabarit, a: P3, b: P3, rond = false) {
  F.de(PLASTIQUE).tube([a, [0, (a[1] + b[1]) / 2 + 0.02, (a[2] + b[2]) / 2], b], [0.022, 0.02, 0.018], { n: 8, sub: 3, ex: 2.2 });
  const inc = -0.42;
  F.de(PLASTIQUE).galet([0.2, 0.135, 0.012], [0, b[1] - 0.035, b[2] + 0.012], [inc, 0, 0], 0.008, 1);
  F.de(BLANC).boite([0.185, 0.118, 0.004], [0, b[1] - 0.0375, b[2] + 0.0205], [inc, 0, 0]);
  F.de(matiere(0x15161a, 0.6)).boite([0.14, 0.04, 0.002], [0, b[1] - 0.034, b[2] + 0.0238], [inc, 0, 0]);
  F.de(ROUGE).boite([0.06, 0.018, 0.006], [0, b[1] - 0.115, b[2] + 0.055], [inc, 0, 0]);
  F.sym(() => clignotant(F, [0.03, b[1] + 0.045, b[2] - 0.02], [0.115, b[1] + 0.05, b[2] - 0.015], rond));
  F.de(BLANC_LED).boite([0.03, 0.006, 0.006], [0, b[1] + 0.036, b[2] + 0.012]);
}

/** Selle : sections relatives à la hauteur de selle. */
const assise = (F: Forge, G: Gabarit, s: Section[], n = 20) => F.de(G.C.selle).coque(s, { n, sub: 4 });

/** Garde-boue enveloppant fixé à la caisse (rétro, custom). */
function gardeBoueArriere(F: Forge, G: Gabarit, coul: Matiere, a0: number, a1: number, jeu = 0.045, jupe = 0.03) {
  const w = G.lAr / 2 + 0.022, R = G.rAr + jeu, lignes: P3[][] = [];
  for (let i = 0; i <= 8; i++) {
    const a = a0 + ((a1 - a0) * i) / 8;
    lignes.push(([[-w, R - 0.035 - jupe], [-w * 0.97, R - 0.02], [-w * 0.62, R - 0.003], [0, R + 0.004], [w * 0.62, R - 0.003], [w * 0.97, R - 0.02], [w, R - 0.035 - jupe]] as [number, number][]).map(([x, r]) => [x, G.rAr + Math.cos(a) * r, G.zAr - Math.sin(a) * r] as P3));
  }
  F.de(coul).voile(lignes, { sub: 3, subV: 2 });
  return (a: number, dr = 0): P3 => [0, G.rAr + Math.cos(a) * (R + dr), G.zAr - Math.sin(a) * (R + dr)];
}

/** Valise latérale. */
function valise(F: Forge, x: number, y: number, z: number, t: P3, coul: Matiere, alu = false) {
  F.sym(() => {
    F.de(coul).galet(t, [x, y, z], [0, 0, 0], alu ? 0.035 : 0.06, alu ? 2 : 3);
    F.de(alu ? NOIRMAT : PLASTIQUE).galet([t[0] + 0.006, 0.02, t[2] + 0.006], [x, y + t[1] * 0.18, z], [0, 0, 0], 0.008, 1);
    if (alu) F.galet([t[0] + 0.008, t[1] + 0.008, 0.02], [x, y, z - t[2] / 2 + 0.01], [0, 0, 0], 0.006, 1).galet([t[0] + 0.008, t[1] + 0.008, 0.02], [x, y, z + t[2] / 2 - 0.01], [0, 0, 0], 0.006, 1);
  });
}

/** Carénage en panneaux distincts : tête de fourche acérée à prise d'air centrale, flancs tendus à extracteurs propres, écopes derrière la roue, sabot séparé. */
function carenage(F: Forge, G: Gabarit, o: { w: number; yN: number; zN: number; k: number; haut: number; flanc: Matiere | null; sabot: Matiere; plein?: boolean; bouche?: number }) {
  const { zAv, rAv, zC, hs, C } = G, { w, yN, zN, k } = o, zW = zAv + rAv, rb = o.bouche ?? 1;
  const bas = (z: number) => rAv + Math.sqrt(Math.max(0, (rAv + 0.07) ** 2 - (z - zAv) ** 2)) + 0.02;
  // Nez large, anguleux et tendu : pointe avant en V tronqué accueillant le ram-air et les optiques, joues montantes autour de la bulle.
  F.de(C.corps).coque([
    [zN - 0.025, yN - 0.065 * k, yN + 0.015 * k, 0.068 * k, 4.2, 0.85, 0.85, 0.45],
    [zN + 0.030, yN - 0.105 * k, yN + 0.065 * k, 0.125 * k, 4.6, 0.88, 0.78, 0.46],
    [zN + 0.130, Math.max(bas(zN + 0.130), yN - 0.145 * k), yN + (0.145 + o.haut) * k, w * 0.84, 4.8, 0.85, 0.68, 0.45],
    [zAv + 0.240, Math.max(bas(zAv + 0.240), yN - 0.190 * k), yN + (0.085 + o.haut) * k, w * 0.96, 5.0, 0.90, 0.62, 0.45],
    [zAv + 0.350, yN - 0.190 * k, yN + (0.045 + o.haut) * k, w * 0.99, 5.0, 0.90, 0.58, 0.45],
  ], { n: 28, sub: 4, bouts: false });
  // Cloison noire interne derrière la prise d'air : empêche de voir le ciel à travers le nez.
  F.de(NOIRMAT).galet([0.11 * k * rb, 0.08 * k, 0.02], [0, yN - 0.025 * k, zN + 0.035], [0, 0, 0], 0.008, 1);
  // Entrée d'air forcé (ram-air) centrale : bouche noire trapézoïdale basse et large, encadrée par la pointe du nez.
  F.de(matiere(0x050506, 0.9)).voile([
    [[-0.040 * k * rb, yN - 0.004 * k, zN - 0.029], [0, yN + 0.006 * k, zN - 0.036], [0.040 * k * rb, yN - 0.004 * k, zN - 0.029]],
    [[-0.030 * k * rb, yN - 0.044 * k * (0.8 + 0.2 * rb), zN - 0.029], [0, yN - 0.046 * k * (0.8 + 0.2 * rb), zN - 0.036], [0.030 * k * rb, yN - 0.044 * k * (0.8 + 0.2 * rb), zN - 0.029]],
  ], { sub: 2, subV: 2 });
  // Mentonnière fine peinte sous le ram-air.
  F.de(C.corps).voile([
    [[-0.044 * k, yN - 0.052 * k, zN - 0.026], [0, yN - 0.056 * k, zN - 0.034], [0.044 * k, yN - 0.052 * k, zN - 0.026]],
    [[-0.052 * k, yN - 0.068 * k, zN - 0.015], [0, yN - 0.072 * k, zN - 0.022], [0.052 * k, yN - 0.068 * k, zN - 0.015]],
  ], { sub: 2, subV: 2 });
  const zf = zAv + 0.31, z1 = zW + 0.13, z2 = zC - 0.02, z3 = zC + 0.2, yh = hs - 0.1;
  F.sym(() => {
    if (o.plein) {
      // Carénage intégral : flanc haut qui remonte couvrir le réservoir, bas de carène relié au sabot.
      F.de(C.corps).voile([
        [[w * 0.9, yN + 0.05, zf], [w + 0.012, hs + 0.03, z1], [w + 0.026, hs - 0.025, z2], [w + 0.015, hs - 0.13, z3]],
        [[w * 0.97, yN - 0.05, zf], [w + 0.028, 0.68, z1], [w + 0.032, 0.58, z2], [w + 0.012, yh - 0.17, z3]],
        [[w * 0.92, 0.45, zf - 0.01], [w + 0.022, 0.46, z1], [w + 0.028, 0.48, z2], [w + 0.01, 0.42, z3]],
      ], { sub: 4, facette: o.flanc ? (u) => u > 0.72 ? o.flanc : null : (_u, v) => Math.abs(v - 0.25) < 0.045 ? C.accent : null });
      F.de(o.sabot).voile([
        [[w * 0.9, 0.46, zf - 0.01], [w + 0.02, 0.47, z1], [w + 0.026, 0.49, z2]],
        [[w * 0.8, 0.36, zW + 0.08], [w + 0.006, 0.36, z1 + 0.04], [w + 0.016, 0.4, z2 - 0.06]],
        [[w * 0.68, 0.28, zW + 0.06], [w, 0.28, z1 + 0.06], [w + 0.006, 0.33, z2 - 0.12]],
      ], { sub: 3 });
    } else {
      F.de(C.corps).voile([
        [[w * 0.86, yN + 0.03, zf - 0.17], [w + 0.022, hs + 0.02, z1], [w + 0.03, hs - 0.07, z2], [w + 0.012, hs - 0.2, z3]],
        [[w * 0.9, yN - 0.1, zf - 0.09], [w + 0.038, 0.63, z1], [w + 0.042, 0.59, z2], [w + 0.02, 0.54, z3]],
        [[w * 0.93, 0.47, zf - 0.01], [w + 0.03, 0.48, z1], [w + 0.036, 0.47, z2], [w + 0.02, 0.44, z3 - 0.03]],
      ], { sub: 4, facette: o.flanc ? (u) => u > 0.7 ? o.flanc : null : undefined });
      // Écope derrière la roue, qui descend vers le sabot.
      F.de(C.corps).voile([
        [[w * 0.93, 0.47, zf - 0.01], [w + 0.03, 0.48, z1], [w + 0.036, 0.47, z2], [w + 0.02, 0.44, z3 - 0.03]],
        [[w * 0.84, 0.37, zW + 0.04], [w + 0.024, 0.37, z1 + 0.01], [w + 0.03, 0.375, z2 - 0.02], [w + 0.012, 0.36, z3 - 0.09]],
        [[w * 0.72, 0.26, zW + 0.045], [w + 0.002, 0.255, z1 + 0.03], [w + 0.006, 0.26, z2 - 0.03], [w - 0.004, 0.27, z3 - 0.13]],
      ], { sub: 3 });
    }
    // Extracteur d'air latéral propre (zéro Z-fighting) : fond sombre net + 2 déflecteurs en relief.
    F.de(NOIRMAT).voile([
      [[w + 0.045, 0.675, z1 + 0.01], [w + 0.048, 0.650, z1 + 0.16]],
      [[w + 0.043, 0.555, z1 + 0.04], [w + 0.046, 0.545, z1 + 0.18]],
    ], { sub: 2, subV: 2 });
    for (const dy of [0.032, -0.012]) {
      F.de(C.corps).voile([
        [[w + 0.053, 0.618 + dy, z1 + 0.022], [w + 0.055, 0.600 + dy, z1 + 0.162]],
        [[w + 0.053, 0.602 + dy, z1 + 0.026], [w + 0.055, 0.584 + dy, z1 + 0.166]],
      ], { sub: 2, subV: 2 });
    }
  });
  F.de(o.sabot).coque([[zW + 0.02, 0.21, 0.3, 0.04, 3], [zW + 0.12, 0.158, 0.33, w * 0.82, 4.2, 0.5, 1, 0.35], [zC, 0.15, 0.3, w * 0.92, 4.2, 0.5, 1, 0.35], [zC + 0.2, 0.155, 0.27, w * 0.82, 4.2, 0.5, 1, 0.35], [0.31, 0.19, 0.25, 0.05, 3]], { n: 20, sub: 3 });
}

/** Tout ce qui tourne avec le guidon devant la colonne : phare des motos sans carénage, saute-vent, garde-boue haut. Repère de la fourche. */
export function phareFourche(F: Forge, V: Forge, G: Gabarit) {
  const { C, genre, xT } = G, st = G.f.visuel.style, id = G.f.id, droit = new THREE.Matrix4().makeRotationX(-G.eps);
  const fixe = genre === "sport" || genre === "gt" || genre === "trail";
  if (!fixe) tableauDeBord(F, G);
  if (fixe) return;
  F.dans(droit, () => {
    const cligno = (y: number, z: number, rond = false) => F.sym(() => clignotant(F, [xT + 0.02, y, z], [xT + 0.085, y + 0.005, z - 0.005], rond));
    if (id === "electrique" || id === "etincelle") {
      // Optique ronde à anneau LED et saute-vent (electrique) ou casquette courte (petite 11 kW).
      const petit = id === "etincelle", r = petit ? 0.07 : 0.085, y = -0.085, z = -0.16;
      const o = { seg: 24, p: [0, y, z] as P3, rot: [0, Math.PI / 2, 0] as P3 };
      F.de(NOIRBRILLANT).tour([[-r * 1.15, 0], [-r * 1.1, r * 0.45], [-r * 0.7, r * 0.86], [-r * 0.1, r], [0, r * 1.02]], o);
      F.de(BLANC_LED).tour([[-0.004, r * 1.04], [0.012, r * 0.98], [0.012, r * 0.78], [-0.004, r * 0.78]], o);
      F.de(REFLECTEUR).tour([[r * 0.05, r * 0.76], [-r * 0.3, r * 0.56], [-r * 0.45, r * 0.2], [-r * 0.47, 0]], o);
      F.de(BLANC_LED).bille(r * 0.22, [0, y, z + r * 0.2], [1, 1, 0.7], [0, 0, 0], 10);
      V.de(VITRE).tour([[r * 0.15, r * 0.78], [r * 0.25, r * 0.52], [r * 0.3, 0]], o);
      F.de(NOIRMAT).sym(() => F.barre([xT, y - 0.02, -0.03], [r * 0.85, y - 0.01, z + 0.06], 0.008, 0.008, 6));
      if (!petit) V.de(VITRE_FUMEE).voile([[[-0.10, y + r + 0.005, z + 0.03], [0, y + r + 0.02, z - 0.01], [0.10, y + r + 0.005, z + 0.03]], [[-0.09, y + r + 0.11, z + 0.09], [0, y + r + 0.135, z + 0.055], [0.09, y + r + 0.11, z + 0.09]]], { sub: 4 });
      else F.de(C.corps).voile([[[-0.085, y + r - 0.005, z + 0.035], [0, y + r + 0.01, z - 0.005], [0.085, y + r - 0.005, z + 0.035]], [[-0.07, y + r + 0.055, z + 0.085], [0, y + r + 0.07, z + 0.055], [0.07, y + r + 0.055, z + 0.085]]], { sub: 3 });
      cligno(y, z + 0.07);
    } else if (genre === "retro" || genre === "custom" || genre === "scrambler") {
      const r = genre === "custom" ? (G.variante === "tourer" ? 0.105 : id === "mammouth" ? 0.075 : 0.082) : id === "hirondelle" ? 0.09 : 0.088, y = genre === "custom" ? -0.06 : -0.075, z = -0.15;
      phareRond(F, V, [0, y, z], r, id === "mono500" || genre === "custom" && (G.variante === "bobber" || id === "mammouth") ? NOIRBRILLANT : CHROME, CHROME, genre === "custom" ? 1.25 : 1);
      F.de(CHROME).sym(() => F.barre([xT, y + 0.01, -0.03], [r * 0.9, y, z + 0.06], 0.006, 0.006, 6));
      if (id === "mono500") {
        // Saute-vent court couleur caisse, posé sur le phare.
        F.de(C.corps).voile([[[-0.088, y + r * 0.7, z + 0.0], [0, y + r * 1.02, z - 0.02], [0.088, y + r * 0.7, z + 0.0]], [[-0.1, y + r * 1.25, z + 0.06], [0, y + r * 1.7, z + 0.035], [0.1, y + r * 1.25, z + 0.06]], [[-0.075, y + r * 1.75, z + 0.115], [0, y + r * 2.1, z + 0.095], [0.075, y + r * 1.75, z + 0.115]]], { sub: 4 });
      }
      if (id === "hirondelle") {
        // Casquette chromée au-dessus du phare rond, signature classique.
        F.de(CHROME).voile([[[-r * 0.92, y + r * 0.68, z + 0.07], [0, y + r * 0.86, z + 0.055], [r * 0.92, y + r * 0.68, z + 0.07]], [[-r * 0.82, y + r * 0.78, z - 0.02], [0, y + r * 0.96, z - 0.035], [r * 0.82, y + r * 0.78, z - 0.02]]], { sub: 3 });
      }
      if (genre === "scrambler") { F.de(NOIRMAT); for (const dy of [-0.045, 0, 0.045]) F.barre([-Math.sqrt(r * r - dy * dy), y + dy, z - 0.03], [Math.sqrt(r * r - dy * dy), y + dy, z - 0.03], 0.0035, 0.0035, 5); }
      if (G.variante === "tourer") {
        // Phares additionnels et grand pare-brise.
        F.sym(() => phareRond(F, V, [0.15, y - 0.03, z + 0.03], 0.05, CHROME));
        V.de(VITRE).voile([[[-0.26, 0.1, -0.12], [0, 0.1, -0.2], [0.26, 0.1, -0.12]], [[-0.3, 0.34, -0.06], [0, 0.36, -0.13], [0.3, 0.34, -0.06]], [[-0.24, 0.58, 0.03], [0, 0.62, -0.03], [0.24, 0.58, 0.03]]], { sub: 4 });
        F.de(CHROME).sym(() => F.barre([xT, 0.04, -0.03], [0.2, 0.2, -0.13], 0.007, 0.007, 6));
      }
      if (G.variante === "cafe") {
        // Tête de fourche ronde et courte, petite bulle fumée.
        F.de(C.corps).tour([[0.03, r * 1.05], [0.0, r * 1.22], [-0.045, r * 1.42], [-0.1, r * 1.5]], { seg: 24, p: [0, y, z], rot: [0, Math.PI / 2, 0] });
        V.de(VITRE_FUMEE).voile([[[-0.095, y + 0.085, z + 0.06], [0, y + 0.12, z + 0.035], [0.095, y + 0.085, z + 0.06]], [[-0.085, y + 0.15, z + 0.105], [0, y + 0.19, z + 0.09], [0.085, y + 0.15, z + 0.105]]], { sub: 3 });
      }
      cligno(y + 0.0, z + 0.09, true);
    } else if (st === "mt") {
      // MT-07 2018 : phare rond conventionnel dans une cuvette noire, petite casquette peinte au-dessus et clignotants sur tiges.
      const yPh = -0.095, zPh = -0.17, rPh = 0.092;
      phareRond(F, V, [0, yPh, zPh], rPh, NOIRBRILLANT, CHROME, 0.95);
      // Casquette courte couleur caisse coiffant le haut du phare (comme le petit saute-vent d'origine).
      F.de(C.corps).voile([[[-0.072, yPh + rPh * 0.72, zPh - 0.055], [0, yPh + rPh * 0.86, zPh - 0.07], [0.072, yPh + rPh * 0.72, zPh - 0.055]], [[-0.1, 0.045, zPh + 0.015], [0, 0.06, zPh - 0.005], [0.1, 0.045, zPh + 0.015]], [[-0.085, 0.082, zPh + 0.085], [0, 0.095, zPh + 0.075], [0.085, 0.082, zPh + 0.085]]], { sub: 3 });
      // Petits flancs de masque noirs encadrant le phare sans l'engloutir.
      F.sym(() => F.de(PLASTIQUE).voile([[[0.078, yPh + 0.045, zPh - 0.02], [0.1, yPh + 0.035, zPh + 0.045], [0.096, yPh + 0.02, zPh + 0.105]], [[0.088, yPh - 0.025, zPh - 0.015], [0.108, yPh - 0.035, zPh + 0.05], [0.104, yPh - 0.04, zPh + 0.11]], [[0.072, yPh - 0.095, zPh - 0.01], [0.094, yPh - 0.11, zPh + 0.05], [0.09, yPh - 0.1, zPh + 0.11]]], { sub: 2 }));
      cligno(-0.035, -0.055);
    } else if (id === "mono125") {
      // Masque anguleux : projecteur central bas, deux veilleuses obliques au-dessus, casquette courte.
      F.de(PLASTIQUE).coque([[-0.215, -0.15, -0.045, 0.05, 5, 0.55, 1.2], [-0.19, -0.165, -0.03, 0.078, 5, 0.5, 1.15], [-0.12, -0.16, -0.02, 0.092, 5, 0.6, 1.05], [-0.06, -0.14, -0.03, 0.08, 4, 0.8, 1]], { n: 16, sub: 2 });
      const o = { seg: 20, p: [0, -0.118, -0.205] as P3, rot: [0, Math.PI / 2, 0] as P3 };
      F.de(CHROME).tour([[-0.01, 0.036], [0.016, 0.037], [0.02, 0.031]], o).de(REFLECTEUR).tour([[0.016, 0.031], [-0.006, 0.022], [-0.012, 0]], o).de(LENTILLE).bille(0.022, [0, -0.118, -0.212], [1, 1, 0.6], [0, 0, 0], 12);
      V.de(VITRE).tour([[0.019, 0.031], [0.03, 0.02], [0.034, 0]], o);
      F.sym(() => { F.de(BLANC_LED).galet([0.05, 0.011, 0.012], [0.05, -0.062, -0.214], [0.1, -0.25, 0.42], 0.004, 1); F.de(NOIRBRILLANT).galet([0.062, 0.022, 0.012], [0.05, -0.062, -0.209], [0.1, -0.25, 0.42], 0.006, 1); });
      F.de(C.corps).voile([[[-0.075, -0.028, -0.215], [0, -0.02, -0.225], [0.075, -0.028, -0.215]], [[-0.1, 0.02, -0.17], [0, 0.035, -0.185], [0.1, 0.02, -0.17]], [[-0.085, 0.05, -0.1], [0, 0.07, -0.11], [0.085, 0.05, -0.1]]], { sub: 3 });
      F.sym(() => F.de(PLASTIQUE).voile([[[0.092, -0.035, -0.17], [0.105, -0.04, -0.12], [0.1, -0.05, -0.06]], [[0.1, -0.09, -0.165], [0.112, -0.1, -0.12], [0.108, -0.1, -0.06]], [[0.08, -0.15, -0.16], [0.098, -0.16, -0.12], [0.095, -0.15, -0.06]]], { sub: 2 }));
      cligno(-0.02, -0.07);
    } else if (st === "triple") {
      if (id === "triple") {
        // Roadster 3 cylindres japonais : double regard LED oblique sous un masque sombre et une casquette peinte.
        F.de(NOIRBRILLANT).coque([[-0.2, -0.135, -0.055, 0.085, 3.4, 0.7, 1, 0.5], [-0.165, -0.15, -0.04, 0.108, 3.6, 0.65, 1, 0.5], [-0.09, -0.135, -0.045, 0.088, 3.2, 0.8, 1, 0.5], [-0.04, -0.10, -0.05, 0.045, 3, 0.9, 1, 0.5]], { n: 16, sub: 3 });
        F.sym(() => {
          F.de(NOIRBRILLANT).galet([0.088, 0.04, 0.026], [0.062, -0.088, -0.192], [0, 0.12, 0.35], 0.012, 2);
          F.de(LENTILLE).galet([0.07, 0.024, 0.014], [0.062, -0.088, -0.205], [0, 0.12, 0.35], 0.008, 1);
          F.de(BLANC_LED).galet([0.062, 0.008, 0.008], [0.062, -0.068, -0.202], [0, 0.12, 0.35], 0.003, 1);
        });
        F.de(C.corps).voile([[[-0.095, -0.035, -0.19], [0, -0.02, -0.208], [0.095, -0.035, -0.19]], [[-0.115, 0.02, -0.155], [0, 0.04, -0.175], [0.115, 0.02, -0.155]], [[-0.085, 0.06, -0.105], [0, 0.08, -0.115], [0.085, 0.06, -0.105]]], { sub: 3 });
        V.de(VITRE_FUMEE).voile([[[-0.08, 0.06, -0.11], [0, 0.078, -0.12], [0.08, 0.06, -0.11]], [[-0.07, 0.105, -0.085], [0, 0.125, -0.095], [0.07, 0.105, -0.085]]], { sub: 3 });
      } else if (G.variante === "street") {
        // Street Triple : deux optiques « cat-eye » obliques, sourcils LED et petit saute-vent fumé.
        F.sym(() => {
          F.de(NOIRBRILLANT).coque([[-0.19, -0.115, -0.03, 0.032, 2.6, 1, 1, 0.5, 0.064], [-0.16, -0.135, -0.015, 0.06, 2.8, 0.8, 1, 0.5, 0.066], [-0.075, -0.125, -0.03, 0.052, 2.8, 1, 1, 0.5, 0.06], [-0.03, -0.1, -0.05, 0.022, 2.6, 1, 1, 0.5, 0.05]], { n: 16, sub: 3 });
          F.de(NOIRBRILLANT).bille(0.048, [0.064, -0.074, -0.176], [1.15, 0.86, 0.55], [0, 0, 0.32], 14);
          F.de(LENTILLE).bille(0.038, [0.064, -0.074, -0.188], [1.12, 0.82, 0.5], [0, 0, 0.32], 12);
          F.de(BLANC_LED).galet([0.07, 0.008, 0.008], [0.066, -0.046, -0.19], [0, 0, 0.32], 0.003, 1);
        });
        F.de(C.corps).voile([[[-0.105, -0.025, -0.165], [0, -0.01, -0.183], [0.105, -0.025, -0.165]], [[-0.115, 0.06, -0.135], [0, 0.08, -0.155], [0.115, 0.06, -0.135]]], { sub: 3 });
        V.de(VITRE_FUMEE).voile([[[-0.108, 0.055, -0.14], [0, 0.075, -0.16], [0.108, 0.055, -0.14]], [[-0.10, 0.105, -0.11], [0, 0.132, -0.125], [0.10, 0.105, -0.11]], [[-0.07, 0.155, -0.08], [0, 0.185, -0.09], [0.07, 0.155, -0.08]]], { sub: 3 });
      } else {
        // Speed Triple : deux gros yeux ronds cerclés de chrome sous un saute-vent peint.
        F.sym(() => {
          F.de(NOIRBRILLANT).coque([[-0.19, -0.115, -0.03, 0.036, 2.4, 1, 1, 0.5, 0.068], [-0.16, -0.138, -0.012, 0.064, 2.6, 0.8, 1, 0.5, 0.07], [-0.075, -0.125, -0.03, 0.054, 2.6, 1, 1, 0.5, 0.064], [-0.03, -0.1, -0.05, 0.022, 2.4, 1, 1, 0.5, 0.052]], { n: 16, sub: 3 });
          F.de(LENTILLE).bille(0.034, [0.068, -0.072, -0.184], [1.25, 1, 0.5], [0, 0, 0.16], 12).de(CHROME).bille(0.045, [0.068, -0.072, -0.175], [1.25, 1, 0.45], [0, 0, 0.16], 12);
          F.de(BLANC_LED).galet([0.05, 0.008, 0.01], [0.072, -0.09, -0.196], [0, 0, 0.2], 0.003, 1);
        });
        F.de(C.corps).voile([[[-0.11, -0.02, -0.17], [0, -0.005, -0.19], [0.11, -0.02, -0.17]], [[-0.125, 0.068, -0.14], [0, 0.09, -0.16], [0.125, 0.068, -0.14]]], { sub: 3 });
        V.de(VITRE_FUMEE).voile([[[-0.115, 0.064, -0.145], [0, 0.085, -0.165], [0.115, 0.064, -0.145]], [[-0.115, 0.12, -0.112], [0, 0.15, -0.128], [0.115, 0.12, -0.112]], [[-0.082, 0.17, -0.08], [0, 0.2, -0.092], [0.082, 0.17, -0.08]]], { sub: 3 });
      }
      cligno(-0.03, -0.04);
    } else if (id === "grillon") {
      // Néorétro japonais : phare rond à cerclage clair, petit masque et commodos discrets.
      phareRond(F, V, [0, -0.085, -0.16], 0.074, NOIRBRILLANT, ALU, 1);
      F.de(C.corps).voile([[[-0.078, -0.012, -0.195], [0, 0.002, -0.21], [0.078, -0.012, -0.195]], [[-0.09, 0.036, -0.16], [0, 0.052, -0.175], [0.09, 0.036, -0.16]]], { sub: 2 });
      F.de(NOIRMAT).sym(() => F.barre([xT, -0.07, -0.03], [0.07, -0.085, -0.1], 0.007, 0.007, 6));
      cligno(-0.03, -0.06, true);
    } else if (genre === "sm") {
      if (G.variante === "enduro") {
        // Enduro : plaque numéro blanche à phare rectangulaire et garde-boue haut.
        F.de(BLANC).voile([[[-0.07, -0.2, -0.16], [0, -0.2, -0.175], [0.07, -0.2, -0.16]], [[-0.115, -0.08, -0.13], [0, -0.08, -0.15], [0.115, -0.08, -0.13]], [[-0.12, 0.04, -0.085], [0, 0.04, -0.1], [0.12, 0.04, -0.085]], [[-0.08, 0.1, -0.06], [0, 0.11, -0.07], [0.08, 0.1, -0.06]]], { sub: 3, facette: (u, v) => u > 0.55 && u < 0.78 && Math.abs(v - 0.25) < 0.2 ? C.corps : null });
        F.de(NOIRBRILLANT).galet([0.11, 0.07, 0.02], [0, -0.1, -0.148], [0.22, 0, 0], 0.012, 2).de(LENTILLE).galet([0.085, 0.045, 0.012], [0, -0.1, -0.157], [0.22, 0, 0], 0.008, 1);
        const zf = G.zAv - G.zPiv, lg: P3[][] = [];
        for (const [z, y, w, d] of [[0.02, -0.26, 0.07, 0.012], [-0.13, -0.235, 0.088, 0.022], [-0.3, -0.22, 0.082, 0.026], [zf - 0.17, -0.225, 0.065, 0.018], [zf - 0.28, -0.245, 0.03, 0.006]]) lg.push([[-w, y - d, z], [-w * 0.6, y, z], [0, y + 0.012, z], [w * 0.6, y, z], [w, y - d, z]]);
        F.de(C.corps).voile(lg, { sub: 4, subV: 2, facette: (_u, v) => Math.abs(v - 0.5) < 0.16 ? C.accent : null });
      } else if (G.variante === "hyper") {
        // Hypermotard : museau court peint, double projecteur et phare en amande.
        F.de(C.corps).coque([[-0.235, -0.145, -0.085, 0.03, 3.2, 0.7, 0.9, 0.5], [-0.195, -0.165, -0.045, 0.072, 3.8, 0.72, 0.9, 0.5], [-0.12, -0.16, -0.03, 0.105, 3.8, 0.78, 0.86, 0.5], [-0.045, -0.13, -0.045, 0.06, 3.4, 0.8, 0.9, 0.5]], { n: 20, sub: 4 });
        F.de(NOIRBRILLANT).galet([0.13, 0.055, 0.03], [0, -0.105, -0.198], [0.18, 0, 0], 0.016, 2);
        F.sym(() => {
          F.de(LENTILLE).galet([0.048, 0.03, 0.014], [0.045, -0.105, -0.214], [0.18, 0, 0.18], 0.009, 1);
          F.de(BLANC_LED).galet([0.04, 0.007, 0.008], [0.045, -0.122, -0.218], [0.18, 0, 0.18], 0.003, 1);
        });
      } else {
        // Supermotards : masque compact et regard LED, garde-boue bas solidaire de la roue.
        const ktm = id === "chacal";
        F.de(C.corps).coque([[-0.225, -0.145, -0.065, 0.038, 3.4, 0.6, 0.95, 0.5], [-0.185, -0.16, -0.035, 0.085, 4, 0.65, 0.9, 0.5], [-0.105, -0.15, -0.03, 0.105, 4, 0.75, 0.85, 0.5], [-0.04, -0.12, -0.05, 0.06, 3.4, 0.85, 0.9, 0.5]], { n: 20, sub: 4, facette: ktm ? (u, v) => u > 0.35 && u < 0.78 && Math.abs(v - 0.25) < 0.14 ? NOIRMAT : null : (u, v) => u > 0.12 && u < 0.32 && Math.abs(v - 0.25) < 0.2 ? C.accent : null });
        if (ktm) {
          F.sym(() => {
            F.de(NOIRBRILLANT).galet([0.07, 0.032, 0.02], [0.05, -0.095, -0.2], [0.12, 0, 0.4], 0.01, 2);
            F.de(LENTILLE).galet([0.052, 0.018, 0.012], [0.05, -0.095, -0.211], [0.12, 0, 0.4], 0.006, 1);
            F.de(BLANC_LED).galet([0.044, 0.006, 0.008], [0.05, -0.075, -0.208], [0.12, 0, 0.4], 0.003, 1);
          });
        } else {
          F.de(NOIRBRILLANT).galet([0.12, 0.05, 0.026], [0, -0.10, -0.2], [0.15, 0, 0], 0.014, 2);
          F.de(LENTILLE).galet([0.095, 0.034, 0.014], [0, -0.10, -0.214], [0.15, 0, 0], 0.008, 1);
          F.sym(() => F.de(BLANC_LED).galet([0.045, 0.007, 0.008], [0.05, -0.073, -0.208], [0.15, 0, -0.15], 0.003, 1));
        }
      }
      cligno(-0.05, -0.04);
    } else {
      // Optique trapézoïdale sous un petit masque couleur caisse.
      const rond = st === "roadster";
      if (rond) { phareRond(F, V, [0, -0.085, -0.16], 0.082, NOIRBRILLANT, G.variante === "italien" ? NOIRBRILLANT : CHROME, 0.9); F.de(PLASTIQUE).sym(() => F.barre([xT, -0.07, -0.03], [0.075, -0.085, -0.1], 0.007, 0.007, 6)); }
      else {
        F.de(PLASTIQUE).coque([[-0.2, -0.13, -0.04, 0.06, 4.5, 0.6, 1.1], [-0.16, -0.15, -0.02, 0.09, 4.5, 0.6, 1.05], [-0.07, -0.14, -0.03, 0.08, 4, 0.8, 1]], { n: 16, sub: 2 });
        F.de(LENTILLE).galet([0.1, 0.045, 0.012], [0, -0.085, -0.2], [0, 0, 0], 0.012, 1).sym(() => F.de(BLANC_LED).galet([0.035, 0.008, 0.01], [0.055, -0.048, -0.198], [0, 0, 0.3], 0.003, 1));
      }
      F.de(C.corps).voile([[[-0.085, -0.03, -0.205], [0, -0.02, -0.22], [0.085, -0.03, -0.205]], [[-0.105, 0.03, -0.17], [0, 0.05, -0.185], [0.105, 0.03, -0.17]], [[-0.08, 0.075, -0.1], [0, 0.1, -0.11], [0.08, 0.075, -0.1]]], { sub: 3 });
      cligno(-0.03, -0.06);
    }
  });
}

export function habillage(F: Forge, V: Forge, G: Gabarit, pivot: THREE.Matrix4): Habit {
  const { C, genre, hs, zT, zS, zQ, hQ, gros, zAv, rAv, zAr, zC, yC } = G, st = G.f.visuel.style, vr = G.variante, id = G.f.id;
  const zt = (t: number) => zT + (zS - zT) * t;
  const h: Habit = { stop: [0, hQ - 0.012, zQ + 0.004], stopTaille: [0.1, 0.022, 0.02], tableauFixe: genre === "sport" || genre === "gt" || genre === "trail" };
  const bouchon = (y: number, z: number, incl = 0) => F.de(ALU).tour([[0, 0.036], [0.008, 0.036], [0.012, 0.03], [0.012, 0]], { seg: 16, p: [0, y, z], rot: [incl, 0, Math.PI / 2] }).de(NOIRMAT).tour([[0.0125, 0.012], [0.0125, 0]], { seg: 8, p: [0, y, z], rot: [incl, 0, Math.PI / 2] });
  if (h.tableauFixe) F.dans(pivot, () => tableauDeBord(F, G));

  if (genre === "naked") {
    const mt = st === "mt", mt125 = id === "mono125", c125 = st === "125" && genre === "naked", elecN = vr.startsWith("elec"), ht = mt ? 0.235 : c125 ? (mt125 ? 0.195 : 0.205) : st === "125" || elecN ? 0.19 : 0.215,
      w = (c125 ? (mt125 ? 0.13 : 0.142) : 0.142 + 0.022 * Math.min(1, gros)) + (mt ? 0.006 : 0) - (vr === "elec-petite" ? 0.024 : vr === "elec" ? 0.012 : 0);
    // Réservoir sculpté : épaules à l'avant, creux de genoux, pointe sous la selle.
    F.de(C.corps).coque([
      [zt(-0.07), hs + ht * 0.42, hs + ht * 0.72, 0.035, 3], [zt(0.06), hs + 0.015, hs + ht * 0.96, w * 0.62, 3.2, 0.8, 0.72, 0.55], [zt(0.3), hs - 0.015, hs + ht, w * 0.98, 3.4, 0.78, 0.7, 0.6],
      [zt(0.56), hs - 0.02, hs + ht * 0.97, w, 3.2, 0.64, 0.74, 0.62], [zt(0.76), hs - 0.02, hs + ht * 0.8, w * 0.88, 3, 0.48, 0.8, 0.64], [zt(0.95), hs - 0.02, hs + ht * 0.48, w * 0.62, 3, 0.5, 0.8, 0.6], [zt(1.12), hs - 0.02, hs + ht * 0.16, w * 0.34, 3],
    ], { n: 28, sub: 5, facette: mt ? (u, v) => hv(v) > 0.86 && u < 0.72 ? NOIRMAT : null
      : vr === "elec" ? (u, v) => hv(v) > 0.86 && u < 0.75 ? NOIRMAT : hv(v) > -0.02 && hv(v) < 0.08 && u < 0.7 && u > 0.04 ? C.accent : null
      : vr === "elec-petite" ? (u, v) => dessus(v, 28) ? C.accent : hv(v) > 0.86 ? NOIRMAT : null
      : st === "125" ? (u, v) => hv(v) > 0.46 && hv(v) < 0.68 && u > 0.12 && u < 0.88 ? C.accent : null
      : st === "triple" || st === "roadster" ? (u, v) => dessus(v, 28) ? C.accent : null : undefined });
    if (elecN) F.de(NOIRMAT).galet([0.085, 0.012, 0.12], [0, hs + ht + 0.002, zt(0.42)], [0, 0, 0], 0.01, 1).de(C.accent).galet([0.05, 0.008, 0.08], [0, hs + ht + 0.008, zt(0.42)], [0, 0, 0], 0.005, 1);
    else bouchon(hs + ht + 0.002, zt(0.36), 0.03);
    if (mt || mt125) {
      // Écopes en coin de part et d'autre du radiateur, entrée d'air noire et liseré.
      const sc = mt125 ? 0.7 : 1;
      F.sym(() => {
        const m: P3[] = [[w + 0.02, hs + ht * 0.5, zt(0.6)], [w + 0.066 * sc, hs + ht * 0.44, zt(0.22)], [w + 0.085 * sc, hs + ht * 0.24, zt(-0.08)], [w + 0.058 * sc, hs - 0.02, zt(-0.3)]];
        F.de(C.corps).voile([
          [[w * 0.84, hs + ht * 0.88, zt(0.52)], [w + 0.03 * sc, hs + ht * 0.86, zt(0.2)], [w + 0.05 * sc, hs + ht * 0.7, zt(-0.1)], [w + 0.035 * sc, hs + ht * 0.4, zt(-0.3)]],
          m,
          [[w * 0.84, hs - 0.01, zt(0.52)], [w + 0.035 * sc, hs - 0.06, zt(0.22)], [w + 0.055 * sc, hs - 0.12, zt(-0.02)], [w + 0.04 * sc, hs - 0.18, zt(-0.2)]],
        ], { sub: 5 });
        F.de(C.accent).voile([m.map(([x, y, z]) => [x + 0.004, y + 0.014, z] as P3), m.map(([x, y, z]) => [x + 0.006, y, z - 0.004] as P3), m.map(([x, y, z]) => [x + 0.004, y - 0.014, z] as P3)], { sub: 4, subV: 4 });
        // Entrée d'air : fond noir entre l'écope et le réservoir.
        F.de(NOIRMAT).voile([
          [[w + 0.036 * sc, hs + ht * 0.4, zt(-0.3)], [w - 0.02, hs + ht * 0.4, zt(-0.12)], [w * 0.5, hs + ht * 0.35, zt(-0.02)]],
          [[w + 0.058 * sc, hs - 0.02, zt(-0.3)], [w - 0.01, hs - 0.03, zt(-0.1)], [w * 0.5, hs - 0.03, zt(0.0)]],
          [[w + 0.04 * sc, hs - 0.18, zt(-0.2)], [w - 0.02, hs - 0.17, zt(-0.05)], [w * 0.5, hs - 0.16, zt(0.0)]],
        ], { sub: 2 });
      });
    } else if (st !== "roadster") {
      // Petits flancs de radiateur.
      F.sym(() => F.de(vr === "street" ? NOIRMAT : C.corps).voile([
        [[w * 0.9, hs + ht * 0.55, zt(0.36)], [w + 0.03, hs + ht * 0.5, zt(0.1)], [w + 0.03, hs + ht * 0.32, zt(-0.12)]],
        [[w + 0.01, hs + ht * 0.22, zt(0.38)], [w + 0.046, hs + ht * 0.12, zt(0.1)], [w + 0.04, hs - 0.03, zt(-0.1)]],
        [[w * 0.86, hs - 0.04, zt(0.3)], [w + 0.03, hs - 0.1, zt(0.1)], [w + 0.03, hs - 0.16, zt(-0.03)]],
      ], { sub: 4, facette: st === "triple" ? (u) => u > 0.42 && u < 0.62 ? C.accent : null : undefined }));
    }
    if (elecN) F.sym(() => {
      F.de(C.corps).voile([[[w + 0.01, hs - 0.04, zt(0.1)], [w + 0.02, hs - 0.05, zt(0.6)], [w - 0.01, hs - 0.06, zt(1.05)]], [[w + 0.02, hs - 0.2, zt(0.2)], [w + 0.025, hs - 0.2, zt(0.6)], [w, hs - 0.16, zt(1.0)]]], { sub: 3 });
      F.de(C.accent).voile([[[w + 0.016, hs - 0.085, zt(0.24)], [w + 0.024, hs - 0.095, zt(0.6)], [w + 0.006, hs - 0.1, zt(0.98)]], [[w + 0.017, hs - 0.105, zt(0.24)], [w + 0.025, hs - 0.115, zt(0.6)], [w + 0.007, hs - 0.12, zt(0.98)]]], { sub: 3, subV: 1 });
    });
    // Selle en deux niveaux et coque arrière relevée.
    const zp = mt ? 0.44 : c125 ? 0.4 : 0.46, hp = mt ? 0.05 : c125 ? 0.045 : 0.055;
    if (c125) {
      // Selle étroite et coupée court, queue relevée façon néo-sport.
      assise(F, G, [[zS - 0.05, hs - 0.02, hs + 0.05, 0.05, 3], [zS + 0.07, hs - 0.05, hs + 0.012, 0.105, 3.2, 0.8], [0.25, hs - 0.055, hs + 0.005, 0.125, 3.4, 0.8], [zp - 0.04, hs - 0.045, hs + 0.02, 0.11, 3.4, 0.8], [zp + 0.02, hs - 0.02, hs + hp, 0.095, 3.4, 0.8], [zp + 0.1, hs + 0.015, hs + hp + 0.02, 0.085, 3.4, 0.8], [zQ - 0.08, hQ - 0.07, hQ, 0.07, 3.2, 0.8], [zQ - 0.03, hQ - 0.045, hQ + 0.005, 0.038, 3]]);
    } else {
      assise(F, G, [[zS - 0.05, hs - 0.02, hs + 0.05, 0.055, 3], [zS + 0.07, hs - 0.05, hs + 0.012, 0.115, 3.2, 0.8], [0.27, hs - 0.06, hs, 0.145, 3.4, 0.8], [zp - 0.05, hs - 0.05, hs + 0.012, 0.135, 3.4, 0.8], [zp + 0.03, hs - 0.02, hs + hp, 0.115, 3.4, 0.8], [zp + 0.14, hs + 0.02, hs + hp + 0.022, 0.1, 3.4, 0.8], [zQ - 0.12, hQ - 0.08, hQ + 0.0, 0.08, 3.2, 0.8], [zQ - 0.05, hQ - 0.05, hQ + 0.005, 0.045, 3]]);
    }
    F.de(C.corps).coque([[zS + 0.1, hs - 0.12, hs - 0.05, c125 ? 0.085 : 0.1, 3.4, 0.7], [zp - 0.06, hs - 0.11, hs - 0.02, c125 ? 0.115 : 0.135, 3.6, 0.6, 1], [zp + 0.08, hs - 0.06, hs + hp * 0.75, c125 ? 0.105 : 0.12, 3.6, 0.55, 1], [zQ - 0.13, hQ - 0.13, hQ - 0.035, c125 ? 0.08 : 0.095, 3.6, 0.5, 1], [zQ - 0.03, hQ - 0.07, hQ - 0.01, 0.055, 3.4, 0.6], [zQ + 0.015, hQ - 0.035, hQ - 0.004, 0.026, 3]],
      { n: 20, sub: 4, facette: (u, v) => u < 0.3 && hv(v) < 0.4 ? NOIRMAT : (st === "triple" || c125) && hv(v) < -0.25 ? NOIRMAT : null });
    F.de(PLASTIQUE).coque([[zp - 0.1, hs - 0.15, hs - 0.09, 0.09, 4], [zQ - 0.2, hQ - 0.17, hQ - 0.1, 0.085, 4], [zQ - 0.04, hQ - 0.1, hQ - 0.06, 0.05, 4]], { n: 12, sub: 2 });
    if (vr === "street") F.de(C.corps).coque([[zp + 0.0, hs + 0.02, hs + hp + 0.01, 0.1, 3.2], [zp + 0.1, hs + 0.04, hs + hp + 0.05, 0.105, 3.2], [zQ - 0.1, hQ - 0.07, hQ + 0.018, 0.08, 3.2], [zQ - 0.03, hQ - 0.04, hQ + 0.012, 0.035, 3]], { n: 16, sub: 3 });
    supportPlaque(F, G, [0, hQ - 0.09, zQ - 0.1], [0, hQ - 0.18, zQ + 0.08]);
    if (st === "triple" || st === "125" || vr === "italien") {
      // Sabot moteur.
      F.de(st === "triple" && vr === "street" ? C.corps : NOIRMAT).coque([[zC - 0.3, 0.2, 0.3, 0.05, 3], [zC - 0.2, 0.155, 0.31, 0.13, 3.4, 0.5, 1, 0.4], [zC + 0.0, 0.14, 0.27, 0.15, 3.4, 0.5, 1, 0.4], [zC + 0.2, 0.15, 0.24, 0.12, 3.2, 0.5, 1, 0.4], [zC + 0.3, 0.17, 0.22, 0.05, 3]], { n: 16, sub: 3 });
    }
  } else if (genre === "sport") {
    const id = G.f.id, pt = vr === "petite" || id === "libellule_400", hyper = vr === "hyper", k = pt ? 0.92 : hyper ? 1.08 : 1, w = (0.17 + 0.01 * Math.min(1, gros)) * (pt ? 0.92 : 1), yN = 2 * rAv + (pt ? 0.155 : 0.16), zN = zAv - (hyper ? 0.1 : pt ? 0.06 : 0.07), ht = pt ? 0.165 : 0.215;
    const v4 = st === "v4", r1 = st === "r1", accent = C.accent;
    carenage(F, G, { w, yN, zN, k, haut: 0, bouche: id === "r1_cp4" ? 1.3 : id === "supersport600" ? 1.2 : id === "daytona" ? 0.75 : 1,
      flanc: v4 || r1 || vr === "compresseur" || id === "busard" ? null : accent,
      sabot: v4 ? CARBONE : r1 || vr === "compresseur" || id === "libellule_400" ? NOIRMAT : hyper || st === "sportive" ? accent : C.corps, plein: pt });
    // Optiques acérées enveloppant le nez, signatures distinctes par sportive.
    const ptN = (x: number, y: number, d = 0): P3 => {
      // Surface avant réelle du nez (coque e=4.2..4.6) : légèrement reculée vers l'extérieur et sur le haut du front.
      const ax = Math.abs(x), u = Math.max(0, Math.min(1, (ax - 0.040 * k) / (0.115 * k)));
      return [x, y, zN - 0.026 + u * 0.058 + u * u * 0.026 + Math.max(0, y - yN) * 0.42 - d];
    };
    const bandeau = (pts: [number, number][][], mat: Matiere, d: number) => F.de(mat).voile(pts.map((l) => l.map(([x, y]) => ptN(x, y, d))), { sub: 3, subV: 2 });
    if (id === "sportive") {
      // Fauvette 1000 RR (S 1000 RR) : optiques asymétriques, gros oeil gauche et fente droite, sourcils LED.
      for (const sgn of [1, -1]) {
        const gd = sgn > 0;
        bandeau([
          [[sgn * 0.044 * k, yN + (gd ? 0.012 : 0.002) * k], [sgn * 0.094 * k, yN + (gd ? 0.036 : 0.020) * k], [sgn * (gd ? 0.148 : 0.106) * k, yN + (gd ? 0.056 : 0.032) * k]],
          [[sgn * 0.042 * k, yN + (gd ? -0.046 : -0.032) * k], [sgn * 0.094 * k, yN + (gd ? -0.024 : -0.016) * k], [sgn * (gd ? 0.146 : 0.104) * k, yN + (gd ? 0.014 : 0.010) * k]],
        ], NOIRBRILLANT, 0.015);
        bandeau([
          [[sgn * 0.054 * k, yN + (gd ? 0.000 : -0.004) * k], [sgn * 0.096 * k, yN + (gd ? 0.020 : 0.010) * k], [sgn * (gd ? 0.136 : 0.094) * k, yN + (gd ? 0.040 : 0.026) * k]],
          [[sgn * 0.054 * k, yN + (gd ? -0.034 : -0.024) * k], [sgn * 0.096 * k, yN + (gd ? -0.014 : -0.010) * k], [sgn * (gd ? 0.134 : 0.092) * k, yN + (gd ? 0.016 : 0.010) * k]],
        ], LENTILLE, 0.020);
        bandeau([
          [[sgn * 0.044 * k, yN + (gd ? 0.010 : 0.000) * k], [sgn * 0.094 * k, yN + (gd ? 0.033 : 0.017) * k], [sgn * (gd ? 0.146 : 0.104) * k, yN + (gd ? 0.052 : 0.028) * k]],
          [[sgn * 0.044 * k, yN + (gd ? 0.002 : -0.004) * k], [sgn * 0.094 * k, yN + (gd ? 0.025 : 0.012) * k], [sgn * (gd ? 0.146 : 0.104) * k, yN + (gd ? 0.044 : 0.022) * k]],
        ], BLANC_LED, 0.025);
      }
    } else F.sym(() => {
      if (vr === "petite") {
        // Sportive 250 : double optique rond logé dans un masque sombre, sourcils LED.
        bandeau([
          [[0.030 * k, yN + 0.050 * k], [0.078 * k, yN + 0.055 * k], [0.126 * k, yN + 0.036 * k]],
          [[0.030 * k, yN - 0.055 * k], [0.078 * k, yN - 0.062 * k], [0.126 * k, yN - 0.040 * k]],
        ], NOIRBRILLANT, 0.016);
        const c0 = ptN(0.066 * k, yN - 0.004 * k, 0.012);
        F.de(NOIRBRILLANT).bille(0.044 * k, [c0[0], c0[1], c0[2] - 0.004], [1.18, 0.86, 0.5], [0, 0.15, 0.05], 12);
        F.de(LENTILLE).bille(0.034 * k, [c0[0], c0[1], c0[2] - 0.016], [1.1, 0.8, 0.45], [0, 0.15, 0.05], 12);
        F.de(BLANC_LED).galet([0.052 * k, 0.008, 0.008], [c0[0] + 0.008, c0[1] + 0.03, c0[2] - 0.02], [0, 0.15, 0.25], 0.003, 1);
      } else if (vr === "trois") {
        // Sirocco 675 R (Daytona 675 R) : doubles phares cat-eye effilés encadrant la bouche ram-air centrale.
        bandeau([
          [[0.042 * k, yN + 0.010 * k], [0.090 * k, yN + 0.042 * k], [0.146 * k, yN + 0.062 * k]],
          [[0.040 * k, yN - 0.042 * k], [0.096 * k, yN - 0.014 * k], [0.142 * k, yN + 0.024 * k]],
        ], NOIRBRILLANT, 0.015);
        bandeau([
          [[0.050 * k, yN + 0.000 * k], [0.094 * k, yN + 0.028 * k], [0.136 * k, yN + 0.046 * k]],
          [[0.050 * k, yN - 0.032 * k], [0.096 * k, yN - 0.006 * k], [0.134 * k, yN + 0.024 * k]],
        ], LENTILLE, 0.020);
        bandeau([
          [[0.044 * k, yN + 0.012 * k], [0.092 * k, yN + 0.040 * k], [0.145 * k, yN + 0.060 * k]],
          [[0.044 * k, yN + 0.004 * k], [0.092 * k, yN + 0.032 * k], [0.145 * k, yN + 0.052 * k]],
        ], BLANC_LED, 0.025);
      } else if (v4) {
        // Panigale V4 : sourcils LED fins horizontaux + logements noirs profonds dessous.
        bandeau([
          [[0.042 * k, yN + 0.020 * k], [0.095 * k, yN + 0.028 * k], [0.146 * k, yN + 0.038 * k]],
          [[0.040 * k, yN - 0.038 * k], [0.095 * k, yN - 0.026 * k], [0.144 * k, yN - 0.006 * k]],
        ], NOIRBRILLANT, 0.015);
        bandeau([
          [[0.052 * k, yN + 0.002 * k], [0.096 * k, yN + 0.010 * k], [0.136 * k, yN + 0.020 * k]],
          [[0.052 * k, yN - 0.022 * k], [0.096 * k, yN - 0.012 * k], [0.136 * k, yN + 0.002 * k]],
        ], LENTILLE, 0.020);
        bandeau([
          [[0.042 * k, yN + 0.019 * k], [0.095 * k, yN + 0.027 * k], [0.146 * k, yN + 0.036 * k]],
          [[0.042 * k, yN + 0.010 * k], [0.095 * k, yN + 0.018 * k], [0.146 * k, yN + 0.027 * k]],
        ], BLANC_LED, 0.025);
      } else if (r1) {
        // R1 CP4 : fins sourcils DRL hauts + petits projecteurs ronds sous les joues.
        bandeau([
          [[0.048 * k, yN + 0.022 * k], [0.098 * k, yN + 0.040 * k], [0.142 * k, yN + 0.050 * k]],
          [[0.048 * k, yN + 0.010 * k], [0.098 * k, yN + 0.028 * k], [0.142 * k, yN + 0.038 * k]],
        ], BLANC_LED, 0.023);
        const pp = ptN(0.088 * k, yN - 0.038 * k, 0.022);
        F.de(NOIRBRILLANT).bille(0.026 * k, [pp[0], pp[1], pp[2] + 0.008], [1, 1, 0.55], [0, -0.5, 0], 10);
        F.de(LENTILLE).bille(0.019 * k, pp, [1, 1, 0.5], [0, -0.5, 0], 10);
      } else {
        // Autres sportives : doubles optiques effilées anguleuses avec lentilles lumineuses et DRL.
        bandeau([
          [[0.042 * k, yN + 0.014 * k], [0.092 * k, yN + 0.036 * k], [0.144 * k, yN + 0.052 * k]],
          [[0.040 * k, yN - 0.038 * k], [0.094 * k, yN - 0.018 * k], [0.142 * k, yN + 0.016 * k]],
        ], NOIRBRILLANT, 0.015);
        bandeau([
          [[0.050 * k, yN + 0.002 * k], [0.094 * k, yN + 0.020 * k], [0.134 * k, yN + 0.036 * k]],
          [[0.050 * k, yN - 0.028 * k], [0.094 * k, yN - 0.008 * k], [0.134 * k, yN + 0.016 * k]],
        ], LENTILLE, 0.020);
        bandeau([
          [[0.042 * k, yN - 0.026 * k], [0.094 * k, yN - 0.008 * k], [0.140 * k, yN + 0.022 * k]],
          [[0.042 * k, yN - 0.034 * k], [0.094 * k, yN - 0.016 * k], [0.140 * k, yN + 0.014 * k]],
        ], BLANC_LED, 0.025);
      }
    });
    // Bulle double-courbure haute qui couvre le bloc compteur + masque noir céramique court (ne masque pas l'écran en vue casque).
    const zb = zN + 0.025, yb = yN + 0.068 * k, hb = (hyper ? 0.29 : pt ? 0.29 : 0.235) * k, lb = pt ? 0.36 : hyper ? 0.42 : 0.33;
    F.de(NOIRBRILLANT).voile([
      [[-0.088 * k, yb - 0.015, zb + 0.015], [0, yb + 0.010, zb - 0.005], [0.088 * k, yb - 0.015, zb + 0.015]],
      [[-0.100 * k, yb + hb * 0.22, zb + 0.085], [0, yb + hb * 0.28, zb + 0.068], [0.100 * k, yb + hb * 0.22, zb + 0.085]],
    ], { sub: 4 });
    V.de(pt ? VITRE : VITRE_FUMEE).voile([
      [[-0.090 * k, yb - 0.005, zb + 0.008], [0, yb + 0.020, zb - 0.012], [0.090 * k, yb - 0.005, zb + 0.008]],
      [[-0.135 * k, yb + hb * 0.56, zb + lb * 0.46], [0, yb + hb * 0.80, zb + lb * 0.38], [0.135 * k, yb + hb * 0.56, zb + lb * 0.46]],
      [[-0.118 * k, yb + hb * 0.84, zb + lb], [0, yb + hb * 1.04, zb + lb * 0.94], [0.118 * k, yb + hb * 0.84, zb + lb]],
    ], { sub: 5 });
    // Rétroviseurs à clignotant intégré.
    F.sym(() => {
      const a: P3 = [w * 0.68, yN + 0.105 * k, zAv + 0.20], b: P3 = [w + 0.11, yN + 0.20 * k, zAv + 0.25];
      F.de(PLASTIQUE).tube([a, [w * 0.96, yN + 0.18 * k, zAv + 0.22], b], [0.012, 0.009, 0.008], { n: 6, sub: 3 });
      F.de(C.corps).bille(0.06, [b[0] + 0.03, b[1] + 0.005, b[2]], [1, 0.52, 0.36], [0, 0.15, 0.1], 12).de(REFLECTEUR).bille(0.052, [b[0] + 0.03, b[1] + 0.005, b[2] + 0.017], [1, 0.48, 0.1], [0, 0.15, 0.1], 10);
      F.de(ORANGE).galet([0.04, 0.008, 0.008], [b[0] + 0.035, b[1] + 0.002, b[2] - 0.022], [0, 0.15, 0.1], 0.003, 1);
    });
    if (v4 || r1 || vr === "compresseur" || id === "sportive" || id === "energica") F.sym(() => {
      // Ailerons.
      F.de(CARBONE).voile([[[w * 0.9, yN - 0.02, zAv + 0.2], [w + 0.1, yN - 0.035, zAv + 0.2]], [[w * 0.98, yN - 0.03, zAv + 0.33], [w + 0.1, yN - 0.05, zAv + 0.3]]], { sub: 2 });
      if (v4) F.voile([[[w * 0.95, yN - 0.1, zAv + 0.23], [w + 0.085, yN - 0.11, zAv + 0.23]], [[w, yN - 0.115, zAv + 0.34], [w + 0.085, yN - 0.125, zAv + 0.32]]], { sub: 2 }).galet([0.008, 0.11, 0.1], [w + 0.09, yN - 0.075, zAv + 0.26], [0, 0, 0], 0.003, 1);
    });
    if (id === "ouragan") F.sym(() => {
      // Ouragan H2 : écopes latérales vertes et bande de bas de carénage.
      F.de(NOIRBRILLANT).voile([
        [[w + 0.03, 0.73, zAv + 0.23], [w + 0.052, 0.69, zAv + 0.32], [w + 0.05, 0.625, zAv + 0.44]],
        [[w + 0.03, 0.61, zAv + 0.23], [w + 0.054, 0.575, zAv + 0.32], [w + 0.052, 0.545, zAv + 0.43]],
      ], { sub: 4, subV: 2 });
      F.de(C.accent).voile([
        [[w + 0.034, 0.742, zAv + 0.22], [w + 0.056, 0.698, zAv + 0.315], [w + 0.054, 0.635, zAv + 0.435]],
        [[w + 0.034, 0.728, zAv + 0.22], [w + 0.056, 0.684, zAv + 0.315], [w + 0.054, 0.621, zAv + 0.435]],
      ], { sub: 4, subV: 2 });
      F.de(C.accent).voile([
        [[w + 0.035, 0.47, zAv + 0.27], [w + 0.042, 0.48, zAv + 0.45], [w + 0.036, 0.51, zC + 0.2]],
        [[w + 0.036, 0.445, zAv + 0.29], [w + 0.043, 0.455, zAv + 0.455], [w + 0.037, 0.49, zC + 0.2]],
      ], { sub: 4, subV: 1 });
    });
    if (id === "energica") F.sym(() => {
      // Éclipse SBK-E : ouïes d'extraction et liseré vert sur le flanc.
      F.de(C.accent).voile([[[w + 0.036, 0.5, zAv + 0.3], [w + 0.044, 0.515, zAv + 0.47]], [[w + 0.037, 0.355, zAv + 0.32], [w + 0.045, 0.37, zAv + 0.49]]], { sub: 3, subV: 1 });
    });
    // Réservoir bossu pour se coucher dessus.
    F.de(C.corps).coque([
      [zt(-0.05), hs + ht * 0.2, hs + ht * 0.62, 0.05, 3], [zt(0.12), hs - 0.01, hs + ht * 0.86, w * 0.62, 3.2, 0.9, 0.7, 0.55], [zt(0.38), hs - 0.03, hs + ht * 0.98, w * 0.86, 3.4, 0.8, 0.68, 0.6],
      [zt(0.62), hs - 0.03, hs + ht, w * 0.9, 3.2, 0.6, 0.72, 0.62], [zt(0.82), hs - 0.03, hs + ht * 0.82, w * 0.78, 3, 0.42, 0.8, 0.66], [zt(0.98), hs - 0.03, hs + ht * 0.44, w * 0.56, 3, 0.45, 0.8, 0.6], [zt(1.12), hs - 0.03, hs + ht * 0.12, w * 0.3, 3],
    ], { n: 28, sub: 5, facette: v4 || vr === "compresseur" ? undefined : (u, v) => dessus(v, 28) ? accent : null });
    bouchon(hs + ht * 0.97, zt(0.42), 0.05);
    // Selle fine, dosseret relevé et effilé ; sur la petite sportive, selle biplace étagée.
    const zp = pt ? 0.32 : 0.47;
    if (pt) {
      assise(F, G, [[zS - 0.04, hs - 0.02, hs + 0.045, 0.055, 3], [zS + 0.08, hs - 0.045, hs + 0.01, 0.12, 3.2, 0.8], [0.22, hs - 0.05, hs + 0.005, 0.135, 3.4, 0.8], [zp, hs - 0.04, hs + 0.02, 0.12, 3.4, 0.8]]);
      assise(F, G, [[0.295, hs + 0.025, hs + 0.085, 0.065, 3.2], [0.345, hs + 0.045, hs + 0.115, 0.105, 3.4, 0.9], [0.435, hs + 0.055, hs + 0.12, 0.10, 3.4, 0.9], [0.49, hs + 0.075, hs + 0.105, 0.07, 3.2]]);
    } else assise(F, G, [[zS - 0.04, hs - 0.02, hs + 0.045, 0.055, 3], [zS + 0.08, hs - 0.045, hs + 0.01, 0.12, 3.2, 0.8], [0.3, hs - 0.05, hs + 0.0, 0.145, 3.4, 0.8], [zp - 0.03, hs - 0.04, hs + 0.02, 0.13, 3.4, 0.8], [zp + 0.02, hs - 0.02, hs + 0.05, 0.1, 3.2]]);
    const hC = pt ? 0.055 : 0.085;
    F.de(C.corps).coque([[zS + 0.12, hs - 0.11, hs - 0.04, 0.1, 3.4, 0.7], [zp - 0.05, hs - 0.1, hs - 0.0, 0.14, 3.6, 0.6, 1], [zp + 0.06, hs - 0.04, hs + hC, 0.125, 3.6, 0.55, 0.85], [zQ - 0.16, hQ - 0.15, hQ - 0.0, 0.1, 3.6, 0.5, 0.8], [zQ - 0.04, hQ - 0.085, hQ + 0.0, 0.06, 3.4, 0.6, 0.8], [zQ + 0.02, hQ - 0.04, hQ - 0.005, 0.025, 3]],
      { n: 24, sub: 4, facette: (u, v) => u < 0.25 && hv(v) < 0.4 ? NOIRMAT : u > 0.5 && u < 0.74 && hv(v) > -0.5 && hv(v) < 0.0 ? false : hv(v) > 0.9 && u > 0.42 && u < 0.78 ? G.C.selle : hv(v) < -0.5 && u > 0.3 ? (v4 ? CARBONE : accent) : null });
    if (id === "busard") {
      // Busard 1340 R (Hayabusa) : longue bosse de selle passager lisse et peinte, flancs pleins.
      F.de(C.corps).coque([[zp - 0.02, hs - 0.02, hs + 0.075, 0.118, 3.2, 0.85], [zp + 0.08, hs + 0.005, hs + 0.15, 0.125, 3.4, 0.7, 0.88], [zQ - 0.15, hQ - 0.035, hQ + 0.025, 0.108, 3.4, 0.72, 0.82], [zQ - 0.04, hQ - 0.065, hQ - 0.005, 0.058, 3.2, 0.8], [zQ + 0.02, hQ - 0.04, hQ - 0.012, 0.022, 3]], { n: 22, sub: 4 });
      F.sym(() => F.de(C.accent).voile([[[0.126, hs + 0.04, zp + 0.01], [0.13, hs + 0.085, zp + 0.12], [0.113, hQ - 0.04, zQ - 0.13]], [[0.127, hs + 0.02, zp + 0.02], [0.131, hs + 0.062, zp + 0.13], [0.114, hQ - 0.062, zQ - 0.13]]], { sub: 3 }));
    }
    supportPlaque(F, G, [0, hQ - 0.09, zQ - 0.12], [0, hQ - 0.19, zQ + 0.07]);
    h.stopTaille = [0.07, 0.02, 0.02];
  } else if (genre === "retro" || genre === "scrambler") {
    const ht = 0.2, w = 0.132 + 0.02 * Math.min(1, gros), scr = genre === "scrambler";
    // Réservoir goutte d'eau, grippe-genoux et filets propres à chaque classique.
    const tankFac = (u: number, v: number) => {
      const h = hv(v);
      if (u > 0.52 && u < 0.8 && Math.abs(h) < 0.42) return GOMME;
      if (id === "hirondelle") return ((h > 0.56 && h < 0.62) || (h > 0.70 && h < 0.75)) && u > 0.08 && u < 0.92 ? C.accent : null;
      if (id === "mono500") return dessus(v, 32) && u > 0.04 && u < 0.94 ? C.accent : null; // bande de course sur le dessus
      if (id === "bonneville") return (h > 0.5 && h < 0.68 || Math.abs(h) < 0.1 && u > 0.35 && u < 0.65) && u > 0.08 && u < 0.92 ? C.accent : (u > 0.5 && u < 0.62 && h > 0.05 && h < 0.3 ? NOIRMAT : null);
      if (scr) return h > 0.52 && h < 0.66 && u > 0.08 && u < 0.92 ? C.accent : null;
      return h > 0.5 && h < 0.72 && u > 0.08 && u < 0.92 ? C.accent : null;
    };
    // Réservoir long et profond de la classique TT, posé sur le moteur ; goutte plus courte ailleurs.
    if (id === "mono500") F.de(C.corps).coque([
      [zt(-0.06), hs + 0.055, hs + 0.165, 0.045, 2.8], [zt(0.06), hs - 0.005, hs + 0.2, 0.105, 3, 0.85, 0.85, 0.55], [zt(0.3), hs - 0.03, hs + 0.215, 0.142, 3.1, 0.85, 0.8, 0.55],
      [zt(0.58), hs - 0.035, hs + 0.2, 0.142, 3.1, 0.8, 0.8, 0.55], [zt(0.84), hs - 0.035, hs + 0.155, 0.112, 3, 0.75, 0.82, 0.55], [zt(1.06), hs - 0.03, hs + 0.095, 0.082, 3], [zt(1.16), hs - 0.015, hs + 0.05, 0.045, 2.8],
    ], { n: 32, sub: 5, facette: tankFac });
    else F.de(C.corps).coque([
      [zt(-0.02), hs + 0.07, hs + ht * 0.8, 0.04, 2.6], [zt(0.1), hs + 0.025, hs + ht * 0.98, w * 0.74, 2.8, 0.85, 0.85, 0.55], [zt(0.32), hs + 0.01, hs + ht * 1.04, w, 2.8, 0.85, 0.82, 0.55],
      [zt(0.58), hs + 0.01, hs + ht * 0.98, w * 0.96, 2.8, 0.8, 0.82, 0.55], [zt(0.82), hs + 0.01, hs + ht * 0.8, w * 0.76, 2.8, 0.75, 0.85, 0.55], [zt(1.0), hs + 0.015, hs + ht * 0.5, w * 0.5, 2.8], [zt(1.08), hs + 0.02, hs + ht * 0.3, w * 0.22, 2.6],
    ], { n: 28, sub: 5, facette: tankFac });
    F.de(CHROME).tour([[0, 0.034], [0.012, 0.034], [0.02, 0.022], [0.02, 0]], { seg: 16, p: [0.03, hs + ht * 1.03, zt(0.3)], rot: [0, 0, Math.PI / 2] });
    if (vr === "cafe") {
      // Selle monoplace et dosseret arrondi couleur caisse.
      assise(F, G, [[zS - 0.04, hs - 0.03, hs + 0.03, 0.07, 3.4], [zS + 0.06, hs - 0.05, hs + 0.012, 0.12, 3.6, 0.9], [0.3, hs - 0.055, hs, 0.135, 3.8, 0.9], [0.44, hs - 0.05, hs + 0.02, 0.13, 3.8, 0.9], [0.5, hs - 0.03, hs + 0.05, 0.1, 3.4]]);
      F.de(C.corps).coque([[0.4, hs - 0.07, hs - 0.02, 0.11, 3], [0.5, hs - 0.075, hs + 0.1, 0.128, 3, 0.8, 0.8], [0.62, hs - 0.065, hs + 0.13, 0.12, 3, 0.8, 0.75], [0.74, hs - 0.03, hs + 0.105, 0.085, 2.8], [0.79, hs + 0.0, hs + 0.075, 0.035, 2.6]], { n: 24, sub: 4, facette: (u, v) => Math.abs(v - 0.25) < 1.5 / 24 ? C.accent : null });
      h.stop = [0, hs + 0.04, 0.795]; h.stopTaille = [0.05, 0.05, 0.012];
      F.sym(() => F.de(C.corps).galet([0.03, 0.12, 0.18], [0.125, hs - 0.14, 0.2], [0.15, 0, 0.05], 0.04, 2));
      supportPlaque(F, G, [0, hs - 0.03, 0.72], [0, hs - 0.14, zAr + 0.27], true);
    } else {
    // Selle plate à bourrelet ; sur la classique anglaise, selle pilote + coussin passager surélevé et arceau.
      const zf = zQ - (scr ? 0.2 : 0.1);
      if (id === "hirondelle") {
        assise(F, G, [[zS - 0.04, hs - 0.03, hs + 0.035, 0.07, 3.4], [zS + 0.05, hs - 0.05, hs + 0.015, 0.125, 3.6, 0.9], [0.24, hs - 0.05, hs + 0.02, 0.14, 3.8, 0.9], [0.34, hs - 0.03, hs + 0.04, 0.13, 3.6, 0.9]]);
        assise(F, G, [[0.38, hs - 0.01, hs + 0.05, 0.075, 3.4], [0.43, hs + 0.005, hs + 0.07, 0.125, 3.6, 0.9], [0.56, hs + 0.02, hs + 0.075, 0.115, 3.6, 0.9], [0.63, hs + 0.03, hs + 0.06, 0.07, 3.2]]);
        // Platines de selle : le siège du pilote et le pouf reposent sur la boucle du cadre.
        F.de(NOIRMAT).coque([[zS + 0.02, hs - 0.12, hs - 0.02, 0.06, 3], [0.3, hs - 0.12, hs - 0.02, 0.09, 3.2], [0.62, hs - 0.09, hs + 0.035, 0.08, 3.2], [0.66, hs - 0.07, hs + 0.02, 0.05, 3]], { n: 16, sub: 2 });
        // Arceau passager chromé et pare-jupe latéral gauche de la tradition indienne.
        F.de(CHROME).sym(() => F.tube([[0.135, hs - 0.02, 0.46], [0.155, hs + 0.04, 0.52], [0.15, hs + 0.075, 0.63], [0.09, hs + 0.065, 0.74]], 0.011, { n: 6, sub: 3, bouts: false }));
        F.de(CHROME).tube([[-0.16, hs - 0.02, 0.42], [-0.172, hs - 0.12, 0.46], [-0.172, 0.46, 0.52], [-0.16, 0.35, 0.48]], 0.008, { n: 6, sub: 3 });
        for (const dz of [-0.04, 0.04]) F.de(CHROME).barre([-0.17, hs - 0.06, 0.48 + dz], [-0.168, 0.38, 0.51 + dz], 0.005, 0.005, 5);
      } else if (id === "mono500") {
        // Selle monoplace et capot de dosseret couleur caisse, bas et allongé, souligné d'un filet doré.
        assise(F, G, [[zS - 0.02, hs - 0.03, hs + 0.03, 0.075, 3.4], [zS + 0.07, hs - 0.05, hs + 0.012, 0.125, 3.6, 0.9], [0.3, hs - 0.055, hs + 0.004, 0.14, 3.8, 0.9], [0.43, hs - 0.05, hs + 0.022, 0.135, 3.8, 0.9], [0.49, hs - 0.03, hs + 0.055, 0.105, 3.4]]);
        F.de(C.corps).coque([[0.41, hs - 0.06, hs - 0.02, 0.12, 3.2], [0.49, hs - 0.062, hs + 0.075, 0.134, 3.2, 0.8, 0.8], [0.6, hs - 0.055, hs + 0.1, 0.126, 3.2, 0.8, 0.78], [0.71, hs - 0.035, hs + 0.085, 0.1, 3], [0.77, hs - 0.005, hs + 0.055, 0.05, 2.8]],
          { n: 32, sub: 4, facette: (_u, v) => dessus(v, 32) ? C.accent : null });
      } else {
        assise(F, G, [[zS - 0.04, hs - 0.03, hs + 0.03, 0.07, 3.4], [zS + 0.05, hs - 0.05, hs + 0.012, 0.125, 3.6, 0.9], [0.3, hs - 0.055, hs + 0.005, 0.14, 3.8, 0.9], [0.5, hs - 0.05, hs + 0.02, 0.135, 3.8, 0.9], [zf - 0.08, hs - 0.04, hs + 0.035, 0.125, 3.6, 0.9], [zf, hs - 0.02, hs + 0.04, 0.07, 3]]);
      }
      // Caches latéraux.
      F.sym(() => F.de(scr ? ALU : C.corps).galet([0.03, 0.13, 0.2], [0.13, hs - 0.14, 0.2], [0.15, 0, 0.05], 0.04, 3));
      if (id === "mono500") {
        // Arrière court : feu rond dans le dosseret, plaque relevée juste dessous, pas de garde-boue chromé.
        F.de(NOIRMAT).tour([[-0.03, 0.03], [0, 0.036]], { seg: 16, p: [0, hs + 0.028, 0.772], rot: [0, -Math.PI / 2, 0] });
        h.stop = [0, hs + 0.028, 0.778]; h.stopTaille = [0.056, 0.056, 0.014];
        supportPlaque(F, G, [0, hs - 0.05, 0.68], [0, hs - 0.13, 0.86], true);
        return h;
      }
      const pt = gardeBoueArriere(F, G, scr ? ALU : genre === "retro" ? CHROME : C.corps, scr ? 0.5 : 0.75, scr ? -0.75 : -1.25, 0.05, 0.02);
      const a = scr ? -0.7 : -1.05, p = pt(a, 0.012);
      // Feu rond et plaque sur le garde-boue.
      F.de(CHROME).tour([[-0.05, 0.02], [-0.02, 0.036], [0.0, 0.038]], { seg: 14, p: [0, p[1] + 0.02, p[2] + 0.01], rot: [0, -Math.PI / 2, 0] });
      h.stop = [0, p[1] + 0.02, p[2] + 0.012]; h.stopTaille = [id === "hirondelle" ? 0.052 : 0.06, id === "hirondelle" ? 0.052 : 0.06, 0.012];
      const q = pt(a - 0.24, 0.012);
      F.de(NOIRMAT).sym(() => F.barre([0.03, p[1] - 0.005, p[2] - 0.012], [0.03, q[1] + 0.03, q[2] - 0.004], 0.008, 0.008, 6)); // pattes de plaque
      F.de(BLANC).boite([0.185, 0.118, 0.004], [0, q[1], q[2] + 0.004], [-0.2, 0, 0]).de(matiere(0x15161a, 0.6)).boite([0.14, 0.04, 0.002], [0, q[1], q[2] + 0.0075], [-0.2, 0, 0]).de(NOIRMAT).galet([0.2, 0.132, 0.008], [0, q[1], q[2]], [-0.2, 0, 0], 0.004, 1);
      F.sym(() => clignotant(F, [0.07, p[1] + 0.03, p[2] - 0.06], [0.15, p[1] + 0.035, p[2] - 0.06], true));
    }
    if (scr) { F.de(ALU).galet([0.26, 0.012, 0.36], [0, 0.185, zC + 0.0], [0, 0, 0], 0.006, 1).galet([0.24, 0.012, 0.14], [0, 0.23, zC - 0.22], [0.75, 0, 0], 0.006, 1); F.sym(() => F.de(BLANC).galet([0.012, 0.15, 0.2], [0.145, hs - 0.13, 0.36], [0.2, 0, 0], 0.05, 2)); }
  } else if (genre === "custom") {
    const tourer = vr === "tourer", bob = vr === "bobber", muscle = vr === "muscle", w = muscle ? 0.155 : bob ? 0.12 : tourer ? 0.17 : 0.145, y0 = hs - (muscle ? 0.005 : 0.015), lg = bob ? 0.82 : muscle ? 1.05 : 1;
    // Petit réservoir en amande, incliné vers la selle.
    const zr = (t: number) => zT + 0.02 + (zS + 0.02 - zT) * t * lg;
    F.de(C.corps).coque([
      [zr(-0.02), y0 + 0.13, y0 + 0.19, 0.035, 2.6], [zr(0.12), y0 + 0.075, y0 + 0.235, w * 0.78, 2.7, 0.85, 0.8, 0.5], [zr(0.36), y0 + 0.04, y0 + 0.235, w, 2.7, 0.85, 0.8, 0.5],
      [zr(0.62), y0 + 0.01, y0 + 0.2, w * 0.92, 2.7, 0.8, 0.82, 0.5], [zr(0.86), y0 - 0.01, y0 + 0.14, w * 0.66, 2.7], [zr(1.02), y0 - 0.015, y0 + 0.08, w * 0.3, 2.6],
    ], { n: 28, sub: 5, facette: (u, v) => u > 0.16 && u < 0.8 && Math.abs(hv(v)) < 0.42 ? C.accent : null });
    F.de(CHROME).tour([[0, 0.034], [0.012, 0.034], [0.02, 0.022], [0.02, 0]], { seg: 16, p: [0, y0 + 0.232, zr(0.3)], rot: [-0.1, 0, Math.PI / 2] });
    // Cache latéral / boîte à huile sous la selle.
    F.sym(() => F.de(bob ? NOIRMAT : muscle ? C.corps : CHROME).galet([0.03, 0.13, 0.2], [0.132, hs - 0.2, 0.12], [0.12, 0, 0.05], 0.04, 2));
    // Selle creusée, pouf passager.
    const zs = G.bassin[1];
    assise(F, G, [[zs - 0.24, hs + 0.0, hs + 0.07, 0.06, 3], [zs - 0.14, hs - 0.04, hs + 0.02, 0.13, 3.4, 0.85], [zs + 0.0, hs - 0.055, hs - 0.005, 0.16, 3.6, 0.85], [zs + 0.13, hs - 0.04, hs + 0.045, 0.15, 3.6, 0.85], [zs + 0.2, hs + 0.0, hs + 0.09, 0.1, 3.2]]);
    // Platine sous la selle, jusqu'au cadre.
    F.de(NOIRMAT).coque([[zs - 0.16, hs - 0.13, hs - 0.01, 0.06, 3], [zs, hs - 0.14, hs - 0.03, 0.1, 3.2], [zs + 0.14, hs - 0.13, hs + 0.0, 0.09, 3.2], [zs + 0.19, hs - 0.1, hs + 0.02, 0.05, 3]], { n: 16, sub: 2 });
    const pt = gardeBoueArriere(F, G, muscle ? C.corps : C.corps, 0.55, bob ? -0.85 : muscle ? -1.12 : -1.3, 0.04, tourer ? 0.08 : muscle ? 0.06 : 0.035);
    if (!bob) { const p0 = pt(-0.25, 0.03); assise(F, G, [[p0[2] - 0.13, p0[1] - 0.005, p0[1] + 0.04, 0.07, 3.4], [p0[2], p0[1] - 0.02, p0[1] + 0.045, 0.11, 3.6], [p0[2] + 0.13, p0[1] - 0.06, p0[1] + 0.01, 0.07, 3.4]], 16); }
    const a = bob ? -0.8 : -1.1, p = pt(a, 0.014);
    F.de(CHROME).tour([[-0.04, 0.02], [-0.015, 0.034], [0.0, 0.036]], { seg: 14, p: [0, p[1] + 0.012, p[2] + 0.012], rot: [0, -Math.PI / 2, 0] });
    h.stop = [0, p[1] + 0.012, p[2] + 0.014]; h.stopTaille = [0.055, 0.055, 0.012];
    // Plaque latérale gauche façon bobber, ou sous le feu.
    const q = pt(a - 0.22, 0.012);
    F.de(NOIRMAT).sym(() => F.barre([0.03, p[1] - 0.005, p[2] - 0.012], [0.03, q[1] + 0.03, q[2] - 0.004], 0.008, 0.008, 6));
    F.de(BLANC).boite([0.185, 0.118, 0.004], [0, q[1], q[2] + 0.004], [-0.25, 0, 0]).de(matiere(0x15161a, 0.6)).boite([0.14, 0.04, 0.002], [0, q[1], q[2] + 0.0075], [-0.25, 0, 0]).de(NOIRMAT).galet([0.2, 0.132, 0.008], [0, q[1], q[2]], [-0.25, 0, 0], 0.004, 1);
    F.sym(() => clignotant(F, [0.09, p[1] + 0.03, p[2] - 0.07], [0.17, p[1] + 0.03, p[2] - 0.07], true));
    if (tourer) { valise(F, 0.27, 0.5, zAr + 0.06, [0.2, 0.3, 0.56], C.corps); F.de(CHROME).sym(() => F.galet([0.13, 0.014, 0.3], [0.22, 0.3, zC - 0.2], [0, 0, 0], 0.006, 1)); }
  } else if (genre === "trail") {
    const gs = vr === "gs", ral = vr === "rallye", adv = vr === "adv", multi = G.f.id === "gerfaut", ht = 0.2, w = 0.16 + 0.03 * Math.min(1, gros), yB = 2 * rAv + 0.2, zB = zAv - (ral ? -0.14 : 0.1), zt0 = zPiv(G), yT = rAv + 0.38;
    // Réservoir haut aux épaules larges.
    F.de(C.corps).coque([
      [zt(-0.1), hs + 0.02, hs + ht * 0.8, 0.07, 3.2], [zt(0.08), hs - 0.06, hs + ht * 1.02, w * 0.9, 3.4, 0.8, 0.7, 0.6], [zt(0.34), hs - 0.07, hs + ht * 1.02, w, 3.4, 0.75, 0.68, 0.62],
      [zt(0.6), hs - 0.04, hs + ht * 0.9, w * 0.86, 3.2, 0.6, 0.72, 0.62], [zt(0.82), hs - 0.02, hs + ht * 0.62, w * 0.66, 3, 0.5, 0.8, 0.6], [zt(1.0), hs - 0.02, hs + ht * 0.34, w * 0.5, 3], [zt(1.12), hs - 0.02, hs + ht * 0.1, w * 0.28, 3],
    ], { n: 28, sub: 5, facette: (u, v) => {
      const h = hv(v);
      if (h < -0.25 && u < 0.6) return gs ? ALU : NOIRMAT;
      if (ral) return ((h > 0.2 && h < 0.55 && u > 0.1 && u < 0.7) || (u > 0.14 && u < 0.4 && h > -0.15 && h < 0.12)) ? C.accent : null;
      if (adv) return h > 0.22 && h < 0.5 && u > 0.1 && u < 0.72 ? C.accent : (u > 0.52 && u < 0.66 && h > -0.1 && h < 0.25 ? NOIRMAT : null);
      return h > 0.2 && h < 0.55 && u < 0.7 && u > 0.1 ? C.accent : null;
    } });
    bouchon(hs + ht * 1.02, zt(0.36), 0.02);
    // Tête de fourche fixe : bec, optique, bulle haute.
    if (ral) {
      // Tour rallye haute et étroite : carène peinte, optique à 4 LED carrés, écran fumé et déflecteurs latéraux.
      F.de(C.corps).coque([
        [zt0 - 0.34, yT + 0.03, yT + 0.3, 0.032, 3.2, 0.8, 0.9, 0.45],
        [zt0 - 0.29, yT - 0.03, yT + 0.37, 0.105, 3.8, 0.78, 0.85, 0.42],
        [zt0 - 0.17, yT - 0.02, yT + 0.34, 0.128, 3.8, 0.82, 0.72, 0.45],
        [zt0 - 0.02, yT + 0.02, yT + 0.27, 0.10, 3.4, 0.8, 0.7, 0.5],
        [zT + 0.02, hs - 0.02, hs + ht * 0.7, 0.085, 3.2, 0.8, 0.72, 0.55],
      ], { n: 24, sub: 4, facette: (u, v) => u > 0.06 && u < 0.30 && hv(v) > 0.62 && hv(v) < 0.78 ? C.accent : null });
      F.de(NOIRBRILLANT).galet([0.17, 0.15, 0.025], [0, yT + 0.19, zt0 - 0.315], [0.12, 0, 0], 0.018, 2);
      F.sym(() => {
        for (const dy of [-0.035, 0.035]) {
          F.de(NOIRBRILLANT).galet([0.062, 0.038, 0.016], [0.042, yT + 0.19 + dy, zt0 - 0.323], [0.12, 0, 0], 0.01, 1);
          F.de(LENTILLE).galet([0.05, 0.028, 0.012], [0.042, yT + 0.19 + dy, zt0 - 0.333], [0.12, 0, 0], 0.008, 1);
          F.de(BLANC_LED).galet([0.036, 0.007, 0.008], [0.042, yT + 0.19 + dy + 0.018, zt0 - 0.336], [0.12, 0, 0], 0.003, 1);
        }
      });
      V.de(VITRE).voile([
        [[-0.1, yT + 0.35, zt0 - 0.25], [0, yT + 0.37, zt0 - 0.29], [0.1, yT + 0.35, zt0 - 0.25]],
        [[-0.13, yT + 0.46, zt0 - 0.2], [0, yT + 0.49, zt0 - 0.24], [0.13, yT + 0.46, zt0 - 0.2]],
        [[-0.105, yT + 0.55, zt0 - 0.15], [0, yT + 0.58, zt0 - 0.19], [0.105, yT + 0.55, zt0 - 0.15]],
      ], { sub: 4 });
      F.sym(() => F.de(C.corps).voile([
        [[0.09, yT + 0.08, zt0 - 0.31], [0.118, yT + 0.09, zt0 - 0.19], [0.095, yT + 0.06, zt0 - 0.02]],
        [[0.085, yT - 0.01, zt0 - 0.3], [0.112, yT + 0.01, zt0 - 0.18], [0.09, yT - 0.01, zt0 - 0.04]],
        [[0.06, yT - 0.07, zt0 - 0.28], [0.086, yT - 0.05, zt0 - 0.16], [0.07, yT - 0.06, zt0 - 0.05]],
      ], { sub: 3, facette: (u) => u > 0.35 && u < 0.62 ? C.accent : null }));
      F.de(NOIRMAT).barre([0, yT - 0.02, zt0 - 0.2], [0, hs - 0.12, zt0 - 0.02], 0.02);
    } else if (adv) {
      // Tiger : museau court et large, bec intégré, double optique anguleux, grande bulle.
      F.de(C.corps).coque([
        [zB + 0.06, yB - 0.045, yB + 0.015, 0.025, 3.2, 0.6, 1, 0.4],
        [zB + 0.15, yB - 0.04, yB + 0.065, 0.085, 3.6, 0.55, 1, 0.35],
        [zPiv(G) - 0.18, yB - 0.005, yB + 0.18, 0.135, 3.8, 0.65, 0.9, 0.4],
        [zPiv(G) - 0.07, yB + 0.015, yB + 0.31, 0.17, 3.8, 0.75, 0.78, 0.42],
        [zT - 0.02, hs - 0.02, hs + ht * 0.9, 0.15, 3.4, 0.8, 0.7],
        [zT + 0.1, hs - 0.02, hs + ht * 0.9, 0.1, 3.2],
      ], { n: 26, sub: 5, facette: (u, v) => u > 0.14 && u < 0.36 && hv(v) > 0.38 && hv(v) < 0.58 ? C.accent : (hv(v) < -0.35 && u < 0.4 ? NOIRMAT : null) });
      const yl = yB + 0.145, zl = zPiv(G) - 0.16;
      F.de(NOIRBRILLANT).galet([0.24, 0.095, 0.06], [0, yl, zl + 0.01], [0.32, 0, 0], 0.02, 2);
      F.sym(() => {
        F.de(NOIRBRILLANT).galet([0.105, 0.06, 0.032], [0.064, yl, zl - 0.022], [0.32, -0.2, 0.22], 0.014, 2);
        F.de(LENTILLE).galet([0.08, 0.04, 0.018], [0.064, yl, zl - 0.04], [0.32, -0.2, 0.22], 0.01, 1);
        F.de(BLANC_LED).galet([0.06, 0.009, 0.009], [0.064, yl - 0.026, zl - 0.047], [0.32, -0.2, 0.22], 0.003, 1);
      });
      F.sym(() => F.de(C.corps).voile([
        [[0.13, yB + 0.22, zl + 0.01], [0.162, yB + 0.13, zl + 0.1], [0.15, hs - 0.07, zT - 0.05]],
        [[0.115, yB + 0.06, zl + 0.02], [0.158, yB - 0.02, zl + 0.11], [0.16, yC + 0.31, zC - 0.17]],
        [[0.085, yB - 0.03, zl + 0.04], [0.128, yB - 0.07, zl + 0.13], [0.15, yC + 0.14, zC - 0.14]],
      ], { sub: 3, facette: (u) => u > 0.58 && u < 0.82 ? C.accent : null }));
      const yv = yB + 0.25, zv = zPiv(G) - 0.2;
      V.de(VITRE).voile([
        [[-0.135, yv - 0.02, zv + 0.035], [0, yv, zv - 0.01], [0.135, yv - 0.02, zv + 0.035]],
        [[-0.195, yv + 0.18, zv + 0.09], [0, yv + 0.22, zv + 0.05], [0.195, yv + 0.18, zv + 0.09]],
        [[-0.165, yv + 0.34, zv + 0.17], [0, yv + 0.38, zv + 0.14], [0.165, yv + 0.34, zv + 0.17]],
      ], { sub: 4 });
    } else if (multi) {
      // Gerfaut V4 Tourer (Multistrada V4) : bec court, double projecteur à sourcils LED, bulle haute.
      F.de(C.corps).coque([
        [zB, yB - 0.03, yB + 0.0, 0.03, 3], [zB + 0.14, yB - 0.03, yB + 0.045, 0.085, 3.4, 0.5, 1, 0.3], [zAv + 0.2, yB - 0.0, yB + 0.15, 0.135, 3.6, 0.6, 0.9, 0.3], [zPiv(G) - 0.12, yB + 0.03, yB + 0.29, 0.16, 3.6, 0.7, 0.75, 0.4],
        [zT - 0.02, hs - 0.02, hs + ht * 0.9, 0.145, 3.4, 0.8, 0.7], [zT + 0.1, hs - 0.02, hs + ht * 0.9, 0.1, 3.2],
      ], { n: 24, sub: 5, facette: (u, v) => u < 0.34 && hv(v) < 0 ? NOIRMAT : hv(v) > 0.24 && hv(v) < 0.44 && u > 0.12 && u < 0.66 ? C.accent : null });
      const yl = yB + 0.15, zl = zAv + 0.18;
      F.de(NOIRBRILLANT).galet([0.24, 0.085, 0.06], [0, yl, zl - 0.02], [0.35, 0, 0], 0.02, 2);
      F.sym(() => {
        F.de(REFLECTEUR).bille(0.035, [0.062, yl, zl - 0.048], [1, 1, 0.5], [0.35, 0, 0], 12);
        F.de(LENTILLE).bille(0.026, [0.062, yl, zl - 0.058], [1, 1, 0.5], [0.35, 0, 0], 10);
        F.de(BLANC_LED).voile([[[0.02, yl + 0.034, zl - 0.052], [0.065, yl + 0.045, zl - 0.05], [0.112, yl + 0.032, zl - 0.042]], [[0.02, yl + 0.022, zl - 0.054], [0.065, yl + 0.033, zl - 0.052], [0.112, yl + 0.02, zl - 0.044]]], { sub: 2, subV: 1 });
      });
      const yv = yB + 0.27, zv = zPiv(G) - 0.18;
      V.de(VITRE_FUMEE).voile([[[-0.12, yv - 0.02, zv + 0.03], [0, yv, zv - 0.01], [0.12, yv - 0.02, zv + 0.03]], [[-0.19, yv + 0.13, zv + 0.11], [0, yv + 0.15, zv + 0.07], [0.19, yv + 0.13, zv + 0.11]], [[-0.16, yv + 0.27, zv + 0.21], [0, yv + 0.30, zv + 0.18], [0.16, yv + 0.27, zv + 0.21]]], { sub: 4 });
    } else {
      F.de(C.corps).coque([
        [zB, yB - 0.035, yB - 0.005, 0.02, 3], [zB + 0.14, yB - 0.03, yB + 0.035, 0.075, 3.4, 0.5, 1, 0.3], [zAv + 0.2, yB - 0.0, yB + 0.14, 0.12, 3.6, 0.6, 0.9, 0.3], [zPiv(G) - 0.12, yB + 0.02, yB + 0.27, 0.15, 3.6, 0.7, 0.75, 0.4],
        [zT - 0.02, hs - 0.02, hs + ht * 0.9, 0.14, 3.4, 0.8, 0.7], [zT + 0.1, hs - 0.02, hs + ht * 0.9, 0.1, 3.2],
      ], { n: 24, sub: 5, facette: (u, v) => gs && u < 0.34 && hv(v) < 0 ? C.accent : null });
      const yl = yB + 0.13, zl = zAv + 0.2, mouf = G.f.id === "mouflon";
      F.de(NOIRBRILLANT).galet(gs ? (mouf ? [0.19, 0.09, 0.055] : [0.2, 0.1, 0.06]) : [0.22, 0.07, 0.06], [0, yl, zl - 0.02], [0.35, 0, 0], 0.02, 2);
      if (gs && mouf) {
        // Mouflon 1250 GS : bloc optique LED pleine largeur, projecteur central et sourcils blancs en U.
        F.de(LENTILLE).galet([0.076, 0.036, 0.012], [0, yl - 0.006, zl - 0.052], [0.35, 0, 0], 0.012, 1);
        F.sym(() => F.de(BLANC_LED).voile([[[0.014, yl + 0.030, zl - 0.05], [0.042, yl + 0.038, zl - 0.048], [0.08, yl + 0.028, zl - 0.041]], [[0.014, yl + 0.018, zl - 0.051], [0.042, yl + 0.026, zl - 0.049], [0.08, yl + 0.016, zl - 0.042]]], { sub: 2, subV: 1 }));
        F.de(BLANC_LED).galet([0.038, 0.008, 0.012], [0, yl - 0.032, zl - 0.053], [0.35, 0, 0], 0.003, 1);
      } else if (gs) {
        // Isard 1200 GS : deux projecteurs ronds décalés (grand à gauche, petit à droite).
        F.de(LENTILLE).bille(0.047, [-0.042, yl, zl - 0.05], [1, 1, 0.4], [0.35, 0, 0], 12).bille(0.024, [0.06, yl - 0.01, zl - 0.047], [1, 1, 0.4], [0.35, 0, 0], 10);
        F.de(CHROME).tour([[0.0, 0.05], [0.015, 0.048], [0.02, 0.04]], { seg: 16, p: [-0.04, yl, zl - 0.038], rot: [0.35, Math.PI / 2, 0] });
      } else F.sym(() => F.de(LENTILLE).galet([0.075, 0.03, 0.012], [0.05, yl, zl - 0.052], [0.35, 0, 0.12], 0.008, 1));
      const yv = yB + 0.24, zv = zPiv(G) - 0.2, hS = G.f.id === "mouflon" ? 1.08 : 1;
      V.de(VITRE).voile([[[-0.12, yv - 0.02, zv + 0.03], [0, yv, zv - 0.01], [0.12, yv - 0.02, zv + 0.03]], [[-0.17, yv + 0.14 * hS, zv + 0.1], [0, yv + 0.165 * hS, zv + 0.06], [0.17, yv + 0.14 * hS, zv + 0.1]], [[-0.14, yv + 0.27 * hS, zv + 0.2], [0, yv + 0.30 * hS, zv + 0.17], [0.14, yv + 0.27 * hS, zv + 0.2]]], { sub: 4 });
    }
    if (ral) F.sym(() => clignotant(F, [0.1, yT + 0.13, zPiv(G) - 0.18], [0.17, yT + 0.13, zPiv(G) - 0.18]));
    else if (adv) F.sym(() => clignotant(F, [0.165, yB + 0.17, zPiv(G) - 0.085], [0.245, yB + 0.17, zPiv(G) - 0.085]));
    else F.sym(() => clignotant(F, [0.11, yB + 0.12, zPiv(G) - 0.08], [0.2, yB + 0.12, zPiv(G) - 0.08]));
    // Selle étagée, porte-paquets.
    assise(F, G, [[zS - 0.05, hs - 0.02, hs + 0.05, 0.06, 3], [zS + 0.07, hs - 0.05, hs + 0.012, 0.125, 3.2, 0.8], [0.28, hs - 0.06, hs, 0.155, 3.4, 0.8], [0.42, hs - 0.05, hs + 0.02, 0.15, 3.4, 0.8], [0.5, hs - 0.01, hs + 0.085, 0.14, 3.4, 0.8], [zQ - 0.15, hs + 0.0, hs + 0.09, 0.13, 3.4, 0.8], [zQ - 0.07, hs + 0.02, hs + 0.08, 0.07, 3]]);
    F.de(C.corps).coque([[zS + 0.1, hs - 0.13, hs - 0.05, 0.11, 3.4, 0.7], [0.42, hs - 0.13, hs - 0.02, 0.15, 3.6, 0.6], [zQ - 0.16, hs - 0.08, hs + 0.03, 0.135, 3.6, 0.6], [zQ - 0.02, hs - 0.02, hs + 0.04, 0.07, 3.4]], { n: 20, sub: 4, facette: (u, v) => u < 0.4 && hv(v) < 0.3 ? NOIRMAT : null });
    F.de(NOIRMAT).galet([0.2, 0.012, 0.2], [0, hs + 0.085, zQ - 0.01], [-0.04, 0, 0], 0.006, 1).sym(() => F.tube([[0.09, hs + 0.08, zQ - 0.1], [0.11, hs + 0.11, zQ + 0.0], [0.09, hs + 0.085, zQ + 0.09]], 0.008, { n: 6, sub: 3 }));
    h.stop = [0, hs + 0.035, zQ + 0.0]; h.stopTaille = [0.09, 0.03, 0.02];
    supportPlaque(F, G, [0, hs - 0.02, zQ - 0.08], [0, hs - 0.12, zQ + 0.12]);
    // Sabot, pare-carters.
    F.de(ALU).coque([[zC - 0.32, 0.2, 0.36, 0.06, 4, 0.6], [zC - 0.2, 0.15, 0.3, 0.14, 4, 0.6, 1, 0.3], [zC + 0.05, 0.14, 0.2, 0.15, 4, 0.6, 1, 0.3], [zC + 0.22, 0.16, 0.2, 0.1, 4]], { n: 14, sub: 2 });
    if (!ral) F.de(gs ? ALU : NOIRMAT).sym(() => F.tube([[0.1, hs - 0.1, zT + 0.1], [0.2 + (gs ? 0.12 : 0), yC + 0.22, zC - 0.2], [0.21 + (gs ? 0.17 : 0), yC + 0.0, zC - 0.16], [0.12, yC - 0.1, zC - 0.05]], 0.011, { n: 6, sub: 4 }));
    if (multi) {
      // Valises latérales de serie, sans top-case.
      valise(F, 0.3, hs - 0.21, zAr + 0.02, [0.21, 0.33, 0.47], C.corps);
      F.sym(() => F.de(C.accent).galet([0.012, 0.075, 0.4], [0.408, hs - 0.16, zAr + 0.02], [0, 0, 0], 0.004, 1));
    } else if (G.bagages) { valise(F, 0.3, hs - 0.2, zAr + 0.02, [0.22, 0.34, 0.46], ALU, true); F.de(ALU).galet([0.36, 0.27, 0.34], [0, hs + 0.24, zQ + 0.05], [0, 0, 0], 0.045, 2).de(NOIRMAT).galet([0.37, 0.02, 0.35], [0, hs + 0.28, zQ + 0.05], [0, 0, 0], 0.008, 1); }
  } else if (genre === "sm") {
    const end = vr === "enduro", hy = vr === "hyper", w = hy ? 0.15 : 0.115;
    // Réservoir étroit sous des ouïes, selle longue qui remonte dessus.
    F.de(C.corps).coque([[zt(-0.05), hs - 0.06, hs + 0.1, 0.05, 3], [zt(0.25), hs - 0.14, hs + 0.11, w * 0.9, 3.2, 0.8, 0.75, 0.6], [zt(0.6), hs - 0.14, hs + 0.085, w, 3.2, 0.7, 0.75, 0.6], [zt(1.0), hs - 0.1, hs + 0.03, w * 0.8, 3, 0.7, 0.8], [zS + 0.18, hs - 0.1, hs - 0.02, w * 0.6, 3]], { n: 22, sub: 4 });
    bouchon(hs + 0.112, zt(0.22), 0.0);
    F.sym(() => F.de(C.corps).voile([
      [[w * 0.7, hs + 0.1, zt(0.75)], [w + 0.02, hs + 0.11, zt(0.3)], [w + 0.05, hs + 0.07, zt(-0.15)], [w + 0.03, hs - 0.0, zt(-0.4)]],
      [[w * 0.9, hs - 0.02, zt(0.85)], [w + 0.05, hs - 0.02, zt(0.3)], [w + 0.075, hs - 0.07, zt(-0.1)], [w + 0.045, hs - 0.14, zt(-0.36)]],
      [[w * 0.7, hs - 0.13, zt(0.75)], [w + 0.03, hs - 0.16, zt(0.3)], [w + 0.045, hs - 0.22, zt(0.0)], [w + 0.03, hs - 0.28, zt(-0.22)]],
    ], { sub: 4, facette: (u) => u > (end ? 0.42 : 0.36) && u < (end ? 0.58 : 0.56) ? C.accent : u > 0.72 && u < 0.88 ? NOIRMAT : null }));
    if (end) assise(F, G, [[zt(0.42), hs + 0.06, hs + 0.1, 0.05, 3], [zt(0.7), hs + 0.01, hs + 0.085, 0.085, 3.4, 0.9], [zS + 0.1, hs - 0.04, hs + 0.02, 0.105, 3.6, 0.9], [0.36, hs - 0.05, hs + 0.0, 0.11, 3.6, 0.9], [0.58, hs - 0.03, hs + 0.03, 0.1, 3.6, 0.9], [zQ - 0.2, hs + 0.0, hs + 0.06, 0.085, 3.4, 0.9], [zQ - 0.13, hs + 0.03, hs + 0.065, 0.04, 3]]);
    else assise(F, G, [[zt(0.42), hs + 0.02, hs + 0.075, 0.05, 3], [zt(0.7), hs - 0.01, hs + 0.045, 0.085, 3.4, 0.9], [zS + 0.08, hs - 0.045, hs + 0.01, 0.105, 3.6, 0.9], [0.26, hs - 0.055, hs - 0.005, 0.115, 3.6, 0.9], [0.36, hs - 0.05, hs + 0.0, 0.10, 3.6, 0.9], [0.44, hs - 0.01, hs + 0.055, 0.085, 3.4, 0.9], [zQ - 0.12, hs + 0.015, hs + 0.07, 0.05, 3]]);
    // Plaques latérales et garde-boue arrière en pointe.
    const coulPlaque = end ? BLANC : hy ? C.corps : id === "chacal" ? C.corps : BLANC;
    F.sym(() => F.de(coulPlaque).voile([[[0.1, hs - 0.02, 0.2], [0.125, hs + 0.0, 0.42], [0.1, hs + 0.04, zQ - 0.16]], [[0.115, hs - 0.11, 0.24], [0.14, hs - 0.1, 0.44], [0.11, hs - 0.03, zQ - 0.12]], [[0.11, hs - 0.2, 0.3], [0.125, hs - 0.2, 0.46], [0.1, hs - 0.1, zQ - 0.16]]], { sub: 3, facette: (u, v) => !end && u > 0.3 && Math.abs(v - 0.25) < 0.2 ? C.accent : null }));
    const lg: P3[][] = [];
    const profil: [number, number, number, number][] = end
      ? [[0.45, hs - 0.08, 0.09, 0.03], [zQ - 0.15, hs + 0.0, 0.085, 0.035], [zQ + 0.02, hs + 0.04, 0.07, 0.03], [zQ + 0.17, hs + 0.06, 0.05, 0.015], [zQ + 0.26, hs + 0.065, 0.02, 0.004]]
      : [[0.34, hs - 0.085, 0.085, 0.028], [zQ - 0.12, hs - 0.01, 0.08, 0.032], [zQ + 0.04, hQ - 0.02, 0.065, 0.026], [zQ + 0.15, hQ + 0.015, 0.045, 0.012], [zQ + 0.21, hQ + 0.02, 0.02, 0.004]];
    for (const [z, y, ww, d] of profil) lg.push([[-ww, y - d, z], [-ww * 0.6, y, z], [0, y + 0.01, z], [ww * 0.6, y, z], [ww, y - d, z]]);
    F.de(C.corps).voile(lg, { sub: 4, subV: 2 });
    const fin = end ? 0.2 : 0.15;
    h.stop = [0, hQ - 0.02, zQ + fin]; h.stopTaille = [end ? 0.06 : 0.075, 0.022, 0.02];
    supportPlaque(F, G, [0, hQ - 0.05, zQ + 0.05], [0, hQ - 0.14, zQ + (end ? 0.24 : 0.19)]);
    F.de(hy ? NOIRMAT : ALU).coque([[zC - 0.26, 0.2, 0.3, 0.05, 4], [zC - 0.16, 0.15, 0.25, 0.1, 4, 0.6, 1, 0.3], [zC + 0.1, 0.15, 0.2, 0.1, 4, 0.6, 1, 0.3], [zC + 0.2, 0.17, 0.2, 0.06, 4]], { n: 12, sub: 2 });
  } else {
    // Grand tourisme : carénage enveloppant, haute bulle, rétroviseurs sur le carénage, valises.
    const id = G.f.id, bag = vr === "bagger", cross = vr === "crossover", sgt = vr === "sport-gt", w = bag ? 0.25 : cross ? 0.2 : 0.215, yN = 2 * rAv + (cross ? 0.26 : 0.2), zN = zAv + (bag ? 0.0 : -0.02), ht = bag ? 0.16 : 0.21, zP = G.zPiv;
    if (cross) {
      F.de(C.corps).coque([[zN, yN - 0.05, yN - 0.01, 0.02, 3], [zN + 0.09, yN - 0.08, yN + 0.06, 0.1, 3.4, 0.6, 0.85, 0.4], [zAv + 0.2, yN - 0.1, yN + 0.14, 0.16, 3.6, 0.7, 0.75, 0.4], [zP - 0.08, yN - 0.12, yN + 0.2, w, 3.6, 0.8, 0.6, 0.45], [zT + 0.05, hs - 0.2, hs + ht * 0.8, w, 3.6, 0.7, 0.55, 0.5], [zt(0.5), hs - 0.22, hs + 0.02, w * 0.9, 3.4, 0.6, 0.6], [zt(0.8), hs - 0.16, hs - 0.04, 0.1, 3]], { n: 28, sub: 5, facette: (u, v) => hv(v) > 0.0 && hv(v) < 0.4 && u > 0.25 && u < 0.8 ? C.accent : null });
      F.de(NOIRMAT).coque([[zC - 0.3, 0.2, 0.32, 0.05, 3], [zC - 0.2, 0.15, 0.3, 0.14, 3.4, 0.5, 1, 0.4], [zC + 0.05, 0.14, 0.25, 0.15, 3.4, 0.5, 1, 0.4], [zC + 0.26, 0.17, 0.22, 0.06, 3]], { n: 16, sub: 3 });
    } else if (bag) {
      // Routière de grand tourisme : carénage plein, large devant les jambes.
      F.de(C.corps).coque([
        [zN, yN - 0.05, yN + 0.0, 0.03, 2.8], [zN + 0.06, yN - 0.12, yN + 0.07, 0.17, 3.4, 0.7, 0.7, 0.5], [zAv + 0.17, yN - 0.17, yN + 0.13, w, 4.5, 0.75, 0.55, 0.5],
        [zAv + 0.29, 0.5, yN + 0.15, w * 1.05, 5, 0.9, 0.5, 0.45], [zAv + rAv + 0.1, 0.2, yN + 0.1, w, 5, 0.62, 0.55, 0.42], [zC + 0.0, 0.16, hs - 0.1, w, 5, 0.55, 0.6, 0.38],
        [zC + 0.18, 0.16, hs - 0.22, w - 0.01, 5, 0.55, 0.6, 0.34], [0.22, 0.17, 0.44, w * 0.85, 4.5, 0.5, 0.6, 0.4], [0.32, 0.2, 0.32, 0.07, 3],
      ], { n: 32, sub: 5, facette: (u, v) => u > 2.4 / 8 && u < 4.0 / 8 && hv(v) < -0.35 && Math.abs(Math.cos(v * 2 * Math.PI)) < 0.8 ? NOIRMAT : u > 3.6 / 8 && hv(v) > -0.3 && hv(v) < -0.12 ? C.accent : null });
    } else carenage(F, G, { w: w - 0.02, yN, zN, k: 1.12, haut: 0.04, flanc: C.accent, sabot: C.corps });
    F.sym(() => {
      if (!cross && !bag) {
        const kG = 1.12;
        const ptG = (x: number, y: number, d = 0): P3 => {
          const u = Math.max(0, Math.min(1, (x - 0.042 * kG) / (0.125 * kG)));
          return [x, y, zN - 0.026 + u * 0.058 + u * u * 0.026 + Math.max(0, y - yN) * 0.42 - d];
        };
        F.de(NOIRBRILLANT).voile([
          [ptG(0.046 * kG, yN + 0.020 * kG, 0.015), ptG(0.11 * kG, yN + 0.040 * kG, 0.015), ptG(0.16 * kG, yN + 0.058 * kG, 0.015)],
          [ptG(0.044 * kG, yN - 0.044 * kG, 0.015), ptG(0.11 * kG, yN - 0.022 * kG, 0.015), ptG(0.158 * kG, yN + 0.018 * kG, 0.015)],
        ], { sub: 3, subV: 2 });
        F.de(LENTILLE).voile([
          [ptG(0.056 * kG, yN + 0.008 * kG, 0.020), ptG(0.11 * kG, yN + 0.026 * kG, 0.020), ptG(0.15 * kG, yN + 0.042 * kG, 0.020)],
          [ptG(0.056 * kG, yN - 0.032 * kG, 0.020), ptG(0.11 * kG, yN - 0.012 * kG, 0.020), ptG(0.148 * kG, yN + 0.018 * kG, 0.020)],
        ], { sub: 3, subV: 2 });
      } else if (cross) {
        // Grue 1000 XR : double optique LED asymétrique à sourcil blanc, avancé sur le nez.
        F.de(NOIRBRILLANT).galet([0.118, 0.062, 0.085], [0.073, yN + 0.004, zN + 0.038], [0.18, -0.28, 0.12], 0.018, 2);
        F.de(LENTILLE).galet([0.086, 0.034, 0.026], [0.076, yN + 0.002, zN + 0.002], [0.18, -0.28, 0.12], 0.01, 1);
        F.de(BLANC_LED).galet([0.062, 0.008, 0.012], [0.072, yN + 0.03, zN + 0.006], [0.18, -0.28, 0.12], 0.003, 1);
      } else if (bag) {
        // Cigogne 1800 (Gold Wing) : optiques jumelles intégrées à l'avant du grand carénage.
        F.de(NOIRBRILLANT).galet([0.12, 0.058, 0.085], [0.076, yN - 0.012, zN + 0.042], [0.12, -0.26, 0.08], 0.018, 2);
        F.de(LENTILLE).galet([0.088, 0.034, 0.03], [0.08, yN - 0.014, zN + 0.004], [0.12, -0.26, 0.08], 0.01, 1);
        F.de(BLANC_LED).galet([0.07, 0.008, 0.012], [0.082, yN + 0.016, zN + 0.012], [0.12, -0.26, 0.08], 0.003, 1);
      } else {
        F.de(NOIRBRILLANT).galet([0.11, 0.05, 0.08], [0.075, yN + 0.0, zN + 0.075], [0.45, -0.6, 0.2], 0.018, 2);
        F.de(LENTILLE).galet([0.075, 0.028, 0.03], [0.07, yN - 0.002, zN + 0.052], [0.45, -0.6, 0.2], 0.01, 1);
        F.de(BLANC_LED).galet([0.05, 0.006, 0.01], [0.062, yN + 0.026, zN + 0.058], [0.45, -0.6, 0.3], 0.003, 1);
      }
      const a: P3 = [w * 0.6, yN + 0.14, zAv + 0.24], b: P3 = [w + (bag ? 0.1 : 0.14), yN + (cross ? 0.3 : 0.24), zAv + 0.28];
      F.de(PLASTIQUE).tube([a, [w * 0.95, yN + 0.21, zAv + 0.26], b], [0.02, 0.014, 0.012], { n: 6, sub: 3 });
      F.de(C.corps).bille(0.07, [b[0] + 0.03, b[1], b[2]], [1, 0.6, 0.4], [0, 0.15, 0.1], 12).de(REFLECTEUR).bille(0.06, [b[0] + 0.03, b[1], b[2] + 0.022], [1, 0.55, 0.1], [0, 0.15, 0.1], 10);
      F.de(ORANGE).galet([0.05, 0.01, 0.01], [b[0] + 0.035, b[1] - 0.005, b[2] - 0.028], [0, 0.15, 0.1], 0.004, 1);
    });
    if (bag) {
      F.de(NOIRMAT).galet([0.125, 0.03, 0.04], [0, yN - 0.072, zN + 0.018], [0.3, 0, 0], 0.012, 1);
      F.de(REFLECTEUR).galet([0.09, 0.008, 0.01], [0, yN - 0.052, zN + 0.012], [0.3, 0, 0], 0.003, 1);
    }
    if (cross) F.sym(() => {
      // Grue : ailettes latérales et béquille de carénage.
      F.de(CARBONE).voile([[[w * 0.88, yN - 0.055, zAv + 0.2], [w + 0.085, yN - 0.06, zAv + 0.2]], [[w * 0.96, yN - 0.075, zAv + 0.33], [w + 0.085, yN - 0.085, zAv + 0.31]]], { sub: 2 });
      F.de(NOIRBRILLANT).galet([0.012, 0.03, 0.14], [w + 0.038, 0.6, zC + 0.12], [0.22, -0.15, 0.1], 0.004, 1);
    });
    const zb = zAv + (cross || bag ? 0.12 : 0.03), yb = yN + (cross ? 0.12 : bag ? 0.09 : 0.11), hb = bag ? 0.42 : cross ? 0.38 : sgt ? 0.36 : 0.42, lb = bag ? 0.27 : cross ? 0.34 : 0.32, wb = bag ? 0.22 : cross ? 0.19 : 0.175;
    V.de(VITRE).voile([
      [[-wb * 0.7, yb - 0.02, zb + 0.04], [0, yb + 0.012, zb - 0.01], [wb * 0.7, yb - 0.02, zb + 0.04]],
      [[-wb, yb + hb * 0.5, zb + lb * 0.5], [0, yb + hb * 0.62, zb + lb * 0.4], [wb, yb + hb * 0.5, zb + lb * 0.5]],
      [[-wb * 0.8, yb + hb * 0.92, zb + lb], [0, yb + hb, zb + lb * 0.94], [wb * 0.8, yb + hb * 0.92, zb + lb]],
    ], { sub: 5 });
    // Réservoir large, selle confort.
    const wr = bag ? 0.2 : 0.185;
    F.de(C.corps).coque([
      [zt(-0.05), hs + 0.0, hs + ht * 0.7, 0.07, 3], [zt(0.14), hs - 0.03, hs + ht * 0.95, wr * 0.8, 3.4, 0.9, 0.72, 0.55], [zt(0.4), hs - 0.04, hs + ht, wr, 3.4, 0.85, 0.7, 0.6],
      [zt(0.64), hs - 0.04, hs + ht * 0.92, wr * 0.95, 3.2, 0.62, 0.74, 0.62], [zt(0.84), hs - 0.03, hs + ht * 0.7, wr * 0.76, 3, 0.48, 0.8, 0.64], [zt(1.0), hs - 0.03, hs + ht * 0.4, wr * 0.55, 3], [zt(1.12), hs - 0.03, hs + ht * 0.12, wr * 0.3, 3],
    ], { n: 28, sub: 5, facette: (u, v) => hv(v) > 0.22 && hv(v) < 0.40 && u > 0.08 && u < 0.82 ? C.accent : null });
    bouchon(hs + ht * 0.99, zt(0.42), 0.03);
    const hp = bag ? 0.06 : 0.07, zf = zQ - 0.06;
    assise(F, G, [[zS - 0.05, hs - 0.02, hs + 0.05, 0.07, 3], [zS + 0.07, hs - 0.06, hs + 0.012, 0.14, 3.4, 0.8], [0.3, hs - 0.07, hs, 0.175, 3.6, 0.8], [0.44, hs - 0.06, hs + 0.02, 0.17, 3.6, 0.8], [0.52, hs - 0.02, hs + hp + 0.02, 0.16, 3.6, 0.8], [zf - 0.14, hs + 0.0, hs + hp + 0.03, 0.15, 3.6, 0.8], [zf - 0.03, hs + 0.02, hs + hp + (bag ? 0.2 : 0.03), 0.1, 3.2]]);
    F.de(C.corps).coque([[zS + 0.1, hs - 0.14, hs - 0.05, 0.12, 3.6, 0.7], [0.44, hs - 0.14, hs - 0.01, 0.17, 3.8, 0.6], [zf - 0.1, hs - 0.1, hs + 0.045, 0.155, 3.8, 0.6], [zf + 0.08, hs - 0.04, hs + 0.05, 0.09, 3.4], [zf + 0.14, hs - 0.01, hs + 0.04, 0.03, 3]], { n: 20, sub: 4, facette: (u, v) => u < 0.4 && hv(v) < 0.3 ? NOIRMAT : null });
    h.stop = [0, hs + 0.02, zf + 0.145]; h.stopTaille = [0.14, 0.03, 0.02];
    if (bag) {
      // Cigogne 1800 (Gold Wing) : grosses valises, top-case à dosseret et porte-bagages.
      valise(F, 0.32, 0.54, zAr - 0.02, [0.24, 0.36, 0.6], C.corps);
      F.sym(() => F.de(C.accent).galet([0.012, 0.085, 0.54], [0.444, 0.56, zAr - 0.02], [0, 0, 0], 0.004, 1));
      const zTb = zAr + 0.33, yTb = hs + 0.28;
      F.de(C.corps).galet([0.46, 0.34, 0.44], [0, yTb, zTb], [0, 0, 0], 0.08, 2);
      F.de(C.corps).galet([0.4, 0.075, 0.38], [0, yTb + 0.175, zTb], [0, 0, 0], 0.035, 1);
      F.de(C.accent).galet([0.47, 0.035, 0.45], [0, yTb + 0.04, zTb], [0, 0, 0], 0.015, 1);
      F.de(NOIRMAT).galet([0.28, 0.26, 0.09], [0, yTb + 0.005, zTb - 0.235], [0.14, 0, 0], 0.04, 1);
      F.de(C.selle).galet([0.25, 0.25, 0.03], [0, yTb + 0.005, zTb - 0.285], [0.14, 0, 0], 0.012, 1);
      F.de(BLANC_LED).galet([0.26, 0.012, 0.012], [0, yTb + 0.01, zTb + 0.226], [0, 0, 0], 0.003, 1);
      F.sym(() => F.de(ALU).barre([0.3, 0.46, zAr + 0.02], [0.14, yTb - 0.12, zTb], 0.012, 0.012, 8).barre([0.1, hs + 0.06, zf + 0.05], [0.1, yTb - 0.12, zTb - 0.1], 0.012, 0.012, 8));
    } else valise(F, 0.31, hs - 0.2, zAr + 0.04, [0.2, 0.32, 0.5], C.corps);
    if (!bag) F.de(NOIRMAT).galet([0.22, 0.012, 0.2], [0, hs + hp + 0.035, zf + 0.06], [0, 0, 0], 0.006, 1);
    supportPlaque(F, G, [0, hs - 0.04, zf + 0.02], [0, hs - 0.16, zf + 0.24]);
  }
  return h;
}

const zPiv = (G: Gabarit) => G.zPiv;
