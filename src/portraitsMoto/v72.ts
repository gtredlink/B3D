// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Famille française à V-twin 72° (1999-2009) : moteur porteur pendu sous deux gros tubes qui plongent de la colonne au pivot, amortisseur couché sous le carter.
 * `SOCLE` porte ce que les six versions partagent ; chacune garde sa tête, son réservoir, sa selle, sa pointe et ses échappements.
 */
import { ACIER, ALU, CHROME, NOIRMAT, PLASTIQUE, anodise, matiere, peinture, type Matiere, type P3 } from "../motoFormes.ts";
import type { OutilsMoto, P2, PortraitMoto, Volume } from "../motoPortraits.ts";
import { coque } from "../motoCoque.ts";
import { ARGENT, GRAPHITE, GRIS, MOULE, NOIRVERNIS, TROU, bloc, brasPlein, colonneA, cuvette, dosseret, flanc, fond, gardeBoueCourt, menton, radiateur, repere, serrer, tablette } from "./commun.ts";

type Outils = OutilsMoto;
const NOIR = matiere(0x141518, 0.55, 0.25), INOX = matiere(0xa99c8a, 0.28, 0.95), BROSSE = matiere(0xbfc2c7, 0.34, 0.9), LIN = matiere(0xb0b3b8, 0.34, 0.8), FUME = matiere(0x2a3038, 0.05), GANSE = matiere(0xb3202a, 0.6), TUBE = matiere(0x17181c, 0.42, 0.35), OREF = matiere(0xb8923f, 0.35, 0.8);

