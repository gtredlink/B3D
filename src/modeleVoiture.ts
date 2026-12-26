/** Carrosseries paramétrées pour toutes les voitures du catalogue et le trafic. */
import * as THREE from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import type { EtatDegats } from "./degats.ts";
import { Atelier, toon, type P3 } from "./formes.ts";
import { affiner, Froisseur, profondeurChoc, profondeurExtreme } from "./autoFroissage.ts";
import { creerOmbreUsager } from "./ombres.ts";
import type { Voiture } from "./physique/voiture.ts";
import { TYPES } from "./trafic.ts";

const NOIR = 0x1d2028, GOMME = 0x26262c, ALU = 0xb4bcc8, VITRE = 0x31455c, SOMBRE = 0x2b2f3a, PHARE = 0xfff4d0, CLAIR = 0xe4e8ee;
type Profil = [number, number][];
type Largeur = (z: number, y: number) => number;

const TRANCHES = 7;
/** Bombé transversal : capot, pavillon et coffre retombent vers les flancs. */
const bombe = (y: number, s: number) => (y > 0.5 ? 0.045 * Math.min(1, (y - 0.5) / 0.25) * s ** 4 : 0);
/** Décalage en z d'un point selon sa position transversale s (-1 à 1) : donne le galbe des boucliers et du pare-brise vus de dessus. */
type Arc = (z: number, s: number) => number;
const DROIT: Arc = () => 0;

/** Hauteurs basse et haute d'un contour à l'abscisse z. */
function bornes(contour: Profil, z: number): [number, number] {
  let bas = Infinity, haut = -Infinity;
  contour.forEach(([z0, y0], i) => {
    const [z1, y1] = contour[(i + 1) % contour.length];
    if ((z < z0 && z < z1) || (z > z0 && z > z1)) return;
    for (const y of Math.abs(z1 - z0) < 1e-6 ? [y0, y1] : [y0 + ((y1 - y0) * (z - z0)) / (z1 - z0)]) { bas = Math.min(bas, y); haut = Math.max(haut, y); }
  });
  return [bas, haut];
}

/** Volume tendu entre deux flancs. Les flancs sont maillés en grille pour suivre le galbe de `larg`. */
function coque(a: Atelier, contour: Profil, larg: Largeur, couleur: number, arc: Arc = DROIT, rangs = 1) {
  if (rangs > 1) {
    const fin: Profil = [];
    contour.forEach((p, i) => {
      const q = contour[(i + 1) % contour.length], n = Math.max(1, Math.ceil(Math.abs(q[0] - p[0]) / 0.13));
      for (let k = 0; k < n; k++) fin.push([p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]);
    });
    contour = fin;
  }
  const v = contour.map(([z, y]) => new THREE.Vector2(z, y));
  if (THREE.ShapeUtils.area(v) < 0) v.reverse();
  const pos: number[] = [];
  const pt = (p: { x: number; y: number }, s: number) => [s * larg(p.x, p.y), p.y - bombe(p.y, s), p.x + arc(p.x, s)];
  v.forEach((p, i) => {
    const q = v[(i + 1) % v.length];
    for (let k = 0; k < TRANCHES; k++) {
      const s0 = -1 + (2 * k) / TRANCHES, s1 = -1 + (2 * (k + 1)) / TRANCHES;
      pos.push(...pt(p, s0), ...pt(p, s1), ...pt(q, s0), ...pt(p, s1), ...pt(q, s1), ...pt(q, s0));
    }
  });
  if (rangs > 1) {
    const zs = [...new Set(v.map((p) => p.x))].sort((x, y) => x - y).filter((z, i, t) => i === 0 || i === t.length - 1 || z - t[i - 1] > 0.004);
    const cols = zs.map((z) => { const [b, h] = bornes(contour, z); return Array.from({ length: rangs + 1 }, (_, k) => ({ x: z, y: b + ((h - b) * k) / rangs })); });
    for (let i = 1; i < cols.length; i++) for (let k = 0; k < rangs; k++) {
      const A = cols[i - 1][k], B = cols[i][k], C = cols[i][k + 1], E = cols[i - 1][k + 1];
      pos.push(...pt(A, 1), ...pt(C, 1), ...pt(B, 1), ...pt(A, 1), ...pt(E, 1), ...pt(C, 1), ...pt(A, -1), ...pt(B, -1), ...pt(C, -1), ...pt(A, -1), ...pt(C, -1), ...pt(E, -1));
    }
  } else for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(v, [])) {
    pos.push(...pt(v[i], 1), ...pt(v[k], 1), ...pt(v[j], 1), ...pt(v[i], -1), ...pt(v[j], -1), ...pt(v[k], -1));
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  // Arêtes vives gardées, petites facettes lissées.
  a.ajouter(toCreasedNormals(geo, 0.55), couleur);
}

/** Peau de la caisse : de quoi poser optiques, calandre et bandes exactement sur la tôle. */
interface Peau { larg: Largeur; arc: Arc; contour: Profil; vitre: Largeur; arcVitre: Arc }

function peauDe(L: number, l: number, h: number, av: number, ar: number, r: number, o: OptionsTourisme): Peau {
  const w = l / 2, D = L / 2, bas = o.bas ?? 0.2, capot = Math.max(o.capot, 2 * r + 0.11), coffre = Math.max(o.coffre, 2 * r + 0.11), ceinture = capot + 0.07;
  const raide = o.tole || capot > 1.1 ? 0.35 : capot > 1 ? 0.65 : 1, ys = capot * 0.8, taper = o.taperVitre ?? 0.36;
  const larg: Largeur = (z, y) => {
    const b = Math.max(0, (Math.abs(z) - D * 0.66) / (D * 0.34));
    // Ailes gonflées au droit des roues, taille pincée entre les deux, épaule marquée et bas de caisse rentrant.
    const aile = Math.min(1, Math.exp(-(((z - av) / (r * 1.5)) ** 2)) + Math.exp(-(((z - ar) / (r * 1.65)) ** 2)));
    const galbe = y > ys ? (y - ys) ** 2 * 1.25 : (ys - y) ** 2 * 0.24;
    const pli = 0.014 * Math.exp(-(((y - ys) / 0.045) ** 2));
    return (w - 0.034 + raide * (0.034 * aile - 0.02 * (1 - aile) - galbe + pli)) * (1 - 0.13 * Math.min(1.2, b) ** 2.2);
  };
  const arc: Arc = (z, s) => { const b = Math.max(0, (Math.abs(z) - D * 0.55) / (D * 0.45)); return -Math.sign(z) * (z < 0 ? 0.17 : 0.11) * Math.min(1.1, b) ** 2 * Math.abs(s) ** 2.4; };
  const nezY = Math.min(capot - 0.14, Math.max(bas + 0.30, (bas + capot) * 0.60)), pb = o.pareBrise;
  const contour: Profil = [
    [-D + 0.07, bas], [-D + 0.012, bas + 0.07], [-D, bas + 0.19], [-D + 0.018, nezY - 0.05], [-D + 0.065, nezY + 0.03],
    [-D + 0.15, capot - 0.115], [-D + 0.30, capot - 0.062], [(-D + 0.30 + pb) / 2, capot - 0.02], [pb - 0.04, capot],
    [0, ceinture], [o.custode, Math.max(ceinture + 0.02, coffre)], [o.malle, coffre], [D - 0.055, coffre - 0.04],
    [D - 0.022, coffre - 0.13], [D - 0.012, (coffre + bas) / 2 + 0.02], [D, bas + 0.28], [D - 0.012, bas + 0.12], [D - 0.07, bas + 0.03],
    ...passageRoue(ar, r, bas), ...passageRoue(av, r, bas),
  ];
  const zm = (o.pareBrise + o.custode) / 2, dz = (o.custode - o.pareBrise) / 2 + 0.05;
  const vitre: Largeur = (z, y) => w - 0.135 * (0.6 + 0.4 * raide) - Math.max(0, y - ceinture) * taper - 0.055 * raide * Math.min(1, Math.abs((z - zm) / dz)) ** 2.5;
  const arcVitre: Arc = (z, s) => { const t = (z - zm) / dz; return -Math.sign(t) * (t < 0 ? 0.13 : 0.08) * Math.min(1, Math.abs(t)) ** 2 * Math.abs(s) ** 2.2; };
  void h;
  return { larg, arc, contour, vitre, arcVitre };
}

/** Pièce posée sur la face avant (-1) ou arrière (1) : elle épouse le bouclier entre s0 et s1. */
function ecusson(a: Atelier, p: Peau, face: -1 | 1, s0: number, s1: number, y0: (u: number) => number, y1: (u: number) => number, decal: number, couleur: number, nu = 8, nv = 3) {
  // Abscisse de la tôle à la hauteur y, sur la portion avant ou arrière du contour.
  const bord = p.contour.filter(([z]) => face < 0 ? z < -1.2 : z > 1.0), zDe = (y: number) => {
    let m = 0;
    for (let i = 1; i < bord.length; i++) { const [za, ya] = bord[i - 1], [zb, yb] = bord[i]; if ((y >= ya && y <= yb) || (y <= ya && y >= yb)) { const z = Math.abs(yb - ya) < 1e-6 ? za : za + ((zb - za) * (y - ya)) / (yb - ya); if (Math.abs(z) > Math.abs(m)) m = z; } }
    return m;
  };
  const g = new THREE.PlaneGeometry(1, 1, nu, nv), pos = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) + 0.5, v = pos.getY(i) + 0.5, s = s0 + (s1 - s0) * u, y = y0(u) + (y1(u) - y0(u)) * v, z = zDe(y);
    pos.setXYZ(i, s * p.larg(z, y), y - bombe(y, s) + decal * 0.35, z + p.arc(z, s) + face * decal);
  }
  if ((face < 0) === (s1 > s0)) { const id = g.getIndex()!; for (let i = 0; i < id.count; i += 3) { const t = id.getX(i); id.setX(i, id.getX(i + 1)); id.setX(i + 1, t); } }
  g.computeVertexNormals();
  a.ajouter(g, couleur);
}

/** Bande peinte qui suit exactement le dessus de la caisse. */
function ruban(a: Atelier, p: Peau, z0: number, z1: number, x: number, lg: number, couleur: number) {
  const n = 14, g = new THREE.PlaneGeometry(1, 1, 1, n), pos = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const xx = x + pos.getX(i) * lg, z = z0 + (z1 - z0) * (0.5 - pos.getY(i)), y = bornes(p.contour, z)[1], s = xx / p.larg(z, y);
    pos.setXYZ(i, xx, y - bombe(y, s) + 0.005, z + p.arc(z, s));
  }
  g.computeVertexNormals();
  a.ajouter(g, couleur);
}

/** Passage de roue circulaire centré sur l'axe (z, r) et coupé proprement à y = bas. */
function passageRoue(z: number, r: number, bas: number): Profil {
  const R = r + 0.068;
  const dy = Math.max(0, r - bas);
  const a0 = Math.asin(Math.min(0.92, dy / R));
  const n = 10;
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = -a0 + (i / n) * (Math.PI + 2 * a0);
    return [z + Math.cos(t) * R, Math.max(bas, r + Math.sin(t) * R)];
  });
}

