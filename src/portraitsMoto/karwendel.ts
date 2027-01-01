// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Portraits des motos autrichiennes : gros roadster V-twin 75°, petit roadster mono léger et trail rallye à phares superposés. */
import { NOIRMAT, anodise, matiere, type P3 } from "../motoFormes.ts";
import type { OutilsMoto, PortraitMoto } from "../motoPortraits.ts";
import { ARGENT, FEU, GRAPHITE, GRIS, JOUR, MOULE, NOIRVERNIS, OPTIQUE, TITANE_MAT, TROU, bloc, brasPlein, bulle, collecteurs, fond, gardeBoueCourt, radiateur, repere, tablette } from "./commun.ts";

const NOIR = matiere(0x16181c, 0.6, 0.2);
const BLANC = matiere(0xf1f1ec, 0.38, 0, 0.55);
const CLAIR = matiere(0xc6d9e8, 0.06);
const INOX = matiere(0xa8acb2, 0.3, 0.92);
const ORANGE_MAT = matiere(0xf3761f, 0.42, 0.2, 0.4);
const BLEU_NUIT = matiere(0x161c29, 0.36, 0.15, 0.75);
const ALU_SABOT = matiere(0x9ca1a8, 0.38, 0.8);

const tubes = (o: OutilsMoto, m: Parameters<typeof o.F.de>[0], l: [P3, P3, number?][]) => {
  o.F.de(m);
  o.sym(() => {
    for (const [a, b, r = 0.014] of l) o.F.barre(a, b, r, r, 8);
  });
};

