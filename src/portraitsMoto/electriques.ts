// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Portraits de six électriques : néo-rétro à moteur-roue, sportive dépouillée, petit café racer, roadster trapu, flat-track et roadster au profil effilé. */
import { ALU, CHROME, NOIRMAT, anodise, matiere, type Matiere, type P3 } from "../motoFormes.ts";
import type { OutilsMoto, PortraitMoto } from "../motoPortraits.ts";
import { BRONZE, FEU, GRAPHITE, GRIS, JOUR, MOULE, NOIRVERNIS, OPTIQUE, TROU, brasPlein, flanc, gardeBoueCourt, repere } from "./commun.ts";

const NOIR = matiere(0x16171a, 0.55, 0.25), SELLE_CUIR = matiere(0x4a2a1c, 0.62), CUIVRE = matiere(0xb97a46, 0.28, 0.95), BAC = matiere(0x2b2d32, 0.55, 0.45);
const tubes = (o: OutilsMoto, m: Matiere, l: [P3, P3, number?][]) => { o.F.de(m); o.sym(() => { for (const [a, b, r = 0.014] of l) o.F.barre(a, b, r, r, 10); }); };
/** Moteur rond dans l'axe du bras oscillant, flasques cerclées. */
function moteurRond(o: OutilsMoto, y: number, z: number, r: number, large: number, flasque: Matiere = GRIS) {
  const { F, G } = o;
  F.de(GRAPHITE).barre([-large / 2, y, z], [large / 2, y, z], r, r, 28);
  for (const s of [-1, 1]) o.couvercle(flasque, s * (large / 2), y, z, r * 0.8, { ep: 0.022, bord: G.C.accent });
  F.de(BAC).galet([large * 0.8, 0.1, 0.16], [0, y + r * 0.9, z - 0.04], [0.25, 0, 0], 0.025, 2);
}
/** Lampe ronde cerclée, à l'axe `p` (face vers l'avant). */
function lampeRonde(o: OutilsMoto, p: P3, r: number, coque: Matiere, cercle: Matiere) {
  const { F } = o, t = (m: Matiere, r0: number, r1: number, d: number) => F.de(m).tour([[d - 0.022, r0], [d, r0], [d + 0.002, r1]], { seg: 32, p, rot: [0, Math.PI / 2, 0], vif: true });
  F.de(coque).tube([[0, p[1], p[2] + 0.01], [0, p[1], p[2] + 0.05], [0, p[1] + 0.005, p[2] + 0.09]], [r, r * 0.82, r * 0.42], { n: 28, sub: 3 });
  t(cercle, r * 1.06, r * 0.86, -0.004); t(NOIRVERNIS, r * 0.86, 0, 0); t(JOUR, r * 0.8, r * 0.66, 0.004); t(TROU, r * 0.66, 0, 0.005);
  F.de(OPTIQUE).galet([r * 1.1, r * 0.36, 0.012], [0, p[1] + r * 0.2, p[2] - 0.006], [0, 0, 0], 0.01, 1).galet([r * 0.9, r * 0.26, 0.012], [0, p[1] - r * 0.3, p[2] - 0.006], [0, 0, 0], 0.01, 1);
}
/** Attaches de la lampe aux tubes de fourche et clignotants. */
function pattesLampe(o: OutilsMoto, y: number, z: number, r: number, m: Matiere) {
  const { F, G } = o;
  F.de(m); o.sym(() => { F.barre([G.xT, y - 0.01, z + 0.12], [r * 0.95, y, z + 0.035], 0.009, 0.009, 8); o.clignotant([G.xT + 0.008, y - 0.07, z + 0.13], [G.xT + 0.075, y - 0.068, z + 0.12]); });
}
/** Fourreaux apparents, peints dans la teinte d'une fourche classique. */
const fourreaux = (o: OutilsMoto, m: Matiere) => { const { F, G } = o; F.de(m).sym(() => F.barre([G.xT, 0.03 * Math.cos(G.eps), 0.03 * Math.sin(G.eps)], [G.xT, -0.2 * Math.cos(G.eps), -0.2 * Math.sin(G.eps)], 0.024, 0.024, 14)); };

