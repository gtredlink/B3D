// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Portraits des deux premières sportives « cul carré » (1985-1986) : cadre aluminium à tubes carrés, moteur à air et huile, deux phares ronds, coque arrière coupée net. */
import { ACIER, ALU, NOIRMAT, anodise, matiere, type Matiere, type P3 } from "../motoFormes.ts";
import type { OutilsMoto, P2, PortraitMoto } from "../motoPortraits.ts";
import { coque, type Coque } from "../motoCoque.ts";
import { ARGENT, FEU, GRAPHITE, GRIS, MOULE, NOIRVERNIS, TITANE_MAT, TROU, bloc, collecteurs, colonneA, fond, gardeBoueCourt, radiateur, tablette, menton, cuvette } from "./commun.ts";

const NOIR = matiere(0x141518, 0.55, 0.25), CADRE = matiere(0xb9bec6, 0.38, 0.8), FUME = matiere(0x2a3038, 0.05);

/** Carénage, réservoir, selle et boucle : la base des deux millésimes. `livree` peint par-dessus, à sa façon. */
function caisse(o: OutilsMoto, livree: (C: Coque) => void, dessus: Matiere, flanc: Matiere) {
  const { F, V, G } = o, selle = matiere(0x233f8f, 0.7);
  // Boucle arrière et bras oscillant aluminium rectangulaires.
  F.de(CADRE).sym(() => F.tube([[0.145, 0.42, 0.17], [0.11, 0.42, 0.45], [0.09, G.rAr + 0.005, G.zAr]], 0.028, { n: 4, sub: 1 }));
  F.de(NOIR).sym(() => { F.barre([0.12, 0.7, 0.04], [0.095, 0.82, 0.8], 0.014, 0.014, 6); F.barre([0.13, 0.48, 0.18], [0.095, 0.79, 0.55], 0.013, 0.013, 6); });
  fond(o, [[-0.4, 0.82], [-0.1, 0.76], [0.02, 0.7], [-0.04, 0.45], [-0.36, 0.45]], 0.22);
  // Tête de carénage : masque noir et deux phares ronds.
  // Une seule coque à flancs hauts et plats, du masque noir à deux phares ronds jusqu'au sabot.
  const C = coque({
    axe: [[0.7, -0.9], [0.74, -0.916], [0.82, -0.926], [0.88, -0.906], [0.93, -0.868], [0.99, -0.785], [1.04, -0.725], [1.1, -0.655], [1.2, -0.55]],
    flanc: [[0.185, 0.74, -0.78], [0.215, 0.78, -0.7], [0.215, 0.86, -0.7], [0.235, 0.89, -0.5], [0.196, 0.95, -0.62], [0.165, 1.02, -0.56], [0.13, 1.14, -0.46], [0.215, 0.95, -0.42], [0.236, 0.8, -0.3], [0.232, 0.76, -0.05], [0.235, 0.6, -0.55], [0.245, 0.55, -0.3], [0.232, 0.55, -0.04], [0.225, 0.3, -0.38], [0.232, 0.3, -0.1], [0.2, 0.3, 0.06], [0.2, 0.17, -0.25]],
    L: 0.2, v: 0.05,
  }), RIVE: P2[] = [[0, 1], [0.06, 1.002], [0.12, 1.014], [0.155, 1.04]], masque: P2[] = [[0, 0.765], [0.1, 0.77], [0.158, 0.805], [0.166, 0.86], [0.142, 0.925], [0, 0.93]];
  o.sym(() => {
    o.peau(flanc, C.trace([{ x: [[0, 0.72], [0.1, 0.724]] }, { z: [[-0.8, 0.738], [-0.68, 0.72], [-0.52, 0.68], [-0.44, 0.58], [-0.398, 0.42], [-0.385, 0.22], [-0.3, 0.155], [0.02, 0.165], [0.1, 0.27], [0.05, 0.44], [-0.035, 0.62], [-0.04, 0.775], [-0.3, 0.83], [-0.4, 0.925], [-0.54, 0.955, 1], [-0.6, 0.985, 1], [-0.585, 1.02]] }, { x: RIVE.slice().reverse() }, { x: masque.slice().reverse() }]), C, { ep: 0.018, pas: 0.055, nus: [C.trace([{ x: masque }])] });
    o.peau(dessus, C.trace([{ x: [[0, 0.934], [0.144, 0.929], [0.168, 0.885]] }, { z: [[-0.76, 0.865], [-0.7, 0.892], [-0.6, 0.945], [-0.603, 0.978], [-0.592, 1.016]] }, { x: [[0.15, 1.034], [0.118, 1.01], [0.06, 0.998], [0, 0.996]] }]), C, { d: 0.003, pas: 0.045 });
    cuvette(o, NOIRVERNIS, C.face(masque), C, 0.014);
    menton(o, C, 0.726, 0.18);
    o.verre(FUME, C.trace([{ x: RIVE }, { x: [[0.155, 1.04], [0.142, 1.1, 1], [0.1, 1.16, 1], [0, 1.18]] }]), C, { pas: 0.05 });
    // Trois ouïes en biais.
    for (let k = 0; k < 3; k++) { const z = -0.47 + k * 0.047; o.peau(TROU, [[z, 0.7], [z + 0.024, 0.7], [z + 0.075, 0.785], [z + 0.05, 0.785]], C, { d: 0.005 }); }
  });
  o.sym(() => o.phareRond([0.077, 0.85, -0.904], 0.062, NOIRVERNIS, ARGENT, 0.6));
  o.sym(() => { o.clignotant([0.205, 0.8, -0.72], [0.285, 0.8, -0.71]); o.retroCarene([0.17, 0.985, -0.62], [0.27, 1.08, -0.62], NOIR); });
  tablette(o, [[0.97, -0.76, 0.1], [0.95, -0.64, 0.16], [0.92, -0.52, 0.18]]); void V;
  livree(C);
  F.de(NOIRMAT).coque([[-0.36, 0.17, 0.22, 0.1, 4], [-0.25, 0.15, 0.22, 0.18, 4, 0.7], [0.0, 0.15, 0.22, 0.14, 4, 0.7]], { n: 14, sub: 2 });
  // Réservoir haut et long, dessus à la teinte de la livrée.
  o.corps(flanc, { haut: [[-0.38, 0.92], [-0.3, 0.985], [-0.16, 1.01], [-0.02, 0.99], [0.08, 0.9], [0.14, 0.83]], bas: [[-0.38, 0.86], [-0.25, 0.8], [-0.05, 0.76], [0.14, 0.78]], large: [[-0.38, 0.09], [-0.26, 0.17], [-0.08, 0.18], [0.04, 0.14], [0.14, 0.085]], e: 3.2, wb: 0.9, wt: 0.68, ym: 0.45, pas: 0.025, peindre: (z, y) => y > 0.935 - z * 0.05 ? dessus : null });
  o.bouchon(1.01, -0.17, 0.02);
  o.assise([[0.11, 0.8, 0.855, 0.07, 3], [0.18, 0.77, 0.825, 0.125, 3.4, 0.85], [0.34, 0.765, 0.815, 0.14, 3.6, 0.85], [0.48, 0.79, 0.845, 0.125, 3.6, 0.85], [0.54, 0.83, 0.915, 0.11, 3.6]]);
  F.de(selle).coque([[0.11, 0.822, 0.858, 0.065, 3], [0.2, 0.803, 0.83, 0.115, 3.4], [0.34, 0.793, 0.82, 0.128, 3.4], [0.48, 0.82, 0.85, 0.113, 3.4], [0.56, 0.9, 0.95, 0.1, 3.4], [0.76, 0.93, 0.975, 0.092, 3.4]], { n: 16, sub: 3 });
  // Coque arrière au carré : arêtes franches, face coupée net, feu rectangulaire et poignée tubulaire.
  F.de(flanc).coque([[0.42, 0.72, 0.84, 0.15, 7], [0.6, 0.76, 0.93, 0.142, 7], [0.82, 0.82, 0.955, 0.13, 7], [1.0, 0.86, 0.972, 0.122, 7]], { n: 24, sub: 2 });
  const Q = o.surface([[0.152, 0.75, 0.42], [0.146, 0.93, 0.62], [0.134, 0.95, 0.85], [0.126, 0.87, 0.98], [0.14, 0.84, 0.7]]);
  o.sym(() => { o.filet(dessus, [[0.45, 0.8], [0.65, 0.875], [0.98, 0.93]], 0.016, Q, 0.006); });
  F.de(NOIRVERNIS).galet([0.2, 0.075, 0.02], [0, 0.918, 1.005], [0, 0, 0], 0.006, 1);
  F.de(FEU).sym(() => F.galet([0.078, 0.048, 0.02], [0.046, 0.918, 1.015], [0, 0, 0], 0.005, 1));
  F.de(NOIR).tube([[-0.135, 0.93, 0.7], [-0.14, 1.0, 0.92], [-0.09, 1.035, 1.0], [0.09, 1.035, 1.0], [0.14, 1.0, 0.92], [0.135, 0.93, 0.7]], 0.012, { n: 8, sub: 3 });
  o.supportPlaque([0, 0.84, 0.9], [0, 0.66, 1.03]);
  return { stop: [0, 0.918, 1.028] as P3, stopTaille: [0.17, 0.045, 0.012] as P3 };
}

