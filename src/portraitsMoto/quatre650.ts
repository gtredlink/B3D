// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Portrait de la 650 à quatre cylindres carénée : regard fendu à LED, carénage ouvert sur les quatre collecteurs qui descendent devant le bloc. */
import { NOIRMAT, anodise, matiere, type P3 } from "../motoFormes.ts";
import type { P2, PortraitMoto } from "../motoPortraits.ts";
import { coque } from "../motoCoque.ts";
import { ARGENT, COLLECTEUR, FEU, GRAPHITE, GRIS, JOUR, MOULE, NOIRVERNIS, OPTIQUE, TITANE_MAT, TROU, bloc, brasPlein, colonneA, fond, gardeBoueCourt, radiateur, tablette, menton, cuvette } from "./commun.ts";

const NOIR = matiere(0x16171a, 0.55, 0.25), FUME = matiere(0x20252c, 0.05), SELLE = matiere(0x1b1c20, 0.75);

/** `n` : génération de 2024, à deux longues optiques séparées par un nez peint, carters noirs, décor à trois couleurs et embrayage piloté. */
const quatre = (n: boolean): PortraitMoto => ({
  reglage: (G) => {
    colonneA(G, 0.84); G.zQ = 0.87; G.hQ = 0.97; G.hs = 0.81; G.inv = true; G.bassin = [0.925, 0.3];
    G.dessinJante = { n: 5, forme: "Y", l: 0.012, y: 0.4 }; G.C.cadre = NOIR; G.C.fourche = anodise(n ? 0x17181b : 0xb98a2c); G.C.jante = matiere(0x18191c, 0.4, 0.5, 0.5); G.C.ressort = anodise(n ? 0x8d1f1c : 0xb52a22); G.C.selle = SELLE;
    G.teintes = { frette: GRAPHITE, etrier: matiere(0x2a2b2f, 0.4, 0.5), bras: NOIR, couronne: GRIS, platine: ARGENT, fourreau: NOIR };
  },
  gardeBoue: (o) => gardeBoueCourt(o, o.G.C.corps, 0.45, 0.85, 0.16, 0.3),
  moteur: (o) => {
    radiateur(o, 0.6, -0.37, 0.33, 0.2);
    const p = bloc(o, { y: 0.39, z: -0.06, n: 4, incl: 0.55, larg: 0.37, carter: n ? matiere(0x232428, 0.5, 0.5) : matiere(0x3d352c, 0.45, 0.6), culasse: GRAPHITE, couvercles: n ? matiere(0x2f3136, 0.4, 0.65) : matiere(0x7a6a50, 0.36, 0.8), droite: [0, 0.08, 0.095], gauche: [-0.03, -0.03, 0.085] });
    // Commande électrique de l'embrayage : deux petits moteurs sous un capot, au-dessus du couvercle droit.
    if (n) { o.F.de(NOIR).galet([0.05, 0.085, 0.12], [0.185, 0.515, 0.03], [0.25, 0, 0], 0.016, 2); for (const z of [-0.002, 0.056]) o.F.de(GRIS).barre([0.195, 0.525, z], [0.216, 0.525, z], 0.021, 0.02, 14); }
    return p;
  },
  echappement: (o, p) => {
    const { F } = o;
    // Quatre tubes distincts, chacun dans son plan, visibles de la droite : ils filent sous le moteur vers la collectrice.
    [...p].sort((a, b) => a[0] - b[0]).forEach((s, i) => F.de(COLLECTEUR).tube([s, [s[0], s[1] - 0.03, s[2] - 0.085 - i * 0.012], [s[0] + 0.035 + i * 0.012, 0.37 - i * 0.01, -0.37 + i * 0.012], [0.09 + i * 0.033, 0.24 - i * 0.004, -0.28 + i * 0.012], [0.11 + i * 0.012, 0.2, -0.12 + i * 0.01], [0.1, 0.2, 0.04]], 0.0165, { n: 10, sub: 6, bouts: false }));
    F.de(TITANE_MAT).galet([0.18, 0.09, 0.26], [0.06, 0.2, 0.14], [0, 0, 0], 0.03, 2);
    o.silencieux([0.13, 0.215, 0.2], [0.2, 0.3, 0.46], 0.05, 0.062, matiere(n ? 0xa9aaa8 : 0x8e9197, 0.28, 0.95), { ex: 0.8, bout: NOIRMAT });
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
    const C = coque({
      axe: [[0.7, -0.845], [0.74, -0.868], [0.81, -0.886], [0.86, -0.876], [0.92, -0.83], [0.98, -0.755], [1.04, -0.69], [1.1, -0.625], [1.17, -0.55]],
      flanc: [[0.15, 0.74, -0.75], [0.185, 0.8, -0.7], [0.2, 0.86, -0.66], [0.218, 0.85, -0.5], [0.212, 0.9, -0.28], [0.198, 0.86, -0.04], [0.18, 0.95, -0.6], [0.14, 1.04, -0.56], [0.11, 1.14, -0.47], [0.21, 0.71, -0.6], [0.225, 0.7, -0.45], [0.22, 0.6, -0.25], [0.2, 0.4, -0.05], [0.185, 0.25, -0.02]],
      L: 0.2, v: 0.4,
    }), RIVE: P2[] = [[0, 0.99], [0.045, 0.994], [0.09, 1.015, 1], [0.122, 1.062]], regard: P2[] = [[0, 0.8], [0.04, 0.8], [0.135, 0.843], [0.168, 0.882], [0.17, 0.93], [0.045, 0.9], [0, 0.915]];
    // Génération 2024 : un œil par côté, du bas du nez au haut de la joue.
    const oeil: P2[] = [[0.034, 0.812], [0.1, 0.826], [0.15, 0.862], [0.176, 0.93], [0.164, 0.938], [0.1, 0.894], [0.044, 0.862]];
    // Bas de flanc : en 2024 il descend plus en avant et finit en sabot, percé d'une fenêtre sur les collecteurs.
    const bas: P2[] = n ? [[-0.275, 0.6], [-0.25, 0.42], [-0.265, 0.24], [-0.2, 0.2], [0.05, 0.2], [0.11, 0.28], [-0.01, 0.315], [-0.045, 0.42], [0.02, 0.62]] : [[-0.21, 0.63], [-0.13, 0.46], [-0.08, 0.25], [0.07, 0.23], [0.1, 0.36], [0.05, 0.62]];
    const fenetre = C.profil([[-0.205, 0.43], [-0.145, 0.35], [-0.085, 0.32], [-0.11, 0.275], [-0.21, 0.285]]);
    const conduit = C.profil([[-0.6, 0.79], [-0.34, 0.8], [-0.22, 0.765], [-0.36, 0.725], [-0.54, 0.735]]);
    // Une seule coque : coupée haut devant pour laisser les collecteurs à nu, elle redescend derrière eux jusqu'au sabot.
    o.sym(() => {
      o.peau(corps, C.trace([{ x: [[0, 0.71], [0.045, 0.72]] }, { z: [[-0.79, 0.735], [-0.68, 0.705], [-0.56, 0.69], [-0.44, 0.695], [-0.31, 0.72], ...bas, [-0.03, 0.785], [0.04, 0.84], [-0.12, 0.905], [-0.3, 0.92], [-0.46, 0.935, 1], [-0.58, 0.945, 1], [-0.62, 0.98, 1], [-0.575, 1.045]] }, { x: RIVE.slice().reverse() }, { x: n ? [[0, 0.92], [0, 0.85], [0, 0.78]] : regard.slice().reverse() }]), C, { ep: 0.014, pas: 0.055, ...(n ? { trous: [conduit, fenetre, C.face(oeil)] } : { nus: [C.trace([{ x: regard }])], trous: [conduit] }) });
      cuvette(o, NOIRVERNIS, C.face(n ? oeil : regard), C, 0.016); cuvette(o, NOIR, conduit, C, 0.022);
      if (n) {
        // Filet de jour le long du bord haut, deux projecteurs dessous, petite prise d'air sous la joue.
        o.peau(JOUR, C.face([[0.05, 0.858], [0.1, 0.885], [0.16, 0.929], [0.166, 0.922], [0.104, 0.876], [0.052, 0.85]]), C, { d: -0.004, pas: 0.03 });
        o.peau(OPTIQUE, C.face([[0.05, 0.823], [0.083, 0.829], [0.088, 0.855], [0.056, 0.84]]), C, { d: -0.006, ep: 0.008, pas: 0.03 });
        o.peau(OPTIQUE, C.face([[0.096, 0.834], [0.13, 0.853], [0.143, 0.885], [0.102, 0.863]]), C, { d: -0.006, ep: 0.008, pas: 0.03 });
        o.peau(TROU, C.face([[0.06, 0.776], [0.13, 0.79], [0.155, 0.815], [0.09, 0.802]]), C, { d: 0.003, pas: 0.03 });
        // Décor : éclair sur le nez, large bande claire et pointe de couleur sur le flanc.
        const sombre = ((corps.c >> 16) + ((corps.c >> 8) & 255) + (corps.c & 255)) < 130, clair = matiere(sombre ? 0x3a3d43 : 0xf0f1f3, 0.4, 0.05, 1);
        o.peau(clair, C.face([[0.03, 0.884], [0.085, 0.926], [0.108, 1.0], [0.118, 1.0], [0.1, 0.918], [0.03, 0.872]]), C, { d: 0.003, pas: 0.03 });
        o.peau(accent, C.face([[0.03, 0.9], [0.072, 0.934], [0.1, 0.995], [0.106, 0.995], [0.084, 0.926], [0.03, 0.885]]), C, { d: 0.0035, pas: 0.03 });
        o.peau(clair, C.profil([[-0.645, 0.9], [-0.46, 0.912], [-0.26, 0.9], [-0.1, 0.875], [-0.24, 0.872], [-0.44, 0.868], [-0.6, 0.845]]), C, { d: 0.003, pas: 0.05 });
        o.peau(accent, C.profil([[-0.6, 0.84], [-0.44, 0.862], [-0.24, 0.866], [-0.08, 0.868], [-0.19, 0.838], [-0.4, 0.828], [-0.54, 0.815]]), C, { d: 0.0035, pas: 0.05 });
        o.peau(accent, C.profil([[-0.285, 0.7], [-0.1, 0.755], [-0.115, 0.66], [-0.255, 0.56]]), C, { d: 0.0035, pas: 0.05 });
        o.peau(clair, C.profil([[-0.25, 0.545], [-0.12, 0.642], [-0.125, 0.57], [-0.235, 0.475]]), C, { d: 0.003, pas: 0.05 });
      } else {
        o.peau(OPTIQUE, C.face([[0.045, 0.83], [0.13, 0.868], [0.152, 0.905], [0.055, 0.872]]), C, { d: -0.005, ep: 0.01, pas: 0.03 });
        o.peau(JOUR, C.face([[0.035, 0.887], [0.1, 0.904], [0.158, 0.92], [0.158, 0.913], [0.1, 0.896], [0.035, 0.879]]), C, { d: -0.004, pas: 0.03 });
      }
      o.peau(TROU, C.face([[0, 0.716], [0.05, 0.732], [0.035, 0.78], [0, 0.79]]), C, { d: 0.003, pas: 0.03 });
      menton(o, C, 0.73, 0.15);
      if (!n) o.peau(NOIR, [[-0.1, 0.6], [0.02, 0.55], [0.05, 0.34], [-0.04, 0.3], [-0.07, 0.46]], C, { d: 0.004 });
      if (!n) o.filet(accent, [[-0.62, 0.86], [-0.46, 0.855], [-0.2, 0.855], [-0.02, 0.83]], 0.009, C, 0.004);
      o.clignotant([0.19, 0.86, -0.67], [0.27, 0.86, -0.66]);
      o.retroCarene([0.13, 1.0, -0.62], [0.27, 1.08, -0.62], NOIR);
      o.verre(FUME, C.trace([{ x: RIVE }, { x: [[0.122, 1.062], [0.112, 1.1, 1], [0.075, 1.14, 1], [0, 1.152]] }]), C, { pas: 0.045 });
    });
    tablette(o, [[0.965, -0.74, 0.06], [0.95, -0.64, 0.14], [0.92, -0.52, 0.17]]);
    o.corps(corps, { haut: [[-0.4, 0.92], [-0.3, 0.98], [-0.16, 1.01], [-0.02, 0.985], [0.08, 0.89], [0.16, 0.83]], bas: [[-0.4, 0.86], [-0.2, 0.79], [0.02, 0.76], [0.16, 0.78]], large: [[-0.4, 0.08], [-0.26, 0.16], [-0.1, 0.17], [0.02, 0.135], [0.16, 0.085]], e: 3.2, wb: 0.85, wt: 0.65, ym: 0.45 });
    o.bouchon(1.01, -0.17, 0.02);
    o.assise([[0.12, 0.81, 0.87, 0.065, 3], [0.2, 0.775, 0.822, 0.125, 3.4, 0.85], [0.34, 0.775, 0.822, 0.138, 3.6, 0.85], [0.46, 0.8, 0.862, 0.115, 3.4, 0.85], [0.52, 0.85, 0.91, 0.085, 3]]);
    o.assise([[0.52, 0.89, 0.93, 0.075, 3], [0.62, 0.915, 0.96, 0.088, 3.2], [0.76, 0.945, 0.985, 0.06, 3]]);
    o.corps(corps, { haut: [[0.3, 0.8], [0.5, 0.87], [0.68, 0.93], [0.89, 0.99]], bas: [[0.3, 0.71], [0.5, 0.78], [0.68, 0.87], [0.89, 0.955]], large: [[0.3, 0.125], [0.5, 0.12], [0.7, 0.095], [0.89, 0.035]], e: 4.2, wt: 0.72 });
    const Q = o.surface([[0.125, 0.76, 0.32], [0.12, 0.84, 0.52], [0.095, 0.91, 0.7], [0.04, 0.97, 0.88]]);
    o.sym(() => o.peau(NOIR, [[0.34, 0.745], [0.5, 0.81], [0.66, 0.885], [0.5, 0.845], [0.36, 0.79]], Q, { d: 0.01 }));
    F.de(NOIRMAT).coque([[0.2, 0.68, 0.76, 0.095, 4], [0.45, 0.75, 0.83, 0.095, 4], [0.68, 0.86, 0.92, 0.06, 4], [0.82, 0.92, 0.945, 0.03, 4]], { n: 12, sub: 2 });
    F.de(FEU).galet(n ? [0.088, 0.034, 0.035] : [0.07, 0.024, 0.035], [0, 0.968, 0.885], [0.3, 0, 0], 0.008, 2);
    o.supportPlaque([0, 0.85, 0.68], [0, 0.65, 0.97]);
    return { stop: [0, 0.968, 0.905] as P3, stopTaille: n ? [0.085, 0.03, 0.012] as P3 : [0.07, 0.022, 0.012] as P3 };
  },
});

export const QUATRE650: Record<string, PortraitMoto> = { tiercelet650: quatre(false), tiercelet650_24: quatre(true) };