/** Gros roadster V-twin 75° : treillis orange épais, boucle alu sombre, phare fendu en V, écopes avancées, monobras et silencieux court. */
const LOUP1290: PortraitMoto = {
  reglage: (G) => {
    G.hs = 0.835;
    G.lAv = 0.12;
    G.lAr = 0.2;
    G.monobras = true;
    G.dessinJante = { n: 5, forme: "Y", l: 0.013, y: 0.35 };
    G.zQ = 0.79;
    G.hQ = 0.965;
    G.C.cadre = G.C.corps;
    G.C.fourche = anodise(0x202227);
    G.C.ressort = G.C.corps;
    G.teintes = { frette: GRAPHITE, etrier: matiere(0x90949a, 0.32, 0.85), bras: matiere(0x282a30, 0.44, 0.5), couronne: G.C.corps, platine: MOULE };
  },
  gardeBoue: (o) => gardeBoueCourt(o, NOIR, 0.42, 0.85, 0.14, 0.45),
  moteur: (o) => {
    radiateur(o, 0.53, -0.43, 0.31, 0.26, -0.18);
    return bloc(o, { y: 0.4, z: -0.05, n: 2, incl: 0.65, arriere: 0.65, larg: 0.36, carter: GRAPHITE, culasse: GRIS, couvercles: matiere(0x2e3036, 0.4, 0.55), droite: [0.02, 0.08, 0.105], gauche: [0.0, -0.02, 0.092], ech: 1.02 });
  },
  echappement: (o, p) => {
    const { F } = o;
    const col = matiere(0xa28c74, 0.3, 0.95);
    F.de(col).tube([p[0], [0.05, p[0][1] - 0.1, p[0][2] - 0.04], [0.1, 0.26, -0.26], [0.12, 0.22, -0.08], [0.11, 0.21, 0.12]], 0.024, { n: 12, sub: 4 });
    F.de(col).tube([p[1], [0.07, p[1][1] - 0.04, p[1][2] + 0.05], [0.12, 0.44, 0.2], [0.13, 0.26, 0.22]], 0.023, { n: 12, sub: 4 });
    // Catalyseur sous-moteur compact pour centraliser la masse.
    F.de(NOIR).galet([0.19, 0.09, 0.26], [0.02, 0.2, 0.12], [0, 0, 0], 0.028, 2);
    o.silencieux([0.12, 0.24, 0.2], [0.195, 0.47, 0.56], 0.046, 0.068, TITANE_MAT, { ex: 0.72, bout: NOIR });
  },
  cadre: (o) => {
    // Treillis principal tubulaire orange massif.
    tubes(o, o.G.C.cadre, [
      [[0.055, 0.87, -0.5], [0.145, 0.78, -0.22], 0.017],
      [[0.145, 0.78, -0.22], [0.165, 0.67, 0.08], 0.018],
      [[0.165, 0.67, 0.08], [0.16, 0.45, 0.17], 0.02],
      [[0.06, 0.74, -0.52], [0.15, 0.62, -0.25], 0.015],
      [[0.15, 0.62, -0.25], [0.165, 0.67, 0.08], 0.014],
      [[0.145, 0.78, -0.22], [0.15, 0.62, -0.25], 0.013],
      [[0.15, 0.62, -0.25], [0.16, 0.49, 0.0], 0.013],
      [[0.16, 0.49, 0.0], [0.16, 0.45, 0.17], 0.014],
    ]);
    // Boucle arrière moulée composite/aluminium sombre apparente.
    tubes(o, matiere(0x363a42, 0.42, 0.5), [
      [[0.145, 0.69, 0.12], [0.105, 0.89, 0.62], 0.015],
      [[0.145, 0.54, 0.19], [0.108, 0.82, 0.48], 0.013],
      [[0.105, 0.89, 0.62], [0.06, 0.94, 0.76], 0.012],
    ]);
  },
  tete: (o) => repere(o, "colonne", () => {
    const { F, G } = o, { corps, accent } = G.C;
    // Phare fendu emblématique : deux ailes LED acérées écartées autour d'une fente d'admission centrale sombre.
    const S = o.surface([[0, 0.825, -0.785], [0, 0.93, -0.745], [0, 1.01, -0.665], [0.085, 0.835, -0.75], [0.125, 0.925, -0.68], [0.115, 1.0, -0.62], [0.145, 0.89, -0.62]], "z", -1);
    o.sym(() => {
      // Coque latérale orange effilée derrière chaque optique.
      o.peau(corps, [[0.036, 0.82], [0.095, 0.84], [0.148, 0.915], [0.138, 0.985], [0.088, 1.022], [0.028, 0.975], [0.032, 0.9]], S, { ep: 0.044 });
      // Entourage noir profond et demi-optique LED effilée en aile.
      o.peau(NOIRVERNIS, [[0.02, 0.828], [0.09, 0.844], [0.134, 0.912], [0.118, 0.972], [0.052, 0.988], [0.02, 0.952]], S, { d: 0.005 });
      o.peau(OPTIQUE, [[0.028, 0.846], [0.084, 0.862], [0.116, 0.914], [0.102, 0.958], [0.05, 0.972], [0.028, 0.938]], S, { d: 0.01 });
      // Lame de feu de jour blanche acérée sur le bord externe.
      o.filet(JOUR, [[0.026, 0.844], [0.09, 0.86], [0.126, 0.914], [0.11, 0.968], [0.052, 0.982]], 0.005, S, 0.011);
      // Support tubulaire vers la fourche.
      F.de(NOIR).barre([G.xT - 0.01, 0.9, -0.53], [0.095, 0.9, -0.65], 0.012, 0.012, 8);
      o.clignotant([G.xT + 0.01, 0.87, -0.52], [G.xT + 0.08, 0.875, -0.52]);
    });
    // Fente centrale sombre élargie (ram-air entre les deux moitiés).
    o.peau(TROU, [[-0.022, 0.822], [0.022, 0.822], [0.018, 0.985], [-0.018, 0.985]], S, { d: 0.001, ep: 0.032 });
    o.peau(accent, [[-0.068, 0.982], [0, 0.996], [0.068, 0.982], [0.062, 1.014], [0, 1.022], [-0.062, 1.014]], S, { d: 0.002, ep: 0.018 });
    F.de(NOIR).galet([0.16, 0.13, 0.09], [0, 0.915, -0.6], [0.22, 0, 0], 0.02, 2);
  }),
  caisse: (o) => {
    const { F, G } = o, { corps, accent } = G.C;
    o.corps(corps, {
      haut: [[-0.5, 0.9], [-0.4, 0.965], [-0.26, 1.028], [-0.12, 1.042], [-0.02, 0.99], [0.07, 0.91], [0.12, 0.85]],
      bas: [[-0.5, 0.84], [-0.34, 0.78], [-0.14, 0.73], [0.02, 0.73], [0.12, 0.78]],
      large: [[-0.5, 0.075], [-0.36, 0.165], [-0.2, 0.2], [-0.05, 0.175], [0.06, 0.125], [0.12, 0.095]],
      e: 3.1, wb: 0.65, wt: 0.52, ym: 0.52,
    });
    o.bouchon(1.044, -0.15, 0.02);
    fond(o, [[-0.45, 0.86], [-0.12, 0.82], [0.08, 0.74], [0.06, 0.64], [-0.26, 0.66], [-0.44, 0.72]], 0.18);
    // Longues écopes acérées en avant vers la fourche + joue bleu-nuit.
    const S = o.surface([[0.12, 0.9, -0.66], [0.175, 0.88, -0.48], [0.21, 0.84, -0.28], [0.2, 0.76, -0.48], [0.16, 0.6, -0.5], [0.175, 0.7, -0.26], [0.15, 0.74, -0.06]]);
    o.sym(() => {
      o.peau(corps, [[-0.65, 0.74], [-0.56, 0.88], [-0.4, 0.94], [-0.2, 0.93], [-0.08, 0.85], [-0.14, 0.76], [-0.34, 0.7], [-0.48, 0.56], [-0.56, 0.62]], S, { ep: 0.032 });
      o.peau(accent, [[-0.59, 0.71], [-0.49, 0.82], [-0.28, 0.88], [-0.21, 0.82], [-0.41, 0.73], [-0.5, 0.61]], S, { d: 0.004 });
      o.peau(NOIR, [[-0.54, 0.64], [-0.48, 0.56], [-0.43, 0.65], [-0.46, 0.72]], S, { d: -0.004, ep: 0.014 });
      // Flanc de coque arrière très tendu et relevé.
      const Q = o.surface([[0.12, 0.82, 0.36], [0.11, 0.9, 0.56], [0.065, 0.96, 0.78]]);
      o.peau(corps, [[0.38, 0.79], [0.5, 0.88], [0.64, 0.945], [0.79, 0.975], [0.74, 0.93], [0.58, 0.85], [0.45, 0.78]], Q, { ep: 0.022 });
      o.peau(accent, [[0.46, 0.82], [0.62, 0.905], [0.73, 0.95], [0.68, 0.91], [0.52, 0.83]], Q, { d: 0.003 });
      // Sabot moteur compact et resserré sous les collecteurs.
      const B = o.surface([[0.105, 0.2, -0.3], [0.15, 0.235, -0.19], [0.145, 0.21, -0.04], [0.105, 0.16, -0.16]]);
      o.peau(accent, [[-0.31, 0.175], [-0.23, 0.258], [-0.04, 0.242], [-0.08, 0.18], [-0.23, 0.155]], B, { ep: 0.02 });
    });
    o.assise([
      [0.06, 0.76, 0.86, 0.08, 3.2],
      [0.14, 0.74, 0.84, 0.125, 3.4, 0.85],
      [0.27, 0.74, 0.835, 0.145, 3.6, 0.85],
      [0.4, 0.775, 0.865, 0.135, 3.6, 0.85],
      [0.49, 0.83, 0.92, 0.115, 3.4],
      [0.64, 0.9, 0.96, 0.095, 3.2],
      [0.75, 0.935, 0.97, 0.06, 3],
    ]);
    F.de(NOIRMAT).coque([[0.12, 0.7, 0.77, 0.095, 4], [0.42, 0.75, 0.83, 0.1, 4], [0.64, 0.86, 0.92, 0.075, 4], [0.78, 0.93, 0.96, 0.045, 4]], { n: 14, sub: 2 });
    F.de(FEU).galet([0.085, 0.024, 0.028], [0, 0.955, 0.775], [0.22, 0, 0], 0.008, 2);
    o.supportPlaque([0, 0.9, 0.64], [0, 0.76, 0.89]);
    return { stop: [0, 0.957, 0.79], stopTaille: [0.08, 0.02, 0.014] };
  },
};

