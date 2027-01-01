// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Portraits des deux minis à roues de 12 pouces : même monocylindre couché à air, deux caractères opposés. */
import { ACIER, ALU, CHROME, NOIRMAT, anodise, matiere, type Matiere, type P3 } from "../motoFormes.ts";
import type { OutilsMoto, PortraitMoto } from "../motoPortraits.ts";
import { ARGENT, FEU, GRAPHITE, GRIS, JOUR, MOULE, NOIRVERNIS, OPTIQUE, TROU, colonneA, fond, repere } from "./commun.ts";

const NOIR = matiere(0x17181b, 0.62, 0.2), LAQUE = matiere(0x141519, 0.3, 0.3, 1), SELLE = matiere(0x1c1d21, 0.75);

/** Monocylindre horizontal : carters ronds sous le cadre, cylindre à ailettes couché vers la roue avant. */
function moteurCouche(o: OutilsMoto, carter: Matiere, couvercle: Matiere): P3[] {
  const { F } = o, y = 0.37, z = -0.02;
  F.de(carter).plaque([[z - 0.13, y + 0.03], [z - 0.09, y + 0.085], [z + 0.04, y + 0.095], [z + 0.14, y + 0.055], [z + 0.15, y - 0.04], [z + 0.08, y - 0.095], [z - 0.06, y - 0.1], [z - 0.13, y - 0.045]], 0, 0.19, 0.016);
  o.couvercle(couvercle, 0.098, y - 0.005, z + 0.025, 0.088, { ep: 0.038, bord: carter }); o.couvercle(couvercle, -0.098, y, z + 0.005, 0.075, { ep: 0.034, bord: carter });
  // Cylindre couché : fût, ailettes, culasse et cache-culbuteurs rond.
  F.de(carter).galet([0.11, 0.105, 0.11], [0, y + 0.015, z - 0.16], [0.1, 0, 0], 0.012, 1);
  F.de(ALU); for (let i = 0; i < 6; i++) F.galet([0.155, 0.142, 0.007], [0, y + 0.017 + i * 0.0012, z - 0.12 - i * 0.017], [0.1, 0, 0], 0.003, 1);
  F.de(couvercle).galet([0.13, 0.125, 0.05], [0, y + 0.025, z - 0.245], [0.1, 0, 0], 0.022, 2);
  o.couvercle(couvercle, 0.066, y + 0.025, z - 0.243, 0.033, { ep: 0.018, vis: 4 });
  // Pipe d'admission qui remonte vers la boîte à air.
  F.de(NOIRMAT).tube([[0, y + 0.075, z - 0.22], [0, y + 0.16, z - 0.19], [0, y + 0.18, z - 0.09]], 0.026, { n: 10, sub: 3 });
  return [[0.03, y - 0.04, z - 0.25]];
}