function essieu(r: number, voie: number, l = 0.2, janteCoul = ALU) {
  const a = new Atelier();
  for (const c of [-1, 1]) roue(a, r, l, c * voie / 2, c, janteCoul);
  return a.geometrie();
}

type Jante = "cinq" | "dix" | "tole" | "ajouree";
function roue(a: Atelier, r: number, l: number, x: number, c: number, janteCoul = ALU, style: Jante = "cinq") {
  // Pneu à épaulements arrondis, creux de jante sombre, puis voile et branches
  a.rouleau(r, l * 0.72, [x, 0, 0], GOMME, 30);
  for (const s of [-1, 1]) a.ajouter(new THREE.CylinderGeometry(s > 0 ? r * 0.94 : r, s > 0 ? r : r * 0.94, l * 0.14, 30).rotateZ(Math.PI / 2 * -1).translate(x + s * l * 0.43, 0, 0), GOMME);
  a.rouleau(r * 0.70, l + 0.004, [x, 0, 0], SOMBRE, 28);
  const face = x + c * (l / 2 + 0.006);
  if (style === "tole") {
    a.rouleau(r * 0.58, 0.02, [face, 0, 0], janteCoul, 24);
    a.rouleau(r * 0.26, 0.035, [face, 0, 0], CLAIR, 20);
    for (let i = 0; i < 8; i++) { const t = (i / 8) * Math.PI * 2; a.boite([0.024, 0.045, 0.045], [face, Math.cos(t) * r * 0.45, Math.sin(t) * r * 0.45], NOIR, [t, 0, 0]); }
  } else {
    const n = style === "dix" ? 10 : style === "ajouree" ? 7 : 5;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      for (const e of style === "cinq" ? [-0.13, 0.13] : [0]) {
        a.boite([0.026, r * 0.56, style === "dix" ? 0.026 : style === "ajouree" ? 0.05 : 0.034], [face, Math.cos(t + e * 0.7) * r * 0.39, Math.sin(t + e * 0.7) * r * 0.39], janteCoul, [t + e, 0, 0]);
      }
    }
    a.rouleau(r * 0.13, 0.045, [face, 0, 0], janteCoul, 16);
    a.rouleau(r * 0.07, 0.055, [face, 0, 0], NOIR, 12);
  }
  a.tore(r * 0.685, 0.017, [x + c * l * 0.5, 0, 0], janteCoul, 30);
}

interface OptionsTourisme {
  pareBrise: number;
  toit: [number, number];
  custode: number;
  capot: number;
  coffre: number;
  malle: number;
  bas?: number;
  taperVitre?: number;
  phareStyle?: "normal" | "rond911";
  feuBandeau?: boolean;
  /** Sans pavillon ni vitres arrière. */
  decouvert?: boolean;
  /** Longueur du vitrage latéral avant tôle pleine (fourgon). */
  tole?: boolean;
  phareRond?: boolean;
}

interface Forme { peau?: Peau; corps: THREE.BufferGeometry; feux: THREE.BufferGeometry; rayon: number; voie: number; av: number; ar: number }

function tourisme(
  L: number, l: number, h: number, av: number, ar: number, r: number, coul: number,
  o: OptionsTourisme,
): Forme {
  const a = new Atelier(), f = new Atelier(), w = l / 2, D = L / 2;
  const bas = o.bas ?? 0.2;
  const capot = Math.max(o.capot, 2 * r + 0.11);
  const coffre = Math.max(o.coffre, 2 * r + 0.11);
  const ceinture = capot + 0.07;

  const peau = peauDe(L, l, h, av, ar, r, o), { vitre, arcVitre } = peau;
  coque(a, peau.contour, peau.larg, coul, peau.arc, 7);

  if (o.decouvert) {
    // Pare-brise seul, habitacle ouvert, sièges et arceaux
    coque(a, [[o.pareBrise, capot - 0.02], [o.toit[0], h - 0.03], [o.toit[0] + 0.05, h - 0.03], [o.pareBrise + 0.07, capot - 0.02]], vitre, VITRE, arcVitre);
    const z0 = o.pareBrise + 0.12, z1 = o.custode - 0.05;
    a.boite([w * 1.5, 0.03, z1 - z0], [0, ceinture + 0.012, (z0 + z1) / 2], NOIR);
    for (const c of [-1, 1]) {
      a.boite([0.44, 0.34, 0.12], [c * 0.36, ceinture + 0.13, 0.42], SOMBRE, [-0.18, 0, 0]);
      a.boite([0.22, 0.14, 0.09], [c * 0.36, ceinture + 0.34, 0.47], SOMBRE, [-0.18, 0, 0]);
      a.tube([c * 0.52, ceinture, 0.62], [c * 0.44, Math.min(h, ceinture + 0.42), 0.62], 0.022, ALU);
      a.tube([c * 0.2, ceinture, 0.62], [c * 0.28, Math.min(h, ceinture + 0.42), 0.62], 0.022, ALU);
      a.tube([c * 0.44, Math.min(h, ceinture + 0.42), 0.62], [c * 0.28, Math.min(h, ceinture + 0.42), 0.62], 0.022, ALU);
    }
  } else if (o.tole) {
    const zV = o.toit[0] + 0.85;
    coque(a, [[o.pareBrise, capot - 0.02], [o.toit[0], h - 0.03], [zV, h - 0.03], [zV, capot - 0.02]], vitre, VITRE, arcVitre, 3);
    coque(a, [[zV - 0.01, capot - 0.02], [zV - 0.01, h - 0.02], [o.toit[1], h - 0.02], [o.custode + 0.10, coffre - 0.02]], (z, y) => vitre(z, y) + 0.05, coul);
    for (const c of [-1, 1]) a.boite([0.02, 0.05, o.custode - zV - 0.2], [c * (w - 0.03), ceinture + 0.05, (zV + o.custode) / 2], SOMBRE);
    a.boite([0.02, h - bas - 0.5, 0.02], [0, (h + bas) / 2, o.custode + 0.10], SOMBRE);
  } else coque(a, [[o.pareBrise, capot - 0.02], [o.toit[0], h - 0.03], [o.toit[1], h - 0.02], [o.custode + 0.10, coffre - 0.02]], vitre, VITRE, arcVitre, 4);
  const wt = vitre(0, h), wb = vitre(0, ceinture), mil = (o.toit[0] + o.toit[1]) / 2;
  if (!o.decouvert) coque(a, [[o.toit[0] - 0.06, h + 0.01], [o.toit[0] + 0.02, h + 0.055], [mil, h + 0.075], [o.toit[1] - 0.04, h + 0.058], [o.toit[1] + 0.07, h + 0.01]], (z) => vitre(z, h) + 0.03, coul, arcVitre, 2);
  else a.tube([-wt, h, o.toit[0]], [wt, h, o.toit[0]], 0.03, coul);

  const phareY = Math.min(capot - 0.12, Math.max(bas + 0.24, (bas + capot) * 0.56));
  for (const c of [-1, 1]) {
    const V = (z: number, y: number): P3 => [c * (vitre(z, y) + 0.004), y, z + arcVitre(z, 1)];
    a.courbe([V(o.pareBrise, capot), V((o.pareBrise + o.toit[0]) / 2, (capot + h) / 2), V(o.toit[0], h)], 0.032, coul, 8);
    if (!o.decouvert) {
      a.courbe([V(o.toit[1], h), V((o.toit[1] + o.custode + 0.08) / 2, (h + coffre) / 2), V(o.custode + 0.08, coffre)], 0.046, coul, 8);
      a.tube(V(mil + 0.08, h), V(mil + 0.16, ceinture), 0.026, NOIR);
      // Jonc de vitrage
      a.courbe([V(o.toit[0] + 0.04, h - 0.03), V(mil, h - 0.03), V(o.toit[1] - 0.04, h - 0.03)], 0.012, NOIR, 10);
    }
    // Rétroviseur relié à la portière par un bras
    a.tube([c * (wb + 0.01), ceinture + 0.02, o.pareBrise + 0.34], [c * (w + 0.02), ceinture + 0.07, o.pareBrise + 0.36], 0.02, coul);
    a.galet([0.18, 0.115, 0.10], [c * (w + 0.05), ceinture + 0.09, o.pareBrise + 0.37], coul, [0, c * 0.18, 0], 0.045);
    a.boite([0.14, 0.085, 0.006], [c * (w + 0.05), ceinture + 0.09, o.pareBrise + 0.424], 0x8fa9bb, [0, c * 0.18, 0]);
    if (o.phareStyle === "rond911") {
      // Optiques ovales inclinées façon 911 sur les ailes avant
      a.bille(0.115, [c * (w * 0.72), capot - 0.08, -D + 0.32], PHARE, [0.9, 0.62, 1.35], [0.42, c * -0.18, 0]);
      a.bille(0.122, [c * (w * 0.72), capot - 0.095, -D + 0.35], NOIR, [0.92, 0.56, 1.35], [0.42, c * -0.18, 0]);
    } else if (o.phareRond) {
      a.ajouter(new THREE.CylinderGeometry(0.105, 0.105, 0.08, 18).rotateX(Math.PI / 2).translate(c * (w * 0.74), phareY, -D + 0.06 + peau.arc(-D, 0.8) * 0.9), ALU);
      a.ajouter(new THREE.CylinderGeometry(0.088, 0.088, 0.1, 18).rotateX(Math.PI / 2).translate(c * (w * 0.74), phareY, -D + 0.05 + peau.arc(-D, 0.8) * 0.9), PHARE);
    } else {
      // Optique en amande qui file sur l'aile : fond noir, deux projecteurs, signature lumineuse
      const bN = phareY - 0.05, hN = Math.min(capot - 0.10, phareY + 0.085);
      ecusson(a, peau, -1, c * 0.46, c * 0.97, (u) => bN + 0.035 * u, (u) => hN - 0.035 * (1 - u), 0.006, NOIR, 10, 4);
      for (const [s0, s1] of [[0.54, 0.65], [0.70, 0.81]]) ecusson(a, peau, -1, c * s0, c * s1, () => bN + 0.045, () => hN - 0.035, 0.012, PHARE, 4, 2);
      ecusson(a, peau, -1, c * 0.48, c * 0.955, (u) => bN + 0.012 + 0.035 * u, (u) => bN + 0.028 + 0.035 * u, 0.013, 0xffffff, 8, 1);
    }
    if (!o.feuBandeau) {
      ecusson(f, peau, 1, c * 0.55, c * 0.97, (u) => coffre - 0.24 + 0.02 * u, (u) => coffre - 0.125 + 0.015 * u, 0.008, 0xffffff, 8, 2);
      ecusson(a, peau, 1, c * 0.53, c * 0.985, (u) => coffre - 0.252 + 0.02 * u, (u) => coffre - 0.112 + 0.015 * u, 0.004, NOIR, 8, 2);
    }
  }
  if (o.feuBandeau) {
    ecusson(f, peau, 1, -0.95, 0.95, () => coffre - 0.20, () => coffre - 0.14, 0.008, 0xffffff, 20, 1);
  }
  ecusson(a, peau, -1, -0.62, 0.62, () => bas + 0.10, () => bas + 0.21, 0.004, NOIR, 14, 2);
  a.boite([0.52, 0.10, 0.03], [0, bas + 0.08, -D + 0.015], CLAIR);
  a.boite([0.52, 0.10, 0.03], [0, bas + 0.24, D + 0.005], CLAIR);
  ecusson(a, peau, 1, -0.8, 0.8, () => bas + 0.035, () => bas + 0.15, 0.005, SOMBRE, 14, 2);
  return { peau, corps: a.geometrie(), feux: f.geometrie(), rayon: r, voie: l - 0.24, av, ar };
}

