// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Portraits des customs en V. */
import * as THREE from "three";
import { Bouche } from "../flammes.ts";
import { ACIER, ALU, CHROME, NOIRMAT, matiere, type Matiere, type P3, type Section } from "../motoFormes.ts";
import type { OutilsMoto, PortraitMoto } from "../motoPortraits.ts";
import { FEU, NOIRVERNIS, TROU } from "./commun.ts";

/** Garde-boue arrière porteur : rangs [z, dessus, demi-largeur, bas des joues] de l'avant vers l'arrière. */
const aile = (o: OutilsMoto, m: Matiere, rangs: [number, number, number, number][]) => o.F.de(m).voile(rangs.map(([z, y, w, b]) => [[-w, b, z], [-w, (y * 2 + b) / 3, z], [-w * 0.86, y - 0.014, z], [-w * 0.45, y - 0.002, z], [0, y, z], [w * 0.45, y - 0.002, z], [w * 0.86, y - 0.014, z], [w, (y * 2 + b) / 3, z], [w, b, z]] as P3[]), { sub: 3, subV: 2 });
/** Filtre à air rond et chromé, posé dans le V, côté droit. */
const filtre = (o: OutilsMoto, y: number, z: number, r: number, m: Matiere) => {
  o.F.de(CHROME).tour([[0, r * 0.9], [0.035, r], [0.05, r * 0.98], [0.056, r * 0.86]], { seg: 28, p: [0.13, y, z], vif: true });
  o.F.de(m).tour([[0.054, r * 0.86], [0.066, r * 0.8], [0.07, r * 0.5], [0.07, 0]], { seg: 28, p: [0.13, y, z] });
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; o.F.de(ACIER).barre([0.18, y + Math.cos(a) * r * 0.92, z + Math.sin(a) * r * 0.92], [0.19, y + Math.cos(a) * r * 0.92, z + Math.sin(a) * r * 0.92], 0.006, 0.006, 6); }
};
const tubes = (o: OutilsMoto, ports: P3[], cans: { y: number; z0: number; z1: number; r: number; m: Matiere }[], x: number) => ports.forEach((p, i) => {
  const { F } = o, c = cans[i % 2], z = p[2] + (i ? 0.1 : -0.1);
  F.de(CHROME).tube([p, [p[0] * 0.6 + 0.12, p[1] - 0.02, z], [x - 0.01, (p[1] + c.y) / 2, z + (i ? 0.02 : 0.06)], [x, c.y + 0.02, z + 0.12], [x, c.y, Math.max(c.z0, z + 0.2)]], 0.024, { n: 12, sub: 5, bouts: false });
  F.de(CHROME).tube([[x, c.y, z + 0.15], [x, c.y, c.z0]], 0.03, { n: 12, sub: 2 });
  F.de(c.m).tube([[x, c.y, c.z0 - 0.01], [x, c.y, c.z0 + 0.05], [x + 0.004, c.y + 0.002, c.z1]], [c.r * 0.74, c.r, c.r], { n: 18, sub: 2 });
  F.de(CHROME).tube([[x + 0.004, c.y + 0.002, c.z1 - 0.004], [x + 0.004, c.y + 0.002, c.z1 + 0.012]], c.r * 1.02, { n: 18, bouts: false }).de(TROU).tube([[x + 0.004, c.y + 0.002, c.z1 + 0.003], [x + 0.004, c.y + 0.002, c.z1 + 0.004]], c.r * 0.92, { n: 16 });
  F.bouches.push(new Bouche(x + 0.004, c.y + 0.002, c.z1 + 0.004, c.r * 0.92));
});