/** Néo-rétro suédois : grosse malle de batterie nervurée de chrome dans un double berceau, goutte noire, selle plate de cuir, roues à rayons et moteur au moyeu. */
const KLASSIKER: PortraitMoto = {
  reglage: (G) => {
    G.hs = 0.83; G.bassin = [0.945, 0.29]; G.poignee = [0.345, 0.17, 0.12]; G.pied = [0.205, 0.4, 0.25];
    G.rayons = true; G.inv = false; G.disques = 1; G.disqueAr = true; G.rDisque = 0.15; G.transmission = "moyeu"; G.amortisseurs = 2;
    G.amorto = { haut: [0.74, 0.46], bas: [G.rAr + 0.05, G.zAr - 0.08] }; G.zQ = 0.86; G.hQ = 0.86; G.retros = { rond: true, h: 0.15 };
    G.C.jante = CHROME; G.C.ressort = CHROME; G.C.fourche = CHROME; G.C.cadre = NOIRMAT; G.C.selle = SELLE_CUIR; G.teintes = { frette: ALU, bras: NOIR, platine: NOIR };
  },
  gardeBoue: (o) => gardeBoueCourt(o, CHROME, 0.5, 1.0, 0.04, 0.7),
  moteur: (o) => {
    const { F } = o;
    // Malle haute à ailettes chromées, coffre bas nervuré et médaillon rond.
    F.de(BAC).galet([0.26, 0.2, 0.42], [0, 0.58, -0.12], [0.04, 0, 0], 0.045, 3).galet([0.29, 0.23, 0.45], [0, 0.365, -0.11], [0.08, 0, 0], 0.05, 3);
    F.sym(() => {
      for (let i = 0; i < 5; i++) F.de(CHROME).galet([0.012, 0.012, 0.3 - i * 0.012], [0.134, 0.645 - i * 0.033, -0.14], [0.04, 0, 0], 0.005, 1);
      for (let i = 0; i < 5; i++) F.de(GRAPHITE).galet([0.012, 0.014, 0.36], [0.148, 0.44 - i * 0.04, -0.11], [0.08, 0, 0], 0.005, 1);
    });
    o.couvercle(CHROME, 0.152, 0.37, -0.1, 0.055, { ep: 0.018, bord: NOIR, vis: 3 }); o.couvercle(CHROME, -0.152, 0.37, -0.1, 0.055, { ep: 0.018, bord: NOIR, vis: 3 });
    F.de(NOIRMAT).galet([0.2, 0.05, 0.36], [0, 0.23, -0.08], [0.06, 0, 0], 0.02, 2);
    return [];
  },
  echappement: () => {},
  cadre: (o) => tubes(o, NOIRMAT, [[[0.04, 0.85, -0.4], [0.165, 0.68, -0.36], 0.016], [[0.165, 0.68, -0.36], [0.165, 0.25, -0.28], 0.016], [[0.165, 0.25, -0.28], [0.16, 0.23, 0.12], 0.016], [[0.16, 0.23, 0.12], [0.11, 0.4, 0.2], 0.016], [[0.11, 0.4, 0.2], [0.1, 0.74, 0.2], 0.015], [[0.05, 0.86, -0.38], [0.1, 0.77, 0.16], 0.015], [[0.1, 0.74, 0.2], [0.1, 0.76, 0.68], 0.012], [[0.115, 0.42, 0.2], [0.1, 0.74, 0.55], 0.012]]),
  tete: (o) => {
    fourreaux(o, CHROME);
    repere(o, "colonne", () => {
      const { F, G } = o, z = G.zPiv - 0.17, y = 0.885;
      lampeRonde(o, [0, y, z], 0.098, CHROME, CHROME); pattesLampe(o, y, z, 0.098, CHROME);
      F.de(NOIR).galet([0.15, 0.09, 0.05], [0, y + 0.145, z + 0.09], [-0.5, 0, 0], 0.014, 2);
    });
  },
  caisse: (o) => {
    const { F, G } = o, { corps } = G.C;
    o.corps(corps, { haut: [[-0.41, 0.86], [-0.33, 0.95], [-0.2, 0.978], [-0.06, 0.95], [0.06, 0.9], [0.13, 0.845]], bas: [[-0.41, 0.8], [-0.34, 0.735], [-0.18, 0.705], [0.0, 0.715], [0.13, 0.775]], large: [[-0.41, 0.05], [-0.34, 0.12], [-0.2, 0.15], [-0.04, 0.13], [0.06, 0.1], [0.13, 0.07]], e: 2.5, wb: 0.75, wt: 0.6 });
    o.bouchon(0.975, -0.2, 0.05);
    o.assise([[0.1, 0.8, 0.842, 0.075, 3], [0.18, 0.775, 0.838, 0.12, 3.6, 0.9], [0.42, 0.775, 0.838, 0.125, 3.6, 0.9], [0.66, 0.79, 0.853, 0.11, 3.6, 0.9], [0.74, 0.815, 0.855, 0.06, 3]]);
    // Flancs latéraux triangulaires sous la selle, porte-bagages chromé et feu.
    const S = o.surface([[0.125, 0.76, 0.14], [0.135, 0.66, 0.2], [0.12, 0.74, 0.4]]);
    o.sym(() => { o.peau(NOIR, [[0.12, 0.775], [0.42, 0.765], [0.3, 0.66], [0.2, 0.55], [0.13, 0.6]], S, { ep: 0.03 }); F.de(CHROME).tube([[0.11, 0.84, 0.52], [0.125, 0.875, 0.72], [0.1, 0.88, 0.89], [0.02, 0.88, 0.92]], 0.009, { n: 8, sub: 3 }); });
    for (const z of [0.76, 0.84]) F.de(CHROME).barre([-0.11, 0.875, z], [0.11, 0.875, z], 0.006, 0.006, 8);
    F.de(CHROME); o.gardeBoueArriere(CHROME, 0.15, 1.25, 0.035, 0.035);
    F.de(FEU).galet([0.09, 0.05, 0.035], [0, 0.805, 0.93], [0.15, 0, 0], 0.012, 2); o.supportPlaque([0, 0.78, 0.9], [0, 0.66, 1.0]);
    return { stop: [0, 0.807, 0.95], stopTaille: [0.075, 0.036, 0.012] };
  },
};