/** Moteur : cylindres ailetés à 72° l'un de l'autre, grands couvercles ronds des deux côtés, radiateur à joues d'aluminium. */
function moteur(o: Outils, clair: boolean): P3[] {
  const { F } = o, carter = clair ? matiere(0x85898f, 0.42, 0.75) : matiere(0x1d1e22, 0.45, 0.5), couv = clair ? LIN : matiere(0x24262a, 0.38, 0.55);
  radiateur(o, 0.6, -0.365, 0.3, 0.26, -0.24);
  o.sym(() => F.de(ALU).galet([0.012, 0.27, 0.06], [0.178, 0.6, -0.36], [-0.24, 0, 0], 0.005, 1));
  return bloc(o, { y: 0.37, z: -0.05, n: 2, incl: 0.66, arriere: 0.597, larg: 0.35, carter, culasse: clair ? carter : NOIR, couvercles: couv, ailettes: true, droite: [0.0, 0.07, 0.112], gauche: [0.0, 0.03, 0.1], hauteur: 0.14, profondeur: 0.16 });
}
/** Deux gros tubes courbes au-dessus du V, puis l'amortisseur couché sous le carter. */
function cadre(o: Outils) {
  const { F, G } = o, m = G.C.cadre, y0 = G.hPiv - 0.05, z0 = G.zPiv + 0.05;
  o.sym(() => {
    F.de(m).tube([[0.035, y0, z0], [0.11, y0 - 0.02, z0 + 0.1], [0.152, 0.79, -0.18], [0.158, 0.775, 0.0], [0.155, 0.69, 0.13], [0.145, 0.53, 0.175], [0.14, 0.37, 0.17]], 0.0255, { n: 10, sub: 3 });
    F.plaque([[0.11, 0.54], [0.2, 0.52], [0.225, 0.41], [0.2, 0.3], [0.12, 0.31]], 0.142, 0.022, 0.006, true);
    F.barre([0.05, y0 - 0.07, z0 + 0.03], [0.13, 0.77, -0.24], 0.015, 0.015, 8);
  });
  const a: P3 = [0, 0.2, -0.05], b: P3 = [0, 0.235, 0.22], n = 7;
  F.de(ACIER).barre(a, b, 0.019, 0.019, 10).de(ARGENT);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t; F.barre([0, y - 0.001, z - 0.006], [0, y + 0.001, z + 0.006], 0.036, 0.036, 14); }
}
/** Gaine percée posée sur un tube montant. */
function percee(o: Outils, a: P3, b: P3, r: number) {
  const { F } = o, s = Math.sign(a[0]), n = 5;
  F.de(BROSSE).barre(a, b, r, r, 12).de(TROU);
  for (let i = 0; i < n; i++) for (const e of [-1, 1]) { const t = (i + 1) / (n + 1); F.barre([a[0] + (b[0] - a[0]) * t + s * (r - 0.004), a[1] + (b[1] - a[1]) * t + e * 0.009, a[2] + (b[2] - a[2]) * t], [a[0] + (b[0] - a[0]) * t + s * (r + 0.0015), a[1] + (b[1] - a[1]) * t + e * 0.009, a[2] + (b[2] - a[2]) * t], 0.0055, 0.0055, 4); }
}
/** Deux silencieux bas relevés, un de chaque côté : le tube avant passe sous le carter, l'arrière le rejoint. */
function potsBas(o: Outils, p: P3[], coul: Matiere, haut: number) {
  const { F } = o, [av, ar] = p;
  F.de(INOX).tube([av, [0.02, av[1] - 0.05, -0.36], [0.05, 0.4, -0.375], [0.08, 0.235, -0.3], [0.13, 0.19, -0.12], [0.155, 0.21, 0.12], [0.175, 0.28, 0.33]], 0.0225, { n: 10, sub: 3 });
  F.tube([ar, [-0.08, ar[1], ar[2] + 0.05], [-0.15, 0.45, 0.2], [-0.155, 0.27, 0.12], [-0.16, 0.24, 0.2], [-0.175, 0.28, 0.33]], 0.0225, { n: 10, sub: 3 }).barre([-0.13, 0.19, -0.02], [0.13, 0.19, -0.02], 0.025, 0.025, 10).tube([[-0.13, 0.19, -0.02], [-0.155, 0.22, 0.1], [-0.16, 0.24, 0.2]], 0.022, { n: 10, sub: 3 });
  for (const s of [1, -1]) { o.silencieux([s * 0.176, 0.28, 0.31], [s * 0.212, haut, 0.9], 0.047, 0.063, coul, { bout: GRAPHITE }); F.de(ALU).barre([s * 0.13, 0.56, 0.42], [s * 0.18, 0.43, 0.6], 0.009, 0.009, 6); }
}
/** Tubes montants percés de chaque côté, gros silencieux courts sous la selle. */
function potsHauts(o: Outils, p: P3[]) {
  const { F } = o, [av, ar] = p, X = 0.185;
  const boucle = (s: number, dep: P3[], y: number): P3[] => [...dep, [s * 0.1, 0.24, -0.33], [s * 0.165, 0.27, -0.36], [s * X, 0.42, -0.36], [s * X, y - 0.05, -0.335], [s * X, y, -0.27]];
  F.de(INOX).tube([av, [0.03, av[1] - 0.07, -0.38], [0.05, 0.42, -0.385], ...boucle(1, [], 0.6)], 0.0235, { n: 8, sub: 3 }).tube([[0.05, 0.3, -0.36], [-0.02, 0.24, -0.34], ...boucle(-1, [], 0.6)], 0.0235, { n: 8, sub: 3 });
  // Le cylindre arrière sort à gauche, repart vers l'avant sous le premier tube et le rejoint en bas.
  F.tube([ar, [-0.09, ar[1], ar[2] + 0.05], [-0.17, 0.52, 0.12], [-X, 0.535, 0.02]], 0.0225, { n: 8, sub: 2 }).tube([[-X, 0.53, -0.2], [-X, 0.48, -0.285], [-X + 0.01, 0.34, -0.3], [-0.12, 0.25, -0.29], [-0.04, 0.24, -0.3]], 0.0225, { n: 8, sub: 2 });
  percee(o, [-X, 0.535, 0.03], [-X, 0.53, -0.21], 0.026);
  for (const s of [1, -1]) {
    percee(o, [s * X, 0.598, -0.28], [s * X, 0.618, 0.02], 0.027);
    F.de(BROSSE).tube([[s * X, 0.618, 0.01], [s * X, 0.63, 0.12], [s * 0.178, 0.68, 0.27], [s * 0.15, 0.775, 0.47], [s * 0.142, 0.795, 0.56]], 0.0265, { n: 10, sub: 3 });
    o.silencieux([s * 0.14, 0.795, 0.54], [s * 0.152, 0.835, 0.98], 0.052, 0.07, BROSSE, { bout: GRAPHITE });
  }
}
/** Tubes superposés à droite, boucliers noirs et sorties relevées ; `courts` : un seul gros silencieux pour le scrambler. */
function potsDroite(o: Outils, p: P3[], courts: boolean) {
  const { F } = o, [av, ar] = p, X = 0.2;
  F.de(INOX).tube([av, [0.06, av[1] - 0.06, -0.37], [0.13, 0.43, -0.385], [0.18, 0.345, -0.33], [X, 0.36, -0.25], [X, 0.5, -0.13], [X, 0.555, -0.03], [X, 0.565, 0.16]], 0.022, { n: 10, sub: 4 });
  F.tube([ar, [0.1, ar[1] - 0.02, ar[2] + 0.03], [0.17, 0.5, 0.05], [X, 0.48, 0.09], [X, 0.485, 0.18]], 0.022, { n: 10, sub: 3 });
  for (const [y0, y1, y2] of [[0.565, 0.61, 0.715], [0.485, 0.525, 0.62]] as const) {
    if (courts && y0 < 0.5) { F.de(INOX).tube([[X, y0, 0.17], [X, 0.52, 0.24], [X, 0.56, 0.32]], 0.022, { n: 10, sub: 3 }); continue; }
    F.de(NOIRMAT).tube([[X + 0.004, y0, 0.14], [X + 0.008, y0 + 0.012, 0.22], [X + 0.01, y1, 0.42], [X + 0.008, y1 + 0.03, 0.56]], [0.028, 0.04, 0.046, 0.044], { n: 12, sub: 3 });
    F.de(ACIER); for (const z of [0.25, 0.4]) F.barre([X + 0.045, y0 + 0.03 + (z - 0.25) * 0.15, z], [X + 0.056, y0 + 0.03 + (z - 0.25) * 0.15, z], 0.006, 0.006, 6);
    o.silencieux([X + 0.006, y1 + 0.025, 0.52], [X + 0.012, y2, 0.98], courts ? 0.046 : 0.032, courts ? 0.06 : 0.04, BROSSE, { bout: GRAPHITE });
  }
  F.de(NOIRMAT).barre([0.11, 0.72, 0.56], [X - 0.02, 0.63, 0.6], 0.009, 0.009, 6);
}
/** Compteurs et phare rond des versions nues. */
function phareNu(o: Outils, y: number, r: number, m: Matiere, cercle: Matiere) {
  const { F, G } = o, z = G.zPiv - 0.155;
  // La cuve est la coque du phare elle-même : un volume posé derrière noierait l'optique.
  o.phareRond([0, y, z - 0.035], r, m, cercle, 1.1);
  o.sym(() => { F.de(ALU).barre([G.xT, y, G.zPiv - 0.03], [r * 0.9, y, z], 0.009, 0.009, 8); o.clignotant([G.xT + 0.012, y - 0.055, z + 0.05], [G.xT + 0.085, y - 0.055, z + 0.04]); });
}
/** Flanc d'admission à grille ovale, sous le réservoir. */
function prise(o: Outils, m: Matiere) {
  const S = o.surface([[0.13, 0.84, -0.42], [0.196, 0.83, -0.25], [0.192, 0.79, -0.1], [0.17, 0.8, 0.06], [0.175, 0.7, -0.2], [0.15, 0.86, 0.0]]), grille: P2[] = [[-0.34, 0.795], [-0.29, 0.765], [-0.2, 0.758], [-0.165, 0.775], [-0.2, 0.81], [-0.28, 0.825]];
  o.sym(() => {
    o.peau(m, [[-0.43, 0.83], [-0.38, 0.745, 1], [-0.27, 0.705, 1], [-0.12, 0.725], [0.0, 0.765], [0.13, 0.79], [0.13, 0.82], [0.0, 0.845], [-0.15, 0.87], [-0.32, 0.895], [-0.41, 0.89]], S, { ep: 0.03, trous: [grille] });
    cuvette(o, TROU, grille, S, 0.01);
    for (let k = 0; k < 3; k++) o.filet(GRIS, [[-0.315 + k * 0.04, 0.772], [-0.275 + k * 0.04, 0.812]], 0.002, S, -0.006);
  });
}
/** Bande claire posée sur le dos d'un volume, au ras de la peinture : demi-largeur à chaque abscisse. */
function bande(o: Outils, m: Matiere, v: Volume, l: P2[], d = 0.003) {
  const D = flanc(v).dessus, pas = l.flatMap(([z, w], i): P2[] => { const q = l[i + 1]; if (!q) return [[z, w]]; const n = Math.ceil((q[0] - z) / 0.05); return Array.from({ length: n }, (_, k): P2 => [z + ((q[0] - z) * k) / n, w + ((q[1] - w) * k) / n]); });
  o.F.de(m).voile(pas.map(([z, w]) => [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].map((k): P3 => [k * w, D(z, Math.abs(k) * w) + d, z])), { sub: 1, subV: 1 });
}
/** Boucle arrière tubulaire, du tube principal à la pointe. */
function boucle(o: Outils, y: number, z: number) {
  o.sym(() => o.F.de(o.G.C.cadre).tube([[0.15, 0.71, 0.11], [0.085, 0.745, 0.28], [0.065, y, z]], 0.015, { n: 7, sub: 3 }).tube([[0.142, 0.5, 0.18], [0.115, 0.64, 0.34], [0.075, (y + 0.73) / 2, (z + 0.28) / 2]], 0.013, { n: 8, sub: 3 }));
}

