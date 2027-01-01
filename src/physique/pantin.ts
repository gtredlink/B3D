// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Pantin articulé du motard éjecté : 13 points reliés par des barres rigides (intégration de Verlet).
 * Il garde la vitesse d'avant le choc, comme le veut l'inertie, puis vole, rebondit, frotte et s'arrête.
 */
import type { Obstacle } from "../chocs.ts";
import { borne, G } from "./maths.ts";
import { dansEau, FLOTTEURS } from "../eau.ts";

export type P3 = [number, number, number];

export const POINTS = ["tete", "epauleG", "epauleD", "hancheG", "hancheD", "coudeG", "coudeD", "mainG", "mainD", "genouG", "genouD", "piedG", "piedD"] as const;
export type PointPantin = (typeof POINTS)[number];
const I = Object.fromEntries(POINTS.map((n, i) => [n, i])) as Record<PointPantin, number>;

/** Posture assise, en repère moto : x à droite, y au-dessus du sol, z vers l'arrière. */
const POSTURE: Record<PointPantin, P3> = {
  tete: [0, 1.56, -0.12], epauleG: [-0.19, 1.34, 0.02], epauleD: [0.19, 1.34, 0.02],
  hancheG: [-0.12, 0.88, 0.32], hancheD: [0.12, 0.88, 0.32],
  coudeG: [-0.3, 1.1, -0.12], coudeD: [0.3, 1.1, -0.12], mainG: [-0.33, 1.0, -0.36], mainD: [0.33, 1.0, -0.36],
  genouG: [-0.2, 0.78, -0.1], genouD: [0.2, 0.78, -0.1], piedG: [-0.17, 0.36, 0.12], piedD: [0.17, 0.36, 0.12],
};
/** Demi-épaisseur du corps à chaque point : casque, buste, puis membres. */
const RAYON = POINTS.map((n) => (n === "tete" ? 0.14 : /epaule|hanche/.test(n) ? 0.12 : 0.06));

const os = (a: PointPantin, b: PointPantin): [number, number] => [I[a], I[b]];
const BARRES: [number, number][] = [
  os("epauleG", "epauleD"), os("hancheG", "hancheD"), os("epauleG", "hancheG"), os("epauleD", "hancheD"), os("epauleG", "hancheD"), os("epauleD", "hancheG"),
  os("tete", "epauleG"), os("tete", "epauleD"),
  os("epauleG", "coudeG"), os("coudeG", "mainG"), os("epauleD", "coudeD"), os("coudeD", "mainD"),
  os("hancheG", "genouG"), os("genouG", "piedG"), os("hancheD", "genouD"), os("genouD", "piedD"),
];
/** Écarts minimaux : la nuque et les articulations ne se replient pas à plat. */
const BUTEES: [number, number, number][] = [
  [I.tete, I.hancheG, 0.62], [I.tete, I.hancheD, 0.62],
  [I.epauleG, I.mainG, 0.22], [I.epauleD, I.mainD, 0.22], [I.hancheG, I.piedG, 0.36], [I.hancheD, I.piedD, 0.36],
  [I.genouG, I.genouD, 0.14], [I.piedG, I.piedD, 0.12], [I.epauleG, I.genouG, 0.3], [I.epauleD, I.genouD, 0.3],
];

const PAS_PANTIN = 1 / 240;
const TRAINEE = 0.0045;       // 1/m : environ 0,55 m² de CxS pour 80 kg
const FROTTEMENT = 0.62;      // blouson sur bitume
const VMAX_CORRECTION = 12;   // m/s, pour qu'un obstacle ne catapulte pas le corps

export interface Depart {
  x: number; y: number; z: number;   // point au sol sous la moto
  cap: number; roulis: number; tangage: number;
  vx: number; vy: number; vz: number; // vitesse juste avant le choc, m/s
  /** Vitesse perdue par la moto dans le choc (m/s) : elle fait basculer le corps. 0 pour une glissade. */
  choc: number;
}
/** Boîte mobile (voiture) que le corps peut heurter ou survoler. */
export interface Boite { x: number; z: number; cap: number; dl: number; dL: number; h: number; vx: number; vz: number }
export interface Milieu {
  sol: (x: number, z: number) => number;
  autour: (x: number, z: number) => readonly Obstacle[];
  boites: readonly Boite[];
  /** Vrai au-dessus de la mer, dont la surface est à y = 0. */
  eau?: (x: number, z: number) => boolean;
}

export class Pantin {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  actif = false;
  temps = 0;
  /** Positions des points, trois valeurs chacun. */
  readonly pos = new Float64Array(POINTS.length * 3);
  private prec = new Float64Array(POINTS.length * 3);
  private longueurs: number[];
  private reste = 0;
  private calme = 0;

  constructor() {
    this.longueurs = BARRES.map(([a, b]) => {
      const p = POSTURE[POINTS[a]], q = POSTURE[POINTS[b]];
      return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    });
  }

  get repos() { return this.calme > 0.5; }
  /** Un véhicule arrive sur lui : il peut de nouveau être poussé. */
  reveiller() { this.calme = 0; }