/** Cruiser à cadre faussement rigide : réservoir en larme très penché, compteur sur le dessus, selle en deux étages, jambage peint et longue queue relevée. */
const CUSTOM: PortraitMoto = {
  boucle: true,
  reglage: (G) => { G.amortisseurs = 1; G.arcGardeBoue = [-1.45, 0.14]; G.zQ = 1.0; G.hQ = 0.76; },
  echappement: (o, p) => tubes(o, p, [{ y: 0.21, z0: 0.02, z1: 0.36, r: 0.038, m: CHROME }, { y: 0.3, z0: 0.3, z1: 0.86, r: 0.04, m: CHROME }], 0.19),
  tete: (o) => {
    const { F, G } = o, ch = CHROME; o.phareRond([0, 0, -0.115], 0.08, ch, ch, 0.11);
    F.de(ch).tube([[0, 0, -0.125], [0, 0, -0.08], [0, -0.005, -0.03]], [0.08, 0.07, 0.03], { n: 20, sub: 3, bouts: false });
    F.de(ch).barre([-G.xT, -0.02, -0.02], [G.xT, -0.02, -0.02], 0.012, 0.012, 8); F.sym(() => o.clignotant([G.xT + 0.01, -0.07, -0.03], [G.xT + 0.085, -0.065, -0.035], true));
  },
  caisse: (o) => {
    const { F, G } = o, { corps, accent } = G.C, d = 0.02;
    filtre(o, 0.565, -0.165, 0.085, corps);
    o.corps(corps, { haut: [[-0.43, 0.86], [-0.38, 0.895], [-0.31, 0.905], [-0.2, 0.882], [-0.09, 0.835], [0.0, 0.782], [0.06, 0.74]], bas: [[-0.43, 0.79], [-0.38, 0.715], [-0.25, 0.7], [-0.05, 0.705], [0.06, 0.725]], large: [[-0.43, 0.07], [-0.36, 0.13], [-0.24, 0.155], [-0.1, 0.13], [0.0, 0.085], [0.06, 0.04]], e: 2.5, wb: 0.75, wt: 0.72, ym: 0.4 });
    const S = o.surface([[0.14, 0.8, -0.36], [0.158, 0.79, -0.24], [0.14, 0.78, -0.1], [0.1, 0.745, 0.0], [0.13, 0.86, -0.27], [0.13, 0.73, -0.25]]);
    o.sym(() => { o.filet(accent, [[-0.38, 0.77], [-0.3, 0.745], [-0.12, 0.745], [0.0, 0.752]], 0.004, S, 0.006); o.filet(accent, [[-0.36, 0.84], [-0.26, 0.85], [-0.14, 0.82], [-0.02, 0.77]], 0.004, S, 0.006); });
    // Console chromée et bouchon sur l'arête du réservoir.
    F.de(CHROME).voile([[[-0.03, 0.893, -0.36], [0, 0.91, -0.37], [0.03, 0.893, -0.36]], [[-0.045, 0.892, -0.27], [0, 0.912, -0.27], [0.045, 0.892, -0.27]], [[-0.03, 0.85, -0.12], [0, 0.862, -0.12], [0.03, 0.85, -0.12]], [[-0.014, 0.77, 0.03], [0, 0.776, 0.03], [0.014, 0.77, 0.03]]], { sub: 3 });
    // Selle : creux du pilote bas, pouf qui remonte sur l'aile.
    const A: Section[] = [[0.02, 0.7, 0.755, 0.05, 3], [0.1, 0.66, 0.72, 0.11, 3.2, 0.85], [0.22, 0.6, 0.69, 0.15, 3.4, 0.8], [0.31, 0.6, 0.69, 0.155, 3.6, 0.8], [0.38, 0.65, 0.745, 0.14, 3.4, 0.85], [0.43, 0.72, 0.825, 0.12, 3.2], [0.5, 0.77, 0.862, 0.115, 3.2], [0.66, 0.795, 0.865, 0.1, 3.2], [0.76, 0.795, 0.835, 0.06, 3]]; o.assise(A);
    aile(o, corps, [[0.42, 0.7, 0.1, 0.56], [0.5, 0.765, 0.118, 0.6], [0.62, 0.8 + d * 0.2, 0.122, 0.665], [0.76, 0.795, 0.122, 0.68], [0.9, 0.755, 0.12, 0.655], [1.0, 0.728, 0.115, 0.635], [1.07, 0.735, 0.1, 0.655]]);
    o.sym(() => {
      const B = o.surface([[0.128, 0.6, 0.4], [0.132, 0.7, 0.6], [0.13, 0.7, 0.9], [0.12, 0.7, 1.04], [0.128, 0.55, 0.32]]);
      o.peau(corps, [[0.27, 0.56], [0.36, 0.6], [0.44, 0.71], [0.58, 0.735], [0.98, 0.705], [0.96, 0.675], [0.62, 0.67], [0.5, 0.6], [0.4, 0.52], [0.3, 0.52]], B, { ep: 0.018 });
      F.de(CHROME).barre([0.134, 0.703, 0.66], [0.13, 0.7, 0.92], 0.012, 0.012, 8);
      // Réservoir d'huile peint sous la selle.
      const H = o.surface([[0.15, 0.6, 0.06], [0.155, 0.5, 0.15], [0.14, 0.45, 0.25]]);
      o.peau(corps, [[0.05, 0.6], [0.1, 0.625], [0.27, 0.55], [0.235, 0.42], [0.1, 0.45], [0.065, 0.52]], H, { ep: 0.05 });
    });
    F.de(NOIRMAT).coque([[0.04, 0.44, 0.66, 0.09, 4], [0.24, 0.42, 0.6, 0.1, 4], [0.4, 0.5, 0.66, 0.08, 4]], { n: 14, sub: 2 });
    F.de(FEU).galet([0.1, 0.05, 0.05], [0, 0.71, 1.075], [0.15, 0, 0], 0.016, 2); o.supportPlaque([0, 0.68, 1.03], [0, 0.55, 1.09], true);
    return { stop: [0, 0.71, 1.103], stopTaille: [0.085, 0.036, 0.012] };
  },
};