/** Mini rétro : phare rond chromé, réservoir bicolore en goutte, selle matelassée épaisse, garde-boue chromés, pot haut sous sa tôle ajourée. */
const MONKEY: PortraitMoto = {
  reglage: (G) => {
    colonneA(G, 0.75); G.hs = 0.775; G.zQ = G.zAr - 0.02; G.hQ = 0.8;
    G.rayons = false; G.crampons = true; G.lAv = 0.122; G.lAr = 0.14; G.xT = 0.112; G.rDisque = 0.11; G.disques = 1; G.disqueAr = true; G.inv = true;
    G.dessinJante = { n: 5, forme: "double", l: 0.012, y: 0.4 };
    G.bassin = [0.885, 0.22]; G.pied = [0.17, 0.31, -0.02]; G.poignee = [0.36, 0.3, 0.14]; G.reach = 0.55; G.couche = 0.12; G.retros = { rond: true, h: 0.14 };
    G.amortisseurs = 2; G.amorto = { haut: [0.69, 0.4], bas: [G.rAr + 0.02, G.zAr - 0.04] };
    G.C.fourche = anodise(0x1c1d22); G.C.jante = matiere(0x17181b, 0.4, 0.4, 0.5); G.C.ressort = matiere(G.f.visuel.couleur, 0.4, 0.3, 1); G.C.selle = SELLE;
    G.teintes = { frette: GRAPHITE, etrier: GRAPHITE, bras: NOIR, couronne: GRIS, platine: NOIR, fourreau: NOIR };
  },
  moteur: (o) => moteurCouche(o, MOULE, ARGENT),
  echappement: (o, p) => {
    const { F } = o;
    F.de(CHROME).tube([p[0], [0.06, 0.245, -0.25], [0.12, 0.23, -0.12], [0.165, 0.245, 0.04], [0.18, 0.36, 0.14], [0.19, 0.47, 0.2]], 0.019, { n: 12, sub: 5, bouts: false });
    o.silencieux([0.19, 0.465, 0.18], [0.2, 0.535, 0.62], 0.038, 0.05, CHROME, { bout: NOIRMAT });
    // Tôle chromée ajourée qui protège la jambe.
    F.de(ARGENT).tube([[0.2, 0.492, 0.2], [0.205, 0.515, 0.34], [0.208, 0.535, 0.48]], [0.04, 0.056, 0.048], { n: 16, sub: 2, ex: 0.75 });
    F.de(TROU); for (let i = 0; i < 6; i++) F.galet([0.008, 0.03, 0.016], [0.249, 0.504 + i * 0.006, 0.26 + i * 0.038], [0.5, 0, 0], 0.004, 1);
  },
  cadre: (o) => {
    const { F } = o;
    F.de(NOIR).tube([[0, 0.72, -0.34], [0, 0.69, -0.18], [0, 0.6, 0.02], [0, 0.45, 0.15], [0, 0.38, 0.17]], 0.036, { n: 12, sub: 4 });
    F.sym(() => { F.tube([[0.045, 0.69, -0.12], [0.085, 0.69, 0.12], [0.085, 0.69, 0.34], [0.06, 0.66, 0.52]], 0.015, { n: 8, sub: 3 }); F.barre([0.085, 0.47, 0.17], [0.085, 0.69, 0.34], 0.012, 0.012, 8); });
  },
  gardeBoue: (o) => {
    const { F, G } = o, L: P3[][] = [], w = G.lAv / 2 + 0.014, R = G.rAv + 0.028;
    for (let i = 0; i <= 8; i++) {
      const a = -0.74 + i * 0.19, k = i === 8 ? 0.7 : i === 0 ? 0.85 : 1;
      L.push([[-w * k, R - 0.04], [-w * 0.8 * k, R - 0.006], [0, R + 0.008], [w * 0.8 * k, R - 0.006], [w * k, R - 0.04]].map(([x, r]) => [x, Math.cos(a) * r, Math.sin(a) * -r] as P3));
    }
    F.de(CHROME).voile(L, { sub: 3, subV: 2 }); F.sym(() => F.barre([G.xT, 0.02, 0], [w * 0.95, R - 0.035, -0.02], 0.005, 0.005, 6));
  },
  caisse: (o) => {
    const { F, G } = o, { corps, accent } = G.C;
    // Réservoir rond : dessus clair, bas à la couleur.
    o.corps(corps, { haut: [[-0.33, 0.755], [-0.29, 0.83], [-0.2, 0.862], [-0.09, 0.855], [0.0, 0.815], [0.05, 0.76]], bas: [[-0.33, 0.715], [-0.26, 0.66], [-0.1, 0.645], [0.0, 0.67], [0.05, 0.725]], large: [[-0.33, 0.05], [-0.27, 0.12], [-0.16, 0.148], [-0.05, 0.128], [0.05, 0.065]], e: 2.2, wb: 0.85, wt: 0.82, ym: 0.45, n: 28, pas: 0.022, peindre: (z, y) => y > 0.775 + (z + 0.15) * 0.08 ? accent : null });
    o.bouchon(0.862, -0.17, 0);
    F.de(CHROME).sym(() => F.bille(0.027, [0.146, 0.752, -0.17], [0.25, 1, 1], [0, 0, 0], 14));
    // Cache latéral peint et boîtier noir sous le réservoir.
    F.de(NOIR).galet([0.17, 0.13, 0.13], [0, 0.565, -0.14], [0.2, 0, 0], 0.03, 2);
    const S = o.surface([[0.115, 0.66, -0.02], [0.135, 0.6, 0.12], [0.115, 0.66, 0.3], [0.12, 0.52, 0.06], [0.11, 0.54, 0.22]]);
    fond(o, [[-0.04, 0.68], [0.3, 0.68], [0.22, 0.52], [0.04, 0.5]], 0.17);
    o.sym(() => { o.peau(corps, [[-0.05, 0.665], [0.06, 0.69], [0.27, 0.685], [0.3, 0.645], [0.2, 0.525], [0.04, 0.515], [-0.04, 0.575]], S, { ep: 0.03 }); o.filet(accent, [[0.0, 0.6], [0.1, 0.62], [0.22, 0.605]], 0.008, S, 0.004); });
    // Selle épaisse à boudins, liseré clair.
    o.assise([[-0.03, 0.735, 0.79, 0.07, 3], [0.03, 0.715, 0.803, 0.128, 3.2, 0.9], [0.16, 0.71, 0.792, 0.15, 3.4, 0.9], [0.34, 0.715, 0.8, 0.152, 3.4, 0.9], [0.46, 0.73, 0.815, 0.135, 3.4, 0.9], [0.52, 0.755, 0.805, 0.09, 3]]);
    F.de(matiere(0x2e3036, 0.7)); for (let i = 0; i < 9; i++) { const z = 0.05 + i * 0.048; F.tube([[-0.12, 0.79, z], [-0.07, 0.806, z], [0, 0.809, z], [0.07, 0.806, z], [0.12, 0.79, z]], 0.006, { n: 6, sub: 3 }); }
    F.de(ARGENT).sym(() => F.tube([[0.08, 0.738, -0.025], [0.152, 0.742, 0.12], [0.156, 0.744, 0.34], [0.138, 0.752, 0.47], [0.07, 0.765, 0.53]], 0.0045, { n: 6, sub: 4 }));
    // Garde-boue arrière chromé, feu rond et clignotants ronds sur leur support.
    const gb = o.gardeBoueArriere(CHROME, -0.35, 0.95, 0.075, 0.0);
    void gb;
    F.de(CHROME).sym(() => F.tube([[0.09, 0.69, 0.4], [0.1, 0.72, 0.56], [0.06, 0.73, 0.63]], 0.009, { n: 8, sub: 3 }));
    F.de(CHROME).tour([[-0.05, 0.022], [-0.02, 0.044], [0.0, 0.046]], { seg: 20, p: [0, 0.71, G.zQ + 0.13], rot: [0, -Math.PI / 2, 0] });
    F.de(FEU).bille(0.036, [0, 0.71, G.zQ + 0.135], [1, 1, 0.45], [0, 0, 0], 14);
    o.supportPlaque([0, 0.66, G.zQ + 0.11], [0, 0.52, G.zQ + 0.265], true);
    return { stop: [0, 0.71, G.zQ + 0.155], stopTaille: [0.056, 0.056, 0.008] };
  },
};

