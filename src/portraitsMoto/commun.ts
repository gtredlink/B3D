// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Organes modernes partagés par les portraits : bloc moteur à carters boulonnés, radiateur, ligne d'échappement. */
import { ACIER, GOMME, NOIRMAT, PLASTIQUE, matiere, place, type Forge, type Matiere, type P3 } from "../motoFormes.ts";
import type { Coque } from "../motoCoque.ts";
import type { OutilsMoto, P2, Surface, Volume } from "../motoPortraits.ts";

export const TROU = matiere(0x050506, 0.9), GRIS = matiere(0x4a4d53, 0.42, 0.6), GRAPHITE = matiere(0x26282d, 0.5, 0.5), BRONZE = matiere(0x5e5347, 0.4, 0.6), ARGENT = matiere(0xb4b8be, 0.32, 0.6, 1), MOULE = matiere(0x7d8189, 0.45, 0.75), NOIRVERNIS = matiere(0x0d0e11, 0.2, 0.1, 1), OPTIQUE = matiere(0xdfe9f6, 0.08, 0.3, 1, 1.05), JOUR = matiere(0xf4f8ff, 0.3, 0, 0, 2.6), COLLECTEUR = matiere(0x8f7f6c, 0.3, 0.95), TITANE_MAT = matiere(0x8b857c, 0.42, 0.85), FEU = matiere(0x9c1114, 0.18, 0, 1, 0.35);

export interface Bloc {
  /** Vilebrequin : hauteur, abscisse ; cylindres, inclinaison vers l'avant (rad), largeur au carter. */
  y: number; z: number; n: number; incl: number; larg: number;
  carter?: Matiere; culasse?: Matiere; couvercles?: Matiere;
  /** Couvercles ronds : [y, z, rayon] à droite (embrayage) et à gauche (alternateur). */
  droite?: P3; gauche?: P3;
  hauteur?: number; profondeur?: number; ailettes?: boolean; ech?: number;
  /** Second cylindre, incliné vers l'arrière de cet angle (V). */
  arriere?: number;
}
/** Bloc en ligne : carters à deux étages, cylindres et culasse inclinés, couvercles boulonnés. Renvoie les sorties. */
export function bloc(o: OutilsMoto, b: Bloc): P3[] {
  const { F } = o, k = b.ech ?? 1, m = b.carter ?? GRAPHITE, cul = b.culasse ?? m, couv = b.couvercles ?? MOULE, sil = (l: P2[]) => l.map(([z, y]) => [b.z + z * k, b.y + y * k] as [number, number]);
  F.de(m).plaque(sil([[-0.17, -0.05], [-0.165, 0.05], [-0.1, 0.095], [0.06, 0.1], [0.12, 0.17], [0.22, 0.16], [0.28, 0.08], [0.27, -0.03], [0.2, -0.1], [0.04, -0.15], [-0.1, -0.13]]), 0, b.larg * 0.84, 0.014);
  F.plaque(sil([[-0.15, -0.03], [-0.13, 0.055], [-0.06, 0.08], [0.05, 0.07], [0.13, 0.13], [0.21, 0.12], [0.25, 0.05], [0.23, -0.04], [0.12, -0.09], [-0.06, -0.1]]), 0, b.larg, 0.016);
  F.galet([b.larg * 0.55, 0.075 * k, 0.24 * k], [0, b.y - 0.155 * k, b.z + 0.01], [0, 0, 0], 0.02, 2);
  const [dy, dz, dr] = b.droite ?? [0.01, 0.12, 0.092], [gy, gz, gr] = b.gauche ?? [0, -0.02, 0.085];
  o.couvercle(couv, b.larg / 2 - 0.004, b.y + dy * k, b.z + dz * k, dr * k, { bord: m, ep: 0.036 }); o.couvercle(couv, -b.larg / 2 + 0.004, b.y + gy * k, b.z + gz * k, gr * k, { bord: m, ep: 0.034 });
  o.couvercle(m, -b.larg / 2 + 0.006, b.y + 0.05 * k, b.z + 0.19 * k, 0.048 * k, { ep: 0.026, vis: 5 }); o.couvercle(m, b.larg / 2 - 0.006, b.y - 0.03 * k, b.z - 0.075 * k, 0.04 * k, { ep: 0.02, vis: 4 });
  const hb = (b.hauteur ?? 0.13) * k, hc = 0.095 * k, d = (b.profondeur ?? 0.15) * k, w = b.larg - (b.arriere === undefined ? 0.03 : 0.13), ports: P3[] = [];
  const cylindre = (incl: number, cote: number) => {
    F.dans(place([0, b.y + 0.06 * k, b.z - 0.03 * k], [-incl, 0, 0]), () => {
      F.de(m).galet([w - 0.02, hb + 0.05, d - 0.02], [0, hb / 2 - 0.02, 0], [0, 0, 0], 0.012, 1);
      if (b.ailettes) for (let i = 0; i < 6; i++) F.boite([w + 0.01, 0.006, d + 0.012], [0, hb * (0.2 + i * 0.14), 0]); // six millimètres : un arrondi ne se verrait pas et coûterait neuf fois plus
      F.de(cul).galet([w, hc, d + 0.012], [0, hb + hc / 2, 0], [0, 0, 0], 0.014, 2).galet([w - 0.012, 0.045 * k, d - 0.005], [0, hb + hc + 0.02 * k, 0], [0, 0, 0], 0.016, 2);
      F.de(couv).sym(() => { for (const s of [-1, 1]) F.barre([w / 2 - 0.006, hb + hc * 0.72, s * d * 0.26], [w / 2 + 0.01, hb + hc * 0.72, s * d * 0.26], 0.024 * k, 0.022 * k, 14); });
      F.de(ACIER).sym(() => { for (const s of [-1, 1]) for (const t of [0.12, 0.5]) F.barre([w / 2 - 0.004, hb + hc * t - 0.01, s * d * 0.42], [w / 2 + 0.006, hb + hc * t - 0.01, s * d * 0.42], 0.006, 0.006, 6); });
    });
    const n = b.arriere === undefined ? b.n : 1;
    for (let i = 0; i < n; i++) {
      const x = n === 1 ? 0 : (i / (n - 1) - 0.5) * (w - 0.09), h = hb + hc * 0.4, q = cote * (d / 2 + 0.006), c = Math.cos(incl), s = Math.sin(incl);
      ports.push([x, b.y + 0.06 * k + h * c + q * s, b.z - 0.03 * k - h * s + q * c]);
    }
  };
  cylindre(b.incl, -1);
  if (b.arriere !== undefined) cylindre(-b.arriere, 1);
  return ports;
}