/** Muscle cruiser : roue avant immense, pneu arrière énorme, aile arrière tronquée, longs silencieux noirs jumelés, phare ramassé. */
const MAMMOUTH: PortraitMoto = {
  boucle: true,
  reglage: (G) => {
    G.amortisseurs = 1; G.arcGardeBoue = [-1.35, 0.12]; G.rayons = false; G.dessinJante = { n: 9, forme: "double", l: 0.01, y: 0.3 }; G.C.jante = matiere(0x1b1c20, 0.35, 0.6); G.zQ = 0.86; G.hQ = 0.71;
    G.teintes = { frette: ALU, fourreau: matiere(0x1b1c20, 0.35, 0.5) };
  },
  echappement: (o, p) => tubes(o, p, [{ y: 0.2, z0: 0.1, z1: 0.7, r: 0.043, m: NOIRVERNIS }, { y: 0.32, z0: 0.25, z1: 0.84, r: 0.046, m: NOIRVERNIS }], 0.225),
  tete: (o) => {
    const { F, G } = o; o.phareRond([0, -0.015, -0.12], 0.09, NOIRVERNIS, NOIRVERNIS, 0.12);
    F.de(NOIRVERNIS).tube([[0, -0.015, -0.135], [0, -0.015, -0.07], [0, -0.02, -0.02]], [0.09, 0.082, 0.04], { n: 20, sub: 3, bouts: false });
    F.de(NOIRMAT).barre([-G.xT, -0.03, -0.02], [G.xT, -0.03, -0.02], 0.014, 0.014, 8); F.sym(() => o.clignotant([G.xT + 0.01, 0.0, 0.03], [G.xT + 0.085, 0.005, 0.035], true));
  },
  caisse: (o) => {
    const { F, G } = o, { corps, accent } = G.C;
    filtre(o, 0.565, -0.19, 0.098, NOIRVERNIS);
    o.corps(corps, { haut: [[-0.5, 0.79], [-0.45, 0.85], [-0.36, 0.866], [-0.27, 0.862], [-0.15, 0.835], [-0.04, 0.78], [0.05, 0.725]], bas: [[-0.5, 0.75], [-0.43, 0.695], [-0.25, 0.685], [-0.05, 0.69], [0.05, 0.7]], large: [[-0.5, 0.08], [-0.42, 0.145], [-0.28, 0.17], [-0.12, 0.145], [0, 0.09], [0.05, 0.045]], e: 2.6, wb: 0.72, wt: 0.74, ym: 0.42 });
    const S = o.surface([[0.155, 0.77, -0.4], [0.172, 0.77, -0.28], [0.15, 0.765, -0.12], [0.11, 0.73, 0.0], [0.15, 0.83, -0.32]]);
    o.sym(() => o.peau(accent, [[-0.4, 0.762], [-0.38, 0.778], [-0.12, 0.765], [-0.1, 0.752]], S, { d: 0.004 }));
    F.de(CHROME).tour([[0, 0.036], [0.012, 0.036], [0.02, 0.024], [0.02, 0]], { seg: 18, p: [0, 0.861, -0.34], rot: [-0.05, 0, Math.PI / 2] });
    o.assise([[0.03, 0.69, 0.735, 0.05, 3], [0.1, 0.65, 0.705, 0.11, 3.2, 0.85], [0.2, 0.61, 0.67, 0.155, 3.4, 0.8], [0.29, 0.6, 0.668, 0.165, 3.6, 0.8], [0.36, 0.63, 0.71, 0.155, 3.4, 0.85], [0.41, 0.68, 0.745, 0.12, 3.2]]);
    o.assise([[0.4, 0.72, 0.77, 0.08, 3], [0.45, 0.72, 0.79, 0.115, 3.4], [0.6, 0.735, 0.785, 0.11, 3.4], [0.72, 0.73, 0.765, 0.07, 3]]);
    aile(o, corps, [[0.36, 0.665, 0.13, 0.52], [0.44, 0.71, 0.152, 0.5], [0.55, 0.732, 0.158, 0.555], [0.68, 0.735, 0.158, 0.575], [0.8, 0.715, 0.157, 0.57], [0.9, 0.67, 0.15, 0.575], [0.95, 0.64, 0.14, 0.585]]);
    o.sym(() => {
      const B = o.surface([[0.165, 0.62, 0.4], [0.168, 0.62, 0.65], [0.165, 0.61, 0.9], [0.15, 0.55, 0.25]]);
      o.peau(NOIRVERNIS, [[0.2, 0.545], [0.42, 0.64], [0.93, 0.628], [0.95, 0.605], [0.88, 0.59], [0.46, 0.6], [0.3, 0.52], [0.22, 0.51]], B, { ep: 0.016 });
      o.filet(CHROME, [[0.24, 0.565], [0.42, 0.643], [0.9, 0.632]], 0.0035, B, 0.003);
      o.peau(FEU, [[0.58, 0.625], [0.72, 0.623], [0.72, 0.605], [0.58, 0.606]], B, { d: 0.004 });
      const H = o.surface([[0.15, 0.6, 0.05], [0.155, 0.5, 0.15], [0.15, 0.45, 0.3]]);
      o.peau(NOIRMAT, [[0.06, 0.6], [0.24, 0.56], [0.32, 0.5], [0.3, 0.4], [0.1, 0.42]], H, { ep: 0.05 });
    });
    F.de(NOIRMAT).coque([[0.04, 0.42, 0.66, 0.09, 4], [0.24, 0.4, 0.6, 0.1, 4], [0.38, 0.5, 0.62, 0.08, 4]], { n: 14, sub: 2 });
    F.de(FEU).galet([0.17, 0.028, 0.03], [0, 0.632, 0.95], [0.3, 0, 0], 0.01, 2); o.supportPlaque([0, 0.6, 0.9], [0, 0.47, 1.05], true);
    return { stop: [0, 0.634, 0.968], stopTaille: [0.15, 0.02, 0.012] };
  },
};

