// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * La région autour du circuit : une zone glissante ordinaire de l'exploration, avec le circuit posé dedans. Ici, tout ce qui est calcul :
 * quel sol l'emporte, ce qui passe sous la piste, et ce qu'on retire de part et d'autre pour ne rien voir en double. Sans rendu.
 */
import type { Obstacle } from "../../chocs.ts";
import { borne, lisse, melange } from "../../physique/maths.ts";
import { reculRails, type PointsCircuit } from "../circuit.ts";
import { CarteGlissante, coinTuile, type Origine } from "../explo/carteGlissante.ts";
import { TAILLE_TUILE, type TuileReelle } from "../explo/tuile.ts";
import { convertirCarteReelle } from "../mondeReel.ts";
import { construireCarteMonde } from "../mondeProcedural.ts";
import { codes } from "../tuileReelle.ts";
import type { Apercu, Carte, DonneesMonde } from "../types.ts";
import { empreinte, nommer, type NomsReserves } from "./noms.ts";
import type { Dossier } from "./paquet.ts";
import type { IndexPaquets } from "./paquetsTuiles.ts";
import { MENTION_REGION, DEMI_PASSAGE, ID_REGION, NOM_REGION } from "./types.ts";
import { type Pose, poseDe, poserTrace } from "./pose.ts";

export { ID_REGION, NOM_REGION } from "./types.ts";
/** Au-delà de ce bord de piste (m), seule la tuile fait le sol. */
const FONDU = 30;
/** Hauteur (m) sous la piste au-dessous de laquelle on est sur la route du dessous. */
const ETAGE = 2.2;
/** L'ouvrage dépasse les glissières de tant (m). */
const DEBORD = 0.6;
/** Hauteur libre minimale au bord du tablier (m) : là où l'accotement du circuit redescend, le pont s'arrête avant, avec un garde-corps. */
const LIBRE = 4.5;

export interface Ouvrage { i: number; demi: number; axe: { x: number; z: number; y: number }[]; x: number; z: number; /** Portée du tablier depuis l'axe de la piste, à gauche puis à droite. */ g: number; d: number; murs: Obstacle[] }
export interface Dessous { o: Ouvrage; /** Écart à l'axe de la route (m, signé). */ u: number; /** Altitude de la route. */ y: number; tablier: boolean }

/** Cases de 50 m : points de piste et tronçons de route proches. */
class Cases<T> { private m = new Map<string, T[]>(); mettre(x: number, z: number, r: number, v: T) { for (let a = Math.floor((x - r) / 50); a <= Math.floor((x + r) / 50); a++) for (let b = Math.floor((z - r) / 50); b <= Math.floor((z + r) / 50); b++) { const k = `${a},${b}`, l = this.m.get(k); if (l) l.push(v); else this.m.set(k, [v]); } } en(x: number, z: number): readonly T[] { return this.m.get(`${Math.floor(x / 50)},${Math.floor(z / 50)}`) ?? []; } }

export class Region {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly pose: Pose; readonly donnees: DonneesMonde; readonly circuit: Carte; readonly ouvrages: Ouvrage[]; private c: PointsCircuit; private origine: Origine; private noms: NomsReserves;
  private voies = new Cases<readonly [number, number, number, number, number]>(); private points = new Cases<number>(); private voisines = new Cases<readonly [number, number, number, number, number, number, number, number]>(); private plateaux: [number, number, number, number, number, number][];

