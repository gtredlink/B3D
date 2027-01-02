// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Première et dernière générations du roadster bicylindre à 270° : l'écu de 2014 à platines claires, le museau à deux projecteurs et la fourche inversée de 2025. Les deux autres sont dans `nus2000.ts`. */
import { ACIER, ALU, CHROME, NOIRMAT, PLASTIQUE, anodise, matiere, type P3 } from "../motoFormes.ts";
import type { OutilsMoto, P2, PortraitMoto } from "../motoPortraits.ts";
import { ARGENT, GRAPHITE, GRIS, JOUR, NOIRVERNIS, OPTIQUE, TROU, bloc, brasPlein, collecteurs, fond, gardeBoueCourt, nez, radiateur, repere } from "./commun.ts";
import { MESANGE, clignos, phareFacettes, selleMesange } from "./nus2000.ts";

const NOIR = matiere(0x17181b, 0.65, 0.2), GRAINE = matiere(0x2a2c30, 0.7, 0.2), SOMBRE = matiere(0x1d1f23, 0.55, 0.25), INOX = matiere(0x8f8678, 0.3, 0.95), BROSSE = matiere(0xb3b4b4, 0.3, 0.92), BRAS = matiere(0x1c1d21, 0.5, 0.35);
const miroir = (l: readonly P2[]): P2[] => [...l, ...l.slice(1, -1).reverse().map(([x, y]): P2 => [-x, y])];