/** Ce qui fait lire une carrosserie : jeux d'ouvrants, poignées, calandre, bas de caisse, arches, essuie-glaces. */
function details(a: Atelier, L: number, l: number, h: number, av: number, ar: number, r: number, coul: number, o: OptionsTourisme, portes: 2 | 4, robuste: boolean, peau: Peau) {
  const w = l / 2, D = L / 2, bas = o.bas ?? 0.2, capot = Math.max(o.capot, 2 * r + 0.11), coffre = Math.max(o.coffre, 2 * r + 0.11), ceinture = capot + 0.07;
  const flanc = (z: number, y: number) => peau.larg(z, y) + 0.002;
  const JOINT = 0x15171c, z0 = Math.max(o.pareBrise + 0.16, av + r + 0.13), z2 = Math.min(o.custode - 0.12, ar - r * 0.55), z1 = portes === 4 ? (z0 + z2) / 2 + 0.06 : Math.min(z0 + 1.25, ar - r - 0.1);
  const haut = capot - 0.05, seuil = bas + 0.13;
  for (const c of [-1, 1]) {
    const P = (z: number, y: number): P3 => [c * flanc(z, y), y - bombe(y, 1), z + peau.arc(z, 1)];
    const lie = (z0: number, y0: number, z1: number, y1: number) => Array.from({ length: 7 }, (_, i) => P(z0 + ((z1 - z0) * i) / 6, y0 + ((y1 - y0) * i) / 6));
    const joint = (pts: P3[]) => { for (let i = 1; i < pts.length; i++) if (Math.hypot(...pts[i].map((v, k) => v - pts[i - 1][k])) > 1e-3) a.tube(pts[i - 1], pts[i], 0.006, JOINT, 0.006, 5); };
    joint([...lie(z0, haut, z0 + 0.03, seuil), ...lie(z0 + 0.03, seuil, z1, seuil), ...lie(z1, seuil, z1, haut)]);
    // Portes arrière : le bas suit l'arche de roue
    if (portes === 4) joint([...lie(z1 + 0.012, seuil, Math.min(z2, ar - r - 0.12), seuil), P(z2, r * 1.75), P(z2, haut)]);
    for (const z of portes === 4 ? [z1 - 0.16, z2 - 0.16] : [z1 - 0.18]) {
      a.boite([0.022, 0.028, 0.17], [c * (flanc(z, haut - 0.09) + 0.008), haut - 0.09, z], robuste ? NOIR : coul);
      a.boite([0.008, 0.045, 0.13], [c * flanc(z, haut - 0.105), haut - 0.112, z], JOINT);
    }
    // Pli de caisse et bas de caisse
    a.boite([0.05, 0.09, ar - av - 2 * r - 0.2], [c * (flanc(0, bas + 0.05) + 0.004), bas + 0.045, (av + ar) / 2], robuste ? SOMBRE : NOIR);
    // Lèvres d'aile autour de chaque roue
    for (const z of [av, ar]) {
      const R = r + 0.072, pts: P3[] = [];
      for (let i = 0; i <= 12; i++) { const t = -0.12 + (i / 12) * (Math.PI + 0.24), zz = z + Math.cos(t) * R, y = Math.max(bas + 0.02, r + Math.sin(t) * R); pts.push([c * (flanc(zz, y) + 0.002), y, zz]); }
      a.courbe(pts, robuste ? 0.036 : 0.016, robuste ? SOMBRE : coul, 24);
    }
    // Clignotants, antibrouillards, catadioptres
    a.boite([0.02, 0.035, 0.07], [c * flanc(av + r + 0.2, 0.74), Math.min(0.74, capot - 0.12), av + r + 0.2], 0xffa21a);
    ecusson(a, peau, -1, c * 0.68, c * 0.93, () => bas + 0.08, (u) => bas + 0.17 + 0.03 * u, 0.005, NOIR, 5, 2);
    ecusson(a, peau, -1, c * 0.74, c * 0.82, () => bas + 0.105, () => bas + 0.15, 0.011, PHARE, 3, 1);
    ecusson(a, peau, 1, c * 0.55, c * 0.78, () => bas + 0.165, () => bas + 0.19, 0.006, 0xb3202c, 4, 1);
    // Essuie-glaces au pied du pare-brise
    if (!o.decouvert || h > 1.2) a.tube([c * w * 0.18, capot + 0.012, o.pareBrise - 0.02], [c * w * 0.62, capot + 0.05, o.pareBrise + 0.03], 0.007, NOIR, 0.007, 5);
    // Vitrages latéraux : montant et joint de vitre
    if (!o.decouvert) joint([[c * (peau.vitre(o.pareBrise + 0.12, ceinture) + 0.006), ceinture + 0.004, o.pareBrise + 0.22], [c * (peau.vitre(0.3, ceinture) + 0.006), ceinture + 0.004, 0.3], [c * (peau.vitre(o.custode - 0.02, ceinture) + 0.006), ceinture + 0.004, o.custode - 0.06]]);
  }
  // Capot, coffre et calandre
  // Jeux d'ouvrants posés sur la tôle, en suivant son bombé
  const dessus = (s: number, z: number): P3 => { const y = bornes(peau.contour, z)[1]; return [s * peau.larg(z, y), y - bombe(y, s) + 0.002, z + peau.arc(z, s)]; };
  const trait = (pts: P3[]) => { for (let i = 1; i < pts.length; i++) a.tube(pts[i - 1], pts[i], 0.005, JOINT, 0.005, 5); };
  const zc = -D + 0.21, fil = (n: number, f: (u: number) => P3) => trait(Array.from({ length: n + 1 }, (_, i) => f(i / n)));
  fil(14, (u) => dessus(-0.8 + 1.6 * u, zc));
  for (const c of [-1, 1]) fil(12, (u) => dessus(c * (0.8 + 0.06 * u), zc + (o.pareBrise - 0.05 - zc) * u));
  if (D - o.custode > 0.3) {
    fil(12, (u) => dessus(-0.78 + 1.56 * u, o.custode + 0.14));
    for (const c of [-1, 1]) fil(6, (u) => dessus(c * 0.78, o.custode + 0.14 + (D - 0.06 - o.custode - 0.14) * u));
  }
  // Nervures de capot
  if (!o.phareRond) for (const c of [-1, 1]) a.courbe(Array.from({ length: 6 }, (_, i) => { const p = dessus(c * (0.42 + 0.03 * i), zc + 0.08 + ((o.pareBrise - 0.12 - zc - 0.08) * i) / 5); p[1] -= 0.008; return p; }), 0.014, coul, 12);
  if (o.phareStyle !== "rond911") {
    const yg = Math.min(capot - 0.14, Math.max(bas + 0.24, (bas + capot) * 0.56)), lg = w * 0.86, hg = Math.min(0.17, (capot - bas) * 0.28);
    const sg = o.phareRond ? 0.5 : 0.42;
    ecusson(a, peau, -1, -sg, sg, () => yg - hg / 2, () => yg + hg / 2, 0.006, JOINT, 12, 3);
    for (let i = 0; i < 4; i++) { const y = yg - hg / 2 + (hg * (i + 0.5)) / 4; ecusson(a, peau, -1, -sg * 0.96, sg * 0.96, () => y - 0.006, () => y + 0.006, 0.013, robuste ? 0x59606d : ALU, 12, 1); }
    ecusson(a, peau, -1, -0.055, 0.055, () => yg - 0.045, () => yg + 0.045, 0.018, CLAIR, 2, 2);
  }
  a.ajouter(new THREE.CylinderGeometry(0.038, 0.038, 0.02, 18).rotateX(Math.PI / 2).translate(0, coffre - 0.1, D - 0.015), CLAIR);
  ecusson(a, peau, -1, -0.95, 0.95, () => bas + 0.004, () => bas + 0.045, 0.012, NOIR, 18, 1);
  if (!o.decouvert && !o.tole) a.boite([0.03, 0.06, 0.15], [0, h + 0.09, o.toit[1] - 0.12], coul, [0.2, 0, 0]);
}

function fourgon(coul: number): Forme {
  const a = new Atelier(), f = new Atelier(), D = 2.6, w = 0.99, h = 2.3;
  const larg: Largeur = (z, y) => w - Math.max(0, y - 1.1) * 0.07 - (z < -2.3 ? 0.06 : 0);
  coque(a, [[-D + 0.05, 0.26], [-D, 0.6], [-D + 0.1, 0.98], [-1.75, 1.2], [-1.0, 2.2], [-0.8, h], [D - 0.05, h], [D, 0.35], ...passageRoue(1.6, 0.35, 0.26), ...passageRoue(-1.75, 0.35, 0.26)], larg, coul);
  coque(a, [[-1.72, 1.24], [-1.06, 2.13], [-0.99, 2.13], [-1.6, 1.24]], (_z, y) => 0.93 - (y - 1.2) * 0.08, VITRE);
  for (const c of [-1, 1]) {
    a.boite([0.02, 0.6, 0.85], [c * 0.955, 1.6, -0.75], VITRE);
    a.boite([0.02, 0.05, 2.7], [c * 0.985, 0.95, 1.0], SOMBRE);
    a.boite([0.18, 0.26, 0.12], [c * 1.08, 1.45, -1.35], NOIR);
    a.boite([0.3, 0.2, 0.08], [c * 0.72, 0.86, -D + 0.05], PHARE);
    f.boite([0.14, 0.4, 0.05], [c * 0.88, 1.1, D + 0.005], 0xffffff);
  }
  a.boite([1.3, 0.2, 0.05], [0, 0.6, -D + 0.01], NOIR);
  a.boite([0.02, 1.7, 0.02], [0, 1.3, D], SOMBRE);
  a.boite([1.9, 0.14, 0.12], [0, 0.42, D], SOMBRE);
  a.boite([0.52, 0.11, 0.03], [0.3, 0.62, D + 0.01], CLAIR);
  return { corps: a.geometrie(), feux: f.geometrie(), rayon: 0.35, voie: 1.74, av: -1.75, ar: 1.6 };
}