  constructor(d: Dossier, origine: Origine, mouille: () => boolean) {
    const q = (this.pose = poseDe(origine)); this.origine = origine; this.noms = d.pose.noms;
    for (const [larg, ...l] of d.pose.axes) { let x = l[0], z = l[1]; for (let i = 2; i < l.length; i += 2) { const a = x, b = z; x += l[i]; z += l[i + 1]; const s = [a / 10 + q.dx, b / 10 + q.dz, x / 10 + q.dx, z / 10 + q.dz, larg / 20] as const; this.voies.mettre((s[0] + s[2]) / 2, (s[1] + s[3]) / 2, Math.hypot(s[2] - s[0], s[3] - s[1]) / 2 + 30, s); } }
    for (const l of d.pose.voisines) for (let i = 4; i < l.length; i += 4) { const s = [l[i - 4] + q.dx, l[i - 3] + q.dz, l[i - 2], l[i - 1], l[i] + q.dx, l[i + 1] + q.dz, l[i + 2], l[i + 3]] as const; this.voisines.mettre((s[0] + s[4]) / 2, (s[1] + s[5]) / 2, Math.hypot(s[4] - s[0], s[5] - s[1]) / 2 + 20, s); }
    this.plateaux = d.pose.plateaux.map(([x, z, y, r, px, pz]) => [x + q.dx, z + q.dz, y, r, px, pz]);
    this.donnees = convertirCarteReelle(d.circuit.index, d.circuit.tuiles, poserTrace(d.circuit.trace, q), { pose: q, evite: (x, z, marge) => this.presRoute(x, z, marge >= 12 ? 22 : 3.5), coupe: (x, z) => this.dessous(x, z)?.tablier === false, herbe: (x, z, y) => this.herbe(x, z, y) });
    const c = (this.c = this.donnees.reel!.circuit), R = [reculRails(c, -1), reculRails(c, 1)];
    c.points.forEach((p, i) => { if (i % 4 === 0) this.points.mettre(p.x, p.z, 60, i); });
    this.ouvrages = d.pose.passages.map((p) => { const axe: Ouvrage["axe"] = []; for (let k = 0; k < p.axe.length; k += 3) axe.push({ x: p.axe[k] + q.dx, z: p.axe[k + 1] + q.dz, y: p.axe[k + 2] }); const large = (t: Float32Array) => { let m = 0; for (let k = -8; k <= 8; k++) { const i = (p.i + k + c.points.length) % c.points.length; m = Math.max(m, c.demi[i] + t[i]); } return m + DEBORD; }; return { i: p.i, demi: p.demi, axe, x: c.points[p.i].x, z: c.points[p.i].z, g: large(R[0]), d: large(R[1]), murs: [] }; });
    this.donnees.id = ID_REGION; this.donnees.nom = NOM_REGION;
    this.donnees.batiments = this.donnees.batiments.filter((b) => b.forme || (this.loinPiste(b.x, b.z) < 60 && !this.presRoute(b.x, b.z, Math.hypot(b.largeur, b.profondeur) / 2 + 2)));
    this.circuit = construireCarteMonde(this.donnees, mouille);
    for (const o of this.ouvrages) for (const sens of [-1, 1]) {
      const max = sens < 0 ? o.g : o.d, mini = c.demi[o.i] + 0.8; let e = max; for (let d = mini; d <= max && e === max; d += 0.25) for (let k = -12; k <= 12; k++) { const p = c.points[(o.i + k + c.points.length) % c.points.length], x = p.x - p.tz * d * sens, z = p.z + p.tx * d * sens, q = this.dessous(x, z); if (q && this.circuit.hauteurSol(x, z) - q.y < LIBRE) { e = Math.max(mini, d - 0.25); break; } }
      if (sens < 0) o.g = e; else o.d = e; let a: [number, number] | null = null; // garde-corps, d'un mur à l'autre
      for (let k = -14; k <= 14; k++) { const p = c.points[(o.i + k + c.points.length) % c.points.length], x = p.x - p.tz * (e - 0.15) * sens, z = p.z + p.tx * (e - 0.15) * sens; if (!this.dessous(x, z, 1)) { a = null; continue; } if (a) o.murs.push({ forme: "segment", x1: a[0], z1: a[1], x2: x, z2: z, r: 0.2, nom: "le garde-corps", yMin: this.circuit.hauteurSol(x, z) - 1 }); a = [x, z]; }
    }
    for (const o of this.ouvrages) for (const cote of [-1, 1]) this.longer(o, cote, 4, (a, b) => { const y = (a.route + b.route) / 2; if (Math.max(a.haut - a.route, b.haut - b.route) > 0.7) o.murs.push({ forme: "segment", x1: a.x, z1: a.z, x2: b.x, z2: b.z, r: 0.25, nom: "le mur du pont", yMax: y + 1.6 }); });
  }

