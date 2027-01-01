// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Portraits des deux Indiennes modernes à l'allure d'autrefois : roadster monocylindre 450 et café racer bicylindre 650. */
import { ACIER, CHROME, GOMME, NOIRMAT, anodise, matiere, place, type Matiere, type P3, type Section } from "../motoFormes.ts";
import type { OutilsMoto, P2, PortraitMoto, Surface, Volume } from "../motoPortraits.ts";
import { ARGENT, FEU, GRAPHITE, GRIS, JOUR, MOULE, NOIRVERNIS, OPTIQUE, TROU, bloc, dosseret, flanc, gardeBoueCourt, radiateur, repere, serrer } from "./commun.ts";

const NOIR = matiere(0x141518, 0.58, 0.25), POLI = matiere(0xc3c7cc, 0.24, 0.85), CARTER = matiere(0x1f2024, 0.5, 0.5);
const tubes = (o: OutilsMoto, m: Matiere, l: [P3, P3, number?][]) => { o.F.de(m); o.sym(() => { for (const [a, b, r = 0.013] of l) o.F.barre(a, b, r, r, 10); }); };

/** Réservoir en goutte du roadster : épaules hautes, flancs bombés, arrière plongeant sous la selle. */
const GOUTTE: Volume = { haut: [[-0.47, 0.885], [-0.41, 0.95], [-0.29, 0.993], [-0.17, 0.975], [-0.06, 0.905], [0.03, 0.8], [0.07, 0.73]], bas: [[-0.47, 0.79], [-0.4, 0.705], [-0.3, 0.68], [-0.1, 0.682], [0.07, 0.69]], large: [[-0.47, 0.082], [-0.38, 0.137], [-0.24, 0.158], [-0.1, 0.138], [0.0, 0.105], [0.07, 0.085]], e: 2.5, wb: 0.72, wt: 0.62, ym: 0.42, n: 36, pas: 0.022 };

