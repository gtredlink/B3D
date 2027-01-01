// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Portraits des maxi-scooters : architecture moteur horizontal, variateur, tunnel central et position jambes devant. */
import { NOIRMAT, anodise, matiere, type P3 } from "../motoFormes.ts";
import type { OutilsMoto, PortraitMoto } from "../motoPortraits.ts";
import { ARGENT, FEU, GRAPHITE, GRIS, JOUR, MOULE, NOIRVERNIS, OPTIQUE, TITANE_MAT, TROU, brasPlein, bulle, fond, gardeBoueCourt, tablette } from "./commun.ts";

const NOIR = matiere(0x16181c, 0.62, 0.2), CLAIR = matiere(0xbfd4e6, 0.05), FUME = matiere(0x1d2128, 0.08), CAOUTCHOUC = matiere(0x1d1e21, 0.85, 0.05), CARTER = matiere(0x282b31, 0.48, 0.45);

/** Maxi-scooter sportif bicylindre 560 : museau affûté à double optique en retrait, boomerang latéral satiné, marchepieds inclinés, selle étagée à dosseret lombaire, silencieux relevé à droite et feu arrière en T. */
const NAGARE560: PortraitMoto = {
  reglage: (G) => {
    G.scooter = true; G.hs = 0.80; G.inv = true; G.disques = 2; G.rDisque = 0.134; G.disqueAr = true;
    G.lAv = 0.12; G.lAr = 0.16; G.zQ = 1.02; G.hQ = 0.90;
    G.bassin = [0.91, 0.33]; G.pied = [0.22, 0.32, -0.28]; G.poignee = [0.36, 0.16, 0.17]; G.reach = 0.56; G.couche = 0.12;
    G.amortisseurs = 1; G.transmission = "courroie"; G.bagages = false; G.rayons = false;
    G.dessinJante = { n: 5, forme: "double", l: 0.012, y: 0.3 };
    G.C.cadre = matiere(0x2c2f36, 0.45, 0.55); G.C.fourche = anodise(0x24262b); G.C.ressort = matiere(0xd0d4da, 0.35, 0.7);
    G.teintes = { frette: GRAPHITE, etrier: matiere(0x25272c, 0.4, 0.5), bras: matiere(0x26282e, 0.44, 0.55), couronne: NOIR, platine: NOIR, fourreau: anodise(0x24262b) };
  },
  gardeBoue: (o) => gardeBoueCourt(o, o.G.C.corps, 0.62, 0.95, 0.16, 0.48),
  moteur: (o) => {
    const { F } = o;
    // Bicylindre horizontal monté bas devant le pivot de bras oscillant, carter variateur large à gauche.
    F.de(CARTER).galet([0.34, 0.19, 0.36], [0, 0.34, 0.02], [0.06, 0, 0], 0.032, 2);
    F.de(GRAPHITE).galet([0.28, 0.14, 0.24], [0, 0.33, -0.2], [0.04, 0, 0], 0.025, 2);
    F.de(MOULE).plaque([[-0.08, 0.36], [0.06, 0.42], [0.22, 0.41], [0.28, 0.33], [0.24, 0.25], [0.06, 0.24], [-0.08, 0.27]], -0.175, 0.055, 0.018);
    o.couvercle(NOIR, -0.192, 0.335, 0.07, 0.068, { bord: MOULE, ep: 0.022, vis: 6 });
    o.couvercle(CARTER, 0.178, 0.34, 0.06, 0.072, { bord: GRIS, ep: 0.026, vis: 6 });
    // Courroie carénée vers l'axe arrière (transmission secondaire sous bras oscillant).
    F.de(NOIR).galet([0.055, 0.11, 0.56], [0.155, 0.31, 0.42], [0.03, 0, 0], 0.022, 2);
    return [[0.07, 0.25, -0.22], [-0.07, 0.25, -0.22]];
  },
  echappement: (o, ports) => {
    const { F } = o;
    for (const p of ports) {
      F.de(TITANE_MAT).tube([p, [p[0] * 0.9, 0.18, -0.1], [0.06, 0.17, 0.08], [0.14, 0.2, 0.28], [0.18, 0.26, 0.38]], 0.018, { n: 10, sub: 4, bouts: false });
    }
    // Silencieux relevé à droite, enveloppe biseautée sombre et embout aluminium brossé.
    o.silencieux([0.185, 0.255, 0.37], [0.23, 0.46, 0.9], 0.048, 0.072, NOIR, { ex: 0.72, bout: ARGENT });
    F.de(ARGENT).galet([0.014, 0.072, 0.36], [0.242, 0.345, 0.61], [-0.36, -0.07, 0], 0.008, 1);
    F.de(NOIRMAT).barre([0.15, 0.62, 0.58], [0.21, 0.39, 0.68], 0.01, 0.01, 6);
  },
  cadre: (o) => {
    const { F } = o, m = o.G.C.cadre, t = (a: P3, b: P3, r = 0.016) => F.de(m).barre(a, b, r, r, 8);
    F.sym(() => {
      t([0.055, 0.86, -0.5], [0.115, 0.62, -0.32], 0.018);
      t([0.115, 0.62, -0.32], [0.125, 0.36, -0.18], 0.018);
      t([0.125, 0.36, -0.18], [0.135, 0.34, 0.16], 0.019);
      t([0.135, 0.34, 0.16], [0.145, 0.56, 0.3], 0.017);
      t([0.145, 0.56, 0.3], [0.125, 0.74, 0.82], 0.013);
    });
  },
  caisse: (o) => {
    const { F, G } = o, { corps, accent } = G.C;
    const boomer = matiere(0xc6cbd2, 0.30, 0.78, 1), orMat = anodise(0xc99c38);
    brasPlein(o, matiere(0x282b31, 0.44, 0.55), 0.4, 0.14);

    // Tablier avant affûté : deux optiques à diodes en retrait sous sourcils lumineux, prise d'air centrale.
    const N = o.surface([
      [0, 0.73, -0.96], [0, 0.82, -1.03], [0, 0.92, -0.97], [0, 1.01, -0.89],
      [0.1, 0.74, -0.94], [0.12, 0.84, -0.98], [0.15, 0.94, -0.91],
      [0.21, 0.78, -0.84], [0.24, 0.88, -0.82], [0.25, 0.98, -0.76],
      [0.18, 1.03, -0.78], [0.22, 0.7, -0.78],
    ], "z", -1);
    o.sym(() => {
      // Face peinte et bec agressif.
      o.peau(corps, [[0, 0.725], [0.06, 0.72], [0.16, 0.76], [0.24, 0.84], [0.27, 0.95], [0.23, 1.04], [0.13, 1.06], [0, 1.04]], N, { ep: 0.036 });
      // Cavité sombre des optiques jumelles.
      o.peau(NOIRVERNIS, [[0.014, 0.855], [0.03, 0.78], [0.125, 0.798], [0.22, 0.865], [0.225, 0.93], [0.12, 0.892], [0.038, 0.868]], N, { d: 0.004, ep: 0.016 });
      o.peau(OPTIQUE, [[0.042, 0.842], [0.056, 0.808], [0.118, 0.818], [0.122, 0.856], [0.058, 0.852]], N, { d: 0.009 });
      o.peau(OPTIQUE, [[0.145, 0.848], [0.198, 0.876], [0.2, 0.905], [0.145, 0.878]], N, { d: 0.009 });
      // Sourcil lumineux de jour.
      o.filet(JOUR, [[0.018, 0.872], [0.075, 0.896], [0.155, 0.922], [0.232, 0.952]], 0.0045, N, 0.008);
      // Entrée d'air centrale en pointe.
      o.peau(TROU, [[0, 0.735], [0.055, 0.73], [0.085, 0.75], [0.03, 0.768], [0, 0.775]], N, { d: 0.005 });
      // Aileron bas sous l'optique.
      o.peau(accent, [[0.08, 0.735], [0.17, 0.76], [0.235, 0.81], [0.22, 0.825], [0.145, 0.785]], N, { d: 0.006, ep: 0.02 });
      // Clignotants compacts affleurants sur les joues avant.
      o.clignotant([0.238, 0.855, -0.78], [0.268, 0.865, -0.76]);
      // Rétroviseurs fixés sur l'avant du carénage (signature du maxi-scooter).
      o.retroCarene([0.215, 1.035, -0.82], [0.37, 1.125, -0.78], NOIR);
    });

    // Bulle haute transparente placée nettement devant le compteur TFT pour ne jamais couper le regard.
    bulle(o, CLAIR, [
      [1.04, -0.9, 0.125, 0.055],
      [1.16, -0.82, 0.21, 0.085],
      [1.29, -0.72, 0.215, 0.085],
      [1.41, -0.63, 0.165, 0.06],
    ]);
    tablette(o, [[1.04, -0.87, 0.14], [0.99, -0.72, 0.22], [0.93, -0.56, 0.23]]);

    // Cache de guidon compact entre le compteur et la colonne.
    F.de(NOIR).galet([0.24, 0.09, 0.12], [0, 0.96, -0.5], [0.25, 0, 0], 0.025, 2);
    // Support opaque plein sous le compteur TFT fixe.
    F.de(NOIRMAT).galet([0.22, 0.14, 0.14], [0, 0.91, -0.57], [0.1, 0, 0], 0.02, 2);

    // Flancs larges, marchepieds jambes devant et boomerang latéral emblématique.
    const S = o.surface([
      [0.2, 0.84, -0.86], [0.255, 0.98, -0.72], [0.27, 0.88, -0.54],
      [0.265, 0.72, -0.52], [0.245, 0.56, -0.46], [0.23, 0.34, -0.36],
      [0.225, 0.26, -0.15], [0.225, 0.29, 0.08], [0.24, 0.54, 0.22],
      [0.235, 0.74, 0.42], [0.205, 0.82, 0.7], [0.14, 0.87, 0.96],
      [0.21, 0.62, 0.64], [0.22, 0.56, -0.1],
    ]);
    fond(o, [[-0.64, 0.94], [-0.46, 0.94], [-0.42, 0.66], [-0.42, 0.34], [-0.36, 0.24], [0.4, 0.32], [0.94, 0.7], [0.85, 0.82], [0.28, 0.72], [0.14, 0.58], [-0.1, 0.58], [-0.28, 0.72]], 0.34);

    // Contre-tablier intérieur (en retrait de la roue avant) et tunnel central bas (raccord continu vers la selle).
    o.corps(NOIR, {
      haut: [[-0.46, 0.9], [-0.35, 0.88], [-0.24, 0.76], [-0.1, 0.65], [0.04, 0.62], [0.16, 0.68]],
      bas: [[-0.46, 0.32], [-0.36, 0.23], [-0.08, 0.2], [0.16, 0.24]],
      large: [[-0.46, 0.19], [-0.35, 0.17], [-0.24, 0.135], [-0.08, 0.12], [0.08, 0.135], [0.16, 0.16]],
      e: 3.2, wb: 0.95, wt: 0.78, ym: 0.35,
    });
    // Trappe à essence centrale sur le tunnel.
    F.de(ARGENT).galet([0.095, 0.012, 0.12], [0, 0.66, -0.1], [0.35, 0, 0], 0.004, 2);
    // Boîtes à gants symétriques dans le contre-tablier.
    o.sym(() => F.de(NOIRMAT).galet([0.11, 0.13, 0.04], [0.14, 0.8, -0.52], [-0.22, -0.18, 0], 0.012, 2));

    o.sym(() => {
      // Flanc avant de carénage sculpté (dégage l'arche de roue avant et file vers le marchepied).
      o.peau(corps, [[-0.88, 0.84], [-0.8, 0.97], [-0.68, 1.03], [-0.52, 0.99], [-0.42, 0.82], [-0.42, 0.56], [-0.46, 0.34], [-0.54, 0.25], [-0.61, 0.42], [-0.69, 0.58], [-0.79, 0.72]], S, { ep: 0.032 });
      // Joue sombre sculptée dans le carénage avant.
      o.peau(accent, [[-0.68, 0.72], [-0.56, 0.75], [-0.48, 0.62], [-0.49, 0.42], [-0.56, 0.45], [-0.62, 0.58]], S, { d: 0.006, ep: 0.014 });
      // Bas de caisse noir et sabot protecteur.
      o.peau(NOIR, [[-0.56, 0.25], [-0.42, 0.2], [0.08, 0.195], [0.24, 0.22], [0.22, 0.33], [0.08, 0.31], [-0.36, 0.3], [-0.48, 0.36]], S, { ep: 0.028 });
      // Marchepieds inclinés jambes devant + partie plate arrière.
      F.de(CAOUTCHOUC).voile([
        [[0.115, 0.42, -0.45], [0.225, 0.415, -0.44]],
        [[0.115, 0.275, -0.26], [0.235, 0.27, -0.25]],
        [[0.115, 0.26, -0.02], [0.235, 0.258, -0.01]],
        [[0.12, 0.275, 0.16], [0.225, 0.275, 0.16]],
      ], { sub: 2 });
      // Boomerang latéral argenté satiné (signature visuelle immédiate).
      o.peau(boomer, [[-0.58, 0.77], [-0.42, 0.78], [-0.2, 0.63], [0.08, 0.54], [0.24, 0.57], [0.34, 0.67], [0.25, 0.695], [0.06, 0.625], [-0.18, 0.685], [-0.42, 0.84], [-0.56, 0.84]], S, { d: 0.011, ep: 0.022 });
      // Flanc arrière tendu vers la poupe.
      o.peau(corps, [[0.14, 0.55], [0.22, 0.7], [0.42, 0.78], [0.7, 0.85], [0.99, 0.89], [1.02, 0.81], [0.92, 0.72], [0.66, 0.62], [0.34, 0.48], [0.22, 0.42]], S, { ep: 0.03 });
      // Insertion noire sculptée sous la coque arrière.
      o.peau(accent, [[0.28, 0.54], [0.58, 0.64], [0.94, 0.76], [0.92, 0.72], [0.6, 0.6], [0.32, 0.49]], S, { d: 0.005 });
      // Poignées passager intégrées.
      F.de(NOIRMAT).tube([[0.17, 0.825, 0.48], [0.195, 0.865, 0.62], [0.175, 0.885, 0.82], [0.125, 0.89, 0.94]], 0.013, { n: 8, sub: 3 });
      // Filet doré discret rappelant les jantes sur le flanc.
      o.filet(orMat, [[0.34, 0.71], [0.62, 0.805], [0.92, 0.875]], 0.0035, S, 0.006);
      o.clignotant([0.125, 0.77, 0.94], [0.165, 0.775, 0.955]);
    });

    // Large selle étagée biplace avec dosseret lombaire marqué pour le pilote.
    o.assise([
      [0.06, 0.63, 0.72, 0.12, 3.4, 0.9],
      [0.14, 0.64, 0.8, 0.165, 3.6, 0.88],
      [0.28, 0.66, 0.798, 0.185, 3.8, 0.85],
      [0.42, 0.69, 0.812, 0.188, 3.8, 0.85],
      [0.48, 0.71, 0.895, 0.17, 3.6, 0.9],
      [0.54, 0.72, 0.915, 0.165, 3.5, 0.9],
      [0.72, 0.76, 0.925, 0.155, 3.4, 0.9],
      [0.88, 0.8, 0.918, 0.135, 3.2],
      [0.95, 0.825, 0.895, 0.095, 3],
    ]);

    // Passage de roue / dessous de coque fermé.
    F.de(NOIRMAT).coque([[0.18, 0.52, 0.66, 0.16, 4], [0.5, 0.62, 0.76, 0.16, 4], [0.82, 0.74, 0.84, 0.125, 4], [1.0, 0.81, 0.875, 0.075, 4]], { n: 14, sub: 2 });
    // Feu arrière à diodes en T (barre horizontale large + descente centrale).
    F.de(NOIRVERNIS).galet([0.23, 0.07, 0.03], [0, 0.848, 1.005], [0.15, 0, 0], 0.012, 2);
    F.de(FEU).galet([0.205, 0.018, 0.02], [0, 0.872, 1.016], [0.15, 0, 0], 0.008, 2);
    F.de(FEU).galet([0.036, 0.055, 0.02], [0, 0.84, 1.012], [0.15, 0, 0], 0.008, 2);
    // Garde-boue / support de plaque court.
    o.supportPlaque([0, 0.8, 0.9], [0, 0.63, 1.05]);
    return { stop: [0, 0.872, 1.028], stopTaille: [0.18, 0.02, 0.016] };
  },
};

export const SCOOTERS: Record<string, PortraitMoto> = { nagare560: NAGARE560 };
