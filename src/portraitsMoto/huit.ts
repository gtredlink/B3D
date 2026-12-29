/** Portraits de la paire de 776 cm³ : bicylindre, cadre acier noir, silencieux sous le ventre et queue effilée en commun ; la nue a ses écopes, la carénée son habit complet. */
import { NOIRMAT, anodise, matiere, type P3 } from "../motoFormes.ts";
import type { OutilsMoto, PortraitMoto } from "../motoPortraits.ts";
import { ARGENT, FEU, GRAPHITE, GRIS, JOUR, MOULE, NOIRVERNIS, OPTIQUE, TITANE_MAT, TROU, bloc, brasPlein, bulle, collecteurs, colonneA, fond, gardeBoueCourt, radiateur, repere, tablette } from "./commun.ts";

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
function hexagones(o: OutilsMoto, y: number, z: number) {
  const { F } = o;
  for (const [dy, dz, r] of [[0.036, 0.02, 0.046], [-0.052, 0, 0.04]]) {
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
    hexagones(o, 0.865, -0.86);
    const N = o.surface([[0, 0.74, -0.85], [0, 0.93, -0.83], [0, 0.99, -0.74], [0.06, 0.78, -0.86], [0.08, 0.93, -0.82], [0.14, 0.82, -0.79], [0.16, 0.94, -0.72], [0.19, 0.88, -0.68], [0.13, 1.03, -0.64]], "z", -1);
    o.sym(() => {
      o.peau(corps, [[0, 0.95], [0.052, 0.935], [0.068, 0.865], [0.048, 0.775], [0, 0.745], [0, 0.72], [0.075, 0.75], [0.17, 0.82], [0.2, 0.88], [0.18, 0.96], [0.13, 1.05], [0.07, 1.02], [0, 1.0]], N, { ep: 0.012 });
      o.peau(NOIRVERNIS, [[0.075, 0.9], [0.14, 0.93], [0.13, 0.86], [0.07, 0.83]], N, { d: 0.004 });
      o.peau(JOUR, [[0.085, 0.89], [0.128, 0.91], [0.122, 0.878], [0.09, 0.862]], N, { d: 0.006 });
      o.clignotant([0.19, 0.85, -0.68], [0.27, 0.85, -0.67]);
      o.retroCarene([0.15, 0.985, -0.66], [0.27, 1.09, -0.62], NOIR);
    });
    bulle(o, FUME, [[0.985, -0.77, 0.075, 0.04], [1.075, -0.69, 0.12, 0.06], [1.15, -0.6, 0.115, 0.06], [1.19, -0.55, 0.075, 0.04]]); tablette(o, [[0.97, -0.77, 0.085], [0.96, -0.64, 0.15], [0.93, -0.52, 0.17]]);
    // Flancs : grande lame haute qui descend en biais, puis sabot ; le bicylindre reste visible derrière.
    const S = o.surface([[0.19, 0.84, -0.72], [0.215, 0.86, -0.5], [0.21, 0.9, -0.25], [0.2, 0.86, -0.02], [0.22, 0.65, -0.52], [0.225, 0.6, -0.34], [0.21, 0.72, -0.18], [0.195, 0.42, -0.4], [0.2, 0.3, -0.25], [0.17, 0.3, 0.02], [0.14, 0.17, -0.3]]);
    o.sym(() => {
      o.peau(corps, [[-0.73, 0.79], [-0.66, 0.94], [-0.48, 0.955], [-0.34, 0.925], [-0.18, 0.93], [-0.04, 0.885], [-0.2, 0.83], [-0.3, 0.775], [-0.2, 0.72], [-0.34, 0.66], [-0.52, 0.69], [-0.66, 0.72]], S, { ep: 0.016 });
      o.peau(TROU, [[-0.58, 0.79], [-0.36, 0.77], [-0.33, 0.73], [-0.52, 0.74]], S, { d: 0.004 });
      o.peau(corps, [[-0.62, 0.68], [-0.42, 0.63], [-0.3, 0.57], [-0.24, 0.42], [-0.16, 0.3], [0.04, 0.265], [0.07, 0.2], [-0.04, 0.155], [-0.3, 0.155], [-0.37, 0.2], [-0.39, 0.4], [-0.45, 0.55]], S, { ep: 0.016 });
      o.filet(ARGENT, [[-0.5, 0.6], [-0.36, 0.5], [-0.28, 0.34], [-0.1, 0.24]], 0.012, S, 0.005);
      o.filet(NOIR, [[-0.66, 0.73], [-0.42, 0.685], [-0.26, 0.62]], 0.008, S, 0.005);
    });
    F.de(NOIRMAT).coque([[-0.34, 0.17, 0.22, 0.1, 4], [-0.2, 0.15, 0.23, 0.15, 4, 0.7], [0.0, 0.16, 0.22, 0.12, 4, 0.7]], { n: 14, sub: 2 });
    return h;
  },
};

export const HUIT: Record<string, PortraitMoto> = { sterne800: HUIT_S, fulmar800: HUIT_R };
