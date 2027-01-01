// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Casques du motard : coque ovoïde lissée, joint et écran teinté qui épouse la coque, aérations, décor en trois teintes. Aucune marque. */
import * as THREE from "three";
import { Forge, GOMME, VERRE_FUME, matiere, type Matiere, type Section } from "./motoFormes.ts";

export type TypeCasque = "sport" | "route" | "trail" | "jet" | "retro";
const NOIR = matiere(0x141519, 0.55, 0, 0.2), JOINT = matiere(0x08090b, 0.75), PEAU = matiere(0xc9a183, 0.7), TISSU = matiere(0x202127, 0.9);

/** Écran irisé du pilote joueur : miroir bleu qui vire au violet vers le haut et au turquoise sur les côtés. */
const BLEUS = [0x4a2fc4, 0x2a50e0, 0x1a7cf0, 0x12a8e0, 0x18c6c0].map((c) => new THREE.Color(c)), MELANGE = new THREE.Color();
const teinteIrisee = (cote: number, haut: number): Matiere => {
  const t = Math.max(0, Math.min(3.999, cote * 2.7 + 1.9 - haut * 2)), k = Math.floor(t);
  return matiere(MELANGE.copy(BLEUS[k]).lerp(BLEUS[k + 1], t - k).getHex(), 0.1, 0.92, 1);
};