const SOCLE = (bras: Matiere, clair: boolean): PortraitMoto => ({
  cadre, boucle: false, caisse: () => ({ stop: [0, 0, 0], stopTaille: [0, 0, 0] }), moteur: (o) => { const p = moteur(o, clair); brasPlein(o, bras, 0.485, 0.132); return p; },
});
function mecanique(G: Outils["G"], jante: Matiere, fourreau: Matiere, bras: Matiere) {
  G.cadre = "poutre"; G.amortisseurs = 0; G.inv = true; G.disques = 2; G.C.cadre = TUBE; G.C.jante = jante; G.C.fourche = ARGENT;
  G.dessinJante = { n: 5, forme: "droite", l: 0.019, y: 0.5 };
  G.teintes = { frette: OREF, etrier: matiere(0x9a8248, 0.4, 0.6), bras, couronne: GRIS, platine: ALU, fourreau };
}

/** Roadster : compteurs empilés derrière un petit masque, large bande claire du réservoir à la pointe, longue selle deux places. */
const ROADSTER: PortraitMoto = {
  ...SOCLE(LIN, true),
  reglage: (G) => { mecanique(G, matiere(G.f.visuel.jantes, 0.4, 0.6, 0.5), ARGENT, LIN); G.dessinJante = { n: 3, forme: "double", l: 0.02, y: 0.3 }; G.hs = 0.8; G.zQ = 0.98; G.hQ = 0.85; },
  gardeBoue: (o) => gardeBoueCourt(o, o.G.C.accent, 0.59, 0.95, 0.09, 0.45),
  echappement: (o, p) => potsBas(o, p, BROSSE, 0.5),
  tete: (o) => repere(o, "colonne", () => {
    const { F, V, G } = o, z = G.zPiv;
    F.de(NOIRVERNIS).coque([[z - 0.215, 0.79, 0.93, 0.075, 3], [z - 0.17, 0.765, 0.98, 0.115, 3.2], [z - 0.1, 0.775, 1.03, 0.115, 3], [z - 0.05, 0.84, 1.035, 0.085, 2.6]], { n: 20, sub: 3 });
    o.phareRond([0, 0.862, z - 0.232], 0.07, NOIRVERNIS, CHROME, 0.25);
    V.de(FUME).voile([[[-0.085, 0.995, z - 0.15], [0, 1.02, z - 0.175], [0.085, 0.995, z - 0.15]], [[-0.06, 1.09, z - 0.085], [0, 1.108, z - 0.1], [0.06, 1.09, z - 0.085]]], { sub: 3 });
    o.sym(() => { F.de(ALU).barre([G.xT, 0.86, z - 0.03], [0.095, 0.86, z - 0.1], 0.01, 0.01, 8); o.clignotant([G.xT + 0.012, 0.79, z - 0.09], [G.xT + 0.085, 0.79, z - 0.1]); });
  }),
  caisse: (o) => {
    const { F, G } = o, { corps, accent } = G.C;
    const RES: Volume = { haut: [[-0.43, 0.918], [-0.34, 0.977], [-0.2, 1.009], [-0.06, 0.993], [0.06, 0.93], [0.15, 0.86]], bas: [[-0.43, 0.87], [-0.28, 0.825], [-0.08, 0.8], [0.05, 0.79], [0.15, 0.79]], large: [[-0.43, 0.085], [-0.32, 0.17], [-0.18, 0.195], [-0.03, 0.17], [0.15, 0.1]], e: 2.6, wb: 0.72, wt: 0.68, ym: 0.45 };
    o.corps(corps, RES); bande(o, accent, RES, [[-0.4, 0.05], [-0.33, 0.08], [0.0, 0.085], [0.13, 0.05]]);
    o.bouchon(1.007, -0.19, 0.04);
    fond(o, [[-0.34, 0.84], [-0.02, 0.8], [0.16, 0.77], [0.16, 0.68], [0.02, 0.7], [-0.28, 0.76]], 0.15);
    boucle(o, 0.77, 0.74);
    o.assise([[0.09, 0.77, 0.875, 0.08, 3], [0.18, 0.755, 0.822, 0.13, 3.4, 0.85], [0.34, 0.76, 0.818, 0.15, 3.6, 0.85], [0.46, 0.78, 0.86, 0.14, 3.6, 0.85], [0.6, 0.8, 0.905, 0.125, 3.4], [0.76, 0.83, 0.91, 0.1, 3.2]]);
    // Longue pointe arrière d'un seul tenant, la bande du réservoir y revient derrière la selle.
    const POINTE: Volume = { haut: [[0.12, 0.765], [0.3, 0.785], [0.55, 0.825], [0.76, 0.872], [0.92, 0.868], [1.02, 0.825]], bas: [[0.12, 0.7], [0.3, 0.665], [0.55, 0.7], [0.76, 0.755], [0.92, 0.775], [1.02, 0.785]], large: [[0.12, 0.13], [0.3, 0.16], [0.55, 0.16], [0.76, 0.14], [0.92, 0.105], [1.02, 0.06]], e: 2.8, wb: 0.72, wt: 0.72 };
    o.corps(corps, POINTE); bande(o, accent, POINTE, [[0.68, 0.07], [0.86, 0.066], [0.98, 0.045]]);
    o.sym(() => { const S = o.surface([[0.162, 0.72, 0.3], [0.164, 0.76, 0.55], [0.13, 0.82, 0.8]]); o.filet(ARGENT, [[0.3, 0.72], [0.42, 0.732], [0.56, 0.752]], 0.004, S, 0.004); F.de(NOIRMAT).barre([0.11, 0.74, 0.5], [0.115, 0.62, 0.44], 0.01, 0.01, 6); });
    o.supportPlaque([0, 0.79, 0.95], [0, 0.63, 1.06]);
    return { stop: [0, 0.818, 1.022], stopTaille: [0.13, 0.044, 0.012] };
  },
};

