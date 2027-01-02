// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Trois roadsters moyens que leur silhouette commune confondait : le bicylindre à treillis et masque ramassé, le quatre-cylindres à pot haut, le quatre-cylindres air-huile à berceau rouge. */
import { ACIER, ALU, CHROME, NOIRMAT, PLASTIQUE, anodise, matiere, type Matiere, type P3 } from "../motoFormes.ts";
import type { OutilsMoto, P2, PortraitMoto, Surface } from "../motoPortraits.ts";
import { ARGENT, GRAPHITE, GRIS, MOULE, NOIRVERNIS, OPTIQUE, TROU, bloc, brasPlein, collecteurs, fond, gardeBoueCourt, nez, radiateur, repere } from "./commun.ts";

const SOMBRE = matiere(0x1d1f23, 0.55, 0.25), NOIR = matiere(0x17181b, 0.65, 0.2), FUME = matiere(0x20252c, 0.05), ALUMOTEUR = matiere(0x9a9ea5, 0.36, 0.8), AILE = matiere(0x464a52, 0.42, 0.45, 0.6), INOX = matiere(0x8f7f6c, 0.3, 0.95);
export const clignos = (o: OutilsMoto, x: number, y: number, z: number) => o.sym(() => o.clignotant([x, y, z], [x + 0.085, y + 0.004, z - 0.004]));

/** Selle à deux étages et pointe haute, communes aux deux générations. */
export function selleMesange(o: OutilsMoto, coque = o.G.C.corps) {
  // Selle en deux étages : assise basse du pilote, marche, petit coussin passager.
  o.assise([[0.06, 0.78, 0.845, 0.07, 3], [0.14, 0.755, 0.805, 0.115, 3.4, 0.85], [0.3, 0.755, 0.805, 0.14, 3.6, 0.85], [0.44, 0.775, 0.835, 0.125, 3.4], [0.52, 0.8, 0.875, 0.095, 3.2]]);
  o.assise([[0.52, 0.85, 0.9, 0.09, 3], [0.6, 0.87, 0.945, 0.11, 3.4], [0.74, 0.9, 0.965, 0.085, 3.2], [0.82, 0.92, 0.965, 0.05, 3]]);
  o.corps(coque, { haut: [[0.4, 0.8], [0.56, 0.875], [0.72, 0.92], [0.86, 0.945], [0.93, 0.945]], bas: [[0.4, 0.74], [0.56, 0.76], [0.72, 0.83], [0.86, 0.9], [0.93, 0.92]], large: [[0.4, 0.1], [0.56, 0.12], [0.72, 0.095], [0.86, 0.06], [0.93, 0.03]], e: 3, wb: 0.6, wt: 0.75 });
  o.supportPlaque([0, 0.86, 0.74], [0, 0.7, 1.0]);
}

/** Bicylindre calé à 270° : masque anguleux bas, ailes latérales qui débordent le radiateur, réservoir bossu, selle à deux étages, pointe haute, pot ventral. */
export const MESANGE: PortraitMoto = {
  reglage: (G) => {
    G.dessinJante = { n: 5, forme: "double", l: 0.011, y: 0.3 }; G.zQ = 0.88; G.hQ = 0.945; G.C.fourche = anodise(0x1c1d22); G.C.cadre = matiere(0x202226, 0.5, 0.35);
    G.teintes = { frette: GRAPHITE, etrier: matiere(0x24262a, 0.4, 0.5), bras: matiere(0x1c1d21, 0.5, 0.35), couronne: GRIS, platine: GRAPHITE, fourreau: NOIRMAT };
  },
  gardeBoue: (o) => gardeBoueCourt(o, NOIR, 0.55, 0.95, 0.14, 0.45),
  moteur: (o) => {
    radiateur(o, 0.56, -0.35, 0.3, 0.25);
    return bloc(o, { y: 0.37, z: -0.08, n: 2, incl: 0.45, larg: 0.3, carter: matiere(0x33353b, 0.45, 0.6), culasse: SOMBRE, couvercles: matiere(0x5b5f68, 0.36, 0.8), droite: [-0.03, 0.12, 0.1], gauche: [-0.04, 0.08, 0.09] });
  },
  echappement: (o, p) => {
    collecteurs(o, p, { z0: -0.32, yb: 0.19, zc: 0.0, m: INOX });
    // Catalyseur sous le moteur et sortie courte, à droite, devant la roue arrière.
    o.F.de(SOMBRE).coque([[-0.04, 0.15, 0.25, 0.09, 3], [0.1, 0.14, 0.27, 0.12, 3.4], [0.22, 0.17, 0.28, 0.1, 3]], { n: 16, sub: 2 });
    o.silencieux([0.08, 0.215, 0.17], [0.15, 0.3, 0.42], 0.046, 0.055, matiere(0x8b8e95, 0.32, 0.9), { ex: 0.85, bout: NOIRMAT });
  },
  boucle: true,
  tete: (o) => repere(o, "colonne", () => {
    const { F, V, G } = o, { corps } = G.C, S = o.surface([[0, 0.79, -0.645], [0, 0.87, -0.665], [0, 0.95, -0.61], [0.05, 0.81, -0.63], [0.05, 0.9, -0.64], [0.1, 0.84, -0.585], [0.1, 0.93, -0.565]], "z", -1);
    o.sym(() => {
      o.peau(NOIR, [[0, 0.775], [0.05, 0.785], [0.1, 0.84], [0.11, 0.925], [0.07, 0.965], [0, 0.97]], S, { ep: 0.03 });
      o.peau(OPTIQUE, [[0, 0.822], [0.038, 0.835], [0.05, 0.885], [0.03, 0.908], [0, 0.912]], S, { d: 0.007, pas: 0.025 });
      // Deux veilleuses en amande au-dessus de l'optique.
      o.peau(matiere(0xf4f8ff, 0.3, 0, 0, 2.6), [[0.05, 0.93], [0.09, 0.945], [0.086, 0.93], [0.056, 0.915]], S, { d: 0.006 });
      F.de(NOIR).voile([[[0.11, 0.925, -0.565], [0.1, 0.84, -0.585], [0.06, 0.785, -0.62]], [[0.1, 0.94, -0.47], [0.095, 0.87, -0.48], [0.06, 0.81, -0.5]]], { sub: 2 });
      F.de(PLASTIQUE).barre([G.xT, 0.88, -0.5], [0.085, 0.89, -0.57], 0.01, 0.01, 8);
    });
    V.de(FUME).voile([[[-0.075, 0.975, -0.585], [0, 0.985, -0.6], [0.075, 0.975, -0.585]], [[-0.055, 1.035, -0.52], [0, 1.045, -0.535], [0.055, 1.035, -0.52]]], { sub: 3 });
    F.de(corps).voile([[[-0.07, 0.962, -0.585], [0, 0.972, -0.6], [0.07, 0.962, -0.585]], [[-0.095, 0.97, -0.49], [0, 0.99, -0.49], [0.095, 0.97, -0.49]]], { sub: 2 });
    clignos(o, G.xT + 0.012, 0.79, -0.53);
  }),
  caisse: (o) => {
    const { F, G } = o, { corps } = G.C;
    brasPlein(o, matiere(0x1c1d21, 0.5, 0.35), 0.45);
    // Réservoir : bosse haute, qui plonge sous la selle.
    o.corps(corps, { haut: [[-0.36, 0.92], [-0.26, 0.99], [-0.14, 1.015], [-0.02, 0.985], [0.1, 0.92], [0.2, 0.83]], bas: [[-0.36, 0.86], [-0.2, 0.84], [-0.05, 0.79], [0.08, 0.74], [0.2, 0.75]], large: [[-0.36, 0.08], [-0.24, 0.16], [-0.1, 0.17], [0.04, 0.13], [0.2, 0.08]], e: 3.2, wb: 0.7, wt: 0.55, ym: 0.45 });
    o.bouchon(1.005, -0.14, 0.12);
    fond(o, [[-0.36, 0.86], [-0.02, 0.8], [0.12, 0.72], [-0.1, 0.66], [-0.34, 0.7]], 0.15);
    // Écopes : la grande aile qui déborde en avant du réservoir, sa pointe de couleur et l'ouïe claire.
    const S = o.surface([[0.165, 0.73, -0.47], [0.19, 0.86, -0.38], [0.2, 0.9, -0.18], [0.185, 0.76, -0.25], [0.16, 0.9, 0.0], [0.135, 0.76, 0.08]]);
    o.sym(() => {
      o.peau(AILE, [[-0.49, 0.71], [-0.42, 0.845], [-0.33, 0.895], [-0.14, 0.915], [-0.02, 0.89], [0.1, 0.785], [0.0, 0.735], [-0.18, 0.755], [-0.3, 0.705], [-0.4, 0.69]], S, { ep: 0.03 });
      o.peau(corps, [[-0.36, 0.885], [-0.17, 0.945], [0.0, 0.915], [0.06, 0.855], [-0.05, 0.875], [-0.18, 0.905]], S, { d: 0.006, ep: 0.012 });
      o.peau(ARGENT, [[-0.425, 0.735], [-0.385, 0.815], [-0.335, 0.83], [-0.375, 0.75]], S, { d: 0.005 });
      // Cache sous la selle et boucle arrière, noirs.
      const C = o.surface([[0.12, 0.66, 0.05], [0.14, 0.73, 0.2], [0.11, 0.72, 0.4], [0.09, 0.78, 0.5]]);
      o.peau(NOIR, [[0.0, 0.74], [0.14, 0.77], [0.42, 0.79], [0.55, 0.77], [0.34, 0.69], [0.2, 0.6], [0.08, 0.63]], C, { ep: 0.02 });
    });
    selleMesange(o);
    return { stop: [0, 0.925, 0.925], stopTaille: [0.08, 0.03, 0.02] };
  },
};