/** Roadster monocylindre 450 : phare rond à diodes, réservoir musclé rayé en biais, selle d'une pièce creusée puis relevée, cadre tubulaire peint, tout le reste noir. */
const MONO_INDIEN: PortraitMoto = {
  reglage: (G) => {
    G.hs = 0.78; G.bassin = [0.895, 0.25]; G.inv = false; G.soufflets = true; G.disques = 1; G.rDisque = 0.155; G.lAr = 0.16; G.zQ = 0.88; G.hQ = 0.89;
    G.poignee = [0.375, 0.165, 0.115]; G.pied = [0.2, 0.4, 0.27]; G.dessinJante = { n: 6, forme: "double", l: 0.014 };
    G.C.jante = matiere(G.f.visuel.accent, 0.35, 0.55, 0.6); G.janteAr = NOIR; G.C.cadre = matiere(G.f.visuel.accent, 0.36, 0.35, 1); G.C.pot = NOIR; G.C.ressort = NOIR;
    G.retros = { rond: true, h: 0.17 }; G.teintes = { frette: NOIR, bras: NOIR, couronne: GRIS, platine: G.C.cadre, fourreau: NOIR };
  },
  gardeBoue: (o) => { gardeBoueCourt(o, o.G.C.corps, 0.52, 1.12, 0.06, 0.6); gardeBoueCourt(o, NOIR, -1.0, 1.6, 0, 1); },
  moteur: (o) => {
    const { F } = o; radiateur(o, 0.565, -0.385, 0.23, 0.23, -0.1);
    const p = bloc(o, { y: 0.375, z: -0.09, n: 1, incl: 0.22, larg: 0.26, ech: 0.96, hauteur: 0.15, carter: CARTER, culasse: GRAPHITE, couvercles: matiere(0x2b2d31, 0.42, 0.55), droite: [0.0, 0.1, 0.1], gauche: [-0.02, -0.02, 0.1] });
    // Couvre-chaîne de distribution, carter de pignon à gauche, sabot plat.
    F.de(CARTER).plaque([[0.06, 0.47], [0.2, 0.46], [0.25, 0.36], [0.2, 0.3], [0.09, 0.31]], -0.125, 0.05, 0.014).galet([0.03, 0.22, 0.07], [0.118, 0.56, -0.1], [-0.22, 0, 0], 0.014, 2);
    F.de(NOIRMAT).coque([[-0.31, 0.24, 0.29, 0.07, 4], [-0.24, 0.185, 0.25, 0.11, 4, 0.75], [0.02, 0.17, 0.21, 0.115, 4, 0.75], [0.16, 0.19, 0.22, 0.09, 4]], { n: 14, sub: 2 });
    return p;
  },
  echappement: (o, [p]) => {
    const { F } = o, inox = matiere(0xa79c8c, 0.28, 0.9);
    F.de(inox).tube([p, [0.02, p[1] - 0.045, p[2] - 0.06], [0.07, 0.42, -0.325], [0.115, 0.3, -0.27], [0.135, 0.245, -0.12], [0.145, 0.25, 0.1], [0.155, 0.3, 0.27]], 0.02, { n: 12, sub: 5, bouts: false });
    o.silencieux([0.155, 0.295, 0.25], [0.2, 0.49, 0.66], 0.026, 0.058, NOIR, { ex: 0.86, bout: inox });
    F.de(inox).tube([[0.1815, 0.397, 0.465], [0.1835, 0.406, 0.485]], 0.0595, { n: 18, ex: 0.86 });
    F.de(NOIRMAT).barre([0.13, 0.52, 0.42], [0.18, 0.41, 0.48], 0.008, 0.008, 6);
  },
  cadre: (o) => {
    const c = o.G.C.cadre;
    tubes(o, NOIR, [[[0.045, 0.83, -0.42], [0.1, 0.56, -0.3], 0.016], [[0.05, 0.86, -0.4], [0.1, 0.7, -0.14], 0.016], [[0.1, 0.56, -0.3], [0.1, 0.43, -0.2], 0.014]]);
    tubes(o, c, [[[0.115, 0.688, -0.2], [0.132, 0.678, 0.23], 0.0155], [[0.135, 0.53, 0.05], [0.128, 0.69, 0.27], 0.0145], [[0.128, 0.69, 0.27], [0.1, 0.8, 0.5], 0.0135], [[0.1, 0.8, 0.5], [0.07, 0.86, 0.74], 0.011], [[0.137, 0.6, 0.15], [0.15, 0.54, 0.2], 0.0125], [[0.15, 0.54, 0.2], [0.152, 0.4, 0.25], 0.0125], [[0.137, 0.645, 0.21], [0.152, 0.56, 0.255], 0.0125], [[0.152, 0.56, 0.255], [0.152, 0.4, 0.285], 0.0125], [[0.125, 0.6, 0.31], [0.1, 0.78, 0.45], 0.012]]);
    o.F.de(c).sym(() => o.F.plaque([[0.225, 0.44], [0.32, 0.425], [0.325, 0.39], [0.27, 0.36], [0.235, 0.375]], 0.155, 0.012, 0.003));
  },
  tete: (o) => { o.F.de(NOIR).sym(() => o.F.barre([o.G.xT, 0.03 * Math.cos(o.G.eps), 0.03 * Math.sin(o.G.eps)], [o.G.xT, -0.2 * Math.cos(o.G.eps), -0.2 * Math.sin(o.G.eps)], 0.0235, 0.0235, 14)); repere(o, "colonne", () => {
    // Optique plate à diodes : couronne de jour, deux rangées de lentilles, barrette.
    const { F, G } = o, p: P3 = [0, 0.895, -0.675], tour = (m: Matiere, r0: number, r1: number, d: number) => F.de(m).tour([[d - 0.03, r0], [d, r0], [d + 0.002, r1]], { seg: 32, p, rot: [0, Math.PI / 2, 0], vif: true });
    F.de(NOIR).tube([[0, 0.893, -0.68], [0, 0.893, -0.64], [0, 0.895, -0.59], [0, 0.9, -0.545]], [0.09, 0.091, 0.078, 0.04], { n: 28, sub: 3 });
    tour(NOIRVERNIS, 0.0905, 0, 0.006); tour(JOUR, 0.083, 0.0715, 0.0085); tour(TROU, 0.0715, 0, 0.009);
    F.de(OPTIQUE).galet([0.115, 0.036, 0.014], [0, 0.917, -0.686], [0, 0, 0], 0.012, 2).galet([0.1, 0.03, 0.014], [0, 0.868, -0.686], [0, 0, 0], 0.012, 2); F.de(NOIRVERNIS).boite([0.142, 0.007, 0.012], [0, 0.8935, -0.686]);
    F.de(NOIR); o.sym(() => { F.barre([G.xT, 0.86, -0.51], [0.085, 0.885, -0.61], 0.011, 0.011, 8).barre([G.xT, 0.93, -0.53], [0.08, 0.92, -0.6], 0.009, 0.009, 8); o.clignotant([G.xT + 0.01, 0.87, -0.52], [G.xT + 0.075, 0.873, -0.53]); });
  }); },
  caisse: (o) => {
    const { F, G } = o, { corps, accent } = G.C, { S } = flanc(GOUTTE);
    o.corps(corps, GOUTTE); o.bouchon(0.991, -0.25, 0.05);
    F.de(NOIRMAT).plaque([[-0.36, 0.72], [0.04, 0.72], [0.24, 0.66], [0.2, 0.56], [-0.08, 0.58], [-0.3, 0.66]], 0, 0.17, 0.012);
    // Décor du réservoir : côté gauche décollé davantage, les diagonales du maillage y dépassent du galbe.
    const G2: Surface = { axe: "x", sens: -1, h: (z, y) => -S.h(z, y), n: (z, y) => { const [a, b] = S.n(z, y); return [-a, -b]; } };
    for (const [C, d0] of [[S, 0.0045], [G2, 0.0085]] as const) {
      // Arrière du réservoir à la teinte du cadre, puis quatre filets qui suivent la coupe en biais.
      o.peau(accent, [[-0.225, 0.968, 1], [-0.13, 0.945], [-0.06, 0.885], [0.02, 0.79], [0.062, 0.725], [0.062, 0.7], [0.0, 0.696], [-0.035, 0.76, 1], [-0.1, 0.86, 1], [-0.16, 0.93, 1]], C, { d: d0, pas: 0.03 });
      for (let i = 0; i < 4; i++) { const d = 0.02 + i * 0.021; o.filet(accent, serrer([[-0.232 - d * 0.6, 0.965], [-0.17 - d, 0.925], [-0.11 - d, 0.852], [-0.05 - d, 0.76], [-0.02 - d, 0.698]]), 0.0042 - i * 0.0004, C, d0); }
    }
    o.sym(() => {
      // Petit cache ovale sous le tube, rayé comme le réservoir.
      const C = o.surface([[0.128, 0.64, -0.16], [0.14, 0.62, 0], [0.135, 0.6, 0.14], [0.13, 0.56, 0.05], [0.138, 0.65, 0.05]]);
      o.peau(corps, [[-0.165, 0.655, 1], [0.0, 0.66], [0.11, 0.655], [0.16, 0.625, 1], [0.1, 0.575, 1], [0.03, 0.562], [-0.07, 0.6]], C, { ep: 0.026 });
      for (const z of [0.0, 0.03, 0.06]) o.filet(accent, [[z - 0.012, 0.654], [z + 0.03, 0.582]], 0.006, C, 0.003);
      // Coque arrière effilée et poignée du passager.
      const Q = o.surface([[0.128, 0.76, 0.4], [0.12, 0.82, 0.6], [0.075, 0.875, 0.86], [0.125, 0.8, 0.42], [0.112, 0.86, 0.62]]);
      o.peau(corps, [[0.365, 0.748], [0.375, 0.79], [0.48, 0.812], [0.64, 0.86], [0.76, 0.905], [0.88, 0.893, 1], [0.8, 0.852], [0.66, 0.81], [0.5, 0.76]], Q, { ep: 0.03 });
      F.de(NOIR).tube([[0.128, 0.81, 0.4], [0.142, 0.835, 0.47], [0.138, 0.868, 0.6], [0.112, 0.882, 0.68]], 0.0085, { n: 8, sub: 3 });
    });
    dosseret(o, corps, [[0.885, 0.73, 0.08], [0.9, 0.8, 0.076], [0.892, 0.88, 0.06]]);
    o.assise([[-0.06, 0.845, 0.9, 0.05, 2.8], [-0.01, 0.765, 0.878, 0.09, 3, 0.9], [0.07, 0.69, 0.822, 0.125, 3.2, 0.85], [0.17, 0.675, 0.783, 0.142, 3.4, 0.85], [0.27, 0.705, 0.782, 0.145, 3.4, 0.85], [0.38, 0.755, 0.832, 0.135, 3.4, 0.85], [0.48, 0.8, 0.905, 0.122, 3.2, 0.9], [0.6, 0.845, 0.942, 0.112, 3, 0.9], [0.69, 0.872, 0.945, 0.095, 3], [0.735, 0.89, 0.925, 0.06, 2.8]]);
    F.de(NOIRMAT).coque([[0.2, 0.62, 0.72, 0.09, 4], [0.4, 0.68, 0.8, 0.1, 4], [0.62, 0.79, 0.87, 0.085, 4], [0.86, 0.855, 0.885, 0.05, 4]], { n: 14, sub: 2 });
    // Feu intégré à la pointe, support de plaque long.
    F.de(FEU).galet([0.1, 0.026, 0.026], [0, 0.872, 0.885], [0.25, 0, 0], 0.01, 2); o.supportPlaque([0, 0.855, 0.8], [0, 0.79, 0.985]);
    return { stop: [0, 0.873, 0.902], stopTaille: [0.085, 0.018, 0.012] };
  },
};