const reglage = (G: OutilsMoto["G"]) => {
  colonneA(G, 0.84); G.zQ = 0.99; G.hQ = 0.95; G.air = true; G.inv = false; G.cadre = "perimetrique";
  G.dessinJante = { n: 3, forme: "double", l: 0.024, y: 0.3 }; G.C.cadre = CADRE; G.C.jante = matiere(0x141518, 0.4, 0.4, 0.5); G.C.ressort = anodise(0x1f4fc0);
  G.teintes = { frette: ALU, etrier: anodise(0xc79a3c), bras: CADRE, couronne: GRIS, platine: ALU, fourreau: NOIR };
};
const cadre = (o: OutilsMoto) => {
  const { F } = o;
  F.de(CADRE).sym(() => {
    F.tube([[0.055, 0.87, -0.45], [0.15, 0.83, -0.3], [0.185, 0.73, -0.02], [0.165, 0.56, 0.12], [0.15, 0.36, 0.17]], 0.032, { n: 4, sub: 2 });
    F.tube([[0.055, 0.78, -0.47], [0.135, 0.6, -0.4], [0.14, 0.3, -0.28], [0.14, 0.2, -0.1], [0.14, 0.23, 0.13], [0.15, 0.4, 0.17]], 0.022, { n: 4, sub: 2 });
    F.barre([0.15, 0.82, -0.3], [0.14, 0.55, -0.39], 0.018, 0.018, 4);
  });
};
const moteur = (o: OutilsMoto, larg: number) => {
  radiateur(o, 0.66, -0.4, 0.3, 0.12);
  return bloc(o, { y: 0.4, z: -0.08, n: 4, incl: 0.3, larg, carter: matiere(0x222327, 0.5, 0.45), culasse: matiere(0x2c2e33, 0.5, 0.5), couvercles: matiere(0x34363c, 0.4, 0.6), ailettes: true });
};

