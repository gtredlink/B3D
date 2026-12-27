/** Habillage des motos : réservoir, selle, coque arrière, carénages, optiques, bagagerie — une silhouette par genre et variante. */
import * as THREE from "three";
import { ALU, BLANC_LED, CARBONE, CHROME, Forge, GOMME, NOIRBRILLANT, NOIRMAT, ORANGE, PLASTIQUE, MIROIR, REFLECTEUR, ROUGE, lisser, matiere, type Matiere, type P3, type Section } from "./motoFormes.ts";
import type { Facette } from "./motoFormes.ts";
import type { Gabarit } from "./motoGabarit.ts";
import { glace, tableauDeBord } from "./motoPieces.ts";
import { outils, type Prets } from "./motoOutils.ts";
import { portraitMoto } from "./motoPortraits.ts";

export interface Habit { stop: P3; stopTaille: P3; tableauFixe: boolean }
const VITRE = matiere(0xbfd4e6, 0.05), VITRE_FUMEE = matiere(0x2a3038, 0.05), BLANC = matiere(0xf2f2ee, 0.5), LENTILLE = matiere(0xe8f2ff, 0.05, 0, 1, 1.4);
const hv = (v: number) => Math.sin(v * 2 * Math.PI), dessus = (v: number, n: number) => Math.abs(v - 0.25) < 1 / n;

/** Avant de réservoir bombé : une section de plus près de la pointe, au profil d'ellipse, pour que le nez s'arrondisse au lieu de finir coupé net. */
const nezRond = ([a, b, ...reste]: Section[]): Section[] => {
  const de = (i: number, d: number, k: number) => { const p = a[i] ?? d, q = b[i] ?? d; return p + (q - p) * k; };
  return [a, [de(0, 0, 0.24), de(1, 0, 0.6), de(2, 0, 0.64), de(3, 0, 0.63), de(4, 2.6, 0.5), de(5, 1, 0.5), de(6, 1, 0.5), de(7, 0.5, 0.5)] as Section, b, ...reste];
};
/** Décor tracé pour un réservoir de `n` sections, reporté sur le même réservoir à nez rond. */
const surNez = (n: number, f: Facette | undefined): Facette | undefined => f && ((u, v, x, y, z) => { const s = u * n; return f((s <= 2 ? s / 2 : s - 1) / (n - 1), v, x, y, z); });

/** Réservoir posé sur le cadre : le fond descend jusqu'aux tubes et au haut moteur (`d` au plus creux) sans déplacer la ligne la plus large ni le dessus. */
const asseoir = (S: Section[], d: number): Section[] => S.map((s, i) => {
  const [z, y0, y1, w, e = 2.6, wb = 1, wt = 1, ym = 0.5] = s, m = y0 + (y1 - y0) * ym, b = y0 - d * Math.sin(Math.PI * Math.min(1, (i + 0.35) / (S.length - 0.6))) ** 0.6;
  return [z, b, y1, w, e, wb * 0.94, wt, (m - b) / (y1 - b)] as Section;
});

/** Demi-largeur d'une coque à une hauteur et une abscisse données : les écopes s'y appuient au lieu de flotter à côté. */
function galbe(S: Section[]) {
  const P = lisser(S.map((s) => [s[0], s[1], s[2], s[3], s[4] ?? 2.6, s[5] ?? 1, s[6] ?? 1, s[7] ?? 0.5]), 5), borne = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
  return (y: number, z: number) => {
    let i = 0; while (i < P.length - 2 && P[i + 1][0] < z) i++;
    const t = borne((z - P[i][0]) / (P[i + 1][0] - P[i][0]), 0, 1), [, y0, y1, w, e, wb, wt, ym] = P[i].map((a, j) => a + (P[i + 1][j] - a) * t);
    const m = y0 + (y1 - y0) * ym, v = borne(y > m ? (y - m) / (y1 - m) : (y - m) / (m - y0), -0.4, 0.92), ex = 2 / e;
    return w * (1 + ((v > 0 ? wt : wb) - 1) * v * v) * Math.sqrt(1 - Math.abs(v) ** (2 / ex)) ** ex;
  };
}

/** Panneau moulé (côté droit) : nappe galbée dont les bords choisis se replient vers l'intérieur, pour une épaisseur et une arête douce. */
function panneau(F: Forge, m: Matiere, pts: P3[][], o: { sub?: number; subV?: number; ep?: number; bords?: string; facette?: Facette; forme?: (p: P3) => P3 } = {}) {
  const sub = o.sub ?? 3, ep = o.ep ?? 0.012, bords = o.bords ?? "hbdf";
  const P = lisser(pts.map((l) => l.flat()), sub).map((l) => {
    const q: P3[] = []; for (let i = 0; i < l.length; i += 3) q.push([l[i], l[i + 1], l[i + 2]]);
    return lisser(q, o.subV ?? sub).map((p) => new THREE.Vector3(...(o.forme ? o.forme(p) : p)));
  });
  const repli = (a: THREE.Vector3, b: THREE.Vector3) => { const v = b.clone().sub(a).setLength(ep * 0.35).add(a); v.x = a.x - ep; return v; };
  if (bords.includes("d")) for (const l of P) l.unshift(repli(l[0], l[1]));
  if (bords.includes("f")) for (const l of P) l.push(repli(l[l.length - 1], l[l.length - 2]));
  if (bords.includes("h")) P.unshift(P[0].map((p, j) => repli(p, P[1][j])));
  if (bords.includes("b")) { const n = P.length - 1; P.push(P[n].map((p, j) => repli(p, P[n - 1][j]))); }
  F.de(m).grille(P, { facette: o.facette });
}

/** Trace posé sur un panneau tendu : filet peint ou fente d'aération effilée, de (u, v) à (u, v), de demi-hauteur `du`. */
function trace(F: Forge, m: Matiere, pts: P3[][], a: [number, number], b: [number, number], du: number, o: { jeu?: number; effile?: number; levre?: number } = {}) {
  const f = 6, L = lisser(pts.map((l) => l.flat()), f).map((l) => {
    const q: P3[] = []; for (let k = 0; k < l.length; k += 3) q.push([l[k], l[k + 1], l[k + 2]]);
    return lisser(q, f);
  });
  const point = (u: number, v: number, d: number) => {
    const a = Math.min(1, Math.max(0, u)) * (L.length - 1), b = Math.min(1, Math.max(0, v)) * (L[0].length - 1), i = Math.min(L.length - 2, Math.floor(a)), j = Math.min(L[0].length - 2, Math.floor(b));
    const p = L[i][j].map((x, k) => (x + (L[i][j + 1][k] - x) * (b - j)) * (1 - a + i) + (L[i + 1][j][k] + (L[i + 1][j + 1][k] - L[i + 1][j][k]) * (b - j)) * (a - i));
    return new THREE.Vector3(p[0] + d, p[1], p[2]);
  };
  const n = 8, jeu = o.jeu ?? 0.003, ef = o.effile ?? 0.75, haut: THREE.Vector3[] = [], bas: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, c = point(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, jeu), e = du * (1 - ef * Math.abs(2 * t - 1) ** 2.5);
    haut.push(c.clone().setY(c.y + e)); bas.push(c.clone().setY(c.y - e));
  }
  F.de(m).grille([haut, bas]);
  // Lèvre moulée au-dessus de la fente : c'est son ombre qui creuse l'ouverture.
  if (o.levre) { const x = o.levre; F.de(PLASTIQUE).grille([haut.map((p, i) => new THREE.Vector3(p.x - jeu, p.y + 0.004, p.z)), haut.map((p, i) => new THREE.Vector3(p.x + x * Math.sin((Math.PI * i) / n), p.y, p.z))]); }
}

/** Aileron de sportive : petite aile à profil fermé, courte, dont le bout retombe. */
function aileron(F: Forge, m: Matiere, a: P3, b: P3, corde: number) {
  const P = ([[0, 1, 0], [0.6, 0.86, 0], [0.92, 0.7, -0.004], [1, 0.56, -0.016]] as P3[]).map(([t, c, dy]) => {
    const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t + dy, z = a[2] + (b[2] - a[2]) * t, l = corde * c;
    return ([[0, 0], [0.3, 0.0045], [0.7, 0.003], [1, -0.004], [0.7, -0.003], [0.3, -0.0035]] as [number, number][]).map(([k, h]) => new THREE.Vector3(x, y + h, z + k * l));
  });
  F.de(m).grille(P, { fermeV: true });
}

/** Conduits d'appui : deux ou trois lames courtes fermées par une joue galbée, serrées contre le flanc. */
function conduit(F: Forge, joue: Matiere, w: number, y: number, z: number, h: number, lames: number) {
  const xo = w + 0.042;
  panneau(F, joue, [
    [[xo - 0.012, y, z + 0.012], [xo - 0.002, y - 0.006, z + 0.07], [xo - 0.01, y - 0.016, z + 0.125]],
    [[xo + 0.002, y - h * 0.5, z], [xo + 0.006, y - h * 0.52, z + 0.065], [xo - 0.004, y - h * 0.55, z + 0.13]],
    [[xo - 0.016, y - h, z + 0.02], [xo - 0.006, y - h - 0.004, z + 0.07], [xo - 0.014, y - h - 0.01, z + 0.12]],
  ], { sub: 3, ep: 0.006 });
  for (let i = 0; i < lames; i++) { const yl = y - 0.006 - (h - 0.012) * (i / (lames - 1)); aileron(F, NOIRMAT, [w * 0.84, yl + 0.012, z + 0.02], [xo - 0.004, yl + 0.004, z + 0.022], 0.09); }
}

/** Regards des superbikes à face propre. `bd` pose un bandeau sur le nez : lignes [x, y] en unités du nez, matière, avancée. */
function visage(F: Forge, id: string, bd: (pts: [number, number][][], m: Matiere, d: number) => void) {
  const NOIR = matiere(0x050506, 0.9), paire = (pts: [number, number][][], m: Matiere, d: number) => F.sym(() => bd(pts, m, d));
  const centre = (l: [number, number][], m: Matiere, d: number) => bd(l.map(([x, y]) => [[-x, y], [0, y], [x, y]]), m, d);
  if (id === "pelerin") {
    // Grande bouche d'air trapézoïdale au milieu, optiques très fines rejetées sur les côtés.
    centre([[0.044, 0.026], [0.058, -0.012], [0.046, -0.05]], NOIR, 0.014);
    paire([[[0.058, 0.022], [0.104, 0.05], [0.156, 0.068]], [[0.066, -0.012], [0.108, 0.012], [0.15, 0.04]]], NOIRBRILLANT, 0.013);
    paire([[[0.068, 0.006], [0.106, 0.028], [0.142, 0.048]], [[0.071, -0.006], [0.108, 0.016], [0.142, 0.04]]], LENTILLE, 0.018);
    paire([[[0.06, 0.023], [0.104, 0.049], [0.155, 0.067]], [[0.061, 0.017], [0.105, 0.043], [0.154, 0.062]]], BLANC_LED, 0.022);
  } else if (id === "gypaete") {
    // Optique unique verticale au centre, une prise d'air de chaque côté, soulignée d'un feu de jour.
    centre([[0.03, 0.058], [0.034, 0.01], [0.026, -0.052]], NOIRBRILLANT, 0.018);
    centre([[0.021, 0.044], [0.025, 0.026], [0.024, 0.01]], LENTILLE, 0.024);
    centre([[0.023, 0.002], [0.021, -0.018], [0.016, -0.036]], LENTILLE, 0.024);
    paire([[[0.044, 0.012], [0.082, 0.026], [0.124, 0.04]], [[0.042, -0.044], [0.08, -0.034], [0.112, -0.006]]], NOIR, 0.013);
    paire([[[0.043, 0.02], [0.084, 0.036], [0.136, 0.052]], [[0.043, 0.012], [0.083, 0.028], [0.133, 0.045]]], BLANC_LED, 0.02);
  } else if (id === "hobereau") {
    // Gros bloc central à deux étages, en écusson ; prises d'air simples, sans feu de jour.
    centre([[0.05, 0.066], [0.062, 0.03], [0.05, -0.02], [0.028, -0.062]], NOIRBRILLANT, 0.017);
    centre([[0.041, 0.054], [0.051, 0.03], [0.045, 0.01]], LENTILLE, 0.023);
    centre([[0.039, -0.002], [0.034, -0.024], [0.022, -0.048]], REFLECTEUR, 0.023);
    centre([[0.017, -0.01], [0.018, -0.024], [0.012, -0.038]], LENTILLE, 0.027);
    paire([[[0.07, -0.002], [0.096, 0.012], [0.124, 0.024]], [[0.056, -0.044], [0.086, -0.034], [0.112, -0.012]]], NOIR, 0.013);
  } else if (id === "circaete") {
    // Museau à lames : fentes d'appui au-dessus, petits projecteurs enfoncés dessous.
    centre([[0.026, -0.012], [0.032, -0.03], [0.024, -0.05]], NOIR, 0.014);
    paire([[[0.052, 0.036], [0.092, 0.05], [0.142, 0.063]], [[0.056, 0.026], [0.094, 0.036], [0.138, 0.053]]], NOIR, 0.013);
    paire([[[0.044, 0.002], [0.084, 0.01], [0.126, 0.022]], [[0.044, -0.042], [0.082, -0.038], [0.112, -0.014]]], NOIRBRILLANT, 0.013);
    paire([[[0.056, -0.008], [0.072, -0.004], [0.088, 0.0]], [[0.057, -0.031], [0.072, -0.03], [0.086, -0.026]]], LENTILLE, 0.018);
    paire([[[0.094, 0.004], [0.108, 0.01], [0.122, 0.017]], [[0.093, -0.003], [0.107, 0.003], [0.12, 0.01]]], BLANC_LED, 0.018);
  } else if (id === "martinet125") {
    // Gros projecteur rectangulaire unique, typique des années 90.
    centre([[0.082, 0.05], [0.09, 0.0], [0.08, -0.056]], NOIRBRILLANT, 0.016);
    centre([[0.07, 0.04], [0.077, 0.0], [0.068, -0.045]], REFLECTEUR, 0.021);
    centre([[0.066, 0.036], [0.073, 0.0], [0.064, -0.041]], LENTILLE, 0.025);
  } else if (id === "colibri125") {
    // Deux amandes basses et étirées, séparées par un bec peint.
    paire([[[0.024, 0.024], [0.08, 0.036], [0.142, 0.05]], [[0.026, -0.03], [0.084, -0.026], [0.138, 0.012]]], NOIRBRILLANT, 0.015);
    paire([[[0.032, 0.014], [0.08, 0.026], [0.13, 0.04]], [[0.034, -0.021], [0.084, -0.017], [0.127, 0.014]]], LENTILLE, 0.021);
  } else if (id === "crecerelle250") {
    // Large optique trapézoïdale à deux ampoules, partagée par un montant.
    centre([[0.1, 0.05], [0.125, 0.012], [0.094, -0.05]], NOIRBRILLANT, 0.015);
    paire([[[0.006, 0.039], [0.05, 0.039], [0.09, 0.038]], [[0.006, 0.006], [0.058, 0.008], [0.112, 0.012]], [[0.006, -0.039], [0.05, -0.039], [0.083, -0.037]]], LENTILLE, 0.022);
  } else {
    // Triple optique : deux yeux tirés vers l'arrière et un projecteur central, bouche d'air en dessous.
    centre([[0.034, 0.034], [0.04, 0.012], [0.028, -0.01]], NOIRBRILLANT, 0.016);
    centre([[0.024, 0.025], [0.028, 0.012], [0.02, -0.002]], LENTILLE, 0.022);
    centre([[0.036, -0.022], [0.046, -0.036], [0.036, -0.054]], NOIR, 0.014);
    paire([[[0.046, 0.03], [0.096, 0.054], [0.158, 0.078]], [[0.05, -0.02], [0.1, 0.0], [0.146, 0.042]]], NOIRBRILLANT, 0.014);
    paire([[[0.056, 0.012], [0.096, 0.03], [0.138, 0.054]], [[0.058, -0.01], [0.098, 0.008], [0.134, 0.04]]], LENTILLE, 0.019);
    paire([[[0.05, 0.026], [0.096, 0.048], [0.152, 0.071]], [[0.05, 0.019], [0.096, 0.041], [0.15, 0.065]]], BLANC_LED, 0.023);
  }
}
const ROUGE_COURSE = matiere(0xd0202a, 0.3, 0.1);
const VISAGES = new Set(["pelerin", "gypaete", "hobereau", "circaete", "aspic", "martinet125", "colibri125", "crecerelle250"]);

/** Cache latéral triangulaire des classiques, plaqué sur la boucle du cadre. */
const cacheLateral = (F: Forge, m: Matiere, hs: number, x: number, h = 0.15, z0 = 0.07, z1 = 0.31) =>
  F.sym(() => F.de(m).plaque([[z0, hs - 0.088], [(z0 + z1) / 2, hs - 0.08], [z1, hs - 0.092], [z1 - 0.045, hs - 0.088 - h * 0.55], [(z0 + z1) / 2 + 0.01, hs - 0.088 - h], [z0 + 0.045, hs - 0.088 - h * 0.8]], x, 0.022, 0.008, true));

/** Phare rond classique : cuvelage, cerclage, réflecteur, ampoule et verre bombé. Axe vers -z. */
function phareRond(F: Forge, V: Forge, p: P3, r: number, coque: Matiere, cercle: Matiere = CHROME, prof = 1) {
  const o = { seg: 24, p, rot: [0, Math.PI / 2, 0] as P3 };
  F.de(coque).tour([[-r * 1.15 * prof, 0], [-r * 1.1 * prof, r * 0.45], [-r * 0.7 * prof, r * 0.86], [-r * 0.1, r], [0, r * 1.02]], o);
  F.de(cercle).tour([[0, r * 1.02], [r * 0.14, r * 1.04], [r * 0.2, r * 0.95]], o);
  F.de(REFLECTEUR).tour([[r * 0.08, r * 0.94], [-r * 0.3, r * 0.66], [-r * 0.5, r * 0.2], [-r * 0.52, 0]], o);
  F.de(BLANC_LED).bille(r * 0.27, [p[0], p[1], p[2] + r * 0.22], [1, 1, 0.7], [0, 0, 0], 10);
  V.de(VITRE).tour([[r * 0.16, r * 0.95], [r * 0.27, r * 0.62], [r * 0.32, 0]], o);
}

/** Clignotant fin sur tige : pied, bout de la tige, vers l'extérieur. */
function clignotant(F: Forge, a: P3, b: P3, rond = false) {
  F.de(rond ? CHROME : PLASTIQUE).barre(a, b, 0.005, 0.005, 6);
  const s = Math.sign(b[0] - a[0]) || 1;
  if (rond) F.de(CHROME).bille(0.024, [b[0] + s * 0.015, b[1], b[2]], [1.1, 1, 1], [0, 0, 0], 10).de(ORANGE).bille(0.019, [b[0] + s * 0.017, b[1], b[2] - Math.sign(-a[2] || 1) * 0.012], [1, 1, 0.7], [0, 0, 0], 8);
  else F.de(PLASTIQUE).galet([0.055, 0.016, 0.022], [b[0] + s * 0.02, b[1], b[2]], [0, 0, 0], 0.007, 1).de(ORANGE).galet([0.045, 0.01, 0.008], [b[0] + s * 0.021, b[1], b[2] + (a[2] < 0 ? -0.011 : 0.011)], [0, 0, 0], 0.004, 1);
}