/** Quatre-cylindres de 600 à pot haut : réservoir rond, selle d'une pièce qui remonte, coque courte, gros silencieux brossé sous la coque à droite, phare rond. */
const GUEPIER: PortraitMoto = {
  reglage: (G) => {
    G.dessinJante = { n: 3, forme: "droite", l: 0.034, y: 0.3 }; G.zQ = 0.85; G.hQ = 1.06; G.C.jante = matiere(0x141518, 0.4, 0.55); G.C.fourche = ARGENT; G.C.moteur = ALUMOTEUR;
    G.teintes = { frette: ALU, etrier: matiere(0xc2a14a, 0.35, 0.7), bras: ARGENT, couronne: GRAPHITE, platine: ALUMOTEUR, fourreau: ALUMOTEUR };
  },
  gardeBoue: (o) => gardeBoueCourt(o, o.G.C.corps, 0.56, 0.85, 0.05, 0.5),
  moteur: (o) => {
    radiateur(o, 0.66, -0.35, 0.29, 0.25, -0.3);
    return bloc(o, { y: 0.39, z: -0.08, n: 4, incl: 0.55, larg: 0.4, carter: ALUMOTEUR, culasse: ALUMOTEUR, couvercles: matiere(0xb0b3b8, 0.3, 0.85), droite: [0.02, 0.14, 0.095], gauche: [0, 0, 0.085] });
  },
  echappement: (o, p) => {
    collecteurs(o, p, { z0: -0.365, yb: 0.2, zc: 0.05, m: INOX, r: 0.019 });
    // Les quatre tubes se rejoignent, remontent derrière le bloc et finissent dans un gros silencieux brossé, à droite.
    o.F.de(INOX).tube([[0.03, 0.2, 0.03], [0.13, 0.23, 0.18], [0.175, 0.42, 0.3], [0.175, 0.62, 0.42], [0.175, 0.7, 0.5]], 0.032, { n: 10, sub: 4 });
    o.silencieux([0.18, 0.69, 0.46], [0.19, 0.99, 1.02], 0.052, 0.066, matiere(0xc4c7cc, 0.26, 0.9), { bout: GRAPHITE });
    // Pare-chaleur percé.
    o.F.de(ARGENT).tube([[0.212, 0.73, 0.53], [0.218, 0.82, 0.7]], 0.038, { n: 10, ex: 0.55, bouts: false });
    o.F.de(NOIRMAT); for (let i = 0; i < 5; i++) o.F.galet([0.006, 0.014, 0.014], [0.246, 0.745 + i * 0.017, 0.558 + i * 0.031], [0, 0, 0], 0.003, 1);
  },
  cadre: (o) => {
    const { F, G } = o, m = G.C.cadre;
    // Une seule grosse poutre sous le réservoir, qui descend jusqu'à l'axe du bras.
    F.de(m).tube([[0, 0.82, -0.4], [0, 0.84, -0.22], [0, 0.78, 0.02], [0, 0.64, 0.15], [0, 0.44, 0.17]], [0.04, 0.042, 0.042, 0.04, 0.036], { n: 10, sub: 4 });
    F.de(ALUMOTEUR).sym(() => F.plaque([[0.1, 0.55], [0.2, 0.52], [0.225, 0.4], [0.2, 0.31], [0.12, 0.33]], 0.14, 0.024, 0.007, true));
  },
  boucle: true,
  tete: (o) => repere(o, "colonne", () => {
    const { F, G } = o;
    o.phareRond([0, 0.85, -0.66], 0.092, NOIRVERNIS, CHROME, 1.1);
    o.sym(() => { F.de(CHROME).barre([G.xT, 0.85, -0.52], [0.085, 0.85, -0.63], 0.009, 0.009, 8); });
    clignos(o, G.xT + 0.012, 0.91, -0.54);
  }),
  caisse: (o) => {
    const { F, G } = o, { corps } = G.C;
    // Réservoir rond et ventru, très haut devant.
    o.corps(corps, { haut: [[-0.43, 0.9], [-0.33, 0.99], [-0.19, 1.022], [-0.04, 0.995], [0.07, 0.915], [0.14, 0.86]], bas: [[-0.43, 0.85], [-0.3, 0.79], [-0.12, 0.775], [0.03, 0.785], [0.14, 0.815]], large: [[-0.43, 0.08], [-0.3, 0.185], [-0.16, 0.2], [0.0, 0.165], [0.14, 0.085]], e: 2.3, wb: 0.75, wt: 0.65, ym: 0.45 });
    o.bouchon(1.012, -0.18, 0.05);
    fond(o, [[-0.38, 0.84], [-0.05, 0.79], [0.2, 0.78], [0.45, 0.88], [0.2, 0.7], [-0.3, 0.72]], 0.14);
    o.sym(() => {
      // Flanc gris anthracite sous la selle, qui s'étire vers le bras.
      const S = o.surface([[0.155, 0.82, -0.1], [0.165, 0.84, 0.1], [0.13, 0.88, 0.35], [0.15, 0.68, 0.12], [0.11, 0.9, 0.48]]);
      o.peau(matiere(0x3a3d43, 0.55, 0.3), [[-0.08, 0.82], [0.12, 0.825], [0.32, 0.85], [0.5, 0.915], [0.34, 0.77], [0.2, 0.68], [0.1, 0.66], [0.02, 0.74]], S, { ep: 0.025 });
      F.de(ALU).tube([[0.105, 1.01, 0.56], [0.12, 1.08, 0.68], [0.09, 1.13, 0.83], [0.035, 1.14, 0.9], [0.0, 1.14, 0.91]], 0.014, { n: 8, sub: 4 });
    });
    // Selle d'une seule pièce, qui remonte d'un trait vers la coque.
    o.assise([[0.08, 0.805, 0.87, 0.075, 3], [0.18, 0.775, 0.83, 0.125, 3.4, 0.85], [0.32, 0.785, 0.845, 0.14, 3.6, 0.85], [0.44, 0.835, 0.915, 0.12, 3.4], [0.56, 0.93, 1.0, 0.11, 3.4], [0.7, 1.015, 1.075, 0.09, 3.2], [0.77, 1.05, 1.09, 0.05, 3]]);
    // Coque courte et ronde, pointée vers le ciel.
    o.corps(corps, { haut: [[0.42, 0.87], [0.54, 0.975], [0.68, 1.05], [0.82, 1.095], [0.93, 1.09]], bas: [[0.42, 0.82], [0.54, 0.89], [0.68, 0.955], [0.82, 1.015], [0.93, 1.05]], large: [[0.42, 0.11], [0.54, 0.135], [0.68, 0.125], [0.82, 0.095], [0.93, 0.05]], e: 2.6, wb: 0.7, wt: 0.72 });
    o.supportPlaque([0, 1.02, 0.74], [0, 0.8, 0.99]);
    return { stop: [0, 1.052, 0.925], stopTaille: [0.11, 0.045, 0.02] };
  },
};