/** La 750 de 1985 : blanche à dessus bleu, deux bandes bleu clair, silencieux à tôle perforée. */
const SEPT_CINQUANTE: PortraitMoto = {
  reglage,
  gardeBoue: (o) => gardeBoueCourt(o, o.G.C.accent, 0.55, 1.0, 0.1, 0.45),
  moteur: (o) => moteur(o, 0.39),
  cadre,
  echappement: (o, p) => {
    collecteurs(o, p, { z0: -0.34, yb: 0.2, zc: 0.02 });
    o.F.de(NOIR).tube([[0.02, 0.2, 0.0], [0.13, 0.21, 0.12], [0.18, 0.27, 0.25], [0.2, 0.33, 0.34]], 0.03, { n: 12, sub: 4 });
    o.silencieux([0.2, 0.325, 0.3], [0.215, 0.43, 0.9], 0.052, 0.054, ARGENT, { bout: NOIRMAT });
    o.F.de(TROU); for (let i = 0; i < 9; i++) for (const j of [-1, 0, 1]) o.F.bille(0.0075, [0.263 + (j ? -0.008 : 0.004) + i * 0.0016, 0.338 + j * 0.028 + i * 0.0102, 0.36 + i * 0.058], [0.5, 1, 1], [0, 0, 0], 6);
  },
  caisse: (o) => {
    const { corps, accent } = o.G.C, clair = matiere(0x3f9be0, 0.45, 0.15, 1);
    return caisse(o, (C) => o.sym(() => {
      o.peau(accent, C.profil([[-0.768, 0.866], [-0.7, 0.899], [-0.6, 0.955], [-0.54, 0.95], [-0.405, 0.918], [-0.305, 0.823], [-0.05, 0.77], [-0.3, 0.79], [-0.44, 0.86], [-0.58, 0.878], [-0.7, 0.856], [-0.768, 0.852]]), C, { d: 0.004, pas: 0.06 });
      o.filet(accent, C.trace([{ z: [[-0.82, 0.808], [-0.7, 0.792], [-0.58, 0.745], [-0.46, 0.63], [-0.37, 0.5], [-0.2, 0.47], [0.03, 0.47]] }]), 0.022, C, 0.004);
      o.filet(clair, C.trace([{ z: [[-0.81, 0.766], [-0.7, 0.748], [-0.6, 0.704], [-0.48, 0.584], [-0.375, 0.435], [-0.2, 0.405], [0.055, 0.405]] }]), 0.013, C, 0.0045);
      o.peau(accent, [[-0.39, 0.3], [-0.18, 0.27], [0.08, 0.26], [0.02, 0.17], [-0.3, 0.16], [-0.38, 0.22]], C, { d: 0.004 });
    }), accent, corps);
  },
};