/** 2014 : phare en écu sous un petit sourcil, flancs de réservoir grenés, tubes clairs devant le radiateur, platines et carters clairs, compteur à fond gris-vert. */
const MESANGE14: PortraitMoto = {
  ...MESANGE,
  reglage: (G) => {
    MESANGE.reglage!(G); G.C.fourche = CHROME;
    G.teintes = { ...G.teintes, platine: ARGENT, fourreau: NOIRMAT, frette: GRAPHITE, bras: BRAS };
  },
  gardeBoue: (o) => gardeBoueCourt(o, o.G.C.corps, 0.55, 0.9, 0.12, 0.5),
  moteur: (o) => {
    radiateur(o, 0.56, -0.35, 0.3, 0.25);
    return bloc(o, { y: 0.37, z: -0.08, n: 2, incl: 0.45, larg: 0.3, carter: matiere(0x2b2c30, 0.5, 0.5), culasse: SOMBRE, couvercles: matiere(0x5a4a40, 0.36, 0.75), droite: [-0.03, 0.12, 0.1], gauche: [-0.04, 0.08, 0.09] });
  },
  echappement: (o, p) => {
    collecteurs(o, p, { z0: -0.32, yb: 0.19, zc: 0.0, m: INOX });
    o.F.de(matiere(0x55524d, 0.45, 0.8)).coque([[-0.04, 0.15, 0.25, 0.09, 3], [0.1, 0.14, 0.27, 0.12, 3.4], [0.22, 0.17, 0.28, 0.1, 3]], { n: 16, sub: 2 });
    o.silencieux([0.08, 0.215, 0.17], [0.15, 0.3, 0.42], 0.046, 0.055, BROSSE, { ex: 0.85, bout: NOIRMAT });
  },
  tete: (o) => repere(o, "colonne", () => {
    const { F, G } = o, { corps } = G.C;
    const S = nez(o, [[0, 0.7, -0.588], [0, 0.74, -0.612], [0, 0.8, -0.634], [0, 0.87, -0.624], [0, 0.92, -0.59], [0, 0.96, -0.54], [0.06, 0.74, -0.596], [0.06, 0.8, -0.62], [0.06, 0.88, -0.607], [0.06, 0.94, -0.555], [0.105, 0.77, -0.55], [0.11, 0.84, -0.565], [0.105, 0.91, -0.54], [0.125, 0.84, -0.53]]);
    // Écu : large en haut, flancs droits, pointe arrondie en bas.
    const haut: P2[] = [[0, 0.908], [0.03, 0.907], [0.062, 0.9], [0.084, 0.884], [0.096, 0.858]], bas: P2[] = [[0, 0.742], [0.026, 0.745], [0.05, 0.761], [0.076, 0.795], [0.096, 0.836]];
    const tour = miroir([...bas, ...haut.slice().reverse()]);
    const demi: P2[] = [[0, 0.722], [0.032, 0.726], [0.064, 0.746], [0.094, 0.785], [0.112, 0.835], [0.114, 0.875], [0.1, 0.915], [0.068, 0.934], [0, 0.94]];
    o.peau(NOIR, miroir(demi), S, { ep: 0.012, pas: 0.04, trous: [tour] });
    F.de(NOIRVERNIS).voile([...tour, tour[0]].map(([x, y]) => [[x, y, S.h(x, y) - 0.001], [x * 0.985, y, S.h(x, y) + 0.016]] as P3[]), { sub: 1, subV: 1 });
    phareFacettes(o, S, haut, bas, [0, 0.818], 0.034);
    o.sym(() => {
      // Coque du phare, peinte, qui s'arrondit vers les tubes.
      F.de(corps).voile([demi.slice(1, 8).map(([x, y]): P3 => [x, y, S.h(x, y) + 0.002]), ([[0.03, 0.748, -0.5], [0.06, 0.768, -0.49], [0.086, 0.8, -0.48], [0.102, 0.84, -0.475], [0.104, 0.875, -0.47], [0.092, 0.91, -0.465], [0.062, 0.93, -0.46]] as P3[])], { sub: 1, subV: 2 });
      F.de(PLASTIQUE).barre([G.xT, 0.87, -0.49], [0.1, 0.87, -0.52], 0.012, 0.012, 8);
      F.de(PLASTIQUE).barre([G.xT, 0.78, -0.45], [0.07, 0.775, -0.51], 0.009, 0.009, 8);
    });
    // Petit sourcil noir qui monte sous le compteur.
    F.de(NOIR).voile([[[-0.07, 0.926, -0.585], [0, 0.936, -0.595], [0.07, 0.926, -0.585]], [[-0.07, 0.965, -0.53], [0, 0.975, -0.54], [0.07, 0.965, -0.53]], [[-0.064, 0.974, -0.502], [0, 0.980, -0.510], [0.064, 0.974, -0.502]]], { sub: 2, subV: 2 });
    clignos(o, G.xT + 0.012, 0.82, -0.52);
  }),
  caisse: (o) => {
    const { F, G } = o, { corps } = G.C;
    brasPlein(o, BRAS, 0.45);
    o.corps(corps, { haut: [[-0.36, 0.9], [-0.27, 0.968], [-0.13, 1.0], [-0.01, 0.975], [0.1, 0.915], [0.2, 0.825]], bas: [[-0.36, 0.85], [-0.2, 0.83], [-0.05, 0.79], [0.08, 0.74], [0.2, 0.75]], large: [[-0.36, 0.085], [-0.24, 0.158], [-0.1, 0.172], [0.04, 0.135], [0.2, 0.082]], e: 3.2, wb: 0.72, wt: 0.55, ym: 0.45 });
    // Dessus grené autour du bouchon.
    F.de(GRAINE).voile([[[-0.05, 0.94, -0.355], [0, 0.95, -0.355], [0.05, 0.94, -0.355]], [[-0.066, 0.982, -0.26], [0, 0.994, -0.26], [0.066, 0.982, -0.26]], [[-0.06, 1.003, -0.16], [0, 1.011, -0.16], [0.06, 1.003, -0.16]], [[-0.035, 1.0, -0.05], [0, 1.003, -0.05], [0.035, 1.0, -0.05]]], { sub: 2 });
    o.bouchon(1.008, -0.14, 0.1);
    fond(o, [[-0.36, 0.86], [-0.02, 0.8], [0.12, 0.72], [-0.1, 0.66], [-0.34, 0.7]], 0.15);
    const S = o.surface([[0.165, 0.72, -0.46], [0.196, 0.8, -0.39], [0.2, 0.87, -0.3], [0.196, 0.89, -0.15], [0.19, 0.78, -0.2], [0.17, 0.88, 0.0], [0.16, 0.78, 0.02], [0.138, 0.76, 0.1]]);
    o.sym(() => {
      // Flanc grené en aile, liseré de couleur à sa pointe, ouïe triangulaire noire.
      o.peau(GRAINE, [[-0.47, 0.765], [-0.43, 0.845], [-0.35, 0.885], [-0.17, 0.9], [-0.05, 0.9], [0.06, 0.835], [0.1, 0.78], [0.06, 0.73], [-0.09, 0.765], [-0.24, 0.765], [-0.36, 0.735]], S, { ep: 0.032, pas: 0.06 });
      o.peau(corps, [[-0.462, 0.775], [-0.425, 0.84], [-0.35, 0.876], [-0.2, 0.892], [-0.33, 0.845], [-0.385, 0.79]], S, { d: 0.006, ep: 0.01 });
      o.peau(TROU, [[-0.35, 0.805], [-0.235, 0.84], [-0.25, 0.785]], S, { d: 0.005 });
      F.de(CHROME).tour([[0, 0.022], [0.004, 0.021], [0.005, 0.016]], { seg: 18, p: [S.h(-0.15, 0.838) - 0.001, 0.838, -0.15] });
      F.de(NOIRVERNIS).tour([[0.003, 0.016], [0.004, 0]], { seg: 14, p: [S.h(-0.15, 0.838) - 0.001, 0.838, -0.15] });
      // Tube clair qui descend de la colonne au radiateur.
      F.de(ARGENT).tube([[0.14, 0.76, -0.4], [0.168, 0.7, -0.33], [0.172, 0.62, -0.24]], 0.012, { n: 8, sub: 3 });
      const R = o.surface([[0.165, 0.67, -0.41], [0.172, 0.6, -0.4], [0.165, 0.46, -0.35], [0.178, 0.66, -0.3], [0.178, 0.5, -0.29]]);
      o.peau(NOIR, [[-0.41, 0.66], [-0.34, 0.67], [-0.285, 0.56], [-0.3, 0.47], [-0.34, 0.465], [-0.415, 0.6]], R, { ep: 0.02 });
      // Cache clair au-dessus de la platine : l'arrière du cadre se voit de loin.
      F.de(ALU).plaque([[0.1, 0.56], [0.175, 0.57], [0.215, 0.44], [0.2, 0.32], [0.15, 0.31], [0.11, 0.42]], 0.158, 0.012, 0.004);
      const C = o.surface([[0.12, 0.66, 0.05], [0.14, 0.73, 0.2], [0.11, 0.72, 0.4], [0.09, 0.78, 0.5]]);
      o.peau(NOIR, [[0.0, 0.74], [0.14, 0.77], [0.42, 0.79], [0.55, 0.77], [0.34, 0.69], [0.2, 0.6], [0.08, 0.63]], C, { ep: 0.02 });
    });
    selleMesange(o, NOIR);
    return { stop: [0, 0.92, 0.925], stopTaille: [0.08, 0.035, 0.02] };
  },
};