  /** À moins de `marge` mètres du bord d'une route publique proche de la piste. */
  presRoute(x: number, z: number, marge: number): boolean { for (const [a, b, c, d, demi] of this.voies.en(x, z)) { const u = c - a, w = d - b, t = borne(((x - a) * u + (z - b) * w) / (u * u + w * w || 1), 0, 1); if (Math.hypot(x - a - u * t, z - b - w * t) < demi + marge) return true; } return false; }
  /** Chaussée ou carrefour public le plus proche, à moins de 12 m : distance au bord (négative dessus) et altitude. Su d'avance, sans attendre la tuile. */
  voisine(x: number, z: number): { t: number; y: number } | null {
    let t = 12, y = NaN; for (const [a, b, h, l, c, d, k, m] of this.voisines.en(x, z)) { const u = c - a, w = d - b, f = borne(((x - a) * u + (z - b) * w) / (u * u + w * w || 1), 0, 1), e = Math.hypot(x - a - u * f, z - b - w * f) - l - (m - l) * f; if (e < t) { t = e; y = h + (k - h) * f; } }
    for (const [a, b, h, r, px, pz] of this.plateaux) { const e = Math.hypot(x - a, z - b) - r; if (e < t) { t = e; y = h + px * (x - a) + pz * (z - b); } } return t < 12 ? { t, y } : null;
  }
  /** L'herbe que dessine le circuit, menée au sol réuni ; à moins de 1,8 m d'une chaussée publique, elle passe dessous. */
  private herbe(x: number, z: number, y: number): number { if (this.dessous(x, z, 2)) return y; const v = this.voisine(x, z); if (!v) return y; const h = melange(y, v.y, this.part(this.circuit.bordRoute!(x, z), v.t, x, z)); return v.t < 1.8 ? (v.t < 0 ? Math.min(h, v.y) : h) - 0.14 : h; }
  /** Mètres jusqu'au bord de la chaussée publique, carrefour compris. */
  private bordPublic(t: Carte, x: number, z: number) { return Math.min(t.bordRoute!(x, z), this.voisine(x, z)?.t ?? Infinity); }
  /** Distance à l'axe de la piste ; Infinity au-delà de 60 m. */
  loinPiste(x: number, z: number): number { let m = Infinity; for (const i of this.points.en(x, z)) m = Math.min(m, Math.hypot(this.c.points[i].x - x, this.c.points[i].z - z)); return m; }
  /** Écart signé à l'axe de la piste, à droite positif, près d'un ouvrage. */
  ecartPiste(o: Ouvrage, x: number, z: number): number { const P = this.c.points; let m = Infinity, b = P[o.i]; for (let k = -28; k <= 28; k++) { const p = P[(o.i + k + P.length) % P.length], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) { m = d; b = p; } } return (x - b.x) * -b.tz + (z - b.z) * b.tx; }
  /** Dans la tranchée d'une route qui passe sous la piste (à `marge` près) ? */
  dessous(x: number, z: number, marge = 0): Dessous | null {
    for (const o of this.ouvrages) {
      if (Math.abs(x - o.x) > 42 || Math.abs(z - o.z) > 42) continue; let m = Infinity, u = 0, y = 0;
      for (let k = 1; k < o.axe.length; k++) { const a = o.axe[k - 1], b = o.axe[k], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1, t = borne(((x - a.x) * dx + (z - a.z) * dz) / l2, 0, 1), e = Math.hypot(x - a.x - dx * t, z - a.z - dz * t); if (e < m) { m = e; u = ((x - a.x) * -dz + (z - a.z) * dx) / Math.sqrt(l2); y = a.y + (b.y - a.y) * t; } }
      if (m > o.demi + marge) continue; const d = this.ecartPiste(o, x, z); return { o, u, y, tablier: d > -o.g && d < o.d };
    } return null;
  }
  /** Part de la tuile dans le sol, à `b` mètres de la piste ou du parking et `t` mètres de sa propre chaussée. */
  private part(b: number, t: number, x: number, z: number) { return b <= 0 ? 0 : Math.max(...(this.dessous(x, z, 15) ? [lisse(18, FONDU, b), 1 - lisse(0, 1.2, t)] : [lisse(12, FONDU, b), 1 - lisse(0, 6, t)]).map((v, i) => (i ? v * lisse(0.2, 3, b) * lisse(0.2, 7, this.circuit.touriste!.bord(x, z)) : v))); }
  /** Le même sol au bord d'une tranchée, sans attendre la tuile : près de la route publique, celle-ci l'aplanit. `t` : mètres depuis sa chaussée. */
  solTranchee(x: number, z: number, route: number, t: number) { const h = this.circuit.hauteurSol(x, z), w = lisse(18, FONDU, this.circuit.bordRoute!(x, z)); return w ? melange(h, melange(route, h, lisse(1.6, 9, t)), w) : h; }
  /** Poids de la tuile dans le sol réuni. Un pont de la route publique n'est jamais mêlé au talus du circuit : son tablier est à elle seule. */
  private poids(t: Carte, b: number, x: number, z: number, y?: number): number {
    if (b <= 0.2) return 0; const w = this.part(b, this.bordPublic(t, x, z), x, z); return w < 1 && b > 5 && t.surPont?.(x, z, y) ? 1 : w;
  }
  /** Sol réuni : la piste et ses abords, la route publique dessous ou à côté, et un fondu entre les deux. */
  hauteur(t: Carte, x: number, z: number, y?: number): number {
    const b = this.circuit.bordRoute!(x, z); if (b > FONDU) return t.hauteurSol(x, z, y);
    const p = this.dessous(x, z); if (p) { if (p.tablier) { const h = this.circuit.hauteurSol(x, z); if (y === undefined || y > h - ETAGE) return h; } return t.hauteurSol(x, z, y); }
    const w = this.poids(t, b, x, z, y); return w <= 0 ? this.circuit.hauteurSol(x, z, y) : w >= 1 ? t.hauteurSol(x, z, y) : melange(this.circuit.hauteurSol(x, z, y), t.hauteurSol(x, z, y), w);
  }
  lire(t: Carte, x: number, z: number, y?: number): ReturnType<Carte["lireSol"]> {
    const b = this.circuit.bordRoute!(x, z); if (b > FONDU) return t.lireSol(x, z, y);
    const p = this.dessous(x, z); if (p) return p.tablier && (y === undefined || y > this.circuit.hauteurSol(x, z) - ETAGE) ? this.circuit.lireSol(x, z, y) : t.lireSol(x, z, y);
    // Sur la route publique, c'est son bitume, même au ras du parking.
    const w = this.poids(t, b, x, z, y); if (w <= 0 && (b <= 0 || t.bordRoute!(x, z) > 0)) return this.circuit.lireSol(x, z, y); if (w >= 1) return t.lireSol(x, z, y);
    const c = w < 0.5 && t.bordRoute!(x, z) > 0 ? this.circuit : t, s = c.lireSol(x, z, y); return { ...s, hauteur: s.hauteur - c.hauteurSol(x, z, y) + this.hauteur(t, x, z, y) };
  }
  /** La tuile telle que le décor doit la lire près du circuit : même sol que les roues, et ses talus s'arrêtent à la piste et au parking. */
  sol(t: Carte): Carte {
    return { ...t, hauteurSol: (x, z, y) => this.hauteur(t, x, z, y), bordRoute: (x, z, sauf) => (this.dessous(x, z) ? t.bordRoute!(x, z, sauf) : Math.min(t.bordRoute!(x, z, sauf), this.circuit.bordRoute!(x, z))), longeCircuit: (x, z) => this.circuit.bordRoute!(x, z) < 24 };
  }
  /** Sommet du terrain dessiné : il reste sous la piste, sous le parking et sous la route qui passe dessous. */
  terrain(t: Carte, x: number, z: number, maille = 0): number {
    const b = this.circuit.bordRoute!(x, z), ht = t.hauteurTerrainRendu!(x, z, maille), route = t.couverture!() > 0; if (b > FONDU + 15) return ht;
    const p = this.dessous(x, z, Math.max(6, maille * 1.42)); if (p) return Math.min(ht, Math.abs(p.u) > p.o.demi ? p.y - 0.3 : ht);
    const w = this.part(Math.max(b, 0), this.bordPublic(t, x, z), x, z), hc = this.circuit.hauteurTerrainRendu!(x, z, maille), h = Math.min(melange(hc, ht, w), this.hauteur(t, x, z, -1e9));
    // Creusé d'un côté sous une chaussée, le terrain l'est pour les deux : sinon le fondu le remonterait au travers.
    return Math.min(h, b < 8 || hc < this.circuit.hauteurSol(x, z) - 0.2 ? hc : h, route || ht < t.hauteurSol(x, z, -1e9) - 0.2 ? ht : h);
  }
  /** Bord d'une tranchée, par pas de `pas` mètres : pied sur la route, tête au sol d'à côté (sous le tablier, sa sous-face). */
  longer(o: Ouvrage, cote: number, pas: number, faire: (a: Bord, b: Bord) => void, ecart = o.demi) {
    let avant: Bord | null = null, s = 0, k = 1, fait = 0; const L = o.axe;
    const total = L.reduce((m, q, i) => m + (i ? Math.hypot(q.x - L[i - 1].x, q.z - L[i - 1].z) : 0), 0);
    for (let d = 0; d <= total + 1e-6; d += pas) {
      while (k < L.length - 1 && d > fait + Math.hypot(L[k].x - L[k - 1].x, L[k].z - L[k - 1].z)) { fait += Math.hypot(L[k].x - L[k - 1].x, L[k].z - L[k - 1].z); k++; }
      const a = L[k - 1], b = L[k], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, t = borne((d - fait) / l, 0, 1), m = L[Math.max(0, k - 2)], n = L[Math.min(L.length - 1, k + 1)], lx = n.x - m.x, lz = n.z - m.z, ln = Math.hypot(lx, lz) || 1, x = a.x + (b.x - a.x) * t - (lz / ln) * ecart * cote, z = a.z + (b.z - a.z) * t + (lx / ln) * ecart * cote, route = a.y + (b.y - a.y) * t;
      const e = this.ecartPiste(o, x, z), tablier = e > -o.g && e < o.d, q: Bord = { x, z, nx: (-lz / ln) * cote, nz: (lx / ln) * cote, route, tablier, haut: tablier ? this.circuit.hauteurSol(x, z) - 0.05 : this.solTranchee(x - (lz / ln) * 0.4 * cote, z + (lx / ln) * 0.4 * cote, route, ecart + 0.4 - o.demi + DEMI_PASSAGE), s: (s = d) };
      if (avant) faire(avant, q); avant = q;
    }
  }

  /** Noms du circuit et de ses virages retirés d'une tuile lue. */
  nommer(t: TuileReelle, cle: string): TuileReelle {
    const o = coinTuile(this.origine, cle), P = this.c.points, loin = (x: number, z: number) => { let m = Infinity; for (let i = 0; i < P.length; i += 20) m = Math.min(m, Math.hypot(P[i].x - o.x - x, P[i].z - o.z - z)); return m; };
    return nommer(t, this.noms, loin);
  }
  /** Localités à écrire sur les cartes : un hameau homonyme d'un virage, près de la piste, n'y figure pas. */
  localites(lieux: NonNullable<IndexPaquets["lieux"]>): NonNullable<Carte["localites"]>[number][] {
    const P = this.c.points, pres = (x: number, z: number) => P.some((p, i) => i % 20 === 0 && Math.hypot(p.x - x, p.z - z) < 1500);
    return lieux.map(([nom, e, n, rang]) => ({ nom, x: e - this.origine.e, z: this.origine.n - n, rang })).filter((q) => q.rang < 3 || !this.noms.includes(empreinte(q.nom)) || !pres(q.x, q.z)).sort((a, b) => a.rang - b.rang);
  }
  /** Retire d'une tuile ce que le circuit dessine déjà, ou ce qui toucherait la piste et le parking. */
  retoucher(t: DonneesMonde): void {
    const r = this.donnees.reel!, aire = r.touriste!, monuments = this.donnees.batiments.filter((b) => b.forme), large = (x: number, z: number) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (this.boisVus.has(`${Math.floor(x / 250) + a},${Math.floor(z / 250) + b}`)) return true; return false; };
    if (!this.boisVus.size) this.c.points.forEach((p, i) => { if (i % 20) return; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) this.boisVus.add(`${Math.floor(p.x / 250) + a},${Math.floor(p.z / 250) + b}`); });
    for (const o of t.routes) for (const debut of [true, false]) { // la route du portail en prend la largeur
      const p = o.points[debut ? 0 : o.points.length - 1]; if (aire.bord(p.x, p.z) > 1) continue; const l = Float32Array.from(o.points, (v) => aire.evasement(v.x, v.z, o.largeur / 2)); o.surLargeurD = l; o.surLargeurG = l;
    }
    t.arbres = t.arbres!.filter((a) => { const d = this.loinPiste(a.x, a.z); if (d < 16 || aire.bord(a.x, a.z) < 4 || this.dessous(a.x, a.z, 1)) return false; return !(large(a.x, a.z) && r.codeSol(a.x, a.z) === codes.bois) || this.presRoute(a.x, a.z, 24); });
    t.batiments = t.batiments.filter((b) => { const m = Math.hypot(b.largeur, b.profondeur) / 2; return this.loinPiste(b.x, b.z) >= 60 && aire.bord(b.x, b.z) > m + 6 && !monuments.some((q) => Math.hypot(q.x - b.x, q.z - b.z) < Math.max(q.largeur, q.profondeur) / 2 + m + 2); });
  }
  private boisVus = new Set<string>();
}
export interface Bord { x: number; z: number; nx: number; nz: number; route: number; haut: number; tablier: boolean; s: number }