function camion(coul: number): Forme {
  const a = new Atelier(), f = new Atelier(), D = 3.8;
  coque(a, [[-D, 0.45], [-D, 1.4], [-D + 0.22, 2.65], [-2.0, 2.75], [-2.0, 0.5], ...passageRoue(-2.75, 0.48, 0.45)], () => 1.12, coul);
  coque(a, [[-D - 0.01, 1.5], [-D + 0.17, 2.45], [-D + 0.3, 2.45], [-D + 0.12, 1.5]], () => 1.0, VITRE);
  a.boite([2.35, 2.35, 5.6], [0, 1.95, 0.98], 0xe9ebee);
  a.boite([2.37, 0.3, 5.62], [0, 1.6, 0.98], coul);
  a.boite([0.9, 0.22, 7.2], [0, 0.68, 0], SOMBRE);
  for (const c of [-1, 1]) {
    a.boite([0.02, 0.75, 0.9], [c * 1.13, 1.95, -2.85], VITRE);
    a.boite([0.36, 0.2, 0.06], [c * 0.8, 0.8, -D], PHARE);
    a.boite([0.2, 0.5, 0.12], [c * 1.25, 1.95, -3.5], NOIR);
    a.boite([0.06, 0.4, 2.2], [c * 1.1, 0.62, -0.6], ALU);
    f.boite([0.36, 0.16, 0.05], [c * 0.9, 0.66, D + 0.005], 0xffffff);
  }
  a.boite([1.7, 0.4, 0.05], [0, 1.1, -D - 0.005], NOIR);
  a.boite([2.2, 0.14, 0.1], [0, 0.52, D - 0.02], 0xd8372f);
  return { corps: a.geometrie(), feux: f.geometrie(), rayon: 0.48, voie: 1.95, av: -2.75, ar: 2.3 };
}

const TEINTES = [0xe8e9ec, 0x8d96a3, 0x2f5f9a, 0x9c3038, 0x3d6b52, 0x3a3e4a];
const CORPS = toon({ vertexColors: true }), CARROSSERIE = toon({ vertexColors: true, roughness: 0.3, metalness: 0.18 }), FEU = new THREE.MeshBasicMaterial({ color: 0x8e1f22 }), STOP = new THREE.MeshBasicMaterial({ color: 0xff3a2a });
const formes = new Map<string, Forme>();
const essieux = new Map<string, THREE.BufferGeometry>();
const garder = <K, V>(m: Map<K, V>, k: K, f: () => V) => { let v = m.get(k); if (!v) m.set(k, (v = f())); return v; };

/** Forme d'un usager aux cotes de son gabarit. Utilitaires et poids lourds partent de deux bases mises à l'échelle. */
function formeUsager(modele: string, L: number, l: number, h: number, coul: number): Forme {
  const D = L / 2;
  const echelle = (f: Forme, L0: number, l0: number, h0: number): Forme => {
    const kz = L / L0, kx = l / l0, ky = h / h0;
    return { corps: f.corps.scale(kx, ky, kz), feux: f.feux.scale(kx, ky, kz), rayon: f.rayon * ky, voie: f.voie * kx, av: f.av * kz, ar: f.ar * kz };
  };
  if (modele === "fourgon" || modele === "campingcar") return echelle(fourgon(modele === "campingcar" ? 0xeceae4 : coul), 5.2, 1.98, 2.3);
  if (modele === "porteur" || modele === "bus") return echelle(camion(coul), 7.6, 2.37, 3.125);
  const emp = L * 0.58, av = -emp / 2 - 0.04, ar = emp / 2 - 0.04, r = h > 1.6 ? 0.36 : L < 4 ? 0.3 : 0.33;
  const o: OptionsTourisme = modele === "citadine" ? { pareBrise: -0.92, toit: [-0.3, 1.32], custode: 1.56, capot: 0.9, coffre: 0.94, malle: D - 0.12 }
    : modele === "compacte" ? { pareBrise: -0.88, toit: [-0.22, 1.25], custode: 1.66, capot: 0.88, coffre: 0.92, malle: D - 0.16, bas: 0.19 }
    : modele === "suv" ? { pareBrise: -0.92, toit: [-0.3, D - 0.8], custode: D - 0.38, capot: 1.04, coffre: 1.08, malle: D - 0.14, bas: 0.3, taperVitre: 0.26 }
    : modele === "monospace" ? { pareBrise: -D * 0.6, toit: [-D * 0.26, D - 0.38], custode: D - 0.24, capot: 0.98, coffre: 0.98, malle: D - 0.12, bas: 0.22, taperVitre: 0.18 }
    : modele === "break" ? { pareBrise: -0.85, toit: [-0.15, D - 0.72], custode: D - 0.34, capot: 0.89, coffre: 0.98, malle: D - 0.14, taperVitre: 0.28 }
    : modele === "fourgonnette" ? { pareBrise: -D * 0.62, toit: [-D * 0.34, D - 0.16], custode: D - 0.16, capot: 1.0, coffre: 1.06, malle: D - 0.1, bas: 0.26, taperVitre: 0.06, tole: true }
    : modele === "pickup" ? { pareBrise: -0.98, toit: [-0.42, 0.72], custode: 0.98, capot: 1.14, coffre: 1.16, malle: D - 0.12, bas: 0.36, taperVitre: 0.18 }
    : modele === "coupe" ? { pareBrise: -0.7, toit: [-0.1, 0.7], custode: 1.5, capot: 0.84, coffre: 0.9, malle: D - 0.15, bas: 0.18 }
    : { pareBrise: -0.85, toit: [-0.15, 0.95], custode: 1.45, capot: 0.9, coffre: 0.98, malle: D - 0.25 };
  o.custode = Math.min(o.custode, D - 0.14); o.toit[1] = Math.min(o.toit[1], o.custode - 0.14);
  return tourisme(L, l, h, av, ar, r, modele === "taxi" ? 0x1c1d21 : coul, o);
}

const TMP1 = new THREE.Vector3(), TMP2 = new THREE.Vector3();
const CLIGNOTANT = new THREE.MeshBasicMaterial({ color: 0xffa21a, side: THREE.DoubleSide });
const clignotants = new Map<string, THREE.BufferGeometry>();

export class ModeleUsager {
  racine = new THREE.Group();
  readonly av: number; readonly ar: number;
  readonly couleur: number;
  endommage = false;
  private feux: THREE.Mesh; private roues: THREE.Mesh[];
  private clignos: THREE.Mesh[];
  private corpsMesh: THREE.Mesh;
  private tole: Froisseur | null = null; private demi = 0.7;
  constructor(type: number, teinte: number) {
    const coul = TEINTES[teinte % TEINTES.length], g = TYPES[type];
    this.couleur = coul;
    const f = garder(formes, `${type}-${teinte}`, () => formeUsager(g.modele, g.L, g.l, g.h, coul));
    const maille = (geo: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; this.racine.add(o); return o; };
    this.corpsMesh = maille(f.corps, CARROSSERIE); this.feux = maille(f.feux, FEU); this.av = f.av; this.ar = f.ar;
    const e = garder(essieux, `${f.rayon}-${f.voie}`, () => essieu(f.rayon, f.voie));
    this.demi = f.voie / 2;
    this.roues = [f.av, f.ar].map((z) => { const o = maille(e, CORPS); o.position.set(0, f.rayon, z); return o; });
    // Clignotants plaqués sur la tôle : leur place est mesurée sur la caisse elle-même, à l'avant et à l'arrière.
    this.clignos = [-1, 1].map((cote) => {
      const o = new THREE.Mesh(garder(clignotants, `${type}${cote}`, () => {
        const pos: number[] = [], p = f.corps.getAttribute("position"), haut = g.h > 2 ? 0.95 : 0.6;
        for (const sens of [-1, 1]) {
          // Face la plus avancée de la caisse dans la bande de hauteur des feux, du bon côté.
          let zf = -Infinity, xf = 0;
          for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i) * cote; if (Math.abs(y - haut) < 0.12 && x > g.l * 0.25) zf = Math.max(zf, p.getZ(i) * sens); }
          for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - haut) < 0.12 && p.getZ(i) * sens > zf - 0.03) xf = Math.max(xf, p.getX(i) * cote);
          const z = sens * (zf + 0.012), x0 = cote * (xf - 0.26), x1 = cote * (xf - 0.03), y0 = haut - 0.05, y1 = haut + 0.05;
          pos.push(x0, y0, z, x1, y0, z, x1, y1, z, x0, y0, z, x1, y1, z, x0, y1, z);
        }
        return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      }), CLIGNOTANT);
      o.visible = false;
      this.racine.add(o);
      return o;
    });
    this.racine.add(new THREE.Mesh(garder(halos, String(type), () => lueurs(g.L, g.l, g.h > 2 ? 0.86 : 0.68, g.h > 2 ? 0.9 : 0.8, true)), LUEUR));
    this.racine.add(creerOmbreUsager(g.l * 1.15, g.L * 1.08));
    this.racine.rotation.order = "YXZ";
  }
  /** Tôle froissable : les géométries partagées ne sont copiées qu'au premier choc. */
  private froisseur() {
    if (!this.tole) {
      const copie = (m: THREE.Mesh) => { const source = affiner(m.geometry); m.geometry = source.clone(); return { mesh: m, source }; };
      this.tole = new Froisseur([copie(this.corpsMesh), copie(this.feux), ...this.clignos.map(copie)], { vitres: [VITRE] });
    }
    this.endommage = true;
    return this.tole;
  }
  deformer(xLocal: number, zLocal: number, nxLocal: number, nzLocal: number, force: number) {
    this.froisseur().frapper(xLocal, zLocal, nxLocal, nzLocal, profondeurChoc(force), Math.min(1.5, 0.55 + force * 0.4));
  }
  pulveriser(xLocal: number, zLocal: number, nxLocal: number, nzLocal: number, intensite: number) {
    this.froisseur().frapper(xLocal, zLocal, nxLocal, nzLocal, profondeurExtreme(intensite), 1.6, true);
    // Seul l'essieu du côté du choc est arraché : l'épave reste posée sur l'autre.
    if (intensite >= 44) this.roues[Math.abs(zLocal - this.av) < Math.abs(zLocal - this.ar) ? 0 : 1].visible = false;
  }
  reparer() {
    if (!this.endommage) return;
    this.tole?.reparer();
    this.roues.forEach((r, i) => { r.visible = true; r.position.set(0, r.position.y, i ? this.ar : this.av); r.rotation.y = 0; });
    this.endommage = false;
  }
  /** -1 gauche, 1 droite, 2 feux de détresse, 0 éteints. */
  clignoter(v: number) {
    this.clignos[0].visible = v === -1 || v === 2;
    this.clignos[1].visible = v === 1 || v === 2;
  }
  freiner(v: boolean) { this.feux.material = v ? STOP : FEU; }
  tourner(t: number) {
    for (const r of this.roues) r.rotation.x = -t;
    if (this.tole) { this.tole.rafraichir(); this.caler(); }
  }
  /** Les essieux reculent et se mettent de travers avec la tôle qui les porte. */
  private caler() {
    const v = this.demi;
    this.roues.forEach((r, i) => {
      const z = i ? this.ar : this.av, g = this.tole!.deplacement(-v, 0, z, TMP1), d = this.tole!.deplacement(v, 0, z, TMP2);
      r.position.x = (g.x + d.x) * 0.5; r.position.z = z + (g.z + d.z) * 0.5; r.rotation.order = "YXZ"; r.rotation.y = Math.atan2(g.z - d.z, 2 * v + d.x - g.x);
    });
  }
}