/** Quatre-cylindres air-huile : berceau double peint, gros bloc ailetté argent, long réservoir, coque longue à poignée, phare chromé, pot bas relevé à droite. */
const NOBUSHI: PortraitMoto = {
  reglage: (G) => {
    G.dessinJante = { n: 3, forme: "droite", l: 0.036, y: 0.3 }; G.zQ = 0.86; G.hQ = 0.98; G.C.cadre = G.C.corps; G.C.jante = matiere(0x18191d, 0.4, 0.55); G.C.fourche = CHROME;
    G.teintes = { frette: matiere(0xc2a14a, 0.35, 0.7), etrier: matiere(0xc2a14a, 0.35, 0.7), bras: ARGENT, couronne: GRIS, platine: ALUMOTEUR, fourreau: ARGENT };
  },
  gardeBoue: (o) => gardeBoueCourt(o, o.G.C.corps, 0.56, 0.9, 0.04, 0.55),
  moteur: (o) => {
    // Radiateur d'huile étroit devant la culasse, et le bloc presque droit, tout en ailettes.
    radiateur(o, 0.7, -0.35, 0.24, 0.1, -0.3);
    return bloc(o, { y: 0.41, z: -0.09, n: 4, incl: 0.26, larg: 0.44, carter: ALUMOTEUR, culasse: ALUMOTEUR, couvercles: matiere(0xb8bbc0, 0.28, 0.9), ailettes: true, hauteur: 0.16, profondeur: 0.17, ech: 1.06, droite: [0.02, 0.1, 0.105], gauche: [0.02, -0.01, 0.095] });
  },
  echappement: (o, p) => {
    collecteurs(o, p, { z0: -0.365, yb: 0.17, zc: -0.02, m: matiere(0xb9bcc2, 0.24, 0.95), r: 0.02 });
    o.F.de(matiere(0xb9bcc2, 0.24, 0.95)).tube([[0.02, 0.17, -0.04], [0.1, 0.18, 0.12], [0.165, 0.25, 0.3], [0.18, 0.33, 0.45]], 0.028, { n: 10, sub: 4 });
    o.silencieux([0.18, 0.32, 0.42], [0.2, 0.53, 1.0], 0.042, 0.058, matiere(0xaeb2b9, 0.3, 0.9), { bout: GRAPHITE });
  },
  boucle: true,
  tete: (o) => repere(o, "colonne", () => {
    const { F, G } = o;
    o.phareRond([0, 0.9, -0.665], 0.105, CHROME, CHROME, 1.15);
    o.sym(() => F.de(CHROME).barre([G.xT, 0.9, -0.52], [0.095, 0.9, -0.63], 0.01, 0.01, 8));
    clignos(o, G.xT + 0.02, 0.83, -0.55);
  }),
  caisse: (o) => {
    const { F, G } = o, { corps } = G.C;
    // Réservoir long, au dos tendu, qui file sous la selle.
    o.corps(corps, { haut: [[-0.42, 0.915], [-0.3, 0.99], [-0.14, 1.012], [0.02, 0.96], [0.12, 0.89], [0.18, 0.845]], bas: [[-0.42, 0.875], [-0.28, 0.82], [-0.1, 0.805], [0.05, 0.78], [0.18, 0.795]], large: [[-0.42, 0.09], [-0.3, 0.17], [-0.16, 0.19], [0.0, 0.15], [0.1, 0.11], [0.18, 0.08]], e: 2.5, wb: 0.7, wt: 0.65, ym: 0.45 });
    o.bouchon(1.005, -0.17, 0.08);
    o.sym(() => {
      // Filet clair du réservoir et cache latéral.
      F.de(ALU).tube([[0.19, 0.9, -0.34], [0.2, 0.905, -0.18], [0.175, 0.89, -0.03]], 0.006, { n: 6, sub: 3 });
      const S = o.surface([[0.15, 0.78, 0.08], [0.16, 0.74, 0.28], [0.14, 0.82, 0.4], [0.125, 0.7, 0.2]]);
      o.peau(corps, [[0.07, 0.82], [0.26, 0.82], [0.46, 0.85], [0.38, 0.76], [0.25, 0.68], [0.14, 0.7]], S, { ep: 0.02 });
      // Poignée arrière tubulaire, noire, qui fait le tour de la coque.
      F.de(NOIRMAT).tube([[0.13, 0.9, 0.62], [0.155, 0.95, 0.78], [0.13, 1.0, 0.93], [0.075, 1.02, 0.995], [0.0, 1.025, 1.005]], 0.016, { n: 8, sub: 4 });
    });
    o.assise([[0.1, 0.84, 0.905, 0.075, 3], [0.2, 0.825, 0.87, 0.125, 3.4, 0.85], [0.34, 0.83, 0.88, 0.14, 3.6, 0.85], [0.48, 0.87, 0.93, 0.125, 3.6, 0.85], [0.62, 0.91, 0.98, 0.115, 3.4], [0.74, 0.945, 1.005, 0.085, 3.2], [0.8, 0.96, 1.0, 0.045, 3]]);
    // Coque longue et pleine, dans la couleur, qui monte jusqu'au feu.
    o.corps(corps, { haut: [[0.16, 0.81], [0.34, 0.835], [0.52, 0.89], [0.68, 0.945], [0.84, 0.995], [0.96, 0.99]], bas: [[0.16, 0.72], [0.34, 0.71], [0.52, 0.765], [0.68, 0.825], [0.84, 0.89], [0.96, 0.93]], large: [[0.16, 0.11], [0.34, 0.13], [0.52, 0.14], [0.68, 0.135], [0.84, 0.11], [0.96, 0.06]], e: 2.8, wb: 0.7, wt: 0.72 });
    o.supportPlaque([0, 0.9, 0.82], [0, 0.73, 1.04]);
    return { stop: [0, 0.955, 0.955], stopTaille: [0.13, 0.045, 0.02] };
  },
};