/** La zone glissante et le circuit, vus par le jeu comme une seule carte. */
export class CarteRegion extends CarteGlissante {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly region: Region; readonly circuit: Carte["circuit"]; readonly touriste: Carte["touriste"]; readonly acces: Carte["acces"]; override readonly mention = MENTION_REGION; override readonly rayon = 4200; bornes: NonNullable<Carte["bornes"]>;
  readonly localites: NonNullable<Carte["localites"]>;
  /** Lecture du fond de la grande carte, posée par `ouvrirRegion`. */
  lireApercu: (() => Promise<Apercu>) | null = null; private fond: Apercu | null = null; private attente: (() => void) | null = null;
  apercu(pret: () => void): Apercu | null {
    if (this.fond || !this.lireApercu) return this.fond; const seul = this.attente === null; this.attente = pret;
    if (seul) this.lireApercu().then((a) => { this.fond = a; this.attente?.(); }, () => { this.attente = null; }); return null; // hors ligne : relu à la prochaine ouverture
  }
  private triees = new WeakMap<Obstacle, boolean>();
  constructor(region: Region, origine: Origine, lieux: IndexPaquets["lieux"] = []) {
    super(ID_REGION, NOM_REGION, origine); this.localites = region.localites(lieux); const c = region.circuit; this.region = region; this.circuit = c.circuit; this.touriste = c.touriste; this.acces = c.acces; this.bornes = [...(c.bornes ?? [])]; this.reunir(); this.completer();
  }
  private completer() {
    const c = this.region?.circuit; if (!c) return; this.stations.push(...c.stations); this.garages.push(...c.garages); this.departs = [...c.departs];
    // La piste se voit sur la carte, mais aucun de ses nœuds ne se confond avec un carrefour public.
    this.routes.push(...c.routes.map((r) => ({ ...r, noeudDepart: undefined, noeudArrivee: undefined }))); this.longueurTotale += c.longueurTotale;
  }
  protected override refaire() { super.refaire(); this.completer(); }