/** Halos de phares et de feux, plus la tache de lumière devant. Une seule matière, additive, dosée par la nuit. */
const LUEUR = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
/** Graduations, aiguilles et écrans allumés la nuit : même dessin que de jour, posé juste devant et insensible à la lumière. */
const TABLEAU = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, fog: false, depthWrite: false });
TABLEAU.visible = false;
let nuitActuelle = 0;
export function allumerFeux(nuit: number) {
  if (nuit === nuitActuelle) return;
  nuitActuelle = nuit;
  LUEUR.opacity = nuit; LUEUR.visible = nuit > 0.02;
  // Rétroéclairage des compteurs, dès la pénombre.
  TABLEAU.opacity = Math.min(1, nuit * 1.6); TABLEAU.visible = nuit > 0.05;
  FEU.color.setHex(0x8e1f22).lerp(new THREE.Color(0xd8231f), nuit);
}
LUEUR.visible = false;
function lueurs(L: number, l: number, hAv: number, hAr: number, tache: boolean) {
  const pos: number[] = [], coul: number[] = [], n = 14;
  const disque = (centre: P3, a: P3, b: P3, c: P3) => {
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * Math.PI * 2, t1 = ((i + 1) / n) * Math.PI * 2;
      pos.push(...centre);
      for (const t of [t0, t1]) pos.push(...centre.map((v, k) => v + a[k] * Math.cos(t) + b[k] * Math.sin(t)));
      coul.push(...c, 0, 0, 0, 0, 0, 0);
    }
  };
  for (const s of [-1, 1]) {
    disque([s * (l / 2 - 0.26), hAv, -L / 2 - 0.05], [0.34, 0, 0], [0, 0.34, 0], [1, 0.95, 0.78]);
    disque([s * (l / 2 - 0.22), hAr, L / 2 + 0.05], [0.26, 0, 0], [0, 0.2, 0], [0.75, 0.05, 0.03]);
  }
  if (tache) disque([0, 0.07, -L / 2 - 4.6], [3.6, 0, 0], [0, 0, 5.4], [0.42, 0.39, 0.30]);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(coul, 3));
  return g;
}
const halos = new Map<string, THREE.BufferGeometry>();

/** Voiture du joueur : roues suspendues, volant, habitacle et silhouette adaptée au modèle. */
export class ModeleVoiture {
  racine = new THREE.Group();
  repereCaisse = new THREE.Group();
  private corpsGroupe = new THREE.Group();
  private zMid: number;
  private roues: { pivot: THREE.Group; roue: THREE.Mesh }[] = [];
  private feux: THREE.Mesh; private volant = new THREE.Group(); private aiguilles: THREE.Mesh[] = []; private habitacle = new THREE.Group(); private dehors: THREE.Object3D[];
  private corpsMesh: THREE.Mesh;
  private toleFaite: Froisseur | null = null; private toles: THREE.Mesh[] = []; private posRoues: [number, number][] = [];
  private aileronMesh: THREE.Mesh | null = null;

