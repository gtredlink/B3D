// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Supersports des années 2020 : une prise centrale qui porte le projecteur, deux sourcils de feux, carène pleine et échappement sous le moteur. */
import { NOIRMAT, matiere, type P3 } from "../motoFormes.ts";
import type { OutilsMoto, P2, PortraitMoto } from "../motoPortraits.ts";
import { coque } from "../motoCoque.ts";
import { FEU, GRAPHITE, GRIS, JOUR, MOULE, OPTIQUE, TITANE_MAT, TROU, bloc, brasPlein, collecteurs, cuvette, dosseret, fond, gardeBoueCourt, radiateur, tablette } from "./commun.ts";
import { R6 } from "./sportives.ts";

const NOIR = matiere(0x17181b, 0.55, 0.25), FUME = matiere(0x20252c, 0.05);

/** Grande ouïe effilée du flanc. */
const GRANDE: P2[] = [[-0.56, 0.69], [-0.36, 0.665], [-0.15, 0.6], [-0.2, 0.55], [-0.4, 0.575]];

function caisse(o: OutilsMoto, ailerons: boolean) {
  const { F, G } = o, { corps, accent } = G.C;
  brasPlein(o, NOIR);
  fond(o, [[-0.36, 0.8], [-0.12, 0.72], [0.02, 0.62], [0.0, 0.42], [-0.3, 0.42]], 0.2);
  const C = coque({
    axe: [[0.69, -0.862], [0.73, -0.878], [0.82, -0.876], [0.9, -0.83], [0.96, -0.765], [1.03, -0.68], [1.1, -0.595], [1.15, -0.52]],
    flanc: [[0.125, 0.71, -0.79], [0.165, 0.73, -0.7], [0.185, 0.8, -0.7], [0.212, 0.8, -0.5], [0.2, 0.78, -0.3], [0.18, 0.9, -0.63], [0.155, 0.98, -0.6], [0.134, 1.045, -0.54], [0.11, 1.13, -0.46], [0.185, 0.66, -0.02], [0.2, 0.67, -0.6], [0.228, 0.6, -0.38], [0.21, 0.5, -0.08], [0.2, 0.52, -0.5], [0.232, 0.42, -0.3], [0.17, 0.3, -0.38], [0.19, 0.3, -0.15], [0.12, 0.17, -0.36], [0.125, 0.17, 0], [0.15, 0.26, 0.1]],
    L: 0.21, v: 0.3,
  }), RIVE: P2[] = [[0, 0.94], [0.05, 0.946], [0.098, 0.985, 1], [0.128, 1.045]], prise: P2[] = [[0, 0.728], [0.04, 0.732], [0.058, 0.8], [0.062, 0.862], [0.05, 0.882], [0, 0.888]];
  o.sym(() => {
    // Une seule coque, du museau au sabot : la prise centrale, noire, y porte le projecteur unique.
    o.peau(corps, C.trace([{ x: [[0, 0.712], [0.05, 0.712]] }, { z: [[-0.79, 0.705], [-0.7, 0.655, 1], [-0.56, 0.555, 1], [-0.45, 0.4, 1], [-0.415, 0.26], [-0.34, 0.215], [0.06, 0.27], [-0.06, 0.32, 1], [-0.12, 0.45, 1], [-0.115, 0.6], [-0.02, 0.655], [-0.12, 0.722, 1], [-0.3, 0.8, 1], [-0.5, 0.848, 1], [-0.62, 0.862, 1], [-0.672, 0.9, 1], [-0.645, 0.965, 1], [-0.57, 1.035]] }, { x: RIVE.slice().reverse() }, { x: prise.slice().reverse() }]), C, { ep: 0.014, pas: 0.05, nus: [C.trace([{ x: prise }])], trous: [C.profil(GRANDE)] });
    cuvette(o, TROU, C.face(prise), C, 0.03);
    F.de(JOUR).tube([[0.068, 0.885], [0.105, 0.897], [0.155, 0.932]].map(([x, y]) => C.devant(x, y, 0.001)), [0.003, 0.0065, 0.0035], { n: 6, sub: 4 });
    o.verre(FUME, C.trace([{ x: RIVE }, { x: [[0.128, 1.045], [0.118, 1.09, 1], [0.08, 1.125, 1], [0, 1.135]] }]), C, { pas: 0.045 });
  });
  F.de(GRIS).bille(0.04, [0, 0.842, C.z0(0.842) + 0.046], [1.1, 1, 0.7], [0, 0, 0], 16).de(OPTIQUE).bille(0.031, [0, 0.842, C.z0(0.842) + 0.028], [1.1, 1, 0.6], [0, 0, 0], 16);
  tablette(o, [[0.905, -0.78, 0.045], [0.94, -0.68, 0.12], [0.9, -0.54, 0.14]]);
  o.sym(() => {
    cuvette(o, TROU, C.profil(GRANDE), C, 0.02);
    if (ailerons) o.peau(accent, C.profil([[-0.66, 0.65], [-0.4, 0.535], [-0.14, 0.505], [-0.15, 0.475], [-0.42, 0.495], [-0.63, 0.62]]), C, { d: 0.003, pas: 0.05 });
    else o.peau(TROU, C.profil([[-0.38, 0.45], [-0.22, 0.4], [-0.2, 0.36], [-0.34, 0.39]]), C, { d: 0.003, pas: 0.05 });
    o.peau(NOIR, [[-0.41, 0.26], [-0.34, 0.215], [0.06, 0.27], [0.2, 0.18], [-0.34, 0.155]], C, { ep: 0.016 });
  });
  // Ailerons : lames en saillie de chaque côté du museau.
  if (ailerons) o.sym(() => { F.de(NOIR).voile([[[0.17, 0.8, -0.72], [0.265, 0.785, -0.675], [0.27, 0.778, -0.6], [0.2, 0.775, -0.55]], [[0.17, 0.818, -0.72], [0.265, 0.803, -0.675], [0.27, 0.796, -0.6], [0.2, 0.793, -0.55]]], { sub: 2 }).voile([[[0.265, 0.785, -0.675], [0.27, 0.778, -0.6]], [[0.25, 0.84, -0.66], [0.25, 0.845, -0.6]]], { sub: 2 }); });
  F.de(NOIRMAT).coque([[-0.36, 0.15, 0.2, 0.06, 4], [-0.25, 0.135, 0.24, 0.11, 4, 0.6], [0.05, 0.135, 0.24, 0.115, 4, 0.6], [0.2, 0.16, 0.22, 0.08, 4]], { n: 16, sub: 2 });
  // Réservoir haut, échancré aux genoux de noir.
  o.corps(corps, { haut: [[-0.37, 0.93], [-0.28, 0.975], [-0.14, 1.005], [-0.02, 0.995], [0.08, 0.94], [0.15, 0.875], [0.2, 0.83]], bas: [[-0.37, 0.9], [-0.25, 0.855], [-0.08, 0.84], [0.06, 0.81], [0.2, 0.8]], large: [[-0.37, 0.06], [-0.26, 0.145], [-0.08, 0.17], [0.06, 0.135], [0.2, 0.08]], e: 3.2, wb: 0.86, wt: 0.62, ym: 0.35 });
  o.bouchon(1.003, -0.14, 0.03);
  const P = o.surface([[0.13, 0.87, -0.26], [0.158, 0.8, -0.05], [0.135, 0.78, 0.15], [0.17, 0.72, 0.02], [0.13, 0.74, 0.22]]);
  o.sym(() => { o.peau(NOIR, [[-0.3, 0.885], [-0.08, 0.895], [0.1, 0.84], [0.2, 0.79], [0.16, 0.74], [0.02, 0.69], [-0.1, 0.755]], P, { ep: 0.022 }); });
  o.assise([[0.12, 0.8, 0.85, 0.06, 3], [0.18, 0.775, 0.84, 0.11, 3.4, 0.85], [0.3, 0.77, 0.832, 0.14, 3.6, 0.85], [0.42, 0.79, 0.862, 0.13, 3.6], [0.51, 0.83, 0.9, 0.1, 3.4]]);
  // Coque courte en flèche : peinture au-dessus, noir dessous, feu à la pointe.
  const Q = o.surface([[0.12, 0.78, 0.34], [0.125, 0.86, 0.48], [0.115, 0.94, 0.6], [0.08, 1.0, 0.72], [0.03, 1.05, 0.88], [0.08, 0.93, 0.68], [0.11, 0.82, 0.46]]);
  o.sym(() => {
    o.peau(corps, [[0.36, 0.83], [0.5, 0.91], [0.62, 0.975], [0.78, 1.025], [0.92, 1.065], [0.82, 0.985], [0.68, 0.92], [0.52, 0.85], [0.42, 0.81]], Q, { ep: 0.02 });
    o.peau(NOIR, [[0.3, 0.79], [0.42, 0.815], [0.52, 0.853], [0.68, 0.923], [0.84, 0.99], [0.62, 0.84], [0.46, 0.76], [0.34, 0.73]], Q, { d: -0.004, ep: 0.02 });
    o.peau(FEU, [[0.83, 1.01], [0.91, 1.058], [0.86, 1.005]], Q, { d: 0.004 });
  });
  F.de(NOIRMAT).coque([[0.2, 0.7, 0.78, 0.1, 4], [0.45, 0.79, 0.87, 0.095, 4], [0.65, 0.89, 0.96, 0.07, 4], [0.84, 0.99, 1.03, 0.03, 4]], { n: 14, sub: 2 });
  dosseret(o, corps, [[0.93, 0.56, 0.085], [0.985, 0.68, 0.085], [1.038, 0.82, 0.055], [1.06, 0.91, 0.022, 0.006]]);
  o.assise([[0.55, 0.91, 0.965, 0.07, 3], [0.6, 0.93, 0.995, 0.082, 3.2], [0.7, 0.975, 1.03, 0.07, 3.2], [0.79, 1.01, 1.045, 0.045, 3]]);
  o.sym(() => o.retroCarene([0.135, 1.01, -0.6], [0.25, 1.12, -0.56], NOIRMAT));
  o.supportPlaque([0, 0.86, 0.66], [0, 0.78, 0.88]);
  return { stop: [0, 1.015, 0.885] as P3, stopTaille: [0.04, 0.022, 0.016] as P3 };
}

