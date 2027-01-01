// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Coque de carrosserie : une surface continue tendue sur des lignes de style (profil de toit, ceinture, ligne de
 * caractère, bas de caisse, vue de dessus, inclinaison des vitres), maillée en demi-coque puis découpée proprement
 * le long de contours implicites (vitres, ouvrants, optiques, passages de roue).
 */
import * as THREE from "three";

/** Ligne brisée aux angles adoucis : points [z, y, demi-longueur du raccord]. Renvoie y(z), constante au-delà des bouts. */
export function ligne(pts: [number, number, number?][]): (z: number) => number {
  const n = pts.length;
  const d = pts.map((p, i) => (i === 0 || i === n - 1 ? 0 : Math.max(0, Math.min(p[2] ?? 0, 0.5 * (p[0] - pts[i - 1][0]), 0.5 * (pts[i + 1][0] - p[0])))));
  const droit = (i: number, z: number) => { const a = pts[i], b = pts[i + 1], t = (z - a[0]) / Math.max(1e-9, b[0] - a[0]); return a[1] + (b[1] - a[1]) * t; };
  return (z) => {
    if (z <= pts[0][0]) return pts[0][1];
    if (z >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0;
    while (i < n - 2 && z > pts[i + 1][0]) i++;
    // Raccord autour du point i (début du segment) ou i + 1 (fin).
    for (const k of [i, i + 1]) if (d[k] > 0 && Math.abs(z - pts[k][0]) < d[k]) {
      const t = (z - (pts[k][0] - d[k])) / (2 * d[k]), yA = droit(k - 1, pts[k][0] - d[k]), yB = droit(k, pts[k][0] + d[k]);
      return (1 - t) * (1 - t) * yA + 2 * t * (1 - t) * pts[k][1] + t * t * yB;
    }
    return droit(i, z);
  };
}

export const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Matières : les huit premières partagent un seul matériau (palette), les autres ont leur maillage. */
export const M = { PEINTURE: 0, LAQUE: 1, PLASTIQUE: 2, CHROME: 3, GOMME: 4, ALU: 5, TISSU: 6, FONTE: 7, VERRE: 10, FEU: 11, PHARE: 12, CLIGNO: 13, VIDE: 15 } as const;
/** Nappes de la coque. */
export const N = { DESSOUS: 0, FLANC: 1, VITRE: 2, DESSUS: 3, AJOUT: 4 } as const;
/** Ouvrants et pièces détachables. */
export const P = { AUCUN: 0, CAPOT: 1, PC_AV: 2, PC_AR: 3, PORTE: 4, COFFRE: 5, RETRO: 6, AILERON: 7, MOTEUR: 8 } as const;

/** Lignes de style d'une caisse. Toutes les cotes en mètres, z croissant vers l'arrière. */
export interface Plan {
  zAv: number; zAr: number; l: number;
  /** Profil du dessus sur l'axe, creux du dessus de l'axe à la rive, ceinture de caisse, bas de caisse, ligne de caractère. */
  toit: (s: number) => number; chute: (s: number) => number; ceinture: (s: number) => number; bas: (s: number) => number; caractere: (s: number) => number;
  /** Coins en vue de dessus : profondeur et exposant (2 = rond, 5 = carré). */
  aAv: number; nAv: number; aAr: number; nAr: number;
  /** Recul de la face avant et avancée de la face arrière selon la hauteur. */
  inclAv: (y: number) => number; inclAr: (y: number) => number;
  /** Rentrée du bas de caisse, rayon du bas, dévers jusqu'à la ceinture, épaule entre caractère et ceinture. */
  rentre: number; rBas: number; devers: number; epaule: number;
  /** Pli de caisse : creux (m) juste sous la ligne de caractère, qui accroche une ombre tout le long du flanc. */
  pli?: number;
  /** Inclinaison des vitres latérales (m par m), cintre du pare-brise et de la lunette vus de dessus. */
  tumble: number; cintre: (s: number) => number;
  /** Exposant du dessus : 2,5 = bombé, 6 = plat à rives marquées. */
  mDessus: (s: number) => number;
  /** Taille de guêpe : part de largeur retirée le long de la caisse. */
  pince: (s: number) => number;
  roues: { z: number; r: number; arche: number; elarg: number }[];
  /** Relief de l'arche. */
  evase: number;
  /** Ailes rapportées : relief au bord de l'arche (m), portée du raccord (m), vrai = méplat carré au lieu d'un arrondi. */
  ailes?: readonly [number, number, boolean?];
  /** Dôme de capot : relief selon la station et l'écart à l'axe. */
  dome?: (s: number, x: number) => number;
  /** Ailes avant en torpille : hauteur et écart à l'axe de la crête, largeur du raccord au capot, retombée jusqu'à la rive, part (0 à 1) selon la station. */
  torpilles?: { y: (s: number) => number; x: (s: number) => number; pied: number; retombee: number; part: (s: number) => number; /** Bandes du capot, d'une crête à l'axe (14 d'office) : moins quand il est déjà très découpé. */ bandes?: number };
  /** Creux et bosses du flanc : centre (z, y), demi-étendues, profondeur (négative = bosse), en mètres. */
  creux?: readonly (readonly [number, number, number, number, number])[];
  /** Finesse du maillage (1 = joueur). */
  q: number;
}

/** Soupe de triangles non indexée avec matière, nappe, pièce et couleur par triangle, découpable sur place. Sommet = 9 nombres : position, normale, trois paramètres. */
export class Soupe {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  v = new Float32Array(27 * 4096); nt = 0;
  m = new Uint8Array(4096); n = new Uint8Array(4096); p = new Uint8Array(4096); c = new Uint32Array(4096);
  /** Étiquette de travail des découpes successives. */
  e = new Uint16Array(4096); private gen = 0;
  /** Zone de détail (optique, calandre) : héritée par les morceaux découpés. */
  z = new Uint16Array(4096); private zones = 0;
  zone() { return ++this.zones; }
  private place(k: number) {
    if (this.nt + k <= this.m.length) return;
    const cap = Math.max(this.m.length * 2, this.nt + k);
    const v = new Float32Array(cap * 27); v.set(this.v); this.v = v;
    const m = new Uint8Array(cap); m.set(this.m); this.m = m;
    const n = new Uint8Array(cap); n.set(this.n); this.n = n;
    const p = new Uint8Array(cap); p.set(this.p); this.p = p;
    const c = new Uint32Array(cap); c.set(this.c); this.c = c;
    const e = new Uint16Array(cap); e.set(this.e); this.e = e;
    const z = new Uint16Array(cap); z.set(this.z); this.z = z;
  }
  /** Ajoute un triangle à partir de trois sommets de 9 nombres pris dans `src`. */
  tri(src: ArrayLike<number>, a: number, b: number, c: number, m: number, n: number, p = 0, coul = 0) {
    this.place(1);
    const o = this.nt * 27, v = this.v;
    for (let k = 0; k < 9; k++) { v[o + k] = src[a + k]; v[o + 9 + k] = src[b + k]; v[o + 18 + k] = src[c + k]; }
    this.m[this.nt] = m; this.n[this.nt] = n; this.p[this.nt] = p; this.c[this.nt] = coul; this.z[this.nt] = 0; this.e[this.nt] = 0;
    return this.nt++;
  }
  /** Ajoute une géométrie three (détails), éventuellement transformée. */
  geo(g: THREE.BufferGeometry, m: number, coul = 0, mat?: THREE.Matrix4, p = 0) {
    let h = g.index ? g.toNonIndexed() : g;
    if (mat) h = h.applyMatrix4(mat);
    const pos = h.getAttribute("position").array as Float32Array, nor = h.getAttribute("normal")?.array as Float32Array | undefined, nb = pos.length / 9;
    this.place(nb);
    for (let t = 0; t < nb; t++) {
      const o = this.nt * 27;
      for (let s = 0; s < 3; s++) {
        const i = (t * 3 + s) * 3, d = o + s * 9;
        this.v[d] = pos[i]; this.v[d + 1] = pos[i + 1]; this.v[d + 2] = pos[i + 2];
        this.v[d + 3] = nor ? nor[i] : 0; this.v[d + 4] = nor ? nor[i + 1] : 1; this.v[d + 5] = nor ? nor[i + 2] : 0;
        this.v[d + 6] = this.v[d + 7] = this.v[d + 8] = 0;
      }
      this.m[this.nt] = m; this.n[this.nt] = N.AJOUT; this.p[this.nt] = p; this.c[this.nt] = coul; this.nt++;
    }
    return this;
  }
  /**
   * Coupe les triangles retenus par `sur` le long de f = 0 (f reçoit l'indice du sommet dans `v`) et appelle `fait`
   * sur chaque morceau du côté négatif. Les morceaux restent des triangles ; rien n'est déplacé.
   */
  couper(f: (k: number) => number, sur: (t: number) => boolean, fait?: (t: number) => void) {
    const fin = this.nt, tmp = new Float32Array(45), F = [0, 0, 0];
    for (let t = 0; t < fin; t++) {
      if (!sur(t)) continue;
      const o = t * 27;
      F[0] = f(o); F[1] = f(o + 9); F[2] = f(o + 18);
      const neg = +(F[0] < 0) + +(F[1] < 0) + +(F[2] < 0);
      if (neg === 0) continue;
      if (neg === 3) { fait?.(t); continue; }
      // Fait tourner le triangle pour que le sommet seul de son côté soit le premier.
      const seulNeg = neg === 1, r = (F[0] < 0) === seulNeg ? 0 : (F[1] < 0) === seulNeg ? 1 : 2;
      const ia = o + r * 9, ib = o + ((r + 1) % 3) * 9, ic = o + ((r + 2) % 3) * 9, fa = F[r], fb = F[(r + 1) % 3], fc = F[(r + 2) % 3];
      const tb = fa / (fa - fb), tc = fa / (fa - fc);
      let v = this.v;
      // tmp : A, B, C, AB, AC
      for (let k = 0; k < 9; k++) { tmp[k] = v[ia + k]; tmp[9 + k] = v[ib + k]; tmp[18 + k] = v[ic + k]; tmp[27 + k] = v[ia + k] + (v[ib + k] - v[ia + k]) * tb; tmp[36 + k] = v[ia + k] + (v[ic + k] - v[ia + k]) * tc; }
      for (const q of [27, 36]) { const l = Math.hypot(tmp[q + 3], tmp[q + 4], tmp[q + 5]) || 1; tmp[q + 3] /= l; tmp[q + 4] /= l; tmp[q + 5] /= l; }
      const m = this.m[t], n = this.n[t], p = this.p[t], c = this.c[t];
      // Pointe (A, AB, AC) à la place du triangle, puis le quadrilatère (AB, B, C, AC) en deux triangles.
      for (let k = 0; k < 9; k++) { v[o + k] = tmp[k]; v[o + 9 + k] = tmp[27 + k]; v[o + 18 + k] = tmp[36 + k]; }
      const t1 = this.tri(tmp, 27, 9, 18, m, n, p, c), t2 = this.tri(tmp, 27, 18, 36, m, n, p, c);
      this.e[t1] = this.e[t2] = this.e[t]; this.z[t1] = this.z[t2] = this.z[t];
      v = this.v;
      if (fait) { if (seulNeg) fait(t); else { fait(t1); fait(t2); } }
    }
  }
  /** Intersection de demi-espaces f_i < d : découpe successivement et appelle `fait` sur ce qui reste dedans. Renvoie l'étiquette posée. */
  inter(fs: ((k: number) => number)[], sur: (t: number) => boolean, d: number, fait?: (t: number) => void) {
    let avant = 0;
    fs.forEach((f, i) => {
      const g = (this.gen = (this.gen % 65000) + 1), a = avant, dernier = i === fs.length - 1;
      this.couper((k) => f(k) - d, i === 0 ? sur : (t) => this.e[t] === a, (t) => { this.e[t] = g; if (dernier) fait?.(t); });
      avant = g;
    });
    return avant;
  }
  /** Zone bordée d'un joint de demi-largeur `w` : `fait` sur l'intérieur, le liseré prend la couleur `joint` (ou reste tel quel si null). */
  ouvrant(fs: ((k: number) => number)[], sur: (t: number) => boolean, w: number, fait?: (t: number) => void, joint: number | null = 0x08090b, mJoint: number = M.PLASTIQUE, si?: (t: number) => boolean) {
    const dehors = this.inter(fs, sur, w);
    // Les chutes de chaque coupe gardent l'étiquette de l'étape où elles sont tombées : toutes appartiennent au joint.
    const etapes = new Set<number>([dehors]);
    for (let i = 1, g = this.gen; i < fs.length; i++) etapes.add((g = (g % 65000) + 1));
    const dedans = this.inter(fs, (t) => this.e[t] === dehors, -w, fait);
    if (joint !== null) for (let t = 0; t < this.nt; t++) if (etapes.has(this.e[t]) && sur(t) && (!si || si(t))) { this.m[t] = mJoint; this.c[t] = joint; }
    return dedans;
  }
  /**
   * Recoupe les arêtes plus longues que `pas` dont le milieu est dans la zone `dans` : de quoi dessiner un détail fin.
   * La règle ne dépend que de l'arête, donc deux triangles voisins la coupent au même point.
   */
  raffiner(sur: (t: number) => boolean, dans: (x: number, y: number, z: number) => boolean, pas: number) {
    const p2 = pas * pas, T = new Float32Array(54);
    for (let passe = 0; passe < 2; passe++) {
      const fin = this.nt;
      let coupe = false;
      for (let t = 0; t < fin; t++) {
        if (!sur(t)) continue;
        const o = t * 27;
        let v = this.v, n = 0;
        const c = [false, false, false];
        for (let i = 0; i < 3; i++) {
          const a = o + i * 9, b = o + ((i + 1) % 3) * 9, dx = v[a] - v[b], dy = v[a + 1] - v[b + 1], dz = v[a + 2] - v[b + 2];
          if (dx * dx + dy * dy + dz * dz > p2 && dans((v[a] + v[b]) / 2, (v[a + 1] + v[b + 1]) / 2, (v[a + 2] + v[b + 2]) / 2)) { c[i] = true; n++; }
        }
        if (!n) continue;
        coupe = true;
        // T : les trois sommets puis les trois milieux (milieu i entre i et i + 1).
        for (let k = 0; k < 27; k++) T[k] = v[o + k];
        for (let i = 0; i < 3; i++) {
          const a = i * 9, b = ((i + 1) % 3) * 9, d = 27 + i * 9;
          for (let k = 0; k < 9; k++) T[d + k] = (T[a + k] + T[b + k]) / 2;
          const l = Math.hypot(T[d + 3], T[d + 4], T[d + 5]) || 1; T[d + 3] /= l; T[d + 4] /= l; T[d + 5] /= l;
        }
        const m = this.m[t], na = this.n[t], p = this.p[t], co = this.c[t], e = this.e[t];
        const lots: number[][] = [];
        if (n === 3) lots.push([0, 27, 45], [27, 9, 36], [45, 36, 18], [27, 36, 45]);
        else if (n === 1) { const k = c.indexOf(true), A = k * 9, B = ((k + 1) % 3) * 9, C = ((k + 2) % 3) * 9, M0 = 27 + k * 9; lots.push([A, M0, C], [M0, B, C]); }
        else { const k = c.indexOf(false), A = k * 9, B = ((k + 1) % 3) * 9, C = ((k + 2) % 3) * 9, mb = 27 + ((k + 1) % 3) * 9, ma = 27 + ((k + 2) % 3) * 9; lots.push([C, ma, mb], [ma, A, mb], [A, B, mb]); }
        lots.forEach((l, i) => {
          if (i === 0) { v = this.v; for (let k = 0; k < 9; k++) { v[o + k] = T[l[0] + k]; v[o + 9 + k] = T[l[1] + k]; v[o + 18 + k] = T[l[2] + k]; } }
          else { const u = this.tri(T, l[0], l[1], l[2], m, na, p, co); this.e[u] = e; this.z[u] = this.z[t]; }
        });
      }
      if (!coupe) break;
    }
  }
  /** Ajoute un triangle libre (sommets de 9 nombres), retourné s'il le faut pour faire face à la normale du premier sommet. */
  facette(a: number[], b: number[], c: number[], m: number, coul: number, p = 0) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const d = (uy * vz - uz * vy) * a[3] + (uz * vx - ux * vz) * a[4] + (ux * vy - uy * vx) * a[5];
    return this.tri(d >= 0 ? [...a, ...b, ...c] : [...a, ...c, ...b], 0, 9, 18, m, N.AJOUT, p, coul);
  }
  /** Recopie un triangle avec une autre matière. */
  copie(t: number, m: number, coul: number) { const u = this.tri(this.v, t * 27, t * 27 + 9, t * 27 + 18, m, N.AJOUT, this.p[t], coul); return u; }
  /** Enfonce le long de la normale les sommets des triangles marqués, de `prof(k)` mètres. */
  enfoncer(tris: number[], prof: (k: number) => number) {
    const v = this.v;
    for (const t of tris) for (let s = 0; s < 3; s++) { const k = t * 27 + s * 9, d = prof(k); v[k] -= v[k + 3] * d; v[k + 1] -= v[k + 4] * d; v[k + 2] -= v[k + 5] * d; }
  }
  /** Complète par symétrie : les triangles sont recopiés en x opposé (sens inversé). */
  miroir() {
    const fin = this.nt;
    this.place(fin);
    const v = this.v;
    for (let t = 0; t < fin; t++) {
      const o = t * 27, d = this.nt * 27;
      for (let s = 0; s < 3; s++) {
        const a = o + [0, 2, 1][s] * 9, b = d + s * 9;
        for (let k = 0; k < 9; k++) v[b + k] = v[a + k];
        v[b] = -v[b]; v[b + 3] = -v[b + 3];
      }
      this.m[this.nt] = this.m[t]; this.n[this.nt] = this.n[t]; this.p[this.nt] = this.p[t]; this.c[this.nt] = this.c[t]; this.z[this.nt] = this.z[t]; this.nt++;
    }
  }
}

