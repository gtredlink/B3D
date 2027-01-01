// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Portraits de la paire de 776 cm³ : bicylindre, cadre acier noir, silencieux sous le ventre et queue effilée en commun ; la nue a ses écopes, la carénée son habit complet. */
import { NOIRMAT, anodise, matiere, type P3 } from "../motoFormes.ts";
import type { OutilsMoto, P2, PortraitMoto } from "../motoPortraits.ts";
import { coque } from "../motoCoque.ts";
import { ARGENT, FEU, GRAPHITE, GRIS, JOUR, MOULE, NOIRVERNIS, OPTIQUE, TITANE_MAT, TROU, bloc, brasPlein, collecteurs, colonneA, cuvette, fond, gardeBoueCourt, radiateur, repere, tablette } from "./commun.ts";

const NOIR = matiere(0x16171a, 0.55, 0.25), FUME = matiere(0x20252c, 0.05), SELLE = matiere(0x1b1c20, 0.75);

const reglage = (G: OutilsMoto["G"]) => {
  colonneA(G, 0.85); G.zQ = 0.91; G.hQ = 0.975; G.hs = 0.81; G.inv = true; G.bassin = [0.925, 0.3];
  G.dessinJante = { n: 5, forme: "double", l: 0.012, y: 0.45 }; G.C.cadre = matiere(0x202227, 0.45, 0.45); G.C.fourche = anodise(0x8b8f96); G.C.jante = matiere(G.f.visuel.jantes, 0.4, 0.5, 0.6);
  G.C.ressort = anodise(0x2450b0); G.C.selle = SELLE;
  G.teintes = { frette: GRAPHITE, etrier: matiere(0x26282d, 0.4, 0.6), bras: NOIR, couronne: GRIS, platine: ARGENT, fourreau: NOIR };
};
const moteur = (o: OutilsMoto) => { radiateur(o, 0.55, -0.37, 0.28, 0.24); return bloc(o, { y: 0.38, z: -0.07, n: 2, incl: 0.5, larg: 0.31, carter: matiere(0x242529, 0.48, 0.5), culasse: matiere(0x2e3035, 0.45, 0.55), couvercles: MOULE, droite: [0, 0.08, 0.1], gauche: [-0.01, -0.03, 0.095] }); };
/** Deux collecteurs qui plongent vers un silencieux ramassé sous le moteur, sortie taillée à droite. */
const echappement = (o: OutilsMoto, p: P3[]) => {
  collecteurs(o, p, { z0: -0.33, yb: 0.2, zc: -0.05, r: 0.021, xc: 0.05 });
  o.F.de(NOIR).galet([0.22, 0.11, 0.3], [0.03, 0.205, 0.08], [0, 0, 0], 0.035, 2);
  o.silencieux([0.12, 0.215, 0.14], [0.19, 0.28, 0.42], 0.055, 0.062, NOIR, { ex: 0.75, bout: TITANE_MAT });
};
const cadre = (o: OutilsMoto) => {
  const { F } = o, m = o.G.C.cadre;
  F.de(m).sym(() => {
    F.tube([[0.05, 0.89, -0.46], [0.14, 0.8, -0.27], [0.16, 0.66, -0.01], [0.155, 0.5, 0.12], [0.14, 0.36, 0.17]], 0.034, { n: 6, sub: 3 });
    F.tube([[0.05, 0.79, -0.49], [0.14, 0.7, -0.27], [0.15, 0.66, -0.04]], 0.02, { n: 6, sub: 2 });
    // Boucle arrière démontable, en treillis apparent.
    F.barre([0.13, 0.66, 0.05], [0.09, 0.84, 0.56], 0.015, 0.015, 8); F.barre([0.14, 0.48, 0.17], [0.09, 0.82, 0.5], 0.014, 0.014, 8);
  });
};