/** Sportive dépouillée : bec pointu au-dessus d'un phare effilé, flancs tranchants en deux teintes, poutre d'aluminium et coque haute relevée. */
const VIDYUT: PortraitMoto = {
  reglage: (G) => {
    G.hs = 0.8; G.bassin = [0.915, 0.28]; G.poignee = [0.33, 0.1, 0.1]; G.zQ = 0.84; G.hQ = 0.94; G.disques = 1; G.rDisque = 0.16; G.amortisseurs = 1;
    G.dessinJante = { n: 5, forme: "Y", l: 0.012, y: 0.35 }; G.C.fourche = anodise(0x2a2c31); G.C.ressort = G.C.accent; G.C.cadre = NOIRMAT; G.teintes = { frette: GRAPHITE, bras: NOIR, platine: NOIR, couronne: GRIS };
  },
  gardeBoue: (o) => gardeBoueCourt(o, o.G.C.corps, 0.5, 1.0, 0.08, 0.4),
  moteur: (o) => {
    const { F } = o;
    F.de(BAC).plaque([[-0.34, 0.6], [-0.22, 0.7], [0.1, 0.66], [0.13, 0.4], [0.04, 0.27], [-0.24, 0.25], [-0.36, 0.4]], 0, 0.24, 0.028);
    F.de(o.G.C.accent).sym(() => F.galet([0.012, 0.012, 0.34], [0.126, 0.36, -0.12], [0.12, 0, 0], 0.005, 1));
    F.de(ALU).sym(() => { for (let i = 0; i < 6; i++) F.galet([0.012, 0.12, 0.014], [0.124, 0.5, -0.27 + i * 0.06], [-0.35, 0, 0], 0.005, 1); });
    moteurRond(o, 0.35, 0.14, 0.09, 0.23);
    F.de(NOIRMAT).coque([[-0.32, 0.22, 0.29, 0.06, 4], [-0.24, 0.18, 0.27, 0.11, 4, 0.7], [0.04, 0.17, 0.25, 0.11, 4, 0.7], [0.18, 0.22, 0.28, 0.07, 4]], { n: 14, sub: 2 });
    return [];
  },
  echappement: () => {},
  cadre: (o) => tubes(o, ALU, [[[0.075, 0.86, -0.4], [0.165, 0.7, -0.14], 0.028], [[0.165, 0.7, -0.14], [0.15, 0.5, 0.14], 0.028], [[0.15, 0.5, 0.14], [0.14, 0.35, 0.16], 0.02], [[0.13, 0.62, 0.08], [0.09, 0.85, 0.5], 0.013], [[0.1, 0.45, 0.16], [0.09, 0.83, 0.55], 0.01]]),
  tete: (o) => repere(o, "colonne", () => {
    const { F, G } = o, z = G.zPiv - 0.18, y = 0.875;
    F.de(NOIR).coque([[z + 0.01, y - 0.085, y + 0.0, 0.05, 3], [z + 0.1, y - 0.09, y + 0.035, 0.07, 3], [z + 0.16, y - 0.05, y + 0.03, 0.04, 3]], { n: 16, sub: 2 });
    F.de(G.C.corps).coque([[z - 0.04, y - 0.012, y + 0.012, 0.02, 3], [z + 0.02, y - 0.012, y + 0.065, 0.07, 3.4], [z + 0.11, y - 0.005, y + 0.09, 0.085, 3.4], [z + 0.17, y + 0.0, y + 0.06, 0.05, 3]], { n: 20, sub: 3 });
    F.de(NOIRVERNIS).galet([0.12, 0.07, 0.03], [0, y - 0.035, z - 0.006], [0.1, 0, 0], 0.02, 2);
    F.de(JOUR).galet([0.105, 0.01, 0.012], [0, y - 0.008, z - 0.022], [0.1, 0, 0], 0.005, 1);
    F.de(OPTIQUE).galet([0.075, 0.026, 0.012], [0, y - 0.042, z - 0.02], [0.1, 0, 0], 0.008, 1);
    o.V.de(NOIRVERNIS).voile([[[-0.072, y + 0.07, z + 0.06], [0, y + 0.09, z + 0.045], [0.072, y + 0.07, z + 0.06]], [[-0.05, y + 0.14, z + 0.12], [0, y + 0.155, z + 0.11], [0.05, y + 0.14, z + 0.12]]], { sub: 3 });
    F.de(NOIR); o.sym(() => { F.barre([G.xT, y - 0.02, z + 0.12], [0.07, y - 0.02, z + 0.08], 0.01, 0.01, 8); o.clignotant([G.xT + 0.01, y + 0.02, z + 0.13], [G.xT + 0.09, y + 0.025, z + 0.14]); });
  }),
  caisse: (o) => {
    const { F, G } = o, { corps, accent } = G.C;
    o.corps(corps, { haut: [[-0.44, 0.91], [-0.32, 0.975], [-0.2, 0.985], [-0.04, 0.9], [0.09, 0.825]], bas: [[-0.44, 0.82], [-0.3, 0.75], [-0.08, 0.72], [0.09, 0.745]], large: [[-0.44, 0.07], [-0.3, 0.13], [-0.14, 0.14], [0.0, 0.105], [0.09, 0.08]], e: 3.6, wb: 0.7, wt: 0.45 });
    F.de(NOIR).galet([0.06, 0.012, 0.3], [0, 0.985, -0.2], [0.16, 0, 0], 0.006, 1);
    const S = o.surface([[0.185, 0.72, -0.46], [0.175, 0.86, -0.34], [0.19, 0.68, -0.28], [0.17, 0.74, -0.1], [0.145, 0.82, 0.0]]);
    o.sym(() => {
      o.peau(corps, [[-0.54, 0.77], [-0.42, 0.9], [-0.22, 0.89], [-0.02, 0.8], [-0.14, 0.73], [-0.28, 0.71], [-0.33, 0.62], [-0.44, 0.64]], S, { ep: 0.03 });
      o.peau(accent, [[-0.5, 0.775], [-0.38, 0.85], [-0.2, 0.83], [-0.3, 0.765], [-0.42, 0.72]], S, { d: 0.004 });
      const Q = o.surface([[0.125, 0.79, 0.36], [0.1, 0.87, 0.62], [0.06, 0.93, 0.84]]);
      o.peau(corps, [[0.3, 0.73], [0.42, 0.79], [0.62, 0.87], [0.86, 0.955], [0.8, 0.875], [0.62, 0.8], [0.44, 0.72]], Q, { ep: 0.032 });
      o.peau(accent, [[0.46, 0.79], [0.62, 0.84], [0.78, 0.905], [0.66, 0.822], [0.52, 0.775]], Q, { d: 0.004 });
    });
    o.assise([[0.07, 0.76, 0.812, 0.07, 3], [0.18, 0.745, 0.805, 0.125, 3.6, 0.9], [0.36, 0.755, 0.815, 0.11, 3.6, 0.9], [0.46, 0.8, 0.87, 0.085, 3]]);
    o.assise([[0.45, 0.82, 0.885, 0.085, 3], [0.55, 0.85, 0.925, 0.1, 3.6], [0.7, 0.895, 0.945, 0.075, 3.4], [0.8, 0.92, 0.945, 0.045, 3]]);
    F.de(FEU).galet([0.09, 0.022, 0.03], [0, 0.935, 0.84], [0.3, 0, 0], 0.008, 1); o.supportPlaque([0, 0.85, 0.66], [0, 0.66, 0.99]);
    return { stop: [0, 0.937, 0.858], stopTaille: [0.075, 0.018, 0.012] };
  },
};