/** Plaque d'immatriculation sur son support, clignotants arrière et catadioptre. */
function supportPlaque(F: Forge, G: Gabarit, a: P3, b: P3, rond = false) {
  F.de(PLASTIQUE).tube([a, [0, (a[1] + b[1]) / 2 + 0.02, (a[2] + b[2]) / 2], b], [0.022, 0.02, 0.018], { n: 8, sub: 3, ex: 2.2 });
  const inc = -0.42;
  F.de(PLASTIQUE).galet([0.2, 0.135, 0.012], [0, b[1] - 0.035, b[2] + 0.012], [inc, 0, 0], 0.008, 1);
  F.de(BLANC).boite([0.185, 0.118, 0.004], [0, b[1] - 0.0375, b[2] + 0.0205], [inc, 0, 0]);
  F.de(matiere(0x15161a, 0.6)).boite([0.14, 0.04, 0.002], [0, b[1] - 0.034, b[2] + 0.0238], [inc, 0, 0]);
  F.de(ROUGE).boite([0.06, 0.018, 0.006], [0, b[1] - 0.115, b[2] + 0.055], [inc, 0, 0]);
  F.sym(() => clignotant(F, [0.03, b[1] + 0.045, b[2] - 0.02], [0.115, b[1] + 0.05, b[2] - 0.015], rond));
  F.de(BLANC_LED).boite([0.03, 0.006, 0.006], [0, b[1] + 0.036, b[2] + 0.012]);
}

/** Selle : sections relatives à la hauteur de selle. */
const assise = (F: Forge, G: Gabarit, s: Section[], n = 20) => F.de(G.C.selle).coque(s, { n, sub: 4 });

/** Garde-boue enveloppant fixé à la caisse (rétro, custom). */
function gardeBoueArriere(F: Forge, G: Gabarit, coul: Matiere, a0: number, a1: number, jeu = 0.045, jupe = 0.03) {
  const w = G.lAr / 2 + 0.022, R = G.rAr + jeu, lignes: P3[][] = [];
  for (let i = 0; i <= 8; i++) {
    const a = a0 + ((a1 - a0) * i) / 8;
    lignes.push(([[-w, R - 0.035 - jupe], [-w * 0.97, R - 0.02], [-w * 0.62, R - 0.003], [0, R + 0.004], [w * 0.62, R - 0.003], [w * 0.97, R - 0.02], [w, R - 0.035 - jupe]] as [number, number][]).map(([x, r]) => [x, G.rAr + Math.cos(a) * r, G.zAr - Math.sin(a) * r] as P3));
  }
  F.de(coul).voile(lignes, { sub: 3, subV: 2 });
  return (a: number, dr = 0): P3 => [0, G.rAr + Math.cos(a) * (R + dr), G.zAr - Math.sin(a) * (R + dr)];
}

const bouchonDe = (F: Forge, y: number, z: number, incl = 0) => F.de(ALU).tour([[0, 0.036], [0.008, 0.036], [0.012, 0.03], [0.012, 0]], { seg: 16, p: [0, y, z], rot: [incl, 0, Math.PI / 2] }).de(NOIRMAT).tour([[0.0125, 0.012], [0.0125, 0]], { seg: 8, p: [0, y, z], rot: [incl, 0, Math.PI / 2] });
/** Trousse des portraits (motoPortraits.ts) : les pièces communes déjà liées à la moto. */
export const trousse = (F: Forge, V: Forge, G: Gabarit) => outils(F, V, G, {
  phareRond: (p, r, coque, cercle, prof) => phareRond(F, V, p, r, coque, cercle, prof), clignotant: (a, b, rond) => clignotant(F, a, b, rond), supportPlaque: (a, b, rond) => supportPlaque(F, G, a, b, rond),
  bouchon: (y, z, incl) => { bouchonDe(F, y, z, incl); }, gardeBoueArriere: (coul, a0, a1, jeu, jupe) => gardeBoueArriere(F, G, coul, a0, a1, jeu, jupe), assise: (s, n) => { assise(F, G, s, n); },
} satisfies Prets);

/** Valise latérale. */
function valise(F: Forge, x: number, y: number, z: number, t: P3, coul: Matiere, alu = false) {
  F.sym(() => {
    F.de(coul).galet(t, [x, y, z], [0, 0, 0], alu ? 0.035 : 0.06, 2);
    F.de(alu ? NOIRMAT : PLASTIQUE).galet([t[0] + 0.006, 0.02, t[2] + 0.006], [x, y + t[1] * 0.18, z], [0, 0, 0], 0.008, 1);
    if (alu) F.galet([t[0] + 0.008, t[1] + 0.008, 0.02], [x, y, z - t[2] / 2 + 0.01], [0, 0, 0], 0.006, 1).galet([t[0] + 0.008, t[1] + 0.008, 0.02], [x, y, z + t[2] / 2 - 0.01], [0, 0, 0], 0.006, 1);
  });
}

/** Carénage en panneaux distincts : tête de fourche acérée à prise d'air centrale, flancs tendus à fentes d'aération discrètes, sabot séparé. */
function carenage(F: Forge, G: Gabarit, o: { w: number; yN: number; zN: number; k: number; haut: number; flanc: Matiere | null; sabot: Matiere; plein?: boolean; bouche?: number; fentes?: number; filets?: [Matiere, [number, number], [number, number], number][] }) {
  const { zAv, rAv, zC, hs, C } = G, { w, yN, zN, k } = o, zW = zAv + rAv, rb = o.bouche ?? 1;
  const bas = (z: number) => rAv + Math.sqrt(Math.max(0, (rAv + 0.1) ** 2 - (z - zAv) ** 2)) + 0.02;
  // Nez large, anguleux et tendu : pointe avant en V tronqué accueillant le ram-air et les optiques, joues montantes autour de la bulle.
  F.de(C.corps).coque([
    [zN - 0.025, yN - 0.065 * k, yN + 0.015 * k, 0.068 * k, 4.2, 0.85, 0.85, 0.45],
    [zN + 0.030, yN - 0.092 * k, yN + 0.060 * k, 0.125 * k, 4.6, 0.88, 0.78, 0.46],
    [zN + 0.130, Math.max(bas(zN + 0.130), yN - 0.125 * k), yN + (0.108 + o.haut) * k, w * 0.86, 4.8, 0.85, 0.68, 0.45],
    [zAv + 0.240, Math.max(bas(zAv + 0.240), yN - 0.150 * k), yN + (0.088 + o.haut) * k, w * 0.96, 5.0, 0.90, 0.62, 0.45],
    [zAv + 0.350, yN - 0.150 * k, yN + (0.055 + o.haut) * k, w * 0.99, 5.0, 0.90, 0.58, 0.45],
  ], { n: 28, sub: 4, bouts: false });
  // Cloison noire interne derrière la prise d'air : empêche de voir le ciel à travers le nez.
  F.de(NOIRMAT).galet([0.11 * k * Math.max(rb, 0.8), 0.08 * k, 0.02], [0, yN - 0.025 * k, zN + 0.035], [0, 0, 0], 0.008, 1);
  // Entrée d'air forcé (ram-air) centrale : bouche noire trapézoïdale basse et large, encadrée par la pointe du nez.
  if (rb > 0) F.de(matiere(0x050506, 0.9)).voile([
    [[-0.040 * k * rb, yN - 0.004 * k, zN - 0.029], [0, yN + 0.006 * k, zN - 0.036], [0.040 * k * rb, yN - 0.004 * k, zN - 0.029]],
    [[-0.030 * k * rb, yN - 0.044 * k * (0.8 + 0.2 * rb), zN - 0.029], [0, yN - 0.046 * k * (0.8 + 0.2 * rb), zN - 0.036], [0.030 * k * rb, yN - 0.044 * k * (0.8 + 0.2 * rb), zN - 0.029]],
  ], { sub: 2, subV: 2 });
  // Mentonnière fine peinte sous le ram-air.
  F.de(C.corps).voile([
    [[-0.044 * k, yN - 0.052 * k, zN - 0.026], [0, yN - 0.056 * k, zN - 0.034], [0.044 * k, yN - 0.052 * k, zN - 0.026]],
    [[-0.052 * k, yN - 0.068 * k, zN - 0.015], [0, yN - 0.072 * k, zN - 0.022], [0.052 * k, yN - 0.068 * k, zN - 0.015]],
  ], { sub: 2, subV: 2 });
  const zf = zAv + 0.31, z1 = zW + 0.13, z2 = zC - 0.02, z3 = zC + 0.2, yh = hs - 0.1;
  F.sym(() => {
    let flanc: P3[][];
    // Une seule peau du coin du phare au bout du flanc : le haut suit la bulle puis le réservoir, le bas contourne la roue avant.
    const joue = (haut: P3[], arete: P3[], creux: P3[]): P3[][] => [
      [[0.108 * k, yN + 0.034 * k, zN + 0.028], [w * 0.9 + 0.006, yN + 0.062 * k, zAv + 0.1], [w * 0.98 + 0.008, yN + 0.066 * k, zAv + 0.21], ...haut],
      [[0.124 * k, yN - 0.030 * k, zN + 0.030], [w * 0.97 + 0.01, yN - 0.022 * k, zAv + 0.1], [w * 1.04 + 0.012, yN - 0.03 * k, zAv + 0.21], ...arete],
      [[0.084 * k, yN - 0.080 * k, zN + 0.036], [w * 0.84, Math.max(yN - 0.088 * k, bas(zAv + 0.1) - 0.03), zAv + 0.1], [w * 0.93, bas(zAv + 0.21) - 0.035, zAv + 0.21], ...creux],
    ];
    if (o.plein) {
      // Carénage intégral : flanc haut qui remonte couvrir le réservoir, bas de carène relié au sabot.
      flanc = joue(
        [[w + 0.014, yN + 0.052, zf], [w + 0.022, hs + 0.02, z1], [w + 0.034, hs - 0.04, z2], [w + 0.022, hs - 0.15, z3]],
        [[w + 0.024, yN - 0.065, zf], [w + 0.034, 0.665, z1], [w + 0.038, 0.58, z2], [w + 0.024, yh - 0.17, z3]],
        [[w * 0.98, 0.47, zf], [w + 0.026, 0.46, z1], [w + 0.028, 0.48, z2], [w + 0.01, 0.42, z3]]);
      panneau(F, C.corps, flanc, { sub: 4, bords: "hdf", facette: o.flanc ? (u) => u > 0.8 ? o.flanc : null : undefined });
      F.de(o.sabot).voile([
        [[w * 0.97, 0.46, zf - 0.01], [w + 0.025, 0.47, z1], [w + 0.026, 0.49, z2]],
        [[w * 0.8, 0.36, zW + 0.08], [w + 0.006, 0.36, z1 + 0.04], [w + 0.016, 0.4, z2 - 0.06]],
        [[w * 0.68, 0.28, zW + 0.06], [w, 0.28, z1 + 0.06], [w + 0.006, 0.33, z2 - 0.12]],
      ], { sub: 3 });
      // Carénage intégral des années 90 : le bas de carène couvre tout le moteur, jusqu'au bras.
      if (G.deuxTemps) panneau(F, o.sabot, [
        [[w * 0.97, 0.46, zf - 0.008], [w + 0.026, 0.468, z1], [w + 0.028, 0.488, z2], [w + 0.01, 0.43, z3]],
        [[w * 0.86, 0.35, zW + 0.06], [w + 0.018, 0.34, z1 + 0.03], [w + 0.022, 0.35, z2], [w + 0.006, 0.335, z3 - 0.01]],
        [[w * 0.72, 0.21, zW + 0.09], [w - 0.012, 0.19, z1 + 0.05], [w - 0.01, 0.19, z2], [w - 0.018, 0.21, z3 - 0.05]],
      ], { sub: 4, bords: "dfb" });
    } else {
      flanc = joue(
        [[w + 0.012, yN + 0.048, zf], [w + 0.022, hs + 0.0, z1], [w + 0.034, hs - 0.09, z2], [w + 0.018, hs - 0.22, z3]],
        [[w + 0.026, yN - 0.07, zf], [w + 0.038, 0.645, z1], [w + 0.042, 0.585, z2], [w + 0.022, 0.52, z3]],
        [[w * 0.95, 0.47, zf], [w + 0.03, 0.48, z1], [w + 0.036, 0.47, z2], [w + 0.02, 0.44, z3 - 0.03]]);
      panneau(F, C.corps, flanc, { sub: 4, bords: "hdf", facette: o.flanc ? (u) => u > 0.88 ? o.flanc : null : undefined });
      // Bas de flanc derrière la roue, qui descend vers le sabot.
      panneau(F, C.corps, [
        [[w * 0.93, 0.47, zf - 0.01], [w + 0.03, 0.48, z1], [w + 0.036, 0.47, z2], [w + 0.02, 0.44, z3 - 0.03]],
        [[w * 0.84, 0.37, zW + 0.04], [w + 0.024, 0.37, z1 + 0.01], [w + 0.03, 0.375, z2 - 0.02], [w + 0.012, 0.36, z3 - 0.09]],
        [[w * 0.72, 0.26, zW + 0.045], [w + 0.002, 0.255, z1 + 0.03], [w + 0.006, 0.26, z2 - 0.03], [w - 0.004, 0.27, z3 - 0.13]],
      ], { sub: 3, bords: "dfb" });
    }
    // Sorties d'air chaud du radiateur : fentes fines et effilées, couchées dans le galbe du flanc.
    for (let i = 0; i < (o.fentes ?? 1); i++) trace(F, NOIRMAT, flanc, [0.4 + i * 0.13, 0.4 + i * 0.02], [0.33 + i * 0.13, 0.68 + i * 0.01], 0.0085, { levre: 0.007 });
    for (const [m, a, b, du] of o.filets ?? []) trace(F, m, flanc, a, b, du, { effile: 0.6 });
  });
  F.de(o.sabot).coque([[zW + 0.06, 0.2, 0.29, 0.04, 3], [zW + 0.13, 0.158, 0.33, w * 0.82, 4.2, 0.5, 1, 0.35], [zC, 0.15, 0.3, w * 0.92, 4.2, 0.5, 1, 0.35], [zC + 0.2, 0.155, 0.27, w * 0.82, 4.2, 0.5, 1, 0.35], [0.31, 0.19, 0.25, 0.05, 3]], { n: 20, sub: 3 });
}