/** 2025 : museau court à deux projecteurs et fentes de jour, fourche inversée noire, long garde-boue et coque peints, grands flancs noirs, écran couleur. */
const reglage25 = (G: OutilsMoto["G"]) => {
  MESANGE.reglage!(G); G.inv = true; G.C.fourche = anodise(0x16171a); G.dessinJante = { n: 5, forme: "double", l: 0.01, y: 0.42 };
  G.teintes = { ...G.teintes, frette: matiere(0x16171a, 0.4, 0.5), fourreau: matiere(0x1a1b1f, 0.4, 0.5), platine: matiere(0x1b1c20, 0.5, 0.4), couronne: GRIS };
};
const MESANGE25: PortraitMoto = {
  ...MESANGE,
  reglage: reglage25,
  gardeBoue: (o) => gardeBoueCourt(o, o.G.C.corps, 0.6, 0.95, 0.2, 0.42),
  moteur: (o) => {
    radiateur(o, 0.56, -0.35, 0.3, 0.25);
    return bloc(o, { y: 0.37, z: -0.08, n: 2, incl: 0.45, larg: 0.3, carter: matiere(0x242529, 0.5, 0.5), culasse: SOMBRE, couvercles: matiere(0x34363b, 0.4, 0.7), droite: [-0.03, 0.12, 0.1], gauche: [-0.04, 0.08, 0.09] });
  },
  echappement: (o, p) => {
    collecteurs(o, p, { z0: -0.32, yb: 0.19, zc: 0.0, m: INOX });
    o.F.de(matiere(0x77726a, 0.38, 0.88)).coque([[-0.16, 0.16, 0.22, 0.05, 2.4], [-0.04, 0.15, 0.245, 0.085, 3], [0.1, 0.145, 0.265, 0.11, 3.2], [0.22, 0.17, 0.28, 0.095, 3]], { n: 16, sub: 2 });
    // Pare-chaleur brossé devant le bloc, à droite.
    o.F.de(BROSSE).plaque([[-0.3, 0.4], [-0.25, 0.42], [-0.225, 0.39], [-0.215, 0.235], [-0.265, 0.225], [-0.29, 0.27]], 0.13, 0.012, 0.005);
    o.silencieux([0.085, 0.215, 0.17], [0.155, 0.3, 0.43], 0.048, 0.056, BROSSE, { ex: 0.9, bout: BROSSE });
  },
  tete: (o) => repere(o, "colonne", () => {
    const { F, G } = o, { corps } = G.C;
    const S = nez(o, [[0, 0.745, -0.57], [0, 0.785, -0.605], [0, 0.84, -0.632], [0, 0.9, -0.628], [0, 0.945, -0.59], [0, 0.975, -0.54], [0.05, 0.79, -0.592], [0.05, 0.85, -0.618], [0.05, 0.91, -0.61], [0.05, 0.955, -0.56], [0.1, 0.8, -0.55], [0.105, 0.86, -0.566], [0.1, 0.925, -0.55], [0.135, 0.85, -0.5], [0.13, 0.91, -0.495]]);
    const demi: P2[] = [[0, 0.772], [0.045, 0.782], [0.095, 0.813], [0.142, 0.848], [0.143, 0.885], [0.122, 0.922], [0.09, 0.95], [0.03, 0.961], [0, 0.961]];
    // Une visière étroite en haut, d'un projecteur à l'autre ; une longue fente de jour de chaque côté en bas ; menton noir.
    const demiVisiere: P2[] = [[0, 0.908], [0.03, 0.902], [0.078, 0.9], [0.096, 0.918], [0.082, 0.937], [0.03, 0.94], [0, 0.934]], visiere = miroir(demiVisiere);
    const fente: P2[] = [[0.026, 0.806], [0.034, 0.828], [0.125, 0.876], [0.134, 0.862], [0.1, 0.832]], gauche = (l: P2[]): P2[] => l.map(([x, y]): P2 => [-x, y]).reverse();
    o.peau(corps, miroir(demi), S, { ep: 0.014, pas: 0.035, trous: [visiere, fente, gauche(fente)] });
    o.peau(NOIRVERNIS, visiere, S, { d: -0.016, ep: -0.016, pas: 0.05 });
    o.peau(NOIR, miroir([[0, 0.773], [0.045, 0.783], [0.088, 0.81], [0.03, 0.799], [0.014, 0.818], [0, 0.82]]), S, { d: 0.003, pas: 0.04 });
    o.sym(() => {
      o.peau(NOIRVERNIS, fente, S, { d: -0.012, ep: -0.012, pas: 0.05 });
      const c: P3 = [0.062, 0.919, S.h(0.062, 0.919) + 0.013]; F.de(OPTIQUE).tour([[-0.002, 0.0135], [0.005, 0.01], [0.007, 0]], { seg: 16, p: c, rot: [0, Math.PI / 2, 0] });
      F.de(GRIS).tour([[-0.004, 0.0165], [0.002, 0.016], [0.003, 0.0135]], { seg: 16, p: c, rot: [0, Math.PI / 2, 0] });
      o.peau(JOUR, [[0.036, 0.814], [0.041, 0.824], [0.123, 0.868], [0.126, 0.862]], S, { d: -0.004, pas: 0.03 });
      F.de(NOIR).voile([demi.slice(1, 8).map(([x, y]): P3 => [x, y, S.h(x, y) + 0.002]), ([[0.04, 0.8, -0.47], [0.09, 0.82, -0.46], [0.12, 0.85, -0.44], [0.124, 0.885, -0.43], [0.108, 0.925, -0.43], [0.075, 0.945, -0.44], [0.03, 0.955, -0.45]] as P3[])], { sub: 1, subV: 2 });
      F.de(PLASTIQUE).barre([G.xT, 0.87, -0.48], [0.1, 0.87, -0.52], 0.012, 0.012, 8);
      F.de(PLASTIQUE).barre([G.xT, 0.8, -0.45], [0.08, 0.81, -0.52], 0.009, 0.009, 8);
    });
    // Visière noire sous l'écran.
    F.de(NOIR).voile([[[-0.05, 0.955, -0.57], [0, 0.96, -0.58], [0.05, 0.955, -0.57]], [[-0.07, 0.976, -0.525], [0, 0.982, -0.535], [0.07, 0.976, -0.525]], [[-0.062, 0.988, -0.475], [0, 0.992, -0.48], [0.062, 0.988, -0.475]]], { sub: 2, subV: 2 });
  }),
  caisse: (o) => {
    const { F, G } = o, { corps } = G.C;
    brasPlein(o, BRAS, 0.45);
    // Réservoir haut à flancs peints francs, arête qui file vers la selle.
    o.corps(corps, { haut: [[-0.37, 0.915], [-0.28, 0.985], [-0.13, 1.008], [-0.01, 0.985], [0.1, 0.925], [0.2, 0.825]], bas: [[-0.37, 0.86], [-0.2, 0.83], [-0.05, 0.78], [0.08, 0.735], [0.2, 0.75]], large: [[-0.37, 0.095], [-0.25, 0.168], [-0.1, 0.18], [0.04, 0.145], [0.2, 0.085]], e: 3.8, wb: 0.75, wt: 0.6, ym: 0.45 });
    F.de(NOIR).voile([[[-0.04, 0.945, -0.365], [0, 0.955, -0.365], [0.04, 0.945, -0.365]], [[-0.055, 0.992, -0.27], [0, 1.004, -0.27], [0.055, 0.992, -0.27]], [[-0.05, 1.008, -0.17], [0, 1.015, -0.17], [0.05, 1.008, -0.17]]], { sub: 2 });
    o.bouchon(1.01, -0.1, 0.05);
    fond(o, [[-0.36, 0.86], [-0.02, 0.8], [0.12, 0.72], [-0.1, 0.66], [-0.34, 0.7]], 0.15);
    const S = o.surface([[0.175, 0.72, -0.44], [0.205, 0.8, -0.38], [0.208, 0.87, -0.28], [0.204, 0.88, -0.15], [0.196, 0.78, -0.2], [0.18, 0.86, -0.03], [0.165, 0.76, 0.0]]);
    o.sym(() => {
      // Grand flanc noir à cinq côtés, emblème au centre, filet clair au-dessus.
      o.peau(GRAINE, [[-0.445, 0.79], [-0.395, 0.868], [-0.2, 0.893], [-0.1, 0.872], [-0.045, 0.8], [-0.1, 0.762], [-0.3, 0.735], [-0.4, 0.742]], S, { ep: 0.034, pas: 0.06 });
      o.peau(G.C.jante, [[-0.33, 0.895], [-0.19, 0.914], [-0.175, 0.907], [-0.32, 0.888]], S, { d: 0.006 });
      F.de(CHROME).tour([[0, 0.024], [0.004, 0.023], [0.005, 0.018]], { seg: 18, p: [S.h(-0.25, 0.815) - 0.001, 0.815, -0.25] });
      F.de(NOIRVERNIS).tour([[0.003, 0.018], [0.004, 0]], { seg: 14, p: [S.h(-0.25, 0.815) - 0.001, 0.815, -0.25] });
      // Cache de radiateur qui porte le clignotant.
      const R = o.surface([[0.168, 0.7, -0.41], [0.178, 0.6, -0.4], [0.168, 0.46, -0.35], [0.186, 0.68, -0.28], [0.182, 0.5, -0.28]]);
      o.peau(GRAINE, [[-0.415, 0.67], [-0.39, 0.705], [-0.265, 0.7], [-0.25, 0.655], [-0.285, 0.47], [-0.33, 0.455], [-0.42, 0.61]], R, { ep: 0.024 });
      for (const [z, y] of [[-0.33, 0.635], [-0.318, 0.51]] as const) F.de(TROU).barre([0.172, y, z], [0.182, y, z], 0.01, 0.01, 10);
      const C = o.surface([[0.12, 0.66, 0.05], [0.14, 0.73, 0.2], [0.11, 0.72, 0.4], [0.09, 0.78, 0.5]]);
      o.peau(NOIR, [[0.0, 0.74], [0.14, 0.77], [0.42, 0.79], [0.5, 0.77], [0.34, 0.69], [0.2, 0.6], [0.08, 0.63]], C, { ep: 0.02 });
      F.de(NOIRMAT).plaque([[0.1, 0.56], [0.17, 0.57], [0.2, 0.44], [0.19, 0.33], [0.15, 0.32], [0.115, 0.42]], 0.158, 0.012, 0.004);
      F.de(ACIER).barre([0.165, 0.38, 0.17], [0.17, 0.38, 0.17], 0.014, 0.014, 10);
    });
    clignos(o, 0.18, 0.69, -0.315);
    selleMesange(o, corps);
    return { stop: [0, 0.925, 0.925], stopTaille: [0.1, 0.035, 0.02] };
  },
};

export const MESANGES: Record<string, PortraitMoto> = { mesange_mt14: MESANGE14, mesange_mt25: MESANGE25, mesange_mt25a: { ...MESANGE25, reglage: (G) => { reglage25(G); G.robotisee = true; } } };