/** Modèle le casque autour de l'origine (centre de la tête, regard vers -z) dans la forge. `base`, `bande`, `flanc` : décor. */
export function casque(F: Forge, type: TypeCasque, base: number, bande: number, flanc: number, irise = false) {
  const B: Matiere = matiere(base, 0.2, 0, 1), T = matiere(bande, 0.24, 0, 1), A = matiere(flanc, 0.24, 0, 1), jet = type === "jet", trail = type === "trail";
  // Coque montée par tranches horizontales (hauteur, arrière, avant, demi-largeur) : plus longue que large, menton avancé, bas resserré.
  const av = trail ? 0.028 : 0, N = 28, E0 = trail ? -0.05 : -0.036, E1 = trail ? 0.078 : 0.066;
  const S: Section[] = [
    [-0.143, -0.092, 0.124 + av, 0.078, 2.2, 1, 0.8, 0.42], [-0.122, -0.12, 0.152 + av, 0.101, 2.2, 1, 0.8, 0.42], [-0.08, -0.138, 0.163 + av, 0.115, 2.2, 1, 0.82, 0.44], [E0, -0.146, 0.16 + av * 0.5, 0.123, 2.3, 1, 0.86, 0.46],
    [0.015, -0.149, 0.153, 0.1255, 2.3, 1, 0.88, 0.47], [E1, -0.144, 0.14, 0.122, 2.3, 1, 0.9, 0.48], [0.105, -0.126, 0.112, 0.106, 2.3, 1, 0.9, 0.5], [0.131, -0.088, 0.07, 0.072, 2.3], [0.142, -0.03, 0.022, 0.024, 2.2],
  ];
  // Dans la nappe : u = tranche (0 en bas), v = tour (0,25 devant, 0,75 derrière). L'écran occupe les tranches E0 à E1 sur l'arc avant.
  const K = S.length - 1, u0 = 3 / K, u1 = 5 / K, devant = (v: number, marge = 0) => v > (1 - marge) / N && v < (13 + marge) / N;
  const debout = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
  F.dans(debout, () => {
    F.de(B).coque(S, { n: N, sub: 4, bouts: false, facette: (u, v) => {
      if (jet ? u < u1 + 0.04 && v > 2.5 / N && v < 11.5 / N : u > u0 && u < u1 && devant(v)) return jet ? false : JOINT;
      if (!jet && u > u0 - 0.5 / (K * 4) * 2 && u < u1 + 1 / (K * 4) && devant(v, 1)) return JOINT;
      if (Math.abs(v - 0.25) < 1 / N || Math.abs(v - 0.75) < 1 / N) return u > u1 || v > 0.5 ? T : null;
      return null;
    } });
    // Décor en courbes : deux virgules qui partent de la mentonnière, passent sous l'écran et filent vers la nuque.
    for (const c of [1, -1]) {
      const cote = (v: number) => c > 0 ? v : 0.5 - v;
      F.de(T).ruban(S, [[0.1, cote(0.16), 0.012], [0.2, cote(0.06), 0.05], [0.3, cote(-0.04), 0.062], [0.43, cote(-0.14), 0.05], [0.56, cote(-0.21), 0.028], [0.64, cote(-0.245), 0.006]]);
      F.de(A).ruban(S, [[0.06, cote(0.1), 0.006], [0.12, cote(0.02), 0.02], [0.2, cote(-0.08), 0.024], [0.32, cote(-0.17), 0.018], [0.44, cote(-0.225), 0.006]], 0.0022);
    }
    if (!jet) F.de(VERRE_FUME).coque(S.map((s) => [s[0] * 1.012, s[1] - 0.003, s[2] + 0.0035, s[3] + 0.003, ...s.slice(4)] as Section), { n: N, sub: 4, bouts: false, facette: (u, v) => u > u0 && u < u1 && devant(v) ? null : false,
      // Debout, x reste latéral et z est la hauteur : la teinte glisse de facette en facette, sans marche.
      peindre: irise ? (x, _y, z) => teinteIrisee(Math.abs(x) / 0.123, (z - E0) / (E1 - E0)) : undefined });
  });
  const zm = -(0.163 + av);
  if (jet) {
    // Visage dégagé : lunettes, tour de cou, petite visière rétro.
    F.de(PEAU).bille(0.1, [0, -0.035, -0.03], [0.9, 1.1, 1.02], [0, 0, 0], 14).bille(0.017, [0, -0.012, -0.132], [0.85, 1.5, 1], [0.25, 0, 0], 8);
    F.sym(() => F.de(VERRE_FUME).galet([0.058, 0.04, 0.022], [0.036, 0.014, -0.117], [0, -0.22, 0], 0.014, 2).de(NOIR).barre([0.062, 0.018, -0.108], [0.112, 0.02, -0.03], 0.004, 0.004, 5));
    F.de(NOIR).barre([-0.012, 0.018, -0.127], [0.012, 0.018, -0.127], 0.004, 0.004, 5);
    // Col remonté sur le bas du visage.
    F.de(TISSU).bille(0.092, [0, -0.1, -0.034], [0.98, 0.72, 1.1], [0, 0, 0], 12);
    F.de(NOIR).voile([[[-0.1, 0.074, -0.1], [0, 0.082, -0.145], [0.1, 0.074, -0.1]], [[-0.085, 0.06, -0.15], [0, 0.066, -0.19], [0.085, 0.06, -0.15]]], { sub: 3 });
  } else {
    // Mécanisme d'écran, aérations de menton et de front.
    F.sym(() => F.de(NOIR).tour([[0.118, 0.022], [0.129, 0.021], [0.132, 0.012], [0.132, 0]], { seg: 12, p: [0, 0.016, -0.012] }).de(T).tour([[0.1325, 0.009], [0.1325, 0]], { seg: 8, p: [0, 0.016, -0.012] }));
    F.de(NOIR).galet([0.06, 0.016, 0.014], [0, -0.09, zm + 0.004], [0.12, 0, 0], 0.005, 1);
    F.sym(() => F.de(NOIR).galet([0.03, 0.01, 0.028], [0.036, 0.112, -0.098], [-0.75, 0, -0.2], 0.004, 1));
    if (trail) {
      // Visière longue de casque tout-terrain.
      F.de(T).voile([[[-0.11, 0.085, -0.06], [-0.06, 0.128, -0.08], [0, 0.138, -0.085], [0.06, 0.128, -0.08], [0.11, 0.085, -0.06]], [[-0.1, 0.1, -0.17], [-0.055, 0.128, -0.185], [0, 0.136, -0.19], [0.055, 0.128, -0.185], [0.1, 0.1, -0.17]], [[-0.07, 0.1, -0.26], [-0.04, 0.114, -0.272], [0, 0.118, -0.276], [0.04, 0.114, -0.272], [0.07, 0.1, -0.26]]], { sub: 3 });
      F.sym(() => F.de(NOIR).galet([0.012, 0.03, 0.05], [0.075, -0.09, zm + 0.05], [0, 0.6, 0], 0.004, 1));
    } else if (type === "sport") F.de(T).voile([[[-0.085, 0.098, 0.085], [0, 0.116, 0.09], [0.085, 0.098, 0.085]], [[-0.08, 0.08, 0.14], [0, 0.098, 0.152], [0.08, 0.08, 0.14]], [[-0.06, 0.056, 0.172], [0, 0.072, 0.188], [0.06, 0.056, 0.172]]], { sub: 3 }).de(NOIR).galet([0.1, 0.012, 0.02], [0, 0.02, 0.152], [-0.2, 0, 0], 0.004, 1);
    else if (type === "route") F.de(NOIR).galet([0.08, 0.03, 0.016], [0, 0.03, 0.15], [-0.1, 0, 0], 0.007, 1).galet([0.05, 0.012, 0.03], [0, 0.139, 0.02], [0.05, 0, 0], 0.005, 1);
  }
  // Bourrelet de cou et jugulaire.
  F.de(GOMME).tube([[0, -0.146, zm + 0.04], [0.068, -0.146, -0.085], [0.088, -0.146, 0.0], [0.07, -0.146, 0.07], [0, -0.146, 0.098], [-0.07, -0.146, 0.07], [-0.088, -0.146, 0.0], [-0.068, -0.146, -0.085]] as [number, number, number][], 0.016, { n: 6, sub: 3, ferme: true });
  F.de(TISSU).tube([[-0.085, -0.13, -0.02], [0, -0.168, -0.03], [0.085, -0.13, -0.02]], 0.007, { n: 5, sub: 3 });
}

/** Géométrie autonome d'un casque (pantin éjecté), à dessiner avec `matiereMoto()`. */
export function geometrieCasque(type: TypeCasque, base: number, bande: number, flanc: number, irise = false) {
  const F = new Forge(); casque(F, type, base, bande, flanc, irise);
  return F.geometrie();
}
