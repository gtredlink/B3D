/** Trois roadsters moyens que leur silhouette commune confondait : le bicylindre à treillis et masque ramassé, le quatre-cylindres à pot haut, le quatre-cylindres air-huile à berceau rouge. */
import { ACIER, ALU, CHROME, NOIRMAT, PLASTIQUE, anodise, matiere, type P3 } from "../motoFormes.ts";
import type { OutilsMoto, PortraitMoto } from "../motoPortraits.ts";
import { ARGENT, GRAPHITE, GRIS, MOULE, NOIRVERNIS, OPTIQUE, bloc, brasPlein, collecteurs, fond, gardeBoueCourt, radiateur, repere } from "./commun.ts";

const SOMBRE = matiere(0x1d1f23, 0.55, 0.25), NOIR = matiere(0x17181b, 0.65, 0.2), FUME = matiere(0x20252c, 0.05), ALUMOTEUR = matiere(0x9a9ea5, 0.36, 0.8), AILE = matiere(0x464a52, 0.42, 0.45, 0.6), INOX = matiere(0x8f7f6c, 0.3, 0.95);
const clignos = (o: OutilsMoto, x: number, y: number, z: number) => o.sym(() => o.clignotant([x, y, z], [x + 0.085, y + 0.004, z - 0.004]));

/** Bicylindre calé à 270° : masque anguleux bas, ailes latérales qui débordent le radiateur, réservoir bossu, selle à deux étages, pointe haute, pot ventral. */
const MESANGE: PortraitMoto = {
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
      o.peau(OPTIQUE, [[0, 0.822], [0.038, 0.835], [0.05, 0.885], [0.03, 0.908], [0, 0.912]], S, { d: 0.005 });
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
    // Selle en deux étages : assise basse du pilote, marche, petit coussin passager.
    o.assise([[0.06, 0.78, 0.845, 0.07, 3], [0.14, 0.755, 0.805, 0.115, 3.4, 0.85], [0.3, 0.755, 0.805, 0.14, 3.6, 0.85], [0.44, 0.775, 0.835, 0.125, 3.4], [0.52, 0.8, 0.875, 0.095, 3.2]]);
    o.assise([[0.52, 0.85, 0.9, 0.09, 3], [0.6, 0.87, 0.945, 0.11, 3.4], [0.74, 0.9, 0.965, 0.085, 3.2], [0.82, 0.92, 0.965, 0.05, 3]]);
    o.corps(corps, { haut: [[0.4, 0.8], [0.56, 0.875], [0.72, 0.92], [0.86, 0.945], [0.93, 0.945]], bas: [[0.4, 0.74], [0.56, 0.76], [0.72, 0.83], [0.86, 0.9], [0.93, 0.92]], large: [[0.4, 0.1], [0.56, 0.12], [0.72, 0.095], [0.86, 0.06], [0.93, 0.03]], e: 3, wb: 0.6, wt: 0.75 });
    o.supportPlaque([0, 0.86, 0.74], [0, 0.7, 1.0]);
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

export const NUS_2000: Record<string, PortraitMoto> = { mono125: SORA, mesange_mt: MESANGE, guepier600: GUEPIER, nobushi600: NOBUSHI, roadster: ASTORE, bourdon: BOURDON, fauvette650: FAUVETTE };