/** Café : demi-carénage d'une seule peau à deux phares ronds, flancs qui descendent devant le V, selle monoplace et dosseret rond. */
const CAFE: PortraitMoto = {
  ...SOCLE(LIN, true),
  reglage: (G) => { mecanique(G, matiere(G.f.visuel.jantes, 0.4, 0.5, 0.5), ARGENT, LIN); G.dessinJante = { n: 3, forme: "double", l: 0.02, y: 0.3 }; G.hs = 0.81; G.zQ = 0.9; G.hQ = 0.98; G.poignee = [0.275, 0.03, 0.1]; G.pied = [0.2, 0.47, 0.31]; G.reach = 0.54; G.couche = 0.32; G.bassin = [0.925, 0.3]; colonneA(G, 0.86); G.retros = { rond: false, h: 0 }; },
  gardeBoue: (o) => gardeBoueCourt(o, o.G.C.accent, 0.5, 0.95, 0.09, 0.45),
  tete: () => {}, // tête fixe : les phares sont dans le carénage
  echappement: (o, p) => potsBas(o, p, BROSSE, 0.53),
  caisse: (o) => {
    const { F, G } = o, { corps, accent } = G.C, LISERE = peinture(0xf0f1f3);
    const C = coque({
      axe: [[0.72, -0.8], [0.76, -0.84], [0.83, -0.87], [0.9, -0.855], [0.97, -0.81], [1.03, -0.75], [1.1, -0.67], [1.21, -0.54]],
      flanc: [[0.165, 0.74, -0.7], [0.196, 0.82, -0.64], [0.2, 0.9, -0.6], [0.17, 1.0, -0.54], [0.13, 1.12, -0.45], [0.218, 0.84, -0.45], [0.214, 0.72, -0.42], [0.206, 0.6, -0.36], [0.214, 0.78, -0.2], [0.196, 0.76, 0.0], [0.205, 0.92, -0.45]], L: 0.19, v: 0.04,
    });
    const RIVE: P2[] = [[0, 0.99], [0.06, 0.993], [0.12, 1.01], [0.15, 1.035]], fonte: P2[] = [[-0.5, 0.79], [-0.28, 0.795], [-0.19, 0.765], [-0.3, 0.69], [-0.37, 0.655]];
    o.sym(() => {
      o.peau(corps, C.trace([{ x: [[0, 0.738], [0.09, 0.742]] }, { z: [[-0.72, 0.748], [-0.6, 0.725], [-0.5, 0.64], [-0.42, 0.56, 1], [-0.355, 0.545, 1], [-0.3, 0.6], [-0.22, 0.69], [-0.1, 0.755], [0.03, 0.785, 1], [0.02, 0.82, 1], [-0.16, 0.84], [-0.34, 0.87], [-0.45, 0.94], [-0.515, 1.01], [-0.5, 1.045]] }, { x: RIVE.slice().reverse() }]), C, { ep: 0.018, pas: 0.055 });
      o.verre(FUME, C.trace([{ x: RIVE }, { x: [[0.148, 1.04], [0.13, 1.11, 1], [0.085, 1.18, 1], [0, 1.2]] }]), C, { pas: 0.055 });
      o.peau(LISERE, C.profil(fonte.map(([z, y]) => [z + (z + 0.35) * 0.08, y + (y - 0.74) * 0.14])), C, { d: 0.003, pas: 0.055 });
      o.peau(accent, C.profil(fonte), C, { d: 0.005, pas: 0.055 });
      o.phareRond([0.073, 0.85, -0.888], 0.06, accent, NOIRVERNIS, 0.7);
      o.clignotant([0.19, 0.765, -0.58], [0.262, 0.765, -0.57]); o.retroCarene([0.155, 1.0, -0.56], [0.265, 1.1, -0.56], NOIR);
    });
    menton(o, C, 0.742, 0.16);
    tablette(o, [[0.97, -0.7, 0.1], [0.95, -0.58, 0.15], [0.92, -0.47, 0.16]]);
    // Réservoir bombé, large aux épaules.
    o.corps(corps, { haut: [[-0.41, 0.92], [-0.33, 0.983], [-0.2, 1.016], [-0.06, 1.003], [0.06, 0.937], [0.14, 0.86]], bas: [[-0.41, 0.87], [-0.28, 0.82], [-0.08, 0.795], [0.14, 0.79]], large: [[-0.41, 0.1], [-0.3, 0.185], [-0.15, 0.205], [-0.02, 0.18], [0.14, 0.09]], e: 2.5, wb: 0.74, wt: 0.66, ym: 0.45 });
    o.bouchon(1.016, -0.19, 0.03);
    F.de(accent).voile([[-0.33, 0.055], [-0.24, 0.06]].map(([z, w]) => [[-w, 0.979 + (z + 0.33) * 0.27, z], [0, 0.991 + (z + 0.33) * 0.25, z], [w, 0.979 + (z + 0.33) * 0.27, z]] as P3[]), { sub: 2 });
    fond(o, [[-0.34, 0.84], [-0.02, 0.8], [0.14, 0.76], [0.14, 0.68], [0.02, 0.7], [-0.28, 0.74]], 0.15);
    boucle(o, 0.84, 0.72);
    o.sym(() => F.de(ALU).tube([[0.15, 0.47, 0.17], [0.15, 0.6, 0.33], [0.135, 0.75, 0.5]], 0.014, { n: 6, sub: 2 }).barre([0.15, 0.6, 0.33], [0.15, 0.49, 0.36], 0.012, 0.012, 6));
    o.assise([[0.09, 0.775, 0.875, 0.08, 3], [0.18, 0.765, 0.83, 0.13, 3.4, 0.85], [0.34, 0.772, 0.825, 0.142, 3.6, 0.85], [0.45, 0.8, 0.865, 0.125, 3.6], [0.5, 0.83, 0.93, 0.11, 3.4]]);
    o.corps(corps, { haut: [[0.1, 0.755], [0.3, 0.755], [0.43, 0.81], [0.52, 0.945], [0.64, 0.995], [0.78, 0.985], [0.9, 0.93], [0.95, 0.88]], bas: [[0.1, 0.735], [0.3, 0.715], [0.5, 0.755], [0.7, 0.81], [0.88, 0.845], [0.95, 0.855]], large: [[0.1, 0.12], [0.3, 0.158], [0.5, 0.155], [0.7, 0.14], [0.88, 0.1], [0.95, 0.055]], e: 2.6, wb: 0.7, wt: 0.74 });
    o.sym(() => { const S = o.surface([[0.155, 0.86, 0.5], [0.147, 0.88, 0.68], [0.1, 0.9, 0.87], [0.14, 0.95, 0.68], [0.15, 0.82, 0.6]]), P: P2[] = [[0.56, 0.945], [0.7, 0.955], [0.83, 0.935], [0.87, 0.9], [0.82, 0.865], [0.66, 0.85], [0.58, 0.875]]; o.peau(LISERE, P, S, { d: 0.004, pas: 0.04 }); o.peau(accent, P.map(([z, y]) => [0.715 + (z - 0.715) * 0.9, 0.905 + (y - 0.905) * 0.8] as P2), S, { d: 0.007, pas: 0.04 }); });
    F.de(NOIR).galet([0.15, 0.05, 0.055], [0, 0.985, 0.55], [0.35, 0, 0], 0.02, 2);
    o.supportPlaque([0, 0.85, 0.86], [0, 0.66, 1.02]);
    return { stop: [0, 0.878, 0.952], stopTaille: [0.085, 0.042, 0.012] };
  },
};

