// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Le « pilote » de l'aide à l'équilibre.
 *
 * Il ne touche qu'au couple exercé sur le guidon, comme un vrai pilote : aucune force ajoutée à la moto.
 * Ses réflexes viennent d'un calcul de commande optimale (LQR) fait au chargement sur la moto linéarisée,
 * pour une série de vitesses. Une nouvelle fiche de moto n'a donc aucun réglage de pilote à fournir.
 */
import type { FicheMoto } from "../motos.ts";
import { G, borne } from "./maths.ts";

/** Amortissement du guidon : colonne, bras du pilote et amortisseur de direction, plus ferme en vitesse. */
export const amortiDirection = (u: number) => 5 + 0.02 * u;

type Mat = number[][];
// État : v, lacet, roulis, vitesse de roulis, guidon, vitesse de guidon, dérive avant, dérive arrière
const N = 8;
const VITESSES = [3.5, 5, 7, 9, 12, 16, 21, 27, 34, 42, 51, 61, 72, 85];
/** Boucles simples : appelé des dizaines de milliers de fois à la création d'une moto. */
function mul(a: Mat, b: Mat): Mat {
  const n = b.length, p = b[0].length, r: Mat = new Array(a.length);
  for (let i = 0; i < a.length; i++) { const l = a[i], o: number[] = new Array(p); for (let j = 0; j < p; j++) { let s = 0; for (let k = 0; k < n; k++) s += l[k] * b[k][j]; o[j] = s; } r[i] = o; }
  return r;
}
const transpose = (a: Mat): Mat => a[0].map((_, j) => a.map((l) => l[j]));

function resoudre(a: Mat, y: number[]): number[] {
  const n = y.length, m = a.map((l, i) => [...l, y[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let i = c + 1; i < n; i++) if (Math.abs(m[i][c]) > Math.abs(m[p][c])) p = i;
    [m[c], m[p]] = [m[p], m[c]];
    for (let i = 0; i < n; i++) {
      if (i === c) continue;
      const q = m[i][c] / m[c][c];
      for (let j = c; j <= n; j++) m[i][j] -= q * m[c][j];
    }
  }
  return m.map((l, i) => l[n] / l[i]);
}

/** Moto droite linéarisée à la vitesse u : dérivée de l'état = A.état + B.couple */
function lineariser(f: FicheMoto, u: number): { A: Mat; B: number[] } {
  const m = f.masse + f.pilote, b = f.cgArriere, a = f.empattement - b, h = f.cgHauteur, k = h - f.arrondiPneu;
  const air = (0.6 * f.scx * u * u * h) / f.empattement; // l'air déleste l'avant
  const nf = Math.max(m * G * 0.15, (m * G * b) / f.empattement - air);
  const nr = Math.max(m * G * 0.15, (m * G * a) / f.empattement + air);
  const gf = (f.inertieRoueAvant * u) / f.rayonAvant, g = gf + (f.inertieRoueArriere * u) / f.rayonArriere;
  const pf = f.pneuAvant, pr = f.pneuArriere, se = Math.sin(f.angleColonne), ce = Math.cos(f.angleColonne);
  const comb = (...t: [number, number[]][]) => Array.from({ length: N }, (_, i) => t.reduce((s, [q, l]) => s + q * l[i], 0));
  const e = (i: number) => Array.from({ length: N }, (_, j) => (i === j ? 1 : 0));
  const fav = comb([-nf * pf.derive, e(6)], [nf * pf.carrossage, e(2)], [nf * pf.carrossage * se, e(4)]);
  const far = comb([-nr * pr.derive, e(7)], [nr * pr.carrossage, e(2)]);
  const roul = comb([(m * G * k) / f.inertieRoulis, e(2)], [-h / f.inertieRoulis, fav], [-h / f.inertieRoulis, far],
    [-g / f.inertieRoulis, e(1)], [(-gf * ce) / f.inertieRoulis, e(5)]);
  const A = [
    comb([1 / m, fav], [1 / m, far], [-u, e(1)], [-k, roul]),
    comb([a / f.inertieLacet, fav], [-b / f.inertieLacet, far], [g / f.inertieLacet, e(3)]),
    e(3), roul, e(5),
    comb([-f.chasse / f.inertieDirection, fav], [(f.chasse * nf) / f.inertieDirection, e(2)],
      [(gf * ce) / f.inertieDirection, e(3)], [-amortiDirection(u) / f.inertieDirection, e(5)]),
    comb([1 / pf.relaxation, e(0)], [a / pf.relaxation, e(1)], [(-u * ce) / pf.relaxation, e(4)], [-u / pf.relaxation, e(6)]),
    comb([1 / pr.relaxation, e(0)], [-b / pr.relaxation, e(1)], [-u / pr.relaxation, e(7)]),
  ];
  return { A, B: [0, 0, 0, 0, 0, 1 / f.inertieDirection, 0, 0] };
}

/** Façon de piloter. `effort` : effort (N·m) que le pilote met volontiers pour tenir son angle ; `rattrape` : vitesse à laquelle il compense une poussée qui dure ; `bras` : retard (s) des bras. */
export interface Style { effort: number; rattrape: number; bras: number }
export const PRECIS: Style = { effort: 38, rattrape: 160, bras: 0 };

interface Reglage { gains: number[]; equilibre: number[]; couple: number }

function regler(f: FicheMoto, u: number, effort: number): Reglage {
  const { A, B } = lineariser(f, u);
  // Discrétisation : 5 pas d'une milliseconde.
  const dt = 0.001, un = A.map((l, i) => l.map((x, j) => x * dt + (i === j ? 1 : 0)));
  let Ad = un, Bd: Mat = B.map((x) => [x * dt]);
  const b1 = Bd;
  for (let i = 1; i < 5; i++) { Bd = mul(un, Bd).map((l, j) => [l[0] + b1[j][0]]); Ad = mul(un, Ad); }
  const poids = [0, 0.4, 60, 2.5, 1, 0.12, 0, 0], R = 1 / (effort * effort);
  let P: Mat = poids.map((q, i) => poids.map((_, j) => (i === j ? q : 0)));
  const At = transpose(Ad), Bt = transpose(Bd);
  let K: number[] = [];
  for (let it = 0; it < 900; it++) {
    const PA = mul(P, Ad), BtPA = mul(Bt, PA)[0], s = R + mul(Bt, mul(P, Bd))[0][0];
    K = BtPA.map((x) => x / s);
    const Q = mul(At, PA); let bouge = false;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = Q[i][j] - BtPA[i] * K[j] + (i === j ? poids[i] : 0); if (x !== P[i][j]) bouge = true; Q[i][j] = x; }
    P = Q; if (!bouge) break; // plus rien ne change : les tours suivants rendraient le même résultat
  }
  // Régime établi pour un roulis de 1 : inconnues v, lacet, guidon, dérives, couple.
  const inc = [0, 1, 4, 6, 7], eq = [0, 1, 3, 5, 6, 7];
  const sol = resoudre(eq.map((i) => [...inc.map((j) => A[i][j]), B[i]]), eq.map((i) => -A[i][2]));
  const equilibre = new Array(N).fill(0);
  inc.forEach((j, i) => (equilibre[j] = sol[i]));
  return { gains: K, equilibre, couple: sol[5] };
}