  /** Centre du bassin et des épaules, suivi par la caméra. */
  centre(): { x: number; y: number; z: number } {
    const p = this.pos, m = (k: number) => (p[I.epauleG * 3 + k] + p[I.epauleD * 3 + k] + p[I.hancheG * 3 + k] + p[I.hancheD * 3 + k]) / 4;
    return { x: m(0), y: m(1), z: m(2) };
  }

  vitesse(): number {
    let sx = 0, sy = 0, sz = 0;
    for (const i of [I.epauleG, I.epauleD, I.hancheG, I.hancheD]) {
      sx += this.pos[i * 3] - this.prec[i * 3]; sy += this.pos[i * 3 + 1] - this.prec[i * 3 + 1]; sz += this.pos[i * 3 + 2] - this.prec[i * 3 + 2];
    }
    return Math.hypot(sx, sy, sz) / 4 / PAS_PANTIN;
  }

  arreter() { this.actif = false; }

  lancer(d: Depart) {
    this.actif = true;
    this.temps = this.reste = this.calme = 0;
    const s = Math.sin(d.cap), c = Math.cos(d.cap), sr = Math.sin(d.roulis), cr = Math.cos(d.roulis), st = Math.sin(d.tangage), ct = Math.cos(d.tangage);
    // Le guidon et le réservoir retiennent un peu le bassin et le soulèvent ; le buste, libre, bascule vers l'avant.
    const retenue = borne(d.choc / 40, 0, 0.18);
    const leve = borne(d.choc * 0.14, 0, 4.2);
    const bascule = borne(d.choc * 0.2, 0, 5.5); // rad/s
    POINTS.forEach((n, i) => {
      const [x0, y0, z0] = POSTURE[n];
      const y1 = y0 * ct - z0 * st, z1 = y0 * st + z0 * ct;     // tangage
      const x2 = x0 * cr + y1 * sr, y2 = y1 * cr - x0 * sr;     // roulis, positif à droite
      const wx = x2 * c - z1 * s, wz = x2 * s + z1 * c;
      this.pos[i * 3] = d.x + wx; this.pos[i * 3 + 1] = d.y + y2; this.pos[i * 3 + 2] = d.z + wz;
      // Rotation vers l'avant autour du bassin : le haut part en avant, l'arrière se soulève.
      const avant = bascule * (y2 - 0.9), haut = bascule * (z1 - 0.3);
      const v = [d.vx * (1 - retenue) + s * avant, d.vy + leve + haut, d.vz * (1 - retenue) - c * avant];
      for (let k = 0; k < 3; k++) this.prec[i * 3 + k] = this.pos[i * 3 + k] - v[k] * PAS_PANTIN;
    });
  }

  avancer(dt: number, m: Milieu) {
    if (!this.actif) return;
    this.temps += dt;
    this.reste = Math.min(this.reste + dt, 0.06);
    if (this.repos) return;
    const p = this.pos;
    // Relevés une fois par image : le sol varie peu sur le déplacement d'une image.
    const sols = new Float64Array(POINTS.length);
    for (let i = 0; i < POINTS.length; i++) sols[i] = m.sol(p[i * 3], p[i * 3 + 2]);
    const c = this.centre();
    const obstacles = m.autour(c.x, c.z), mouille = c.y < 1 && !!m.eau?.(c.x, c.z), boites = m.boites.filter((b) => Math.abs(b.x - c.x) < 9 && Math.abs(b.z - c.z) < 9);
    while (this.reste >= PAS_PANTIN) {
      this.reste -= PAS_PANTIN;
      this.pas(sols, obstacles, boites, mouille);
    }
    this.calme = this.vitesse() < 0.35 ? this.calme + dt : 0;
  }

  private pas(sols: Float64Array, obstacles: readonly Obstacle[], boites: readonly Boite[], mouille: boolean) {
    const e = { x: 0, y: 0, z: 0 }, p = this.pos, q = this.prec, h = PAS_PANTIN, n = POINTS.length;
    for (let i = 0; i < n; i++) {
      const a = i * 3;
      const dx = p[a] - q[a], dy = p[a + 1] - q[a + 1], dz = p[a + 2] - q[a + 2];
      const f = 1 - Math.min(0.5, TRAINEE * Math.hypot(dx, dy, dz));
      q[a] = p[a]; q[a + 1] = p[a + 1]; q[a + 2] = p[a + 2];
      p[a] += dx * f; p[a + 1] += dy * f - G * h * h; p[a + 2] += dz * f;
      if (mouille && p[a + 1] < FLOTTEURS.motard.rayon) { // la vitesse est l'écart entre deux positions
        e.x = (p[a] - q[a]) / h; e.y = (p[a + 1] - q[a + 1]) / h; e.z = (p[a + 2] - q[a + 2]) / h; dansEau(e, p[a + 1], FLOTTEURS.motard, h);
        p[a] = q[a] + e.x * h; p[a + 1] = q[a + 1] + e.y * h; p[a + 2] = q[a + 2] + e.z * h;
      }
    }
    for (let it = 0; it < 8; it++) {
      for (let k = 0; k < BARRES.length; k++) this.tendre(BARRES[k][0], BARRES[k][1], this.longueurs[k], false);
      for (const [a, b, min] of BUTEES) this.tendre(a, b, min, true);
    }
    for (let i = 0; i < n; i++) {
      this.toucherSol(i, sols[i] + RAYON[i]);
      for (const o of obstacles) this.toucherObstacle(i, o, sols[i]);
      for (const b of boites) this.toucherBoite(i, b.x, b.z, b.cap, b.dl, b.dL, sols[i] + b.h, b.vx, b.vz);
    }
  }