/** Radiateur incliné, faisceau mat et boîtes à eau discrètes ; `bas` place un radiateur d'huile dessous. */
export function radiateur(o: OutilsMoto, y: number, z: number, l: number, h: number, incl = -0.22) {
  const { F } = o;
  F.de(matiere(0x141518, 0.8, 0.3)).galet([l, h, 0.028], [0, y, z], [incl, 0, 0], 0.006, 1);
  F.de(matiere(0x24262b, 0.7, 0.4)); for (let i = 1; i < 7; i++) F.boite([l - 0.01, 0.003, 0.03], [0, y + (i / 7 - 0.5) * h, z - Math.tan(incl) * (i / 7 - 0.5) * h * -1], [incl, 0, 0]);
  F.de(PLASTIQUE).sym(() => F.galet([0.026, h + 0.012, 0.04], [l / 2 + 0.008, y, z], [incl, 0, 0], 0.009, 1));
  F.de(GOMME).tube([[l / 2 - 0.03, y + h / 2 - 0.02, z + 0.01], [l / 2 - 0.03, y + h / 2 - 0.015, z + 0.07], [l / 2 - 0.05, y + h / 2 - 0.05, z + 0.14]], 0.014, { n: 8, sub: 3 });
}

/** Collecteurs qui plongent devant le bloc et se rejoignent en (xc, yc, zc). `z0` : abscisse la plus avancée. */
export function collecteurs(o: OutilsMoto, ports: P3[], c: { z0: number; yb: number; zc: number; xc?: number; r?: number; m?: Matiere }) {
  const { F } = o, xc = c.xc ?? 0;
  for (const p of ports) F.de(c.m ?? COLLECTEUR).tube([p, [p[0], p[1] - 0.035, Math.min(p[2] - 0.055, (p[2] + c.z0) / 2)], [p[0] * 0.98, (p[1] + c.yb) / 2, c.z0], [p[0] * 0.8 + xc * 0.2, c.yb + 0.03, c.z0 + 0.07], [p[0] * 0.35 + xc * 0.65, c.yb, (c.z0 + c.zc) / 2 + 0.04], [xc + p[0] * 0.12, c.yb, c.zc]], c.r ?? 0.0175, { n: 10, sub: 4, bouts: false });
}
/** Pare-boue avant moulé, axes d'aplomb à l'axe de roue : arc de `av` (rad, vers l'avant) à `ar` (vers l'arrière), joues descendant sur les fourreaux. */
export function gardeBoueCourt(o: OutilsMoto, m: Matiere, av: number, ar: number, joue = 0.11, pointe = 0.45) {
  const { F, G } = o, r = G.rAv + 0.022, w = G.lAv / 2 + 0.02, L: P3[][] = [], n = 12;
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = av - (av + ar) * t, k = Math.min(1, pointe + (1 - pointe) * Math.sin(Math.min(1, t * 2.2) * Math.PI / 2)) * (t > 0.85 ? 1 - (t - 0.85) * 1.6 : 1), j = 0.03 + joue * Math.exp(-(((a + G.eps + 0.12) / 0.34) ** 2));
    L.push(([[-w * k, r - 0.014 - j], [-w * k, r - 0.018], [-w * 0.72 * k, r - 0.002], [0, r + 0.006], [w * 0.72 * k, r - 0.002], [w * k, r - 0.018], [w * k, r - 0.014 - j]] as [number, number][]).map(([x, R]) => [x, Math.cos(a) * R, -Math.sin(a) * R] as P3));
  }
  F.de(m).voile(L, { sub: 2, subV: 2 });
}
/** Fond noir mat derrière les panneaux : rien ne laisse voir le jour à travers la moto. */
export function fond(o: OutilsMoto, contour: P2[], l: number) { o.F.de(NOIRMAT).plaque(contour.map(([z, y]) => [z, y] as [number, number]), 0, l, 0.01); }
/** Bulle lissée : rangs [y, z, demi-largeur, recul des bords] du bas vers le haut. */
export function bulle(o: OutilsMoto, m: Matiere, rangs: [number, number, number, number?][]) {
  o.V.de(m).voile(rangs.map(([y, z, w, r = 0.04]) => [[-w, y - r * 0.12, z + r], [-w * 0.55, y, z + r * 0.28], [0, y + 0.004, z], [w * 0.55, y, z + r * 0.28], [w, y - r * 0.12, z + r]] as P3[]), { sub: 3 });
}
/** Intérieur de tête de fourche : tablette mate qui ferme le jour sous la bulle. */
export function tablette(o: OutilsMoto, rangs: [number, number, number][]) { o.F.de(NOIRMAT).voile(rangs.map(([y, z, w]) => [[-w, y, z], [0, y + 0.01, z - 0.015], [w, y, z]] as P3[]), { sub: 3 }); }
/** Capot de coque : rangs [y, z, demi-largeur, flèche] de l'avant vers l'arrière. */
export function dosseret(o: OutilsMoto, m: Matiere, rangs: [number, number, number, number?][]) { o.F.de(m).voile(rangs.map(([y, z, w, f = 0.015]) => [[-w, y - f, z], [-w * 0.6, y - f * 0.2, z], [0, y, z], [w * 0.6, y - f * 0.2, z], [w, y - f, z]] as P3[]), { sub: 3 }); }
/** Dessine en coordonnées de la moto depuis un organe orienté (tête de fourche : `colonne`, garde-boue : `roue`), le tout décalé de `dy`. */
export function repere(o: OutilsMoto, de: "colonne" | "roue", f: () => void, dy = 0) {
  const { F, V, G } = o, M = place(de === "colonne" ? [0, dy - G.hPiv, -G.zPiv] : [0, dy - G.rAv, -G.zAv], [0, 0, 0]);
  V.dans(M, () => F.dans(M, f));
}
/** Bras oscillant moderne en double pan, de l'articulation à l'axe. `dos` : hauteur de la bosse. */
export function brasPlein(o: OutilsMoto, m: Matiere, dos = 0.46, x = 0.128) {
  const { zAr: z, rAr: r } = o.G, S = o.surface([[x - 0.02, 0.4, z - 0.48], [x, 0.36, z - 0.3], [x, 0.4, z - 0.25], [x, 0.32, z], [x, r + 0.04, z - 0.1]]);
  o.sym(() => o.peau(m, [[z - 0.5, 0.45], [z - 0.4, 0.47], [z - 0.26, dos], [z - 0.13, r + 0.065], [z + 0.03, r + 0.035], [z + 0.045, r - 0.02], [z - 0.05, r - 0.035], [z - 0.25, r - 0.01], [z - 0.38, r + 0.01], [z - 0.5, r + 0.03]], S, { ep: 0.022 }));
}
/** Surface d'un nez vu de face : points du côté droit, repris en miroir pour que le reflet passe le milieu sans pli. */
export const nez = (o: OutilsMoto, points: P3[]) => o.surface([...points, ...points.filter((p) => p[0] > 0.02).map(([x, y, z]) => [-x, y, z] as P3)], "z", -1);