export class Pilote {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  /** Calculés à la première conduite : une moto exposée ou croisée n'en a pas besoin. */ private calcules: Reglage[] | null = null;
  private fiche: FicheMoto;
  private cumul = 0;
  private tenu = 0;
  private style: Style;
  constructor(fiche: FicheMoto, style = PRECIS) { this.style = style; this.fiche = fiche; }
  private get reglages(): Reglage[] { return (this.calcules ??= VITESSES.map((v) => regler(this.fiche, v, this.style.effort))); }
  oublier() { this.cumul = this.tenu = 0; }

  /** Couple au guidon pour rejoindre l'angle voulu. `bouge` (0 à 1) : la moto se redresse d'elle-même, l'écart du moment n'est pas une erreur à corriger ; la retenir ferait passer de l'autre côté. */
  couple(etat: number[], voulu: number, u: number, dt: number, bouge = 0): number {
    const x = borne(u, VITESSES[0], VITESSES[VITESSES.length - 1]);
    let i = 0;
    while (i < VITESSES.length - 2 && x > VITESSES[i + 1]) i++;
    const t = (x - VITESSES[i]) / (VITESSES[i + 1] - VITESSES[i]);
    const l = this.reglages, A = l[i], B = l[i + 1];
    const mix = (p: number, q: number) => p + (q - p) * t;
    const tan = Math.tan(voulu), cos = Math.cos(voulu);
    const ecart = etat[2] - voulu;
    if (Math.abs(ecart) < 0.3) this.cumul = borne(this.cumul + ecart * this.style.rattrape * (1 - bouge) * dt, -45, 45);
    this.cumul *= 1 - Math.min(1, 6 * bouge * dt);
    let c = mix(A.couple, B.couple) * tan + this.cumul;
    for (let j = 0; j < N; j++) {
      const ref = j === 2 ? voulu : mix(A.equilibre[j], B.equilibre[j]) * tan * (j === 4 ? cos : 1);
      c -= mix(A.gains[j], B.gains[j]) * (etat[j] - ref);
    }
    if (!this.style.bras) return c;
    this.tenu += (c - this.tenu) * Math.min(1, dt / this.style.bras);
    return this.tenu;
  }
}