  private surPiste(x: number, z: number, y?: number) { const p = this.region.dessous(x, z); return p ? p.tablier && (y === undefined || y > this.region.circuit.hauteurSol(x, z) - ETAGE) : this.region.circuit.bordRoute!(x, z) < 5 && !this.surPublique(x, z, y); }
  /** Sur une chaussée publique, pont compris. */
  private surPublique(x: number, z: number, y?: number) { const c = this.sous(x, z)?.carte; return c !== undefined && (c.bordRoute!(x, z) < 0 || c.surPont!(x, z, y)); }
  enceinte(x: number, z: number, y: number, avant: boolean): boolean {
    if (this.region.dessous(x, z)) return this.surPiste(x, z, y); if (this.touriste!.bord(x, z) < 1) return true;
    if (this.surPiste(x, z, y)) return true; return avant && this.region.circuit.bordRoute!(x, z) < 40 && !this.surPublique(x, z, y);
  }
  /** Chaque question va à la piste, à la tuile, ou aux deux. */
  private reunir() {
    const R = this.region, C = R.circuit, g = { surPlace: this.surPlace, recaler: this.recaler, autour: this.autour, zoneEn: this.zoneEn, bordRoute: this.bordRoute };
    this.hauteurSol = (x, z, y) => { const t = this.sous(x, z); return t ? R.hauteur(t.carte, x, z, y) : C.bordRoute!(x, z) < 12 ? C.hauteurSol(x, z, y) : this.repli(x, z); };
    this.lireSol = (x, z, y) => { const t = this.sous(x, z); if (t) return R.lire(t.carte, x, z, y); const p = this.proche(x, z); return p && C.bordRoute!(x, z) >= 12 ? p.carte.lireSol(borne(x, p.x + 0.1, p.x + TAILLE_TUILE - 0.1), borne(z, p.z + 0.1, p.z + TAILLE_TUILE - 0.1), y) : C.lireSol(x, z, y); };
    this.depart = () => R.donnees.departs.find((d) => d.id === "touriste") ?? R.donnees.departs[0];
    this.surPlace = (x, z, y, cap) => (this.surPiste(x, z, y) ? C.surPlace(x, z, y, cap) : g.surPlace(x, z, y, cap));
    this.recaler = (x: number, z: number, y?: number) => (this.surPiste(x, z, y) ? C.recaler(x, z, y) : g.recaler(x, z));
    this.zoneEn = (x, z) => { if (this.enceinte(x, z, 1e9, true)) return C.zoneEn(x, z); const n = g.zoneEn(x, z); return n === "Campagne" ? NOM_REGION : n; };
    this.bordRoute = (x, z, sauf) => Math.min(C.bordRoute!(x, z, sauf), g.bordRoute(x, z, sauf));
    this.autour = (x, z) => {
      const l = g.autour(x, z), c = C.autour(x, z), pres = R.ouvrages.filter((o) => Math.abs(o.x - x) < 60 && Math.abs(o.z - z) < 60); if (!pres.length) return c.length ? l.concat(c) : l;
      const garder = (o: Obstacle, piste: boolean) => { let v = this.triees.get(o); if (v === undefined) this.triees.set(o, (v = this.etager(o, piste))); return v; };
      return [...l.filter((o) => garder(o, false)), ...c.filter((o) => garder(o, true)), ...pres.flatMap((o) => o.murs)];
    };
  }
  /** Près d'un ouvrage : ce qui est sur la piste ne gêne pas dessous, ce qui borde la route ne gêne pas dessus. */
  private etager(o: Obstacle, piste: boolean): boolean {
    const pts = o.forme === "segment" ? [[o.x1, o.z1], [(o.x1 + o.x2) / 2, (o.z1 + o.z2) / 2], [o.x2, o.z2]] : [[o.x, o.z]];
    for (const [x, z] of pts) { const p = this.region.dessous(x, z, 1.5); if (!p) continue; if (!p.tablier) { if (piste) return false; continue; } if (piste) o.yMin = this.region.circuit.hauteurSol(x, z) - 1.5; else o.yMax = p.y + 3.5; } return true;
  }
}
