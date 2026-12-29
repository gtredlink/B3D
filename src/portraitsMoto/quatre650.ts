/** Portrait de la 650 à quatre cylindres carénée : regard fendu à LED, carénage ouvert sur les quatre collecteurs qui descendent devant le bloc. */
import { NOIRMAT, anodise, matiere, type P3 } from "../motoFormes.ts";
import type { PortraitMoto } from "../motoPortraits.ts";
import { ARGENT, COLLECTEUR, FEU, GRAPHITE, GRIS, JOUR, MOULE, NOIRVERNIS, OPTIQUE, TITANE_MAT, TROU, bloc, brasPlein, bulle, colonneA, fond, gardeBoueCourt, radiateur, tablette } from "./commun.ts";

const NOIR = matiere(0x16171a, 0.55, 0.25), FUME = matiere(0x20252c, 0.05), SELLE = matiere(0x1b1c20, 0.75);

const QUATRE: PortraitMoto = {
  reglage: (G) => {
    colonneA(G, 0.84); G.zQ = 0.87; G.hQ = 0.97; G.hs = 0.81; G.inv = true; G.bassin = [0.925, 0.3];
    G.dessinJante = { n: 5, forme: "Y", l: 0.012, y: 0.4 }; G.C.cadre = NOIR; G.C.fourche = anodise(0xb98a2c); G.C.jante = matiere(0x18191c, 0.4, 0.5, 0.5); G.C.ressort = anodise(0xb52a22); G.C.selle = SELLE;
    G.teintes = { frette: GRAPHITE, etrier: matiere(0x2a2b2f, 0.4, 0.5), bras: NOIR, couronne: GRIS, platine: ARGENT, fourreau: NOIR };
  },
  gardeBoue: (o) => gardeBoueCourt(o, o.G.C.corps, 0.45, 0.85, 0.16, 0.3),
  moteur: (o) => { radiateur(o, 0.6, -0.37, 0.33, 0.2); return bloc(o, { y: 0.39, z: -0.06, n: 4, incl: 0.55, larg: 0.37, carter: matiere(0x3d352c, 0.45, 0.6), culasse: GRAPHITE, couvercles: matiere(0x7a6a50, 0.36, 0.8), droite: [0, 0.08, 0.095], gauche: [-0.03, -0.03, 0.085] }); },
  echappement: (o, p) => {
    const { F } = o;
    // Quatre tubes distincts, chacun dans son plan, visibles de la droite : ils filent sous le moteur vers la collectrice.
    [...p].sort((a, b) => a[0] - b[0]).forEach((s, i) => F.de(COLLECTEUR).tube([s, [s[0], s[1] - 0.03, s[2] - 0.085 - i * 0.012], [s[0] + 0.035 + i * 0.012, 0.37 - i * 0.01, -0.37 + i * 0.012], [0.09 + i * 0.033, 0.24 - i * 0.004, -0.28 + i * 0.012], [0.11 + i * 0.012, 0.2, -0.12 + i * 0.01], [0.1, 0.2, 0.04]], 0.0165, { n: 10, sub: 6, bouts: false }));
    F.de(TITANE_MAT).galet([0.18, 0.09, 0.26], [0.06, 0.2, 0.14], [0, 0, 0], 0.03, 2);
    o.silencieux([0.13, 0.215, 0.2], [0.2, 0.3, 0.46], 0.05, 0.062, matiere(0x8e9197, 0.28, 0.95), { ex: 0.8, bout: NOIRMAT });
  },
  cadre: (o) => {
    const { F } = o;
    F.de(NOIR).sym(() => {
      F.tube([[0.05, 0.88, -0.45], [0.15, 0.79, -0.26], [0.17, 0.66, 0.0], [0.165, 0.5, 0.12], [0.14, 0.36, 0.17]], 0.038, { n: 8, sub: 3 });
      F.barre([0.13, 0.66, 0.05], [0.09, 0.84, 0.55], 0.015, 0.015, 8); F.barre([0.14, 0.48, 0.17], [0.09, 0.82, 0.5], 0.014, 0.014, 8);
    });
  },
  caisse: (o) => {
    const { F, G } = o, { corps, accent } = G.C;
    brasPlein(o, NOIR, 0.45);
    fond(o, [[-0.36, 0.82], [-0.1, 0.74], [0.04, 0.66], [0.0, 0.5], [-0.24, 0.52]], 0.19);
    // Nez bas et pointu ; deux fentes à LED inclinées sous un sourcil.
    const N = o.surface([[0, 0.72, -0.86], [0, 0.82, -0.89], [0, 0.93, -0.82], [0, 0.99, -0.74], [0.07, 0.76, -0.86], [0.09, 0.9, -0.83], [0.15, 0.82, -0.79], [0.17, 0.93, -0.73], [0.2, 0.89, -0.68], [0.14, 1.04, -0.62]], "z", -1);
    o.sym(() => {
      o.peau(corps, [[0, 0.918], [0.04, 0.9], [0.165, 0.935], [0.18, 0.97], [0.135, 1.055], [0.08, 1.02], [0, 1.0]], N, { ep: 0.014 });
      o.peau(corps, [[0, 0.71], [0.07, 0.735], [0.17, 0.82], [0.205, 0.89], [0.185, 0.935], [0.17, 0.88], [0.14, 0.845], [0.04, 0.8], [0, 0.805]], N, { ep: 0.014 });
      o.peau(NOIRVERNIS, [[0, 0.805], [0.04, 0.8], [0.14, 0.845], [0.175, 0.885], [0.172, 0.938], [0.04, 0.9], [0, 0.918]], N, { d: -0.012, ep: -0.012 });
      o.peau(OPTIQUE, [[0.045, 0.832], [0.135, 0.875], [0.155, 0.912], [0.055, 0.874]], N, { d: -0.002, ep: 0.014, pas: 0.03 });
      o.filet(JOUR, [[0.035, 0.892], [0.1, 0.91], [0.16, 0.927]], 0.0045, N, -0.002);
      o.peau(TROU, [[0, 0.71], [0.05, 0.73], [0.035, 0.78], [0, 0.79]], N, { d: 0.005 });
      o.clignotant([0.19, 0.86, -0.69], [0.27, 0.86, -0.68]);
      o.retroCarene([0.15, 0.98, -0.66], [0.27, 1.08, -0.62], NOIR);
    });
    bulle(o, FUME, [[0.99, -0.77, 0.075, 0.04], [1.07, -0.69, 0.115, 0.06], [1.135, -0.6, 0.11, 0.06], [1.17, -0.55, 0.075, 0.04]]); tablette(o, [[0.975, -0.77, 0.085], [0.96, -0.64, 0.15], [0.93, -0.52, 0.17]]);
    // Flancs coupés haut devant : les collecteurs et le bloc restent à nu, le sabot les reprend dessous.
    const S = o.surface([[0.19, 0.84, -0.72], [0.215, 0.85, -0.5], [0.215, 0.9, -0.25], [0.2, 0.86, -0.02], [0.225, 0.7, -0.45], [0.22, 0.6, -0.25], [0.2, 0.4, -0.05], [0.19, 0.25, -0.1]]);
    o.sym(() => {
      o.peau(corps, [[-0.74, 0.8], [-0.66, 0.94], [-0.46, 0.95], [-0.3, 0.92], [-0.12, 0.905], [0.04, 0.84], [-0.14, 0.8], [-0.28, 0.73], [-0.44, 0.7], [-0.56, 0.69], [-0.66, 0.73]], S, { ep: 0.016 });
      o.peau(NOIR, [[-0.1, 0.6], [0.02, 0.55], [0.05, 0.34], [-0.04, 0.3], [-0.07, 0.46]], S, { d: 0.012 });
      o.peau(NOIR, [[-0.6, 0.79], [-0.34, 0.8], [-0.22, 0.76], [-0.36, 0.72], [-0.54, 0.73]], S, { d: 0.006 });
      o.filet(accent, [[-0.7, 0.86], [-0.46, 0.855], [-0.2, 0.855], [-0.02, 0.83]], 0.009, S, 0.008);
      o.peau(corps, [[-0.32, 0.74], [-0.06, 0.82], [0.05, 0.62], [0.1, 0.36], [0.07, 0.23], [-0.08, 0.25], [-0.13, 0.46], [-0.21, 0.63]], S, { ep: 0.018 });
    });
    o.corps(corps, { haut: [[-0.4, 0.92], [-0.3, 0.98], [-0.16, 1.01], [-0.02, 0.985], [0.08, 0.89], [0.16, 0.83]], bas: [[-0.4, 0.86], [-0.2, 0.79], [0.02, 0.76], [0.16, 0.78]], large: [[-0.4, 0.08], [-0.26, 0.16], [-0.1, 0.17], [0.02, 0.135], [0.16, 0.085]], e: 3.2, wb: 0.85, wt: 0.65, ym: 0.45 });
    o.bouchon(1.01, -0.17, 0.02);
    o.assise([[0.12, 0.81, 0.87, 0.065, 3], [0.2, 0.775, 0.822, 0.125, 3.4, 0.85], [0.34, 0.775, 0.822, 0.138, 3.6, 0.85], [0.46, 0.8, 0.862, 0.115, 3.4, 0.85], [0.52, 0.85, 0.91, 0.085, 3]]);
    o.assise([[0.52, 0.89, 0.93, 0.075, 3], [0.62, 0.915, 0.96, 0.088, 3.2], [0.76, 0.945, 0.985, 0.06, 3]]);
    o.corps(corps, { haut: [[0.3, 0.8], [0.5, 0.87], [0.68, 0.93], [0.89, 0.99]], bas: [[0.3, 0.71], [0.5, 0.78], [0.68, 0.87], [0.89, 0.955]], large: [[0.3, 0.125], [0.5, 0.12], [0.7, 0.095], [0.89, 0.035]], e: 4.2, wt: 0.72 });
    const Q = o.surface([[0.125, 0.76, 0.32], [0.12, 0.84, 0.52], [0.095, 0.91, 0.7], [0.04, 0.97, 0.88]]);
    o.sym(() => o.peau(NOIR, [[0.34, 0.745], [0.5, 0.81], [0.66, 0.885], [0.5, 0.845], [0.36, 0.79]], Q, { d: 0.01 }));
    F.de(NOIRMAT).coque([[0.2, 0.68, 0.76, 0.095, 4], [0.45, 0.75, 0.83, 0.095, 4], [0.68, 0.86, 0.92, 0.06, 4], [0.82, 0.92, 0.945, 0.03, 4]], { n: 12, sub: 2 });
    F.de(FEU).galet([0.07, 0.024, 0.035], [0, 0.968, 0.885], [0.3, 0, 0], 0.008, 2);
    o.supportPlaque([0, 0.85, 0.68], [0, 0.65, 0.97]);
    return { stop: [0, 0.968, 0.905] as P3, stopTaille: [0.07, 0.022, 0.012] as P3 };
  },
};

export const QUATRE650: Record<string, PortraitMoto> = { tiercelet650: QUATRE };