/** Petit café racer : phare rond à couronne blanche, goutte noire à joue d'argent en coin, sabot d'argent autour du moteur et selle courte à poignée. */
const SHANFENG: PortraitMoto = {
  reglage: (G) => {
    G.hs = 0.81; G.bassin = [0.915, 0.27]; G.poignee = [0.335, 0.14, 0.11]; G.zQ = 0.76; G.hQ = 0.87; G.disques = 1; G.rDisque = 0.12; G.disqueAr = true; G.amortisseurs = 1;
    G.dessinJante = { n: 6, forme: "double", l: 0.01, y: 0.3 }; G.C.fourche = anodise(0x8a8176); G.C.cadre = NOIRMAT; G.C.ressort = ALU; G.retros = { rond: true, h: 0.12 }; G.teintes = { frette: NOIR, bras: MOULE, platine: ALU };
  },
  gardeBoue: (o) => gardeBoueCourt(o, NOIR, 0.45, 0.9, 0.05, 0.5),
  moteur: (o) => {
    const { F, G } = o, argent = matiere(0xb9bdc3, 0.34, 0.8);
    F.de(BAC).galet([0.22, 0.36, 0.42], [0, 0.52, -0.1], [0.12, 0, 0], 0.06, 3);
    F.de(NOIRVERNIS).sym(() => F.galet([0.012, 0.2, 0.28], [0.11, 0.54, -0.11], [0.12, 0, 0], 0.005, 2));
    F.de(NOIRMAT).galet([0.21, 0.09, 0.08], [0, 0.3, -0.27], [-0.3, 0, 0], 0.02, 2);
    o.sym(() => { const S = o.surface([[0.13, 0.34, -0.28], [0.14, 0.3, 0.0], [0.12, 0.45, 0.12], [0.125, 0.4, -0.15]]); o.peau(argent, [[-0.33, 0.3], [-0.24, 0.24], [0.08, 0.24], [0.19, 0.36], [0.14, 0.47], [0.02, 0.36], [-0.26, 0.37]], S, { ep: 0.028 }); o.peau(TROU, [[-0.22, 0.29], [-0.08, 0.28], [-0.08, 0.31], [-0.22, 0.32]], S, { d: 0.003 }); });
    F.de(GRIS).barre([-0.12, 0.35, 0.09], [0.12, 0.35, 0.09], 0.07, 0.07, 24);
    for (const s of [-1, 1]) o.couvercle(argent, s * 0.122, 0.35, 0.09, 0.056, { ep: 0.02, bord: G.C.accent, vis: 5 });
    return [];
  },
  echappement: () => {},
  cadre: (o) => tubes(o, NOIRMAT, [[[0.04, 0.85, -0.39], [0.11, 0.62, 0.06], 0.02], [[0.11, 0.62, 0.06], [0.12, 0.38, 0.14], 0.018], [[0.05, 0.8, -0.38], [0.1, 0.62, -0.27], 0.016], [[0.1, 0.62, -0.27], [0.11, 0.3, -0.28], 0.014], [[0.11, 0.65, 0.07], [0.09, 0.8, 0.62], 0.012], [[0.12, 0.45, 0.14], [0.09, 0.8, 0.5], 0.011]]),
  tete: (o) => { fourreaux(o, anodise(0x8a8176)); repere(o, "colonne", () => { const { G } = o, z = G.zPiv - 0.175, y = 0.855; lampeRonde(o, [0, y, z], 0.092, NOIR, ALU); pattesLampe(o, y, z, 0.092, NOIR); }); },
  caisse: (o) => {
    const { F, G } = o, { corps, accent } = G.C, argent = matiere(0xc3c6cb, 0.3, 0.75);
    const reservoir = { haut: [[-0.4, 0.855], [-0.3, 0.945], [-0.16, 0.95], [0.0, 0.87], [0.09, 0.815]] as const, bas: [[-0.4, 0.8], [-0.28, 0.74], [-0.08, 0.72], [0.09, 0.76]] as const, large: [[-0.4, 0.06], [-0.28, 0.12], [-0.14, 0.135], [0.0, 0.1], [0.09, 0.075]] as const, e: 2.7, wb: 0.72, wt: 0.6 };
    o.corps(corps, reservoir); o.bouchon(0.952, -0.18, 0.02);
    const { S } = flanc(reservoir);
    o.sym(() => {
      o.filet(accent, [[-0.33, 0.905], [-0.2, 0.918], [-0.05, 0.88]], 0.004, S, 0.003);
      const J = o.surface([[0.145, 0.74, -0.38], [0.15, 0.8, -0.3], [0.14, 0.68, -0.18], [0.13, 0.72, -0.06]]);
      o.peau(argent, [[-0.42, 0.8], [-0.26, 0.8], [-0.04, 0.73], [-0.16, 0.655], [-0.36, 0.69]], J, { ep: 0.03 });
      o.peau(NOIRVERNIS, [[-0.35, 0.755], [-0.24, 0.757], [-0.14, 0.72], [-0.3, 0.722]], J, { d: 0.003 });
      const Q = o.surface([[0.12, 0.76, 0.34], [0.11, 0.78, 0.56], [0.08, 0.82, 0.68]]);
      o.peau(argent, [[0.24, 0.71], [0.4, 0.78], [0.66, 0.815], [0.62, 0.755], [0.4, 0.69]], Q, { ep: 0.028 });
      F.de(ALU).tube([[0.1, 0.83, 0.5], [0.125, 0.87, 0.64], [0.1, 0.885, 0.75], [0.02, 0.888, 0.77]], 0.01, { n: 8, sub: 3 });
    });
    o.assise([[0.07, 0.78, 0.825, 0.065, 3], [0.17, 0.755, 0.81, 0.115, 3.4, 0.9], [0.36, 0.765, 0.82, 0.12, 3.4, 0.9], [0.55, 0.78, 0.85, 0.11, 3.4, 0.9], [0.68, 0.81, 0.86, 0.075, 3]]);
    F.de(NOIRMAT); o.gardeBoueArriere(NOIR, 0.45, 1.3, 0.03, 0.03);
    F.de(FEU).galet([0.1, 0.035, 0.03], [0, 0.82, 0.73], [0.2, 0, 0], 0.01, 2); o.supportPlaque([0, 0.77, 0.66], [0, 0.6, 0.93]);
    return { stop: [0, 0.822, 0.748], stopTaille: [0.085, 0.025, 0.012] };
  },
};