/** Petit roadster mono 373 cm³ (2017) : treillis bicolore (avant orange, boucle arrière blanche), phare fendu LED, silencieux inox droit relevé. */
const RENARD390: PortraitMoto = {
  reglage: (G) => {
    G.hs = 0.83;
    G.lAv = 0.11;
    G.lAr = 0.15;
    G.disques = 1;
    G.coteDisque = -1;
    G.dessinJante = { n: 5, forme: "Y", l: 0.011, y: 0.3 };
    G.zQ = 0.76;
    G.hQ = 0.945;
    G.C.cadre = G.C.corps;
    G.C.jante = G.C.corps;
    G.C.fourche = anodise(0x202227);
    G.C.ressort = BLANC;
    G.teintes = { frette: GRAPHITE, etrier: matiere(0x2a2c32, 0.4, 0.5), bras: MOULE, couronne: GRAPHITE, platine: MOULE };
  },
  gardeBoue: (o) => gardeBoueCourt(o, NOIR, 0.42, 0.85, 0.12, 0.45),
  moteur: (o) => {
    radiateur(o, 0.54, -0.34, 0.25, 0.23, -0.16);
    return bloc(o, { y: 0.39, z: -0.08, n: 1, incl: 0.22, larg: 0.27, ech: 0.92, carter: GRAPHITE, culasse: GRIS, couvercles: matiere(0x2f3136, 0.42, 0.55), droite: [0.03, 0.06, 0.092], gauche: [0.01, -0.02, 0.085] });
  },
  echappement: (o, p) => {
    collecteurs(o, p, { z0: -0.32, yb: 0.21, zc: 0.04, r: 0.02, xc: 0.05 });
    o.F.de(NOIR).galet([0.16, 0.075, 0.2], [0.02, 0.21, 0.1], [0, 0, 0], 0.024, 2);
    o.F.de(INOX).tube([[0.09, 0.22, 0.16], [0.145, 0.3, 0.28], [0.165, 0.41, 0.38]], 0.024, { n: 10, sub: 3 });
    o.silencieux([0.165, 0.4, 0.36], [0.185, 0.58, 0.67], 0.04, 0.056, INOX, { ex: 0.78, bout: NOIR });
  },
  cadre: (o) => {
    // Treillis avant orange.
    tubes(o, o.G.C.cadre, [
      [[0.048, 0.85, -0.39], [0.125, 0.74, -0.16], 0.014],
      [[0.125, 0.74, -0.16], [0.135, 0.66, 0.07], 0.015],
      [[0.135, 0.66, 0.07], [0.13, 0.44, 0.16], 0.016],
      [[0.05, 0.74, -0.41], [0.125, 0.59, -0.19], 0.013],
      [[0.125, 0.59, -0.19], [0.135, 0.66, 0.07], 0.012],
      [[0.125, 0.74, -0.16], [0.125, 0.59, -0.19], 0.011],
      [[0.125, 0.59, -0.19], [0.13, 0.44, 0.16], 0.012],
    ]);
    // Boucle arrière tubulaire boulonnée BLANCHE (signature du modèle 2017).
    tubes(o, BLANC, [
      [[0.13, 0.68, 0.09], [0.1, 0.86, 0.62], 0.013],
      [[0.13, 0.53, 0.16], [0.1, 0.8, 0.46], 0.012],
      [[0.115, 0.76, 0.34], [0.115, 0.66, 0.3], 0.01],
      [[0.1, 0.86, 0.62], [0.055, 0.91, 0.74], 0.011],
    ]);
  },
  tete: (o) => repere(o, "colonne", () => {
    const { F, G } = o, { corps } = G.C;
    const S = o.surface([[0, 0.805, -0.655], [0, 0.92, -0.625], [0, 1.005, -0.545], [0.08, 0.815, -0.62], [0.112, 0.915, -0.56], [0.102, 0.99, -0.5], [0.13, 0.885, -0.5]], "z", -1);
    o.sym(() => {
      o.peau(corps, [[0.032, 0.805], [0.086, 0.822], [0.132, 0.905], [0.122, 0.975], [0.078, 1.01], [0.026, 0.968], [0.028, 0.89]], S, { ep: 0.04 });
      o.peau(NOIRVERNIS, [[0.018, 0.814], [0.08, 0.83], [0.118, 0.9], [0.106, 0.96], [0.046, 0.976], [0.018, 0.942]], S, { d: 0.005 });
      o.peau(OPTIQUE, [[0.024, 0.832], [0.074, 0.848], [0.102, 0.902], [0.09, 0.948], [0.044, 0.96], [0.024, 0.928]], S, { d: 0.01 });
      o.filet(JOUR, [[0.022, 0.83], [0.08, 0.846], [0.11, 0.902], [0.096, 0.954], [0.046, 0.97]], 0.0045, S, 0.011);
      F.de(NOIR).barre([G.xT - 0.01, 0.89, -0.43], [0.088, 0.9, -0.53], 0.011, 0.011, 8);
      o.clignotant([G.xT + 0.01, 0.86, -0.41], [G.xT + 0.075, 0.865, -0.41]);
    });
    o.peau(TROU, [[-0.02, 0.812], [0.02, 0.812], [0.016, 0.972], [-0.016, 0.972]], S, { d: 0.001, ep: 0.028 });
    o.peau(NOIR, [[-0.058, 0.972], [0, 0.986], [0.058, 0.972], [0.054, 1.004], [0, 1.012], [-0.054, 1.004]], S, { d: 0.002, ep: 0.018 });
    F.de(NOIR).galet([0.145, 0.12, 0.08], [0, 0.905, -0.49], [0.22, 0, 0], 0.018, 2);
  }),
  caisse: (o) => {
    const { F, G } = o, { corps } = G.C;
    brasPlein(o, MOULE, 0.44, 0.118);
    o.corps(corps, {
      haut: [[-0.39, 0.885], [-0.3, 0.95], [-0.18, 1.005], [-0.06, 1.01], [0.04, 0.945], [0.1, 0.87], [0.14, 0.82]],
      bas: [[-0.39, 0.82], [-0.24, 0.77], [-0.08, 0.74], [0.04, 0.74], [0.14, 0.78]],
      large: [[-0.39, 0.068], [-0.28, 0.145], [-0.14, 0.172], [-0.01, 0.15], [0.08, 0.11], [0.14, 0.085]],
      e: 3.1, wb: 0.68, wt: 0.54, ym: 0.52,
    });
    o.bouchon(1.012, -0.11, 0.02);
    fond(o, [[-0.36, 0.84], [-0.08, 0.8], [0.1, 0.74], [0.08, 0.64], [-0.22, 0.65], [-0.35, 0.72]], 0.155);
    // Longues écopes acérées blanc/orange s'avançant vers les tubes de fourche.
    const S = o.surface([[0.11, 0.88, -0.53], [0.16, 0.85, -0.37], [0.18, 0.82, -0.2], [0.17, 0.74, -0.38], [0.145, 0.58, -0.39], [0.155, 0.69, -0.2], [0.14, 0.74, -0.02]]);
    o.sym(() => {
      o.peau(BLANC, [[-0.54, 0.725], [-0.46, 0.86], [-0.31, 0.922], [-0.12, 0.9], [-0.02, 0.84], [-0.09, 0.76], [-0.26, 0.7], [-0.38, 0.58], [-0.46, 0.63]], S, { ep: 0.026 });
      o.peau(corps, [[-0.49, 0.71], [-0.39, 0.812], [-0.2, 0.862], [-0.14, 0.81], [-0.32, 0.72], [-0.4, 0.62]], S, { d: 0.0035 });
      o.peau(NOIR, [[-0.42, 0.65], [-0.38, 0.58], [-0.33, 0.66], [-0.36, 0.72]], S, { d: -0.003, ep: 0.012 });
      const Q = o.surface([[0.11, 0.82, 0.36], [0.1, 0.89, 0.55], [0.06, 0.945, 0.75]]);
      o.peau(NOIR, [[0.38, 0.79], [0.5, 0.875], [0.64, 0.935], [0.76, 0.955], [0.71, 0.91], [0.56, 0.845], [0.44, 0.78]], Q, { ep: 0.02 });
      // Petit sabot moteur noir.
      const B = o.surface([[0.1, 0.2, -0.29], [0.14, 0.24, -0.18], [0.135, 0.21, -0.02], [0.1, 0.16, -0.15]]);
      o.peau(NOIR, [[-0.31, 0.17], [-0.23, 0.255], [-0.03, 0.235], [-0.06, 0.18], [-0.21, 0.155]], B, { ep: 0.018 });
    });
    o.assise([
      [0.08, 0.76, 0.85, 0.075, 3.2],
      [0.16, 0.735, 0.835, 0.115, 3.4, 0.85],
      [0.27, 0.735, 0.83, 0.132, 3.6, 0.85],
      [0.39, 0.77, 0.855, 0.125, 3.6, 0.85],
      [0.48, 0.82, 0.905, 0.105, 3.4],
      [0.62, 0.885, 0.94, 0.09, 3.2],
      [0.72, 0.92, 0.95, 0.055, 3],
    ]);
    F.de(NOIRMAT).coque([[0.14, 0.69, 0.76, 0.085, 4], [0.42, 0.75, 0.82, 0.09, 4], [0.62, 0.85, 0.9, 0.07, 4], [0.75, 0.91, 0.94, 0.042, 4]], { n: 14, sub: 2 });
    F.de(FEU).galet([0.08, 0.024, 0.028], [0, 0.938, 0.745], [0.22, 0, 0], 0.008, 2);
    o.supportPlaque([0, 0.89, 0.61], [0, 0.75, 0.86]);
    return { stop: [0, 0.94, 0.76], stopTaille: [0.075, 0.02, 0.014] };
  },
};