  constructor(v: Voiture) {
    const f = v.fiche, vis = f.visuel, c = this.repereCaisse;
    const avPhys = -(f.empattement - f.cgArriere), arPhys = f.cgArriere;
    // Centre la carrosserie sur le milieu géométrique de l'empattement (plus jamais de décalage d'arche !)
    this.zMid = (avPhys + arPhys) / 2;
    this.corpsGroupe.position.z = this.zMid;
    c.add(this.corpsGroupe);

    const avLoc = -f.empattement / 2;
    const arLoc = f.empattement / 2;
    const D = f.longueur / 2, w = f.largeur / 2;

    const profil: OptionsTourisme = (() => {
      switch (vis.carrosserie) {
        case "citadine": return { pareBrise: -0.92, toit: [-0.30, 1.32], custode: 1.56, capot: 0.90, coffre: 0.94, malle: D - 0.12, bas: 0.20 };
        case "compacte": return { pareBrise: -0.88, toit: [-0.22, 1.25], custode: 1.66, capot: 0.88, coffre: 0.92, malle: D - 0.16, bas: 0.19 };
        case "berline":  return { pareBrise: -0.85, toit: [-0.15, 0.95], custode: 1.52, capot: 0.89, coffre: 0.96, malle: D - 0.25, bas: 0.20 };
        case "muscle":   return { pareBrise: -0.58, toit: [0.06, 0.85], custode: 1.58, capot: 0.92, coffre: 0.96, malle: D - 0.15, bas: 0.18 };
        case "rallye":   return { pareBrise: -0.82, toit: [-0.15, 0.95], custode: 1.52, capot: 0.88, coffre: 0.94, malle: D - 0.20, bas: 0.22 };
        case "gt3rs":    return { pareBrise: -0.92, toit: [-0.26, 0.38], custode: 1.48, capot: 0.79, coffre: 0.88, malle: D - 0.10, bas: 0.14, phareStyle: "rond911", feuBandeau: true };
        case "supercar": return { pareBrise: -1.02, toit: [-0.32, 0.56], custode: 1.32, capot: 0.78, coffre: 0.88, malle: D - 0.14, bas: 0.14 };
        case "break":     return { pareBrise: -0.85, toit: [-0.15, D - 0.72], custode: D - 0.34, capot: 0.89, coffre: 0.98, malle: D - 0.14, bas: 0.20, taperVitre: 0.28 };
        case "suv":       return { pareBrise: -0.92, toit: [-0.30, D - 0.80], custode: D - 0.38, capot: 1.04, coffre: 1.08, malle: D - 0.14, bas: 0.30, taperVitre: 0.26 };
        case "monospace": return { pareBrise: -D * 0.60, toit: [-D * 0.26, D - 0.38], custode: D - 0.24, capot: Math.min(0.98, vis.hauteur * 0.6), coffre: 0.98, malle: D - 0.12, bas: 0.22, taperVitre: 0.18 };
        case "cabriolet": return { pareBrise: -0.74, toit: [-0.36, 0.30], custode: 0.86, capot: Math.min(0.84, vis.hauteur - 0.38), coffre: Math.min(0.88, vis.hauteur - 0.34), malle: D - 0.20, bas: 0.17, decouvert: true, phareRond: f.masse < 800 };
        case "pickup":    return { pareBrise: -0.98, toit: [-0.42, 0.72], custode: 0.98, capot: 1.14, coffre: 1.16, malle: D - 0.12, bas: 0.36, taperVitre: 0.18 };
        case "fourgon":   return { pareBrise: -D * 0.62, toit: [-D * 0.34, D - 0.16], custode: D - 0.16, capot: Math.min(1.14, vis.hauteur * 0.55), coffre: 1.06, malle: D - 0.10, bas: 0.26, taperVitre: 0.06, tole: true };
        case "classique": return { pareBrise: -D * 0.40, toit: [-D * 0.20, D * 0.34], custode: D * 0.62, capot: 0.76, coffre: 0.78, malle: D - 0.12, bas: 0.17, taperVitre: 0.32, phareRond: true };
        case "4x4":      return { pareBrise: -0.96, toit: [-0.38, 1.72], custode: 1.92, capot: 1.12, coffre: 1.16, malle: D - 0.12, bas: 0.34, taperVitre: 0.15 };
        default:         return { pareBrise: -0.72, toit: [-0.05, 0.62], custode: 1.38, capot: 0.86, coffre: 0.95, malle: D - 0.20, bas: 0.20 };
      }
    })();

    // Modèles courts : l'arrière du pavillon reste dans la longueur de la caisse.
    profil.custode = Math.min(profil.custode, D - 0.14); profil.toit[1] = Math.min(profil.toit[1], profil.custode - 0.14);
    const bas = profil.bas ?? 0.2;
    const capotEff = Math.max(profil.capot, 2 * f.rayonRoue + 0.11);
    const coffreEff = Math.max(profil.coffre, 2 * f.rayonRoue + 0.11);
    const forme = tourisme(f.longueur, f.largeur, vis.hauteur, avLoc, arLoc, f.rayonRoue, vis.couleur, profil);
    const maille = (geo: THREE.BufferGeometry, m: THREE.Material, p: THREE.Object3D) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
    const corps = maille(forme.corps, CARROSSERIE, this.corpsGroupe);
    this.feux = maille(forme.feux, FEU, this.corpsGroupe);
    const halo = new THREE.Mesh(lueurs(f.longueur, f.largeur, capotEff - 0.2, coffreEff - 0.14, false), LUEUR);
    halo.position.z = this.zMid; c.add(halo);
    this.corpsMesh = corps;

    const plus = new Atelier();
    const deuxPortes = ["coupe", "muscle", "gt3rs", "supercar", "cabriolet", "fourgon", "classique"].includes(vis.carrosserie) || f.longueur < 3.7;
    const robuste = ["4x4", "suv", "pickup", "fourgon"].includes(vis.carrosserie);
    details(plus, f.longueur, f.largeur, vis.hauteur, avLoc, arLoc, f.rayonRoue, vis.couleur, profil, deuxPortes ? 2 : 4, robuste, forme.peau!);
    // Bandes racing posées exactement le long du capot et du toit
    if (vis.bandes !== undefined) {
      for (const x of [-0.19, 0.19]) {
        ruban(plus, forme.peau!, -D + 0.14, profil.pareBrise - 0.05, x, 0.15, vis.bandes);
        if (D - profil.custode > 0.35 && vis.carrosserie !== "pickup") ruban(plus, forme.peau!, profil.custode + 0.14, D - 0.07, x, 0.15, vis.bandes);
        plus.boite([0.15, 0.014, profil.toit[1] - profil.toit[0] + 0.04], [x, vis.hauteur + 0.066, (profil.toit[0] + profil.toit[1]) / 2], vis.bandes);
      }
    }

    if (vis.aileron) {
      const aAil = new Atelier();
      if (vis.carrosserie === "gt3rs") {
        // Grand aileron col-de-cygne (façon 992 GT3 RS) + ducktail arrière
        const hAil = vis.hauteur + 0.05;
        const zAil = D - 0.10;
        aAil.boite([f.largeur * 0.96, 0.045, 0.34], [0, hAil, zAil], NOIR, [-0.12, 0, 0]);
        for (const s of [-1, 1]) {
          // Plaques latérales (endplates)
          aAil.boite([0.028, 0.20, 0.42], [s * f.largeur * 0.48, hAil - 0.02, zAil], NOIR);
          // Mats col-de-cygne fixés par le dessus de la lame
          aAil.courbe([
            [s * 0.34, coffreEff - 0.02, D - 0.34],
            [s * 0.34, hAil - 0.06, D - 0.24],
            [s * 0.34, hAil + 0.10, zAil - 0.04],
            [s * 0.34, hAil + 0.02, zAil + 0.02],
          ], 0.026, NOIR, 14);
        }
        // Becquet ducktail intégré sous l'aileron
        plus.boite([f.largeur * 0.72, 0.09, 0.20], [0, coffreEff + 0.03, D - 0.16], vis.couleur, [-0.28, 0, 0]);
      } else {
        const hAil = vis.carrosserie === "rallye" ? coffreEff + 0.26 : vis.carrosserie === "supercar" ? coffreEff + 0.24 : coffreEff + 0.14;
        aAil.boite([f.largeur * 0.82, 0.04, vis.carrosserie === "supercar" ? 0.30 : 0.20], [0, hAil, D - 0.14], NOIR, [-0.1, 0, 0]);
        for (const x of [-f.largeur * 0.30, f.largeur * 0.30]) {
          aAil.boite([0.04, hAil - coffreEff + 0.08, 0.14], [x, (hAil + coffreEff) / 2, D - 0.16], NOIR);
        }
      }
      this.aileronMesh = maille(aAil.geometrie(), CORPS, this.corpsGroupe);
    }

    if (vis.carrosserie === "muscle") {
      plus.boite([0.52, 0.08, 0.92], [0, capotEff + 0.02, -1.25], NOIR);
    }
    if (vis.carrosserie === "rallye") {
      plus.boite([0.46, 0.07, 0.38], [0, capotEff + 0.03, -1.15], vis.couleur);
      for (const x of [-0.46, -0.16, 0.16, 0.46]) plus.bille(0.08, [x, bas + 0.44, -D + 0.02], PHARE);
    }
    if (vis.carrosserie === "gt3rs") {
      // Lame carbone avant, extracteurs ailes, entrées d'air latérales, diffuseur & double sortie centrale
      plus.boite([f.largeur * 1.02, 0.045, 0.28], [0, bas + 0.01, -D - 0.04], NOIR);
      for (const s of [-1, 1]) {
        plus.boite([0.16, 0.04, 0.42], [s * (w - 0.18), capotEff - 0.03, avLoc], NOIR, [0.06, 0, 0]);
        plus.boite([0.06, 0.26, 0.56], [s * (w - 0.02), 0.50, 0.48], NOIR);
        plus.boite([0.12, 0.06, 0.50], [s * (w - 0.02), bas + 0.04, 0.0], NOIR);
      }
      plus.boite([f.largeur * 0.78, 0.18, 0.12], [0, bas + 0.08, D - 0.03], NOIR);
      for (const x of [-0.10, 0.10]) plus.tube([x, bas + 0.09, D - 0.02], [x, bas + 0.09, D + 0.14], 0.045, ALU);
    } else if (vis.carrosserie === "supercar") {
      for (const s of [-1, 1]) plus.boite([0.06, 0.28, 0.72], [s * (w - 0.02), 0.50, 0.45], NOIR);
      plus.boite([f.largeur * 0.75, 0.18, 0.12], [0, bas + 0.08, D - 0.03], NOIR);
    }
    if (vis.carrosserie === "4x4") {
      // Pare-buffle avant, galerie de toit et roue de secours plaquée à plat sur le hayon arrière
      plus.boite([1.28, 0.42, 0.08], [0, 0.72, -D - 0.02], NOIR);
      plus.boite([f.largeur * 0.74, 0.08, 1.8], [0, vis.hauteur + 0.07, 0.45], SOMBRE);
      const rSec = f.rayonRoue * 0.88;
      plus.ajouter(new THREE.CylinderGeometry(rSec, rSec, 0.24, 24).rotateX(Math.PI / 2).translate(0, 1.06, D + 0.11), GOMME);
      plus.ajouter(new THREE.CylinderGeometry(rSec * 0.62, rSec * 0.62, 0.26, 20).rotateX(Math.PI / 2).translate(0, 1.06, D + 0.12), vis.jantes);
      plus.ajouter(new THREE.TorusGeometry(rSec * 0.62, 0.018, 8, 22).translate(0, 1.06, D + 0.24), vis.jantes);
    }
    if (vis.carrosserie === "pickup") {
      // Benne : fond sombre, ridelles et arceau
      const z0 = profil.custode + 0.16, z1 = D - 0.14, zm = (z0 + z1) / 2, lb = z1 - z0;
      plus.boite([f.largeur * 0.80, 0.02, lb], [0, coffreEff + 0.012, zm], NOIR);
      for (const s of [-1, 1]) plus.boite([0.07, 0.13, lb + 0.08], [s * f.largeur * 0.43, coffreEff + 0.055, zm], vis.couleur);
      plus.boite([f.largeur * 0.86, 0.13, 0.06], [0, coffreEff + 0.055, z1 + 0.02], vis.couleur);
      for (const s of [-1, 1]) plus.tube([s * f.largeur * 0.38, coffreEff, z0 + 0.05], [s * f.largeur * 0.34, vis.hauteur - 0.03, z0 - 0.02], 0.035, NOIR);
      plus.tube([-f.largeur * 0.34, vis.hauteur - 0.03, z0 - 0.02], [f.largeur * 0.34, vis.hauteur - 0.03, z0 - 0.02], 0.035, NOIR);
      plus.boite([f.largeur * 0.7, 0.16, 0.07], [0, bas + 0.16, -D - 0.02], NOIR);
    }
    if (vis.carrosserie === "break" || vis.carrosserie === "suv") {
      for (const s of [-1, 1]) plus.boite([0.035, 0.04, D * 0.9], [s * f.largeur * 0.33, vis.hauteur + 0.045, D * 0.28], ALU);
    }
    if (vis.carrosserie === "suv") {
      plus.boite([f.largeur * 0.9, 0.14, 0.06], [0, bas + 0.05, -D - 0.01], SOMBRE);
      for (const s of [-1, 1]) plus.boite([0.05, 0.12, f.empattement * 0.62], [s * (w - 0.03), bas + 0.06, 0], SOMBRE);
    }
    if (!f.electrique && vis.carrosserie !== "gt3rs") {
      const xs = vis.carrosserie === "citadine" ? [0.42] : [-0.48, 0.48];
      for (const x of xs) plus.tube([x, bas + 0.07, D - 0.02], [x, bas + 0.07, D + 0.14], 0.045, ALU);
    }
    const ajouts = maille(plus.geometrie(), CORPS, this.corpsGroupe);
    this.toles = [corps, this.feux, ajouts];
    this.dehors = this.aileronMesh ? [corps, ajouts, halo, this.aileronMesh] : [corps, ajouts, halo];

    // Roues placées à leurs vraies positions physiques (-r.a)
    for (const r of v.roues) {
      const a = new Atelier(), pivot = new THREE.Group(), cote = Math.sign(r.l);
      const largPneu = vis.carrosserie === "4x4" || vis.carrosserie === "pickup" ? 0.28 : vis.carrosserie === "gt3rs" ? (r.avant ? 0.26 : 0.30) : vis.carrosserie === "supercar" ? (r.avant ? 0.25 : 0.29) : 0.22;
      const jante: Jante = vis.carrosserie === "fourgon" || vis.carrosserie === "classique" ? "tole" : ["supercar", "gt3rs", "coupe", "cabriolet"].includes(vis.carrosserie) ? "dix" : robuste ? "ajouree" : "cinq";
      roue(a, f.rayonRoue, largPneu, 0, cote, vis.jantes, jante);
      // Disque visible entre les branches ; l'étrier, lui, ne tourne pas.
      const sportif = f.freinAvant > 2000 || Boolean(f.appuiAero), etrier = new Atelier();
      etrier.boite([0.05, f.rayonRoue * 0.5, 0.075], [cote * (largPneu / 2 - 0.012), f.rayonRoue * 0.05, f.rayonRoue * (r.avant ? 0.46 : -0.46)], sportif ? 0xd8372f : 0x6a7180);
      a.rouleau(f.rayonRoue * 0.52, 0.02, [cote * (largPneu / 2 - 0.004), 0, 0], 0x8a909c, 26);
      pivot.position.set(r.l, f.rayonRoue, -r.a); this.posRoues.push([r.l, -r.a]); pivot.rotation.order = "YXZ"; c.add(pivot);
      maille(etrier.geometrie(), CORPS, pivot);
      this.roues.push({ pivot, roue: maille(a.geometrie(), CORPS, pivot) });
    }

    // Habitacle complet : plancher, planche de bord, sièges, contre-portes, ciel de toit et arrière de caisse
    const yOeil = Math.min(vis.hauteur - 0.17, capotEff + 0.30);
    const yPlanche = Math.min(yOeil - 0.29, capotEff - 0.02);
    c.userData.hauteur = vis.hauteur;
    const xC = -Math.min(0.42, f.largeur * 0.205); // siège du conducteur, selon la largeur de l'habitacle
    c.userData.oeil = [xC, yOeil, 0.30 + this.zMid];
    const h = new Atelier(), GARNITURE = 0x4a4f5e, TAPIS = 0x24272f, CUIR = f.appuiAero ? 0x23262e : 0x5a4636, CIEL = 0xa9adb5;
    const deuxPlaces = f.passagers !== undefined ? f.passagers <= 2 : vis.carrosserie === "supercar" || vis.carrosserie === "gt3rs";
    const yBas = bas + 0.05, zAv = Math.max(profil.pareBrise - 0.18, -1.35), zAr = deuxPlaces ? Math.min(0.95, profil.custode - 0.05) : Math.min(profil.custode - 0.05, 1.95), zm = (zAv + zAr) / 2, lz = zAr - zAv, li = f.largeur - 0.16;
    // Plancher, tablier, tunnel et tapis
    h.boite([li, 0.04, lz], [0, yBas, zm], TAPIS);
    h.boite([li, yPlanche - yBas, 0.05], [0, (yPlanche + yBas) / 2, zAv + 0.03], TAPIS);
    h.boite([li, 0.05, 0.42], [0, yBas + 0.12, zAv + 0.2], TAPIS, [0.5, 0, 0]);
    h.boite([0.25, 0.22, lz - 0.3], [0, yBas + 0.12, zm + 0.1], SOMBRE);
    for (const x of [-0.38, 0.38]) h.boite([0.42, 0.012, 0.6], [x, yBas + 0.028, -0.42], 0x31353f);
    // Pédalier : embrayage, frein, accélérateur
    for (const [x, haut] of (f.electrique ? [[-0.36, 0.1], [-0.24, 0.13]] : [[-0.5, 0.09], [-0.37, 0.09], [-0.24, 0.14]]) as [number, number][]) {
      h.boite([0.07, haut, 0.018], [x, yBas + 0.2, zAv + 0.42], ALU, [-0.5, 0, 0]);
      h.tube([x, yBas + 0.22, zAv + 0.4], [x, yBas + 0.4, zAv + 0.22], 0.01, NOIR);
    }
    // Planche de bord : volume galbé, casquette au-dessus des compteurs, écran central, aérateurs, boîte à gants
    const ltBord: Largeur = () => li / 2, creux: Arc = (_z, s) => 0.10 * Math.abs(s) ** 2.5;
    coque(h, [[zAv, yPlanche + 0.03], [-0.86, yPlanche + 0.055], [-0.60, yPlanche + 0.075], [-0.46, yPlanche + 0.06], [-0.405, yPlanche + 0.02], [-0.415, yPlanche - 0.03], [-0.50, yPlanche - 0.06], [zAv, yPlanche - 0.06]], ltBord, SOMBRE, creux);
    coque(h, [[-0.50, yPlanche - 0.05], [-0.425, yPlanche - 0.055], [-0.44, yPlanche - 0.15], [-0.53, yPlanche - 0.29], [-0.62, yPlanche - 0.29]], ltBord, GARNITURE, creux);
    // Bandeau décoratif et jonc, sur toute la largeur
    coque(h, [[-0.43, yPlanche - 0.012], [-0.402, yPlanche - 0.012], [-0.405, yPlanche - 0.05], [-0.43, yPlanche - 0.05]], () => li / 2 - 0.01, vis.carrosserie === "classique" ? 0x7a4a28 : 0x7c8492, creux);
    // Combiné : visière arrondie, fond, deux cadrans gradués
    const yC = yPlanche + 0.115, zC = -0.385;
    h.courbe([[xC - 0.19, yPlanche + 0.045, -0.43], [xC - 0.17, yC + 0.055, -0.40], [xC, yC + 0.085, -0.385], [xC + 0.17, yC + 0.055, -0.40], [xC + 0.19, yPlanche + 0.045, -0.43]], 0.022, NOIR, 24);
    h.galet([0.36, 0.15, 0.10], [xC, yC - 0.005, zC - 0.065], 0x0b0d11, [-0.1, 0, 0], 0.04);
    const lum = new Atelier();
    for (const c of [-1, 1]) {
      const x = xC + c * 0.085;
      lum.ajouter(new THREE.RingGeometry(0.0605, 0.0625, 36).translate(x, yC, zC - 0.004), 0x3aa0d8);
      for (let k = 0; k <= 8; k++) { const t = 3.93 - (k / 8) * 4.71; lum.boite([0.012, 0.0042, 0.001], [x + Math.cos(t) * 0.053, yC + Math.sin(t) * 0.053, zC - 0.004], c < 0 && k >= 7 ? 0xff3a28 : 0xdcecff, [0, 0, t]); }
      h.ajouter(new THREE.CylinderGeometry(0.066, 0.066, 0.008, 32).rotateX(Math.PI / 2).translate(x, yC, zC - 0.012), 0x14181f);
      h.ajouter(new THREE.TorusGeometry(0.066, 0.004, 6, 32).translate(x, yC, zC - 0.008), ALU);
      for (let k = 0; k <= 8; k++) { const t = 3.93 - (k / 8) * 4.71; h.boite([0.011, 0.0035, 0.002], [x + Math.cos(t) * 0.054, yC + Math.sin(t) * 0.054, zC - 0.006], c < 0 && k >= 7 ? 0xff4030 : 0xe8edf4, [0, 0, t]); }
      const aiguille = new THREE.Mesh(new Atelier().boite([0.05, 0.004, 0.003], [0.019, 0, 0], 0xff5a2c).bille(0.009, [0, 0, 0], NOIR, [1, 1, 0.5]).geometrie(), CORPS);
      aiguille.position.set(x, yC, zC - 0.001); this.habitacle.add(aiguille); this.aiguilles.push(aiguille);
      aiguille.add(new THREE.Mesh(new Atelier().boite([0.05, 0.0045, 0.001], [0.019, 0, 0.003], 0xff6a30).geometrie(), TABLEAU));
    }
    lum.boite([0.028, 0.043, 0.001], [xC, yC, zC - 0.004], 0x2b7fae);
    h.boite([0.03, 0.045, 0.004], [xC, yC, zC - 0.008], 0x2f5a78);
    // Écran central, molettes et aérateurs
    if (vis.carrosserie === "classique") h.galet([0.24, 0.07, 0.03], [0.02, yPlanche - 0.10, -0.42], 0x15171c, [0.1, 0, 0], 0.01);
    else {
      h.galet([0.30, 0.165, 0.022], [0.04, yPlanche + 0.115, -0.44], 0x0c0e12, [-0.16, 0, 0], 0.01);
      h.boite([0.28, 0.145, 0.004], [0.04, yPlanche + 0.117, -0.428], 0x1c3b52, [-0.16, 0, 0]);
      h.boite([0.10, 0.004, 0.003], [0.0, yPlanche + 0.10, -0.427], 0x6fd3ff, [-0.16, 0, 0.6]); h.boite([0.12, 0.004, 0.003], [0.085, yPlanche + 0.14, -0.421], 0xf5b83d, [-0.16, 0, -0.35]);
    }
    if (vis.carrosserie !== "classique") {
      lum.boite([0.27, 0.135, 0.001], [0.04, yPlanche + 0.1175, -0.4248], 0x12324a, [-0.16, 0, 0]);
      lum.boite([0.10, 0.004, 0.001], [0.0, yPlanche + 0.10, -0.4235], 0x6fd3ff, [-0.16, 0, 0.6]); lum.boite([0.12, 0.004, 0.001], [0.085, yPlanche + 0.14, -0.4185], 0xf5b83d, [-0.16, 0, -0.35]);
    }
    for (const x of [-0.05, 0.04, 0.13]) lum.ajouter(new THREE.RingGeometry(0.0195, 0.0215, 20).translate(x, yPlanche - 0.115, -0.411), 0xff8a3c);
    this.habitacle.add(new THREE.Mesh(lum.geometrie(), TABLEAU));
    for (const x of [-0.05, 0.04, 0.13]) h.ajouter(new THREE.CylinderGeometry(0.019, 0.021, 0.025, 18).rotateX(Math.PI / 2).translate(x, yPlanche - 0.115, -0.425), ALU);
    for (const x of [-li / 2 + 0.12, -0.13, 0.22, li / 2 - 0.12]) {
      const z = -0.40 + creux(0, x / (li / 2));
      h.galet([0.13, 0.055, 0.02], [x, yPlanche + 0.018, z - 0.004], NOIR, [0, 0, 0], 0.008);
      for (const e of [-0.016, 0, 0.016]) h.boite([0.115, 0.005, 0.012], [x, yPlanche + 0.018 + e, z + 0.005], ALU);
    }
    h.boite([0.40, 0.006, 0.008], [li / 4 + 0.02, yPlanche - 0.075, -0.40], NOIR); h.boite([0.09, 0.016, 0.012], [li / 4 + 0.02, yPlanche - 0.10, -0.40], ALU);
    // Console : levier, frein à main, porte-gobelets
    h.galet([0.21, 0.07, 0.66], [0, yBas + 0.245, 0.02], NOIR, [0, 0, 0], 0.025);
    h.galet([0.19, 0.09, 0.30], [0, yBas + 0.31, 0.44], CUIR, [0, 0, 0], 0.035);
    h.boite([0.17, 0.004, 0.24], [0, yBas + 0.281, -0.13], 0x7c8492);
    if (f.electrique) h.ajouter(new THREE.CylinderGeometry(0.035, 0.04, 0.03, 18).translate(0, yBas + 0.29, -0.1), ALU);
    else {
      h.ajouter(new THREE.CylinderGeometry(0.03, 0.06, 0.07, 14).translate(0, yBas + 0.3, -0.1), 0x15171c);
      h.tube([0, yBas + 0.3, -0.1], [0, yBas + 0.43, -0.07], 0.009, ALU);
      h.bille(0.028, [0, yBas + 0.45, -0.065], NOIR);
    }
    h.tube([0.05, yBas + 0.29, 0.22], [0.05, yBas + 0.37, 0.03], 0.014, NOIR);
    for (const z of [0.12, 0.22]) h.ajouter(new THREE.CylinderGeometry(0.036, 0.036, 0.01, 16).translate(-0.045, yBas + 0.279, z), 0x0c0e12);
    // Sièges avant puis banquette
    const siege = (x: number, z: number, l: number, dossier: number) => {
      const y = Math.min(yOeil - 0.68, yBas + 0.32);
      h.galet([l - 0.1, 0.13, 0.50], [x, y, z - 0.06], CUIR, [0.08, 0, 0], 0.05);
      h.galet([l - 0.1, dossier, 0.12], [x, y + dossier / 2 + 0.03, z + 0.26], CUIR, [0.2, 0, 0], 0.05);
      // Surpiqûres
      for (const k of [-1, 0, 1]) h.boite([l - 0.14, 0.004, 0.004], [x, y + dossier * (0.45 + k * 0.17), z + 0.196 - k * dossier * 0.034], SOMBRE, [0.2, 0, 0]);
      for (const s of [-1, 1]) {
        h.galet([0.10, 0.17, 0.50], [x + s * (l / 2 - 0.04), y + 0.03, z - 0.06], SOMBRE, [0.08, 0, s * 0.18], 0.045);
        h.galet([0.10, dossier * 0.82, 0.17], [x + s * (l / 2 - 0.04), y + dossier * 0.45, z + 0.215], SOMBRE, [0.2, s * 0.25, 0], 0.045);
      }
      h.boite([l - 0.08, 0.05, 0.42], [x, y - 0.10, z - 0.04], NOIR);
      return y + dossier;
    };
    for (const x of [xC, -xC]) {
      const y = siege(x, 0.36, 0.46, Math.min(0.56, yOeil - 0.42));
      for (const e of [-0.05, 0.05]) h.tube([x + e, y - 0.02, 0.70], [x + e, Math.min(y + 0.08, vis.hauteur - 0.15), 0.74], 0.007, ALU);
      h.galet([0.25, 0.15, 0.09], [x, Math.min(y + 0.1, vis.hauteur - 0.13), 0.75], CUIR, [0.15, 0, 0], 0.04);
      // Ceinture
      h.boite([0.05, 0.36, 0.006], [x + Math.sign(x) * 0.245, Math.min(y - 0.12, vis.hauteur - 0.4), 0.60], 0x15171c, [0.2, 0, 0]);
    }
    if (!deuxPlaces && zAr > 1.35) {
      const y = siege(0, Math.min(1.22, zAr - 0.36), li - 0.24, Math.min(0.52, yOeil - 0.45));
      for (const x of [-0.36, 0.36]) h.boite([0.22, 0.12, 0.07], [x, Math.min(y + 0.06, vis.hauteur - 0.13), Math.min(1.22, zAr - 0.36) + 0.36], CUIR);
    }
    // Contre-portes : panneau, accoudoir, poignée, haut-parleur, entourage de vitre
    for (const s of [-1, 1]) {
      const x = s * (w - 0.075);
      h.boite([0.05, capotEff + 0.03 - yBas, lz], [x, (capotEff + 0.03 + yBas) / 2, zm], SOMBRE);
      h.galet([0.05, 0.19, 1.10], [x - s * 0.03, capotEff - 0.12, 0.08], CUIR, [0, 0, s * 0.08], 0.024);
      h.galet([0.11, 0.06, 0.60], [x - s * 0.055, capotEff - 0.25, 0.12], GARNITURE, [0.05, 0, 0], 0.028);
      h.galet([0.07, 0.10, 0.62], [x - s * 0.04, yBas + 0.17, 0.05], SOMBRE, [0, 0, 0], 0.03);
      for (const k of [0, 1]) h.boite([0.03, 0.008, 0.035], [x - s * 0.06, capotEff - 0.217, -0.10 + k * 0.05], NOIR);
      h.boite([0.02, 0.022, 0.12], [x - s * 0.045, capotEff - 0.11, -0.22], ALU);
      h.ajouter(new THREE.CylinderGeometry(0.075, 0.075, 0.012, 20).rotateZ(Math.PI / 2).translate(x - s * 0.03, yBas + 0.2, -0.36), 0x15171c);
      h.galet([0.09, 0.045, lz], [x, capotEff + 0.045, zm], NOIR, [0, 0, 0], 0.02);
      // Rétroviseurs
      h.galet([0.19, 0.13, 0.09], [s * (w + 0.07), capotEff + 0.14, -0.42], vis.couleur, [0, 0, 0], 0.04);
      h.galet([0.155, 0.098, 0.01], [s * (w + 0.07), capotEff + 0.14, -0.372], 0x8fa9bb, [0, 0, 0], 0.004);
      // Montants
      h.tube([s * (w - 0.08), capotEff, profil.pareBrise], [s * (w - 0.24), vis.hauteur - 0.01, profil.toit[0]], 0.032, GARNITURE);
      if (!profil.decouvert) {
        const zb = Math.min(0.62, profil.toit[1] - 0.05);
        h.tube([s * (w - 0.09), capotEff, zb + 0.06], [s * (w - 0.22), vis.hauteur - 0.03, zb], 0.045, GARNITURE);
        h.tube([s * (w - 0.24), vis.hauteur - 0.03, profil.toit[1]], [s * (w - 0.1), coffreEff, profil.custode + 0.06], 0.05, GARNITURE);
        h.tube([s * (w - 0.23), vis.hauteur - 0.025, profil.toit[0]], [s * (w - 0.23), vis.hauteur - 0.025, profil.toit[1]], 0.03, GARNITURE);
      }
    }
    if (profil.decouvert) h.tube([-(w - 0.24), vis.hauteur - 0.01, profil.toit[0]], [w - 0.24, vis.hauteur - 0.01, profil.toit[0]], 0.034, GARNITURE);
    else {
      // Ciel de toit, pare-soleil, rétroviseur central, plafonnier
      h.boite([f.largeur - 0.44, 0.03, profil.toit[1] - profil.toit[0]], [0, vis.hauteur - 0.012, (profil.toit[0] + profil.toit[1]) / 2], CIEL);
      for (const x of [-0.36, 0.36]) h.boite([0.34, 0.018, 0.13], [x, vis.hauteur - 0.045, profil.toit[0] + 0.1], 0x8f939c, [0.12, 0, 0]);
      h.boite([0.12, 0.02, 0.1], [0, vis.hauteur - 0.035, profil.toit[0] + 0.28], CLAIR);
    }
    const zRetro = Math.max(profil.toit[0] + 0.02, -0.5);
    h.boite([0.24, 0.065, 0.02], [0.02, Math.min(vis.hauteur - 0.10, yOeil + 0.12), zRetro + 0.012], 0x8fa9bb);
    h.boite([0.26, 0.085, 0.03], [0.02, Math.min(vis.hauteur - 0.10, yOeil + 0.12), zRetro - 0.012], NOIR);
    // Cloison ou plage arrière, puis arrière de carrosserie visible en regardant derrière soi
    h.boite([li, coffreEff - yBas, 0.05], [0, (coffreEff + yBas) / 2, zAr], GARNITURE);
    if (profil.tole) h.boite([li, vis.hauteur - yBas - 0.05, 0.03], [0, (vis.hauteur + yBas) / 2, 1.0], 0x8d939e);
    if (D - zAr > 0.2) h.boite([li, 0.05, D - zAr - 0.1], [0, coffreEff - 0.03, (zAr + D) / 2 - 0.05], vis.couleur);
    const dessus = forme.peau!.contour.slice(3, 9);
    coque(h, [...dessus, [profil.pareBrise + 0.04, capotEff - 0.06], [-D + 0.3, bas + 0.30]], forme.peau!.larg, vis.couleur, forme.peau!.arc, 3);
    if (vis.bandes !== undefined) for (const x of [-0.19, 0.19]) ruban(h, forme.peau!, -D + 0.14, profil.pareBrise - 0.05, x, 0.15, vis.bandes);
    this.habitacle.add(new THREE.Mesh(h.geometrie(), CORPS));
    const vol = new Atelier().ajouter(new THREE.TorusGeometry(0.178, 0.0165, 12, 44), NOIR).ajouter(new THREE.TorusGeometry(0.178, 0.0195, 12, 9, 0.62).rotateZ(-0.31), 0x35302c).ajouter(new THREE.TorusGeometry(0.178, 0.0195, 12, 9, 0.62).rotateZ(Math.PI - 0.31), 0x35302c).boite([0.33, 0.034, 0.018], [0, 0, 0], SOMBRE).boite([0.034, 0.17, 0.018], [0, -0.085, 0], SOMBRE)
      .bille(0.058, [0, 0, 0.004], 0x23262e, [1.1, 0.9, 0.4]).ajouter(new THREE.CylinderGeometry(0.016, 0.016, 0.008, 16).rotateX(Math.PI / 2).translate(0, 0, 0.03), CLAIR)
      .boite([0.03, 0.012, 0.012], [0, 0.175, 0.014], 0xd8372f);
    for (const s of [-1, 1]) vol.boite([0.05, 0.03, 0.012], [s * 0.095, 0, 0.014], ALU);
    this.volant.add(new THREE.Mesh(vol.geometrie(), CORPS));
    this.volant.position.set(xC, yPlanche + 0.08, -0.17);
    this.volant.rotation.set(-0.35, 0, 0);
    this.habitacle.add(this.volant);
    this.corpsGroupe.add(this.habitacle);
    this.racine.add(c);
    c.rotation.order = "YXZ";
  }