/** Base des deux scramblers : réservoir en goutte, flancs d'admission à grille, longue selle brune, phare rond. */
function caisseScrambler(o: Outils, flanc: Matiere, selle: Matiere) {
  const { F, G } = o, { corps } = G.C;
  o.corps(corps, { haut: [[-0.43, 0.92], [-0.34, 0.986], [-0.2, 1.019], [-0.07, 0.998], [0.05, 0.928], [0.13, 0.865]], bas: [[-0.43, 0.885], [-0.28, 0.85], [-0.08, 0.83], [0.05, 0.81], [0.13, 0.8]], large: [[-0.43, 0.085], [-0.32, 0.165], [-0.18, 0.187], [-0.03, 0.16], [0.13, 0.09]], e: 2.4, wb: 0.78, wt: 0.62, ym: 0.4 });
  o.bouchon(1.017, -0.19, 0.04);
  prise(o, flanc);
  fond(o, [[-0.34, 0.86], [-0.02, 0.83], [0.14, 0.78], [0.14, 0.68], [0.02, 0.7], [-0.28, 0.75]], 0.15);
  G.C.selle = selle; void F;
}
const SCRAMBLER: PortraitMoto = {
  ...SOCLE(LIN, false),
  reglage: (G) => { mecanique(G, CHROME, ARGENT, LIN); G.dessinJante = undefined; G.rayons = true; G.C.cadre = matiere(0xb4b8bd, 0.36, 0.7); G.C.selle = matiere(0x4a4030, 0.72); G.lAv = 0.1; G.lAr = 0.15; G.teintes!.frette = ALU; G.hs = 0.825; G.zQ = 0.9; G.hQ = 0.9; G.poignee = [0.385, 0.17, 0.11]; G.pied = [0.21, 0.4, 0.2]; G.reach = 0.55; G.couche = 0.26; G.bassin = [0.94, 0.3]; colonneA(G, 0.91); G.rDisque = 0.148; },
  gardeBoue: (o) => gardeBoueCourt(o, o.G.C.corps, 0.59, 0.9, 0.06, 0.5),
  echappement: (o, p) => potsDroite(o, p, true),
  tete: (o) => repere(o, "colonne", () => phareNu(o, 0.905, 0.092, CHROME, CHROME)),
  caisse: (o) => {
    const { F, G } = o, { corps } = G.C;
    caisseScrambler(o, G.C.accent, G.C.selle); boucle(o, 0.83, 0.72);
    o.assise([[0.08, 0.79, 0.885, 0.08, 3], [0.18, 0.78, 0.845, 0.13, 3.4, 0.85], [0.34, 0.78, 0.843, 0.152, 3.6, 0.85], [0.46, 0.795, 0.88, 0.145, 3.6, 0.85], [0.62, 0.81, 0.915, 0.135, 3.4], [0.8, 0.84, 0.915, 0.115, 3.2], [0.86, 0.86, 0.9, 0.09, 3]]);
    o.sym(() => {
      // Plaques latérales : cadre à la couleur, fond noir, comme un numéro de course.
      const S = o.surface([[0.155, 0.74, 0.2], [0.165, 0.68, 0.34], [0.155, 0.72, 0.52], [0.135, 0.79, 0.68]]), P: P2[] = [[0.14, 0.775], [0.17, 0.66], [0.2, 0.58, 1], [0.3, 0.57, 1], [0.5, 0.67], [0.62, 0.775, 1], [0.6, 0.8, 1], [0.36, 0.785]];
      o.peau(corps, P, S, { ep: 0.022 }); o.peau(NOIR, [[0.22, 0.74], [0.235, 0.615, 1], [0.3, 0.605, 1], [0.47, 0.69], [0.54, 0.755]], S, { d: 0.005 });
      F.de(LIN).tube([[0.13, 0.83, 0.62], [0.14, 0.9, 0.76], [0.11, 0.945, 0.9], [0.0, 0.955, 0.95]], 0.013, { n: 8, sub: 4 });
    });
    dosseret(o, NOIRMAT, [[0.835, 0.62, 0.11], [0.845, 0.78, 0.1], [0.84, 0.92, 0.07], [0.8, 0.95, 0.06]]);
    o.supportPlaque([0, 0.82, 0.86], [0, 0.65, 1.02]);
    return { stop: [0, 0.845, 0.935], stopTaille: [0.09, 0.046, 0.012] };
  },
};
const VILLE: PortraitMoto = {
  ...SOCLE(LIN, false),
  reglage: (G) => { mecanique(G, matiere(G.f.visuel.jantes, 0.4, 0.5, 0.5), ARGENT, LIN); G.C.selle = matiere(0x2c211b, 0.7); G.hs = 0.81; G.zQ = 0.88; G.hQ = 0.92; G.poignee = [0.37, 0.14, 0.11]; },
  gardeBoue: (o) => gardeBoueCourt(o, o.G.C.corps, 0.59, 0.95, 0.09, 0.5),
  echappement: (o, p) => potsDroite(o, p, false),
  tete: (o) => repere(o, "colonne", () => phareNu(o, 0.89, 0.09, NOIR, CHROME)),
  caisse: (o) => {
    const { F, G } = o, { corps } = G.C;
    caisseScrambler(o, NOIRMAT, G.C.selle); boucle(o, 0.82, 0.7);
    o.assise([[0.08, 0.775, 0.88, 0.08, 3], [0.18, 0.765, 0.832, 0.13, 3.4, 0.85], [0.34, 0.775, 0.83, 0.142, 3.6, 0.85], [0.46, 0.8, 0.875, 0.13, 3.6, 0.85], [0.62, 0.84, 0.93, 0.115, 3.4], [0.78, 0.87, 0.945, 0.1, 3.2], [0.84, 0.89, 0.935, 0.08, 3]]);
    o.corps(corps, { haut: [[0.16, 0.78], [0.34, 0.795], [0.55, 0.835], [0.75, 0.89], [0.9, 0.905]], bas: [[0.16, 0.715], [0.34, 0.705], [0.55, 0.755], [0.75, 0.83], [0.9, 0.88]], large: [[0.16, 0.128], [0.34, 0.158], [0.55, 0.15], [0.75, 0.122], [0.9, 0.06]], e: 2.7, wb: 0.7, wt: 0.74 });
    o.sym(() => F.de(NOIRMAT).tube([[0.115, 0.87, 0.6], [0.125, 0.95, 0.74], [0.09, 0.985, 0.86], [0, 0.99, 0.9]], 0.013, { n: 8, sub: 4 }));
    o.supportPlaque([0, 0.85, 0.82], [0, 0.66, 1.0]);
    return { stop: [0, 0.872, 0.9], stopTaille: [0.09, 0.044, 0.012] };
  },
};

