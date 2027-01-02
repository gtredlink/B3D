// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Portraits Jevington : coupé des années 60 à capot sans fin (selkie42), grand coupé 2+2 à compresseur (ravenscar), coupé deux places court et musclé (selkie_r), longue supercar à moteur central (maelstrom). Voir le mode d'emploi en tête d'autoPortraits.ts. */
import * as THREE from "three";
import { M, P } from "../autoCoque.ts";
import type { Portrait, Pt } from "../autoPortraits.ts";
import { filet, filetFace, filetFlanc, jointFace, rect, sombre, tube } from "./italiennes.ts";
import { BLANC, CHROME, GRENAT, NOIR, ROUGE, VIF } from "./teintes.ts";

const ORANGE = 0xe8780e, BRUT = 0x1c1e22, ACIER = 0xd3d8de;
/** Œuf dans le plan : `effile` > 0 resserre le bout des `b` décroissants. */
const oeuf = (a0: number, b0: number, ra: number, rb: number, effile = 0, n = 18): Pt[] => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2, s = Math.sin(t); return [a0 + Math.cos(t) * ra * (1 + effile * s), b0 + s * rb]; });

export const JEVINGTON: Record<string, Portrait> = {
  maelstrom: { archesPleines: true, sansAntenne: true, capotAiles: true, jonc: 0x17191d, basPorte: 0.235, retroPeint: true,
    // La supercar de 1992 : goutte d'eau très longue et très basse, bouche ovale, trappes de phares ovales, toit noir, écope de flanc, poupe noire à lames sous un aileron plat.
    profil: [[0, 0.430], [0.04, 0.510, 0.02], [0.18, 0.592, 0.06], [0.50, 0.690, 0.2], [0.90, 0.772, 0.3], [1.28, 0.838, 0.05], [1.98, 1.118, 0.16], [2.34, 1.150, 0.3], [2.75, 1.138, 0.3], [3.19, 1.072, 0.3], [3.75, 0.965, 0.3], [4.15, 0.905, 0.2], [4.60, 0.872, 0.1], [4.85, 0.862, 0.02], [4.93, 0.740]],
    ceinture: [[0, 0.425], [0.18, 0.580, 0.08], [0.50, 0.702, 0.2], [0.90, 0.800, 0.3], [1.117, 0.818, 0.3], [1.50, 0.805, 0.3], [2.00, 0.800, 0.3], [2.75, 0.832, 0.3], [3.30, 0.895, 0.3], [3.757, 0.918, 0.3], [4.30, 0.905, 0.2], [4.84, 0.872, 0.04], [4.93, 0.735]],
    vitres: [[1.56, 0.818], [2.04, 1.030], [2.32, 1.062], [2.70, 1.062], [3.00, 1.028], [3.27, 0.952], [3.22, 0.918], [2.80, 0.858], [2.10, 0.824]],
    montants: [[1.985, 2.050, 0.010], [2.840, 2.740, 0.075]], ouvertures: [1.540, 2.730, 2.730], porte: 2.73, sansPoignee: true, retro: [0.95, 0.13], trappes: [0.30, 0.70, 0.47, 0.76], trappesOvales: true,
    lunette: { dessus: [[-0.1, 2.34], [0.46, 2.32], [0.52, 2.05], [0.47, 1.52], [0.36, 1.38], [-0.1, 1.36]] },
    visage: (o) => {
      const { zone, flanc, cr } = o, caisse = o.ca.couleur, clair = 0xd2d7dd, joint = sombre(caisse, 0.30), coin: Pt[] = rect(-0.1, 0.62, 0.1, 0.62);
      // Bouche ovale à grille noire et petit médaillon, liseré sombre.
      const bouche = (k: number): Pt[] => [[-0.1, 0.492 - k], [0.30, 0.489 - k], [0.46, 0.474 - k], [0.535 - k, 0.450 - k], [0.560 - k, 0.428], [0.535 - k, 0.402 + k], [0.44, 0.382 + k], [0.28, 0.372 + k], [-0.1, 0.368 + k]];
      zone(-1, { face: bouche(0), cote: coin }, M.LAQUE, sombre(caisse, 0.6)); zone(-1, { face: bouche(0.008), cote: coin }, M.PLASTIQUE, 0x08090b);
      for (const [y, x] of [[0.396, 0.42], [0.430, 0.50], [0.464, 0.42]] as const) filetFace(o, -1, [[0, y], [x, y]], 0.004, 0x3c424a);
      cr.disque(-1, 0, 0.430, 0.024, 0.024, 0.016, M.CHROME, clair, P.PC_AV, 14); cr.disque(-1, 0, 0.430, 0.019, 0.019, 0.019, M.LAQUE, 0x23262b, P.PC_AV, 12);
      // Clignotants en amande et veilleuses, dans la pointe du bouclier.
      const oeil: Pt[] = [[0.590, 0.430], [0.625, 0.394], [0.770, 0.386], [0.890, 0.416], [0.868, 0.452], [0.740, 0.474], [0.625, 0.464]];
      zone(-1, { face: oeil, cote: coin }, M.LAQUE, 0x2a2e34);
      zone(-1, { face: [[0.598, 0.430], [0.630, 0.399], [0.755, 0.392], [0.755, 0.466], [0.630, 0.458]], cote: coin }, M.PHARE, 0xdfe5ea); zone(-1, { face: [[0.761, 0.392], [0.772, 0.392], [0.878, 0.419], [0.860, 0.447], [0.761, 0.465]], cote: coin }, M.CLIGNO, ORANGE);
      // Fente basse sur toute la largeur de la bouche, lame claire dessous.
      zone(-1, { face: [[-0.1, 0.212], [0.60, 0.212], [0.66, 0.286], [0.56, 0.300], [-0.1, 0.300]], cote: coin }, M.PLASTIQUE, 0x08090b); zone(-1, { face: [[-0.1, 0.196], [0.62, 0.196], [0.62, 0.211], [-0.1, 0.211]], cote: coin }, M.ALU, 0xb8bec6);
      cr.plaque(-1, 0.335, 0.22, 0.040, P.PC_AV);
      // Capot : joint court entre les trappes et le pare-brise.
      filet(o, [[0, 0.80], [0.40, 0.84], [0.58, 1.20]], 0.005, joint); 
      // Toit noir d'un montant à l'autre, du pare-brise à la lunette.
      zone(-1, { dessus: [[-0.1, 1.96], [0.9, 2.00], [0.9, 2.70], [-0.1, 2.62]], cote: rect(1.9, 2.72, 1.068, 1.3) }, M.LAQUE, 0x101215);
      // Flanc : longue baguette en creux, écope en goutte devant la roue arrière et sa gorge, bouton d'ouverture.
      filetFlanc(o, [[1.44, 0.545], [3.25, 0.565]], 0.009, joint); filetFlanc(o, [[4.25, 0.600], [4.78, 0.610]], 0.009, joint);
      flanc(-1, [[2.02, 0.262], [2.60, 0.262], [2.98, 0.285], [3.12, 0.350], [3.13, 0.430], [3.05, 0.480], [2.88, 0.468], [2.52, 0.345]], M.PEINTURE, sombre(caisse, 0.66));
      flanc(-1, [[2.80, 0.318], [2.98, 0.312], [3.085, 0.362], [3.095, 0.425], [3.030, 0.458], [2.90, 0.440]], M.PLASTIQUE, NOIR);
      for (const d of [2.93, 2.99, 3.05]) filetFlanc(o, [[d, 0.335], [d, 0.440]], 0.006, 0x343941);
      flanc(-1, [0, 1, 2, 3, 4, 5, 6, 7].map((i): Pt => [2.80 + Math.cos(i * 0.785) * 0.024, 0.745 + Math.sin(i * 0.785) * 0.024]), M.LAQUE, 0x15171a);
      flanc(-1, [[1.66, 0.585], [1.71, 0.585], [1.71, 0.610], [1.66, 0.610]], M.CLIGNO, ORANGE);
      // Persiennes noires derrière la lunette, joint du capot moteur.
      for (let i = 0; i < 4; i++) { const d = 1.33 - i * 0.062, x = 0.40 + i * 0.035; zone(1, { dessus: [[-0.1, d], [x, d + 0.015], [x + 0.012, d + 0.046], [-0.1, d + 0.034]] }, M.PLASTIQUE, NOIR); }
      filet(o, [[0.60, 4.93 - 2.05], [0.66, 4.93 - 1.10], [0.60, 4.93 - 0.52], [0, 4.93 - 0.50]], 0.005, joint);
      // Poupe : panneau noir à lames d'une aile à l'autre, feux rouges et ambre derrière les lames.
      const fin: Pt[] = rect(-0.1, 0.42, 0.3, 0.95);
      zone(1, { face: [[-0.1, 0.520], [0.800, 0.520], [0.855, 0.560], [0.850, 0.735], [0.800, 0.765], [-0.1, 0.775]], cote: fin }, M.LAQUE, 0x0d0e10);
      zone(1, { face: [[0.560, 0.545], [0.800, 0.545], [0.836, 0.570], [0.834, 0.660], [0.560, 0.660]], cote: fin }, M.FEU, ROUGE); zone(1, { face: [[0.560, 0.668], [0.834, 0.668], [0.832, 0.722], [0.800, 0.745], [0.560, 0.745]], cote: fin }, M.CLIGNO, ORANGE); zone(1, { face: rect(0.560, 0.615, 0.668, 0.745), cote: fin }, M.PHARE, 0xdadfe4);
      for (const y of [0.560, 0.602, 0.644, 0.686, 0.728]) filetFace(o, 1, [[0, y], [0.825, y]], 0.016, 0x17191c);
      // Bas noir et diffuseur à dérives, plaque sous le panneau.
      zone(1, { face: [[-0.1, 0.05], [0.95, 0.05], [0.92, 0.300], [0.80, 0.395], [-0.1, 0.400]] }, M.PLASTIQUE, 0x141518); cr.plaque(1, 0.455, 0.25, 0.050, P.PC_AR);
      for (const x of [0.16, 0.36]) zone(1, { face: rect(x, x + 0.016, 0.05, 0.300) }, M.PLASTIQUE, 0x2b2e33);
    },
    pieces: (o) => {
      o.visiere(4.640, 4.905, 0.012, 0.050, 0.72, M.PEINTURE, o.ca.couleur, 16, 0.02);
      tube(o, 0.560, 0.300, 0.050, 0.035, [-1, 1]);
    },
  },
  selkie_r: { archesPleines: true, sansAntenne: true, jonc: 0x17191d, basPorte: 0.330, pli: 0.010, retroPeint: true,
    // L'héritière de 2014 : bouche haute à deux grilles, ouïes jumelles aux angles, phares en lame couchés, hanches larges, dos en goutte coupé net, feux fins à goutte ronde.
    profil: [[0, 0.540], [0.04, 0.620, 0.02], [0.22, 0.722, 0.08], [0.55, 0.812, 0.2], [0.943, 0.872, 0.3], [1.30, 0.912, 0.3], [1.60, 0.942, 0.05], [2.24, 1.262, 0.16], [2.65, 1.314, 0.3], [3.10, 1.278, 0.3], [3.55, 1.172, 0.3], [3.98, 1.035, 0.2], [4.30, 0.930, 0.06], [4.40, 0.906, 0.02], [4.47, 0.780]],
    ceinture: [[0, 0.535], [0.20, 0.680, 0.10], [0.55, 0.798, 0.2], [0.943, 0.856, 0.3], [1.60, 0.868, 0.3], [2.30, 0.885, 0.3], [3.00, 0.930, 0.3], [3.55, 0.962, 0.3], [4.00, 0.925, 0.2], [4.34, 0.868, 0.05], [4.47, 0.760]],
    dome: { dedans: 0.15, dehors: 0.30, haut: 0.026, d: [0.30, 0.80, 1.52, 1.60] },
    vitres: [[1.95, 0.910], [2.32, 1.158], [2.50, 1.200], [2.80, 1.212], [3.12, 1.182], [3.38, 1.105], [3.50, 1.045], [3.38, 0.992], [2.95, 0.940]],
    montants: [[3.05, 3.02, 0.034]], ouvertures: [1.737, 3.070, 3.070], sansPoignee: true, retro: [0.95, 0.13],
    lunette: { dessus: [[-0.1, 1.42], [0.40, 1.39], [0.500, 1.24], [0.470, 0.62], [0.38, 0.47], [-0.1, 0.42]] },
    visage: (o) => {
      const { zone, trait, flanc, cr } = o, caisse = o.ca.couleur, clair = 0xd2d7dd, joint = sombre(caisse, 0.35);
      // Bouche trapézoïdale à angles ronds : deux grillages séparés par une traverse noire, médaillon, lame noire sous le bouclier.
      const coin: Pt[] = [[-0.1, 0.1], [0.40, 0.1], [0.24, 0.62], [-0.1, 0.62]];
      const bouche = (k: number): Pt[] => [[-0.1, 0.560 - k], [0.440 - k, 0.552 - k], [0.475 - k, 0.525 - k], [0.462 - k, 0.380], [0.410 - k, 0.312 + k], [-0.1, 0.305 + k]];
      zone(-1, { face: bouche(0), cote: coin }, M.LAQUE, 0x1b1d21); zone(-1, { face: bouche(0.014), cote: coin }, M.PLASTIQUE, 0x08090b);
      for (const [y, x] of [[0.344, 0.40], [0.366, 0.42], [0.480, 0.44], [0.502, 0.44], [0.524, 0.43]] as const) filetFace(o, -1, [[0, y], [x, y]], 0.004, 0x4b5159);
      zone(-1, { face: [[-0.1, 0.392], [0.447, 0.396], [0.450, 0.448], [-0.1, 0.446]], cote: coin }, M.LAQUE, 0x22252a);
      cr.disque(-1, 0, 0.497, 0.036, 0.036, 0.020, M.CHROME, clair, P.PC_AV, 16); cr.disque(-1, 0, 0.497, 0.029, 0.029, 0.023, M.LAQUE, 0x8c1620, P.PC_AV, 14);
      zone(-1, { face: [[-0.1, 0.05], [0.84, 0.05], [0.80, 0.205], [0.44, 0.226], [-0.1, 0.226]] }, M.PLASTIQUE, BRUT);
      // Deux ouïes hautes à chaque angle, séparées par une lame de la teinte.
      for (const [a, b] of [[0.610, 0.682], [0.715, 0.830]] as const) zone(-1, { face: [[a + 0.026, 0.300], [b, 0.312], [b + 0.010, 0.500], [a, 0.508]], cote: rect(-0.1, 0.52, 0.2, 0.6) }, M.PLASTIQUE, NOIR);
      cr.plaque(-1, 0.262, 0.22, 0.044, P.PC_AV);
      // Phares : lame sombre couchée du bord de bouche au sommet de l'aile, lentille au milieu, trait de jour en crosse le long du bord bas.
      const aile: Pt[] = [[0.02, 0.57], [0.16, 0.580], [0.42, 0.690], [0.66, 0.812], [0.64, 0.860], [0.30, 0.800], [0.02, 0.70]];
      zone(-1, { face: [[0.500, 0.690], [0.590, 0.628], [0.700, 0.598], [0.800, 0.620], [0.950, 0.770], [0.930, 0.850], [0.760, 0.800], [0.620, 0.745]], cote: aile }, M.LAQUE, 0x15171a);
      zone(-1, { face: [[0.540, 0.690], [0.610, 0.644], [0.700, 0.618], [0.790, 0.640], [0.920, 0.775], [0.900, 0.820], [0.760, 0.778], [0.630, 0.730]], cote: aile }, M.PHARE, 0x3a424b);
      o.rond(-1, 0.690, 0.682, 0.046, 0.042, M.CHROME, clair, 18, aile); o.rond(-1, 0.690, 0.682, 0.037, 0.034, M.PHARE, 0xf1f5fa, 18, aile);
      trait(-1, [[0.560, 0.692], [0.615, 0.650], [0.705, 0.626], [0.795, 0.652], [0.900, 0.770]], 0.010, M.PHARE, BLANC, aile); zone(-1, { cote: [[0.44, 0.718], [0.56, 0.772], [0.57, 0.792], [0.45, 0.742]], face: rect(0.6, 1.1, 0.5, 1.0) }, M.CLIGNO, ORANGE);
      // Capot-ailes ouvrant vers l'avant : joint derrière la roue, longues ouïes près du pare-brise, arêtes de la bosse.
      filetFlanc(o, [[1.640, 0.845], [1.655, 0.400], [1.365, 0.380]], 0.005, joint);
      zone(-1, { dessus: [[0.395, 1.12], [0.455, 1.10], [0.500, 1.42], [0.440, 1.44]] }, M.PLASTIQUE, NOIR);
      // Prise d'aile fine et noire, poignée affleurante.
      flanc(-1, [[1.315, 0.632], [1.680, 0.642], [1.665, 0.682], [1.330, 0.676]], M.PLASTIQUE, NOIR); flanc(-1, [[1.395, 0.648], [1.640, 0.654], [1.638, 0.662], [1.395, 0.656]], M.CHROME, 0x9aa1aa);
      filetFlanc(o, [[2.78, 0.770], [2.96, 0.774], [2.96, 0.806], [2.78, 0.802], [2.78, 0.770]], 0.004, joint);
      // Feux : lame étirée sur la hanche, goutte ronde au bord intérieur, signature rouge vive ; panneau de plaque noir entre les deux.
      const fin: Pt[] = [[-0.1, 0.5], [0.06, 0.5], [0.52, 0.800], [0.52, 0.850], [0.10, 0.95], [-0.1, 0.95]], goutte = (k: number): Pt[] => [[0.415 + k, 0.846 - k], [0.420 + k, 0.800 + k], [0.470, 0.782 + k], [0.500 + k, 0.742 + k], [0.560, 0.728 + k], [0.620 - k, 0.745 + k], [0.650, 0.782 + k], [1.1, 0.800 + k], [1.1, 0.842 - k]];
      for (const [k, m, c] of [[0, M.FEU, GRENAT], [0.008, M.FEU, ROUGE]] as const) { const g = goutte(k); zone(1, { face: [g[0], g[1], g[2], g[6], g[7], g[8]], cote: fin }, m, c); zone(1, { face: [g[2], g[3], g[4], g[5], g[6]] }, m, c); }
      trait(1, [[0.440, 0.812], [0.478, 0.800], [0.512, 0.758], [0.560, 0.745], [0.606, 0.760], [0.640, 0.798], [0.900, 0.812]], 0.009, M.FEU, VIF); zone(1, { face: rect(0.660, 0.760, 0.820, 0.834) }, M.PHARE, 0xe4d3d2);
      zone(1, { face: [[-0.1, 0.670], [0.300, 0.670], [0.345, 0.840], [-0.1, 0.845]] }, M.LAQUE, 0x131518); cr.plaque(1, 0.750, 0.25, 0.052, P.PC_AR);
      jointFace(o, 1, [[0, 0.612], [0.34, 0.618], [0.440, 0.790]], 0.006, joint);
      // Diffuseur noir en arche, plus haut au centre, quatre sorties dedans.
      zone(1, { face: [[-0.1, 0.05], [0.92, 0.05], [0.84, 0.270], [0.66, 0.410], [0.40, 0.440], [-0.1, 0.445]] }, M.PLASTIQUE, 0x131417);
      zone(1, { face: [[-0.1, 0.235], [0.30, 0.235], [0.34, 0.400], [-0.1, 0.405]] }, M.PLASTIQUE, 0x24272c);
    },
    pieces: (o) => {
      o.visiere(4.285, 4.425, 0.004, 0.016, 0.50, M.PEINTURE, sombre(o.ca.couleur, 0.82), 16, 0.04);
      for (const x of [0.455, 0.555]) tube(o, x, 0.345, 0.042, 0.030, [-1, 1]);
    },
  },
  ravenscar: { archesPleines: true, sansAntenne: true, jonc: 0x17191d, basPorte: 0.310, pli: 0.008, retroPeint: true,
    // Grand coupé 2+2 de 2009 : bouche ovale seule au milieu d'un bouclier lisse, phares en goutte couchés sur les ailes, vitres en amande, hayon fuyant et feux en flèche.
    profil: [[0, 0.560], [0.05, 0.655, 0.03], [0.25, 0.785, 0.10], [0.58, 0.885, 0.22], [1.00, 0.940, 0.3], [1.573, 0.985, 0.05], [2.30, 1.286, 0.16], [2.72, 1.322, 0.3], [3.28, 1.280, 0.3], [3.80, 1.165, 0.3], [4.25, 1.045, 0.16], [4.58, 0.990, 0.06], [4.70, 0.982, 0.03], [4.794, 0.850]],
    ceinture: [[0, 0.555], [0.20, 0.725, 0.10], [0.55, 0.845, 0.2], [0.96, 0.895, 0.3], [1.60, 0.900, 0.3], [2.40, 0.910, 0.3], [3.20, 0.940, 0.3], [3.75, 0.960, 0.3], [4.25, 0.940, 0.2], [4.62, 0.910, 0.06], [4.794, 0.800]],
    dome: { dedans: 0.16, dehors: 0.30, haut: 0.018, d: [0.50, 1.00, 1.50, 1.573] },
    vitres: [[1.90, 0.940], [2.30, 1.190], [2.50, 1.232], [2.85, 1.245], [3.20, 1.214], [3.42, 1.150], [3.545, 1.075], [3.52, 1.045], [3.20, 1.005], [2.50, 0.958]],
    montants: [[3.00, 2.96, 0.030]], ouvertures: [1.735, 3.055, 3.055], retro: [0.95, 0.13],
    lunette: { dessus: [[-0.1, 1.52], [0.48, 1.49], [0.575, 1.34], [0.590, 0.70], [0.50, 0.56], [-0.1, 0.50]] },
    visage: (o) => {
      const { zone, flanc, cr } = o, caisse = o.ca.couleur, clair = 0xd2d7dd, joint = sombre(caisse, 0.35);
      // Bouche ovale à grillage, cerclée de chrome, médaillon ; fente d'air basse et prises verticales chromées aux angles.
      zone(-1, { face: oeuf(0, 0.500, 0.585, 0.085, 0, 30) }, M.CHROME, clair);
      zone(-1, { face: oeuf(0, 0.500, 0.565, 0.070, 0, 30) }, M.PLASTIQUE, 0x0d0e11);
      for (const [y, x] of [[0.466, 0.48], [0.489, 0.545], [0.512, 0.545], [0.535, 0.48]] as const) filetFace(o, -1, [[0, y], [x, y]], 0.005, 0x6a727c);
      cr.disque(-1, 0, 0.500, 0.046, 0.046, 0.020, M.CHROME, clair, P.PC_AV, 16); cr.disque(-1, 0, 0.500, 0.034, 0.034, 0.023, M.LAQUE, 0x23262b, P.PC_AV, 14);
      zone(-1, { face: [[-0.1, 0.262], [0.56, 0.262], [0.63, 0.318], [-0.1, 0.312]] }, M.PLASTIQUE, 0x0d0e11); filetFace(o, -1, [[0, 0.287], [0.57, 0.290]], 0.005, 0x59616b);
      const angle = (k: number): Pt[] => [[0.800 + k, 0.345 + k], [0.870 - k, 0.330 + k], [0.905 - k, 0.535 - k], [0.865 + k, 0.550 - k]];
      zone(-1, { face: angle(0) }, M.CHROME, clair); zone(-1, { face: angle(0.008) }, M.PLASTIQUE, NOIR);
      cr.plaque(-1, 0.380, 0.24, 0.050, P.PC_AV);
      // Phares : goutte de verre sombre de l'angle du bouclier au haut de l'aile, lentille ronde cerclée, éclaireur et clignotant ambre dans la pointe.
      const aile: Pt[] = [[0.02, 0.57], [0.20, 0.585], [0.44, 0.690], [0.64, 0.835], [0.62, 0.905], [0.30, 0.880], [0.02, 0.76]], goutte = (k: number): Pt[] => ([[0.585, 0.655], [0.625, 0.600], [0.690, 0.580], [0.770, 0.605], [0.880, 0.690], [0.960, 0.800], [0.930, 0.870], [0.800, 0.880], [0.690, 0.840], [0.610, 0.750]] as Pt[]).map(([x, y]) => [0.72 + (x - 0.72) * k, 0.715 + (y - 0.715) * k]);
      zone(-1, { face: goutte(1), cote: aile }, M.LAQUE, 0x1f2328);
      zone(-1, { face: goutte(0.84), cote: aile }, M.PHARE, 0x6b7580);
      o.rond(-1, 0.700, 0.705, 0.068, 0.068, M.CHROME, clair, 20, aile); o.rond(-1, 0.700, 0.705, 0.055, 0.055, M.PHARE, 0xf1f5fa, 20, aile);
      o.rond(-1, 0.672, 0.620, 0.020, 0.017, M.PHARE, 0xf1f5fa, 12, aile); zone(-1, { cote: [[0.36, 0.700], [0.47, 0.740], [0.50, 0.790], [0.38, 0.760]], face: rect(0.6, 1.1, 0.5, 1.0) }, M.CLIGNO, ORANGE);
      // Capot : joint avant tendu entre les phares, deux ouïes obliques, filets qui bordent la bosse.
      for (const d of [1.00, 1.11]) zone(-1, { dessus: [[0.335, d], [0.375, d - 0.004], [0.395, d + 0.075], [0.358, d + 0.080]] }, M.PLASTIQUE, NOIR);
      filet(o, [[0.300, 0.94], [0.415, 0.93], [0.455, 1.24], [0.360, 1.26], [0.300, 0.94]], 0.005, joint);
      // Ouïe d'aile : lame chromée oblique sur fond noir, derrière la roue.
      flanc(-1, [[1.560, 0.735], [1.650, 0.735], [1.690, 0.360], [1.640, 0.360]], M.PLASTIQUE, NOIR); flanc(-1, [[1.548, 0.738], [1.580, 0.738], [1.655, 0.355], [1.628, 0.355]], M.CHROME, clair);
      flanc(-1, [[2.78, 0.800], [2.97, 0.806], [2.97, 0.830], [2.78, 0.824]], M.CHROME, clair);
      // Feux en flèche : rond blanc cerclé de rouge côté plaque, pointe étirée sur l'aile.
      const fin: Pt[] = [[-0.1, 0.5], [0.06, 0.5], [0.46, 0.830], [0.46, 0.880], [0.10, 1.0], [-0.1, 1.0]];
      zone(1, { face: [[0.440, 0.800], [0.470, 0.742], [0.540, 0.725], [0.72, 0.740], [1.1, 0.815], [1.1, 0.870], [0.72, 0.895], [0.540, 0.905], [0.465, 0.885]], cote: fin }, M.FEU, GRENAT);
      zone(1, { face: [[0.455, 0.800], [0.480, 0.752], [0.545, 0.737], [0.72, 0.753], [1.1, 0.827], [1.1, 0.860], [0.72, 0.883], [0.545, 0.893], [0.476, 0.874]], cote: fin }, M.FEU, ROUGE);
      o.rond(1, 0.545, 0.815, 0.062, 0.062, M.FEU, VIF, 20); o.rond(1, 0.545, 0.815, 0.040, 0.040, M.PHARE, 0xe9e6e2, 16);
      zone(1, { face: rect(0.640, 0.800, 0.800, 0.832) }, M.PHARE, 0xe4d3d2);
      // Hayon : niche de plaque sous un jonc, joint jusqu'aux feux, bouclier lisse et lame noire basse.
      zone(1, { face: [[-0.1, 0.690], [0.335, 0.690], [0.355, 0.845], [-0.1, 0.850]] }, M.PEINTURE, sombre(caisse, 0.55)); cr.plaque(1, 0.760, 0.26, 0.055, P.PC_AR);
      cr.barre(1, 0, 0.868, 0.385, 0.864, 0.012, 0.018, M.CHROME, clair, P.COFFRE, 8);
      jointFace(o, 1, [[0, 0.650], [0.40, 0.655], [0.470, 0.745]], 0.007, joint);
      zone(1, { face: [[-0.1, 0.05], [0.90, 0.05], [0.86, 0.265], [0.45, 0.250], [-0.1, 0.250]] }, M.PLASTIQUE, BRUT);
    },
    pieces: (o) => {
      o.visiere(4.545, 4.735, 0.014, 0.034, 0.56, M.PEINTURE, o.ca.couleur, 18, 0.05);
      for (const x of [0.560, 0.665]) tube(o, x, 0.280, 0.043, 0.030, [-1, 1]);
    },
  },
  selkie42: { archesPleines: true, capotAiles: true, basPorte: 0.355, sansAntenne: true, jonc: 0xc9d0d6, bouclier: [[0.01, 0.01], [0.01, 0.01]],
    // Deux tiers de capot : bouche ovale au ras du nez, bosse centrale, cabine étroite très reculée, dos fuyant d'un seul trait jusqu'à une queue haute et pincée.
    profil: [[0, 0.480], [0.05, 0.555, 0.03], [0.22, 0.640, 0.10], [0.52, 0.728, 0.22], [0.91, 0.800, 0.3], [1.40, 0.858, 0.3], [1.95, 0.895, 0.05], [2.36, 1.178, 0.12], [2.68, 1.222, 0.28], [3.05, 1.178, 0.3], [3.50, 1.040, 0.3], [3.95, 0.868, 0.22], [4.28, 0.735, 0.10], [4.41, 0.668, 0.04], [4.453, 0.600]],
    ceinture: [[0, 0.470], [0.20, 0.600, 0.10], [0.52, 0.735, 0.22], [0.91, 0.795, 0.3], [1.50, 0.795, 0.3], [2.20, 0.800, 0.3], [2.90, 0.830, 0.3], [3.30, 0.845, 0.3], [3.75, 0.800, 0.3], [4.20, 0.690, 0.14], [4.453, 0.590]],
    dome: { dedans: 0.11, dehors: 0.27, haut: 0.040, d: [0.62, 1.30, 1.90, 1.95] },
    vitres: [[2.02, 0.836], [2.37, 1.092], [2.50, 1.130], [2.80, 1.140], [3.08, 1.098], [3.28, 1.010], [3.38, 0.925], [3.36, 0.882], [3.16, 0.862], [2.40, 0.836]],
    montants: [[2.80, 2.77, 0.016]], porte: 2.80, sansPoignee: true, retro: [0.68, 0.16],
    lunette: { dessus: [[-0.1, 1.46], [0.36, 1.43], [0.43, 1.28], [0.40, 0.92], [0.30, 0.76], [-0.1, 0.70]] },
    visage: (o) => {
      const { zone, trait, rond, flanc, cr } = o, caisse = o.ca.couleur, clair = 0xd2d7dd, joint = sombre(caisse, 0.30), BAS = 0.400;
      // Bouche ovale basse, barre chromée en travers et médaillon rond.
      zone(-1, { face: oeuf(0, BAS, 0.375, 0.082, 0, 26) }, M.PEINTURE, sombre(caisse, 0.55));
      zone(-1, { face: oeuf(0, BAS, 0.355, 0.070, 0, 26) }, M.PLASTIQUE, 0x0b0c0e);
      cr.barre(-1, 0, BAS, 0.33, BAS, 0.006, 0.022, M.CHROME, ACIER, P.PC_AV, 6); cr.disque(-1, 0, BAS, 0.026, 0.026, 0.030, M.CHROME, clair, P.PC_AV, 14); cr.disque(-1, 0, BAS, 0.017, 0.017, 0.033, M.LAQUE, 0x7d1420, P.PC_AV, 12);
      // Pare-chocs en deux lames fines qui filent jusqu'aux arches, butoirs verticaux au coin de la bouche.
      cr.barre(-1, 0.385, BAS + 0.012, 0.64, BAS + 0.030, 0.021, 0.040, M.CHROME, ACIER, P.PC_AV, 8);
      flanc(-1, [[0.0, 0.412], [0.49, 0.420], [0.49, 0.452], [0.0, 0.454]], M.CHROME, clair);
      cr.barre(-1, 0.405, BAS - 0.080, 0.405, BAS + 0.090, 0.022, 0.075, M.CHROME, ACIER, P.PC_AV, 5);
      // Clignotants allongés posés sur la lame.
      const coin: Pt[] = [[0.10, 0.462], [0.42, 0.466], [0.42, 0.512], [0.10, 0.516]];
      zone(-1, { cote: coin, face: rect(0.45, 1.1, 0.3, 0.6) }, M.CHROME, clair);
      zone(-1, { cote: [[0.12, 0.470], [0.24, 0.471], [0.24, 0.507], [0.12, 0.509]], face: rect(0.45, 1.1, 0.3, 0.6) }, M.PHARE, 0xe6ebf0);
      zone(-1, { cote: [[0.245, 0.471], [0.41, 0.473], [0.41, 0.505], [0.245, 0.507]], face: rect(0.45, 1.1, 0.3, 0.6) }, M.CLIGNO, ORANGE);
      // Phares sous bulle : grand œuf cerclé de chrome sur l'épaule de l'aile, verre sombre et phare rond au fond.
      const bulle = rect(0.1, 0.80, 0.50, 0.92), verre = (k: number, mat: number, coul: number) => zone(-1, { dessus: oeuf(0.620, 0.385, 0.125 * k, 0.210 * k, -0.08), face: oeuf(0.622, 0.632, 0.122 * k, 0.118 * k), cote: bulle }, mat, coul);
      verre(1, M.CHROME, clair); verre(0.87, M.PHARE, 0x3d4650);
      rond(-1, 0.622, 0.622, 0.072, 0.064, M.CHROME, clair, 20, bulle); rond(-1, 0.622, 0.622, 0.060, 0.053, M.PHARE, 0xedf1f6, 20, bulle);
      // Capot-ailes d'une pièce : joint montant derrière la roue, filets partant des phares, deux grilles d'ouïes.
      filetFlanc(o, [[1.66, 0.905], [1.68, 0.375], [1.345, 0.365]], 0.006, joint);
      filet(o, [[0.0, 1.70], [0.56, 1.68]], 0.006, joint); trait(-1, [[0.560, 0.560], [0.500, 0.455]], 0.006, M.CHROME, clair);
      for (let i = 0; i < 7; i++) { const d = 1.14 + i * 0.062; zone(-1, { dessus: [[0.33, d], [0.47, d + 0.004], [0.47, d + 0.026], [0.33, d + 0.022]] }, M.PLASTIQUE, NOIR); }
      cr.plaque(-1, 0.285, 0.22, 0.040, P.PC_AV);
      // Flanc : poignée à l'avant du montant, seuil mince.
      flanc(-1, [[2.66, 0.735], [2.78, 0.735], [2.78, 0.752], [2.66, 0.752]], M.CHROME, clair);
      // Poupe : feux effilés au-dessus des lames, décrochement de plaque au centre, feu de recul dessous.
      const fin: Pt[] = rect(-0.1, 0.36, 0.3, 0.8);
      zone(1, { face: [[0.385, 0.562], [0.60, 0.558], [1.1, 0.558], [1.1, 0.641], [0.60, 0.641], [0.375, 0.630]], cote: fin }, M.CHROME, clair);
      zone(1, { face: [[0.385, 0.566], [1.1, 0.566], [1.1, 0.633], [0.385, 0.622]], cote: fin }, M.FEU, ROUGE);
      zone(1, { face: [[0.395, 0.568], [0.455, 0.568], [0.455, 0.617], [0.395, 0.616]] }, M.FEU, VIF);
      zone(1, { face: rect(0.655, 1.1, 0.568, 0.633), cote: fin }, M.CLIGNO, ORANGE);
      zone(1, { face: [[-0.1, 0.420], [0.245, 0.420], [0.265, 0.575], [-0.1, 0.580]] }, M.PEINTURE, sombre(caisse, 0.45)); cr.plaque(1, 0.500, 0.22, 0.050, P.PC_AR);
      cr.barre(1, 0.285, 0.528, 0.60, 0.532, 0.022, 0.042, M.CHROME, ACIER, P.PC_AR, 8); flanc(1, [[0.0, 0.508], [0.70, 0.496], [0.70, 0.526], [0.0, 0.552]], M.CHROME, clair);
      cr.barre(1, 0.300, 0.450, 0.300, 0.620, 0.022, 0.078, M.CHROME, ACIER, P.PC_AR, 5);
      rond(1, 0, 0.400, 0.045, 0.018, M.CHROME, clair, 14); rond(1, 0, 0.400, 0.036, 0.012, M.PHARE, 0xe6ebf0, 12);
      zone(1, { face: [[-0.1, 0.05], [0.50, 0.05], [0.44, 0.330], [-0.1, 0.330]] }, M.PLASTIQUE, 0x101114);
    },
    pieces: (o) => {
      tube(o, 0.050, 0.325, 0.021, 0.060, [-1, 1]);
      const z = o.ca.bouches!.at(-1)!.z; for (const x of [-0.05, 0.05]) o.ca.so.geo(new THREE.CylinderGeometry(0.020, 0.020, 0.72, 10, 1, true).rotateX(Math.PI / 2 - 0.05), M.ALU, 0x8d939a, new THREE.Matrix4().makeTranslation(x, 0.307, z - 0.46));
    },
  },
};
