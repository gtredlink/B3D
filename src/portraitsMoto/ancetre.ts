// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Portrait de la grosse monocylindre française des années 1930 : fourche à parallélogramme, arrière sans suspension, réservoir chromé, selle à ressorts. */
import { ACIER, ALU, CHROME, FONTE, GOMME, NOIRMAT, matiere, place, type Forge, type Matiere, type P3 } from "../motoFormes.ts";
import type { OutilsMoto, P2, PortraitMoto, Surface, Volume } from "../motoPortraits.ts";
import { FEU, NOIRVERNIS, TROU, flanc, gardeBoueCourt, repere, serrer } from "./commun.ts";

const POLI = matiere(0xc6c9cc, 0.26, 0.85), BRUT = matiere(0x9b9ea2, 0.42, 0.8), EMAIL = matiere(0x141416, 0.5, 0.2, 0.3), CUIR_NOIR = matiere(0x1c1a19, 0.55, 0, 0.25), IVOIRE = matiere(0xcfc3a0, 0.7), LAITON = matiere(0xb89a55, 0.35, 0.8);

/** Réservoir en goutte : nez arrondi à la colonne, dos bombé, pointe basse sous la selle, fond presque droit. */
const GOUTTE: Volume = {
  haut: [[-0.395, 0.80], [-0.37, 0.852], [-0.31, 0.886], [-0.2, 0.898], [-0.08, 0.882], [0.03, 0.842], [0.1, 0.795], [0.135, 0.745]],
  bas: [[-0.395, 0.735], [-0.35, 0.698], [-0.2, 0.69], [0.0, 0.694], [0.135, 0.71]],
  large: [[-0.395, 0.07], [-0.35, 0.112], [-0.22, 0.137], [-0.08, 0.132], [0.05, 0.098], [0.135, 0.055]], e: 2.5, wb: 0.86, wt: 0.6, ym: 0.4, n: 28, pas: 0.034,
};
/** Panneau peint du flanc, en retrait du bord chromé, et le même côté gauche. */
const PANNEAU: P2[] = [[-0.345, 0.78, 1], [-0.325, 0.824, 1], [-0.22, 0.836], [-0.1, 0.825], [0.0, 0.79], [0.075, 0.745, 1], [0.0, 0.728], [-0.2, 0.721], [-0.325, 0.73, 1]];

/** Ressort à boudin entre deux points d'une même verticale. */
function boudin(F: Forge, m: Matiere, x: number, y0: number, y1: number, z: number, r: number, spires: number) {
  const l: P3[] = [], n = spires * 7;
  for (let i = 0; i <= n; i++) { const t = i / n, a = t * spires * Math.PI * 2, k = r * (0.82 + 0.18 * Math.sin(Math.PI * t)); l.push([x + Math.cos(a) * k, y0 + (y1 - y0) * t, z + Math.sin(a) * k]); }
  F.de(m).tube(l, r * 0.19, { n: 4, sub: 1 });
}
/** Filet doré le long d'un garde-boue : arc de rayon `R` autour de l'axe (y, z), de l'angle a0 à a1. */
function filetArc(o: OutilsMoto, m: Matiere, x: number, R: number, y: number, z: number, a0: number, a1: number) {
  const l: P3[] = []; for (let i = 0; i <= 16; i++) { const a = a0 + ((a1 - a0) * i) / 16; l.push([x, y + Math.cos(a) * R, z - Math.sin(a) * R]); }
  o.sym(() => o.F.de(m).tube(l, 0.0019, { n: 3, sub: 1 }));
}