/** Bobber militaire : réservoirs jumeaux à étoile, selle solo, gros phare rond, garde-boue enveloppants, tout en noir sous la peinture olive mate. */
const HIBOU: PortraitMoto = {
  boucle: true,
  reglage: (G) => {
    G.amortisseurs = 1; G.arcGardeBoue = [-1.5, 0.62]; G.rayons = true; G.C.jante = matiere(0x141518, 0.3, 0.5); G.zQ = 0.8; G.hQ = 0.66;
    G.C.corps = matiere(G.f.visuel.couleur, 0.78, 0.05); G.C.cadre = NOIRVERNIS; G.C.moteur = matiere(0x1b1c1f, 0.42, 0.45); G.C.carter = matiere(0x2a2b2f, 0.3, 0.7);
    G.teintes = { frette: NOIRVERNIS, fourreau: NOIRVERNIS, etrier: NOIRMAT };
  },
  echappement: (o, p) => tubes(o, p, [{ y: 0.2, z0: 0.05, z1: 0.8, r: 0.041, m: NOIRMAT }, { y: 0.295, z0: 0.2, z1: 0.66, r: 0.041, m: NOIRMAT }], 0.19),
  tete: (o) => {
    const { F, G } = o; o.phareRond([0, -0.02, -0.13], 0.098, NOIRVERNIS, NOIRVERNIS, 0.12);
    // Nacelle : l'obus du phare file jusqu'au té et couvre le haut de fourche.
    F.de(NOIRVERNIS).tube([[0, -0.02, -0.145], [0, -0.015, -0.07], [0, -0.005, 0.0]], [0.098, 0.094, 0.06], { n: 22, sub: 3, bouts: false });
    F.sym(() => F.de(NOIRVERNIS).tube([[G.xT, 0.05, 0.0], [G.xT, -0.2, 0.0]], 0.036, { n: 14 }));
    F.de(NOIRVERNIS).barre([-G.xT, -0.13, -0.02], [G.xT, -0.13, -0.02], 0.012, 0.012, 8); F.sym(() => o.clignotant([G.xT + 0.01, -0.13, -0.03], [G.xT + 0.075, -0.13, -0.035], true));
  },
  caisse: (o) => {
    const { F, G } = o, { corps, accent } = G.C;
    filtre(o, 0.565, -0.18, 0.09, NOIRVERNIS);
    // Réservoirs jumeaux larges et ventrus, console noire au milieu.
    o.corps(corps, { haut: [[-0.47, 0.81], [-0.42, 0.858], [-0.32, 0.872], [-0.2, 0.858], [-0.09, 0.815], [0.0, 0.76], [0.05, 0.725]], bas: [[-0.47, 0.76], [-0.41, 0.695], [-0.25, 0.68], [-0.05, 0.685], [0.05, 0.705]], large: [[-0.47, 0.08], [-0.4, 0.15], [-0.27, 0.178], [-0.12, 0.158], [0.0, 0.1], [0.05, 0.05]], e: 2.5, wb: 0.72, wt: 0.72, ym: 0.42 });
    const S = o.surface([[0.155, 0.77, -0.39], [0.179, 0.765, -0.27], [0.16, 0.76, -0.13], [0.11, 0.73, 0.0], [0.155, 0.83, -0.29], [0.165, 0.71, -0.26]]);
    const etoile = Array.from({ length: 10 }, (_, i): [number, number] => { const a = (i * Math.PI) / 5, r = i % 2 ? 0.0205 : 0.053; return [-0.235 + Math.sin(a) * r, 0.768 + Math.cos(a) * r]; });
    o.sym(() => o.peau(accent, etoile, S, { d: 0.005 }));
    F.de(NOIRVERNIS).voile([[[-0.035, 0.862, -0.4], [0, 0.88, -0.41], [0.035, 0.862, -0.4]], [[-0.055, 0.87, -0.3], [0, 0.886, -0.3], [0.055, 0.87, -0.3]], [[-0.035, 0.82, -0.12], [0, 0.838, -0.12], [0.035, 0.82, -0.12]], [[-0.014, 0.742, 0.03], [0, 0.75, 0.03], [0.014, 0.742, 0.03]]], { sub: 3 });
    // Selle solo creusée, posée bas entre réservoir et aile.
    o.assise([[0.03, 0.69, 0.735, 0.05, 3], [0.1, 0.65, 0.7, 0.11, 3.2, 0.85], [0.2, 0.605, 0.665, 0.155, 3.4, 0.8], [0.3, 0.6, 0.668, 0.17, 3.6, 0.8], [0.38, 0.63, 0.715, 0.155, 3.4, 0.85], [0.43, 0.68, 0.745, 0.11, 3.2]]);
    // Aile arrière ronde qui suit la roue et s'arrête haut.
    const R = G.rAr + 0.045, W = 0.108, rang = (a: number, b: number): [number, number, number, number] => [G.zAr + Math.sin(a) * R, G.rAr + Math.cos(a) * R, W, G.rAr + Math.cos(a) * R - b];
    aile(o, corps, [rang(-0.85, 0.05), rang(-0.6, 0.1), rang(-0.3, 0.125), rang(0, 0.13), rang(0.3, 0.125), rang(0.6, 0.11), rang(0.85, 0.09), rang(1.02, 0.06)]);
    o.sym(() => {
      const B = o.surface([[0.118, 0.6, 0.4], [0.12, 0.62, 0.65], [0.118, 0.58, 0.9], [0.12, 0.5, 0.25]]);
      o.peau(NOIRVERNIS, [[0.24, 0.5], [0.42, 0.6], [0.62, 0.635], [0.84, 0.6], [0.84, 0.57], [0.62, 0.598], [0.44, 0.56], [0.28, 0.47]], B, { ep: 0.016 });
      // Réservoir d'huile en fer à cheval.
      const H = o.surface([[0.15, 0.6, 0.06], [0.155, 0.5, 0.15], [0.14, 0.45, 0.25]]);
      o.peau(NOIRVERNIS, [[0.05, 0.6], [0.1, 0.62], [0.27, 0.55], [0.235, 0.42], [0.1, 0.45], [0.065, 0.52]], H, { ep: 0.05 });
      // Feux arrière intégrés aux clignotants, de part et d'autre de l'aile.
      F.de(NOIRVERNIS).barre([0.1, 0.5, 0.9], [0.165, 0.5, 0.92], 0.009, 0.009, 8).tour([[-0.03, 0.02], [0, 0.031]], { seg: 16, p: [0.175, 0.5, 0.93], rot: [0, -Math.PI / 2, 0] });
      F.de(FEU).tour([[0, 0.029], [0.012, 0.022], [0.016, 0]], { seg: 16, p: [0.175, 0.5, 0.93], rot: [0, -Math.PI / 2, 0] });
    });
    F.de(NOIRMAT).coque([[0.04, 0.42, 0.64, 0.09, 4], [0.24, 0.4, 0.6, 0.1, 4], [0.36, 0.48, 0.6, 0.07, 4]], { n: 14, sub: 2 });
    const e = rang(0.9, 0); o.supportPlaque([0, e[1] - 0.03, e[0] - 0.02], [0, e[1] - 0.12, e[0] + 0.07], true);
    return { stop: [0, e[1] + 0.012, e[0] + 0.012], stopTaille: [0.07, 0.02, 0.014] };
  },
};

export const CUSTOMS: Record<string, PortraitMoto> = { custom: CUSTOM, mammouth: MAMMOUTH, hibou: HIBOU };