/** Réservoir long et bas, soudures apparentes ; selle étroite gansée et pointe noire entre les deux silencieux. */
function caisseNoire(o: Outils, reservoir: Matiere, trait?: Matiere, flancs?: Matiere) {
  const { F, G } = o, V = { haut: [[-0.44, 0.918], [-0.35, 0.983], [-0.2, 1.018], [-0.04, 1.008], [0.08, 0.944], [0.165, 0.85], [0.19, 0.8]], bas: [[-0.44, 0.84], [-0.3, 0.8], [-0.1, 0.8], [0.05, 0.795], [0.19, 0.76]], large: [[-0.44, 0.1], [-0.33, 0.175], [-0.16, 0.19], [0.0, 0.17], [0.19, 0.1]], e: 2.9, wb: 0.84, wt: 0.66, ym: 0.4 } satisfies Parameters<Outils["corps"]>[1];
  o.corps(flancs ?? reservoir, V);
  o.bouchon(1.016, -0.18, 0.03);
  const { S } = flanc(V), DOS: P2[] = [[-0.41, 0.07], [-0.33, 0.115], [-0.16, 0.128], [0.0, 0.115], [0.12, 0.08], [0.165, 0.06]];
  // Deux tons : dos clair sur flancs sombres ; le liseré est une bande un peu plus large, glissée dessous.
  if (trait && flancs) { bande(o, trait, V, DOS.map(([z, w]): P2 => [z, w + 0.011])); bande(o, reservoir, V, DOS, 0.005); }
  // Cordon de soudure le long de l'arête basse.
  if (!trait) o.sym(() => o.filet(MOULE, serrer([[-0.4, 0.855], [-0.3, 0.832], [0.0, 0.828], [0.13, 0.812]]), 0.0035, S, 0.004));
  fond(o, [[-0.34, 0.83], [-0.02, 0.8], [0.16, 0.77], [0.16, 0.66], [0.02, 0.69], [-0.28, 0.75]], 0.15);
  boucle(o, 0.82, 0.7);
  o.assise([[0.13, 0.765, 0.84, 0.085, 3], [0.22, 0.75, 0.812, 0.125, 3.4, 0.85], [0.35, 0.755, 0.812, 0.145, 3.6, 0.85], [0.46, 0.785, 0.858, 0.13, 3.6], [0.56, 0.84, 0.925, 0.1, 3.2]]);
  o.sym(() => F.de(GANSE).tube([[0.088, 0.836, 0.15], [0.127, 0.806, 0.23], [0.146, 0.806, 0.35], [0.13, 0.853, 0.47], [0.088, 0.92, 0.565]], 0.0045, { n: 6, sub: 3 }));
  o.corps(NOIR, { haut: [[0.12, 0.76], [0.34, 0.765], [0.48, 0.82], [0.57, 0.915], [0.72, 0.94], [0.9, 0.925], [1.0, 0.905]], bas: [[0.12, 0.72], [0.34, 0.7], [0.5, 0.75], [0.72, 0.84], [0.9, 0.87], [1.0, 0.885]], large: [[0.12, 0.11], [0.34, 0.14], [0.5, 0.135], [0.72, 0.115], [0.9, 0.09], [1.0, 0.06]], e: 2.8, wb: 0.7, wt: 0.72 });
  o.supportPlaque([0, 0.87, 0.92], [0, 0.66, 1.08]);
  return { stop: [0, 0.895, 1.002] as P3, stopTaille: [0.1, 0.026, 0.012] as P3 };
}
const sombre = (G: Outils["G"]) => { mecanique(G, matiere(G.f.visuel.jantes, 0.35, 0.5, 0.5), NOIR, NOIR); G.hs = 0.81; G.zQ = 0.99; G.hQ = 0.92; G.poignee = [0.3, 0.05, 0.09]; G.pied = [0.2, 0.46, 0.29]; G.reach = 0.545; G.couche = 0.32; G.bassin = [0.925, 0.32]; };
const MINUIT: PortraitMoto = {
  ...SOCLE(NOIR, true),
  reglage: (G) => { sombre(G); G.C.corps = matiere(G.f.visuel.couleur, 0.42, 0.8); G.teintes!.fourreau = ARGENT; },
  gardeBoue: (o) => gardeBoueCourt(o, NOIR, 0.55, 0.9, 0.08, 0.5),
  echappement: potsHauts,
  tete: (o) => repere(o, "colonne", () => phareNu(o, 0.865, 0.095, NOIRVERNIS, NOIRVERNIS)),
  caisse: (o) => caisseNoire(o, o.G.C.corps),
};
const GRAVENOIRE: PortraitMoto = {
  ...SOCLE(NOIR, true),
  reglage: (G) => { sombre(G); G.C.fourche = anodise(0xc99c38); G.teintes!.etrier = anodise(0xb3202a); G.teintes!.frette = anodise(0xb3202a); G.poignee = [0.275, 0.02, 0.1]; G.dessinJante = { n: 5, forme: "droite", l: 0.019, y: 0.5 }; colonneA(G, 0.86); G.retros = { rond: false, h: 0 }; },
  gardeBoue: (o) => gardeBoueCourt(o, NOIR, 0.55, 0.9, 0.08, 0.5),
  echappement: potsHauts,
  tete: () => {}, // tête fixe : le phare est dans le carénage
  caisse: (o) => {
    const { F, G } = o, { corps, accent } = G.C, MAT = matiere(0x1c1d21, 0.7, 0.15);
    const C = coque({
      axe: [[0.7, -0.78], [0.76, -0.84], [0.83, -0.87], [0.9, -0.86], [0.97, -0.82], [1.04, -0.755], [1.12, -0.66], [1.22, -0.53]],
      flanc: [[0.16, 0.72, -0.7], [0.186, 0.8, -0.66], [0.19, 0.9, -0.62], [0.165, 1.0, -0.56], [0.125, 1.12, -0.46], [0.214, 0.8, -0.45], [0.222, 0.7, -0.42], [0.226, 0.58, -0.34], [0.222, 0.48, -0.3], [0.216, 0.74, -0.2], [0.196, 0.74, -0.05], [0.205, 0.9, -0.48]], L: 0.19, v: 0.06,
    }), RIVE: P2[] = [[0, 0.985], [0.06, 0.988], [0.12, 1.005], [0.148, 1.03]], phare: P2[] = [[0, 0.79], [0.055, 0.797], [0.084, 0.83], [0.084, 0.87], [0.055, 0.905], [0, 0.912]];
    o.sym(() => {
      o.peau(MAT, C.trace([{ x: [[0, 0.722], [0.09, 0.728]] }, { z: [[-0.7, 0.72], [-0.6, 0.67], [-0.47, 0.585], [-0.385, 0.5, 1], [-0.335, 0.49, 1], [-0.28, 0.555], [-0.19, 0.66], [-0.06, 0.735, 1], [-0.07, 0.785, 1], [-0.3, 0.815], [-0.45, 0.87], [-0.53, 0.95], [-0.525, 1.03]] }, { x: RIVE.slice().reverse() }, { x: phare.slice().reverse() }]), C, { ep: 0.018, pas: 0.05, nus: [C.trace([{ x: phare }])] });
      o.peau(accent, C.trace([{ x: [[0.09, 0.915], [0.108, 0.87], [0.105, 0.815]] }, { z: [[-0.77, 0.79], [-0.68, 0.82], [-0.6, 0.86], [-0.55, 0.94], [-0.54, 1.02]] }, { x: [[0.145, 1.024], [0.12, 1.0], [0.06, 0.983], [0, 0.98]] }, { x: [[0, 0.918], [0.05, 0.916]] }]), C, { d: 0.0035, pas: 0.045 });
      cuvette(o, NOIRVERNIS, C.face(phare), C, 0.012);
      o.verre(FUME, C.trace([{ x: RIVE }, { x: [[0.146, 1.035], [0.128, 1.11, 1], [0.085, 1.19, 1], [0, 1.21]] }]), C, { pas: 0.05 });
      for (let k = 0; k < 2; k++) { const z = -0.33 + k * 0.05; o.peau(TROU, C.profil([[z, 0.69], [z + 0.022, 0.69], [z + 0.03, 0.78], [z + 0.008, 0.78]]), C, { d: 0.004 }); }
      o.clignotant([0.185, 0.765, -0.6], [0.255, 0.765, -0.59]); o.retroCarene([0.15, 1.0, -0.57], [0.265, 1.1, -0.57], NOIR);
    });
    o.phareRond([0, 0.851, -0.865], 0.058, NOIRVERNIS, ARGENT, 0.6);
    menton(o, C, 0.726, 0.15); tablette(o, [[0.97, -0.71, 0.1], [0.95, -0.59, 0.145], [0.91, -0.48, 0.16]]);
    F.de(MAT).coque([[-0.33, 0.17, 0.22, 0.09, 4], [-0.24, 0.145, 0.22, 0.15, 4, 0.7], [0.05, 0.145, 0.2, 0.13, 4, 0.7]], { n: 14, sub: 2 });
    return caisseNoire(o, accent, GANSE, corps);
  },
};

export const V72: Record<string, PortraitMoto> = { burle_rs: ROADSTER, burle_cr: CAFE, burle_sc: SCRAMBLER, burle_ss: VILLE, burle_mn: MINUIT, burle_gn: GRAVENOIRE };