const MONO_FRANCAIS: PortraitMoto = {
  reglage: (G) => {
    G.hs = 0.75; G.rigide = true; G.parallelogramme = true; G.lAv = 0.1; G.lAr = 0.108; G.xT = 0.084; G.amortisseurs = 0; G.disques = 0; G.zQ = 0.86; G.hQ = 0.74;
    G.bassin = [0.86, 0.25]; G.poignee = [0.365, 0.2, 0.15]; G.pied = [0.215, 0.24, 0.03]; G.reach = 0.555; G.couche = 0.16;
    G.C.cadre = NOIRVERNIS; G.C.jante = CHROME; G.C.selle = CUIR_NOIR; G.C.pot = CHROME; G.C.ressort = BRUT; G.teintes = { bras: NOIRVERNIS, couronne: ACIER, platine: BRUT };
    G.retros = { rond: true, h: 0.1 };
  },
  gardeBoue: (o) => {
    const { F, G } = o, w = G.lAv / 2 + 0.02, R = G.rAv + 0.022;
    gardeBoueCourt(o, G.C.corps, 0.74, 1.92, 0.012, 0.86);
    filetArc(o, G.C.accent, w * 0.86, R - 0.006, 0, 0, 0.6, -1.7);
    // Tringles fixées à l'axe, devant et derrière.
    o.sym(() => { for (const a of [0.66, -1.72]) F.de(NOIRVERNIS).barre([w + 0.012, 0, 0], [w - 0.002, Math.cos(a) * (R - 0.022), -Math.sin(a) * (R - 0.022)], 0.0055, 0.0055, 6); });
    // Plaque d'autrefois, posée en long sur le garde-boue.
    const haut = (z: number) => Math.sqrt(R * R - z * z), bord: [number, number][] = [[-0.2, haut(-0.2) - 0.006], [-0.2, R + 0.045], [-0.175, R + 0.066], [0.0, R + 0.078], [0.055, R + 0.074], [0.07, R + 0.05], [0.07, haut(0.07) - 0.006], [-0.06, haut(-0.06) - 0.006]];
    F.de(EMAIL).plaque(bord, 0, 0.007, 0.002); F.de(matiere(0xd9d6cb, 0.6));
    o.sym(() => { for (const [z, l] of [[-0.168, 0.014], [-0.142, 0.02], [-0.114, 0.014], [-0.09, 0.006], [-0.055, 0.02], [-0.027, 0.02], [0.012, 0.018], [0.038, 0.018]] as const) F.boite([0.0014, 0.036, l], [0.0038, R + 0.034, z]); });
  },
  moteur: (o) => {
    const { F } = o, y = 0.335, z = -0.13;
    // Carter-moteur rond en deux moitiés, boîte séparée derrière, plaques de liaison.
    F.de(BRUT).tour([[-0.062, 0.03], [-0.058, 0.112], [-0.045, 0.126], [-0.006, 0.13], [-0.005, 0.134], [0.005, 0.134], [0.006, 0.13], [0.045, 0.126], [0.058, 0.112], [0.062, 0.03]], { seg: 20, p: [0, y, z] });
    F.plaque([[-0.02, 0.4], [0.035, 0.445], [0.17, 0.44], [0.2, 0.36], [0.17, 0.26], [0.05, 0.235], [-0.02, 0.26]], 0.004, 0.15, 0.016);
    F.de(NOIRVERNIS).sym(() => { F.plaque([[-0.3, 0.36], [-0.29, 0.44], [-0.21, 0.43], [-0.2, 0.27], [-0.29, 0.22]], 0.05, 0.007, 0.002); F.plaque([[0.12, 0.45], [0.215, 0.44], [0.22, 0.24], [0.15, 0.22]], 0.083, 0.007, 0.002); });
    // Côté droit : distribution ronde, dynamo au-dessus de la boîte, couvercle de boîte et levier de lancement.
    F.dans(place([0.004, 0, 0]), () => { o.couvercle(POLI, 0.056, y + 0.012, z + 0.012, 0.072, { ep: 0.032, vis: 5 }); o.couvercle(BRUT, 0.074, 0.34, 0.09, 0.074, { ep: 0.03, vis: 5 }); });
    F.de(POLI).barre([0.075, 0.325, 0.09], [0.118, 0.325, 0.09], 0.022, 0.018, 14).tube([[0.114, 0.325, 0.09], [0.12, 0.37, 0.135], [0.124, 0.43, 0.165]], 0.0085, { n: 8, sub: 3 }).de(GOMME).barre([0.115, 0.43, 0.165], [0.175, 0.43, 0.165], 0.0105, 0.0105, 10);
    F.de(BRUT).barre([-0.055, 0.475, 0.055], [0.07, 0.475, 0.055], 0.037, 0.037, 18).de(POLI).barre([0.07, 0.475, 0.055], [0.078, 0.475, 0.055], 0.034, 0.03, 18);
    F.de(BRUT).plaque([[-0.06, 0.41], [-0.045, 0.455], [0.02, 0.48], [0.05, 0.44], [0.03, 0.4]], 0.05, 0.03, 0.008);
    // Côté gauche : grand carter de transmission primaire poli, en goutte.
    const gc: [number, number][] = [[-0.235, 0.33], [-0.215, 0.4], [-0.14, 0.45], [-0.03, 0.492], [0.03, 0.47], [0.13, 0.425], [0.17, 0.35], [0.13, 0.275], [0.03, 0.24], [-0.14, 0.232], [-0.215, 0.265]];
    F.de(POLI).plaque(gc, -0.098, 0.05, 0.012, true); F.plaque(gc.map(([a, b]) => [-0.035 + (a + 0.035) * 0.84, 0.345 + (b - 0.345) * 0.84] as [number, number]), -0.124, 0.02, 0.008);
    F.de(BRUT).barre([-0.132, 0.35, -0.01], [-0.142, 0.35, -0.01], 0.022, 0.019, 16); F.de(ACIER); for (const [a, b] of [[-0.21, 0.32], [-0.17, 0.42], [-0.03, 0.47], [0.12, 0.4], [0.14, 0.31], [0.0, 0.252], [-0.15, 0.247]]) F.barre([-0.118, b, a], [-0.127, b, a], 0.006, 0.006, 6);
    // Fût de fonte noire dont les ailettes s'élargissent vers la culasse, cache-culbuteurs en aluminium.
    F.dans(place([0, 0.445, z - 0.005], [-0.03, 0, 0]), () => {
      F.de(EMAIL).barre([0, 0, 0], [0, 0.2, 0], 0.052, 0.058, 16);
      for (let i = 0; i < 9; i++) { const k = i / 8, r = 0.068 + 0.022 * k; F.boite([2 * r, 0.0055, 2 * r + 0.006], [0, 0.012 + i * 0.0145, 0]); }
      F.galet([0.186, 0.046, 0.19], [0, 0.156, 0], [0, 0, 0], 0.016, 2); for (let i = 0; i < 3; i++) F.boite([0.2, 0.0055, 0.206], [0, 0.142 + i * 0.0145, 0]);
      F.de(POLI).galet([0.142, 0.042, 0.168], [0.006, 0.196, 0], [0, 0, 0], 0.019, 2).galet([0.158, 0.008, 0.184], [0.006, 0.181, 0], [0, 0, 0], 0.003, 1);
      F.de(LAITON).barre([-0.088, 0.142, -0.02], [-0.118, 0.152, -0.03], 0.008, 0.006, 8);
      // Tubes de tiges de culbuteurs et écrous de réglage.
      for (const s of [-1, 1]) F.de(CHROME).barre([0.083, -0.045, 0.012 + s * 0.016], [0.094, 0.14, s * 0.036], 0.0085, 0.0085, 10).de(ACIER).barre([0.0825, -0.05, 0.012 + s * 0.0155], [0.084, -0.028, 0.012 + s * 0.017], 0.013, 0.013, 6).barre([0.0925, 0.118, s * 0.033], [0.094, 0.14, s * 0.036], 0.0125, 0.0125, 6);
    });
    // Carburateur à cuve séparée, derrière le cylindre ; réservoir d'huile et batterie sous la selle.
    F.de(BRUT).barre([0, 0.575, -0.05], [0, 0.58, 0.03], 0.021, 0.024, 14).barre([0, 0.545, 0.005], [0, 0.645, 0.005], 0.021, 0.019, 14).barre([-0.052, 0.535, -0.005], [-0.052, 0.605, -0.005], 0.021, 0.021, 14).de(LAITON).barre([-0.052, 0.605, -0.005], [-0.052, 0.613, -0.005], 0.014, 0.012, 10).de(NOIRMAT).barre([0, 0.58, 0.03], [0, 0.581, 0.044], 0.027, 0.027, 14);
    F.de(BRUT).barre([-0.052, 0.545, -0.005], [0, 0.55, 0.005], 0.007, 0.007, 6);
    F.de(o.G.C.corps).coque([[0.07, 0.565, 0.6, 0.03, 3, 1, 1, 0.5, -0.045], [0.095, 0.52, 0.645, 0.058, 3, 1, 1, 0.5, -0.045], [0.18, 0.5, 0.655, 0.062, 3, 1, 1, 0.5, -0.045], [0.255, 0.525, 0.635, 0.056, 3, 1, 1, 0.5, -0.045], [0.275, 0.56, 0.605, 0.03, 3, 1, 1, 0.5, -0.045]], { n: 16, sub: 2 });
    F.de(POLI).barre([-0.075, 0.64, 0.13], [-0.08, 0.668, 0.13], 0.018, 0.02, 14);
    F.de(EMAIL).galet([0.075, 0.15, 0.12], [0.062, 0.575, 0.18], [0, 0, 0], 0.006, 1).de(ACIER).boite([0.079, 0.012, 0.124], [0.062, 0.61, 0.18]);
    // Tirants qui relient dynamo, réservoir et batterie au tube de selle.
    F.de(NOIRVERNIS).barre([-0.045, 0.52, 0.2], [0, 0.49, 0.18], 0.01, 0.01, 8).barre([0.062, 0.505, 0.2], [0, 0.48, 0.18], 0.01, 0.01, 8);
    // Bobine d'allumage contre le tube avant, avertisseur devant.
    F.de(EMAIL).barre([-0.034, 0.455, -0.262], [-0.034, 0.545, -0.295], 0.022, 0.022, 14).barre([-0.034, 0.5, -0.278], [0, 0.5, -0.29], 0.009, 0.009, 6).de(CHROME).bille(0.034, [-0.058, 0.585, -0.325], [0.55, 1, 1], [0, 0.5, 0], 14).barre([-0.05, 0.585, -0.32], [0, 0.59, -0.33], 0.007, 0.007, 6);
    return [[0.05, 0.59, z - 0.085]];
  },
  echappement: (o, [p]) => {
    const { F } = o;
    F.de(ACIER).tube([[p[0] - 0.014, p[1], p[2] + 0.02], [p[0] + 0.012, p[1] + 0.001, p[2] - 0.028]], 0.03, { n: 14 });
    // Longue courbe devant le carter, tube bas, silencieux droit qui dépasse l'axe.
    F.de(CHROME).tube([p, [p[0] + 0.03, p[1] - 0.003, p[2] - 0.05], [0.102, 0.535, -0.315], [0.115, 0.43, -0.338], [0.122, 0.31, -0.318], [0.132, 0.215, -0.25], [0.142, 0.185, -0.13], [0.15, 0.186, 0.05], [0.158, 0.2, 0.2]], 0.0215, { n: 11, sub: 3, bouts: false });
    F.tube([[0.157, 0.198, 0.17], [0.158, 0.2, 0.2], [0.16, 0.206, 0.24], [0.164, 0.217, 0.3]], [0.024, 0.026, 0.036, 0.042], { n: 18, sub: 3 }); o.silencieux([0.163, 0.215, 0.29], [0.186, 0.283, 0.79], 0.042, 0.042, CHROME, { bout: CHROME });
    F.de(ACIER).tube([[0.1575, 0.199, 0.185], [0.158, 0.2, 0.197]], 0.0295, { n: 14 });
    F.de(NOIRVERNIS).barre([0.116, 0.33, 0.66], [0.172, 0.262, 0.64], 0.007, 0.007, 6).barre([0.085, 0.24, 0.17], [0.145, 0.195, 0.15], 0.007, 0.007, 6);
  },
  cadre: (o) => {
    const { F, G } = o, { zAr, rAr } = G, haut: P3 = [0, 0.862, -0.42], bas: P3 = [0, 0.748, -0.385], noeud: P3 = [0, 0.665, 0.165], xb = 0.118;
    F.de(G.C.cadre);
    // Tube supérieur sous le réservoir, tube avant unique, tube de selle.
    F.tube([haut, [0, 0.825, -0.3], [0, 0.735, -0.05], noeud], 0.018, { n: 10, sub: 3 }).tube([bas, [0, 0.58, -0.333], [0, 0.42, -0.288], [0, 0.27, -0.262], [0, 0.215, -0.225]], 0.019, { n: 10, sub: 2 }).barre(noeud, [0, 0.4, 0.195], 0.018, 0.018, 12);
    F.plaque([[-0.4, 0.845], [-0.3, 0.812], [-0.335, 0.72], [-0.365, 0.69]], 0, 0.024, 0.005);
    F.galet([0.17, 0.034, 0.05], [0, 0.215, -0.225], [0, 0, 0], 0.01, 1).galet([0.19, 0.04, 0.05], [0, 0.4, 0.2], [0, 0, 0], 0.012, 1).galet([0.2, 0.03, 0.045], [0, 0.665, 0.17], [0, 0, 0], 0.01, 1);
    o.sym(() => {
      // Berceau, puis bases et haubans d'une seule volée jusqu'à l'axe : aucun débattement.
      F.tube([[0.075, 0.215, -0.225], [0.082, 0.2, -0.12], [0.088, 0.2, 0.1], [0.092, 0.225, 0.2], [xb, 0.285, 0.45], [xb, rAr, zAr]], 0.0145, { n: 8, sub: 2 });
      F.tube([[0.085, 0.4, 0.2], [0.105, 0.39, 0.33], [xb, 0.365, 0.52], [xb, rAr + 0.004, zAr]], 0.0145, { n: 8, sub: 2 });
      F.tube([[0.09, 0.665, 0.17], [0.112, 0.6, 0.31], [xb, 0.47, 0.52], [xb, rAr + 0.01, zAr]], 0.0125, { n: 8, sub: 2 });
      F.plaque([[zAr - 0.065, rAr + 0.045], [zAr - 0.02, rAr + 0.036], [zAr + 0.05, rAr + 0.018], [zAr + 0.05, rAr - 0.018], [zAr - 0.02, rAr - 0.03], [zAr - 0.07, rAr - 0.03]], xb, 0.012, 0.003);
      F.barre([xb, rAr + 0.02, zAr + 0.02], [0.105, 0.72, 0.8], 0.006, 0.006, 6).barre([xb, rAr + 0.03, zAr - 0.03], [0.098, 0.72, 0.52], 0.007, 0.007, 6);
      // Repose-pied tubulaire et pédale.
      F.de(NOIRVERNIS).barre([0.0, G.pied[1], G.pied[2]], [G.pied[0] - 0.045, G.pied[1], G.pied[2]], 0.011, 0.011, 10);
      F.barre([0.088, 0.2, G.pied[2]], [0.095, G.pied[1], G.pied[2]], 0.012, 0.011, 8).de(G.C.cadre);
    });
    // Carter de chaîne supérieur.
    F.de(G.C.corps).coque([[0.15, 0.455, 0.475, 0.016, 4, 1, 1, 0.5, -0.09], [0.2, 0.425, 0.5, 0.02, 4, 1, 1, 0.5, -0.09], [0.45, 0.41, 0.485, 0.02, 4, 1, 1, 0.5, -0.09], [0.7, 0.425, 0.472, 0.02, 4, 1, 1, 0.5, -0.09], [0.76, 0.43, 0.455, 0.016, 4, 1, 1, 0.5, -0.09]], { n: 10, sub: 2 });
    F.de(G.C.cadre).barre([-0.095, 0.42, 0.3], [-0.115, 0.395, 0.32], 0.007, 0.007, 6).barre([-0.095, 0.43, 0.6], [-xb, 0.41, 0.6], 0.007, 0.007, 6);
  },
  tete: (o) => repere(o, "colonne", () => {
    const { F, G } = o, y = 0.965, z = -0.715, r = 0.104;
    // Gros obus chromé, compteur encastré sur le dessus (voir motoTableau.ts).
    F.de(CHROME).tube([[0, y, z + 0.004], [0, y, z + 0.05], [0, y, z + 0.1], [0, y + 0.002, z + 0.15], [0, y + 0.006, z + 0.19], [0, y + 0.01, z + 0.215]], [r * 1.02, r * 0.99, r * 0.9, r * 0.68, r * 0.36, r * 0.08], { n: 22, sub: 3, bouts: false });
    o.phareRond([0, y, z], r, NOIRMAT, CHROME, 0.75);
    F.de(NOIRVERNIS); o.sym(() => { F.barre([0.083, 0.885, -0.555], [r * 0.93, y - 0.02, z + 0.07], 0.0085, 0.0085, 8); F.de(CHROME).barre([r * 0.88, y - 0.02, z + 0.07], [r * 1.08, y - 0.02, z + 0.07], 0.013, 0.011, 10).de(NOIRVERNIS); o.clignotant([0.088, 0.865, -0.53], [0.132, 0.868, -0.535], true); });
  }),
  caisse: (o) => {
    const { F, G } = o, { corps, accent } = G.C, { S } = flanc(GOUTTE), { zAr, rAr } = G;
    o.corps(CHROME, GOUTTE); o.bouchon(0.896, -0.2, 0.02);
    // Panneaux peints, filet doré et genouillères, décollés du chrome d'un peu plus que la flèche de ses facettes.
    const S2: Surface = { axe: "x", sens: -1, h: (a, b) => -S.h(a, b), n: (a, b) => { const [u, v] = S.n(a, b); return [-u, -v]; } };
    for (const C of [S, S2]) {
      const d = 0.0078;
      o.peau(corps, PANNEAU, C, { d, pas: 0.036 }); o.filet(accent, serrer([...PANNEAU, PANNEAU[0]].map(([a, b]): P2 => [a, b])), 0.0021, C, d + 0.0008);
      o.peau(IVOIRE, [[-0.165, 0.735, 1], [-0.172, 0.79], [-0.155, 0.819, 1], [-0.07, 0.808], [0.005, 0.778], [0.045, 0.75, 1], [0.0, 0.737]], C, { d: d + 0.011, ep: 0.011, pas: 0.05 });
    }
    // Selle de cuir large sur deux ressorts, bec articulé sur le cadre.
    o.assise([[0.03, 0.785, 0.803, 0.022, 2.6], [0.06, 0.766, 0.802, 0.04, 2.6], [0.13, 0.742, 0.782, 0.066, 2.8, 1, 0.9], [0.21, 0.725, 0.768, 0.112, 3, 1, 0.9], [0.29, 0.722, 0.775, 0.146, 3, 1, 0.88], [0.345, 0.735, 0.796, 0.142, 2.8, 1, 0.85], [0.375, 0.762, 0.795, 0.11, 2.6]], 14);
    F.de(NOIRVERNIS).tube([[0, 0.7, 0.1], [0, 0.735, 0.11], [0, 0.755, 0.12]], 0.011, { n: 8, sub: 2 }).barre([0, 0.66, 0.1], [0, 0.705, 0.1], 0.015, 0.013, 10).barre([-0.1, 0.742, 0.32], [0.1, 0.742, 0.32], 0.008, 0.008, 8);
    o.sym(() => { boudin(F, BRUT, 0.093, 0.6, 0.74, 0.318, 0.026, 6); F.de(NOIRVERNIS).barre([0.093, 0.592, 0.318], [0.093, 0.602, 0.318], 0.03, 0.03, 14).barre([0.093, 0.735, 0.318], [0.093, 0.745, 0.318], 0.03, 0.03, 14).barre([0.093, 0.595, 0.318], [0.113, 0.583, 0.325], 0.009, 0.009, 8); });
    // Garde-boue arrière enveloppant, tringles, filet, bavette évasée.
    const pt = o.gardeBoueArriere(corps, -1.62, 1.3, 0.036, 0.006), w = G.lAr / 2 + 0.022;
    filetArc(o, accent, w * 0.87, rAr + 0.027, rAr, zAr, -1.55, 1.2);
    const q = pt(-1.6), r2 = pt(-1.78, 0.045);
    F.de(corps).voile([[[-w * 0.97, q[1], q[2] - 0.024], [0, q[1], q[2]], [w * 0.97, q[1], q[2] - 0.024]], [[-w * 1.12, r2[1], r2[2] - 0.02], [0, r2[1], r2[2]], [w * 1.12, r2[1], r2[2] - 0.02]]], { sub: 3 });
    // Attaches du garde-boue au cadre.
    F.de(NOIRVERNIS).barre([0, 0.4, 0.21], [0, 0.42, pt(1.27)[2] + 0.006], 0.012, 0.012, 8).barre([-0.115, 0.5, 0.475], [0.115, 0.5, 0.475], 0.009, 0.009, 8);
    // Porte-bagages et sacoches à outils galbées.
    o.sym(() => {
      F.de(NOIRVERNIS).tube([[0, 0.79, 0.43], [0.06, 0.79, 0.43], [0.1, 0.788, 0.46], [0.105, 0.78, 0.6], [0.105, 0.768, 0.8], [0.09, 0.768, 0.86], [0, 0.77, 0.875]], 0.0075, { n: 6, sub: 3 });
      for (const z of [0.54, 0.65, 0.76]) F.barre([0, 0.784 - (z - 0.54) * 0.06, z], [0.105, 0.784 - (z - 0.54) * 0.06, z], 0.006, 0.006, 6);
      F.barre([0.1, 0.785, 0.47], [0.113, 0.585, 0.35], 0.0075, 0.0075, 8).barre([0.105, 0.77, 0.8], [0.105, 0.715, 0.8], 0.0075, 0.0075, 8).barre([0.104, 0.78, 0.52], [0.098, 0.71, 0.52], 0.0075, 0.0075, 8);
      F.de(corps).plaque([[0.5, 0.715], [0.715, 0.7], [0.72, 0.655], [0.65, 0.545], [0.6, 0.52], [0.555, 0.545], [0.51, 0.64]], 0.108, 0.046, 0.014, true);
      F.de(CHROME).barre([0.13, 0.665, 0.61], [0.137, 0.665, 0.61], 0.011, 0.009, 12);
      F.de(accent).tube(([[0.525, 0.695], [0.7, 0.683], [0.695, 0.65], [0.64, 0.56], [0.6, 0.541], [0.565, 0.563], [0.527, 0.645], [0.525, 0.695]] as [number, number][]).map(([a, b]): P3 => [0.1318, b, a]), 0.0017, { n: 3, sub: 2 });
    });
    // Feu rond sur le garde-boue, plaque dessous.
    const f = pt(-0.86, 0.02); F.de(NOIRVERNIS).barre([0, f[1] - 0.01, f[2] - 0.03], [0, f[1] + 0.004, f[2] + 0.02], 0.026, 0.031, 18); F.de(CHROME).barre([0, f[1] + 0.004, f[2] + 0.02], [0, f[1] + 0.006, f[2] + 0.027], 0.034, 0.033, 20); F.de(FEU).bille(0.029, [0, f[1] + 0.006, f[2] + 0.027], [1, 1, 0.45], [0, 0, 0], 14);
    const g = pt(-1.12); o.supportPlaque([0, g[1], g[2] - 0.005], [0, g[1] - 0.005, g[2] + 0.055], true);
    return { stop: [0, f[1] + 0.006, f[2] + 0.037], stopTaille: [0.05, 0.05, 0.008] };
  },
};

export const ANCETRES: Record<string, PortraitMoto> = { butor500: MONO_FRANCAIS };