/** Bicylindre en L à treillis rouge : réservoir très bossu en surplomb, phare rond sous une petite casquette, pointe courte et deux silencieux superposés à droite. */
const ASTORE: PortraitMoto = {
  reglage: (G) => {
    G.dessinJante = { n: 5, forme: "Y", l: 0.013, y: 0.3 }; G.zQ = 0.84; G.hQ = 0.95; G.C.jante = matiere(0x141518, 0.35, 0.6); G.C.fourche = anodise(0x25262a);
    G.teintes = { frette: GRAPHITE, etrier: matiere(0x24262a, 0.4, 0.5), bras: matiere(0x1c1d21, 0.5, 0.35), couronne: GRIS, platine: MOULE };
  },
  gardeBoue: (o) => gardeBoueCourt(o, o.G.C.corps, 0.55, 0.85, 0.1, 0.45),
  echappement: (o, p) => {
    collecteurs(o, p, { z0: -0.34, yb: 0.2, zc: 0.02, m: INOX, r: 0.022 });
    o.F.de(SOMBRE).coque([[-0.02, 0.16, 0.26, 0.08, 3], [0.14, 0.17, 0.3, 0.11, 3.4], [0.26, 0.22, 0.34, 0.09, 3]], { n: 16, sub: 2 });
    for (const [y, z] of [[0.33, 0.42], [0.45, 0.45]] as const) {
      o.F.de(INOX).tube([[0.08, 0.25, 0.18], [0.14, y - 0.04, z - 0.1], [0.165, y, z]], 0.026, { n: 8, sub: 3 });
      o.silencieux([0.165, y, z - 0.02], [0.19, y + 0.13, z + 0.34], 0.04, 0.05, matiere(0x2c2e33, 0.4, 0.7), { bout: GRAPHITE });
    }
  },
  boucle: true,
  tete: (o) => repere(o, "colonne", () => {
    const { F, V, G } = o, { corps } = G.C;
    o.phareRond([0, 0.875, -0.645], 0.087, NOIRVERNIS, ALU, 1.1);
    F.de(corps).voile([[[-0.095, 0.935, -0.6], [0, 0.975, -0.66], [0.095, 0.935, -0.6]], [[-0.085, 1.0, -0.555], [0, 1.025, -0.585], [0.085, 1.0, -0.555]]], { sub: 3 });
    V.de(FUME).voile([[[-0.075, 1.005, -0.56], [0, 1.03, -0.59], [0.075, 1.005, -0.56]], [[-0.05, 1.055, -0.51], [0, 1.07, -0.525], [0.05, 1.055, -0.51]]], { sub: 2 });
    o.sym(() => F.de(ALU).barre([G.xT, 0.875, -0.51], [0.08, 0.875, -0.615], 0.01, 0.01, 8));
    clignos(o, G.xT + 0.012, 0.84, -0.53);
  }),
  caisse: (o) => {
    const { F, G } = o, { corps } = G.C;
    // Réservoir : une bosse haute et large qui enjambe le treillis et s'efface d'un coup sous la selle.
    o.corps(corps, { haut: [[-0.41, 0.89], [-0.32, 0.98], [-0.2, 1.02], [-0.08, 1.0], [0.02, 0.93], [0.09, 0.86], [0.17, 0.815]], bas: [[-0.41, 0.86], [-0.27, 0.825], [-0.1, 0.795], [0.02, 0.775], [0.17, 0.765]], large: [[-0.41, 0.08], [-0.3, 0.17], [-0.17, 0.195], [-0.03, 0.165], [0.08, 0.1], [0.17, 0.07]], e: 2.4, wb: 0.72, wt: 0.62, ym: 0.42 });
    o.bouchon(1.012, -0.17, 0.05);
    fond(o, [[-0.34, 0.85], [-0.05, 0.8], [0.14, 0.77], [-0.05, 0.72], [-0.3, 0.78]], 0.13);
    o.assise([[0.07, 0.775, 0.84, 0.07, 3], [0.17, 0.755, 0.815, 0.12, 3.4, 0.85], [0.3, 0.755, 0.82, 0.14, 3.6, 0.85], [0.42, 0.785, 0.855, 0.125, 3.4], [0.5, 0.835, 0.9, 0.095, 3.2], [0.62, 0.875, 0.93, 0.075, 3]]);
    // Coque courte en pointe, à dosseret.
    o.corps(corps, { haut: [[0.32, 0.77], [0.48, 0.84], [0.6, 0.935], [0.72, 0.965], [0.86, 0.96]], bas: [[0.32, 0.72], [0.48, 0.755], [0.6, 0.825], [0.72, 0.89], [0.86, 0.935]], large: [[0.32, 0.09], [0.48, 0.12], [0.6, 0.11], [0.72, 0.08], [0.86, 0.03]], e: 2.8, wb: 0.6, wt: 0.7 });
    o.supportPlaque([0, 0.88, 0.68], [0, 0.72, 0.98]);
    return { stop: [0, 0.945, 0.855], stopTaille: [0.08, 0.025, 0.02] };
  },
};

/** Gros trois-cylindres nu : deux optiques pointues comme des yeux d'insecte, fourche dorée, poutres noires, coque courte relevée, monobras et pot court. */
const BOURDON: PortraitMoto = {
  reglage: (G) => {
    G.dessinJante = { n: 5, forme: "double", l: 0.012, y: 0.3 }; G.zQ = 0.79; G.hQ = 0.95; G.monobras = true; G.C.jante = matiere(0x141518, 0.35, 0.6); G.C.cadre = matiere(0x26282d, 0.4, 0.55); G.C.fourche = anodise(0xc99c38);
    G.teintes = { frette: GRAPHITE, etrier: matiere(0x24262a, 0.4, 0.5), bras: matiere(0x222428, 0.45, 0.4), couronne: GRIS, platine: MOULE, fourreau: NOIRMAT };
  },
  gardeBoue: (o) => gardeBoueCourt(o, NOIR, 0.55, 0.8, 0.06, 0.4),
  moteur: (o) => { radiateur(o, 0.54, -0.37, 0.33, 0.27); return bloc(o, { y: 0.39, z: -0.1, n: 3, incl: 0.45, larg: 0.39, carter: SOMBRE, culasse: NOIR, couvercles: matiere(0x34363c, 0.4, 0.6) }); },
  echappement: (o, p) => {
    collecteurs(o, p, { z0: -0.34, yb: 0.19, zc: 0.02, m: matiere(0xa79a88, 0.28, 0.95) });
    o.F.de(matiere(0x8b8e95, 0.35, 0.9)).coque([[-0.04, 0.14, 0.24, 0.09, 3], [0.12, 0.14, 0.28, 0.12, 3.4], [0.22, 0.19, 0.29, 0.09, 3]], { n: 16, sub: 2 });
    o.silencieux([0.1, 0.23, 0.15], [0.19, 0.36, 0.5], 0.05, 0.064, matiere(0xa2a5ab, 0.32, 0.9), { ex: 0.8, bout: NOIRMAT });
  },
  boucle: false,
  tete: (o) => repere(o, "colonne", () => {
    const { F, G } = o, { corps } = G.C, OEIL = matiere(0xdfe9f6, 0.08, 0.3, 1, 1.05), S = o.surface([[0, 0.9, -0.62], [0.05, 0.88, -0.66], [0.07, 0.95, -0.66], [0.12, 0.9, -0.62], [0.13, 0.98, -0.6], [0, 0.98, -0.62]], "z", -1);
    o.sym(() => {
      // Chaque optique : une coque en amande, bien détachée, pointe vers le bas et vers l'avant.
      o.peau(NOIRVERNIS, [[0.022, 0.865], [0.065, 0.86], [0.128, 0.93], [0.135, 0.985], [0.085, 0.995], [0.028, 0.94]], S, { ep: 0.05 });
      o.peau(OEIL, [[0.04, 0.885], [0.068, 0.882], [0.115, 0.938], [0.116, 0.968], [0.084, 0.965], [0.046, 0.925]], S, { d: 0.007 });
      o.filet(matiere(0xf4f8ff, 0.3, 0, 0, 2.6), [[0.035, 0.945], [0.09, 0.988], [0.128, 0.985]], 0.004, S, 0.008);
      F.de(PLASTIQUE).barre([G.xT, 0.93, -0.5], [0.09, 0.93, -0.6], 0.011, 0.011, 8);
    });
    F.de(NOIR).galet([0.1, 0.09, 0.05], [0, 0.93, -0.57], [0.2, 0, 0], 0.02, 2);
    F.de(corps).voile([[[-0.05, 0.985, -0.6], [0, 0.995, -0.62], [0.05, 0.985, -0.6]], [[-0.06, 1.03, -0.53], [0, 1.045, -0.54], [0.06, 1.03, -0.53]]], { sub: 2 });
    clignos(o, G.xT + 0.012, 0.8, -0.52);
  }),
  caisse: (o) => {
    const { F, G } = o, { corps, accent } = G.C;
    o.corps(corps, { haut: [[-0.41, 0.93], [-0.3, 1.01], [-0.17, 1.04], [-0.04, 1.01], [0.05, 0.93], [0.12, 0.87]], bas: [[-0.41, 0.895], [-0.27, 0.85], [-0.08, 0.81], [0.04, 0.8], [0.12, 0.8]], large: [[-0.41, 0.09], [-0.3, 0.18], [-0.17, 0.2], [-0.03, 0.165], [0.12, 0.09]], e: 2.8, wb: 0.66, wt: 0.6, ym: 0.45 });
    o.bouchon(1.03, -0.15, 0.04);
    o.sym(() => {
      // Écopes courtes et poutre double, puis le treillis arrière clair.
      const S = o.surface([[0.15, 0.8, -0.44], [0.2, 0.86, -0.3], [0.19, 0.76, -0.2], [0.17, 0.84, -0.1]]);
      o.peau(NOIR, [[-0.47, 0.83], [-0.36, 0.905], [-0.14, 0.87], [-0.2, 0.78], [-0.36, 0.74]], S, { ep: 0.025 });
      o.peau(accent, [[-0.42, 0.835], [-0.28, 0.875], [-0.19, 0.855], [-0.3, 0.82]], S, { d: 0.004 });
      F.de(ARGENT).tube([[0.11, 0.62, 0.14], [0.11, 0.76, 0.3], [0.09, 0.86, 0.55]], 0.017, { n: 8, sub: 3 }).tube([[0.12, 0.79, 0.08], [0.1, 0.8, 0.3], [0.09, 0.86, 0.55]], 0.014, { n: 8, sub: 3 });
    });
    fond(o, [[-0.36, 0.86], [-0.02, 0.81], [0.14, 0.76], [0.0, 0.66], [-0.3, 0.72]], 0.16);
    o.assise([[0.06, 0.805, 0.87, 0.07, 3], [0.16, 0.785, 0.84, 0.12, 3.4, 0.85], [0.3, 0.785, 0.84, 0.14, 3.6, 0.85], [0.42, 0.815, 0.875, 0.12, 3.4], [0.5, 0.86, 0.93, 0.095, 3.2], [0.66, 0.9, 0.955, 0.08, 3]]);
    o.corps(corps, { haut: [[0.36, 0.8], [0.52, 0.88], [0.66, 0.935], [0.8, 0.96], [0.88, 0.955]], bas: [[0.36, 0.76], [0.52, 0.8], [0.66, 0.86], [0.8, 0.91], [0.88, 0.935]], large: [[0.36, 0.09], [0.52, 0.115], [0.66, 0.095], [0.8, 0.065], [0.88, 0.03]], e: 3, wb: 0.6, wt: 0.72 });
    o.supportPlaque([0, 0.87, 0.7], [0, 0.71, 0.95]);
    return { stop: [0, 0.945, 0.875], stopTaille: [0.08, 0.025, 0.02] };
  },
};