/** Tout ce qui tourne avec le guidon devant la colonne : phare des motos sans carénage, saute-vent, garde-boue haut. Repère de la fourche. */
export function phareFourche(F: Forge, V: Forge, G: Gabarit) {
  const { C, genre, xT } = G, st = G.f.visuel.style, id = G.f.id, droit = new THREE.Matrix4().makeRotationX(-G.eps);
  const fixe = genre === "sport" || genre === "gt" || genre === "trail";
  if (!fixe) tableauDeBord(F, G);
  if (fixe) return;
  const portrait = portraitMoto(id);
  if (portrait?.tete) { V.dans(droit, () => F.dans(droit, () => portrait.tete!(trousse(F, V, G)))); return; }
  // Les verres (V) suivent la même remise d'aplomb que le reste, sinon ils flottent devant le phare.
  V.dans(droit, () => F.dans(droit, () => {
    const cligno = (y: number, z: number, rond = false) => F.sym(() => clignotant(F, [xT + 0.02, y, z], [xT + 0.085, y + 0.005, z - 0.005], rond));
    if (id === "electrique" || id === "etincelle" || id === "vagabonde") {
      // Optique ronde à anneau LED et saute-vent (electrique) ou casquette courte (petite 11 kW).
      const petit = id === "etincelle", r = petit ? 0.07 : 0.085, y = -0.085, z = -0.16;
      const o = { seg: 24, p: [0, y, z] as P3, rot: [0, Math.PI / 2, 0] as P3 };
      F.de(NOIRBRILLANT).tour([[-r * 1.15, 0], [-r * 1.1, r * 0.45], [-r * 0.7, r * 0.86], [-r * 0.1, r], [0, r * 1.02]], o);
      F.de(BLANC_LED).tour([[-0.004, r * 1.04], [0.012, r * 0.98], [0.012, r * 0.78], [-0.004, r * 0.78]], o);
      F.de(REFLECTEUR).tour([[r * 0.05, r * 0.76], [-r * 0.3, r * 0.56], [-r * 0.45, r * 0.2], [-r * 0.47, 0]], o);
      F.de(BLANC_LED).bille(r * 0.22, [0, y, z + r * 0.2], [1, 1, 0.7], [0, 0, 0], 10);
      V.de(VITRE).tour([[r * 0.15, r * 0.78], [r * 0.25, r * 0.52], [r * 0.3, 0]], o);
      F.de(NOIRMAT).sym(() => F.barre([xT, y - 0.02, -0.03], [r * 0.85, y - 0.01, z + 0.06], 0.008, 0.008, 6));
      if (id === "vagabonde") F.sym(() => F.de(NOIRMAT).barre([r * 0.3, y - r * 0.72, z - 0.014], [r * 0.3, y + r * 0.72, z - 0.014], 0.003, 0.003, 5)); // grille fine
      else if (!petit) V.de(VITRE_FUMEE).voile([[[-0.10, y + r + 0.005, z + 0.03], [0, y + r + 0.02, z - 0.01], [0.10, y + r + 0.005, z + 0.03]], [[-0.09, y + r + 0.11, z + 0.09], [0, y + r + 0.135, z + 0.055], [0.09, y + r + 0.11, z + 0.09]]], { sub: 4 });
      else F.de(C.corps).voile([[[-0.085, y + r - 0.005, z + 0.035], [0, y + r + 0.01, z - 0.005], [0.085, y + r - 0.005, z + 0.035]], [[-0.07, y + r + 0.055, z + 0.085], [0, y + r + 0.07, z + 0.055], [0.07, y + r + 0.055, z + 0.085]]], { sub: 3 });
      cligno(y, z + 0.07);
    } else if (genre === "retro" || genre === "custom" || genre === "scrambler") {
      const r = genre === "custom" ? (G.variante === "tourer" ? 0.105 : id === "mammouth" ? 0.075 : 0.082) : id === "hirondelle" ? 0.09 : 0.088, y = genre === "custom" ? -0.06 : -0.075, z = -0.15;
      phareRond(F, V, [0, y, z], r, id === "mono500" || id === "alouette350" || genre === "custom" && (G.variante === "bobber" || id === "mammouth") ? NOIRBRILLANT : CHROME, CHROME, genre === "custom" ? 1.25 : 1);
      F.de(CHROME).sym(() => F.barre([xT, y + 0.01, -0.03], [r * 0.9, y, z + 0.06], 0.006, 0.006, 6));
      if (id === "mono500") {
        // Saute-vent court couleur caisse, posé sur le phare.
        F.de(C.corps).voile([[[-0.088, y + r * 0.7, z + 0.0], [0, y + r * 1.02, z - 0.02], [0.088, y + r * 0.7, z + 0.0]], [[-0.1, y + r * 1.25, z + 0.06], [0, y + r * 1.7, z + 0.035], [0.1, y + r * 1.25, z + 0.06]], [[-0.075, y + r * 1.75, z + 0.115], [0, y + r * 2.1, z + 0.095], [0.075, y + r * 1.75, z + 0.115]]], { sub: 4 });
      }
      if (id === "hirondelle") {
        // Casquette chromée au-dessus du phare rond, signature classique.
        F.de(CHROME).voile([[[-r * 0.92, y + r * 0.68, z + 0.07], [0, y + r * 0.86, z + 0.055], [r * 0.92, y + r * 0.68, z + 0.07]], [[-r * 0.82, y + r * 0.78, z - 0.02], [0, y + r * 0.96, z - 0.035], [r * 0.82, y + r * 0.78, z - 0.02]]], { sub: 3 });
      }
      if (genre === "scrambler") { F.de(NOIRMAT); for (const dy of [-0.045, 0, 0.045]) F.barre([-Math.sqrt(r * r - dy * dy), y + dy, z - 0.03], [Math.sqrt(r * r - dy * dy), y + dy, z - 0.03], 0.0035, 0.0035, 5); }
      if (G.variante === "tourer") {
        // Phares additionnels et grand pare-brise.
        F.sym(() => phareRond(F, V, [0.15, y - 0.03, z + 0.03], 0.05, CHROME));
        V.de(VITRE).voile([[[-0.26, 0.1, -0.12], [0, 0.1, -0.2], [0.26, 0.1, -0.12]], [[-0.3, 0.34, -0.06], [0, 0.36, -0.13], [0.3, 0.34, -0.06]], [[-0.24, 0.58, 0.03], [0, 0.62, -0.03], [0.24, 0.58, 0.03]]], { sub: 4 });
        F.de(CHROME).sym(() => F.barre([xT, 0.04, -0.03], [0.2, 0.2, -0.13], 0.007, 0.007, 6));
      }
      if (G.variante === "cafe" && G.arch !== "twin") {
        // Tête de fourche ronde et courte, petite bulle fumée.
        F.de(C.corps).tour([[0.03, r * 1.05], [0.0, r * 1.22], [-0.045, r * 1.42], [-0.1, r * 1.5]], { seg: 24, p: [0, y, z], rot: [0, Math.PI / 2, 0] });
        V.de(VITRE_FUMEE).voile([[[-0.095, y + 0.085, z + 0.06], [0, y + 0.12, z + 0.035], [0.095, y + 0.085, z + 0.06]], [[-0.085, y + 0.15, z + 0.105], [0, y + 0.19, z + 0.09], [0.085, y + 0.15, z + 0.105]]], { sub: 3 });
      }
      cligno(y + 0.0, z + 0.09, true);
    } else if (st === "mt") {
      // MT-07 2018 : phare rond conventionnel dans une cuvette noire, petite casquette peinte au-dessus et clignotants sur tiges.
      const yPh = -0.095, zPh = -0.17, rPh = 0.092;
      phareRond(F, V, [0, yPh, zPh], rPh, NOIRBRILLANT, CHROME, 0.95);
      // Petite tête de phare pleine, posée sur l'optique et qui remonte jusqu'au compteur : rien ne flotte devant le guidon.
      F.de(C.corps).coque([[-0.215, -0.012, -0.002, 0.058, 3, 1, 0.85], [-0.19, -0.02, 0.018, 0.08, 3, 1, 0.78], [-0.15, -0.03, 0.046, 0.09, 3, 1, 0.72], [-0.11, -0.02, 0.074, 0.084, 3, 1, 0.72], [-0.085, 0.02, 0.09, 0.07, 3, 1, 0.8]], { n: 20, sub: 4 });
      // Petits flancs de masque noirs encadrant le phare sans l'engloutir.
      F.sym(() => F.de(PLASTIQUE).voile([[[0.078, yPh + 0.045, zPh - 0.02], [0.1, yPh + 0.035, zPh + 0.045], [0.096, yPh + 0.02, zPh + 0.105]], [[0.088, yPh - 0.025, zPh - 0.015], [0.108, yPh - 0.035, zPh + 0.05], [0.104, yPh - 0.04, zPh + 0.11]], [[0.072, yPh - 0.095, zPh - 0.01], [0.094, yPh - 0.11, zPh + 0.05], [0.09, yPh - 0.1, zPh + 0.11]]], { sub: 2 }));
      cligno(-0.035, -0.055);
    } else if (id === "mono125") {
      // Masque anguleux : projecteur central bas, deux veilleuses obliques au-dessus, casquette courte.
      F.de(PLASTIQUE).coque([[-0.215, -0.15, -0.045, 0.05, 5, 0.55, 1.2], [-0.19, -0.165, -0.03, 0.078, 5, 0.5, 1.15], [-0.12, -0.16, -0.02, 0.092, 5, 0.6, 1.05], [-0.06, -0.14, -0.03, 0.08, 4, 0.8, 1]], { n: 16, sub: 2 });
      const o = { seg: 20, p: [0, -0.118, -0.205] as P3, rot: [0, Math.PI / 2, 0] as P3 };
      F.de(CHROME).tour([[-0.01, 0.036], [0.016, 0.037], [0.02, 0.031]], o).de(REFLECTEUR).tour([[0.016, 0.031], [-0.006, 0.022], [-0.012, 0]], o).de(LENTILLE).bille(0.022, [0, -0.118, -0.212], [1, 1, 0.6], [0, 0, 0], 12);
      V.de(VITRE).tour([[0.019, 0.031], [0.03, 0.02], [0.034, 0]], o);
      F.sym(() => { F.de(BLANC_LED).galet([0.05, 0.011, 0.012], [0.05, -0.062, -0.214], [0.1, -0.25, 0.42], 0.004, 1); F.de(NOIRBRILLANT).galet([0.062, 0.022, 0.012], [0.05, -0.062, -0.209], [0.1, -0.25, 0.42], 0.006, 1); });
      F.de(C.corps).voile([[[-0.075, -0.028, -0.215], [0, -0.02, -0.225], [0.075, -0.028, -0.215]], [[-0.1, 0.02, -0.17], [0, 0.035, -0.185], [0.1, 0.02, -0.17]], [[-0.085, 0.05, -0.1], [0, 0.07, -0.11], [0.085, 0.05, -0.1]]], { sub: 3 });
      F.sym(() => F.de(PLASTIQUE).voile([[[0.092, -0.035, -0.17], [0.105, -0.04, -0.12], [0.1, -0.05, -0.06]], [[0.1, -0.09, -0.165], [0.112, -0.1, -0.12], [0.108, -0.1, -0.06]], [[0.08, -0.15, -0.16], [0.098, -0.16, -0.12], [0.095, -0.15, -0.06]]], { sub: 2 }));
      cligno(-0.02, -0.07);
    } else if (st === "triple") {
      if (id === "triple") {
        // Roadster 3 cylindres japonais : double regard LED oblique sous un masque sombre et une casquette peinte.
        F.de(NOIRBRILLANT).coque([[-0.2, -0.135, -0.055, 0.085, 3.4, 0.7, 1, 0.5], [-0.165, -0.15, -0.04, 0.108, 3.6, 0.65, 1, 0.5], [-0.09, -0.135, -0.045, 0.088, 3.2, 0.8, 1, 0.5], [-0.04, -0.10, -0.05, 0.045, 3, 0.9, 1, 0.5]], { n: 16, sub: 3 });
        F.sym(() => {
          F.de(NOIRBRILLANT).galet([0.088, 0.04, 0.026], [0.062, -0.088, -0.192], [0, 0.12, 0.35], 0.012, 2);
          F.de(LENTILLE).galet([0.07, 0.024, 0.014], [0.062, -0.088, -0.205], [0, 0.12, 0.35], 0.008, 1);
          F.de(BLANC_LED).galet([0.062, 0.008, 0.008], [0.062, -0.068, -0.202], [0, 0.12, 0.35], 0.003, 1);
        });
        F.de(C.corps).voile([[[-0.095, -0.035, -0.19], [0, -0.02, -0.208], [0.095, -0.035, -0.19]], [[-0.115, 0.02, -0.155], [0, 0.04, -0.175], [0.115, 0.02, -0.155]], [[-0.085, 0.06, -0.105], [0, 0.08, -0.115], [0.085, 0.06, -0.105]]], { sub: 3 });
        V.de(VITRE_FUMEE).voile([[[-0.08, 0.06, -0.11], [0, 0.078, -0.12], [0.08, 0.06, -0.11]], [[-0.07, 0.105, -0.085], [0, 0.125, -0.095], [0.07, 0.105, -0.085]]], { sub: 3 });
      } else if (G.variante === "street") {
        // Street Triple : deux optiques « cat-eye » obliques, sourcils LED et petit saute-vent fumé.
        F.sym(() => {
          F.de(NOIRBRILLANT).coque([[-0.19, -0.115, -0.03, 0.032, 2.6, 1, 1, 0.5, 0.064], [-0.16, -0.135, -0.015, 0.06, 2.8, 0.8, 1, 0.5, 0.066], [-0.075, -0.125, -0.03, 0.052, 2.8, 1, 1, 0.5, 0.06], [-0.03, -0.1, -0.05, 0.022, 2.6, 1, 1, 0.5, 0.05]], { n: 16, sub: 3 });
          F.de(NOIRBRILLANT).bille(0.048, [0.064, -0.074, -0.176], [1.15, 0.86, 0.55], [0, 0, 0.32], 14);
          F.de(LENTILLE).bille(0.038, [0.064, -0.074, -0.188], [1.12, 0.82, 0.5], [0, 0, 0.32], 12);
          F.de(BLANC_LED).galet([0.07, 0.008, 0.008], [0.066, -0.046, -0.19], [0, 0, 0.32], 0.003, 1);
        });
        F.de(C.corps).voile([[[-0.105, -0.025, -0.165], [0, -0.01, -0.183], [0.105, -0.025, -0.165]], [[-0.115, 0.06, -0.135], [0, 0.08, -0.155], [0.115, 0.06, -0.135]]], { sub: 3 });
        V.de(VITRE_FUMEE).voile([[[-0.108, 0.055, -0.14], [0, 0.075, -0.16], [0.108, 0.055, -0.14]], [[-0.10, 0.105, -0.11], [0, 0.132, -0.125], [0.10, 0.105, -0.11]], [[-0.07, 0.155, -0.08], [0, 0.185, -0.09], [0.07, 0.155, -0.08]]], { sub: 3 });
      } else {
        // Speed Triple : deux gros yeux ronds cerclés de chrome sous un saute-vent peint.
        F.sym(() => {
          F.de(NOIRBRILLANT).coque([[-0.19, -0.115, -0.03, 0.036, 2.4, 1, 1, 0.5, 0.068], [-0.16, -0.138, -0.012, 0.064, 2.6, 0.8, 1, 0.5, 0.07], [-0.075, -0.125, -0.03, 0.054, 2.6, 1, 1, 0.5, 0.064], [-0.03, -0.1, -0.05, 0.022, 2.4, 1, 1, 0.5, 0.052]], { n: 16, sub: 3 });
          F.de(LENTILLE).bille(0.034, [0.068, -0.072, -0.184], [1.25, 1, 0.5], [0, 0, 0.16], 12).de(CHROME).bille(0.045, [0.068, -0.072, -0.175], [1.25, 1, 0.45], [0, 0, 0.16], 12);
          F.de(BLANC_LED).galet([0.05, 0.008, 0.01], [0.072, -0.09, -0.196], [0, 0, 0.2], 0.003, 1);
        });
        F.de(C.corps).voile([[[-0.11, -0.02, -0.17], [0, -0.005, -0.19], [0.11, -0.02, -0.17]], [[-0.125, 0.068, -0.14], [0, 0.09, -0.16], [0.125, 0.068, -0.14]]], { sub: 3 });
        V.de(VITRE_FUMEE).voile([[[-0.115, 0.064, -0.145], [0, 0.085, -0.165], [0.115, 0.064, -0.145]], [[-0.115, 0.12, -0.112], [0, 0.15, -0.128], [0.115, 0.12, -0.112]], [[-0.082, 0.17, -0.08], [0, 0.2, -0.092], [0.082, 0.17, -0.08]]], { sub: 3 });
      }
      cligno(-0.03, -0.04);
    } else if (id === "grillon") {
      // Néorétro japonais : phare rond à cerclage clair, petit masque et commodos discrets.
      phareRond(F, V, [0, -0.085, -0.16], 0.074, NOIRBRILLANT, ALU, 1);
      F.de(C.corps).voile([[[-0.078, -0.012, -0.195], [0, 0.002, -0.21], [0.078, -0.012, -0.195]], [[-0.09, 0.036, -0.16], [0, 0.052, -0.175], [0.09, 0.036, -0.16]]], { sub: 2 });
      F.de(NOIRMAT).sym(() => F.barre([xT, -0.07, -0.03], [0.07, -0.085, -0.1], 0.007, 0.007, 6));
      cligno(-0.03, -0.06, true);
    } else if (genre === "sm") {
      // Garde-boue haut sous le té, d'autant plus court que la roue est petite.
      const becHaut = (av: number) => {
        const zf = G.zAv - G.zPiv, lg: P3[][] = [];
        for (const [z, y, w, d] of [[0.02, -0.26, 0.07, 0.012], [-0.13, -0.235, 0.088, 0.022], [-0.3, -0.22, 0.082, 0.026], [zf - av * 0.6, -0.225, 0.065, 0.018], [zf - av, -0.245, 0.03, 0.006]].sort((p, q) => q[0] - p[0])) lg.push([[-w, y - d, z], [-w * 0.6, y, z], [0, y + 0.012, z], [w * 0.6, y, z], [w, y - d, z]]);
        F.de(C.corps).voile(lg, { sub: 4, subV: 2, facette: (_u, v) => Math.abs(v - 0.5) < 0.16 ? C.accent : null });
      };
      if (G.variante === "enduro") {
        // Enduro : plaque numéro blanche à phare rectangulaire et garde-boue haut.
        F.de(BLANC).voile([[[-0.07, -0.2, -0.16], [0, -0.2, -0.175], [0.07, -0.2, -0.16]], [[-0.115, -0.08, -0.13], [0, -0.08, -0.15], [0.115, -0.08, -0.13]], [[-0.12, 0.04, -0.085], [0, 0.04, -0.1], [0.12, 0.04, -0.085]], [[-0.08, 0.1, -0.06], [0, 0.11, -0.07], [0.08, 0.1, -0.06]]], { sub: 3, facette: (u, v) => u > 0.55 && u < 0.78 && Math.abs(v - 0.25) < 0.2 ? C.corps : null });
        F.de(NOIRBRILLANT).galet([0.11, 0.07, 0.02], [0, -0.1, -0.148], [0.22, 0, 0], 0.012, 2).de(LENTILLE).galet([0.085, 0.045, 0.012], [0, -0.1, -0.157], [0.22, 0, 0], 0.008, 1);
        becHaut(0.28);
      } else if (G.variante === "hyper") {
        // Hypermotard : museau court peint, double projecteur et phare en amande.
        F.de(C.corps).coque([[-0.235, -0.145, -0.085, 0.03, 3.2, 0.7, 0.9, 0.5], [-0.195, -0.165, -0.045, 0.072, 3.8, 0.72, 0.9, 0.5], [-0.12, -0.16, -0.03, 0.105, 3.8, 0.78, 0.86, 0.5], [-0.045, -0.13, -0.045, 0.06, 3.4, 0.8, 0.9, 0.5]], { n: 20, sub: 4 });
        F.de(NOIRBRILLANT).galet([0.13, 0.055, 0.03], [0, -0.105, -0.198], [0.18, 0, 0], 0.016, 2);
        F.sym(() => {
          F.de(LENTILLE).galet([0.048, 0.03, 0.014], [0.045, -0.105, -0.214], [0.18, 0, 0.18], 0.009, 1);
          F.de(BLANC_LED).galet([0.04, 0.007, 0.008], [0.045, -0.122, -0.218], [0.18, 0, 0.18], 0.003, 1);
        });
      } else {
        // Supermotards : masque compact et regard LED, garde-boue haut.
        const ktm = id === "chacal";
        becHaut(0.2);
        F.de(C.corps).coque([[-0.225, -0.145, -0.065, 0.038, 3.4, 0.6, 0.95, 0.5], [-0.185, -0.16, -0.035, 0.085, 4, 0.65, 0.9, 0.5], [-0.105, -0.15, -0.03, 0.105, 4, 0.75, 0.85, 0.5], [-0.04, -0.12, -0.05, 0.06, 3.4, 0.85, 0.9, 0.5]], { n: 20, sub: 4, facette: ktm ? (u, v) => u > 0.35 && u < 0.78 && Math.abs(v - 0.25) < 0.14 ? NOIRMAT : null : (u, v) => u > 0.12 && u < 0.32 && Math.abs(v - 0.25) < 0.2 ? C.accent : null });
        if (ktm) {
          F.sym(() => {
            F.de(NOIRBRILLANT).galet([0.07, 0.032, 0.02], [0.05, -0.095, -0.2], [0.12, 0, 0.4], 0.01, 2);
            F.de(LENTILLE).galet([0.052, 0.018, 0.012], [0.05, -0.095, -0.211], [0.12, 0, 0.4], 0.006, 1);
            F.de(BLANC_LED).galet([0.044, 0.006, 0.008], [0.05, -0.075, -0.208], [0.12, 0, 0.4], 0.003, 1);
          });
        } else {
          F.de(NOIRBRILLANT).galet([0.12, 0.05, 0.026], [0, -0.10, -0.2], [0.15, 0, 0], 0.014, 2);
          F.de(LENTILLE).galet([0.095, 0.034, 0.014], [0, -0.10, -0.214], [0.15, 0, 0], 0.008, 1);
          F.sym(() => F.de(BLANC_LED).galet([0.045, 0.007, 0.008], [0.05, -0.073, -0.208], [0.15, 0, -0.15], 0.003, 1));
        }
      }
      cligno(-0.05, -0.04);
    } else {
      // Optique trapézoïdale sous un petit masque couleur caisse.
      const rond = st === "roadster";
      if (rond) { phareRond(F, V, [0, -0.085, -0.16], 0.082, NOIRBRILLANT, G.variante === "italien" ? NOIRBRILLANT : CHROME, 0.9); F.de(PLASTIQUE).sym(() => F.barre([xT, -0.07, -0.03], [0.075, -0.085, -0.1], 0.007, 0.007, 6)); }
      else {
        F.de(PLASTIQUE).coque([[-0.2, -0.13, -0.04, 0.06, 4.5, 0.6, 1.1], [-0.16, -0.15, -0.02, 0.09, 4.5, 0.6, 1.05], [-0.07, -0.14, -0.03, 0.08, 4, 0.8, 1]], { n: 16, sub: 2 });
        F.de(LENTILLE).galet([0.1, 0.045, 0.012], [0, -0.085, -0.2], [0, 0, 0], 0.012, 1).sym(() => F.de(BLANC_LED).galet([0.035, 0.008, 0.01], [0.055, -0.048, -0.198], [0, 0, 0.3], 0.003, 1));
      }
      F.de(C.corps).voile([[[-0.085, -0.03, -0.205], [0, -0.02, -0.22], [0.085, -0.03, -0.205]], [[-0.105, 0.03, -0.17], [0, 0.05, -0.185], [0.105, 0.03, -0.17]], [[-0.08, 0.075, -0.1], [0, 0.1, -0.11], [0.08, 0.075, -0.1]]], { sub: 3 });
      cligno(-0.03, -0.06);
    }
  }));
}