/** Réservoir long du café racer : dos plat, avant tronqué, base droite, creux pour les genoux. */
const LONG: Volume = { haut: [[-0.385, 0.83], [-0.362, 0.882], [-0.3, 0.921], [-0.2, 0.946], [-0.06, 0.957], [0.08, 0.94], [0.175, 0.89], [0.235, 0.805]], bas: [[-0.385, 0.775], [-0.33, 0.752], [-0.1, 0.746], [0.12, 0.75], [0.235, 0.762]], large: [[-0.385, 0.118], [-0.35, 0.14], [-0.2, 0.152], [-0.09, 0.147], [0.0, 0.118], [0.13, 0.106], [0.235, 0.096]], e: 3.7, wb: 0.94, wt: 0.66, ym: 0.4, n: 32, pas: 0.034 };

/** Café racer bicylindre 650 : moteur à ailettes et carters polis au centre du dessin, berceau noir, deux longs silencieux chromés. */
const TWIN_INDIEN: PortraitMoto = {
  reglage: (G) => {
    G.hs = 0.8; G.bassin = [0.915, 0.36]; G.soufflets = true; G.disques = 1; G.rDisque = 0.16; G.disqueAr = true; G.zQ = 0.9; G.hQ = 0.84; G.arcGardeBoue = [-1.35, 0.4];
    G.poignee = [0.275, 0.05, 0.11]; G.pied = [0.2, 0.42, 0.35]; G.platine = 0.11; G.amorto = { haut: [0.69, 0.5], bas: [0.45, 0.635] };
    G.C.jante = NOIRVERNIS; G.C.cadre = NOIRVERNIS; G.C.ressort = NOIRMAT; G.C.collecteur = CHROME; G.C.pot = CHROME;
    G.teintes = { frette: NOIR, bras: NOIR, couronne: ACIER, platine: NOIR, fourreau: NOIR, etrier: NOIR };
  },
  gardeBoue: (o) => { gardeBoueCourt(o, NOIRVERNIS, 0.42, 1.3, 0.03, 0.72); o.sym(() => o.F.de(NOIR).barre([o.G.lAv / 2 + 0.014, 0.0, 0.0], [o.G.lAv / 2 + 0.016, Math.cos(1.1) * o.G.rAv, Math.sin(1.1) * o.G.rAv], 0.0045, 0.0045, 6)); },
  moteur: (o) => {
    const { F } = o, ports: P3[] = [], incl = -0.06;
    // Carter central, puis l'ovale poli de l'embrayage à droite, un couvercle triangulaire et celui du pignon à gauche.
    F.de(MOULE).plaque([[-0.15, 0.4], [-0.12, 0.5], [-0.02, 0.535], [0.16, 0.53], [0.25, 0.47], [0.26, 0.33], [0.18, 0.265], [-0.04, 0.255], [-0.13, 0.3]], 0, 0.22, 0.02);
    F.galet([0.17, 0.06, 0.26], [0, 0.25, 0.04], [0, 0, 0], 0.02, 2);
    const oval = (x: number, m: Matiere, z0: number, z1: number, y: number, h: number, w: number) => { const c = (z0 + z1) / 2, a = (z1 - z0) / 2, S: Section[] = [-1, -0.94, -0.78, -0.45, 0, 0.45, 0.78, 0.94, 1].map((t) => { const k = Math.sqrt(1 - t * t) ** 0.72; return [c + a * t, y - h * Math.max(0.12, k), y + h * Math.max(0.12, k), w * Math.max(0.3, k ** 0.6), 3, 0.72, 0.72, 0.5, x]; }); F.de(m).coque(S, { n: 22, sub: 1 }); };
    oval(0.1, POLI, -0.145, 0.235, 0.4, 0.13, 0.068);
    F.de(MOULE).barre([0.166, 0.315, 0.07], [0.172, 0.315, 0.07], 0.02, 0.018, 14).barre([0.12, 0.5, 0.13], [0.125, 0.56, 0.135], 0.014, 0.012, 10).barre([0.125, 0.56, 0.135], [0.125, 0.575, 0.135], 0.019, 0.017, 10);
    F.de(POLI).plaque([[-0.14, 0.47], [-0.06, 0.515], [0.1, 0.505], [0.115, 0.455], [0.05, 0.34], [-0.005, 0.285], [-0.075, 0.3], [-0.135, 0.38]], -0.12, 0.07, 0.022, true);
    o.couvercle(ARGENT, -0.152, 0.375, -0.03, 0.05, { ep: 0.012, vis: 4 }); F.de(ARGENT).plaque([[0.125, 0.5], [0.23, 0.49], [0.255, 0.38], [0.2, 0.3], [0.115, 0.32]], -0.118, 0.05, 0.016);
    F.dans(PENCHE(incl), () => {
      // Fût noir à ailettes, culasse claire, couvre-culasse en deux bosses.
      F.de(GRAPHITE).galet([0.27, 0.17, 0.16], [0, 0.08, 0], [0, 0, 0], 0.012, 1);
      for (let i = 0; i < 6; i++) F.de(i > 3 ? ARGENT : GRAPHITE).galet([0.312, 0.0075, 0.212], [0, 0.024 + i * 0.0205, 0], [0, 0, 0], 0.0035, 1);
      F.de(ARGENT); for (let i = 0; i < 3; i++) F.galet([0.316, 0.0085, 0.216], [0, 0.148 + i * 0.0175, 0], [0, 0, 0], 0.004, 1);
      F.galet([0.29, 0.06, 0.185], [0, 0.165, 0], [0, 0, 0], 0.012, 2);
      o.sym(() => { F.de(POLI).galet([0.128, 0.046, 0.165], [0.078, 0.205, 0], [0, 0, 0], 0.02, 3).barre([0.14, 0.196, 0], [0.163, 0.196, 0], 0.034, 0.03, 18); F.de(ACIER); for (const z of [-0.05, 0.05]) F.barre([0.15, 0.165, z], [0.162, 0.165, z], 0.007, 0.007, 6); });
      // Pipes d'admission et corps d'injection.
      o.sym(() => { F.de(GOMME).barre([0.068, 0.16, 0.085], [0.066, 0.17, 0.14], 0.026, 0.026, 12).de(ARGENT).barre([0.066, 0.17, 0.135], [0.064, 0.175, 0.2], 0.031, 0.03, 14).galet([0.05, 0.05, 0.04], [0.105, 0.176, 0.165], [0, 0, 0], 0.01, 2); });
      F.de(NOIRMAT).galet([0.2, 0.13, 0.12], [0, 0.16, 0.26], [0, 0, 0], 0.02, 2);
    });
    for (const x of [0.078, -0.078]) ports.push([x, 0.655, -0.135]);
    return ports;
  },
  echappement: (o, ports) => {
    const { F } = o;
    for (const p of ports) {
      const s = Math.sign(p[0]), x = (v: number) => v * s;
      F.de(POLI).barre(p, [p[0], p[1] - 0.004, p[2] - 0.022], 0.031, 0.029, 14);
      F.de(CHROME).tube([p, [x(0.09), 0.65, -0.215], [x(0.112), 0.602, -0.272], [x(0.13), 0.47, -0.262], [x(0.145), 0.335, -0.2], [x(0.153), 0.268, -0.115], [x(0.162), 0.25, 0.06], [x(0.176), 0.27, 0.28], [x(0.192), 0.315, 0.44]], 0.0215, { n: 12, sub: 5, bouts: false });
      // Silencieux évasé, collier, embout conique rétréci.
      const a: P3 = [x(0.19), 0.305, 0.41], b: P3 = [x(0.215), 0.462, 0.91], pt = (t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      F.de(CHROME).tube([pt(0), pt(0.12), pt(0.4), pt(0.75), pt(0.92)], [0.025, 0.034, 0.045, 0.053, 0.055], { n: 22, sub: 4 }).tube([pt(0.05), pt(0.075)], 0.0335, { n: 18 }).tube([pt(0.92), pt(1)], [0.055, 0.038], { n: 22 });
      F.de(TROU).tube([pt(1.001), pt(1.003)], 0.027, { n: 16 }); F.de(ACIER).tube([pt(0.915), pt(0.925)], 0.0558, { n: 22 });
      F.de(ARGENT).barre([x(0.165), 0.42, 0.42], pt(0.12), 0.009, 0.009, 6);
    }
  },
  cadre: (o) => tubes(o, o.G.C.cadre, [[[0.035, 0.81, -0.395], [0.095, 0.5, -0.235], 0.016], [[0.095, 0.5, -0.235], [0.1, 0.27, -0.165], 0.016], [[0.1, 0.27, -0.165], [0.105, 0.235, -0.08], 0.016], [[0.105, 0.235, -0.08], [0.115, 0.245, 0.22], 0.016], [[0.115, 0.245, 0.22], [0.125, 0.38, 0.27], 0.017],
    [[0.04, 0.83, -0.38], [0.115, 0.735, 0.2], 0.016], [[0.118, 0.74, 0.19], [0.13, 0.37, 0.24], 0.019], [[0.12, 0.735, 0.47], [0.132, 0.39, 0.265], 0.019], [[0.115, 0.735, 0.18], [0.105, 0.735, 0.86], 0.014]]),
  tete: (o) => repere(o, "colonne", () => {
    const { F, G } = o;
    F.de(NOIRVERNIS).tube([[0, 0.905, -0.575], [0, 0.905, -0.54], [0, 0.908, -0.495], [0, 0.912, -0.465]], [0.091, 0.09, 0.074, 0.03], { n: 26, sub: 3, bouts: false });
    o.phareRond([0, 0.905, -0.578], 0.0905, NOIRVERNIS, CHROME, 0.8);
    F.de(ARGENT); o.sym(() => { F.barre([G.xT, 0.86, -0.46], [0.082, 0.895, -0.53], 0.011, 0.011, 8).barre([G.xT, 0.93, -0.485], [0.08, 0.92, -0.525], 0.009, 0.009, 8); o.clignotant([G.xT + 0.01, 0.862, -0.465], [G.xT + 0.055, 0.865, -0.475], true); });
  }),
  caisse: (o) => {
    const { F, G } = o, { corps, accent } = G.C, { S, dessus } = flanc(LONG);
    o.corps(corps, LONG);
    // Deux bandes de course claires sur le dos du réservoir.
    F.de(accent).sym(() => { const L: P3[][] = []; for (let i = 0; i <= 26; i++) { const z = -0.372 + i * 0.0228; L.push([0.02, 0.033, 0.047].map((x) => [x, dessus(z, x) + 0.0028, z] as P3)); } F.voile(L, { sub: 1, subV: 1 }); });
    F.de(CHROME).tour([[0, 0.04], [0.012, 0.04], [0.018, 0.034], [0.02, 0]], { seg: 24, p: [0, 0.95, -0.15], rot: [0, 0, Math.PI / 2] });
    o.sym(() => o.filet(accent, [[-0.36, 0.777], [-0.2, 0.77], [0.1, 0.773], [0.22, 0.778]], 0.0025, S, 0.003));
    // Arête du creux de genou.
    o.sym(() => o.filet(matiere(0x5d0c12, 0.45, 0.2, 0.6), [[-0.035, 0.785], [-0.055, 0.84], [-0.045, 0.878], [-0.01, 0.898], [0.06, 0.9], [0.135, 0.882], [0.19, 0.845]], 0.0035, S, 0.0025));
    // Selle à dosseret, fine à l'avant, bourrelet et bosse.
    o.assise([[0.215, 0.755, 0.82, 0.08, 3.2], [0.28, 0.745, 0.808, 0.112, 3.6, 0.95], [0.38, 0.745, 0.8, 0.128, 3.8, 0.95], [0.48, 0.748, 0.806, 0.13, 3.8, 0.95], [0.53, 0.748, 0.83, 0.13, 3.6, 0.95], [0.6, 0.75, 0.868, 0.126, 3.2, 0.95], [0.7, 0.752, 0.873, 0.12, 3.2, 0.95], [0.8, 0.757, 0.863, 0.108, 3.2, 0.95], [0.865, 0.765, 0.835, 0.085, 3], [0.885, 0.775, 0.81, 0.06, 2.8]]);
    F.de(NOIRMAT).coque([[0.2, 0.7, 0.755, 0.09, 4], [0.5, 0.71, 0.755, 0.105, 4], [0.86, 0.725, 0.772, 0.075, 4]], { n: 14, sub: 2 });
    F.de(NOIR).tube([[-0.092, 0.765, 0.8], [-0.095, 0.82, 0.875], [-0.075, 0.87, 0.905], [0, 0.88, 0.91], [0.075, 0.87, 0.905], [0.095, 0.82, 0.875], [0.092, 0.765, 0.8]], 0.0085, { n: 8, sub: 4 });
    // Caches triangulaires entre les tubes, liseré clair, boîtier noir derrière.
    F.de(NOIRMAT).plaque([[0.2, 0.735], [0.47, 0.735], [0.29, 0.42], [0.22, 0.42]], 0, 0.2, 0.012);
    const T = o.surface([[0.13, 0.72, 0.22], [0.136, 0.72, 0.44], [0.135, 0.46, 0.27], [0.142, 0.63, 0.32]]);
    o.sym(() => {
      o.peau(NOIRVERNIS, [[0.215, 0.718], [0.44, 0.718], [0.415, 0.665], [0.3, 0.462], [0.262, 0.45], [0.24, 0.47]], T, { ep: 0.03 });
      const c: P2[] = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; c.push([0.315 + Math.cos(a) * 0.029, 0.648 + Math.sin(a) * 0.029]); }
      o.peau(matiere(0xb58d45, 0.3, 0.85), c, T, { d: 0.003 }); o.peau(NOIRVERNIS, c.map(([z, y]) => [0.315 + (z - 0.315) * 0.8, 0.648 + (y - 0.648) * 0.8]), T, { d: 0.005 });
      // Platine polie et bonbonne dorée de l'amortisseur.
      F.de(ARGENT).plaque([[0.36, 0.5], [0.44, 0.475], [0.45, 0.42], [0.37, 0.35], [0.33, 0.385]], 0.158, 0.014, 0.004);
      F.de(anodise(0xb98a35)).barre([0.166, 0.685, 0.548], [0.166, 0.575, 0.61], 0.0205, 0.0205, 14).de(ACIER).barre([0.166, 0.705, 0.537], [0.166, 0.685, 0.548], 0.0215, 0.0215, 14).barre([0.166, 0.695, 0.5], [0.166, 0.695, 0.54], 0.016, 0.016, 10);
    });
    dosseret(o, NOIR, [[0.715, 0.46, 0.085, 0.03], [0.728, 0.64, 0.09, 0.035], [0.722, 0.8, 0.09, 0.04], [0.69, 0.92, 0.086, 0.04], [0.64, 1.0, 0.08, 0.035]]);
    F.de(NOIR).tube([[0, 0.735, 0.84], [0, 0.755, 0.93]], [0.03, 0.034], { n: 14, ex: 1.4 }); F.de(CHROME).galet([0.098, 0.064, 0.02], [0, 0.762, 0.935], [0.1, 0, 0], 0.01, 2); F.de(FEU).galet([0.09, 0.056, 0.06], [0, 0.762, 0.965], [0.1, 0, 0], 0.018, 3);
    o.supportPlaque([0, 0.7, 0.9], [0, 0.665, 1.0], true);
    return { stop: [0, 0.76, 0.998], stopTaille: [0.07, 0.036, 0.012] };
  },
};
/** Repère du bloc-cylindres : pied sur le carter, légèrement couché vers l'avant. */
function PENCHE(i: number) { return place([0, 0.52, -0.045], [i, 0, 0]); }