/** Trail rallye V-twin 75° (2009) : phares superposés, grand réservoir double flanc 22 L, treillis orange, crash bars, deux silencieux hauts. */
const GIPFEL990: PortraitMoto = {
  reglage: (G) => {
    G.variante = "rallye";
    G.hs = 0.905;
    G.lAv = 0.095;
    G.lAr = 0.15;
    G.rayons = true;
    G.crampons = true;
    G.disques = 2;
    G.zQ = 0.9;
    G.hQ = 0.985;
    G.C.cadre = G.C.accent; // treillis orange
    G.C.fourche = anodise(0x202227);
    G.C.ressort = BLANC;
    G.teintes = { frette: GRAPHITE, etrier: GRIS, bras: MOULE, couronne: GRIS, platine: MOULE };
  },
  gardeBoue: (o) => {
    gardeBoueCourt(o, NOIR, 0.55, 0.92, 0.07, 0.45);
    const { F, G } = o;
    F.sym(() => F.de(NOIR).galet([0.012, 0.24, 0.085], [G.xT + 0.034, 0.2, 0.02], [0, 0, 0], 0.005, 1));
  },
  moteur: (o) => {
    radiateur(o, 0.65, -0.37, 0.29, 0.27, -0.15);
    return bloc(o, { y: 0.45, z: -0.05, n: 2, incl: 0.65, arriere: 0.65, larg: 0.35, carter: GRAPHITE, culasse: GRIS, couvercles: matiere(0x3a3d43, 0.42, 0.55), ech: 0.98 });
  },
  echappement: (o, p) => {
    const { F } = o;
    const col = matiere(0x9b8976, 0.3, 0.95);
    F.de(col).tube([p[0], [0.05, p[0][1] - 0.09, p[0][2] - 0.03], [0.1, 0.31, -0.27], [0.1, 0.27, -0.04], [0.08, 0.29, 0.16]], 0.021, { n: 12, sub: 4 });
    F.de(col).tube([p[1], [-0.05, p[1][1] - 0.04, p[1][2] + 0.05], [-0.08, 0.46, 0.2], [-0.07, 0.3, 0.2]], 0.021, { n: 12, sub: 4 });
    // Y symétrique puis deux silencieux ovales hauts sous la selle (signature du trail rallye).
    o.sym(() => {
      F.de(INOX).tube([[0.07, 0.3, 0.18], [0.145, 0.44, 0.31], [0.175, 0.66, 0.46]], 0.023, { n: 12, sub: 4 });
      o.silencieux([0.175, 0.65, 0.44], [0.19, 0.87, 0.85], 0.044, 0.058, INOX, { ex: 0.78, bout: NOIR });
    });
  },
  cadre: (o) => {
    // Treillis orange exposé au cœur de la machine.
    tubes(o, o.G.C.accent, [
      [[0.05, 0.96, -0.49], [0.135, 0.82, -0.21], 0.016],
      [[0.135, 0.82, -0.21], [0.145, 0.75, 0.14], 0.016],
      [[0.145, 0.75, 0.14], [0.135, 0.43, 0.16], 0.018],
      [[0.05, 0.8, -0.51], [0.135, 0.63, -0.26], 0.014],
      [[0.135, 0.63, -0.26], [0.145, 0.75, 0.14], 0.014],
      [[0.135, 0.82, -0.21], [0.135, 0.63, -0.26], 0.012],
      [[0.135, 0.63, -0.26], [0.13, 0.36, -0.18], 0.013],
      [[0.13, 0.36, -0.18], [0.135, 0.43, 0.16], 0.013],
    ]);
    // Boucle arrière noire + arceaux de protection latéraux (crash bars) autour des grands réservoirs.
    tubes(o, NOIR, [
      [[0.135, 0.76, 0.16], [0.11, 0.88, 0.74], 0.013],
      [[0.13, 0.56, 0.2], [0.11, 0.82, 0.56], 0.011],
      // Crash bars.
      [[0.145, 0.74, -0.43], [0.265, 0.69, -0.35], 0.012],
      [[0.265, 0.69, -0.35], [0.27, 0.48, -0.24], 0.012],
      [[0.27, 0.48, -0.24], [0.215, 0.43, -0.02], 0.012],
      [[0.215, 0.43, -0.02], [0.14, 0.52, -0.02], 0.011],
      [[0.265, 0.69, -0.35], [0.225, 0.73, -0.06], 0.011],
      [[0.225, 0.73, -0.06], [0.15, 0.68, 0.04], 0.011],
    ]);
  },
  caisse: (o) => {
    const { F, G } = o, { corps, accent } = G.C;
    brasPlein(o, MOULE, 0.45, 0.118);
    // Tour verticale de rallye avec phares SUPERPOSÉS (signature du modèle 2009).
    const T = o.surface([[0, 0.94, -0.78], [0, 1.1, -0.76], [0, 1.24, -0.72], [0.09, 0.95, -0.74], [0.1, 1.1, -0.72], [0.085, 1.23, -0.685], [0.15, 1.0, -0.64], [0.15, 1.14, -0.61]], "z", -1);
    o.sym(() => {
      o.peau(BLANC, [[0, 0.935], [0.085, 0.94], [0.138, 0.99], [0.142, 1.14], [0.105, 1.235], [0, 1.245]], T, { ep: 0.06 });
      o.peau(NOIRVERNIS, [[0, 0.955], [0.068, 0.96], [0.088, 1.01], [0.088, 1.17], [0.064, 1.215], [0, 1.22]], T, { d: 0.005 });
      // Deux optiques empilées verticalement (croisement en haut, route en bas).
      for (const [y0, y1] of [[0.975, 1.068], [1.092, 1.19]]) {
        o.peau(JOUR, [[0, y0], [0.06, y0 + 0.004], [0.066, (y0 + y1) / 2], [0.056, y1 - 0.004], [0, y1]], T, { d: 0.009 });
        o.peau(OPTIQUE, [[0, y0 + 0.009], [0.05, y0 + 0.012], [0.055, (y0 + y1) / 2], [0.046, y1 - 0.012], [0, y1 - 0.009]], T, { d: 0.013 });
      }
      o.peau(corps, [[0.095, 0.96], [0.135, 0.99], [0.138, 1.08], [0.1, 1.06]], T, { d: 0.004 });
      // Clignotants avant posés sur les joues de carénage.
      o.clignotant([0.155, 1.0, -0.58], [0.225, 1.005, -0.58]);
      F.de(NOIR).barre([0.06, 0.98, -0.62], [0.05, 0.95, -0.49], 0.012, 0.012, 8).barre([0.06, 1.15, -0.62], [0.05, 1.0, -0.5], 0.01, 0.01, 6);
    });
    // Bulle haute de rallye effilée et strictement en avant du compteur (vue casque dégagée).
    bulle(o, CLAIR, [
      [1.22, -0.735, 0.088, 0.04],
      [1.31, -0.695, 0.118, 0.052],
      [1.4, -0.648, 0.112, 0.05],
      [1.475, -0.612, 0.088, 0.036],
    ]);
    // Tablette noire reliant la tour de rallye au pied du compteur fixe.
    tablette(o, [[1.12, -0.72, 0.11], [1.02, -0.62, 0.15], [0.95, -0.49, 0.16]]);
    // Grand réservoir de rallye (22 L) : dessus plat <= 1.07 (dans RESERVOIR_MAX.trail = 0.20), flancs profonds à double poche.
    o.corps(corps, {
      haut: [[-0.46, 1.01], [-0.34, 1.055], [-0.2, 1.068], [-0.06, 1.048], [0.06, 0.995], [0.16, 0.935]],
      bas: [[-0.46, 0.88], [-0.28, 0.72], [-0.08, 0.71], [0.16, 0.8]],
      large: [[-0.46, 0.13], [-0.32, 0.22], [-0.14, 0.235], [0.02, 0.19], [0.16, 0.11]],
      e: 3.3, wb: 0.78, wt: 0.6, ym: 0.48,
    });
    o.bouchon(1.07, -0.2, 0.0);
    fond(o, [[-0.42, 0.9], [0.04, 0.9], [0.16, 0.82], [-0.02, 0.72], [-0.34, 0.7]], 0.21);
    const S = o.surface([
      [0.14, 1.15, -0.64], [0.155, 1.0, -0.64], [0.22, 0.92, -0.42], [0.245, 0.82, -0.3],
      [0.24, 0.62, -0.34], [0.225, 0.54, -0.22], [0.21, 0.66, -0.02], [0.175, 0.82, 0.08],
      [0.14, 0.86, 0.3], [0.125, 0.91, 0.62], [0.095, 0.95, 0.88],
    ]);
    // Flanc carénage/réservoir massif d'un seul tenant descendant bas sur les côtés du moteur.
    o.sym(() => {
      o.peau(corps, [[-0.66, 1.0], [-0.61, 1.17], [-0.46, 1.07], [-0.3, 1.02], [-0.12, 0.96], [-0.02, 0.84], [-0.04, 0.62], [-0.16, 0.49], [-0.32, 0.48], [-0.42, 0.62], [-0.52, 0.82]], S, { ep: 0.026, pas: 0.11 });
      // Bande rallye blanche et trait orange agressif.
      o.peau(BLANC, [[-0.58, 0.96], [-0.34, 0.99], [-0.15, 0.92], [-0.09, 0.76], [-0.25, 0.6], [-0.38, 0.67], [-0.49, 0.85]], S, { d: 0.004, pas: 0.12 });
      o.peau(ORANGE_MAT, [[-0.47, 0.89], [-0.23, 0.88], [-0.14, 0.76], [-0.28, 0.65], [-0.41, 0.76]], S, { d: 0.006, pas: 0.12 });
      o.peau(NOIR, [[-0.41, 0.6], [-0.31, 0.53], [-0.18, 0.54], [-0.23, 0.63]], S, { d: -0.006, ep: 0.014, pas: 0.12 });
      // Joue arrière.
      o.peau(corps, [[0.2, 0.82], [0.36, 0.88], [0.62, 0.925], [0.89, 0.975], [0.84, 0.915], [0.64, 0.86], [0.34, 0.79]], S, { ep: 0.022, pas: 0.12 });
      o.peau(accent, [[0.42, 0.84], [0.66, 0.895], [0.78, 0.925], [0.68, 0.88], [0.46, 0.825]], S, { d: 0.003, pas: 0.12 });
    });
    // Longue selle plate de rallye d'un seul tenant.
    o.assise([
      [0.02, 0.9, 0.975, 0.068, 3],
      [0.12, 0.84, 0.935, 0.11, 3.2, 0.85],
      [0.26, 0.825, 0.912, 0.132, 3.4, 0.85],
      [0.44, 0.835, 0.918, 0.142, 3.6, 0.85],
      [0.62, 0.865, 0.94, 0.132, 3.6, 0.85],
      [0.78, 0.905, 0.96, 0.105, 3.4],
      [0.86, 0.925, 0.965, 0.075, 3],
    ]);
    F.de(NOIRMAT).coque([[0.08, 0.78, 0.86, 0.105, 4], [0.46, 0.8, 0.87, 0.11, 4], [0.76, 0.875, 0.92, 0.085, 4], [0.92, 0.93, 0.96, 0.055, 4]], { n: 14, sub: 2 });
    // Sabot moteur en aluminium compact collé sous le V-twin.
    F.de(ALU_SABOT).coque([[-0.32, 0.27, 0.34, 0.09, 4], [-0.24, 0.23, 0.32, 0.145, 4, 0.7], [-0.08, 0.22, 0.29, 0.155, 4, 0.7], [0.12, 0.24, 0.29, 0.11, 4]], { n: 12, sub: 1 });
    // Porte-bagages arrière en aluminium + poignées.
    F.de(ARGENT).galet([0.21, 0.016, 0.18], [0, 0.975, 0.94], [-0.08, 0, 0], 0.006, 1);
    F.de(FEU).galet([0.09, 0.03, 0.032], [0, 0.945, 0.93], [0.22, 0, 0], 0.01, 2);
    o.supportPlaque([0, 0.91, 0.81], [0, 0.78, 1.02]);
    return { stop: [0, 0.948, 0.946], stopTaille: [0.08, 0.024, 0.014] };
  },
};

export const KARWENDEL: Record<string, PortraitMoto> = { loup1290: LOUP1290, renard390: RENARD390, gipfel990: GIPFEL990 };