  /** Enfonce les sommets de carrosserie autour du point d'impact local. */
  deformer(xLocal: number, zLocal: number, nxLocal: number, nzLocal: number, force: number) {
    this.tole.frapper(xLocal, zLocal - this.zMid, nxLocal, nzLocal, profondeurChoc(force), Math.min(1.5, 0.55 + force * 0.4));
  }

  /** Tôle froissable, préparée au premier choc : les grandes facettes sont recoupées pour pouvoir se plisser. */
  private get tole() {
    if (!this.toleFaite) {
      for (const m of this.toles) m.geometry = affiner(m.geometry);
      this.toleFaite = new Froisseur(this.toles.map((mesh) => ({ mesh })), { vitres: [VITRE] });
    }
    return this.toleFaite;
  }

  detacherRoue(idx: number) {
    if (this.roues[idx]) this.roues[idx].pivot.visible = false;
  }

  pulveriser(xLocal: number, zLocal: number, nxLocal: number, nzLocal: number, intensite: number) {
    this.tole.frapper(xLocal, zLocal - this.zMid, nxLocal, nzLocal, profondeurExtreme(intensite), 1.6, true);
    this.casserAileron();
  }

  casserAileron() {
    if (this.aileronMesh) {
      this.aileronMesh.userData.casse = true;
      this.aileronMesh.visible = false;
    }
  }