/** Surface de la caisse, interrogeable en tout point, et son maillage. */
export class Carene {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly p: Plan;
  /** Demi-largeur hors ailes. */
  readonly w0: number;
  constructor(p: Plan) { this.p = p; this.w0 = p.l / 2 - Math.max(0, ...p.roues.map((r) => r.elarg)) - (p.ailes?.[0] ?? 0) * 0.8; }

  /** Part de largeur restante dans les coins avant et arrière, 0 au bout. */
  coin(s: number) {
    const p = this.p, a = s - p.zAv, b = p.zAr - s;
    let f = 1;
    if (a < p.aAv) f = Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, 1 - a / p.aAv), p.nAv)), 1 / p.nAv);
    if (b < p.aAr) f = Math.min(f, Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, 1 - b / p.aAr), p.nAr)), 1 / p.nAr));
    return f;
  }
  /** Demi-largeur au plus large. */
  demi(s: number) {
    const p = this.p;
    let w = this.w0 * (1 - p.pince(s));
    for (const r of p.roues) w += r.elarg * Math.exp(-(((s - r.z) / (r.arche * 1.5)) ** 2));
    return w * this.coin(s);
  }
  rive(s: number) {
    const p = this.p, t = p.torpilles, axe = p.toit(s - p.cintre(s)), y = axe - p.chute(s) * this.coin(s), k = t ? t.part(s) : 0;
    return k > 0 ? y + (Math.max(t!.y(s) - t!.retombee, axe - 0.02) - y) * k : y;
  }
  haut(s: number) {
    const c = this.p.ceinture(s), r = this.rive(s), t = this.p.torpilles;
    // Sur un nez à torpilles, le flanc monte jusqu'à la rive : pas de gorge entre l'aile et son épaule.
    return Math.min(t && r > c ? c + (r - c) * t.part(s) : c, r);
  }
  /** Décalage en z d'un point de la station s à la hauteur y (faces avant et arrière inclinées). */
  decal(s: number, y: number) {
    const p = this.p, a = Math.max(0, 1 - (s - p.zAv) / p.aAv), b = Math.max(0, 1 - (p.zAr - s) / p.aAr);
    return (a > 0 ? p.inclAv(y) * a : 0) - (b > 0 ? p.inclAr(y) * b : 0);
  }
  /** Demi-largeur du flanc à la hauteur y, entre bas de caisse et ceinture. */
  flanc(s: number, y: number, w = this.demi(s)) {
    const p = this.p, yb = p.bas(s), yc = this.haut(s), k = this.coin(s);
    const yk = Math.min(yc - 0.02, Math.max(yb + 0.05, p.caractere(s))), rb = Math.min(p.rBas, (yk - yb) * 0.6) * k;
    const haut = (y - yb) / Math.max(1e-6, yc - yb);
    let r = p.devers * k * haut * haut;
    if (y < yk) {
      const t = (yk - y) / (yk - yb);
      r += p.rentre * k * t * t;
      if (p.pli) r += p.pli * k * (1 - Math.exp(-(yk - y) / 0.045)) * (1 - t);
      if (y - yb < rb) r += rb - Math.sqrt(Math.max(0, rb * rb - (rb - (y - yb)) ** 2));
    } else {
      const t = (y - yk) / Math.max(1e-6, yc - yk);
      r += p.epaule * k * t * (0.35 + 0.65 * t);
    }
    let x = w - r;
    for (const [z, h, rz, ry, prof] of p.creux ?? []) { const e = ((s - z) / rz) ** 2 + ((y - h) / ry) ** 2; if (e < 6) x -= prof * k * Math.exp(-e); }
    // Relief des arches : la tôle se soulève en approchant de la découpe.
    for (const a of p.roues) {
      const d = Math.hypot(s - a.z, y - a.r) - a.arche;
      if (d < 0.25) x += p.evase * k * Math.exp(-((Math.max(0, d) / 0.07) ** 2));
      if (p.ailes) {
        const [relief, portee, carre] = p.ailes, u = Math.max(0, carre ? Math.max(Math.abs(s - a.z) - a.arche - portee, y - a.r - a.arche - portee * 0.6) / 0.05 : d / portee);
        if (u < 3) x += relief * k * Math.exp(-u * u);
      }
    }
    return x;
  }
  /** Demi-largeur du vitrage latéral à la hauteur y (au-dessus de la ceinture). */
  vitre(s: number, y: number) {
    const yc = this.haut(s), yr = this.rive(s), h = Math.max(1e-6, yr - yc), t = Math.min(1, Math.max(0, (y - yc) / h));
    return this.flanc(s, yc) - this.p.tumble * (y - yc) - 0.03 * this.coin(s) * t * t * Math.min(1, h / 0.3);
  }
  /** Hauteur du dessus (capot, pare-brise, pavillon, lunette, malle) à l'abscisse x. */
  dessus(s: number, x: number) {
    const yr = this.rive(s), xr = this.vitre(s, yr);
    return this.galbe(s, xr > 1e-5 ? Math.min(1, Math.abs(x) / xr) : 1, yr, xr);
  }
  /** Même hauteur, repérée par la part q de la demi-largeur à la rive (0 sur l'axe, 1 à la rive). */
  galbe(s: number, q: number, yr: number, xr: number) {
    const p = this.p, axe = p.toit(s - p.cintre(s) * q * q), y = yr + (axe - yr) * Math.pow(Math.max(0, 1 - Math.pow(q, p.mDessus(s))), 1 / p.mDessus(s)), t = p.torpilles, k = t ? t.part(s) : 0;
    if (!(k > 0)) return p.dome ? y + p.dome(s, xr * q) : y;
    // Capot plat et bas entre deux crêtes rondes : pied concave côté capot, épaule en quart d'ellipse côté dehors.
    const xc = Math.max(0, Math.min(t!.x(s), xr - 0.07)), yc = Math.max(t!.y(s), axe), a = xr * q;
    // Au bout du nez, sans largeur, le dessus reste un segment de la rive à l'axe (sans quoi un jour s'ouvre).
    const h = a < xc ? axe + (yc - axe) * (1 - lisse(0, t!.pied, xc - a)) : yr + (yc - yr) * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, xr > 1e-5 ? (a - xc) / (xr - xc) : q), 2)), 0.6);
    return y + (h - y) * k;
  }
  /** Point du flanc (ou du vitrage au-dessus de la ceinture) à la cote z réelle et à la hauteur y. */
  surFlanc(z: number, y: number, cible = new THREE.Vector3()) {
    let s = z;
    for (let i = 0; i < 3; i++) s = z - this.decal(s, y);
    return cible.set(y > this.haut(s) ? this.vitre(s, y) : this.flanc(s, y), y, z);
  }
  /** Point du dessus à la cote z réelle et à l'abscisse x. */
  surDessus(z: number, x: number, cible = new THREE.Vector3()) {
    let s = z, y = this.dessus(s, x);
    for (let i = 0; i < 3; i++) { s = z - this.decal(s, y); y = this.dessus(s, x); }
    return cible.set(x, y, z);
  }
  /** Point de la face avant (sens = -1) ou arrière (1) à l'abscisse x et à la hauteur y. */
  surFace(sens: number, x: number, y: number, cible = new THREE.Vector3()) {
    const p = this.p, a = sens < 0 ? p.aAv : p.aAr, bout = sens < 0 ? p.zAv : p.zAr;
    // Dichotomie sur la profondeur dans le coin : le flanc y passe de 0 à sa pleine largeur.
    let d0 = 0, d1 = a;
    for (let i = 0; i < 16; i++) { const d = (d0 + d1) / 2, s = bout - sens * d; if ((y > this.haut(s) ? this.vitre(s, y) : this.flanc(s, y)) < Math.abs(x)) d0 = d; else d1 = d; }
    const s = bout - sens * d1;
    return cible.set(x, y, s + this.decal(s, y));
  }

  /** Stations : resserrées là où le profil ou le plan tournent vite. */
  stations() {
    const p = this.p, pas = 0.01, nb = Math.round((p.zAr - p.zAv) / pas), poids: number[] = [0];
    for (let i = 0; i < nb; i++) {
      const s = p.zAv + (i + 0.5) * pas, dy = Math.abs(p.toit(s + pas / 2) - p.toit(s - pas / 2)) / pas, dw = Math.abs(this.demi(s + pas / 2) - this.demi(s - pas / 2)) / pas;
      let w = 1 + Math.min(5, 1.6 * dy) + Math.min(16, 2.4 * dw);
      for (const r of p.roues) { const e = Math.abs(s - r.z) - r.arche; if (Math.abs(e) < 0.07) w += 1.5; if (p.ailes && e > -0.02 && e < p.ailes[1] + 0.09) w += 2; }
      // Nez à torpilles : la crête monte vite sous le phare.
      if (p.torpilles && s - p.zAv < 0.5) w += 3;
      poids.push(poids[i] + w);
    }
    const total = poids[nb], n = Math.min(Math.round(72 * p.q), Math.round((10 * (p.zAr - p.zAv) + 18) * p.q)), out: number[] = [];
    let j = 0;
    for (let i = 0; i <= n; i++) {
      const cible = (total * i) / n;
      while (j < nb - 1 && poids[j + 1] < cible) j++;
      out.push(p.zAv + (j + (cible - poids[j]) / Math.max(1e-9, poids[j + 1] - poids[j])) * pas);
    }
    out[0] = p.zAv; out[n] = p.zAr;
    return out;
  }

  /** Maille la demi-coque (x ≥ 0) dans une soupe. Paramètres par sommet : flanc (s, y − bas, ceinture − y), vitre (s, y − ceinture, rive − y), dessus (s, s cintré, rive − x). */
  mailler(couleur: number): Soupe {
    const p = this.p, S = this.stations(), ns = S.length, PAS = 9;
    const nU = 2, nF1 = Math.max(4, Math.round(6 * p.q)), nF2 = Math.max(2, Math.round(3 * p.q)), nG = Math.max(2, Math.round(4 * p.q)), nT = Math.max(4, Math.round(8 * p.q)), nC = p.torpilles ? Math.max(8, Math.round((p.torpilles.bandes ?? 14) * p.q)) : nT;
    // Bandes : dessous, flanc bas, flanc haut, vitre, dessus ; les rangs de jonction sont doublés pour garder une arête.
    const bandes = [{ n: nU, nappe: N.DESSOUS }, { n: nF1, nappe: N.FLANC }, { n: nF2, nappe: N.FLANC }, { n: nG, nappe: N.VITRE }, { n: nC, nappe: N.DESSUS }];
    const so = new Soupe();
    const rangee = (s: number): Float32Array[] => {
      const yb = p.bas(s), yc = this.haut(s), yr = this.rive(s), w = this.demi(s);
      const yk = Math.min(yc - 0.02, Math.max(yb + 0.05, p.caractere(s))), xb = Math.max(0, this.flanc(s, yb, w));
      const out: Float32Array[] = [];
      const pt = (a: Float32Array, j: number, x: number, y: number, q1: number, q2: number) => { const o = j * PAS; a[o] = Math.max(0, x); a[o + 1] = y; a[o + 2] = s + this.decal(s, y); a[o + 6] = s; a[o + 7] = q1; a[o + 8] = q2; };
      let a = new Float32Array((nU + 1) * PAS);
      for (let j = 0; j <= nU; j++) pt(a, j, (xb * j) / nU, yb, 0, yc - yb);
      out.push(a);
      a = new Float32Array((nF1 + 1) * PAS);
      for (let j = 0; j <= nF1; j++) { const t = j / nF1, y = yb + (yk - yb) * (t * (0.65 + 0.35 * t)); pt(a, j, this.flanc(s, y, w), y, y - yb, yc - y); }
      out.push(a);
      a = new Float32Array((nF2 + 1) * PAS);
      for (let j = 0; j <= nF2; j++) { const y = yk + ((yc - yk) * j) / nF2; pt(a, j, this.flanc(s, y, w), y, y - yb, yc - y); }
      out.push(a);
      a = new Float32Array((nG + 1) * PAS);
      for (let j = 0; j <= nG; j++) { const y = yc + ((yr - yc) * j) / nG; pt(a, j, this.vitre(s, y), y, y - yc, yr - y); }
      out.push(a);
      a = new Float32Array((nC + 1) * PAS);
      const xr = this.vitre(s, yr), ci = p.cintre(s);
      for (let j = 0; j <= nC; j++) {
        // Avec des crêtes, les rangs sont répartis presque également pour les suivre.
        const u = j / nC, q = 1 - u * (p.torpilles && p.torpilles.part(s) > 0 ? 0.85 + 0.15 * u : 0.55 + 0.45 * u), x = xr * q;
        pt(a, j, x, this.galbe(s, q, yr, xr), s - ci * q * q, xr - x);
      }
      out.push(a);
      return out;
    };
    const R: Float32Array[][] = S.map(rangee);
    // Normales par bande, par différences sur la grille (bords de bande unilatéraux : l'arête reste vive).
    const d = new Float32Array(6);
    for (let i = 0; i < ns; i++) for (let b = 0; b < bandes.length; b++) {
      const a = R[i][b], nj = bandes[b].n, a0 = R[Math.max(0, i - 1)][b], a1 = R[Math.min(ns - 1, i + 1)][b];
      for (let j = 0; j <= nj; j++) {
        const o = j * PAS, jm = Math.max(0, j - 1) * PAS, jp = Math.min(nj, j + 1) * PAS;
        for (let k = 0; k < 3; k++) { d[k] = a1[o + k] - a0[o + k]; d[3 + k] = a[jp + k] - a[jm + k]; }
        let nx = d[2] * d[4] - d[1] * d[5], ny = d[0] * d[5] - d[2] * d[3], nz = d[1] * d[3] - d[0] * d[4];
        const l = Math.hypot(nx, ny, nz);
        // Rang écrasé (vitres absentes, bout de caisse) : normale de principe de la nappe.
        if (l < 1e-10) { nx = b === 0 || b === 4 ? 0 : 1; ny = b === 0 ? -1 : b === 4 ? 1 : 0; nz = 0; } else { nx /= l; ny /= l; nz /= l; }
        a[o + 3] = nx; a[o + 4] = ny; a[o + 5] = nz;
      }
    }
    // Nez à torpilles : la face avant passe d'une nappe à l'autre, on en fond les normales pour un bouclier lisse.
    if (p.torpilles) for (let i = 0; i < ns && S[i] < p.zAv + 0.45; i++) for (const [b, c] of [[1, 2], [2, 4]]) {
      const u = R[i][b], v = R[i][c], o = bandes[b].n * PAS, n = [u[o + 3] + v[3], u[o + 4] + v[4], u[o + 5] + v[5]], l = Math.hypot(n[0], n[1], n[2]) || 1;
      if (Math.hypot(u[o] - v[0], u[o + 1] - v[1]) < 0.012) for (let k = 0; k < 3; k++) u[o + 3 + k] = v[3 + k] = n[k] / l;
    }
    const aire = (u: Float32Array, i0: number, v: Float32Array, i1: number, w: Float32Array, i2: number) => {
      const ax = v[i1] - u[i0], ay = v[i1 + 1] - u[i0 + 1], az = v[i1 + 2] - u[i0 + 2], bx = w[i2] - u[i0], by = w[i2 + 1] - u[i0 + 1], bz = w[i2 + 2] - u[i0 + 2];
      return Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx);
    };
    for (let i = 0; i < ns - 1; i++) for (let b = 0; b < bandes.length; b++) {
      const A = R[i][b], B = R[i + 1][b], nappe = bandes[b].nappe, mat = nappe === N.DESSOUS ? M.PLASTIQUE : M.PEINTURE, coul = nappe === N.DESSOUS ? 0x15161a : couleur;
      for (let j = 0; j < bandes[b].n; j++) {
        const o0 = j * PAS, o1 = o0 + PAS;
        // Quadrilatère A0 A1 B1 B0.
        if (aire(A, o0, A, o1, B, o1) > 1e-8) { const t = so.tri(A, o0, o1, 0, mat, nappe, 0, coul); so.v.set(B.subarray(o1, o1 + PAS), t * 27 + 18); }
        if (aire(A, o0, B, o1, B, o0) > 1e-8) { const t = so.tri(A, o0, 0, 0, mat, nappe, 0, coul); so.v.set(B.subarray(o1, o1 + PAS), t * 27 + 9); so.v.set(B.subarray(o0, o0 + PAS), t * 27 + 18); }
      }
    }
    return so;
  }
}