/** Roadster néo-rétro flat-twin 1 170 cm³ : fourche inversée dorée, jantes à rayons, réservoir bicolore aluminium brossé avec snorkel à droite, cylindres boxer ailettés, monobras cardan à droite et double mégaphone superposé à gauche. */
const LUCHS1200: PortraitMoto = {
  reglage: (G) => {
    G.genre = "retro"; G.variante = "twin"; G.hs = 0.805; G.inv = true; G.rayons = true; G.disques = 2; G.rDisque = 0.16; G.disqueAr = true;
    G.lAv = 0.12; G.lAr = 0.18; G.zQ = 0.89; G.hQ = 0.86; G.monobras = true; G.transmission = "cardan"; G.amortisseurs = 1;
    G.bassin = [0.92, 0.32]; G.poignee = [0.35, 0.14, 0.12]; G.pied = [0.21, 0.39, 0.22];
    G.C.cadre = NOIR; G.C.fourche = anodise(0xc49a3a); G.C.jante = NOIRVERNIS; G.janteAr = NOIRVERNIS; G.C.ressort = NOIR;
    G.retros = { rond: true, h: 0.16 };
    G.teintes = { frette: GRAPHITE, etrier: matiere(0x282a2f, 0.4, 0.5), bras: matiere(0x222429, 0.45, 0.5), couronne: NOIR, platine: ARGENT, fourreau: matiere(0x1f2126, 0.42, 0.5) };
  },
  gardeBoue: (o) => gardeBoueCourt(o, NOIRVERNIS, 0.52, 1.05, 0.06, 0.62),
  moteur: (o) => {
    const { F } = o;
    // Carter central nervuré du boxer montant haut sous le réservoir + boîte et carter frontal noir.
    F.de(CARTER).galet([0.23, 0.34, 0.42], [0, 0.48, -0.04], [0, 0, 0], 0.036, 2);
    F.de(NOIR).galet([0.2, 0.24, 0.16], [0, 0.47, -0.26], [0, 0, 0], 0.028, 2);
    // Boîte de vitesses / embrayage et triangle de boîte à air remplissant l'espace sous la selle.
    F.de(CARTER).galet([0.21, 0.22, 0.26], [0, 0.52, 0.16], [0, 0, 0], 0.03, 2);
    F.de(NOIRMAT).galet([0.22, 0.2, 0.26], [0, 0.66, 0.08], [0, 0, 0], 0.024, 2);
    F.de(matiere(0x18191c, 0.78, 0.3)).galet([0.19, 0.1, 0.03], [0, 0.66, -0.34], [-0.1, 0, 0], 0.008, 1);
    // Deux gros cylindres à plat (boxer 1 170 cm³) dépassant franchement de part et d'autre.
    for (const s of [-1, 1]) {
      const x0 = s * 0.11, x1 = s * 0.31, zC = -0.14 + (s > 0 ? 0.015 : -0.015);
      F.de(GRAPHITE).barre([x0, 0.44, zC], [x1, 0.43, zC], 0.088, 0.088, 16);
      // Ailettes de refroidissement air/huile.
      F.de(ARGENT);
      for (let i = 0; i < 6; i++) {
        const xi = x0 + (x1 - x0) * (0.2 + i * 0.12);
        F.galet([0.007, 0.195, 0.205], [xi, 0.435, zC], [0, 0, 0], 0.003, 1);
      }
      // Couvre-culasse sculpté en aluminium brossé.
      F.de(POLI).galet([0.065, 0.165, 0.195], [x1 + s * 0.025, 0.43, zC], [0, 0, 0], 0.024, 2);
      F.de(NOIR).galet([0.024, 0.05, 0.14], [x1 + s * 0.058, 0.43, zC], [0, 0, 0], 0.01, 1);
      // Pipe d'admission arrière.
      F.de(MOULE).barre([s * 0.22, 0.47, zC + 0.08], [s * 0.16, 0.56, 0.08], 0.026, 0.024, 10);
    }
    return [[0.24, 0.35, -0.14], [-0.24, 0.35, -0.17]];
  },
  echappement: (o, ports) => {
    const { F } = o, inox = matiere(0xb2a592, 0.26, 0.94);
    for (const p of ports) {
      const s = Math.sign(p[0]);
      F.de(inox).tube([p, [s * 0.22, 0.26, -0.28], [s * 0.14, 0.21, -0.18], [s * 0.05, 0.20, 0.05], [-0.14, 0.24, 0.26]], 0.021, { n: 10, sub: 5, bouts: false });
    }
    // Double mégaphone titane/alu brossé superposé à GAUCHE (signature du roadster flat-twin).
    const tit = matiere(0xb4b8be, 0.3, 0.9);
    F.de(inox).tube([[-0.14, 0.24, 0.24], [-0.18, 0.31, 0.38]], 0.028, { n: 12, sub: 3 });
    o.silencieux([-0.18, 0.31, 0.36], [-0.215, 0.43, 0.86], 0.036, 0.052, tit, { ex: 0.92, bout: NOIR });
    o.silencieux([-0.18, 0.41, 0.38], [-0.215, 0.54, 0.85], 0.036, 0.05, tit, { ex: 0.92, bout: NOIR });
    F.de(ARGENT).barre([-0.14, 0.56, 0.55], [-0.2, 0.48, 0.62], 0.009, 0.009, 6);
  },
  cadre: (o) => {
    tubes(o, NOIR, [
      [[0.045, 0.86, -0.42], [0.135, 0.68, -0.14], 0.016],
      [[0.045, 0.78, -0.44], [0.135, 0.56, -0.22], 0.014],
      [[0.135, 0.68, -0.14], [0.135, 0.68, 0.2], 0.015],
      [[0.135, 0.68, 0.2], [0.115, 0.76, 0.52], 0.013],
      [[0.115, 0.76, 0.52], [0.09, 0.81, 0.78], 0.011],
      [[0.135, 0.54, 0.16], [0.11, 0.76, 0.5], 0.012],
    ]);
  },
  tete: (o) => repere(o, "colonne", () => {
    const { F, G } = o;
    F.de(NOIRVERNIS).tube([[0, 0.885, -0.61], [0, 0.885, -0.56], [0, 0.89, -0.51], [0, 0.895, -0.475]], [0.095, 0.094, 0.076, 0.03], { n: 26, sub: 3, bouts: false });
    o.phareRond([0, 0.885, -0.612], 0.095, NOIRVERNIS, CHROME, 0.82);
    F.de(ARGENT); o.sym(() => {
      F.barre([G.xT, 0.85, -0.48], [0.088, 0.88, -0.55], 0.011, 0.011, 8).barre([G.xT, 0.92, -0.5], [0.085, 0.91, -0.545], 0.009, 0.009, 8);
      o.clignotant([G.xT + 0.012, 0.855, -0.48], [G.xT + 0.068, 0.858, -0.49], true);
    });
  }),
  caisse: (o) => {
    const { F, G } = o, { corps, accent } = G.C;
    // Réservoir sculpté bicolore (noir vernis sur le dos, flancs aluminium brossé).
    const RES: Volume = {
      haut: [[-0.44, 0.875], [-0.36, 0.93], [-0.22, 0.97], [-0.08, 0.965], [0.05, 0.905], [0.14, 0.82]],
      bas: [[-0.44, 0.815], [-0.28, 0.745], [-0.08, 0.735], [0.06, 0.745], [0.14, 0.76]],
      large: [[-0.44, 0.09], [-0.34, 0.165], [-0.18, 0.19], [-0.04, 0.162], [0.06, 0.12], [0.14, 0.095]],
      e: 2.7, wb: 0.78, wt: 0.65, ym: 0.42, n: 34, pas: 0.025,
    };
    const { S } = flanc(RES);
    const G2: Surface = { axe: "x", sens: -1, h: (z, y) => -S.h(z, y), n: (z, y) => { const [a, b] = S.n(z, y); return [-a, -b]; } };
    o.corps(corps, RES);
    // Bouchon Monza chromé centré.
    F.de(CHROME).tour([[0, 0.042], [0.014, 0.042], [0.02, 0.032], [0.022, 0]], { seg: 24, p: [0, 0.97, -0.18], rot: [0, 0, Math.PI / 2] });
    // Flancs en aluminium brossé (décollés de 4 mm à droite, 8 mm à gauche pour éviter le z-fighting).
    for (const [C, d0] of [[S, 0.0045], [G2, 0.0085]] as const) {
      o.peau(accent, [[-0.36, 0.86], [-0.24, 0.91], [-0.08, 0.905], [0.04, 0.84], [0.09, 0.77], [-0.06, 0.752], [-0.26, 0.76]], C, { d: d0, pas: 0.032 });
    }
    // Écope d'admission effilée en aluminium brossé sur le flanc DROIT (signature asymétrique).
    F.de(POLI).tube([[0.168, 0.805, -0.35], [0.192, 0.802, -0.22], [0.184, 0.79, -0.06]], [0.028, 0.036, 0.018], { n: 12, sub: 3, ex: 0.75 });
    F.de(TROU).galet([0.036, 0.04, 0.016], [0.168, 0.806, -0.355], [0.04, 0.08, 0], 0.012, 1);

    // Selle plate basse classique en cuir noir surpiqué.
    o.assise([
      [0.12, 0.74, 0.825, 0.09, 3.2],
      [0.2, 0.725, 0.808, 0.125, 3.5, 0.9],
      [0.34, 0.725, 0.805, 0.142, 3.6, 0.9],
      [0.48, 0.735, 0.818, 0.14, 3.6, 0.9],
      [0.62, 0.76, 0.838, 0.128, 3.4],
      [0.78, 0.785, 0.85, 0.105, 3.2],
      [0.86, 0.798, 0.84, 0.075, 3],
    ]);
    F.de(NOIRMAT).coque([[0.12, 0.66, 0.735, 0.105, 4], [0.46, 0.69, 0.76, 0.11, 4], [0.84, 0.76, 0.81, 0.075, 4]], { n: 14, sub: 2 });
    // Feu arrière LED compact intégré sous la selle.
    F.de(FEU).galet([0.095, 0.03, 0.028], [0, 0.812, 0.868], [0.22, 0, 0], 0.01, 2);
    o.supportPlaque([0, 0.76, 0.8], [0, 0.62, 0.98], true);
    return { stop: [0, 0.812, 0.885], stopTaille: [0.08, 0.022, 0.012] };
  },
};

export const CLASSIQUES: Record<string, PortraitMoto> = { mainate: MONO_INDIEN, rollier: TWIN_INDIEN, luchs1200: LUCHS1200 };