function supersport(n: 2 | 3): PortraitMoto {
  const r9 = n === 3;
  return {
    reglage: (G) => {
      G.dessinJante = { n: 5, forme: r9 ? "double" : "droite", l: r9 ? 0.012 : 0.024, y: 0.3 }; G.zQ = 0.86; G.hQ = 1.045; G.C.cadre = matiere(0x1c1d21, 0.45, 0.4); G.C.fourche = matiere(0xc9a14a, 0.3, 0.85);
      G.teintes = { frette: GRAPHITE, etrier: matiere(0x2a2b2f, 0.4, 0.5), bras: NOIR, couronne: matiere(0x5a5d63, 0.4, 0.8), platine: MOULE };
    },
    gardeBoue: (o) => gardeBoueCourt(o, o.G.C.corps, 0.45, 0.8, 0.16, 0.3),
    moteur: (o) => { radiateur(o, 0.48, -0.34, 0.3, 0.27); return bloc(o, { y: 0.39, z: -0.09, n, incl: 0.55, larg: r9 ? 0.34 : 0.29, carter: GRAPHITE, couvercles: matiere(0x303237, 0.4, 0.5), droite: [0, 0.08, 0.09], gauche: [-0.04, -0.03, 0.082] }); },
    echappement: (o, p) => {
      collecteurs(o, p, { z0: -0.31, yb: 0.19, zc: 0.02 });
      // Silencieux ventral, sortie courte à droite sous le bras.
      o.F.de(matiere(0x4a4c52, 0.35, 0.85)).coque([[-0.02, 0.14, 0.26, 0.085, 3], [0.14, 0.135, 0.27, 0.12, 3.4], [0.25, 0.17, 0.27, 0.1, 3]], { n: 16, sub: 2 });
      o.silencieux([0.09, 0.2, 0.2], [0.155, 0.27, 0.4], 0.045, 0.052, TITANE_MAT, { ex: 0.85, bout: NOIRMAT });
    },
    cadre: R6.cadre,
    caisse: (o) => caisse(o, r9),
  };
}

export const SUPERSPORTS_2020: Record<string, PortraitMoto> = { hayase700: supersport(2), hayase900: supersport(3) };