/** Roadster trapu : grand carénage latéral anguleux d'un seul tenant, turbine cuivrée sur le flanc, nez court à saute-vent noir et queue relevée. */
const COSTAUD: PortraitMoto = {
  reglage: (G) => {
    G.hs = 0.81; G.bassin = [0.92, 0.27]; G.poignee = [0.345, 0.13, 0.105]; G.zQ = 0.84; G.hQ = 0.93; G.disques = 1; G.rDisque = 0.14; G.disqueAr = true; G.amortisseurs = 1; G.lAr = 0.17;
    G.dessinJante = { n: 7, forme: "droite", l: 0.012 }; G.C.fourche = anodise(0x2a2c31); G.C.cadre = NOIRMAT; G.C.ressort = G.C.accent; G.teintes = { frette: GRAPHITE, bras: NOIR, platine: ALU, etrier: CUIVRE };
  },
  gardeBoue: (o) => gardeBoueCourt(o, o.G.C.corps, 0.55, 1.0, 0.14, 0.45),
  moteur: (o) => {
    const { F } = o;
    F.de(BAC).galet([0.22, 0.32, 0.4], [0, 0.44, -0.08], [0.08, 0, 0], 0.05, 3);
    moteurRond(o, 0.31, 0.17, 0.075, 0.2, GRAPHITE);
    return [];
  },
  echappement: () => {},
  cadre: (o) => tubes(o, NOIRMAT, [[[0.05, 0.86, -0.39], [0.12, 0.7, 0.06], 0.022], [[0.12, 0.7, 0.06], [0.13, 0.4, 0.16], 0.022], [[0.12, 0.7, 0.06], [0.09, 0.84, 0.55], 0.012], [[0.13, 0.45, 0.16], [0.09, 0.84, 0.6], 0.012]]),
  tete: (o) => repere(o, "colonne", () => {
    const { F, G } = o, z = G.zPiv - 0.17, y = 0.88;
    F.de(G.C.corps).coque([[z, y - 0.075, y + 0.03, 0.045, 4], [z + 0.05, y - 0.1, y + 0.085, 0.1, 4], [z + 0.14, y - 0.07, y + 0.1, 0.085, 3.4], [z + 0.18, y - 0.03, y + 0.06, 0.045, 3]], { n: 20, sub: 2 });
    F.de(NOIRVERNIS).galet([0.11, 0.085, 0.02], [0, y - 0.025, z - 0.004], [0.12, 0, 0], 0.016, 2);
    F.de(OPTIQUE).galet([0.075, 0.028, 0.012], [0, y - 0.035, z - 0.016], [0.12, 0, 0], 0.01, 1);
    F.de(JOUR).galet([0.09, 0.009, 0.012], [0, y + 0.006, z - 0.016], [0.12, 0, 0], 0.004, 1);
    o.V.de(NOIRVERNIS).voile([[[-0.085, y + 0.075, z + 0.05], [0, y + 0.095, z + 0.03], [0.085, y + 0.075, z + 0.05]], [[-0.065, y + 0.16, z + 0.11], [0, y + 0.185, z + 0.1], [0.065, y + 0.16, z + 0.11]]], { sub: 3 });
    F.de(NOIR); o.sym(() => { F.barre([G.xT, y - 0.02, z + 0.12], [0.07, y - 0.02, z + 0.08], 0.01, 0.01, 8); o.clignotant([G.xT + 0.01, y, z + 0.13], [G.xT + 0.085, y + 0.003, z + 0.14]); });
  }),
  caisse: (o) => {
    const { F, G } = o, { corps, accent } = G.C;
    o.corps(corps, { haut: [[-0.42, 0.92], [-0.3, 0.985], [-0.16, 0.975], [0.02, 0.87], [0.1, 0.82]], bas: [[-0.42, 0.82], [-0.28, 0.74], [-0.05, 0.72], [0.1, 0.755]], large: [[-0.42, 0.085], [-0.3, 0.14], [-0.14, 0.15], [0.0, 0.115], [0.1, 0.085]], e: 3.4, wb: 0.8, wt: 0.55 });
    F.de(NOIRMAT).galet([0.13, 0.025, 0.14], [0, 0.985, -0.19], [0.14, 0, 0], 0.012, 2);
    const S = o.surface([[0.165, 0.74, -0.46], [0.16, 0.9, -0.3], [0.17, 0.55, -0.34], [0.175, 0.5, -0.08], [0.165, 0.32, -0.12], [0.135, 0.55, 0.14]]);
    o.sym(() => {
      o.peau(corps, [[-0.52, 0.82], [-0.34, 0.92], [-0.12, 0.83], [0.08, 0.72], [0.14, 0.45], [0.07, 0.28], [-0.2, 0.24], [-0.36, 0.34], [-0.34, 0.56], [-0.44, 0.66]], S, { ep: 0.045 });
      o.peau(NOIRVERNIS, [[-0.33, 0.55], [-0.05, 0.72], [0.02, 0.69], [-0.27, 0.51]], S, { d: 0.004 });
      o.peau(accent, [[-0.33, 0.34], [-0.2, 0.265], [0.04, 0.3], [0.02, 0.325], [-0.21, 0.3], [-0.3, 0.36]], S, { d: 0.005 });
      const Q = o.surface([[0.12, 0.78, 0.34], [0.1, 0.87, 0.62], [0.06, 0.92, 0.84]]);
      o.peau(corps, [[0.28, 0.73], [0.42, 0.8], [0.64, 0.87], [0.86, 0.945], [0.78, 0.86], [0.58, 0.79], [0.42, 0.71]], Q, { ep: 0.032 });
    });
    // Turbine cuivrée : couronne et ailettes, un médaillon par flanc.
    for (const s of [-1, 1]) {
      o.couvercle(CUIVRE, s * 0.178, 0.46, -0.16, 0.085, { ep: 0.02, bord: NOIR, vis: 0 });
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; F.de(NOIR).barre([s * 0.2, 0.46 + Math.sin(a) * 0.025, -0.16 + Math.cos(a) * 0.025], [s * 0.2, 0.46 + Math.sin(a + 0.5) * 0.068, -0.16 + Math.cos(a + 0.5) * 0.068], 0.005, 0.005, 4); }
      F.de(BRONZE).barre([s * 0.185, 0.46, -0.16], [s * 0.205, 0.46, -0.16], 0.025, 0.02, 16);
    }
    o.assise([[0.08, 0.775, 0.822, 0.07, 3], [0.17, 0.755, 0.815, 0.13, 3.6, 0.9], [0.34, 0.765, 0.825, 0.11, 3.6, 0.9], [0.46, 0.8, 0.875, 0.085, 3]]);
    o.assise([[0.45, 0.82, 0.89, 0.085, 3], [0.56, 0.86, 0.92, 0.095, 3.6], [0.72, 0.9, 0.935, 0.065, 3]]);
    F.de(FEU).galet([0.1, 0.028, 0.03], [0, 0.93, 0.85], [0.3, 0, 0], 0.01, 2); o.supportPlaque([0, 0.84, 0.66], [0, 0.65, 0.98]);
    return { stop: [0, 0.932, 0.868], stopTaille: [0.082, 0.022, 0.012] };
  },
};