export function habillage(F: Forge, V: Forge, G: Gabarit, pivot: THREE.Matrix4): Habit {
  const { C, genre, hs, zT, zS, zQ, hQ, gros, zAv, rAv, zAr, zC, yC } = G, st = G.f.visuel.style, vr = G.variante, id = G.f.id;
  const zt = (t: number) => zT + (zS - zT) * t;
  const h: Habit = { stop: [0, hQ - 0.012, zQ + 0.004], stopTaille: [0.1, 0.022, 0.02], tableauFixe: genre === "sport" || genre === "gt" || genre === "trail" };
  const bouchon = (y: number, z: number, incl = 0) => bouchonDe(F, y, z, incl);
  if (h.tableauFixe) F.dans(pivot, () => tableauDeBord(F, G));
  const portrait = portraitMoto(id);
  if (portrait) return { ...h, ...portrait.caisse(trousse(F, V, G)) };

  if (vr === "ducale") {
    // Scrambler italien : goutte courte à flancs d'aluminium rapportés, selle plate d'un seul tenant, arrière dépouillé.
    const ht = 0.18, w = 0.148, cuve: Section[] = asseoir(nezRond([
      [zt(-0.04), hs + 0.07, hs + ht * 0.72, 0.045, 2.6], [zt(0.1), hs + 0.0, hs + ht * 0.95, w * 0.78, 2.8, 0.85, 0.8, 0.5], [zt(0.34), hs - 0.025, hs + ht * 1.02, w, 2.9, 0.82, 0.78, 0.5],
      [zt(0.6), hs - 0.025, hs + ht * 0.92, w * 0.94, 2.9, 0.75, 0.8, 0.5], [zt(0.84), hs - 0.02, hs + ht * 0.66, w * 0.68, 2.8, 0.7, 0.85, 0.5], [zt(1.04), hs - 0.01, hs + ht * 0.36, w * 0.4, 2.8], [zt(1.12), hs + 0.0, hs + ht * 0.22, w * 0.2, 2.6],
    ]), 0.07);
    F.de(C.corps).coque(cuve, { n: 28, sub: 5 });
    const L = galbe(cuve);
    F.sym(() => panneau(F, matiere(0xb4b9c0, 0.34, 0.8), [
      [[0.002, hs + ht * 0.6, zt(0.15)], [0.004, hs + ht * 0.72, zt(0.38)], [0.004, hs + ht * 0.62, zt(0.62)], [0.001, hs + ht * 0.4, zt(0.84)]],
      [[0.003, hs + ht * 0.42, zt(0.11)], [0.005, hs + ht * 0.42, zt(0.37)], [0.005, hs + ht * 0.36, zt(0.63)], [0.002, hs + ht * 0.28, zt(0.87)]],
      [[0.002, hs + ht * 0.22, zt(0.16)], [0.004, hs + ht * 0.1, zt(0.38)], [0.004, hs + ht * 0.09, zt(0.62)], [0.001, hs + ht * 0.15, zt(0.83)]],
    ], { sub: 4, ep: 0.006, forme: (p) => [L(p[1], p[2]) + p[0], p[1], p[2]] }));
    bouchon(hs + ht * 1.02, zt(0.32), 0.03);
    assise(F, G, [[zS - 0.04, hs - 0.02, hs + 0.045, 0.065, 3.2], [zS + 0.06, hs - 0.045, hs + 0.016, 0.118, 3.6, 0.9], [0.28, hs - 0.05, hs + 0.004, 0.138, 3.8, 0.9], [0.44, hs - 0.045, hs + 0.016, 0.134, 3.8, 0.9], [zQ - 0.13, hs - 0.03, hs + 0.045, 0.12, 3.6, 0.9], [zQ - 0.05, hs - 0.005, hs + 0.05, 0.075, 3.2]]);
    F.de(NOIRMAT).coque([[zS + 0.1, hs - 0.1, hs - 0.03, 0.08, 3.2], [0.4, hs - 0.095, hs - 0.03, 0.11, 3.4], [zQ - 0.12, hs - 0.07, hs - 0.01, 0.1, 3.4], [zQ - 0.01, hs - 0.04, hs + 0.012, 0.055, 3]], { n: 16, sub: 3 });
    cacheLateral(F, NOIRMAT, hs - 0.01, 0.142, 0.13);
    // Bavette courte, feu rond, plaque sur support.
    F.de(PLASTIQUE).voile([[[-0.07, hs - 0.055, zQ - 0.16], [0, hs - 0.04, zQ - 0.16], [0.07, hs - 0.055, zQ - 0.16]], [[-0.066, hs - 0.065, zQ - 0.02], [0, hs - 0.05, zQ - 0.02], [0.066, hs - 0.065, zQ - 0.02]], [[-0.05, hs - 0.105, zQ + 0.07], [0, hs - 0.09, zQ + 0.075], [0.05, hs - 0.105, zQ + 0.07]]], { sub: 3 });
    F.de(NOIRMAT).tour([[-0.035, 0.022], [-0.01, 0.034], [0, 0.036]], { seg: 16, p: [0, hs - 0.012, zQ + 0.012], rot: [0, -Math.PI / 2, 0] });
    h.stop = [0, hs - 0.012, zQ + 0.014]; h.stopTaille = [0.056, 0.056, 0.012];
    supportPlaque(F, G, [0, hs - 0.07, zQ - 0.04], [0, hs - 0.16, zQ + 0.1]);
    // Amortisseur unique, déporté sur le flanc gauche.
    const a = new THREE.Vector3(-0.118, hs - 0.09, 0.27), b = new THREE.Vector3(-0.118, 0.4, 0.36), sp: P3[] = [];
    for (let i = 0; i <= 56; i++) { const t = i / 56, an = t * 7 * 2 * Math.PI, y = 0.12 + t * 0.62; sp.push([a.x + Math.cos(an) * 0.029, a.y + (b.y - a.y) * y, a.z + (b.z - a.z) * y + Math.sin(an) * 0.029]); }
    F.de(ALU).barre(a.toArray(), b.toArray(), 0.011, 0.011, 8).barre([a.x, a.y - 0.02, a.z + 0.005], [a.x, a.y - 0.13, a.z + 0.04], 0.019, 0.019, 10).de(C.ressort).tube(sp, 0.0052, { n: 5, sub: 1 });
  } else if (genre === "naked") {
    const mt = st === "mt", mt125 = id === "mono125", c125 = st === "125" && genre === "naked", elecN = vr.startsWith("elec"), ht = mt ? 0.19 : c125 ? (mt125 ? 0.165 : 0.17) : st === "125" || elecN ? 0.165 : 0.18,
      w = (c125 ? (mt125 ? 0.13 : 0.142) : 0.142 + 0.022 * Math.min(1, gros)) + (mt ? 0.006 : 0) - (vr === "elec-petite" ? 0.024 : vr === "elec" ? 0.012 : 0);
    // Réservoir sculpté : épaules à l'avant, creux de genoux, pointe sous la selle.
    const cuve: Section[] = asseoir(nezRond([
      [zt(-0.07), hs + ht * 0.42, hs + ht * 0.72, 0.035, 3], [zt(0.06), hs + 0.015, hs + ht * 0.96, w * 0.62, 3.2, 0.8, 0.72, 0.55], [zt(0.3), hs - 0.015, hs + ht, w * 0.98, 3.4, 0.78, 0.7, 0.6],
      [zt(0.56), hs - 0.02, hs + ht * 0.97, w, 3.2, 0.64, 0.74, 0.62], [zt(0.76), hs - 0.02, hs + ht * 0.8, w * 0.88, 3, 0.48, 0.8, 0.64], [zt(0.95), hs - 0.02, hs + ht * 0.48, w * 0.62, 3, 0.5, 0.8, 0.6], [zt(1.12), hs - 0.02, hs + ht * 0.16, w * 0.34, 3],
    ]), 0.075);
    F.de(C.corps).coque(cuve, { n: 28, sub: 5, facette: surNez(7, mt ? (u, v) => hv(v) > 0.86 && u < 0.72 ? NOIRMAT : null
      : vr === "elec" ? (u, v) => hv(v) > 0.86 && u < 0.75 ? NOIRMAT : hv(v) > -0.02 && hv(v) < 0.08 && u < 0.7 && u > 0.04 ? C.accent : null
      : vr === "elec-petite" ? (u, v) => dessus(v, 28) ? C.accent : hv(v) > 0.86 ? NOIRMAT : null
      : st === "125" ? (u, v) => hv(v) > 0.46 && hv(v) < 0.68 && u > 0.12 && u < 0.88 ? C.accent : null
      : st === "triple" || st === "roadster" ? (u, v) => dessus(v, 28) ? C.accent : null : undefined) });
    if (elecN) F.de(NOIRMAT).galet([0.085, 0.012, 0.12], [0, hs + ht + 0.002, zt(0.42)], [0, 0, 0], 0.01, 1).de(C.accent).galet([0.05, 0.008, 0.08], [0, hs + ht + 0.008, zt(0.42)], [0, 0, 0], 0.005, 1);
    else bouchon(hs + ht + 0.002, zt(0.36), 0.03);
    // Écopes : [abscisse le long du réservoir, hauteur, décollement du galbe], de l'arrière (noyé dans la tôle) vers l'avant.
    const L = galbe(cuve), sur = (l: [number, number, number][]) => l.map(([t, y, d]) => [d, hs + y, zt(t)] as P3), pose = (p: P3): P3 => [L(p[1], p[2]) + p[0], p[1], p[2]];
    if (mt || mt125) {
      // Prises d'air effilées qui prolongent l'épaule du réservoir jusqu'au bord du radiateur.
      const sc = mt125 ? 0.8 : 1, bord = [[-0.1, ht * 0.56, 0.018 * sc], [-0.14, ht * 0.24, 0.03 * sc], [-0.05, -0.055, 0.025 * sc]] as [number, number, number][];
      F.sym(() => {
        panneau(F, C.corps, [
          sur([[0.66, ht * 0.6, -0.006], [0.4, ht * 0.71, 0.001], [0.14, ht * 0.7, 0.008 * sc], bord[0]]),
          sur([[0.62, ht * 0.5, -0.006], [0.4, ht * 0.46, 0.008 * sc], [0.12, ht * 0.35, 0.018 * sc], bord[1]]),
          sur([[0.56, ht * 0.38, -0.006], [0.4, ht * 0.2, 0.004 * sc], [0.17, ht * 0.02, 0.014 * sc], bord[2]]),
        ], { sub: 4, forme: pose, bords: "hbf" });
        // Fond noir en retrait : l'ouverture se devine entre l'écope et le réservoir.
        F.de(NOIRMAT).voile(bord.map(([t, y, d]) => { const p = pose([d - 0.008, hs + y, zt(t + 0.05)]); return [p, [p[0] * 0.45, p[1], zt(0.06)]] as P3[]; }), { sub: 2, subV: 1 });
      });
    } else if (st !== "roadster") {
      // Joues de radiateur : courtes et étroites, elles naissent sous l'épaule du réservoir et couvrent la boîte à eau.
      const bas = elecN ? -0.012 : -0.085, d = elecN ? 0.004 : 0.012;
      F.sym(() => panneau(F, C.corps, [
        sur([[0.42, ht * 0.4, -0.006], [0.2, ht * 0.5, -0.002], [-0.02, ht * 0.46, 0.004]]),
        sur([[0.36, ht * 0.2, -0.004], [0.18, ht * 0.18, d], [-0.05, ht * 0.14, d + 0.006]]),
        sur([[0.24, bas * 0.5, d - 0.004], [0.13, bas, d], [0.0, bas - 0.01, d + 0.002]]),
      ], { sub: 4, forme: pose, bords: "hbf" }));
    }
    // Électriques : cache sombre derrière le treillis, à la place de la boîte à air.
    if (elecN) F.sym(() => F.de(NOIRMAT).voile([[[0.1, hs - 0.02, zt(0.1)], [0.108, hs - 0.03, zt(0.6)], [0.095, hs - 0.06, zt(1.05)]], [[0.105, hs - 0.2, zt(0.2)], [0.112, hs - 0.21, zt(0.6)], [0.1, hs - 0.18, zt(1.0)]]], { sub: 2 }));
    // Selle en deux niveaux et coque arrière relevée.
    const zp = mt ? 0.44 : c125 ? 0.4 : 0.46, hp = mt ? 0.05 : c125 ? 0.045 : 0.055;
    if (c125) {
      // Selle étroite et coupée court, queue relevée façon néo-sport.
      assise(F, G, [[zS - 0.05, hs - 0.02, hs + 0.05, 0.05, 3], [zS + 0.07, hs - 0.05, hs + 0.012, 0.105, 3.2, 0.8], [0.25, hs - 0.055, hs + 0.005, 0.125, 3.4, 0.8], [zp - 0.04, hs - 0.045, hs + 0.02, 0.11, 3.4, 0.8], [zp + 0.02, hs - 0.02, hs + hp, 0.095, 3.4, 0.8], [zp + 0.1, hs + 0.015, hs + hp + 0.02, 0.085, 3.4, 0.8], [zQ - 0.08, hQ - 0.07, hQ, 0.07, 3.2, 0.8], [zQ - 0.03, hQ - 0.045, hQ + 0.005, 0.038, 3]]);
    } else {
      assise(F, G, [[zS - 0.05, hs - 0.02, hs + 0.05, 0.055, 3], [zS + 0.07, hs - 0.05, hs + 0.012, 0.115, 3.2, 0.8], [0.27, hs - 0.06, hs, 0.145, 3.4, 0.8], [zp - 0.05, hs - 0.05, hs + 0.012, 0.135, 3.4, 0.8], [zp + 0.03, hs - 0.02, hs + hp, 0.115, 3.4, 0.8], [zp + 0.14, hs + 0.02, hs + hp + 0.022, 0.1, 3.4, 0.8], [zQ - 0.12, hQ - 0.08, hQ + 0.0, 0.08, 3.2, 0.8], [zQ - 0.05, hQ - 0.05, hQ + 0.005, 0.045, 3]]);
    }
    F.de(C.corps).coque([[zS + 0.1, hs - 0.12, hs - 0.05, c125 ? 0.085 : 0.1, 3.4, 0.7], [zp - 0.06, hs - 0.11, hs - 0.02, c125 ? 0.115 : 0.135, 3.6, 0.6, 1], [zp + 0.08, hs - 0.06, hs + hp * 0.75, c125 ? 0.105 : 0.12, 3.6, 0.55, 1], [zQ - 0.13, hQ - 0.13, hQ - 0.035, c125 ? 0.08 : 0.095, 3.6, 0.5, 1], [zQ - 0.03, hQ - 0.07, hQ - 0.01, 0.055, 3.4, 0.6], [zQ + 0.015, hQ - 0.035, hQ - 0.004, 0.026, 3]],
      { n: 20, sub: 4, facette: (u, v) => u < 0.3 && hv(v) < 0.4 ? NOIRMAT : (st === "triple" || c125) && hv(v) < -0.25 ? NOIRMAT : null });
    F.de(PLASTIQUE).coque([[zp - 0.1, hs - 0.15, hs - 0.09, 0.09, 4], [zQ - 0.2, hQ - 0.17, hQ - 0.1, 0.085, 4], [zQ - 0.04, hQ - 0.1, hQ - 0.06, 0.05, 4]], { n: 12, sub: 2 });
    if (vr === "street") F.de(C.corps).coque([[zp + 0.0, hs + 0.02, hs + hp + 0.01, 0.1, 3.2], [zp + 0.1, hs + 0.04, hs + hp + 0.05, 0.105, 3.2], [zQ - 0.1, hQ - 0.07, hQ + 0.018, 0.08, 3.2], [zQ - 0.03, hQ - 0.04, hQ + 0.012, 0.035, 3]], { n: 16, sub: 3 });
    supportPlaque(F, G, [0, hQ - 0.09, zQ - 0.1], [0, hQ - 0.18, zQ + 0.08]);
    if (st === "triple" || st === "125" || vr === "italien") {
      // Sabot moteur.
      F.de(st === "triple" && vr === "street" ? C.corps : NOIRMAT).coque([[zC - 0.27, 0.225, 0.25, 0.03, 2.6], [zC - 0.235, 0.19, 0.275, 0.085, 2.8, 0.6, 0.9, 0.45], [zC - 0.15, 0.158, 0.275, 0.122, 3.2, 0.55, 0.95, 0.45], [zC + 0.02, 0.145, 0.245, 0.135, 3.2, 0.55, 0.95, 0.45], [zC + 0.17, 0.158, 0.222, 0.105, 3, 0.55, 0.95, 0.45], [zC + 0.25, 0.18, 0.21, 0.04, 2.6]], { n: 16, sub: 3 });
    }
  } else if (genre === "sport") {
    const id = G.f.id, pt = vr === "petite" || id === "libellule_400", hyper = vr === "hyper", k = pt ? 0.92 : hyper ? 1.08 : id === "hobereau" ? 0.94 : 1, w = (0.17 + 0.01 * Math.min(1, gros)) * (pt ? 0.99 : 1), yN = 2 * rAv + (pt ? 0.155 : 0.16), zN = zAv - (hyper ? 0.1 : pt ? 0.06 : 0.07), ht = pt ? 0.145 : 0.18;
    const v4 = st === "v4", r1 = st === "r1", accent = C.accent;
    carenage(F, G, { w, yN, zN, k, haut: 0, bouche: VISAGES.has(id) ? 0 : id === "r1_cp4" ? 1.3 : id === "supersport600" ? 1.2 : id === "daytona" ? 0.75 : 1,
      flanc: v4 || r1 || vr === "compresseur" || id === "busard" || id === "colibri125" ? null : accent,
      sabot: v4 ? CARBONE : r1 || vr === "compresseur" || id === "libellule_400" ? NOIRMAT : hyper || st === "sportive" || id === "crecerelle250" ? accent : C.corps, plein: pt, fentes: id === "gypaete" ? 0 : v4 || hyper ? 2 : 1,
      filets: id === "ouragan" ? [[accent, [0.12, 0.05], [0.5, 0.36], 0.005], [accent, [0.95, 0.04], [0.86, 0.96], 0.006]]
        : id === "pelerin" ? [[BLANC, [0.84, 0.02], [0.84, 0.98], 0.006]]
        : id === "gypaete" ? [[accent, [0.2, 0.08], [0.66, 0.95], 0.011]]
        : id === "hobereau" ? [[accent, [0.72, 0.03], [0.76, 0.97], 0.014]]
        : id === "circaete" ? [[accent, [0.62, 0.03], [0.74, 0.97], 0.013]]
        : id === "martinet125" ? [[accent, [0.44, 0.03], [0.44, 0.97], 0.034], [ROUGE_COURSE, [0.62, 0.03], [0.62, 0.97], 0.012]]
        : id === "crecerelle250" ? [[accent, [0.2, 0.05], [0.66, 0.95], 0.045], [ROUGE_COURSE, [0.36, 0.05], [0.8, 0.95], 0.009]]
        : id === "colibri125" ? [[BLANC, [0.86, 0.03], [0.86, 0.97], 0.006]]
        : id === "aspic" ? [[accent, [0.1, 0.12], [0.2, 0.95], 0.006], [accent, [0.93, 0.03], [0.9, 0.97], 0.012]] : [] });
    // Optiques acérées enveloppant le nez, signatures distinctes par sportive.
    const ptN = (x: number, y: number, d = 0): P3 => {
      // Surface avant réelle du nez (coque e=4.2..4.6) : légèrement reculée vers l'extérieur et sur le haut du front.
      const ax = Math.abs(x), u = Math.max(0, Math.min(1, (ax - 0.040 * k) / (0.115 * k)));
      return [x, y, zN - 0.026 + u * 0.058 + u * u * 0.026 + Math.max(0, y - yN) * 0.42 - d];
    };
    const bandeau = (pts: [number, number][][], mat: Matiere, d: number) => F.de(mat).voile(pts.map((l) => l.map(([x, y]) => ptN(x, y, d))), { sub: 3, subV: 2 });
    if (id === "sportive") {
      // Fauvette 1000 RR (S 1000 RR) : optiques asymétriques, gros oeil gauche et fente droite, sourcils LED.
      for (const sgn of [1, -1]) {
        const gd = sgn > 0;
        bandeau([
          [[sgn * 0.044 * k, yN + (gd ? 0.012 : 0.002) * k], [sgn * 0.094 * k, yN + (gd ? 0.036 : 0.020) * k], [sgn * (gd ? 0.148 : 0.106) * k, yN + (gd ? 0.056 : 0.032) * k]],
          [[sgn * 0.042 * k, yN + (gd ? -0.046 : -0.032) * k], [sgn * 0.094 * k, yN + (gd ? -0.024 : -0.016) * k], [sgn * (gd ? 0.146 : 0.104) * k, yN + (gd ? 0.014 : 0.010) * k]],
        ], NOIRBRILLANT, 0.015);
        bandeau([
          [[sgn * 0.054 * k, yN + (gd ? 0.000 : -0.004) * k], [sgn * 0.096 * k, yN + (gd ? 0.020 : 0.010) * k], [sgn * (gd ? 0.136 : 0.094) * k, yN + (gd ? 0.040 : 0.026) * k]],
          [[sgn * 0.054 * k, yN + (gd ? -0.034 : -0.024) * k], [sgn * 0.096 * k, yN + (gd ? -0.014 : -0.010) * k], [sgn * (gd ? 0.134 : 0.092) * k, yN + (gd ? 0.016 : 0.010) * k]],
        ], LENTILLE, 0.020);
        bandeau([
          [[sgn * 0.044 * k, yN + (gd ? 0.010 : 0.000) * k], [sgn * 0.094 * k, yN + (gd ? 0.033 : 0.017) * k], [sgn * (gd ? 0.146 : 0.104) * k, yN + (gd ? 0.052 : 0.028) * k]],
          [[sgn * 0.044 * k, yN + (gd ? 0.002 : -0.004) * k], [sgn * 0.094 * k, yN + (gd ? 0.025 : 0.012) * k], [sgn * (gd ? 0.146 : 0.104) * k, yN + (gd ? 0.044 : 0.022) * k]],
        ], BLANC_LED, 0.025);
      }
    } else if (VISAGES.has(id)) visage(F, id, (pts, m, d) => bandeau(pts.map((l) => l.map(([x, y]) => [x * k, yN + y * k])), m, d));
    else F.sym(() => {
      if (vr === "petite") {
        // Sportive 250 : double optique rond logé dans un masque sombre, sourcils LED.
        bandeau([
          [[0.030 * k, yN + 0.050 * k], [0.078 * k, yN + 0.055 * k], [0.126 * k, yN + 0.036 * k]],
          [[0.030 * k, yN - 0.055 * k], [0.078 * k, yN - 0.062 * k], [0.126 * k, yN - 0.040 * k]],
        ], NOIRBRILLANT, 0.016);
        const c0 = ptN(0.066 * k, yN - 0.004 * k, 0.012);
        F.de(NOIRBRILLANT).bille(0.044 * k, [c0[0], c0[1], c0[2] - 0.004], [1.18, 0.86, 0.5], [0, 0.15, 0.05], 12);
        F.de(LENTILLE).bille(0.034 * k, [c0[0], c0[1], c0[2] - 0.016], [1.1, 0.8, 0.45], [0, 0.15, 0.05], 12);
        F.de(BLANC_LED).galet([0.052 * k, 0.008, 0.008], [c0[0] + 0.008, c0[1] + 0.03, c0[2] - 0.02], [0, 0.15, 0.25], 0.003, 1);
      } else if (vr === "trois") {
        // Sirocco 675 : doubles phares cat-eye effilés encadrant la bouche ram-air centrale.
        bandeau([
          [[0.042 * k, yN + 0.010 * k], [0.090 * k, yN + 0.042 * k], [0.146 * k, yN + 0.062 * k]],
          [[0.040 * k, yN - 0.042 * k], [0.096 * k, yN - 0.014 * k], [0.142 * k, yN + 0.024 * k]],
        ], NOIRBRILLANT, 0.015);
        bandeau([
          [[0.050 * k, yN + 0.000 * k], [0.094 * k, yN + 0.028 * k], [0.136 * k, yN + 0.046 * k]],
          [[0.050 * k, yN - 0.032 * k], [0.096 * k, yN - 0.006 * k], [0.134 * k, yN + 0.024 * k]],
        ], LENTILLE, 0.020);
        bandeau([
          [[0.044 * k, yN + 0.012 * k], [0.092 * k, yN + 0.040 * k], [0.145 * k, yN + 0.060 * k]],
          [[0.044 * k, yN + 0.004 * k], [0.092 * k, yN + 0.032 * k], [0.145 * k, yN + 0.052 * k]],
        ], BLANC_LED, 0.025);
      } else if (v4) {
        // Corsa V4 : sourcils LED fins horizontaux + logements noirs profonds dessous.
        bandeau([
          [[0.042 * k, yN + 0.020 * k], [0.095 * k, yN + 0.028 * k], [0.146 * k, yN + 0.038 * k]],
          [[0.040 * k, yN - 0.038 * k], [0.095 * k, yN - 0.026 * k], [0.144 * k, yN - 0.006 * k]],
        ], NOIRBRILLANT, 0.015);
        bandeau([
          [[0.052 * k, yN + 0.002 * k], [0.096 * k, yN + 0.010 * k], [0.136 * k, yN + 0.020 * k]],
          [[0.052 * k, yN - 0.022 * k], [0.096 * k, yN - 0.012 * k], [0.136 * k, yN + 0.002 * k]],
        ], LENTILLE, 0.020);
        bandeau([
          [[0.042 * k, yN + 0.019 * k], [0.095 * k, yN + 0.027 * k], [0.146 * k, yN + 0.036 * k]],
          [[0.042 * k, yN + 0.010 * k], [0.095 * k, yN + 0.018 * k], [0.146 * k, yN + 0.027 * k]],
        ], BLANC_LED, 0.025);
      } else if (r1) {
        // R1 CP4 : fins sourcils DRL hauts + petits projecteurs ronds sous les joues.
        bandeau([
          [[0.048 * k, yN + 0.022 * k], [0.098 * k, yN + 0.040 * k], [0.142 * k, yN + 0.050 * k]],
          [[0.048 * k, yN + 0.010 * k], [0.098 * k, yN + 0.028 * k], [0.142 * k, yN + 0.038 * k]],
        ], BLANC_LED, 0.023);
        const pp = ptN(0.088 * k, yN - 0.038 * k, 0.022);
        F.de(NOIRBRILLANT).bille(0.026 * k, [pp[0], pp[1], pp[2] + 0.008], [1, 1, 0.55], [0, -0.5, 0], 10);
        F.de(LENTILLE).bille(0.019 * k, pp, [1, 1, 0.5], [0, -0.5, 0], 10);
      } else {
        // Autres sportives : doubles optiques effilées anguleuses avec lentilles lumineuses et DRL.
        bandeau([
          [[0.042 * k, yN + 0.014 * k], [0.092 * k, yN + 0.036 * k], [0.144 * k, yN + 0.052 * k]],
          [[0.040 * k, yN - 0.038 * k], [0.094 * k, yN - 0.018 * k], [0.142 * k, yN + 0.016 * k]],
        ], NOIRBRILLANT, 0.015);
        bandeau([
          [[0.050 * k, yN + 0.002 * k], [0.094 * k, yN + 0.020 * k], [0.134 * k, yN + 0.036 * k]],
          [[0.050 * k, yN - 0.028 * k], [0.094 * k, yN - 0.008 * k], [0.134 * k, yN + 0.016 * k]],
        ], LENTILLE, 0.020);
        bandeau([
          [[0.042 * k, yN - 0.026 * k], [0.094 * k, yN - 0.008 * k], [0.140 * k, yN + 0.022 * k]],
          [[0.042 * k, yN - 0.034 * k], [0.094 * k, yN - 0.016 * k], [0.140 * k, yN + 0.014 * k]],
        ], BLANC_LED, 0.025);
      }
    });
    // Bulle double-courbure haute qui couvre le bloc compteur + masque noir céramique court (ne masque pas l'écran en vue casque).
    const zb = zN + 0.025, yb = yN + 0.068 * k, hb = (hyper ? 0.29 : G.deuxTemps ? 0.23 : pt ? 0.29 : 0.235) * k, lb = G.deuxTemps ? 0.27 : pt ? 0.36 : hyper ? 0.42 : 0.33;
    F.de(NOIRBRILLANT).voile([
      [[-0.088 * k, yb - 0.015, zb + 0.015], [0, yb + 0.010, zb - 0.005], [0.088 * k, yb - 0.015, zb + 0.015]],
      [[-0.100 * k, yb + hb * 0.22, zb + 0.085], [0, yb + hb * 0.28, zb + 0.068], [0.100 * k, yb + hb * 0.22, zb + 0.085]],
    ], { sub: 4 });
    V.de(pt ? VITRE : VITRE_FUMEE).voile([
      [[-0.090 * k, yb - 0.005, zb + 0.008], [0, yb + 0.020, zb - 0.012], [0.090 * k, yb - 0.005, zb + 0.008]],
      [[-0.135 * k, yb + hb * 0.56, zb + lb * 0.46], [0, yb + hb * 0.80, zb + lb * 0.38], [0.135 * k, yb + hb * 0.56, zb + lb * 0.46]],
      [[-0.118 * k, yb + hb * 0.84, zb + lb], [0, yb + hb * 1.04, zb + lb * 0.94], [0.118 * k, yb + hb * 0.84, zb + lb]],
    ], { sub: 5 });
    // Rétroviseurs à clignotant intégré.
    F.sym(() => {
      const a: P3 = [w * 0.68, yN + 0.105 * k, zAv + 0.20], b: P3 = [w + 0.11, yN + 0.20 * k, zAv + 0.25];
      F.de(PLASTIQUE).tube([a, [w * 0.96, yN + 0.18 * k, zAv + 0.22], b], [0.012, 0.009, 0.008], { n: 6, sub: 3 });
      F.de(C.corps).bille(0.06, [b[0] + 0.03, b[1] + 0.005, b[2]], [1, 0.52, 0.36], glace(0).rot(0.1), 12).de(MIROIR).bille(0.052, glace(0).devant([b[0] + 0.03, b[1] + 0.005, b[2]], 0.017), [1, 0.48, 0.1], glace(0).rot(0.1), 10);
      F.de(ORANGE).galet([0.04, 0.008, 0.008], [b[0] + 0.035, b[1] + 0.002, b[2] - 0.022], [0, 0.15, 0.1], 0.003, 1);
    });
    // Ailerons courts, seulement sur celles qui en portent : un plan mat de quelques centimètres, deux étagés sur le V4.
    if (id === "pelerin") F.sym(() => conduit(F, C.corps, w, yN + 0.0, zAv + 0.19, 0.1, 3));
    else if (id === "aspic") F.sym(() => conduit(F, C.corps, w, yN - 0.03, zAv + 0.21, 0.062, 2));
    else if (v4 || vr === "compresseur" || id === "sportive") F.sym(() => {
      aileron(F, NOIRMAT, [w * 0.86, yN - 0.02, zAv + 0.2], [w + 0.05, yN - 0.034, zAv + 0.225], 0.085);
      if (v4) aileron(F, NOIRMAT, [w * 0.86, yN - 0.075, zAv + 0.215], [w + 0.046, yN - 0.088, zAv + 0.24], 0.075);
    });
    // Réservoir bossu pour se coucher dessus.
    F.de(C.corps).coque(asseoir(nezRond([
      [zt(-0.05), hs + ht * 0.2, hs + ht * 0.62, 0.05, 3], [zt(0.12), hs - 0.01, hs + ht * 0.86, w * 0.62, 3.2, 0.9, 0.7, 0.55], [zt(0.38), hs - 0.03, hs + ht * 0.98, w * 0.86, 3.4, 0.8, 0.68, 0.6],
      [zt(0.62), hs - 0.03, hs + ht, w * 0.9, 3.2, 0.6, 0.72, 0.62], [zt(0.82), hs - 0.03, hs + ht * 0.82, w * 0.78, 3, 0.42, 0.8, 0.66], [zt(0.98), hs - 0.03, hs + ht * 0.44, w * 0.56, 3, 0.45, 0.8, 0.6], [zt(1.12), hs - 0.03, hs + ht * 0.12, w * 0.3, 3],
    ]), 0.05), { n: 28, sub: 5, facette: surNez(7, v4 || vr === "compresseur" ? undefined : (u, v) => dessus(v, 28) ? accent : null) });
    bouchon(hs + ht * 0.97, zt(0.42), 0.05);
    // Selle fine, dosseret relevé et effilé ; sur la petite sportive, selle biplace étagée.
    const zp = pt ? 0.32 : 0.47;
    if (pt) {
      assise(F, G, [[zS - 0.04, hs - 0.02, hs + 0.045, 0.055, 3], [zS + 0.08, hs - 0.045, hs + 0.01, 0.12, 3.2, 0.8], [0.22, hs - 0.05, hs + 0.005, 0.135, 3.4, 0.8], [zp, hs - 0.04, hs + 0.02, 0.12, 3.4, 0.8]]);
      assise(F, G, [[0.295, hs + 0.025, hs + 0.085, 0.065, 3.2], [0.345, hs + 0.045, hs + 0.115, 0.105, 3.4, 0.9], [0.435, hs + 0.055, hs + 0.12, 0.10, 3.4, 0.9], [0.49, hs + 0.075, hs + 0.105, 0.07, 3.2]]);
    } else assise(F, G, [[zS - 0.04, hs - 0.02, hs + 0.045, 0.055, 3], [zS + 0.08, hs - 0.045, hs + 0.01, 0.12, 3.2, 0.8], [0.3, hs - 0.05, hs + 0.0, 0.145, 3.4, 0.8], [zp - 0.03, hs - 0.04, hs + 0.02, 0.13, 3.4, 0.8], [zp + 0.02, hs - 0.02, hs + 0.05, 0.1, 3.2]]);
    const hC = pt ? 0.055 : 0.085;
    F.de(C.corps).coque([[zS + 0.12, hs - 0.11, hs - 0.04, 0.1, 3.4, 0.7], [zp - 0.05, hs - 0.1, hs - 0.0, 0.14, 3.6, 0.6, 1], [zp + 0.06, hs - 0.04, hs + hC, 0.125, 3.6, 0.55, 0.85], [zQ - 0.16, hQ - 0.15, hQ - 0.0, 0.1, 3.6, 0.5, 0.8], [zQ - 0.04, hQ - 0.085, hQ + 0.0, 0.06, 3.4, 0.6, 0.8], [zQ + 0.02, hQ - 0.04, hQ - 0.005, 0.025, 3]],
      { n: 24, sub: 4, facette: (u, v) => u < 0.25 && hv(v) < 0.4 ? NOIRMAT : u > 0.5 && u < 0.72 && hv(v) > -0.3 && hv(v) < -0.05 ? NOIRMAT : hv(v) > 0.9 && u > 0.42 && u < 0.78 ? G.C.selle : hv(v) < -0.5 && u > 0.3 ? (v4 ? CARBONE : accent) : null });
    if (id === "busard") {
      // Busard 1340 R (Hayabusa) : longue bosse de selle passager lisse et peinte, flancs pleins.
      F.de(C.corps).coque([[zp - 0.02, hs - 0.02, hs + 0.075, 0.118, 3.2, 0.85], [zp + 0.08, hs + 0.005, hs + 0.15, 0.125, 3.4, 0.7, 0.88], [zQ - 0.15, hQ - 0.035, hQ + 0.025, 0.108, 3.4, 0.72, 0.82], [zQ - 0.04, hQ - 0.065, hQ - 0.005, 0.058, 3.2, 0.8], [zQ + 0.02, hQ - 0.04, hQ - 0.012, 0.022, 3]], { n: 22, sub: 4 });
      F.sym(() => F.de(C.accent).voile([[[0.126, hs + 0.04, zp + 0.01], [0.13, hs + 0.085, zp + 0.12], [0.113, hQ - 0.04, zQ - 0.13]], [[0.127, hs + 0.02, zp + 0.02], [0.131, hs + 0.062, zp + 0.13], [0.114, hQ - 0.062, zQ - 0.13]]], { sub: 3 }));
    }
    supportPlaque(F, G, [0, hQ - 0.09, zQ - 0.12], [0, hQ - 0.19, zQ + 0.07]);
    h.stopTaille = [0.07, 0.02, 0.02];
  } else if (genre === "retro" || genre === "scrambler") {
    const ht = 0.17, w = 0.132 + 0.02 * Math.min(1, gros), scr = genre === "scrambler";
    // Réservoir goutte d'eau, grippe-genoux et filets propres à chaque classique.
    const tankFac = (u: number, v: number) => {
      const h = hv(v);
      if (id !== "alouette350" && u > 0.52 && u < 0.8 && Math.abs(h) < 0.42) return GOMME;
      if (id === "hirondelle") return ((h > 0.56 && h < 0.62) || (h > 0.70 && h < 0.75)) && u > 0.08 && u < 0.92 ? C.accent : null;
      if (id === "mono500") return dessus(v, 32) && u > 0.04 && u < 0.94 ? C.accent : null; // bande de course sur le dessus
      if (id === "alouette350") return null;
      if (id === "bonneville") return (h > 0.5 && h < 0.68 || Math.abs(h) < 0.1 && u > 0.35 && u < 0.65) && u > 0.08 && u < 0.92 ? C.accent : (u > 0.5 && u < 0.62 && h > 0.05 && h < 0.3 ? NOIRMAT : null);
      if (id === "fleetway") return h > 0.2 && h < 0.27 && u > 0.1 && u < 0.5 || h > 0.78 && u > 0.05 && u < 0.95 ? C.accent : null; // dessus noir et filet bas
      if (id === "brightway") return dessus(v, 28) && u > 0.04 && u < 0.94 ? C.accent : null; // bande de course
      if (scr) return h > 0.52 && h < 0.66 && u > 0.08 && u < 0.92 ? C.accent : null;
      return h > 0.5 && h < 0.72 && u > 0.08 && u < 0.92 ? C.accent : null;
    };
    // Réservoir long et profond de la classique TT, posé sur le moteur ; goutte plus courte ailleurs.
    if (id === "mono500") F.de(C.corps).coque(asseoir(nezRond([
      [zt(-0.06), hs + 0.0456, hs + 0.137, 0.045, 2.8], [zt(0.06), hs - 0.005, hs + 0.166, 0.105, 3, 0.85, 0.85, 0.55], [zt(0.3), hs - 0.03, hs + 0.178, 0.142, 3.1, 0.85, 0.8, 0.55],
      [zt(0.58), hs - 0.035, hs + 0.166, 0.142, 3.1, 0.8, 0.8, 0.55], [zt(0.84), hs - 0.035, hs + 0.129, 0.112, 3, 0.75, 0.82, 0.55], [zt(1.06), hs - 0.03, hs + 0.0789, 0.082, 3], [zt(1.16), hs - 0.015, hs + 0.0415, 0.045, 2.8],
    ]), 0.085), { n: 32, sub: 5, facette: surNez(7, tankFac) });
    else if (id === "alouette350") {
      // Réservoir rond et ventru à fond presque plat, protège-genou triangulaire nervuré à l'arrière.
      const cuve: Section[] = asseoir(nezRond([
        [zt(-0.05), hs + 0.0622, hs + 0.124, 0.05, 2.6], [zt(0.03), hs + 0.0166, hs + 0.162, 0.108, 2.9, 0.85, 0.85, 0.5], [zt(0.24), hs - 0.01, hs + 0.184, 0.142, 2.9, 0.84, 0.8, 0.5],
        [zt(0.52), hs - 0.02, hs + 0.181, 0.147, 3, 0.84, 0.8, 0.5], [zt(0.8), hs - 0.02, hs + 0.156, 0.134, 3, 0.84, 0.82, 0.5], [zt(1.02), hs - 0.012, hs + 0.106, 0.106, 3, 0.84, 0.85, 0.5], [zt(1.12), hs + 0.0, hs + 0.0647, 0.07, 2.8],
      ]), 0.085);
      F.de(C.corps).coque(cuve, { n: 32, sub: 6 });
      const L = galbe(cuve), forme = (p: P3): P3 => [L(p[1], p[2]) + p[0], p[1], p[2]];
      F.sym(() => {
        panneau(F, GOMME, [[[0.003, hs + 0.073, zt(0.93)], [0.003, hs + 0.0764, zt(0.99)]], [[0.004, hs + 0.0415, zt(0.76)], [0.003, hs + 0.0415, zt(1.0)]], [[0.003, hs + 0.00996, zt(0.58)], [0.002, hs + 0.01, zt(1.0)]]], { sub: 4, ep: 0.007, forme });
        F.de(GOMME); for (let i = 1; i < 6; i++) { const y = hs + 0.00996 + i * 0.0105, a = 0.6 + i * 0.056; F.tube([0, 0.5, 1].map((t) => forme([0.0045, y, zt(a + (0.985 - a) * t)])), 0.0022, { n: 5, sub: 2 }); }
      });
    }
    else F.de(C.corps).coque(asseoir(nezRond([
      [zt(-0.02), hs + 0.07, hs + ht * 0.8, 0.04, 2.6], [zt(0.1), hs + 0.025, hs + ht * 0.98, w * 0.74, 2.8, 0.85, 0.85, 0.55], [zt(0.32), hs + 0.01, hs + ht * 1.04, w, 2.8, 0.85, 0.82, 0.55],
      [zt(0.58), hs + 0.01, hs + ht * 0.98, w * 0.96, 2.8, 0.8, 0.82, 0.55], [zt(0.82), hs + 0.01, hs + ht * 0.8, w * 0.76, 2.8, 0.75, 0.85, 0.55], [zt(1.0), hs + 0.015, hs + ht * 0.5, w * 0.5, 2.8], [zt(1.08), hs + 0.02, hs + ht * 0.3, w * 0.22, 2.6],
    ]), 0.09), { n: 28, sub: 5, facette: surNez(7, tankFac) });
    F.de(CHROME).tour([[0, 0.034], [0.012, 0.034], [0.02, 0.022], [0.02, 0]], { seg: 16, p: [0.03, hs + ht * 1.03, zt(0.3)], rot: [0, 0, Math.PI / 2] });
    if (vr === "cafe") {
      // Selle monoplace et dosseret arrondi couleur caisse.
      assise(F, G, [[zS - 0.04, hs - 0.03, hs + 0.03, 0.07, 3.4], [zS + 0.06, hs - 0.05, hs + 0.012, 0.12, 3.6, 0.9], [0.3, hs - 0.055, hs, 0.135, 3.8, 0.9], [0.44, hs - 0.05, hs + 0.02, 0.13, 3.8, 0.9], [0.5, hs - 0.03, hs + 0.05, 0.1, 3.4]]);
      F.de(C.corps).coque([[0.4, hs - 0.07, hs - 0.02, 0.11, 3], [0.5, hs - 0.075, hs + 0.1, 0.128, 3, 0.8, 0.8], [0.62, hs - 0.065, hs + 0.13, 0.12, 3, 0.8, 0.75], [0.74, hs - 0.03, hs + 0.105, 0.085, 2.8], [0.79, hs + 0.0, hs + 0.075, 0.035, 2.6]], { n: 24, sub: 4, facette: (u, v) => Math.abs(v - 0.25) < 1.5 / 24 ? C.accent : null });
      h.stop = [0, hs + 0.04, 0.795]; h.stopTaille = [0.05, 0.05, 0.012];
      cacheLateral(F, C.corps, hs, 0.145);
      supportPlaque(F, G, [0, hs - 0.03, 0.72], [0, hs - 0.14, zAr + 0.27], true);
    } else {
    // Selle plate à bourrelet ; sur la classique anglaise, selle pilote + coussin passager surélevé et arceau.
      const zf = zQ - (scr ? 0.2 : 0.1);
      if (id === "hirondelle") {
        assise(F, G, [[zS - 0.04, hs - 0.03, hs + 0.035, 0.07, 3.4], [zS + 0.05, hs - 0.05, hs + 0.015, 0.125, 3.6, 0.9], [0.24, hs - 0.05, hs + 0.02, 0.14, 3.8, 0.9], [0.34, hs - 0.03, hs + 0.04, 0.13, 3.6, 0.9]]);
        assise(F, G, [[0.38, hs - 0.01, hs + 0.05, 0.075, 3.4], [0.43, hs + 0.005, hs + 0.07, 0.125, 3.6, 0.9], [0.56, hs + 0.02, hs + 0.075, 0.115, 3.6, 0.9], [0.63, hs + 0.03, hs + 0.06, 0.07, 3.2]]);
        // Platines de selle : le siège du pilote et le pouf reposent sur la boucle du cadre.
        F.de(NOIRMAT).coque([[zS + 0.02, hs - 0.12, hs - 0.02, 0.06, 3], [0.3, hs - 0.12, hs - 0.02, 0.09, 3.2], [0.62, hs - 0.09, hs + 0.035, 0.08, 3.2], [0.66, hs - 0.07, hs + 0.02, 0.05, 3]], { n: 16, sub: 2 });
        // Arceau passager chromé et pare-jupe latéral gauche de la tradition indienne.
        F.de(CHROME).sym(() => F.tube([[0.135, hs - 0.02, 0.46], [0.155, hs + 0.04, 0.52], [0.15, hs + 0.075, 0.63], [0.09, hs + 0.065, 0.74]], 0.011, { n: 6, sub: 3, bouts: false }));
        F.de(CHROME).tube([[-0.16, hs - 0.02, 0.42], [-0.172, hs - 0.12, 0.46], [-0.172, 0.46, 0.52], [-0.16, 0.35, 0.48]], 0.008, { n: 6, sub: 3 });
        for (const dz of [-0.04, 0.04]) F.de(CHROME).barre([-0.17, hs - 0.06, 0.48 + dz], [-0.168, 0.38, 0.51 + dz], 0.005, 0.005, 5);
      } else if (id === "mono500") {
        // Selle monoplace et capot de dosseret couleur caisse, bas et allongé, souligné d'un filet doré.
        assise(F, G, [[zS - 0.02, hs - 0.03, hs + 0.03, 0.075, 3.4], [zS + 0.07, hs - 0.05, hs + 0.012, 0.125, 3.6, 0.9], [0.3, hs - 0.055, hs + 0.004, 0.14, 3.8, 0.9], [0.43, hs - 0.05, hs + 0.022, 0.135, 3.8, 0.9], [0.49, hs - 0.03, hs + 0.055, 0.105, 3.4]]);
        F.de(C.corps).coque([[0.41, hs - 0.06, hs - 0.02, 0.12, 3.2], [0.49, hs - 0.062, hs + 0.075, 0.134, 3.2, 0.8, 0.8], [0.6, hs - 0.055, hs + 0.1, 0.126, 3.2, 0.8, 0.78], [0.71, hs - 0.035, hs + 0.085, 0.1, 3], [0.77, hs - 0.005, hs + 0.055, 0.05, 2.8]],
          { n: 32, sub: 4, facette: (_u, v) => dessus(v, 32) ? C.accent : null });
      } else if (id === "alouette350") {
        // Selle longue et fine, nervurée en travers, à peine relevée pour le passager.
        assise(F, G, [[zS - 0.01, hs - 0.03, hs + 0.068, 0.085, 3.2], [zS + 0.08, hs - 0.05, hs + 0.028, 0.128, 3.6, 0.9], [0.28, hs - 0.05, hs + 0.006, 0.142, 3.8, 0.9], [0.42, hs - 0.042, hs + 0.022, 0.138, 3.8, 0.9], [0.5, hs - 0.03, hs + 0.05, 0.128, 3.6, 0.9], [0.66, hs - 0.015, hs + 0.055, 0.12, 3.6, 0.9], [0.74, hs + 0.005, hs + 0.045, 0.07, 3.2]]);
        F.de(matiere(0x101012, 0.8));
        for (const [z, y, w] of [[0.21, 0.013, 0.118], [0.245, 0.0095, 0.121], [0.28, 0.0072, 0.123], [0.315, 0.009, 0.122], [0.35, 0.013, 0.121], [0.385, 0.0175, 0.12]] as P3[]) F.tube([[-w * 0.8, hs + y - 0.006, z], [0, hs + y, z], [w * 0.8, hs + y - 0.006, z]], 0.003, { n: 5, sub: 3 });
        F.de(NOIRMAT).coque([[zS + 0.04, hs - 0.09, hs - 0.03, 0.08, 3.2], [0.4, hs - 0.085, hs - 0.03, 0.115, 3.4], [0.66, hs - 0.06, hs - 0.005, 0.1, 3.4], [0.75, hs - 0.04, hs + 0.01, 0.05, 3]], { n: 16, sub: 3 });
      } else {
        assise(F, G, [[zS - 0.04, hs - 0.03, hs + 0.03, 0.07, 3.4], [zS + 0.05, hs - 0.05, hs + 0.012, 0.125, 3.6, 0.9], [0.3, hs - 0.055, hs + 0.005, 0.14, 3.8, 0.9], [0.5, hs - 0.05, hs + 0.02, 0.135, 3.8, 0.9], [zf - 0.08, hs - 0.04, hs + 0.035, 0.125, 3.6, 0.9], [zf, hs - 0.02, hs + 0.04, 0.07, 3]]);
      }
      // Caches latéraux.
      if (id === "alouette350") F.sym(() => {
        // Caches latéraux en boîte, cernés d'un jonc plus clair.
        const boite = (m: number): [number, number][] => [[0.035 + m, hs - 0.07 - m], [0.335 - m, hs - 0.08 - m], [0.33 - m, hs - 0.16], [0.28 - m, hs - 0.225 + m], [0.1 + m, hs - 0.235 + m], [0.045 + m, hs - 0.18]];
        F.de(matiere(0x4a4c51, 0.4, 0.6)).plaque(boite(0), 0.138, 0.03, 0.008, true).de(NOIRBRILLANT).plaque(boite(0.012), 0.145, 0.03, 0.006, true);
      });
      if (id === "alouette350") {
        // Admission, boîte à air et bobine : l'espace entre le cylindre et les caches est plein, comme sur la vraie machine.
        F.de(NOIRMAT).galet([0.2, 0.2, 0.16], [0, hs - 0.17, 0.12], [0.1, 0, 0], 0.03, 2).tube([[0, yC + 0.21, zC + 0.05], [0.01, yC + 0.25, zC + 0.12], [0.01, hs - 0.19, 0.06]], 0.03, { n: 10, sub: 3 });
        F.de(matiere(0x9a9ea5, 0.35, 0.8)).tour([[-0.035, 0.026], [0.035, 0.026], [0.042, 0.018]], { seg: 14, p: [0.03, yC + 0.255, zC + 0.12] });
        F.de(NOIRMAT).galet([0.12, 0.05, 0.16], [0, hs - 0.045, zC + 0.02], [0.05, 0, 0], 0.015, 1);
      }
      else cacheLateral(F, scr ? ALU : C.corps, hs, 0.145);
      if (id === "mono500") {
        // Arrière court : feu rond dans le dosseret, plaque relevée juste dessous, pas de garde-boue chromé.
        F.de(NOIRMAT).tour([[-0.03, 0.03], [0, 0.036]], { seg: 16, p: [0, hs + 0.028, 0.772], rot: [0, -Math.PI / 2, 0] });
        h.stop = [0, hs + 0.028, 0.778]; h.stopTaille = [0.056, 0.056, 0.014];
        supportPlaque(F, G, [0, hs - 0.05, 0.68], [0, hs - 0.13, 0.86], true);
        return h;
      }
      if (scr || id === "alouette350") {
        if (scr) F.de(ALU).galet([0.26, 0.012, 0.36], [0, 0.185, zC], [0, 0, 0], 0.006, 1).galet([0.24, 0.012, 0.14], [0, 0.23, zC - 0.22], [0.75, 0, 0], 0.006, 1); // sabot
        // Feu rond au bout de la boucle de cadre, juste derrière la selle ; garde-boue court, plaque sur sa bavette.
        gardeBoueArriere(F, G, scr ? ALU : NOIRMAT, scr ? 0.5 : 0.75, -0.42, 0.05, 0.02);
        const y = hs - 0.045, z = zAr + 0.165;
        F.de(NOIRMAT).galet([0.13, 0.035, 0.09], [0, y + 0.004, z - 0.06], [0, 0, 0], 0.012, 1);
        F.de(scr ? CHROME : NOIRBRILLANT).tour([[-0.05, 0.022], [-0.02, 0.038], [0.0, 0.04]], { seg: 16, p: [0, y, z], rot: [0, -Math.PI / 2, 0] });
        h.stop = [0, y, z + 0.003]; h.stopTaille = [0.062, 0.062, 0.012];
        supportPlaque(F, G, [0, y - 0.02, z - 0.05], [0, y - 0.12, z + 0.09], true);
        return h;
      }
      const pt = gardeBoueArriere(F, G, genre === "retro" ? CHROME : C.corps, 0.75, -1.25, 0.05, 0.02);
      const a = -1.05, p = pt(a, 0.012);
      // Feu rond et plaque sur le garde-boue.
      F.de(CHROME).tour([[-0.05, 0.02], [-0.02, 0.036], [0.0, 0.038]], { seg: 14, p: [0, p[1] + 0.02, p[2] + 0.01], rot: [0, -Math.PI / 2, 0] });
      h.stop = [0, p[1] + 0.02, p[2] + 0.012]; h.stopTaille = [id === "hirondelle" ? 0.052 : 0.06, id === "hirondelle" ? 0.052 : 0.06, 0.012];
      const q = pt(a - 0.24, 0.012);
      F.de(NOIRMAT).sym(() => F.barre([0.03, p[1] - 0.005, p[2] - 0.012], [0.03, q[1] + 0.03, q[2] - 0.004], 0.008, 0.008, 6)); // pattes de plaque
      F.de(BLANC).boite([0.185, 0.118, 0.004], [0, q[1], q[2] + 0.004], [-0.2, 0, 0]).de(matiere(0x15161a, 0.6)).boite([0.14, 0.04, 0.002], [0, q[1], q[2] + 0.0075], [-0.2, 0, 0]).de(NOIRMAT).galet([0.2, 0.132, 0.008], [0, q[1], q[2]], [-0.2, 0, 0], 0.004, 1);
      F.sym(() => clignotant(F, [0.07, p[1] + 0.03, p[2] - 0.06], [0.15, p[1] + 0.035, p[2] - 0.06], true));
    }
  } else if (genre === "custom") {
    const tourer = vr === "tourer", bob = vr === "bobber", muscle = vr === "muscle", w = muscle ? 0.155 : bob ? 0.12 : tourer ? 0.17 : 0.145, y0 = hs - (muscle ? 0.005 : 0.015), lg = bob ? 0.82 : muscle ? 1.05 : 1;
    // Petit réservoir en amande, incliné vers la selle.
    const zr = (t: number) => zT + 0.02 + (zS + 0.02 - zT) * t * lg;
    F.de(C.corps).coque(asseoir(nezRond([
      [zr(-0.02), y0 + 0.13, y0 + 0.17, 0.035, 2.6], [zr(0.12), y0 + 0.065, y0 + 0.212, w * 0.78, 2.7, 0.85, 0.8, 0.5], [zr(0.36), y0 + 0.03, y0 + 0.212, w, 2.7, 0.85, 0.8, 0.5],
      [zr(0.62), y0 + 0.005, y0 + 0.182, w * 0.92, 2.7, 0.8, 0.82, 0.5], [zr(0.86), y0 - 0.01, y0 + 0.14, w * 0.66, 2.7], [zr(1.02), y0 - 0.015, y0 + 0.08, w * 0.3, 2.6],
    ]), 0.035), { n: 28, sub: 5, facette: surNez(6, (u, v) => u > 0.16 && u < 0.8 && Math.abs(hv(v)) < 0.42 ? C.accent : null) });
    F.de(CHROME).tour([[0, 0.034], [0.012, 0.034], [0.02, 0.022], [0.02, 0]], { seg: 16, p: [0, y0 + 0.209, zr(0.3)], rot: [-0.1, 0, Math.PI / 2] });
    // Cache latéral / boîte à huile sous la selle.
    cacheLateral(F, bob ? NOIRMAT : muscle ? C.corps : CHROME, hs - 0.02, 0.148, 0.15, 0.02, 0.25);
    // Selle creusée, pouf passager.
    const zs = G.bassin[1];
    assise(F, G, [[zs - 0.24, hs + 0.0, hs + 0.07, 0.06, 3], [zs - 0.14, hs - 0.04, hs + 0.02, 0.13, 3.4, 0.85], [zs + 0.0, hs - 0.055, hs - 0.005, 0.16, 3.6, 0.85], [zs + 0.13, hs - 0.04, hs + 0.045, 0.15, 3.6, 0.85], [zs + 0.2, hs + 0.0, hs + 0.09, 0.1, 3.2]]);
    // Platine sous la selle, jusqu'au cadre.
    F.de(NOIRMAT).coque([[zs - 0.16, hs - 0.13, hs - 0.01, 0.06, 3], [zs, hs - 0.14, hs - 0.03, 0.1, 3.2], [zs + 0.14, hs - 0.13, hs + 0.0, 0.09, 3.2], [zs + 0.19, hs - 0.1, hs + 0.02, 0.05, 3]], { n: 16, sub: 2 });
    const pt = gardeBoueArriere(F, G, muscle ? C.corps : C.corps, 0.55, bob ? -0.85 : muscle ? -1.12 : -1.3, 0.04, tourer ? 0.08 : muscle ? 0.06 : 0.035);
    if (!bob) { const p0 = pt(-0.25, 0.03); assise(F, G, [[p0[2] - 0.13, p0[1] - 0.005, p0[1] + 0.04, 0.07, 3.4], [p0[2], p0[1] - 0.02, p0[1] + 0.045, 0.11, 3.6], [p0[2] + 0.13, p0[1] - 0.06, p0[1] + 0.01, 0.07, 3.4]], 16); }
    const a = bob ? -0.8 : -1.1, p = pt(a, 0.014);
    F.de(CHROME).tour([[-0.04, 0.02], [-0.015, 0.034], [0.0, 0.036]], { seg: 14, p: [0, p[1] + 0.012, p[2] + 0.012], rot: [0, -Math.PI / 2, 0] });
    h.stop = [0, p[1] + 0.012, p[2] + 0.014]; h.stopTaille = [0.055, 0.055, 0.012];
    // Plaque latérale gauche façon bobber, ou sous le feu.
    const q = pt(a - 0.22, 0.012);
    F.de(NOIRMAT).sym(() => F.barre([0.03, p[1] - 0.005, p[2] - 0.012], [0.03, q[1] + 0.03, q[2] - 0.004], 0.008, 0.008, 6));
    F.de(BLANC).boite([0.185, 0.118, 0.004], [0, q[1], q[2] + 0.004], [-0.25, 0, 0]).de(matiere(0x15161a, 0.6)).boite([0.14, 0.04, 0.002], [0, q[1], q[2] + 0.0075], [-0.25, 0, 0]).de(NOIRMAT).galet([0.2, 0.132, 0.008], [0, q[1], q[2]], [-0.25, 0, 0], 0.004, 1);
    F.sym(() => clignotant(F, [0.09, p[1] + 0.03, p[2] - 0.07], [0.17, p[1] + 0.03, p[2] - 0.07], true));
    if (tourer) { valise(F, 0.27, 0.5, zAr + 0.06, [0.2, 0.3, 0.56], C.corps); F.de(CHROME).sym(() => F.galet([0.13, 0.014, 0.3], [0.22, 0.3, zC - 0.2], [0, 0, 0], 0.006, 1)); }
  } else if (genre === "trail") {
    const gs = vr === "gs", ral = vr === "rallye", adv = vr === "adv", multi = G.f.id === "gerfaut", ht = 0.17, w = 0.16 + 0.03 * Math.min(1, gros), yB = 2 * rAv + 0.2, zB = zAv - (ral ? -0.14 : 0.1), zt0 = zPiv(G), yT = rAv + 0.38;
    // Réservoir haut aux épaules larges.
    const cuve: Section[] = asseoir(nezRond([
      [zt(-0.1), hs + 0.02, hs + ht * 0.8, 0.07, 3.2], [zt(0.08), hs - 0.06, hs + ht * 1.02, w * 0.9, 3.4, 0.8, 0.7, 0.6], [zt(0.34), hs - 0.07, hs + ht * 1.02, w, 3.4, 0.75, 0.68, 0.62],
      [zt(0.6), hs - 0.04, hs + ht * 0.9, w * 0.86, 3.2, 0.6, 0.72, 0.62], [zt(0.82), hs - 0.02, hs + ht * 0.62, w * 0.66, 3, 0.5, 0.8, 0.6], [zt(1.0), hs - 0.02, hs + ht * 0.34, w * 0.5, 3], [zt(1.12), hs - 0.02, hs + ht * 0.1, w * 0.28, 3],
    ]), 0.06);
    F.de(C.corps).coque(cuve, { n: 28, sub: 5, facette: surNez(7, (u, v) => {
      const h = hv(v);
      if (h < -0.25 && u < 0.6) return gs ? ALU : NOIRMAT;
      if (ral) return ((h > 0.2 && h < 0.55 && u > 0.1 && u < 0.7) || (u > 0.14 && u < 0.4 && h > -0.15 && h < 0.12)) ? C.accent : null;
      if (adv) return h > 0.22 && h < 0.5 && u > 0.1 && u < 0.72 ? C.accent : (u > 0.52 && u < 0.66 && h > -0.1 && h < 0.25 ? NOIRMAT : null);
      return h > 0.2 && h < 0.55 && u < 0.7 && u > 0.1 ? C.accent : null;
    }) });
    bouchon(hs + ht * 1.02, zt(0.36), 0.02);
    // Tête de fourche fixe : bec, optique, bulle haute.
    if (ral) {
      // Tour rallye haute et étroite : carène peinte, optique à 4 LED carrés, écran fumé et déflecteurs latéraux.
      F.de(C.corps).coque([
        [zt0 - 0.34, yT + 0.08, yT + 0.3, 0.032, 3.2, 0.8, 0.9, 0.45],
        [zt0 - 0.29, yT + 0.055, yT + 0.37, 0.105, 3.8, 0.78, 0.85, 0.42],
        [zt0 - 0.17, yT + 0.035, yT + 0.34, 0.128, 3.8, 0.82, 0.72, 0.45],
        [zt0 - 0.02, yT + 0.02, yT + 0.27, 0.10, 3.4, 0.8, 0.7, 0.5],
        [zT + 0.02, hs - 0.02, hs + ht * 0.7, 0.085, 3.2, 0.8, 0.72, 0.55],
      ], { n: 24, sub: 4, facette: (u, v) => u > 0.06 && u < 0.30 && hv(v) > 0.62 && hv(v) < 0.78 ? C.accent : null });
      F.de(NOIRBRILLANT).galet([0.17, 0.15, 0.025], [0, yT + 0.19, zt0 - 0.315], [0.12, 0, 0], 0.018, 2);
      F.sym(() => {
        for (const dy of [-0.035, 0.035]) {
          F.de(NOIRBRILLANT).galet([0.062, 0.038, 0.016], [0.042, yT + 0.19 + dy, zt0 - 0.323], [0.12, 0, 0], 0.01, 1);
          F.de(LENTILLE).galet([0.05, 0.028, 0.012], [0.042, yT + 0.19 + dy, zt0 - 0.333], [0.12, 0, 0], 0.008, 1);
          F.de(BLANC_LED).galet([0.036, 0.007, 0.008], [0.042, yT + 0.19 + dy + 0.018, zt0 - 0.336], [0.12, 0, 0], 0.003, 1);
        }
      });
      V.de(VITRE).voile([
        [[-0.1, yT + 0.35, zt0 - 0.25], [0, yT + 0.37, zt0 - 0.29], [0.1, yT + 0.35, zt0 - 0.25]],
        [[-0.13, yT + 0.46, zt0 - 0.2], [0, yT + 0.49, zt0 - 0.24], [0.13, yT + 0.46, zt0 - 0.2]],
        [[-0.105, yT + 0.55, zt0 - 0.15], [0, yT + 0.58, zt0 - 0.19], [0.105, yT + 0.55, zt0 - 0.15]],
      ], { sub: 4 });
      F.sym(() => F.de(C.corps).voile([
        [[0.09, yT + 0.08, zt0 - 0.31], [0.118, yT + 0.09, zt0 - 0.19], [0.095, yT + 0.06, zt0 - 0.02]],
        [[0.085, yT - 0.01, zt0 - 0.3], [0.112, yT + 0.01, zt0 - 0.18], [0.09, yT - 0.01, zt0 - 0.04]],
        [[0.092, yT - 0.05, zt0 - 0.28], [0.1, yT - 0.045, zt0 - 0.16], [0.084, yT - 0.055, zt0 - 0.05]],
      ], { sub: 3, facette: (u) => u > 0.35 && u < 0.62 ? C.accent : null }));
      F.de(NOIRMAT).barre([0, yT + 0.07, zt0 - 0.2], [0, hs - 0.12, zt0 - 0.02], 0.02);
    } else if (adv) {
      // Tiger : museau court et large, bec intégré, double optique anguleux, grande bulle.
      F.de(C.corps).coque([
        [zB + 0.06, yB - 0.045, yB + 0.015, 0.025, 3.2, 0.6, 1, 0.4],
        [zB + 0.15, yB - 0.04, yB + 0.065, 0.085, 3.6, 0.55, 1, 0.35],
        [zPiv(G) - 0.18, yB - 0.005, yB + 0.18, 0.135, 3.8, 0.65, 0.9, 0.4],
        [zPiv(G) - 0.07, yB + 0.015, yB + 0.31, 0.17, 3.8, 0.75, 0.78, 0.42],
        [zT - 0.02, hs - 0.02, hs + ht * 0.9, 0.15, 3.4, 0.8, 0.7],
        [zT + 0.1, hs - 0.02, hs + ht * 0.9, 0.1, 3.2],
      ], { n: 26, sub: 5, facette: (u, v) => u > 0.14 && u < 0.36 && hv(v) > 0.38 && hv(v) < 0.58 ? C.accent : (hv(v) < -0.35 && u < 0.4 ? NOIRMAT : null) });
      const yl = yB + 0.145, zl = zPiv(G) - 0.16;
      F.de(NOIRBRILLANT).galet([0.24, 0.095, 0.06], [0, yl, zl + 0.01], [0.32, 0, 0], 0.02, 2);
      F.sym(() => {
        F.de(NOIRBRILLANT).galet([0.105, 0.06, 0.032], [0.064, yl, zl - 0.022], [0.32, -0.2, 0.22], 0.014, 2);
        F.de(LENTILLE).galet([0.08, 0.04, 0.018], [0.064, yl, zl - 0.04], [0.32, -0.2, 0.22], 0.01, 1);
        F.de(BLANC_LED).galet([0.06, 0.009, 0.009], [0.064, yl - 0.026, zl - 0.047], [0.32, -0.2, 0.22], 0.003, 1);
      });
      // Joues de radiateur : du bas du réservoir au bord du radiateur, sans rejoindre la tête de fourche.
      const L = galbe(cuve), pose = (p: P3): P3 => [L(p[1], p[2]) + p[0], p[1], p[2]];
      F.sym(() => panneau(F, C.corps, [
        [[-0.006, hs + ht * 0.34, zt(0.46)], [-0.002, hs + ht * 0.44, zt(0.22)], [0.003, hs + ht * 0.4, zt(0.0)]],
        [[-0.004, hs + ht * 0.02, zt(0.4)], [0.01, hs - 0.02, zt(0.2)], [0.014, hs - 0.03, zt(-0.03)]],
        [[-0.004, hs - 0.07, zt(0.29)], [0.004, hs - 0.115, zt(0.17)], [0.006, hs - 0.125, zt(0.04)]],
      ], { sub: 4, forme: pose, bords: "hbf" }));
      const yv = yB + 0.25, zv = zPiv(G) - 0.2;
      V.de(VITRE).voile([
        [[-0.135, yv - 0.02, zv + 0.035], [0, yv, zv - 0.01], [0.135, yv - 0.02, zv + 0.035]],
        [[-0.195, yv + 0.18, zv + 0.09], [0, yv + 0.22, zv + 0.05], [0.195, yv + 0.18, zv + 0.09]],
        [[-0.165, yv + 0.34, zv + 0.17], [0, yv + 0.38, zv + 0.14], [0.165, yv + 0.34, zv + 0.17]],
      ], { sub: 4 });
    } else if (multi) {
      // Gerfaut V4 Tourer (Multistrada V4) : bec court, double projecteur à sourcils LED, bulle haute.
      F.de(C.corps).coque([
        [zB, yB - 0.03, yB + 0.0, 0.03, 3], [zB + 0.14, yB - 0.03, yB + 0.045, 0.085, 3.4, 0.5, 1, 0.3], [zAv + 0.2, yB - 0.0, yB + 0.15, 0.135, 3.6, 0.6, 0.9, 0.3], [zPiv(G) - 0.12, yB + 0.03, yB + 0.29, 0.16, 3.6, 0.7, 0.75, 0.4],
        [zT - 0.02, hs - 0.02, hs + ht * 0.9, 0.145, 3.4, 0.8, 0.7], [zT + 0.1, hs - 0.02, hs + ht * 0.9, 0.1, 3.2],
      ], { n: 24, sub: 5, facette: (u, v) => u < 0.34 && hv(v) < 0 ? NOIRMAT : hv(v) > 0.24 && hv(v) < 0.44 && u > 0.12 && u < 0.66 ? C.accent : null });
      const yl = yB + 0.15, zl = zAv + 0.18;
      F.de(NOIRBRILLANT).galet([0.24, 0.085, 0.06], [0, yl, zl - 0.02], [0.35, 0, 0], 0.02, 2);
      F.sym(() => {
        F.de(REFLECTEUR).bille(0.035, [0.062, yl, zl - 0.048], [1, 1, 0.5], [0.35, 0, 0], 12);
        F.de(LENTILLE).bille(0.026, [0.062, yl, zl - 0.058], [1, 1, 0.5], [0.35, 0, 0], 10);
        F.de(BLANC_LED).voile([[[0.02, yl + 0.034, zl - 0.052], [0.065, yl + 0.045, zl - 0.05], [0.112, yl + 0.032, zl - 0.042]], [[0.02, yl + 0.022, zl - 0.054], [0.065, yl + 0.033, zl - 0.052], [0.112, yl + 0.02, zl - 0.044]]], { sub: 2, subV: 1 });
      });
      const yv = yB + 0.27, zv = zPiv(G) - 0.18;
      V.de(VITRE_FUMEE).voile([[[-0.12, yv - 0.02, zv + 0.03], [0, yv, zv - 0.01], [0.12, yv - 0.02, zv + 0.03]], [[-0.19, yv + 0.13, zv + 0.11], [0, yv + 0.15, zv + 0.07], [0.19, yv + 0.13, zv + 0.11]], [[-0.16, yv + 0.27, zv + 0.21], [0, yv + 0.30, zv + 0.18], [0.16, yv + 0.27, zv + 0.21]]], { sub: 4 });
    } else {
      F.de(C.corps).coque([
        [zB, yB - 0.035, yB - 0.005, 0.02, 3], [zB + 0.14, yB - 0.03, yB + 0.035, 0.075, 3.4, 0.5, 1, 0.3], [zAv + 0.2, yB - 0.0, yB + 0.14, 0.12, 3.6, 0.6, 0.9, 0.3], [zPiv(G) - 0.12, yB + 0.02, yB + 0.27, 0.15, 3.6, 0.7, 0.75, 0.4],
        [zT - 0.02, hs - 0.02, hs + ht * 0.9, 0.14, 3.4, 0.8, 0.7], [zT + 0.1, hs - 0.02, hs + ht * 0.9, 0.1, 3.2],
      ], { n: 24, sub: 5, facette: (u, v) => gs && u < 0.34 && hv(v) < 0 ? C.accent : null });
      const yl = yB + 0.13, zl = zAv + 0.2, mouf = G.f.id === "mouflon";
      F.de(NOIRBRILLANT).galet(gs ? (mouf ? [0.19, 0.09, 0.055] : [0.2, 0.1, 0.06]) : [0.22, 0.07, 0.06], [0, yl, zl - 0.02], [0.35, 0, 0], 0.02, 2);
      if (gs && mouf) {
        // Mouflon 1250 GS : bloc optique LED pleine largeur, projecteur central et sourcils blancs en U.
        F.de(LENTILLE).galet([0.076, 0.036, 0.012], [0, yl - 0.006, zl - 0.052], [0.35, 0, 0], 0.012, 1);
        F.sym(() => F.de(BLANC_LED).voile([[[0.014, yl + 0.030, zl - 0.05], [0.042, yl + 0.038, zl - 0.048], [0.08, yl + 0.028, zl - 0.041]], [[0.014, yl + 0.018, zl - 0.051], [0.042, yl + 0.026, zl - 0.049], [0.08, yl + 0.016, zl - 0.042]]], { sub: 2, subV: 1 }));
        F.de(BLANC_LED).galet([0.038, 0.008, 0.012], [0, yl - 0.032, zl - 0.053], [0.35, 0, 0], 0.003, 1);
      } else if (gs) {
        // Isard 1200 GS : deux projecteurs ronds décalés (grand à gauche, petit à droite).
        F.de(LENTILLE).bille(0.047, [-0.042, yl, zl - 0.05], [1, 1, 0.4], [0.35, 0, 0], 12).bille(0.024, [0.06, yl - 0.01, zl - 0.047], [1, 1, 0.4], [0.35, 0, 0], 10);
        F.de(CHROME).tour([[0.0, 0.05], [0.015, 0.048], [0.02, 0.04]], { seg: 16, p: [-0.04, yl, zl - 0.038], rot: [0.35, Math.PI / 2, 0] });
      } else F.sym(() => F.de(LENTILLE).galet([0.075, 0.03, 0.012], [0.05, yl, zl - 0.052], [0.35, 0, 0.12], 0.008, 1));
      const yv = yB + 0.24, zv = zPiv(G) - 0.2, hS = G.f.id === "mouflon" ? 1.08 : 1;
      V.de(VITRE).voile([[[-0.12, yv - 0.02, zv + 0.03], [0, yv, zv - 0.01], [0.12, yv - 0.02, zv + 0.03]], [[-0.17, yv + 0.14 * hS, zv + 0.1], [0, yv + 0.165 * hS, zv + 0.06], [0.17, yv + 0.14 * hS, zv + 0.1]], [[-0.14, yv + 0.27 * hS, zv + 0.2], [0, yv + 0.30 * hS, zv + 0.17], [0.14, yv + 0.27 * hS, zv + 0.2]]], { sub: 4 });
    }
    if (ral) F.sym(() => clignotant(F, [0.1, yT + 0.13, zPiv(G) - 0.18], [0.17, yT + 0.13, zPiv(G) - 0.18]));
    else if (adv) F.sym(() => clignotant(F, [0.165, yB + 0.17, zPiv(G) - 0.085], [0.245, yB + 0.17, zPiv(G) - 0.085]));
    else F.sym(() => clignotant(F, [0.11, yB + 0.12, zPiv(G) - 0.08], [0.2, yB + 0.12, zPiv(G) - 0.08]));
    // Selle étagée, porte-paquets.
    assise(F, G, [[zS - 0.05, hs - 0.02, hs + 0.05, 0.06, 3], [zS + 0.07, hs - 0.05, hs + 0.012, 0.125, 3.2, 0.8], [0.28, hs - 0.06, hs, 0.155, 3.4, 0.8], [0.42, hs - 0.05, hs + 0.02, 0.15, 3.4, 0.8], [0.5, hs - 0.01, hs + 0.085, 0.14, 3.4, 0.8], [zQ - 0.15, hs + 0.0, hs + 0.09, 0.13, 3.4, 0.8], [zQ - 0.07, hs + 0.02, hs + 0.08, 0.07, 3]]);
    F.de(C.corps).coque([[zS + 0.1, hs - 0.13, hs - 0.05, 0.11, 3.4, 0.7], [0.42, hs - 0.13, hs - 0.02, 0.15, 3.6, 0.6], [zQ - 0.16, hs - 0.08, hs + 0.03, 0.135, 3.6, 0.6], [zQ - 0.02, hs - 0.02, hs + 0.04, 0.07, 3.4]], { n: 20, sub: 4, facette: (u, v) => u < 0.4 && hv(v) < 0.3 ? NOIRMAT : null });
    F.de(NOIRMAT).galet([0.2, 0.012, 0.2], [0, hs + 0.085, zQ - 0.01], [-0.04, 0, 0], 0.006, 1).sym(() => F.tube([[0.09, hs + 0.08, zQ - 0.1], [0.11, hs + 0.11, zQ + 0.0], [0.09, hs + 0.085, zQ + 0.09]], 0.008, { n: 6, sub: 3 }));
    h.stop = [0, hs + 0.035, zQ + 0.0]; h.stopTaille = [0.09, 0.03, 0.02];
    supportPlaque(F, G, [0, hs - 0.02, zQ - 0.08], [0, hs - 0.12, zQ + 0.12]);
    // Sabot, pare-carters.
    F.de(ALU).coque([[zC - 0.28, 0.25, 0.3, 0.05, 3, 0.7], [zC - 0.245, 0.195, 0.3, 0.1, 3.4, 0.6, 1, 0.35], [zC - 0.17, 0.155, 0.255, 0.128, 3.6, 0.6, 1, 0.3], [zC + 0.05, 0.142, 0.2, 0.135, 3.6, 0.6, 1, 0.3], [zC + 0.2, 0.16, 0.195, 0.085, 3.4]], { n: 14, sub: 2 });
    if (!ral) F.de(gs ? ALU : NOIRMAT).sym(() => F.tube([[0.1, hs - 0.1, zT + 0.1], [0.2 + (gs ? 0.12 : 0), yC + 0.22, zC - 0.2], [0.21 + (gs ? 0.17 : 0), yC + 0.0, zC - 0.16], [0.12, yC - 0.1, zC - 0.05]], 0.011, { n: 6, sub: 4 }));
    if (multi) {
      // Valises latérales de serie, sans top-case.
      valise(F, 0.3, hs - 0.21, zAr + 0.02, [0.21, 0.33, 0.47], C.corps);
      F.sym(() => F.de(C.accent).galet([0.012, 0.075, 0.4], [0.408, hs - 0.16, zAr + 0.02], [0, 0, 0], 0.004, 1));
    } else if (G.bagages) { valise(F, 0.3, hs - 0.2, zAr + 0.02, [0.22, 0.34, 0.46], ALU, true); F.de(ALU).galet([0.36, 0.27, 0.34], [0, hs + 0.24, zQ + 0.05], [0, 0, 0], 0.045, 2).de(NOIRMAT).galet([0.37, 0.02, 0.35], [0, hs + 0.28, zQ + 0.05], [0, 0, 0], 0.008, 1); }
  } else if (genre === "sm") {
    const end = vr === "enduro", hy = vr === "hyper", w = hy ? 0.15 : 0.115;
    // Réservoir étroit sous des ouïes, selle longue qui remonte dessus.
    const cuve: Section[] = [[zt(-0.05), hs - 0.06, hs + 0.1, 0.05, 3], [zt(0.25), hs - 0.14, hs + 0.11, w * 0.9, 3.2, 0.8, 0.75, 0.6], [zt(0.6), hs - 0.14, hs + 0.085, w, 3.2, 0.7, 0.75, 0.6], [zt(1.0), hs - 0.1, hs + 0.03, w * 0.8, 3, 0.7, 0.8], [zS + 0.18, hs - 0.1, hs - 0.02, w * 0.6, 3]];
    F.de(C.corps).coque(cuve, { n: 22, sub: 4 });
    bouchon(hs + 0.112, zt(0.22), 0.0);
    // Ouïes : plastique fin plaqué au réservoir, noyé sous la selle à l'arrière, qui descend en pointe douce le long du radiateur.
    const L = galbe(cuve), pose = (p: P3): P3 => [L(p[1], p[2]) + p[0], p[1], p[2]], dr = hy ? 0.004 : 0.012;
    F.sym(() => panneau(F, C.corps, [
      [[-0.008, hs + 0.035, zt(0.98)], [0.002, hs + 0.055, zt(0.6)], [0.008, hs + 0.06, zt(0.25)], [0.016, hs + 0.03, zt(-0.12)]],
      [[-0.008, hs - 0.01, zt(0.92)], [0.006, hs - 0.015, zt(0.58)], [0.014 + dr, hs - 0.05, zt(0.22)], [0.02 + dr, hs - 0.085, zt(-0.12)]],
      [[-0.008, hs - 0.055, zt(0.84)], [0.002, hs - 0.09, zt(0.55)], [0.01 + dr, hs - 0.155, zt(0.24)], [0.014 + dr, hs - 0.2, zt(0.0)]],
    ], { sub: 4, forme: pose, bords: "hbf", facette: (u) => u > 0.62 && u < 0.72 ? C.accent : null }));
    if (end) assise(F, G, [[zt(0.42), hs + 0.06, hs + 0.1, 0.05, 3], [zt(0.7), hs + 0.01, hs + 0.085, 0.085, 3.4, 0.9], [zS + 0.1, hs - 0.04, hs + 0.02, 0.105, 3.6, 0.9], [0.36, hs - 0.05, hs + 0.0, 0.11, 3.6, 0.9], [0.58, hs - 0.03, hs + 0.03, 0.1, 3.6, 0.9], [zQ - 0.2, hs + 0.0, hs + 0.06, 0.085, 3.4, 0.9], [zQ - 0.13, hs + 0.03, hs + 0.065, 0.04, 3]]);
    else assise(F, G, [[zt(0.42), hs + 0.02, hs + 0.075, 0.05, 3], [zt(0.7), hs - 0.01, hs + 0.045, 0.085, 3.4, 0.9], [zS + 0.08, hs - 0.045, hs + 0.01, 0.105, 3.6, 0.9], [0.26, hs - 0.055, hs - 0.005, 0.115, 3.6, 0.9], [0.36, hs - 0.05, hs + 0.0, 0.10, 3.6, 0.9], [0.44, hs - 0.01, hs + 0.055, 0.085, 3.4, 0.9], [zQ - 0.12, hs + 0.015, hs + 0.07, 0.05, 3]]);
    // Plaques latérales et garde-boue arrière en pointe.
    const coulPlaque = end ? BLANC : hy ? C.corps : id === "chacal" ? C.corps : BLANC;
    F.sym(() => panneau(F, coulPlaque, [
      [[0.098, hs - 0.03, 0.2], [0.122, hs - 0.005, 0.42], [0.1, hs + 0.035, zQ - 0.16]],
      [[0.112, hs - 0.095, 0.25], [0.132, hs - 0.085, 0.42], [0.108, hs - 0.02, zQ - 0.14]],
      [[0.108, hs - 0.15, 0.32], [0.122, hs - 0.15, 0.43], [0.1, hs - 0.075, zQ - 0.17]],
    ], { sub: 3, ep: 0.008 }));
    const lg: P3[][] = [];
    const profil: [number, number, number, number][] = end
      ? [[0.45, hs - 0.08, 0.09, 0.03], [zQ - 0.15, hs + 0.0, 0.085, 0.035], [zQ + 0.02, hs + 0.04, 0.07, 0.03], [zQ + 0.17, hs + 0.06, 0.05, 0.015], [zQ + 0.26, hs + 0.065, 0.02, 0.004]]
      : [[0.34, hs - 0.085, 0.085, 0.028], [zQ - 0.12, hs - 0.01, 0.08, 0.032], [zQ + 0.04, hQ - 0.02, 0.065, 0.026], [zQ + 0.15, hQ + 0.015, 0.045, 0.012], [zQ + 0.21, hQ + 0.02, 0.02, 0.004]];
    for (const [z, y, ww, d] of profil) lg.push([[-ww, y - d, z], [-ww * 0.6, y, z], [0, y + 0.01, z], [ww * 0.6, y, z], [ww, y - d, z]]);
    F.de(C.corps).voile(lg, { sub: 4, subV: 2 });
    const fin = end ? 0.2 : 0.15;
    h.stop = [0, hQ - 0.02, zQ + fin]; h.stopTaille = [end ? 0.06 : 0.075, 0.022, 0.02];
    supportPlaque(F, G, [0, hQ - 0.05, zQ + 0.05], [0, hQ - 0.14, zQ + (end ? 0.24 : 0.19)]);
    F.de(hy ? NOIRMAT : ALU).coque([[zC - 0.26, 0.24, 0.28, 0.045, 3], [zC - 0.2, 0.175, 0.255, 0.085, 3.4, 0.6, 1, 0.35], [zC - 0.1, 0.15, 0.215, 0.1, 3.6, 0.6, 1, 0.3], [zC + 0.1, 0.15, 0.195, 0.1, 3.6, 0.6, 1, 0.3], [zC + 0.2, 0.17, 0.195, 0.06, 3.4]], { n: 12, sub: 2 });
  } else {
    // Grand tourisme : carénage enveloppant, haute bulle, rétroviseurs sur le carénage, valises.
    const id = G.f.id, bag = vr === "bagger", cross = vr === "crossover", sgt = vr === "sport-gt", w = bag ? 0.25 : cross ? 0.2 : 0.215, yN = 2 * rAv + (cross ? 0.26 : 0.2), zN = zAv + (bag ? 0.0 : -0.02), ht = bag ? 0.15 : 0.18, zP = G.zPiv;
    if (cross) {
      F.de(C.corps).coque([[zN, yN - 0.05, yN - 0.01, 0.02, 3], [zN + 0.09, yN - 0.08, yN + 0.06, 0.1, 3.4, 0.6, 0.85, 0.4], [zAv + 0.2, yN - 0.1, yN + 0.14, 0.16, 3.6, 0.7, 0.75, 0.4], [zP - 0.08, yN - 0.12, yN + 0.2, w, 3.6, 0.8, 0.6, 0.45], [zT + 0.05, hs - 0.2, hs + ht * 0.8, w, 3.6, 0.7, 0.55, 0.5], [zt(0.5), hs - 0.22, hs + 0.02, w * 0.9, 3.4, 0.6, 0.6], [zt(0.8), hs - 0.16, hs - 0.04, 0.1, 3]], { n: 28, sub: 5, facette: (u, v) => hv(v) > 0.2 && hv(v) < 0.4 && u > 0.25 && u < 0.8 ? C.accent : null });
      F.de(NOIRMAT).coque([[zC - 0.29, 0.225, 0.27, 0.04, 2.8], [zC - 0.2, 0.16, 0.29, 0.125, 3.4, 0.5, 1, 0.4], [zC + 0.05, 0.14, 0.25, 0.15, 3.4, 0.5, 1, 0.4], [zC + 0.26, 0.17, 0.22, 0.06, 3]], { n: 16, sub: 3 });
    } else if (bag) {
      // Routière de grand tourisme : carénage plein, large devant les jambes.
      F.de(C.corps).coque([
        [zN, yN - 0.05, yN + 0.0, 0.03, 2.8], [zN + 0.06, yN - 0.12, yN + 0.07, 0.17, 3.4, 0.7, 0.7, 0.5], [zAv + 0.17, yN - 0.15, yN + 0.13, w, 4.5, 0.75, 0.55, 0.5],
        [zAv + 0.27, 0.705, yN + 0.15, w * 1.05, 5, 0.9, 0.5, 0.45], [zAv + 0.36, 0.55, yN + 0.13, w * 1.04, 5, 0.8, 0.52, 0.44], [zAv + rAv + 0.13, 0.2, yN + 0.1, w, 5, 0.62, 0.55, 0.42], [zC + 0.0, 0.16, hs - 0.1, w, 5, 0.55, 0.6, 0.38],
        [zC + 0.18, 0.16, hs - 0.22, w - 0.01, 5, 0.55, 0.6, 0.34], [0.22, 0.17, 0.44, w * 0.85, 4.5, 0.5, 0.6, 0.4], [0.32, 0.2, 0.32, 0.07, 3],
      ], { n: 28, sub: 5, facette: (u, v) => u > 3.2 / 9 && u < 5.0 / 9 && hv(v) < -0.35 && Math.abs(Math.cos(v * 2 * Math.PI)) < 0.8 ? NOIRMAT : u > 4.6 / 9 && hv(v) > -0.36 && hv(v) < -0.12 ? C.accent : null });
    } else carenage(F, G, { w: w - 0.02, yN, zN, k: 1.12, haut: 0.04, flanc: C.accent, sabot: C.corps });
    F.sym(() => {
      if (!cross && !bag) {
        const kG = 1.12;
        const ptG = (x: number, y: number, d = 0): P3 => {
          const u = Math.max(0, Math.min(1, (x - 0.042 * kG) / (0.125 * kG)));
          return [x, y, zN - 0.026 + u * 0.058 + u * u * 0.026 + Math.max(0, y - yN) * 0.42 - d];
        };
        F.de(NOIRBRILLANT).voile([
          [ptG(0.046 * kG, yN + 0.020 * kG, 0.015), ptG(0.11 * kG, yN + 0.040 * kG, 0.015), ptG(0.16 * kG, yN + 0.058 * kG, 0.015)],
          [ptG(0.044 * kG, yN - 0.044 * kG, 0.015), ptG(0.11 * kG, yN - 0.022 * kG, 0.015), ptG(0.158 * kG, yN + 0.018 * kG, 0.015)],
        ], { sub: 3, subV: 2 });
        F.de(LENTILLE).voile([
          [ptG(0.056 * kG, yN + 0.008 * kG, 0.020), ptG(0.11 * kG, yN + 0.026 * kG, 0.020), ptG(0.15 * kG, yN + 0.042 * kG, 0.020)],
          [ptG(0.056 * kG, yN - 0.032 * kG, 0.020), ptG(0.11 * kG, yN - 0.012 * kG, 0.020), ptG(0.148 * kG, yN + 0.018 * kG, 0.020)],
        ], { sub: 3, subV: 2 });
      } else if (cross) {
        // Grue 1000 XR : double optique LED asymétrique à sourcil blanc, avancé sur le nez.
        F.de(NOIRBRILLANT).galet([0.118, 0.062, 0.085], [0.073, yN + 0.004, zN + 0.038], [0.18, -0.28, 0.12], 0.018, 2);
        F.de(LENTILLE).galet([0.086, 0.034, 0.026], [0.076, yN + 0.002, zN + 0.002], [0.18, -0.28, 0.12], 0.01, 1);
        F.de(BLANC_LED).galet([0.062, 0.008, 0.012], [0.072, yN + 0.03, zN + 0.006], [0.18, -0.28, 0.12], 0.003, 1);
      } else if (bag) {
        // Cigogne 1800 (Gold Wing) : optiques jumelles intégrées à l'avant du grand carénage.
        F.de(NOIRBRILLANT).galet([0.12, 0.058, 0.085], [0.076, yN - 0.012, zN + 0.042], [0.12, -0.26, 0.08], 0.018, 2);
        F.de(LENTILLE).galet([0.088, 0.034, 0.03], [0.08, yN - 0.014, zN + 0.004], [0.12, -0.26, 0.08], 0.01, 1);
        F.de(BLANC_LED).galet([0.07, 0.008, 0.012], [0.082, yN + 0.016, zN + 0.012], [0.12, -0.26, 0.08], 0.003, 1);
      } else {
        F.de(NOIRBRILLANT).galet([0.11, 0.05, 0.08], [0.075, yN + 0.0, zN + 0.075], [0.45, -0.6, 0.2], 0.018, 2);
        F.de(LENTILLE).galet([0.075, 0.028, 0.03], [0.07, yN - 0.002, zN + 0.052], [0.45, -0.6, 0.2], 0.01, 1);
        F.de(BLANC_LED).galet([0.05, 0.006, 0.01], [0.062, yN + 0.026, zN + 0.058], [0.45, -0.6, 0.3], 0.003, 1);
      }
      const a: P3 = [w * 0.6, yN + 0.14, zAv + 0.24], b: P3 = [w + (bag ? 0.1 : 0.14), yN + (cross ? 0.3 : 0.24), zAv + 0.28];
      F.de(PLASTIQUE).tube([a, [w * 0.95, yN + 0.21, zAv + 0.26], b], [0.02, 0.014, 0.012], { n: 6, sub: 3 });
      F.de(C.corps).bille(0.07, [b[0] + 0.03, b[1], b[2]], [1, 0.6, 0.4], glace(0).rot(0.1), 12).de(MIROIR).bille(0.06, glace(0).devant([b[0] + 0.03, b[1], b[2]], 0.022), [1, 0.55, 0.1], glace(0).rot(0.1), 10);
      F.de(ORANGE).galet([0.05, 0.01, 0.01], [b[0] + 0.035, b[1] - 0.005, b[2] - 0.028], [0, 0.15, 0.1], 0.004, 1);
    });
    if (bag) {
      F.de(NOIRMAT).galet([0.125, 0.03, 0.04], [0, yN - 0.072, zN + 0.018], [0.3, 0, 0], 0.012, 1);
      F.de(REFLECTEUR).galet([0.09, 0.008, 0.01], [0, yN - 0.052, zN + 0.012], [0.3, 0, 0], 0.003, 1);
    }
    const zb = zAv + (cross || bag ? 0.12 : 0.03), yb = yN + (cross ? 0.12 : bag ? 0.09 : 0.11), hb = bag ? 0.42 : cross ? 0.38 : sgt ? 0.36 : 0.42, lb = bag ? 0.27 : cross ? 0.34 : 0.32, wb = bag ? 0.22 : cross ? 0.19 : 0.175;
    V.de(VITRE).voile([
      [[-wb * 0.7, yb - 0.02, zb + 0.04], [0, yb + 0.012, zb - 0.01], [wb * 0.7, yb - 0.02, zb + 0.04]],
      [[-wb, yb + hb * 0.5, zb + lb * 0.5], [0, yb + hb * 0.62, zb + lb * 0.4], [wb, yb + hb * 0.5, zb + lb * 0.5]],
      [[-wb * 0.8, yb + hb * 0.92, zb + lb], [0, yb + hb, zb + lb * 0.94], [wb * 0.8, yb + hb * 0.92, zb + lb]],
    ], { sub: 5 });
    // Réservoir large, selle confort.
    const wr = bag ? 0.2 : 0.185;
    F.de(C.corps).coque([
      [zt(-0.05), hs + 0.0, hs + ht * 0.7, 0.07, 3], [zt(0.14), hs - 0.03, hs + ht * 0.95, wr * 0.8, 3.4, 0.9, 0.72, 0.55], [zt(0.4), hs - 0.04, hs + ht, wr, 3.4, 0.85, 0.7, 0.6],
      [zt(0.64), hs - 0.04, hs + ht * 0.92, wr * 0.95, 3.2, 0.62, 0.74, 0.62], [zt(0.84), hs - 0.03, hs + ht * 0.7, wr * 0.76, 3, 0.48, 0.8, 0.64], [zt(1.0), hs - 0.03, hs + ht * 0.4, wr * 0.55, 3], [zt(1.12), hs - 0.03, hs + ht * 0.12, wr * 0.3, 3],
    ], { n: 28, sub: 5, facette: (u, v) => hv(v) > 0.22 && hv(v) < 0.40 && u > 0.08 && u < 0.82 ? C.accent : null });
    bouchon(hs + ht * 0.99, zt(0.42), 0.03);
    const hp = bag ? 0.06 : 0.07, zf = zQ - 0.06;
    assise(F, G, [[zS - 0.05, hs - 0.02, hs + 0.05, 0.07, 3], [zS + 0.07, hs - 0.06, hs + 0.012, 0.14, 3.4, 0.8], [0.3, hs - 0.07, hs, 0.175, 3.6, 0.8], [0.44, hs - 0.06, hs + 0.02, 0.17, 3.6, 0.8], [0.52, hs - 0.02, hs + hp + 0.02, 0.16, 3.6, 0.8], [zf - 0.14, hs + 0.0, hs + hp + 0.03, 0.15, 3.6, 0.8], [zf - 0.03, hs + 0.02, hs + hp + (bag ? 0.2 : 0.03), 0.1, 3.2]]);
    F.de(C.corps).coque([[zS + 0.1, hs - 0.14, hs - 0.05, 0.12, 3.6, 0.7], [0.44, hs - 0.14, hs - 0.01, 0.17, 3.8, 0.6], [zf - 0.1, hs - 0.1, hs + 0.045, 0.155, 3.8, 0.6], [zf + 0.08, hs - 0.04, hs + 0.05, 0.09, 3.4], [zf + 0.14, hs - 0.01, hs + 0.04, 0.03, 3]], { n: 20, sub: 4, facette: (u, v) => u < 0.4 && hv(v) < 0.3 ? NOIRMAT : null });
    h.stop = [0, hs + 0.02, zf + 0.145]; h.stopTaille = [0.14, 0.03, 0.02];
    if (bag) {
      // Cigogne 1800 (Gold Wing) : grosses valises, top-case à dosseret et porte-bagages.
      valise(F, 0.32, 0.54, zAr - 0.02, [0.24, 0.36, 0.6], C.corps);
      F.sym(() => F.de(C.accent).galet([0.012, 0.085, 0.54], [0.444, 0.56, zAr - 0.02], [0, 0, 0], 0.004, 1));
      const zTb = zAr + 0.33, yTb = hs + 0.28;
      F.de(C.corps).galet([0.46, 0.34, 0.44], [0, yTb, zTb], [0, 0, 0], 0.08, 2);
      F.de(C.corps).galet([0.4, 0.075, 0.38], [0, yTb + 0.175, zTb], [0, 0, 0], 0.035, 1);
      F.de(C.accent).galet([0.47, 0.035, 0.45], [0, yTb + 0.04, zTb], [0, 0, 0], 0.015, 1);
      F.de(NOIRMAT).galet([0.28, 0.26, 0.09], [0, yTb + 0.005, zTb - 0.235], [0.14, 0, 0], 0.04, 1);
      F.de(C.selle).galet([0.25, 0.25, 0.03], [0, yTb + 0.005, zTb - 0.285], [0.14, 0, 0], 0.012, 1);
      F.de(BLANC_LED).galet([0.26, 0.012, 0.012], [0, yTb + 0.01, zTb + 0.226], [0, 0, 0], 0.003, 1);
      F.sym(() => F.de(ALU).barre([0.3, 0.46, zAr + 0.02], [0.14, yTb - 0.12, zTb], 0.012, 0.012, 8).barre([0.1, hs + 0.06, zf + 0.05], [0.1, yTb - 0.12, zTb - 0.1], 0.012, 0.012, 8));
    } else valise(F, 0.31, hs - 0.2, zAr + 0.04, [0.2, 0.32, 0.5], C.corps);
    if (!bag) F.de(NOIRMAT).galet([0.22, 0.012, 0.2], [0, hs + hp + 0.035, zf + 0.06], [0, 0, 0], 0.006, 1);
    supportPlaque(F, G, [0, hs - 0.04, zf + 0.02], [0, hs - 0.16, zf + 0.24]);
  }
  return h;
}

const zPiv = (G: Gabarit) => G.zPiv;