/** Petit bicylindre en V : grosses poutres obliques d'aluminium ajourées, phare rond sous un saute-vent, coque relevée à poignées, pot haut à droite. */
const FAUVETTE: PortraitMoto = {
  reglage: (G) => {
    G.dessinJante = { n: 3, forme: "double", l: 0.018, y: 0.3 }; G.zQ = 0.83; G.hQ = 0.96; G.C.cadre = matiere(0xaeb2b8, 0.36, 0.75); G.C.jante = matiere(0x1a1b1f, 0.4, 0.55); G.C.fourche = ARGENT;
    G.teintes = { frette: ALU, etrier: matiere(0x24262a, 0.4, 0.5), bras: matiere(0x222428, 0.45, 0.4), couronne: GRIS, platine: ALUMOTEUR, fourreau: ALUMOTEUR };
  },
  gardeBoue: (o) => gardeBoueCourt(o, o.G.C.corps, 0.58, 0.85, 0.06, 0.5),
  moteur: (o) => { radiateur(o, 0.68, -0.36, 0.3, 0.2, -0.3); return bloc(o, { y: 0.39, z: -0.08, n: 2, incl: 0.75, larg: 0.34, carter: ALUMOTEUR, culasse: ALUMOTEUR, couvercles: matiere(0xb0b3b8, 0.3, 0.85), arriere: 0.55, ailettes: false, droite: [0, 0.1, 0.1], gauche: [0, 0.02, 0.09] }); },
  echappement: (o, p) => {
    collecteurs(o, p, { z0: -0.34, yb: 0.2, zc: 0.02, m: INOX, r: 0.022 });
    o.F.de(INOX).tube([[0.03, 0.2, 0.0], [0.13, 0.22, 0.14], [0.175, 0.34, 0.3], [0.18, 0.42, 0.42]], 0.028, { n: 10, sub: 4 });
    o.silencieux([0.18, 0.41, 0.39], [0.2, 0.7, 0.9], 0.045, 0.062, matiere(0xbfc2c7, 0.28, 0.9), { bout: GRAPHITE });
  },
  cadre: (o) => {
    const { F, G } = o, m = G.C.cadre, S = o.surface([[0.06, 0.86, -0.42], [0.15, 0.82, -0.25], [0.17, 0.72, -0.05], [0.17, 0.6, 0.1], [0.155, 0.42, 0.15], [0.16, 0.66, -0.15]]);
    o.sym(() => {
      o.peau(m, [[-0.45, 0.9], [-0.3, 0.875], [-0.08, 0.8], [0.12, 0.745], [0.2, 0.65], [0.2, 0.45], [0.14, 0.34], [0.07, 0.36], [0.08, 0.55], [0.02, 0.62], [-0.14, 0.63], [-0.3, 0.64], [-0.36, 0.72], [-0.43, 0.82]], S, { ep: 0.04, trous: [[[-0.33, 0.8], [-0.2, 0.775], [-0.27, 0.68]], [[-0.14, 0.76], [0.02, 0.72], [-0.19, 0.67]], [[0.07, 0.69], [0.09, 0.64], [-0.08, 0.65]]] });
      F.de(m).plaque([[0.1, 0.55], [0.21, 0.5], [0.22, 0.4], [0.18, 0.31], [0.11, 0.33]], 0.14, 0.022, 0.006, true);
    });
  },
  boucle: true,
  tete: (o) => repere(o, "colonne", () => {
    const { F, V, G } = o, { corps } = G.C;
    o.phareRond([0, 0.87, -0.65], 0.088, NOIRVERNIS, CHROME, 1.1);
    F.de(corps).voile([[[-0.1, 0.93, -0.6], [0, 0.975, -0.665], [0.1, 0.93, -0.6]], [[-0.085, 1.01, -0.555], [0, 1.04, -0.59], [0.085, 1.01, -0.555]]], { sub: 3 });
    V.de(FUME).voile([[[-0.075, 1.015, -0.56], [0, 1.045, -0.595], [0.075, 1.015, -0.56]], [[-0.05, 1.08, -0.5], [0, 1.095, -0.515], [0.05, 1.08, -0.5]]], { sub: 2 });
    o.sym(() => F.de(ALU).barre([G.xT, 0.87, -0.51], [0.08, 0.87, -0.62], 0.01, 0.01, 8));
    clignos(o, G.xT + 0.012, 0.84, -0.54);
  }),
  caisse: (o) => {
    const { F, G } = o, { corps } = G.C;
    o.corps(corps, { haut: [[-0.42, 0.915], [-0.31, 1.0], [-0.17, 1.028], [-0.03, 0.995], [0.07, 0.91], [0.14, 0.85]], bas: [[-0.42, 0.89], [-0.28, 0.85], [-0.08, 0.79], [0.04, 0.76], [0.14, 0.77]], large: [[-0.42, 0.08], [-0.3, 0.17], [-0.17, 0.19], [-0.02, 0.155], [0.14, 0.085]], e: 2.4, wb: 0.72, wt: 0.65, ym: 0.45 });
    o.bouchon(1.02, -0.16, 0.05);
    fond(o, [[-0.36, 0.85], [-0.02, 0.8], [0.14, 0.74], [0.0, 0.68], [-0.3, 0.74]], 0.14);
    o.assise([[0.07, 0.78, 0.845, 0.07, 3], [0.17, 0.765, 0.825, 0.12, 3.4, 0.85], [0.3, 0.765, 0.825, 0.14, 3.6, 0.85], [0.42, 0.8, 0.865, 0.125, 3.4], [0.52, 0.86, 0.93, 0.1, 3.2], [0.66, 0.91, 0.965, 0.08, 3]]);
    o.corps(corps, { haut: [[0.2, 0.775], [0.38, 0.815], [0.54, 0.9], [0.7, 0.955], [0.86, 0.975]], bas: [[0.2, 0.69], [0.38, 0.72], [0.54, 0.79], [0.7, 0.87], [0.86, 0.94]], large: [[0.2, 0.11], [0.38, 0.13], [0.54, 0.13], [0.7, 0.11], [0.86, 0.045]], e: 2.6, wb: 0.66, wt: 0.72 });
    o.sym(() => F.de(ALU).tube([[0.125, 0.93, 0.56], [0.135, 0.99, 0.72], [0.09, 1.015, 0.87], [0.0, 1.02, 0.91]], 0.014, { n: 8, sub: 4 }));
    o.supportPlaque([0, 0.89, 0.72], [0, 0.73, 0.97]);
    return { stop: [0, 0.958, 0.855], stopTaille: [0.1, 0.035, 0.02] };
  },
};