/** Flat-track : phare rond dans une plaque ovale, large guidon, court réservoir, batterie noire à ailettes, longue selle plate et grandes roues de 19 pouces. */
const OVALE: PortraitMoto = {
  reglage: (G) => {
    G.hs = 0.825; G.bassin = [0.935, 0.27]; G.poignee = [0.4, 0.17, 0.1]; G.reach = 0.55; G.couche = 0.3; G.zQ = 0.82; G.hQ = 0.89; G.disques = 1; G.rDisque = 0.16; G.amortisseurs = 1; G.transmission = "courroie";
    G.dessinJante = { n: 9, forme: "droite", l: 0.01 }; G.C.fourche = anodise(0x1f2024); G.C.cadre = NOIRMAT; G.C.ressort = G.C.corps; G.teintes = { frette: NOIR, bras: NOIR, platine: NOIR, couronne: ALU };
  },
  gardeBoue: (o) => gardeBoueCourt(o, NOIR, 0.45, 0.75, 0.04, 0.6),
  moteur: (o) => {
    const { F } = o, ail = matiere(0x1d1e22, 0.45, 0.7);
    F.de(ail).plaque([[-0.33, 0.66], [-0.2, 0.74], [0.08, 0.7], [0.12, 0.47], [-0.34, 0.45]], 0, 0.24, 0.025);
    for (let i = 0; i < 7; i++) F.de(GRAPHITE).galet([0.29 - (i < 1 ? 0.04 : 0), 0.011, 0.4], [0, 0.47 + i * 0.034, -0.12], [0, 0, 0], 0.004, 1);
    moteurRond(o, 0.36, -0.03, 0.12, 0.26);
    F.de(NOIRMAT).galet([0.2, 0.09, 0.3], [0, 0.33, 0.1], [0.05, 0, 0], 0.03, 2);
    return [];
  },
  echappement: () => {},
  cadre: (o) => tubes(o, NOIRMAT, [[[0.05, 0.9, -0.39], [0.135, 0.73, 0.1], 0.022], [[0.135, 0.73, 0.1], [0.13, 0.4, 0.17], 0.022], [[0.135, 0.73, 0.1], [0.09, 0.8, 0.64], 0.012], [[0.13, 0.46, 0.17], [0.09, 0.79, 0.52], 0.012]]),
  tete: (o) => repere(o, "colonne", () => {
    const { F, G } = o, z = G.zPiv - 0.175, y = 0.93, S = o.surface([[0, y, z + 0.015], [0.08, y, z + 0.03], [0.05, y + 0.1, z + 0.045], [0.05, y - 0.1, z + 0.02]], "z", -1);
    o.sym(() => o.peau(G.C.corps, [[0, y - 0.13], [0.06, y - 0.115], [0.11, y - 0.04], [0.115, y + 0.04], [0.08, y + 0.11], [0, y + 0.135]], S, { ep: 0.04 }));
    lampeRonde(o, [0, y, z - 0.005], 0.07, NOIR, NOIR);
    F.de(NOIR); o.sym(() => { F.barre([G.xT, y, z + 0.11], [0.08, y, z + 0.05], 0.01, 0.01, 8); o.clignotant([G.xT + 0.008, y - 0.09, z + 0.13], [G.xT + 0.08, y - 0.088, z + 0.125]); });
  }),
  caisse: (o) => {
    const { F, G } = o, { corps, accent } = G.C;
    const reservoir = { haut: [[-0.4, 0.89], [-0.3, 0.96], [-0.14, 0.95], [0.04, 0.855], [0.1, 0.83]] as const, bas: [[-0.4, 0.82], [-0.28, 0.76], [-0.06, 0.745], [0.1, 0.77]] as const, large: [[-0.4, 0.06], [-0.28, 0.12], [-0.14, 0.13], [0.0, 0.1], [0.1, 0.085]] as const, e: 3, wb: 0.75, wt: 0.55 };
    o.corps(corps, reservoir); o.bouchon(0.96, -0.18, 0.02);
    const { S } = flanc(reservoir);
    o.sym(() => {
      o.peau(accent, [[-0.36, 0.865], [-0.06, 0.86], [-0.02, 0.83], [-0.34, 0.828]], S, { d: 0.004 });
      const Q = o.surface([[0.125, 0.79, 0.4], [0.115, 0.83, 0.6], [0.08, 0.87, 0.8]]);
      o.peau(corps, [[0.46, 0.79], [0.56, 0.86], [0.82, 0.9], [0.8, 0.82], [0.64, 0.765]], Q, { ep: 0.035 });
      o.peau(NOIRVERNIS, [[0.6, 0.835], [0.76, 0.865], [0.76, 0.835], [0.62, 0.805]], Q, { d: 0.004 });
    });
    o.assise([[0.08, 0.8, 0.845, 0.07, 3], [0.18, 0.775, 0.832, 0.12, 3.4, 0.9], [0.4, 0.775, 0.832, 0.125, 3.6, 0.9], [0.62, 0.79, 0.855, 0.11, 3.6, 0.9], [0.72, 0.825, 0.885, 0.085, 3]]);
    F.de(NOIRMAT).coque([[0.1, 0.73, 0.79, 0.09, 4], [0.45, 0.73, 0.79, 0.1, 4], [0.72, 0.76, 0.83, 0.075, 4]], { n: 14, sub: 2 });
    F.de(FEU).galet([0.11, 0.022, 0.03], [0, 0.858, 0.825], [0.25, 0, 0], 0.008, 1); o.supportPlaque([0, 0.79, 0.74], [0, 0.66, 1.02]);
    return { stop: [0, 0.86, 0.843], stopTaille: [0.09, 0.018, 0.012] };
  },
};