/** La 1100 de 1986 : bleue à grands pans blancs, filet rouge, gros silencieux nervuré et bloc plus large. */
const ONZE_CENTS: PortraitMoto = {
  reglage: (G) => { reglage(G); G.lAr = 0.21; },
  gardeBoue: (o) => gardeBoueCourt(o, o.G.C.corps, 0.55, 1.05, 0.13, 0.45),
  moteur: (o) => moteur(o, 0.39),
  cadre,
  echappement: (o, p) => {
    collecteurs(o, p, { z0: -0.35, yb: 0.19, zc: 0.02, r: 0.02 });
    o.F.de(NOIR).tube([[0.02, 0.19, 0.0], [0.13, 0.2, 0.12], [0.185, 0.27, 0.25], [0.2, 0.33, 0.33]], 0.035, { n: 12, sub: 4 });
    o.silencieux([0.2, 0.325, 0.29], [0.225, 0.45, 0.92], 0.06, 0.076, TITANE_MAT, { bout: ACIER });
    o.F.de(MOULE); for (const t of [0.24, 0.4, 0.56, 0.72]) o.F.tube([[0.2 + 0.025 * t, 0.325 + 0.125 * t, 0.29 + 0.63 * t], [0.2 + 0.025 * (t + 0.04), 0.325 + 0.125 * (t + 0.04), 0.29 + 0.63 * (t + 0.04)]], 0.08, { n: 18 });
  },
  caisse: (o) => {
    const { corps, accent } = o.G.C, rouge = matiere(0xd0202a, 0.45, 0.15, 1);
    return caisse(o, (C) => o.sym(() => {
      o.peau(accent, C.profil([[-0.755, 0.79], [-0.755, 0.862], [-0.7, 0.888], [-0.6, 0.93], [-0.54, 0.93], [-0.42, 0.9], [-0.32, 0.81], [-0.05, 0.755], [-0.045, 0.62], [-0.22, 0.52], [-0.42, 0.62], [-0.55, 0.72], [-0.68, 0.755]]), C, { d: 0.004, pas: 0.06 });
      o.filet(rouge, C.trace([{ z: [[-0.8, 0.77], [-0.68, 0.75], [-0.55, 0.71], [-0.42, 0.61], [-0.22, 0.51], [-0.04, 0.612]] }]), 0.008, C, 0.005);
      o.filet(accent, [[-0.38, 0.33], [-0.18, 0.27], [0.08, 0.245]], 0.022, C, 0.004);
    }), accent, corps);
  },
};

export const ANNEES80: Record<string, PortraitMoto> = { cormoran750: SEPT_CINQUANTE, albatros1100: ONZE_CENTS };