/** Réservoir, selle en deux parties, queue fine relevée, support de plaque déporté. */
function arriere(o: OutilsMoto) {
  const { F, G } = o, { corps } = G.C;
  brasPlein(o, NOIR, 0.45);
  o.corps(NOIR, { haut: [[-0.4, 0.915], [-0.3, 0.975], [-0.16, 1.002], [-0.02, 0.975], [0.08, 0.89], [0.16, 0.83]], bas: [[-0.4, 0.86], [-0.2, 0.78], [0.02, 0.76], [0.16, 0.78]], large: [[-0.4, 0.08], [-0.26, 0.16], [-0.1, 0.17], [0.02, 0.135], [0.16, 0.085]], e: 3, wb: 0.85, wt: 0.65, ym: 0.45 });
  o.bouchon(1.002, -0.17, 0.02);
  o.assise([[0.12, 0.81, 0.87, 0.065, 3], [0.2, 0.775, 0.825, 0.125, 3.4, 0.85], [0.34, 0.775, 0.825, 0.138, 3.6, 0.85], [0.47, 0.8, 0.862, 0.115, 3.4, 0.85], [0.53, 0.85, 0.91, 0.085, 3]]);
  o.assise([[0.53, 0.89, 0.93, 0.072, 3], [0.6, 0.91, 0.962, 0.085, 3.2], [0.74, 0.945, 0.985, 0.06, 3]]);
  // Coque arrière en lame : haute, fine, pointue.
  o.corps(corps, { haut: [[0.3, 0.805], [0.5, 0.87], [0.66, 0.925], [0.8, 0.975], [0.93, 1.0]], bas: [[0.3, 0.73], [0.48, 0.79], [0.66, 0.875], [0.8, 0.93], [0.93, 0.975]], large: [[0.3, 0.115], [0.5, 0.11], [0.68, 0.085], [0.82, 0.055], [0.93, 0.022]], e: 4.5, wt: 0.7 });
  F.de(NOIRMAT).coque([[0.2, 0.68, 0.76, 0.095, 4], [0.45, 0.76, 0.84, 0.095, 4], [0.7, 0.87, 0.93, 0.06, 4], [0.84, 0.93, 0.955, 0.03, 4]], { n: 12, sub: 2 });
  F.de(FEU).galet([0.05, 0.024, 0.035], [0, 0.975, 0.93], [0.25, 0, 0], 0.008, 2);
  o.supportPlaque([0, 0.84, 0.7], [0, 0.64, 0.99]);
  fond(o, [[-0.36, 0.82], [-0.08, 0.76], [0.06, 0.68], [0.0, 0.46], [-0.3, 0.46]], 0.19);
  return { stop: [0, 0.975, 0.948] as P3, stopTaille: [0.05, 0.022, 0.012] as P3 };
}

/** Deux projecteurs hexagonaux empilés, face à la route : centre en (0, y, z). */
function hexagones(o: OutilsMoto, y: number, z: number, L: readonly P3[] = [[0.036, 0.02, 0.046], [-0.052, 0, 0.04]]) {
  const { F } = o;
  for (const [dy, dz, r] of L) {
    const seg = { seg: 6, p: [0, y + dy, z + dz] as P3, rot: [0, Math.PI / 2, 0] as P3, vif: true };
    F.de(NOIRVERNIS).tour([[-0.075, 0], [-0.05, r], [0, r + 0.01], [0.006, r + 0.006], [0.006, r - 0.002]], seg);
    F.de(OPTIQUE).tour([[0.002, r - 0.003], [0.012, r * 0.55], [0.016, 0]], seg);
  }
}