/** Roadster au profil effilé : long réservoir clair d'une ligne, phare carré vertical, flanc de batterie anguleux à la teinte d'accent et queue flottante. */
const CASTOREL: PortraitMoto = {
  reglage: (G) => {
    G.hs = 0.784; G.bassin = [0.9, 0.29]; G.poignee = [0.33, 0.12, 0.11]; G.zQ = 0.82; G.hQ = 0.9; G.disques = 1; G.rDisque = 0.16; G.disqueAr = true; G.amortisseurs = 1; G.transmission = "chaine";
    G.dessinJante = { n: 6, forme: "Y", l: 0.011, y: 0.45 }; G.C.fourche = anodise(0xc7cbd1); G.C.cadre = NOIRMAT; G.teintes = { frette: GRAPHITE, bras: NOIR, platine: NOIR, fourreau: NOIR };
  },
  gardeBoue: (o) => gardeBoueCourt(o, NOIR, 0.4, 1.1, 0.14, 0.4),
  moteur: (o) => {
    const { F, G } = o;
    F.de(BAC).plaque([[-0.35, 0.64], [-0.25, 0.72], [0.08, 0.68], [0.1, 0.36], [-0.02, 0.24], [-0.28, 0.24], [-0.36, 0.36]], 0, 0.23, 0.026);
    F.de(NOIRMAT).sym(() => { for (let i = 0; i < 5; i++) F.galet([0.014, 0.012, 0.11], [0.122, 0.64 - i * 0.045, -0.27], [0.25, 0, 0], 0.005, 1); });
    o.sym(() => { const S = o.surface([[0.13, 0.54, -0.24], [0.14, 0.46, -0.02], [0.13, 0.3, -0.18], [0.13, 0.4, 0.1]]); o.peau(G.C.accent, [[-0.25, 0.53], [-0.1, 0.52], [-0.04, 0.4], [0.1, 0.38], [0.06, 0.27], [-0.18, 0.28], [-0.2, 0.42]], S, { ep: 0.03 }); });
    moteurRond(o, 0.33, 0.14, 0.085, 0.23);
    return [];
  },
  echappement: () => {},
  cadre: (o) => tubes(o, NOIRMAT, [[[0.05, 0.86, -0.39], [0.13, 0.66, 0.08], 0.024], [[0.13, 0.66, 0.08], [0.13, 0.36, 0.16], 0.022], [[0.12, 0.66, 0.08], [0.085, 0.83, 0.55], 0.014], [[0.13, 0.42, 0.16], [0.085, 0.82, 0.6], 0.011]]),
  tete: (o) => repere(o, "colonne", () => {
    const { F, G } = o, z = G.zPiv - 0.175, y = 0.875;
    F.de(NOIR).galet([0.135, 0.15, 0.11], [0, y, z + 0.055], [0.1, 0, 0], 0.035, 3);
    F.de(JOUR).galet([0.1, 0.012, 0.014], [0, y + 0.05, z - 0.004], [0.1, 0, 0], 0.005, 1).galet([0.1, 0.012, 0.014], [0, y - 0.05, z + 0.006], [0.1, 0, 0], 0.005, 1);
    F.de(OPTIQUE).galet([0.052, 0.062, 0.012], [0, y, z], [0.1, 0, 0], 0.012, 2);
    F.de(G.C.corps).galet([0.14, 0.03, 0.1], [0, y + 0.09, z + 0.065], [0.18, 0, 0], 0.012, 2);
    F.de(NOIR); o.sym(() => { F.barre([G.xT, y - 0.02, z + 0.12], [0.065, y - 0.02, z + 0.08], 0.01, 0.01, 8); o.clignotant([G.xT + 0.008, y - 0.05, z + 0.13], [G.xT + 0.08, y - 0.048, z + 0.13]); });
  }),
  caisse: (o) => {
    const { F, G } = o, { corps, accent } = G.C;
    o.corps(corps, { haut: [[-0.45, 0.93], [-0.3, 0.955], [-0.14, 0.935], [0.02, 0.84], [0.1, 0.8]], bas: [[-0.45, 0.84], [-0.3, 0.775], [-0.08, 0.74], [0.1, 0.745]], large: [[-0.45, 0.065], [-0.3, 0.13], [-0.14, 0.14], [0.0, 0.105], [0.1, 0.08]], e: 4, wb: 0.7, wt: 0.55 });
    F.de(NOIRMAT).galet([0.11, 0.02, 0.2], [0, 0.948, -0.2], [0.09, 0, 0], 0.01, 2);
    brasPlein(o, NOIR, 0.42, 0.135);
    const S = o.surface([[0.155, 0.72, -0.38], [0.155, 0.8, -0.24], [0.15, 0.66, -0.06], [0.13, 0.7, 0.14]]);
    o.sym(() => {
      o.peau(NOIR, [[-0.46, 0.83], [-0.28, 0.775], [-0.02, 0.73], [0.14, 0.76], [0.1, 0.62], [-0.16, 0.6], [-0.36, 0.68]], S, { ep: 0.03 });
      o.filet(accent, [[-0.4, 0.77], [-0.14, 0.66], [0.07, 0.65]], 0.006, S, 0.004);
      const Q = o.surface([[0.11, 0.76, 0.3], [0.09, 0.82, 0.56], [0.06, 0.87, 0.82]]);
      o.peau(NOIR, [[0.3, 0.73], [0.55, 0.8], [0.8, 0.87], [0.76, 0.82], [0.56, 0.755], [0.36, 0.69]], Q, { ep: 0.026 });
    });
    o.assise([[0.07, 0.75, 0.798, 0.07, 3], [0.18, 0.73, 0.786, 0.12, 3.4, 0.9], [0.4, 0.74, 0.8, 0.1, 3.4, 0.9], [0.5, 0.785, 0.85, 0.075, 3]]);
    F.de(corps).coque([[0.47, 0.8, 0.86, 0.075, 4], [0.6, 0.825, 0.9, 0.088, 4], [0.78, 0.855, 0.905, 0.065, 4], [0.84, 0.865, 0.9, 0.035, 4]], { n: 16, sub: 2 });
    F.de(FEU).galet([0.09, 0.03, 0.025], [0, 0.882, 0.845], [0.1, 0, 0], 0.008, 1); o.supportPlaque([0, 0.82, 0.66], [0, 0.6, 1.02]);
    return { stop: [0, 0.884, 0.862], stopTaille: [0.075, 0.022, 0.012] };
  },
};

export const ELECTRIQUES: Record<string, PortraitMoto> = { klassiker: KLASSIKER, vidyut: VIDYUT, shanfeng: SHANFENG, costaud: COSTAUD, ovale: OVALE, castorel: CASTOREL };