  private tendre(i: number, j: number, longueur: number, butee: boolean) {
    const p = this.pos, a = i * 3, b = j * 3;
    const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.hypot(dx, dy, dz) || 1e-6;
    if (butee && d >= longueur) return;
    const k = ((d - longueur) / d) * 0.5;
    p[a] += dx * k; p[a + 1] += dy * k; p[a + 2] += dz * k;
    p[b] -= dx * k; p[b + 1] -= dy * k; p[b + 2] -= dz * k;
  }

  private toucherSol(i: number, y: number) {
    const p = this.pos, q = this.prec, a = i * 3;
    if (p[a + 1] >= y) return;
    const enfonce = y - p[a + 1], vy = p[a + 1] - q[a + 1];
    p[a + 1] = y;
    // Rebond faible, puis frottement de Coulomb : il ne retire jamais plus que la vitesse présente.
    q[a + 1] = y + Math.min(0, vy) * 0.18;
    const dx = p[a] - q[a], dz = p[a + 2] - q[a + 2], d = Math.hypot(dx, dz);
    if (d < 1e-9) return;
    const perte = Math.min(1, (FROTTEMENT * Math.max(enfonce, -Math.min(0, vy) * 0.5)) / d);
    q[a] += dx * perte; q[a + 2] += dz * perte;
  }

  /** Repousse un point hors d'une surface verticale de normale (nx, nz), avec un rebond amorti. */
  private repousser(i: number, nx: number, nz: number, prof: number, vx = 0, vz = 0) {
    const p = this.pos, q = this.prec, a = i * 3, h = PAS_PANTIN;
    const sortie = Math.min(prof, VMAX_CORRECTION * h + 0.02);
    const dx = p[a] - q[a] - vx * h, dz = p[a + 2] - q[a + 2] - vz * h, vn = dx * nx + dz * nz;
    p[a] += nx * sortie; p[a + 2] += nz * sortie;
    const k = vn < 0 ? -1.2 * vn : 0;
    const tx = dx - vn * nx, tz = dz - vn * nz;
    q[a] = p[a] - (vx * h + (vn + k) * nx + tx * 0.985);
    q[a + 2] = p[a + 2] - (vz * h + (vn + k) * nz + tz * 0.985);
  }

  private toucherObstacle(i: number, o: Obstacle, sol: number) {
    const a = i * 3, x = this.pos[a], z = this.pos[a + 2], y = this.pos[a + 1];
    if (o.yMin !== undefined && y < o.yMin) return;
    if (o.yMax !== undefined && y > o.yMax) return;
    if (o.forme === "boite") return this.toucherBoite(i, o.x, o.z, o.cap, o.dl, o.dL, sol + 6, 0, 0);
    // Les glissières se passent par-dessus : 80 cm de haut.
    if (/rail|parapet/.test(o.nom) && y > sol + 0.85) return;
    let cx: number, cz: number;
    if (o.forme === "segment") {
      const ex = o.x2 - o.x1, ez = o.z2 - o.z1, t = borne(((x - o.x1) * ex + (z - o.z1) * ez) / (ex * ex + ez * ez || 1), 0, 1);
      cx = o.x1 + ex * t; cz = o.z1 + ez * t;
    } else { cx = o.x; cz = o.z; }
    const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz), r = o.r + RAYON[i];
    if (d < r && d > 1e-6) this.repousser(i, dx / d, dz / d, r - d);
  }

  private toucherBoite(i: number, bx: number, bz: number, cap: number, dl: number, dL: number, haut: number, vx: number, vz: number) {
    const a = i * 3, dx = this.pos[a] - bx, dz = this.pos[a + 2] - bz, s = Math.sin(cap), c = Math.cos(cap), r = RAYON[i];
    const la = dx * c + dz * s, lo = dx * s - dz * c;
    const pl = dl + r - Math.abs(la), pL = dL + r - Math.abs(lo), ph = haut + r - this.pos[a + 1];
    if (pl <= 0 || pL <= 0 || ph <= 0) return;
    // Arrivé par le dessus : le corps glisse sur le toit. Sinon, il heurte le flanc le plus proche.
    if (ph < Math.min(pl, pL) || ph < 0.25) {
      this.toucherSol(i, haut + r);
    } else if (pl < pL) this.repousser(i, Math.sign(la) * c, Math.sign(la) * s, pl, vx, vz);
    else this.repousser(i, Math.sign(lo) * s, -Math.sign(lo) * c, pL, vx, vz);
  }
}