const HUIT_S: PortraitMoto = {
  reglage,
  gardeBoue: (o) => gardeBoueCourt(o, o.G.C.corps, 0.5, 0.95, 0.17, 0.35),
  moteur, echappement, cadre,
  tete: (o) => repere(o, "colonne", () => {
    const { F, G } = o, { corps } = G.C;
    hexagones(o, 0.875, -0.665);
    // Étrave étroite autour des projecteurs, veilleuses en lames sur les côtés.
    const N = o.surface([[0.05, 0.8, -0.65], [0.052, 0.92, -0.625], [0.095, 0.82, -0.6], [0.1, 0.94, -0.575], [0.04, 0.985, -0.58]], "z", -1);
    o.sym(() => {
      o.peau(NOIR, [[0.048, 0.778], [0.085, 0.815], [0.105, 0.93], [0.07, 0.985], [0.0, 1.0], [0.0, 0.97], [0.052, 0.95], [0.058, 0.87], [0.042, 0.8]], N, { ep: 0.045 });
      o.peau(JOUR, [[0.066, 0.855], [0.084, 0.87], [0.096, 0.93], [0.074, 0.915]], N, { d: 0.004 });
      o.peau(corps, [[0.07, 0.985], [0.105, 0.93], [0.118, 0.975], [0.085, 1.02], [0.0, 1.035], [0.0, 1.0]], N, { ep: 0.025 });
      F.de(NOIR).barre([G.xT - 0.01, 0.89, -0.5], [0.06, 0.89, -0.58], 0.011, 0.011, 8);
      o.clignotant([G.xT + 0.015, 0.83, -0.5], [G.xT + 0.09, 0.835, -0.51]);
    });
  }),
  caisse: (o) => {
    const { G } = o, { corps } = G.C, h = arriere(o);
    // Écopes anguleuses, pointées vers l'avant et le bas.
    const S = o.surface([[0.165, 0.86, -0.5], [0.21, 0.93, -0.25], [0.2, 0.9, -0.05], [0.215, 0.78, -0.3], [0.17, 0.8, 0.04], [0.18, 0.68, -0.22]]);
    o.sym(() => {
      o.peau(corps, [[-0.56, 0.83], [-0.36, 0.955], [-0.2, 0.985], [-0.06, 0.93], [0.08, 0.86], [-0.06, 0.82], [-0.2, 0.82], [-0.25, 0.73], [-0.36, 0.66], [-0.38, 0.76]], S, { ep: 0.035 });
      o.peau(NOIR, [[-0.34, 0.77], [-0.22, 0.79], [-0.04, 0.79], [-0.08, 0.72], [-0.2, 0.65], [-0.26, 0.68]], S, { d: -0.008, ep: 0.02 });
      o.filet(ARGENT, [[-0.46, 0.83], [-0.3, 0.875], [-0.12, 0.87]], 0.006, S, 0.005);
    });
    return h;
  },
};