/** Petit roadster de 125 : phare rond dans sa bague, réservoir musclé à écopes d'aluminium, pointe courte et haute, pot trapu sous le moteur. */
const SORA: PortraitMoto = {
  reglage: (G) => {
    G.dessinJante = { n: 5, forme: "double", l: 0.01, y: 0.3 }; G.zQ = 0.78; G.hQ = 0.95; G.C.cadre = matiere(0x1c1d21, 0.5, 0.35); G.inv = true; G.C.fourche = anodise(0xb08d3c);
    G.teintes = { frette: GRAPHITE, etrier: matiere(0x24262a, 0.4, 0.5), bras: matiere(0x1c1d21, 0.5, 0.35), couronne: GRIS, platine: GRAPHITE };
  },
  gardeBoue: (o) => gardeBoueCourt(o, NOIR, 0.55, 0.9, 0.08, 0.45),
  moteur: (o) => {
    radiateur(o, 0.52, -0.31, 0.22, 0.2);
    return bloc(o, { y: 0.34, z: -0.07, n: 1, incl: 0.25, larg: 0.22, carter: matiere(0x2c2e34, 0.45, 0.6), culasse: SOMBRE, couvercles: ALUMOTEUR, droite: [-0.02, 0.07, 0.09], gauche: [-0.03, 0.05, 0.085] });
  },
  echappement: (o, p) => {
    collecteurs(o, p, { z0: -0.26, yb: 0.17, zc: 0.0, m: INOX });
    o.F.de(SOMBRE).coque([[-0.04, 0.13, 0.22, 0.08, 3], [0.1, 0.125, 0.24, 0.11, 3.4], [0.2, 0.15, 0.25, 0.09, 3]], { n: 16, sub: 2 });
    o.silencieux([0.08, 0.19, 0.15], [0.14, 0.27, 0.36], 0.042, 0.052, matiere(0x8b8e95, 0.32, 0.9), { ex: 0.85, bout: NOIRMAT });
  },
  // Poutre d'acier courbe de la colonne au pivot, et platine pleine sous la selle.
  cadre: (o) => {
    const m = o.G.C.cadre;
    o.sym(() => o.F.de(m).tube([[0.045, 0.85, -0.45], [0.11, 0.74, -0.26], [0.13, 0.62, -0.02], [0.115, 0.46, 0.1], [0.105, 0.34, 0.11]], [0.03, 0.038, 0.042, 0.042, 0.032], { n: 10, sub: 3 }).barre([0.1, 0.66, 0.02], [0.08, 0.77, 0.42], 0.018, 0.018, 8).barre([0.11, 0.48, 0.1], [0.085, 0.73, 0.36], 0.013, 0.013, 8));
  },
  tete: (o) => repere(o, "colonne", () => {
    const { F, G } = o;
    F.de(NOIR).bille(0.09, [0, 0.855, -0.505], [1, 1, 0.7], [0, 0, 0], 20);
    o.phareRond([0, 0.855, -0.575], 0.085, NOIR, CHROME, 0.11);
    F.de(PLASTIQUE).barre([-G.xT, 0.86, -0.53], [G.xT, 0.86, -0.53], 0.01, 0.01, 8);
    clignos(o, G.xT + 0.012, 0.81, -0.5);
  }),
  caisse: (o) => {
    const { F } = o, { corps } = o.G.C;
    brasPlein(o, matiere(0x1c1d21, 0.5, 0.35), 0.4);
    o.corps(corps, { haut: [[-0.34, 0.91], [-0.24, 0.965], [-0.12, 0.99], [0.0, 0.955], [0.1, 0.875], [0.18, 0.8]], bas: [[-0.34, 0.85], [-0.2, 0.82], [-0.05, 0.77], [0.08, 0.73], [0.18, 0.74]], large: [[-0.34, 0.08], [-0.22, 0.15], [-0.1, 0.16], [0.04, 0.12], [0.18, 0.07]], e: 3.2, wb: 0.7, wt: 0.55, ym: 0.45 });
    o.bouchon(0.982, -0.12, 0.1);
    fond(o, [[-0.34, 0.84], [-0.02, 0.78], [0.12, 0.72], [-0.1, 0.62], [-0.32, 0.66]], 0.14);
    const S = o.surface([[0.155, 0.72, -0.44], [0.185, 0.85, -0.34], [0.19, 0.88, -0.16], [0.175, 0.74, -0.22], [0.15, 0.86, 0.0], [0.13, 0.74, 0.06]]);
    o.sym(() => {
      o.peau(ARGENT, [[-0.46, 0.72], [-0.38, 0.87], [-0.26, 0.9], [-0.2, 0.84], [-0.27, 0.71], [-0.38, 0.66]], S, { ep: 0.028 });
      o.peau(corps, [[-0.24, 0.9], [-0.05, 0.9], [0.08, 0.82], [-0.06, 0.74], [-0.25, 0.71], [-0.18, 0.84]], S, { ep: 0.022 });
      const C = o.surface([[0.11, 0.66, 0.05], [0.13, 0.73, 0.2], [0.1, 0.74, 0.4], [0.08, 0.8, 0.52]]);
      o.peau(NOIR, [[0.0, 0.73], [0.14, 0.76], [0.4, 0.8], [0.52, 0.8], [0.34, 0.7], [0.2, 0.62], [0.08, 0.63]], C, { ep: 0.02 });
    });
    o.assise([[0.06, 0.775, 0.83, 0.065, 3], [0.14, 0.75, 0.8, 0.11, 3.4, 0.85], [0.3, 0.752, 0.8, 0.125, 3.6, 0.85], [0.42, 0.775, 0.84, 0.105, 3.4], [0.5, 0.81, 0.885, 0.08, 3.2]]);
    o.assise([[0.5, 0.85, 0.9, 0.075, 3], [0.58, 0.87, 0.935, 0.085, 3.4], [0.68, 0.9, 0.955, 0.065, 3.2], [0.74, 0.92, 0.955, 0.04, 3]]);
    o.corps(corps, { haut: [[0.38, 0.79], [0.54, 0.865], [0.68, 0.915], [0.8, 0.945], [0.86, 0.945]], bas: [[0.38, 0.73], [0.54, 0.76], [0.68, 0.83], [0.8, 0.9], [0.86, 0.92]], large: [[0.38, 0.09], [0.54, 0.1], [0.68, 0.08], [0.8, 0.05], [0.86, 0.025]], e: 3, wb: 0.6, wt: 0.75 });
    F.de(NOIRMAT).coque([[0.2, 0.68, 0.75, 0.09, 4], [0.45, 0.74, 0.82, 0.08, 4], [0.62, 0.84, 0.9, 0.055, 4]], { n: 14, sub: 2 });
    o.supportPlaque([0, 0.86, 0.72], [0, 0.66, 0.96]);
    return { stop: [0, 0.925, 0.855], stopTaille: [0.07, 0.028, 0.02] };
  },
};