/** Lame d'aileron à profil fermé, de l'emplanture `a` au bout `b` (bords d'attaque), effilée. */
export function lame(F: Forge, m: Matiere, a: P3, b: P3, corde: number) {
  F.de(m).voile([0, 0.5, 1].map((t) => [[0, 0], [0.3, 0.005], [0.7, 0.004], [1, 0], [0.7, -0.002], [0.3, -0.003], [0, 0]].map(([k, h]) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + h, a[2] + (b[2] - a[2]) * t + k * corde * (1 - 0.3 * t)] as P3)), { sub: 1, subV: 1 });
}

/** Cuvette creusée dans une surface : parois et fond, sous une ouverture de même contour (`trous` du panneau). */
export const cuvette = (o: OutilsMoto, m: Matiere, contour: readonly P2[], S: Surface, prof: number) => o.peau(m, contour, S, { d: -prof, ep: -prof, pas: 0.07 });

/** Points intermédiaires tous les 2 cm environ : un filet long suivrait la corde et s'enfoncerait dans le galbe. */
export const serrer = (l: P2[]): P2[] => l.flatMap((p, i) => { const q = l[i + 1]; if (!q) return [p]; const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.02); return Array.from({ length: n }, (_, k): P2 => [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]); });

/** Ligne lissée point à point, sans dépassement (même règle que `corps`). */
function ligne(p: readonly P2[]) {
  const n = p.length, k = (i: number) => (p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]);
  const m = p.map((_, i) => { if (!i) return k(0); if (i === n - 1) return k(n - 2); const a = k(i - 1), b = k(i); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); });
  return (z: number) => {
    if (z <= p[0][0]) return p[0][1]; if (z >= p[n - 1][0]) return p[n - 1][1];
    let i = 0; while (i < n - 2 && p[i + 1][0] < z) i++;
    const l = p[i + 1][0] - p[i][0], t = (z - p[i][0]) / l, u = t * t, w = u * t;
    return (2 * w - 3 * u + 1) * p[i][1] + (w - 2 * u + t) * l * m[i] + (3 * u - 2 * w) * p[i + 1][1] + (w - u) * l * m[i + 1];
  };
}
/** Flanc exact d'un volume de `corps`, pour y poser filets et bandes au millimètre ; `dessus` donne la hauteur du dos à l'abscisse x. */
export function flanc(v: Volume) {
  const H = ligne(v.haut), B = ligne(v.bas), L = ligne(v.large), ex = 2 / (v.e ?? 2.8), wb = v.wb ?? 0.8, wt = v.wt ?? 0.75;
  const h = (z: number, y: number) => {
    const a = B(z), b = H(z), m = a + (b - a) * (v.ym ?? 0.5), t = Math.min(0.999, Math.abs(y > m ? (y - m) / (b - m) : (m - y) / (m - a))), s = t ** (1 / ex);
    return L(z) * Math.sqrt(1 - s * s) ** ex * (1 + ((y > m ? wt : wb) - 1) * t * t);
  };
  const S: Surface = { axe: "x", sens: 1, h, n: (z, y) => [(h(z + 0.004, y) - h(z - 0.004, y)) / 0.008, (h(z, y + 0.004) - h(z, y - 0.004)) / 0.008] };
  const dessus = (z: number, x: number) => { let a = (B(z) + H(z)) / 2, b = H(z); for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (h(z, m) > x) a = m; else b = m; } return a; };
  return { S, dessus };
}

/** Remonte ou abaisse la colonne (petites roues, châssis propre) : pivot, longueur de fourche et avant du réservoir suivent. */
export function colonneA(G: OutilsMoto["G"], h: number) {
  G.hPiv = h; G.zPiv = G.zAv + (h - G.rAv) * Math.tan(G.eps); G.L = (h - G.rAv) / Math.cos(G.eps); G.zT = G.zPiv + 0.07;
}

/** Dessous de tête de fourche : fond sombre qui remonte au-dessus de la roue, tendu sous le bord bas `y` de la coque, jusqu'à la demi-largeur `l`. */
export const menton = (o: OutilsMoto, C: Coque, y: number, l: number) => o.F.de(TROU).voile([0, 0.4, 0.75, 1].map((k): P3[] => { const [x, , z] = C.devant(k * l, y, -0.006); return [[x, y, z], [x, y + 0.045, z + 0.12], [x, y + 0.055, z + 0.2]]; }), { sub: 2, subV: 1 });