const HUIT_R: PortraitMoto = {
  reglage: (G) => { reglage(G); G.poignee = [0.3, 0.075, 0.1]; G.couche = 0.3; },
  gardeBoue: (o) => gardeBoueCourt(o, o.G.C.corps, 0.5, 0.95, 0.17, 0.35),
  moteur, echappement, cadre,
  caisse: (o) => {
    const { F, G } = o, { corps } = G.C, h = arriere(o);
    const C = coque({
      axe: [[0.72, -0.862], [0.75, -0.872], [0.8, -0.866], [0.85, -0.85], [0.9, -0.812], [0.95, -0.762], [1, -0.712], [1.08, -0.645], [1.15, -0.592], [1.2, -0.55]],
      flanc: [[0.135, 0.73, -0.76], [0.165, 0.76, -0.69], [0.192, 0.78, -0.6], [0.215, 0.79, -0.45], [0.214, 0.78, -0.32], [0.155, 0.88, -0.68], [0.186, 0.87, -0.56], [0.203, 0.88, -0.43], [0.192, 0.9, -0.28], [0.142, 0.97, -0.6], [0.128, 1.05, -0.55], [0.098, 1.14, -0.47],
        [0.158, 1, -0.3], [0.148, 1.005, -0.1], [0.182, 0.93, -0.18], [0.205, 0.67, -0.58], [0.226, 0.63, -0.42], [0.226, 0.6, -0.3], [0.196, 0.46, -0.42], [0.2, 0.45, -0.28], [0.165, 0.3, -0.42], [0.2, 0.32, -0.24], [0.2, 0.25, 0.05], [0.12, 0.17, -0.4], [0.16, 0.175, -0.1]],
      L: 0.2, v: 0.35,
    });
    const RIVE: P2[] = [[0, 0.93], [0.06, 0.94], [0.1, 0.975]], colonne: P2[] = [[0, 0.762], [0.03, 0.768], [0.048, 0.8], [0.055, 0.86], [0.046, 0.9], [0, 0.915]];
    // Écope noire de l'œil au rétroviseur, et long conduit qui sépare la lame haute de la lame basse.
    const ecope = C.profil([[-0.848, 0.768], [-0.79, 0.832], [-0.715, 0.9], [-0.672, 0.908], [-0.7, 0.86], [-0.745, 0.8], [-0.805, 0.768]]), conduit = C.profil([[-0.7, 0.768], [-0.615, 0.787], [-0.48, 0.757], [-0.355, 0.735], [-0.365, 0.705], [-0.5, 0.717], [-0.6, 0.735]]);
    o.sym(() => {
      // Une seule coque : tête de fourche, aile sur le réservoir, lame basse et sabot.
      o.peau(corps, C.trace([{ x: [[0, 0.735], [0.05, 0.738]] },
        { z: [[-0.8, 0.716], [-0.68, 0.668], [-0.55, 0.605], [-0.475, 0.525, 1], [-0.445, 0.41, 1], [-0.432, 0.31], [-0.452, 0.215], [-0.432, 0.17], [-0.22, 0.165], [0.06, 0.193], [0.125, 0.222], [0.095, 0.275], [-0.03, 0.283], [-0.18, 0.325], [-0.295, 0.392], [-0.265, 0.455], [-0.285, 0.5], [-0.33, 0.485], [-0.3, 0.55], [-0.262, 0.618], [-0.31, 0.665], [-0.335, 0.72], [-0.3, 0.772], [-0.265, 0.805], [-0.255, 0.86], [-0.17, 0.95], [-0.09, 1.008], [-0.2, 1.018], [-0.335, 0.985], [-0.385, 0.935], [-0.46, 0.872], [-0.55, 0.918], [-0.605, 0.955], [-0.6, 1.0], [-0.575, 1.075], [-0.605, 1.06]] },
        { x: RIVE.slice().reverse() }, { x: colonne.slice().reverse() }]), C, { ep: 0.014, pas: 0.055, nus: [C.trace([{ x: colonne }])], trous: [ecope, conduit] });
      cuvette(o, NOIRVERNIS, C.face(colonne), C, 0.048);
      cuvette(o, NOIR, ecope, C, 0.022); cuvette(o, TROU, conduit, C, 0.03);
      // Veilleuse au sommet de la colonne d'optiques, arêtes de la lame haute.
      o.peau(JOUR, C.face([[0, 0.9], [0.04, 0.896], [0.037, 0.906], [0, 0.911]]), C, { d: -0.004, pas: 0.03 });
      o.filet(NOIR, C.trace([{ z: [[-0.71, 0.79], [-0.6, 0.835], [-0.47, 0.862]] }]), 0.0022, C, 0.002);
      // Hachures claires en biais sur la lame basse.
      for (const k of [0, 1, 2, 3]) o.filet(ARGENT, C.trace([{ z: [[-0.475 + k * 0.042, 0.565 - k * 0.012], [-0.425 + k * 0.042, 0.645 - k * 0.02]] }]), 0.008 - k * 0.0012, C, 0.003);
      o.clignotant([C.h(-0.6, 0.755) - 0.02, 0.76, -0.6], [C.h(-0.6, 0.755) + 0.055, 0.765, -0.59]);
      o.retroCarene([0.12, 1.0, -0.62], [0.27, 1.12, -0.6], NOIR);
      o.verre(FUME, C.trace([{ x: RIVE }, { z: [[-0.605, 1.06], [-0.57, 1.1], [-0.55, 1.13, 1], [-0.548, 1.155, 1], [-0.558, 1.178]] }, { x: [[0.03, 1.19], [0, 1.193]] }]), C, { pas: 0.05 });
      F.de(TROU).voile([[0, 0.05], [0, 0.11], [0, 0.16]].map(([, x]) => [[x * 0.6, 0.742, -0.82 + x * 0.4], [x, 0.765, -0.7], [x, 0.77, -0.6]] as P3[]), { sub: 2 });
    });
    hexagones(o, 0, 0, [[0.855, C.z0(0.855) + 0.019, 0.029], [0.794, C.z0(0.794) + 0.021, 0.026]]);
    tablette(o, [[0.905, -0.77, 0.05], [0.95, -0.68, 0.12], [0.92, -0.54, 0.16]]);
    F.de(NOIRMAT).coque([[-0.34, 0.17, 0.22, 0.1, 4], [-0.2, 0.15, 0.23, 0.15, 4, 0.7], [0.0, 0.16, 0.22, 0.12, 4, 0.7]], { n: 14, sub: 2 });
    return h;
  },
};

export const HUIT: Record<string, PortraitMoto> = { sterne800: HUIT_S, fulmar800: HUIT_R };