/** Phare à facettes sous glace lisse : `L` est la surface de la glace, `demi` son demi-contour (droite), lu de haut en bas. Le réflecteur est une grille de facettes creusée derrière ; éteint, il reste un miroir. */
export function phareFacettes(o: OutilsMoto, L: Surface, haut: readonly P2[], bas: readonly P2[], foyer: P2, creux: number) {
  const { F, V } = o, W = haut[haut.length - 1][0], lire = (l: readonly P2[], x: number) => { let i = 0; while (i < l.length - 2 && l[i + 1][0] < x) i++; const t = (x - l[i][0]) / (l[i + 1][0] - l[i][0]); return l[i][1] + (l[i + 1][1] - l[i][1]) * t; };
  const X = [0, 0.028, 0.04, 0.062, 0.079, 0.1, W], colonnes = [...X.slice(1).reverse().map((x) => -x), ...X], nl = 7;
  const prof = (x: number, y: number, t: number) => { const r = Math.min(1, Math.hypot((x - foyer[0]) / W, (y - foyer[1]) / 0.075)), bord = Math.min(1, 6 * Math.min(t, 1 - t), (W - Math.abs(x)) * 60 + 0.12); return -0.006 - creux * (1 - 0.62 * r * r) * bord; };
  const pt = (x: number, t: number, d = 0): P3 => { const a = Math.abs(x), b = lire(bas, a), y = b + (lire(haut, a) - b) * t; return [x, y, L.h(x, y) - (d || prof(x, y, t))]; };
  // Fond : bandes verticales cannelées ; les bouts sont les feux de position ambrés, striés.
  F.de(FACETTES[0]).voile(colonnes.map((x) => Array.from({ length: nl + 1 }, (_, j) => pt(x, j / nl))), { sub: 1, subV: 1, vif: true, facette: (u, _v, x) => Math.abs(x) > 0.1 ? VEILLEUSE : FACETTES[Math.floor(u * (colonnes.length - 1)) % 2] });
  // Montants sombres entre la parabole et les feux de position, et entre les cannelures.
  const trait = (x: number, e: number, m: Matiere, de = 0.02, a = 0.98) => F.de(m).voile([de, 0.5, a].map((t) => [x - e, x + e].map((q): P3 => { const p = pt(q, t); return [p[0], p[1], p[2] - 0.003]; })), { sub: 1, subV: 1 });
  for (const c of [-1, 1]) { trait(c * 0.1, 0.0016, NOIRVERNIS); trait(c * 0.079, 0.0007, GRIS); trait(c * 0.062, 0.0007, GRIS); for (const t of [0.25, 0.5, 0.75]) F.de(LISERE).voile([0.102, 0.116].map((x) => [-0.012, 0.012].map((d): P3 => { const p = pt(c * x, t + d); return [p[0], p[1], p[2] - 0.0012]; })), { sub: 1, subV: 1 }); }
  // Parabole centrale à deux couronnes de facettes, lampe cerclée au foyer.
  const z = L.h(0, foyer[1]) + 0.036, R = 0.056, o2 = { seg: 16, vif: true, p: [0, foyer[1], z] as P3, rot: [0, Math.PI / 2, 0] as P3 };
  // Un secteur sur deux plus clair : le miroir taillé se lit de jour, éteint comme allumé.
  F.de(GRIS).tour([[0.0235, R], [0.0245, R - 0.0008], [0.0225, R - 0.0016]], { ...o2, seg: 24, vif: false });
  const couronnes: P2[] = [[R - 0.0016, 0.0225], [0.036, 0.009], [0.023, 0.0025], [0.012, 0]];
  F.de(FACETTES[0]).voile(couronnes.map(([q, h]) => Array.from({ length: 17 }, (_, k): P3 => [Math.cos((k * Math.PI) / 8) * q, foyer[1] + Math.sin((k * Math.PI) / 8) * q, z - h])), { sub: 1, subV: 1, vif: true, facette: (u, v) => { const n = Math.floor(u * 3), k = Math.floor(v * 17); return n === 2 ? FACETTES[2] : n === 1 ? FACETTES[0] : k % 2 ? FACETTES[1] : MIROITANT; } });
  F.de(LAMPE).tour([[0, 0.0145], [0.012, 0.0125], [0.014, 0.0095]], { ...o2, seg: 14, vif: false });
  F.de(CHROME).tour([[0.014, 0.0095], [0.019, 0.0085], [0.022, 0.005], [0.023, 0]], { ...o2, seg: 14, vif: false });
  V.de(GLACE).voile(colonnes.map((x) => [0, 0.25, 0.5, 0.75, 1].map((t) => pt(x, t, 0.001))), { sub: 1, subV: 1 });
}
const FACETTES = [matiere(0xc3ceda, 0.14, 1, 0, 0.8), matiere(0xe9eff6, 0.1, 1, 0, 1.25), matiere(0xf8faff, 0.1, 0.9, 0, 2.2)] as const;
const MIROITANT = matiere(0xb0bbc7, 0.14, 1, 0, 0.65);
const VEILLEUSE = matiere(0xffc07a, 0.2, 0.6, 0, 0.9), LISERE = matiere(0x8a5a2c, 0.3, 0.4), LAMPE = matiere(0xffffff, 0.2, 0, 0, 3), GLACE = matiere(0x4e5863, 0.03);
/** Grille d'écope et gris des carters de 2018. */
const GRILLE = matiere(0x54575d, 0.5, 0.6), MAILLE = matiere(0x34363b, 0.6, 0.4), TUBE = matiere(0xa8a196, 0.28, 0.93), MOKA = matiere(0x4b4a4b, 0.36, 0.75), LAITON = matiere(0xb3996f, 0.28, 0.95);

