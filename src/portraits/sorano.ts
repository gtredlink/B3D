// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Portrait Harukaze Sorano 2000 : roadster deux places à moteur central avant.
 * Long capot plat, nez effilé à optiques en amande, grande prise d'air basse trapézoïdale,
 * flancs tendus à ceinture montante, double arceau noir, déflecteur fumé, capote repliée,
 * arrière court à feux horizontaux renfermant deux optiques rondes par côté et double sortie chrome.
 */
import { TROISIEME } from "../autoMatieres.ts";
import * as THREE from "three";
import { M, P } from "../autoCoque.ts";
import type { Portrait, Pt } from "../autoPortraits.ts";
import { BLANC, CHROME, GRIS_NOIR, NOIR, ROUGE, VIF } from "./teintes.ts";

const R = (a0: number, a1: number, b0: number, b1: number): Pt[] => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
const AMBRE = 0xe47a14, FUME = 0x16191f, CAPOTE = 0x16171b;

export const SORANO: Record<string, Portrait> = {
  sorano2000: {
    // 4.135 × 1.750 × 1.285 m, emp 2.400 m, essieu Av à d=0.781 m, essieu Ar à d=3.181 m
    archesPleines: true, sansAntenne: true, sansCapote: true, pli: 0.015,
    porte: 2.66,
    bouclier: [[0.47, 0.43], [0.54, 0.56]],
    ailes: [0.020, 0.09],
    profil: [
      [0.00, 0.44], [0.05, 0.52, 0.03], [0.16, 0.59, 0.07], [0.46, 0.695, 0.16], [0.84, 0.78, 0.18],
      [1.22, 0.84, 0.16], [1.45, 0.867, 0.06], [1.74, 1.09, 0.14], [2.03, 1.255, 0.05],
      [2.08, 1.24, 0.02], [2.14, 0.88, 0.03], [2.76, 0.90, 0.06], [3.26, 0.925, 0.14],
      [3.74, 0.905, 0.10], [4.02, 0.875, 0.04], [4.135, 0.68],
    ],
    ceinture: [
      [0.00, 0.46], [0.16, 0.60, 0.08], [0.46, 0.72, 0.16], [0.82, 0.795, 0.22], [1.26, 0.815, 0.24],
      [1.92, 0.835, 0.26], [2.62, 0.865, 0.24], [3.20, 0.90, 0.22], [3.74, 0.885, 0.14],
      [4.04, 0.855, 0.06], [4.135, 0.67],
    ],
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o;

      // === AVANT ===
      // Optiques en amande affinées, effilées au coin intérieur, arrondies vers l'aile (version européenne)
      const coteAv: Pt[] = [[-0.1, 0.48], [0.22, 0.49], [0.56, 0.66], [0.52, 0.80], [-0.1, 0.80]];
      zone(-1, {
        face: [[0.35, 0.568], [0.56, 0.548], [0.78, 0.595], [0.855, 0.668], [0.815, 0.706], [0.64, 0.695], [0.40, 0.630]],
        cote: coteAv,
      }, M.LAQUE, FUME);
      // Jonc chromé fin de contour d'optique
      zone(-1, {
        face: [[0.38, 0.580], [0.56, 0.562], [0.76, 0.605], [0.835, 0.665], [0.80, 0.692], [0.635, 0.682], [0.425, 0.622]],
        cote: coteAv,
      }, M.CHROME, 0xc8d0da);
      // Fond sombre intérieur autour du réflecteur et de la lentille
      zone(-1, {
        face: [[0.395, 0.586], [0.555, 0.570], [0.72, 0.606], [0.735, 0.672], [0.625, 0.676], [0.435, 0.620]],
        cote: coteAv,
      }, M.LAQUE, 0x1a1e24);
      // Réflecteur feux de route intérieur + projecteur principal central
      rond(-1, 0.510, 0.614, 0.060, 0.044, M.PHARE, 0xd4dbe4, 16, coteAv);
      rond(-1, 0.510, 0.614, 0.030, 0.022, M.PHARE, BLANC, 14, coteAv);
      rond(-1, 0.642, 0.634, 0.054, 0.042, M.PHARE, 0xbfc8d4, 16, coteAv);
      rond(-1, 0.642, 0.634, 0.026, 0.020, M.PHARE, BLANC, 12, coteAv);
      // Coin clignotant extérieur clair/chrome givré (EU) avec fine touche ambre discrète
      zone(-1, {
        face: [[0.725, 0.612], [0.825, 0.652], [0.815, 0.684], [0.715, 0.672]],
        cote: coteAv,
      }, M.CHROME, 0xe4e8ee);
      rond(-1, 0.770, 0.655, 0.018, 0.012, M.CLIGNO, AMBRE, 10, coteAv);

      // Grande bouche centrale basse souriante à coins arrondis et fines ailettes
      zone(-1, {
        face: [[-0.1, 0.165], [0.42, 0.165], [0.495, 0.21], [0.515, 0.28], [0.455, 0.35], [0.36, 0.368], [-0.1, 0.372]],
      }, M.PLASTIQUE, NOIR);
      for (const y of [0.215, 0.268, 0.32]) {
        trait(-1, [[-0.1, y], [0.45, y]], 0.006, M.LAQUE, 0x2a2e36);
      }
      // Écopes latérales basses, larges et effilées vers le centre
      zone(-1, {
        face: [[0.56, 0.205], [0.76, 0.212], [0.80, 0.295], [0.73, 0.315], [0.59, 0.295]],
        cote: R(-0.1, 0.26, 0.18, 0.36),
      }, M.PLASTIQUE, NOIR);
      // Fine lame inférieure de bouclier
      zone(-1, {
        face: [[-0.1, 0.115], [0.82, 0.115], [0.82, 0.145], [-0.1, 0.145]],
      }, M.PLASTIQUE, GRIS_NOIR);
      // Plaque d'immatriculation avant sur le bouclier
      cr.plaque(-1, 0.415, 0.235, 0.048, P.PC_AV);
      // Discret écusson chromé neutre centré sur le nez
      zone(-1, { dessus: [[-0.030, 0.155], [0.030, 0.155], [0.038, 0.195], [-0.038, 0.195]], face: R(-0.05, 0.05, 0.48, 0.62) }, M.CHROME, CHROME);

      // === FLANCS ===
      // Répétiteur latéral ambre fin derrière l'arche avant
      flanc(-1, [[1.20, 0.568], [1.265, 0.571], [1.265, 0.590], [1.20, 0.587]], M.CLIGNO, AMBRE);
      // Poignée de porte affleurante fine
      flanc(-1, [[2.38, 0.728], [2.53, 0.728], [2.53, 0.752], [2.38, 0.752]], M.LAQUE, 0x3b4048);
      flanc(-1, [[2.40, 0.735], [2.51, 0.735], [2.51, 0.746], [2.40, 0.746]], M.CHROME, 0xbec5cf);

      // === ARRIÈRE ===
      // Blocs horizontaux fuselés et arrondis (tapered outer-to-inner) avec jonc chrome fin
      const coteAr: Pt[] = [[-0.1, 0.56], [0.24, 0.58], [0.34, 0.72], [0.24, 0.85], [-0.1, 0.85]];
      zone(1, {
        face: [[0.35, 0.640], [0.56, 0.628], [0.805, 0.625], [0.84, 0.695], [0.815, 0.775], [0.56, 0.768], [0.35, 0.748]],
        cote: coteAr,
      }, M.CHROME, 0xc4ccd6);
      zone(1, {
        face: [[0.365, 0.650], [0.56, 0.638], [0.795, 0.636], [0.825, 0.695], [0.802, 0.764], [0.56, 0.758], [0.365, 0.738]],
        cote: coteAr,
      }, M.LAQUE, 0x1d1a1f);
      // Grand feu rond extérieur rouge (stop + veilleuse)
      rond(1, 0.688, 0.702, 0.075, 0.071, M.LAQUE, 0x3a0c10, 22, coteAr);
      rond(1, 0.688, 0.702, 0.068, 0.064, M.FEU, VIF, 22, coteAr);
      rond(1, 0.688, 0.702, 0.038, 0.036, M.FEU, ROUGE, 18, coteAr);
      rond(1, 0.688, 0.702, 0.015, 0.014, M.CHROME, 0xf2c6c6, 12, coteAr);
      // Feu rond intérieur fumé/argenté (recul + clignotant cerclé de sombre/rouge)
      rond(1, 0.515, 0.696, 0.056, 0.054, M.CHROME, 0x9aa2ad, 20, coteAr);
      rond(1, 0.515, 0.696, 0.048, 0.046, M.LAQUE, 0x262930, 20, coteAr);
      rond(1, 0.515, 0.696, 0.026, 0.025, M.CHROME, 0xe8edf4, 14, coteAr);
      rond(1, 0.422, 0.696, 0.020, 0.020, M.CLIGNO, AMBRE, 12, coteAr);
      // Troisième feu stop horizontal fin et étiré au bord supérieur de la malle
      zone(1, { face: R(-0.1, 0.185, 0.806, 0.829) }, M.PLASTIQUE, TROISIEME);
      // Discret écusson chromé neutre sous le 3e feu stop
      zone(1, { face: R(-0.030, 0.030, 0.742, 0.778) }, M.CHROME, CHROME);
      // Renfoncement peint gris-anthracite pour la plaque arrière centrée
      zone(1, { face: [[-0.1, 0.44], [0.31, 0.44], [0.33, 0.59], [-0.1, 0.59]] }, M.LAQUE, 0x4b525c);
      cr.plaque(1, 0.515, 0.245, 0.052, P.PC_AR);
      // Jupe arrière basse noire aux coins supérieurs adoucis encadrant la double sortie chrome
      zone(1, {
        face: [[-0.1, 0.12], [0.76, 0.12], [0.72, 0.26], [0.64, 0.295], [-0.1, 0.30]],
        cote: [[-0.1, 0.0], [0.28, 0.0], [0.20, 0.27], [-0.1, 0.29]],
      }, M.PLASTIQUE, NOIR);
      // Petit feu antibrouillard arrière rouge centré bas (version européenne)
      zone(1, { face: R(-0.044, 0.044, 0.18, 0.218) }, M.FEU, ROUGE);
    },
    pieces: (o) => {
      const { so, c, carene } = o.ca, pt = new THREE.Vector3();
      // Deux arceaux de sécurité noirs sculptés derrière chaque siège
      const zArc = c.zAv + 2.52;
      for (const s of [-1, 1]) {
        const xC = s * 0.375, yBase = carene.surDessus(zArc, Math.abs(xC), pt).y - 0.035;
        so.geo(
          new THREE.TorusGeometry(0.125, 0.022, 8, 18, Math.PI).scale(0.95, 1.32, 1.05),
          M.PLASTIQUE,
          0x14161a,
          new THREE.Matrix4().makeTranslation(xC, yBase, zArc),
          P.AUCUN,
        );
        // Base/renfort plein raccordé à la plage arrière sous l'arceau
        so.geo(
          new THREE.CylinderGeometry(0.10, 0.115, 0.048, 16, 1, false, 0, Math.PI).rotateZ(-Math.PI / 2).rotateY(Math.PI / 2).scale(1.0, 1.32, 1.0),
          M.PLASTIQUE,
          0x0e0f13,
          new THREE.Matrix4().makeTranslation(xC, yBase, zArc),
          P.AUCUN,
        );
      }
      // Déflecteur de vent central fumé transparent entre les deux arceaux
      const yDef = carene.surDessus(zArc + 0.02, 0, pt).y + 0.045;
      so.geo(
        new THREE.BoxGeometry(0.45, 0.115, 0.012),
        M.VERRE,
        0x1d2630,
        new THREE.Matrix4().makeTranslation(0, yDef + 0.025, zArc + 0.02),
        P.AUCUN,
      );
      so.geo(
        new THREE.BoxGeometry(0.47, 0.020, 0.028),
        M.PLASTIQUE,
        0x14161a,
        new THREE.Matrix4().makeTranslation(0, yDef - 0.035, zArc + 0.02),
        P.AUCUN,
      );
      // Capote en toile noire repliée basse et arrondie, affleurante derrière les arceaux
      const zCap = c.zAv + 2.86, yCap = carene.surDessus(zCap, 0, pt).y;
      so.geo(
        new THREE.BoxGeometry(1.16, 0.042, 0.34),
        M.TISSU,
        CAPOTE,
        new THREE.Matrix4().makeTranslation(0, yCap - 0.004, zCap),
        P.AUCUN,
      );
      for (const dz of [-0.155, 0.155]) {
        so.geo(
          new THREE.CylinderGeometry(0.022, 0.022, 1.12, 10).rotateZ(Math.PI / 2),
          M.TISSU,
          CAPOTE,
          new THREE.Matrix4().makeTranslation(0, yCap - 0.004, zCap + dz),
          P.AUCUN,
        );
      }
      // Deux sorties d'échappement rondes chromées symétriques dans la jupe noire
      o.sortie(0.49, 0.225, 0.044, 0.036);
    },
  },
};