  reparer() {
    this.toleFaite?.reparer();
    this.roues.forEach((m, i) => { m.pivot.visible = true; m.pivot.position.x = this.posRoues[i][0]; m.pivot.position.z = this.posRoues[i][1]; });
    if (this.aileronMesh) {
      this.aileronMesh.userData.casse = false;
      this.aileronMesh.visible = true;
    }
  }

  /** Redonne à un modèle neuf l'aspect des dégâts déjà subis (après un passage à l'atelier). */
  montrerDegats(d: EtatDegats, largeur: number, longueur: number) {
    const L = longueur / 2, l = largeur / 2;
    const coups: [number, number, number, number, number][] = [
      [d.avant, 0, -L, 0, 1], [d.arriere, 0, L, 0, -1], [d.gauche, -l, 0, 1, 0], [d.droite, l, 0, -1, 0],
    ];
    for (const [force, x, z, nx, nz] of coups) if (force > 0.05) this.deformer(x, z, nx, nz, force * 1.8);
    d.roues.forEach((r, i) => { if (r >= 1) this.detacherRoue(i); });
    if (d.aileronPerdu) this.casserAileron();
  }

  suivre(v: Voiture, freine: boolean, interieur: boolean) {
    const c = this.repereCaisse, h = v.fiche.cgHauteur;
    this.racine.position.set(v.x, v.y, v.z); c.rotation.set(v.tangage, -v.cap, -v.roulis); c.position.set(0, -h, 0).applyEuler(c.rotation);
    v.roues.forEach((r, i) => {
      const m = this.roues[i];
      const deg = v.degats ? v.degats.roues[i] : 0;
      const cote = i % 2 === 0 ? -1 : 1;
      const voile = deg > 0.12 ? Math.sin(r.tour) * deg * 0.18 : 0;
      const carrossageDeg = deg > 0.12 ? cote * deg * 0.32 : 0;
      m.pivot.position.y = v.fiche.rayonRoue + Math.max(-0.09, Math.min(0.1, r.comp));
      m.pivot.rotation.y = (r.avant ? -v.braquage : 0) + voile;
      m.pivot.rotation.z = carrossageDeg;
      m.roue.rotation.x = -r.tour;
    });
    const tole = this.toleFaite;
    tole?.rafraichir();
    if (tole && !tole.intact) this.roues.forEach((m, i) => {
      const r = v.roues[i], d = tole.deplacement(r.l, 0, -r.a - this.zMid, TMP1);
      m.pivot.position.x = r.l + d.x; m.pivot.position.z = -r.a + d.z;
    });
    this.feux.material = freine ? STOP : FEU;
    this.habitacle.visible = interieur;
    for (const o of this.dehors) {
      if (o === this.aileronMesh && this.aileronMesh && !this.aileronMesh.userData.casse) o.visible = !interieur;
      else if (o !== this.aileronMesh) o.visible = !interieur;
    }
    this.volant.children[0].rotation.z = -v.braquage * 6;
    if (interieur) {
      const angle = (x: number) => 3.93 - Math.min(1.02, Math.max(0, x)) * 4.71;
      this.aiguilles[0].rotation.z = angle(v.tours / v.fiche.rupteur);
      this.aiguilles[1].rotation.z = angle((v.vitesse * 3.6) / 320);
    }
  }
}
export type { P3 };