/** Génération 2018 : large phare taillé sous un sourcil noir, menton de couleur, écopes à grille, clignotants sur les caches de radiateur, carters gris foncé. */
const MESANGE18: PortraitMoto = {
  ...MESANGE,
  moteur: (o) => {
    radiateur(o, 0.56, -0.35, 0.3, 0.25);
    return bloc(o, { y: 0.37, z: -0.08, n: 2, incl: 0.45, larg: 0.3, carter: matiere(0x2b2c30, 0.5, 0.5), culasse: SOMBRE, couvercles: MOKA, droite: [-0.03, 0.12, 0.1], gauche: [-0.04, 0.08, 0.09] });
  },
  echappement: (o, p) => {
    // Ligne d'accessoiriste : deux tubes brossés jusqu'à une jonction sous le moteur, plus de pot catalytique apparent.
    if (o.G.f.echappement) {
      collecteurs(o, p, { z0: -0.33, yb: 0.165, zc: 0.02, xc: 0.05, r: 0.0215, m: TUBE });
      o.silencieux([0.055, 0.165, 0.05], [0.158, 0.285, 0.4], 0.03, 0.06, TUBE); return;
    }
    collecteurs(o, p, { z0: -0.32, yb: 0.19, zc: 0.0, m: LAITON });
    o.F.de(matiere(0x6a6c70, 0.4, 0.8)).coque([[-0.04, 0.15, 0.25, 0.09, 3], [0.1, 0.14, 0.27, 0.12, 3.4], [0.22, 0.17, 0.28, 0.1, 3]], { n: 16, sub: 2 });
    o.silencieux([0.08, 0.215, 0.17], [0.15, 0.3, 0.42], 0.046, 0.055, LAITON, { ex: 0.85, bout: ACIER });
  },
  tete: (o) => repere(o, "colonne", () => {
    const { F, G } = o, { corps } = G.C;
    const S = nez(o, [[0, 0.7, -0.592], [0, 0.735, -0.614], [0, 0.8, -0.642], [0, 0.87, -0.622], [0, 0.91, -0.592], [0, 0.945, -0.545], [0.06, 0.72, -0.59], [0.06, 0.8, -0.629], [0.06, 0.87, -0.61], [0.06, 0.93, -0.553], [0.112, 0.76, -0.56], [0.112, 0.82, -0.578], [0.112, 0.885, -0.562], [0.115, 0.94, -0.515], [0.14, 0.8, -0.515], [0.142, 0.88, -0.515], [0.1, 0.72, -0.545]]);
    const haut: P2[] = [[0, 0.867], [0.028, 0.868], [0.062, 0.876], [0.1, 0.89], [0.12, 0.876]], bas: P2[] = [[0, 0.733], [0.04, 0.735], [0.062, 0.749], [0.1, 0.785], [0.12, 0.824]];
    const glace: P2[] = [...bas, ...haut.slice().reverse()], tour = [...glace, ...glace.slice(1, -1).reverse().map(([x, y]): P2 => [-x, y])];
    // Masque noir percé d'une ouverture : sourcil en V au-dessus, joues qui rejoignent les tubes, menton fin.
    const demi: P2[] = [[0, 0.712], [0.052, 0.714], [0.09, 0.742], [0.128, 0.785], [0.142, 0.84], [0.146, 0.905], [0.122, 0.94], [0.06, 0.925], [0, 0.91]];
    o.peau(NOIR, [...demi, ...demi.slice(1, -1).reverse().map(([x, y]): P2 => [-x, y])], S, { ep: 0.012, pas: 0.04, trous: [tour] });
    F.de(NOIRVERNIS).voile([...tour, tour[0]].map(([x, y]) => [[x, y, S.h(x, y) - 0.001], [x * 0.985, y, S.h(x, y) + 0.016]] as P3[]), { sub: 1, subV: 1 });
    phareFacettes(o, S, haut, bas, [0, 0.8], 0.036);
    o.sym(() => {
      F.de(NOIR).voile([demi.slice(2, 8).map(([x, y]): P3 => [x, y, S.h(x, y) + 0.002]), ([[0.1, 0.76, -0.47], [0.124, 0.8, -0.45], [0.137, 0.845, -0.44], [0.139, 0.9, -0.43], [0.12, 0.945, -0.42], [0.06, 0.94, -0.44]] as P3[])], { sub: 1, subV: 2 });
      // Lame de couleur sous le menton, qui remonte vers le tube.
      F.de(corps).voile([[[0.134, 0.786, -0.475], [0.142, 0.762, -0.47], [0.128, 0.748, -0.46]], [[0.108, 0.744, -0.55], [0.112, 0.722, -0.553], [0.098, 0.714, -0.53]], [[0.056, 0.71, -0.603], [0.058, 0.69, -0.606], [0.05, 0.688, -0.57]], [[0.05, 0.71, -0.606], [0.05, 0.69, -0.608], [0.045, 0.688, -0.57]]], { sub: 2, subV: 1 });
      F.de(NOIR).voile([[[0, 0.712, -0.598], [0.054, 0.712, -0.6]], [[0, 0.694, -0.6], [0.054, 0.692, -0.604]], [[0, 0.694, -0.55], [0.05, 0.69, -0.55]]], { sub: 1, subV: 1 });
      F.de(PLASTIQUE).barre([G.xT, 0.87, -0.49], [0.12, 0.87, -0.53], 0.012, 0.012, 8);
      F.de(PLASTIQUE).barre([G.xT, 0.78, -0.45], [0.09, 0.745, -0.53], 0.009, 0.009, 8);
      F.de(ACIER).galet([0.012, 0.004, 0.012], [0.05, 0.948, -0.535], [0.7, 0, 0], 0.002, 1).galet([0.012, 0.004, 0.012], [0.06, 0.968, -0.512], [0.6, 0, 0], 0.002, 1);
    });
    // Platine noire posée sur le sourcil, rainurée, qui monte au compteur.
    const P = matiere(0x26282d, 0.5, 0.3);
    F.de(P).voile([[[-0.048, 0.915, -0.592], [0, 0.908, -0.605], [0.048, 0.915, -0.592]], [[-0.068, 0.952, -0.54], [0, 0.957, -0.55], [0.068, 0.952, -0.54]], [[-0.074, 0.968, -0.505], [0, 0.974, -0.515], [0.074, 0.968, -0.505]]], { sub: 2, subV: 2 });
    F.de(NOIR).voile([[[-0.018, 0.928, -0.588], [0.018, 0.928, -0.588]], [[-0.024, 0.962, -0.543], [0.024, 0.962, -0.543]], [[-0.025, 0.972, -0.521], [0.025, 0.972, -0.521]]], { sub: 2, subV: 1 });
  }),
  caisse: (o) => {
    const { F, G } = o, { corps } = G.C;
    brasPlein(o, matiere(0x1c1d21, 0.5, 0.35), 0.45);
    // Réservoir plus long et plus plat, qui descend en pointe entre selle et écope.
    o.corps(corps, { haut: [[-0.35, 0.89], [-0.27, 0.955], [-0.12, 0.99], [0.0, 0.972], [0.1, 0.92], [0.2, 0.825]], bas: [[-0.35, 0.84], [-0.2, 0.83], [-0.05, 0.79], [0.08, 0.74], [0.2, 0.75]], large: [[-0.35, 0.09], [-0.24, 0.155], [-0.1, 0.172], [0.04, 0.14], [0.2, 0.085]], e: 3.2, wb: 0.75, wt: 0.55, ym: 0.45 });
    F.de(NOIR).voile([[[-0.05, 0.93, -0.36], [0, 0.945, -0.36], [0.05, 0.93, -0.36]], [[-0.062, 0.97, -0.26], [0, 0.985, -0.26], [0.062, 0.97, -0.26]], [[-0.05, 0.994, -0.16], [0, 0.999, -0.16], [0.05, 0.994, -0.16]]], { sub: 2 });
    o.bouchon(0.993, -0.1, 0.02);
    fond(o, [[-0.36, 0.86], [-0.02, 0.8], [0.12, 0.72], [-0.1, 0.66], [-0.34, 0.7]], 0.15);
    // Écope : grand panneau noir en flèche, arête haute, bouche grillagée à l'avant.
    const S = o.surface([[0.17, 0.68, -0.45], [0.2, 0.78, -0.39], [0.2, 0.835, -0.3], [0.198, 0.88, -0.15], [0.192, 0.78, -0.18], [0.172, 0.88, 0.0], [0.165, 0.79, 0.0], [0.142, 0.77, 0.1]]);
    const bouche: P2[] = [[-0.312, 0.832], [-0.368, 0.822], [-0.436, 0.712], [-0.4, 0.704], [-0.335, 0.765]];
    o.sym(() => {
      o.peau(NOIR, [[-0.445, 0.678], [-0.462, 0.7], [-0.4, 0.822], [-0.352, 0.862], [-0.16, 0.89], [-0.045, 0.9], [0.055, 0.84], [0.105, 0.785], [0.075, 0.718], [-0.08, 0.755], [-0.26, 0.735]], S, { ep: 0.035, pas: 0.06, trous: [bouche] });
      o.peau(GRILLE, bouche, S, { d: -0.009, ep: -0.009, pas: 0.05 });
      for (let i = 1; i < 9; i++) { const t = i / 9; o.filet(MAILLE, [[-0.32 - 0.084 * t, 0.824 - 0.112 * t], [-0.37 - 0.064 * t, 0.818 - 0.102 * t]], 0.0011, S, -0.0078); }
      // Pli du flanc et pastille du réservoir.
      o.filet(matiere(0x2c2e33, 0.4, 0.3), [[-0.4, 0.832], [-0.345, 0.868], [-0.16, 0.896], [-0.045, 0.906], [0.05, 0.848]], 0.0045, S, 0.004);
      F.de(CHROME).tour([[0, 0.02], [0.004, 0.019], [0.005, 0.015]], { seg: 18, p: [S.h(-0.19, 0.835) - 0.001, 0.835, -0.19] });
      F.de(NOIRVERNIS).tour([[0.003, 0.015], [0.004, 0]], { seg: 14, p: [S.h(-0.19, 0.835) - 0.001, 0.835, -0.19] });
      // Cache de radiateur, qui porte le clignotant.
      const R = o.surface([[0.165, 0.67, -0.41], [0.172, 0.6, -0.4], [0.165, 0.46, -0.35], [0.178, 0.66, -0.3], [0.178, 0.5, -0.29]]);
      o.peau(NOIR, [[-0.415, 0.655], [-0.395, 0.672], [-0.3, 0.65], [-0.275, 0.62], [-0.27, 0.5], [-0.3, 0.468], [-0.33, 0.462], [-0.418, 0.605]], R, { ep: 0.02 });
      for (const [z, y] of [[-0.345, 0.625], [-0.315, 0.51]] as const) F.de(TROU).barre([0.168, y, z], [0.177, y, z], 0.011, 0.011, 10);
      const C = o.surface([[0.12, 0.66, 0.05], [0.14, 0.73, 0.2], [0.11, 0.72, 0.4], [0.09, 0.78, 0.5]]);
      o.peau(NOIR, [[0.0, 0.74], [0.14, 0.77], [0.42, 0.79], [0.55, 0.77], [0.34, 0.69], [0.2, 0.6], [0.08, 0.63]], C, { ep: 0.02 });
    });
    clignos(o, 0.172, 0.665, -0.325);
    selleMesange(o, NOIR);
    return { stop: [0, 0.92, 0.925], stopTaille: [0.09, 0.035, 0.02] };
  },
};

export const NUS_2000: Record<string, PortraitMoto> = { mono125: SORA, mesange_mt: MESANGE, mesange_mt18: MESANGE18, guepier600: GUEPIER, nobushi600: NOBUSHI, roadster: ASTORE, bourdon: BOURDON, fauvette650: FAUVETTE };