/** Mini roadster : masque à LED superposées, fourche inversée dorée, écopes anguleuses, selle plate d'un seul tenant, pot haut ramassé. */
const GROM: PortraitMoto = {
  reglage: (G) => {
    colonneA(G, 0.74); G.hs = 0.761; G.zQ = G.zAr + 0.02; G.hQ = 0.83;
    G.inv = true; G.lAv = 0.12; G.lAr = 0.132; G.xT = 0.11; G.rDisque = 0.115; G.disques = 1; G.disqueAr = true;
    G.dessinJante = { n: 5, forme: "Y", l: 0.014, y: 0.45 };
    G.bassin = [0.875, 0.24]; G.pied = [0.18, 0.33, 0.1]; G.poignee = [0.33, 0.25, 0.12]; G.reach = 0.54; G.couche = 0.24; G.retros = { rond: false, h: 0.11 };
    G.amortisseurs = 1; G.C.fourche = anodise(0xc79a3c); G.C.jante = matiere(0x17181b, 0.4, 0.4, 0.5); G.C.ressort = matiere(0x303238, 0.4, 0.5); G.C.selle = SELLE;
    G.teintes = { frette: GRAPHITE, etrier: GRAPHITE, bras: NOIR, couronne: GRIS, platine: ARGENT, fourreau: NOIR };
  },
  moteur: (o) => moteurCouche(o, matiere(0x202126, 0.48, 0.5), matiere(0x2b2d32, 0.4, 0.6)),
  echappement: (o, p) => {
    const { F } = o;
    F.de(NOIR).tube([p[0], [0.06, 0.24, -0.25], [0.12, 0.23, -0.1], [0.16, 0.27, 0.08], [0.175, 0.45, 0.22], [0.18, 0.55, 0.33]], 0.022, { n: 12, sub: 5, bouts: false });
    o.silencieux([0.175, 0.54, 0.29], [0.18, 0.66, 0.66], 0.055, 0.072, NOIR, { ex: 0.72, bout: ARGENT });
    F.de(matiere(0x4a4d53, 0.45, 0.6)).tube([[0.19, 0.575, 0.37], [0.194, 0.635, 0.56]], 0.07, { n: 16, ex: 0.7 });
  },
  cadre: (o) => {
    const { F } = o;
    F.de(NOIR).tube([[0, 0.72, -0.33], [0, 0.68, -0.14], [0, 0.56, 0.06], [0, 0.4, 0.17]], 0.042, { n: 12, sub: 4 });
    F.sym(() => { F.tube([[0.04, 0.67, -0.12], [0.085, 0.7, 0.14], [0.085, 0.72, 0.4], [0.055, 0.76, 0.58]], 0.016, { n: 8, sub: 3 }); F.barre([0.085, 0.45, 0.18], [0.085, 0.72, 0.4], 0.013, 0.013, 8); });
  },
  gardeBoue: (o) => {
    const { F, G } = o, L: P3[][] = [], w = G.lAv / 2 + 0.016, R = G.rAv + 0.022;
    for (let i = 0; i <= 8; i++) {
      const a = -0.95 + i * 0.19, k = i === 8 ? 0.6 : i === 0 ? 0.75 : 1;
      L.push([[-w * k, R - 0.05], [-w * 0.75 * k, R - 0.004], [0, R + 0.01], [w * 0.75 * k, R - 0.004], [w * k, R - 0.05]].map(([x, r]) => [x, Math.cos(a) * r, Math.sin(a) * -r] as P3));
    }
    F.de(G.C.corps).voile(L, { sub: 3, subV: 2 });
  },
  tete: (o) => repere(o, "colonne", () => {
    const { F, G } = o, { corps } = G.C;
    // Masque taillé à la serpe, deux projecteurs à LED l'un au-dessus de l'autre.
    const N = o.surface([[0, 0.66, -0.485], [0, 0.75, -0.51], [0, 0.85, -0.45], [0.06, 0.68, -0.47], [0.085, 0.76, -0.475], [0.07, 0.84, -0.43], [0.1, 0.8, -0.42]], "z", -1);
    o.sym(() => {
      o.peau(corps, [[0.04, 0.66], [0.09, 0.71], [0.108, 0.8], [0.082, 0.855], [0, 0.865], [0, 0.838], [0.058, 0.828], [0.07, 0.75], [0.05, 0.69], [0, 0.668], [0, 0.645]], N, { ep: 0.035 });
      o.peau(NOIRVERNIS, [[0, 0.668], [0.05, 0.69], [0.07, 0.75], [0.058, 0.828], [0, 0.838]], N, { d: -0.008, ep: -0.008 });
      o.peau(OPTIQUE, [[0, 0.772], [0.044, 0.775], [0.05, 0.808], [0.036, 0.818], [0, 0.82]], N, { d: 0.004, ep: 0.012, pas: 0.03 });
      o.peau(OPTIQUE, [[0, 0.7], [0.028, 0.705], [0.042, 0.74], [0, 0.752]], N, { d: 0.004, ep: 0.012, pas: 0.03 });
      o.filet(JOUR, [[0.012, 0.762], [0.048, 0.758], [0.062, 0.772]], 0.003, N, 0.006);
      F.de(NOIR).barre([G.xT - 0.01, 0.77, -0.38], [0.07, 0.76, -0.44], 0.01, 0.01, 8);
      o.clignotant([G.xT + 0.015, 0.74, -0.4], [G.xT + 0.085, 0.745, -0.41]);
    });
    F.de(NOIRMAT).galet([0.12, 0.17, 0.05], [0, 0.755, -0.415], [-0.3, 0, 0], 0.015, 2);
  }),
  caisse: (o) => {
    const { F, G } = o, { corps } = G.C;
    o.corps(NOIR, { haut: [[-0.3, 0.8], [-0.22, 0.875], [-0.12, 0.88], [-0.02, 0.83], [0.05, 0.765]], bas: [[-0.3, 0.7], [-0.14, 0.62], [0.05, 0.68]], large: [[-0.3, 0.07], [-0.2, 0.12], [-0.08, 0.12], [0.05, 0.075]], e: 3, ym: 0.4 });
    o.bouchon(0.878, -0.13, 0);
    // Écopes en pointe vers l'avant, insert noir en biais, gros cabochon rond à l'axe du cadre.
    const S = o.surface([[0.14, 0.82, -0.36], [0.17, 0.85, -0.18], [0.155, 0.78, 0.02], [0.175, 0.7, -0.22], [0.16, 0.6, -0.08], [0.13, 0.68, 0.12], [0.135, 0.55, 0.08]]);
    o.sym(() => {
      o.peau(corps, [[-0.385, 0.81], [-0.24, 0.87], [-0.12, 0.855], [0.02, 0.785], [0.15, 0.735], [0.16, 0.66], [0.08, 0.54], [-0.04, 0.55], [-0.1, 0.63], [-0.26, 0.66], [-0.33, 0.72]], S, { ep: 0.028 });
      o.peau(LAQUE, [[-0.27, 0.78], [-0.15, 0.8], [-0.02, 0.735], [-0.07, 0.69], [-0.2, 0.7]], S, { d: 0.006, ep: 0.012 });
      F.de(ARGENT).tour([[0, 0.036], [0.012, 0.03], [0.014, 0]], { seg: 18, p: [0.148, 0.6, 0.04] });
      o.filet(ACIER, [[-0.3, 0.745], [-0.2, 0.685]], 0.004, S, 0.005);
    });
    fond(o, [[-0.28, 0.76], [0.12, 0.72], [0.06, 0.56], [-0.08, 0.6]], 0.2);
    o.assise([[-0.02, 0.73, 0.79, 0.055, 3], [0.06, 0.708, 0.768, 0.11, 3.4, 0.85], [0.2, 0.705, 0.76, 0.135, 3.6, 0.85], [0.34, 0.715, 0.772, 0.132, 3.6, 0.85], [0.5, 0.75, 0.815, 0.11, 3.4], [0.62, 0.78, 0.83, 0.06, 3]]);
    // Coque arrière courte, pincée sous la selle.
    o.corps(corps, { haut: [[0.14, 0.715], [0.34, 0.735], [0.5, 0.775], [0.66, 0.815]], bas: [[0.14, 0.66], [0.34, 0.67], [0.52, 0.73], [0.66, 0.785]], large: [[0.14, 0.11], [0.36, 0.105], [0.52, 0.085], [0.66, 0.045]], e: 4 });
    F.de(FEU).galet([0.07, 0.024, 0.02], [0, 0.8, 0.665], [0.3, 0, 0], 0.008, 2);
    o.supportPlaque([0, 0.73, 0.63], [0, 0.56, 0.86]);
    return { stop: [0, 0.8, 0.678], stopTaille: [0.07, 0.022, 0.012] };
  },
};

export const MINIS: Record<string, PortraitMoto> = { sapajou125: MONKEY, lutin125: GROM };
