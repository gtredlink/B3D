// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Volumes des bâtiments d'un lieu réel, versés dans les lots fusionnés d'une case. Sans scène : testable sous Node.
 * De loin comme de près : murs et toit à la bonne couleur et à la bonne forme, et sur chaque façade, pignons compris, les ouvertures
 * peintes dans l'image commune (`facades.ts`). De près seulement (`details`) : volets, cheminées, lucarnes, auvents, chaînages et
 * balcons en relief, sur la façade qui regarde la rue, dans la limite d'un budget de triangles.
 * L'emprise, le cap et la hauteur de mur (gouttière) sont ceux de la carte.
 */
import * as THREE from "three";
import type { BatimentMonde } from "../types.ts";
import type { Habit } from "./architecture.ts";
import { CASE, ETAGE_PX, HAUTE, LARGE, PIED_PX, PIGNONS, PLAN, type Bloc, type Pignon, TRAVEES, typeBati } from "./facades.ts";

export const ETAGE = 3, RDC = 3.5;

const TEINTES = new Map<number, number[]>(), couleurDe = new THREE.Color();
/** Couleur d'un sommet, convertie une seule fois : il y en a quelques dizaines pour des milliers de faces. */
function teinte(t: number): number[] { let c = TEINTES.get(t); if (!c) { couleurDe.set(t); TEINTES.set(t, (c = [couleurDe.r, couleurDe.g, couleurDe.b].map((v) => Math.trunc(v * 255)))); } return c; }

/** Maillage indexé à attributs courts : 28 octets par sommet. */
export class Lot {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = []; idx: number[] = [];
  face(p: number[][], n: readonly number[], couleur: number, uv?: number[]) {
    const d = this.pos.length / 3, c = teinte(couleur), x = Math.trunc(n[0] * 127), y = Math.trunc(n[1] * 127), z = Math.trunc(n[2] * 127);
    for (let i = 0; i < p.length; i++) { const q = p[i]; this.pos.push(q[0], q[1], q[2]); this.nor.push(x, y, z, 0); this.uv.push(uv ? uv[i * 2] : 0, uv ? uv[i * 2 + 1] : 0); this.col.push(c[0], c[1], c[2], 255); }
    for (let i = 1; i < p.length - 1; i++) this.idx.push(d, d + i, d + i + 1);
  }
  /** Comme `face`, le sens des sommets réglé d'après la normale. */
  vers(p: number[][], n: readonly number[], couleur: number) {
    const [a, b, c] = p, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    this.face((u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2] < 0 ? [...p].reverse() : p, n, couleur);
  }
  get triangles() { return this.idx.length / 3; }
  maillage(m: THREE.Material): THREE.Mesh | null {
    if (!this.idx.length) return null; const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(this.nor), 4, true)); g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute("color", new THREE.BufferAttribute(new Uint8Array(this.col), 4, true)); g.setIndex(this.idx);
    const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o;
  }
}

export interface Lots { murs: Lot; rdc: Lot; toits: Lot }
export interface Alentours {
  sol(x: number, z: number): number;
  /** Devanture de boutique au rez-de-chaussée. */
  boutique(b: BatimentMonde): boolean;
  /** Vers la rue la plus proche : écart (dx, dz), ou null. */
  rue(x: number, z: number): [number, number] | null;
}

const HABIT: Habit = { region: "neutre", type: undefined, mur: 0, toit: 0, forme: "pans", pente: 0.75, debord: 0.25, cheminees: 0, lucarne: false, clocher: "fleche" };
/** Style noté sur la carte, vu de `typeBati`. */
const RANG: Partial<Record<BatimentMonde["style"], number>> = { immeuble: 1, hangar: 2, clocher: 4 };

/** Emprises voisines, pour ne pas dresser les murs pris dans un autre bâtiment. */
export function voisinage(batiments: readonly BatimentMonde[], alentours: Pick<Alentours, "sol">) {
  const CASE = 30, grille = new Map<number, { b: BatimentMonde; c: number; s: number; haut: number }[]>(), cle = (i: number, j: number) => (i + 2000) * 5000 + j + 2000;
  for (const b of batiments) {
    if (b.style === "clocher") continue; const c = Math.cos(b.cap), s = Math.sin(b.cap), q = { b, c, s, haut: alentours.sol(b.x, b.z) + b.hauteur }, r = Math.hypot(b.largeur, b.profondeur) / 2;
    for (let i = Math.floor((b.x - r) / CASE); i <= Math.floor((b.x + r) / CASE); i++) for (let j = Math.floor((b.z - r) / CASE); j <= Math.floor((b.z + r) / CASE); j++) { const k = cle(i, j), l = grille.get(k); if (l) l.push(q); else grille.set(k, [q]); }
  }
  /** Vrai si le point est dans un autre bâtiment montant au moins à `y`. */
  return (x: number, z: number, y: number, sauf: BatimentMonde): boolean => {
    const l = grille.get(cle(Math.floor(x / CASE), Math.floor(z / CASE))); if (l) for (const q of l) { if (q.b === sauf || q.haut < y) continue; const dx = x - q.b.x, dz = z - q.b.z; if (Math.abs(dx * q.c + dz * q.s) <= q.b.largeur / 2 + 0.05 && Math.abs(-dx * q.s + dz * q.c) <= q.b.profondeur / 2 + 0.05) return true; } return false;
  };
}
/** Relevés d'un bâtiment (sol à ses coins, murs mitoyens, rue), gardés entre les volumes nus et leurs ornements. */
interface Releve { a: Alentours; enfoui: Enfoui; sols: number[]; caches: boolean[]; vers: [number, number] | null }
const RELEVES = new WeakMap<BatimentMonde, Releve>();
export type Enfoui = ReturnType<typeof voisinage>;

/** Un détail à poser : son coût en triangles et son rang (le plus petit d'abord). */
export interface Detail { tris: number; rang: number; poser(): void }

/** Dresse un bâtiment ; `details` reçoit ses ornements, à poser ensuite selon le budget. */
export function dresser(b: BatimentMonde, t: Lots, a: Alentours, enfoui: Enfoui, details?: Detail[]) {
  const archi = b.archi ?? HABIT, c = Math.cos(b.cap), s = Math.sin(b.cap), hl = b.largeur / 2, hp = b.profondeur / 2, k = Math.abs(Math.round(b.x * 7 + b.z * 13));
  const P = (u: number, v: number, y: number) => [b.x + c * u - s * v, y, b.z + s * u + c * v], N = (u: number, ny: number, v: number) => [c * u - s * v, ny, s * u + c * v];
  const su = RELEVES.get(b), deja = su && su.a === a && su.enfoui === enfoui ? su : null, sols = deja?.sols ?? [[-hl, -hp], [hl, -hp], [hl, hp], [-hl, hp]].map(([u, v]) => { const q = P(u, v, 0); return a.sol(q[0], q[2]); });
  const sol = sols.reduce((v, q) => v + q, 0) / 4, eglise = b.style === "clocher", tour = eglise && Math.max(hl, hp) < 5.5, haut = sol + b.hauteur;
  const type = archi.type ?? typeBati(RANG[b.style] ?? 0, b.largeur, b.profondeur, b.hauteur, (k % 101) / 101), activite = b.style === "hangar", court = Math.min(hl, hp) * 2;
  // Grands halls et immeubles : toit plat ; une école ou un atelier étroit garde deux pans, doux.
  const plat = b.style === "immeuble" || (activite && (court > 22 || (type === "commerce" && court > 14)));
  const boutique = b.style === "immeuble" && b.hauteur > 6.5 && a.boutique(b);
  const vers = deja ? deja.vers : a.rue(b.x, b.z), FACES = [[0, -1, hl, hp], [0, 1, hl, hp], [1, 0, hp, hl], [-1, 0, hp, hl]] as const, COINS = [[0, 1], [2, 3], [1, 2], [3, 0]];
  /** Point de la façade f : e de -1 (gauche vu du dehors) à 1, à la hauteur y, décollé de `d`. */
  const F = (f: number, e: number, y: number, d = 0) => { const [u, v, demi, dec] = FACES[f]; return u === 0 ? P(e * demi * v, (dec + d) * v, y) : P((dec + d) * u, -e * demi * u, y); };
  // Mur mitoyen ou pris dans le voisin : rien à dresser.
  const caches = deja?.caches ?? FACES.map((_, f) => [-0.96, -0.5, 0, 0.5, 0.96].every((e) => { const q = F(f, e, 0, 0.3); return enfoui(q[0], q[2], haut - 0.15, b); })); if (!deja) RELEVES.set(b, { a, enfoui, sols, caches, vers });
  // La façade sur rue : la seule qui reçoive des ornements. Sans rue, l'entrée va sur un grand côté.
  let front = -1, mieux = 0; if (vers) FACES.forEach(([u, v, , ecart], f) => { const n = N(u, 0, v), d = n[0] * vers[0] + n[2] * vers[1] - ecart * 0.01; if (d > mieux) { mieux = d; front = f; } }); if (front >= 0 && caches[front]) front = -1;
  const entree = front >= 0 ? front : [0, 1, 2, 3].map((i) => (hl >= hp ? i + (k & 1) : i + 2 + (k & 1)) % 4).find((f) => !caches[f]) ?? -1;
  /** Pied de chaque façade (m), et le sol d'où comptent ses étages : là où le terrain passe au plus bas, à un mètre près. */
  const pieds = COINS.map(([i, j]) => Math.min(sols[i], sols[j]) - 0.6), bases = COINS.map(([i, j], f) => Math.min((sols[i] + sols[j]) / 2, pieds[f] + 1.5));
  let bloc: Bloc = type !== "maison" ? type : archi.colombage !== undefined ? "colombage" : k % 5 < 2 ? "encadree" : "enduit"; if (type === "maison" && bloc !== "enduit" && haut - Math.min(...bases) > 7.8) bloc = "enduit";
  const plan = PLAN[bloc], eT = type === "hangar" || type === "ecole" ? 3.4 : ETAGE;
  /** Étages, première travée et hauteur d'étage de la façade f, comptés depuis `base`. */
  const trame = (f: number, base: number, dec = 0) => {
    const h = Math.max(2.2, haut - base), etages = Math.max(1, type === "eglise" || type === "tour" ? 2 : Math.round(h / eT)), nb = Math.max(1, Math.round((FACES[f][2] * 2) / plan.travee)), porte = k & 8 && type !== "commerce" ? 4 : 0, pos = type === "garage" || type === "commerce" ? 0 : (k >> 4) % nb;
    return { etages: bloc === "immeuble" ? etages : Math.min(plan.etages - dec, etages), nb, h, u0: f === entree && !(type === "garage" && front < 0) ? (porte + 7 * pos) % TRAVEES : type === "commerce" ? 4 : nb > 3 ? 1 : k & (16 << f) ? 5 : 1 };
  };
  FACES.forEach(([u, v], f) => {
    if (caches[f]) return; const n = N(u, 0, v), shop = boutique && f === front;
    if (shop) { const [, , demi] = FACES[f], yR = bases[f] + RDC, s0 = ((k + f) % 4) / 4, s1 = s0 + Math.max(1, Math.round((demi * 2) / 6.4)) / 4; t.rdc.face([F(f, -1, pieds[f]), F(f, 1, pieds[f]), F(f, 1, yR), F(f, -1, yR)], n, 0xffffff, [s0, 0, s1, 0, s1, 1, s0, 1]); }
    const base = bases[f] + (shop ? RDC : 0), { etages, nb, h, u0 } = trame(f, base), hE = h / etages, x0 = u0 / TRAVEES, x1 = x0 + nb / TRAVEES;
    // Un immeuble plus haut que son bloc empile plusieurs rectangles ; les autres murs n'en ont qu'un.
    for (let e = 0, rang = shop ? 1 : 0; e < etages; rang = 1) {
      const m = Math.min(etages - e, plan.etages - rang), b0 = e ? base + e * hE : shop ? base : pieds[f], y1 = e + m >= etages ? haut : base + (e + m) * hE, v1 = plan.y + (rang + m) * ETAGE_PX, v0 = e || shop ? plan.y + rang * ETAGE_PX : Math.max(plan.y - PIED_PX + 1, v1 - ((y1 - b0) / hE) * ETAGE_PX);
      t.murs.face([F(f, -1, b0), F(f, 1, b0), F(f, 1, y1), F(f, -1, y1)], n, b.mur, [x0, v0 / HAUTE, x1, v0 / HAUTE, x1, v1 / HAUTE, x0, v1 / HAUTE]); e += m;
    }
  });

  if (tour) clocher(t.toits, archi, b.toit, b.mur, haut, hl, hp, P, N);
  else if (plat) t.toits.face([P(-hl, hp, haut), P(hl, hp, haut), P(hl, -hp, haut), P(-hl, -hp, haut)], [0, 1, 0], activite ? b.toit : 0x7a7d80);
  // ----- Toit en pente : repère du faîtage (le long de la rue, ou pignon sur rue) -----
  // Le faîtage suit la grande longueur ; « pignon sur rue » le tourne vers la rue quand la maison est presque carrée.
  const enTravers = !eglise && (archi.forme === "pignon" && front >= 0 && Math.max(hl, hp) < Math.min(hl, hp) * 1.6 ? front < 2 : hp > hl * 1.15), L = enTravers ? hp : hl, W = enTravers ? hl : hp;
  const Q = enTravers ? (u: number, v: number, y: number) => P(-v, u, y) : P, M = enTravers ? (u: number, ny: number, v: number) => N(-v, ny, u) : N;
  const montee = eglise ? Math.min(9, W * 1.1) : activite ? Math.min(type === "ecole" ? 3.5 : 2.2, W * (type === "ecole" ? archi.pente * 0.55 : 0.2)) : Math.min(5, W * archi.pente), y = haut + montee, o = eglise || activite ? 0.25 : archi.debord, long = Math.hypot(W, montee), ny = W / long, nv = montee / long, bas = haut - (o * montee) / W, ou = o > 0.4 ? o : 0;
  const croupes = !eglise && archi.forme === "croupes", demi = !eglise && archi.forme === "demi", faite = croupes ? Math.max(0, L - W) : demi ? Math.max(0, L - 0.4 * W) : L + ou;
  if (!tour && !plat) {
    const yc = haut + 0.6 * montee, vc = 0.4 * W;
    for (const e of [1, -1]) {
      const q = [Q((-L - ou) * e, (W + o) * e, bas), Q((L + ou) * e, (W + o) * e, bas)];
      if (demi) q.push(Q((L + ou) * e, vc * e, yc), Q(faite * e, 0, y), Q(-faite * e, 0, y), Q((-L - ou) * e, vc * e, yc)); else q.push(Q(faite * e, 0, y), Q(-faite * e, 0, y));
      t.toits.face(q, M(0, ny, nv * e), b.toit);
    }
    // Pignon : une fenêtre de comble s'il y a la place de la loger, sinon l'enduit nu entre deux.
    const genre: Pignon | null = type === "hangar" ? null : archi.pignon !== undefined ? "ecailles" : bloc === "colombage" ? "colombage" : "enduit", r0 = genre ? PIGNONS[genre] : plan.y + plan.etages * ETAGE_PX - 20, pxm = Math.min(montee < 2.5 ? 12 : 64 / 3.2, 62 / montee), uC = type === "hangar" ? 0 : eglise ? 288 : montee < 2.5 ? 160 : 32;
    const U = (v: number) => (uC + (v / 3.2) * CASE) / LARGE, v0 = (r0 + 1) / HAUTE, v1 = v0 + ((demi ? 0.6 : 1) * (genre ? montee * pxm : 14)) / HAUTE, uv = demi ? [U(-W), v0, U(W), v0, U(vc), v1, U(-vc), v1] : [U(-W), v0, U(W), v0, U(0), v1];
    for (const e of [1, -1]) {
      const pignon = archi.pignon ?? b.mur;
      if (croupes) { const h = Math.hypot(L - faite, montee); t.toits.face([Q((L + o) * e, (W + o) * e, bas), Q((L + o) * e, -(W + o) * e, bas), Q(faite * e, 0, y)], M((montee / h) * e, (L - faite) / h, 0), b.toit); continue; }
      const q = Q((L + 0.3) * e, 0, 0), pris = enfoui(q[0], q[2], y - 0.3, b);
      if (demi) { t.toits.face([Q(L * e, vc * e, yc), Q(L * e, -vc * e, yc), Q(faite * e, 0, y)], M(e * 0.7, 0.7, 0), b.toit); if (!pris) t.murs.face([Q(L * e, W * e, haut), Q(L * e, -W * e, haut), Q(L * e, -vc * e, yc), Q(L * e, vc * e, yc)], M(e, 0, 0), pignon, uv); }
      else if (!pris) t.murs.face([Q(L * e, W * e, haut), Q(L * e, -W * e, haut), Q(L * e, 0, y)], M(e, 0, 0), pignon, uv);
    }
  }
  if (!details || eglise || (activite && type !== "ecole")) return;

  // ----- Ornements -----
  const loin = vers ? Math.hypot(vers[0], vers[1]) : 999;
  const poser = (tris: number, priorite: number, f: () => void) => details.push({ tris, rang: loin + priorite + (k % 17), poser: f });
  /** Cheminées : un fût à quatre pans qui dépasse du faîte. */
  if (!plat && archi.cheminees && type !== "garage" && type !== "grange") for (let i = 0; i < archi.cheminees; i++) {
    const u = (i ? -1 : 1) * faite * (k % 2 ? 0.75 : -0.75), r = 0.28, h0 = y - 0.6, h1 = y + 0.75, teinte = b.mur === archi.pignon ? 0x8d8a84 : 0xa5735c;
    poser(8, 12, () => { const S = [Q(u - r, -r, 0), Q(u - r, r, 0), Q(u + r, r, 0), Q(u + r, -r, 0)], n = [M(-1, 0, 0), M(0, 0, 1), M(1, 0, 0), M(0, 0, -1)]; S.forEach((p, j) => { const q = S[(j + 1) % 4]; t.toits.face([[p[0], h0, p[2]], [q[0], h0, q[2]], [q[0], h1, q[2]], [p[0], h1, p[2]]], n[j], teinte); }); });
  }
  if (front < 0 || loin > 45) return;
  const [nu, nw, large] = FACES[front], nf = N(nu, 0, nw), base = bases[front] + (boutique ? RDC : 0), T = trame(front, base), rang0 = boutique ? 1 : 0, nb = T.nb, pas = 2 / nb, haute = T.h / T.etages;
  /** Panneau plat sur la façade : de e0 à e1, de a0 à a1. */
  const panneau = (e0: number, e1: number, a0: number, a1: number, teinte: number, d = 0.04) => t.toits.face([F(front, e0, a0, d), F(front, e1, a0, d), F(front, e1, a1, d), F(front, e0, a1, d)], nf, teinte);
  const pied = base;
  /** Ouverture `q` de la travée i et de l'étage j, rapportée à la façade : de e0 à e1, de a0 à a1. */
  const place = (q: { x: number; y: number; l: number; h: number }, i: number, j: number) => { const e = -1 + i * pas; return [e + (pas * q.x) / CASE, e + (pas * (q.x + q.l)) / CASE, base + (j + q.y / ETAGE_PX) * haute, base + (j + (q.y + q.h) / ETAGE_PX) * haute]; };
  if (archi.volets !== undefined && (type === "maison" || type === "immeuble") && bloc !== "colombage") {
    const baies: number[][] = [], l = (pas * 10) / CASE;
    for (let j = 0; j < Math.min(3, T.etages, plan.etages - rang0); j++) for (let i = 0; i < Math.min(5, nb); i++) {
      const q = plan.cases[j + rang0][(T.u0 + i) % TRAVEES][0]; if (!q || q.genre !== "fenetre" || q.clos || q.balcon || q.l > 30) continue;
      const [e0, e1, a0, a1] = place(q, i, j), m = (pas * 3) / CASE; baies.push([Math.max(-1, e0 - m - l), e0 - m, a0, a1], [e1 + m, Math.min(1, e1 + m + l), a0, a1]);
    }
    const teinte = archi.volets; if (baies.length) poser(baies.length * 2, 0, () => { for (const [e0, e1, a0, a1] of baies) panneau(e0, e1, a0, a1, teinte); });
  }
  // Auvent au-dessus de la porte d'entrée.
  if (type === "maison" && k % 3) for (let i = 0; i < nb; i++) {
    const q = plan.cases[0][(T.u0 + i) % TRAVEES][0]; if (q.genre !== "porte") continue;
    const [e0, e1, , a1] = place(q, i, 0), m = 0.35 / large, h = a1 + 0.35; poser(4, 2, () => { t.toits.vers([F(front, e0 - m, h, 0), F(front, e1 + m, h, 0), F(front, e1 + m, h - 0.28, 0.9), F(front, e0 - m, h - 0.28, 0.9)], [nf[0] * 0.3, 0.95, nf[2] * 0.3], b.toit); panneau(e0 - m, e1 + m, h - 0.42, h - 0.28, 0xe6e1d6, 0.9); }); break;
  }
  if (archi.chainage !== undefined && type !== "garage" && type !== "grange" && !activite) { const teinte = archi.chainage, ep = 0.5 / large; poser(4, 4, () => { panneau(-1, -1 + ep, pied, haut, teinte); panneau(1 - ep, 1, pied, haut, teinte); }); }
  if (archi.balcon !== undefined && type === "maison" && haut - sol > 4) {
    const teinte = archi.balcon, h = haut - Math.min(ETAGE, (haut - sol) / 2);
    poser(4, -10, () => { panneau(-0.96, 0.96, h - 0.1, h + 0.85, teinte, 0.55); t.toits.vers([F(front, -0.96, h - 0.1, 0), F(front, -0.96, h - 0.1, 0.55), F(front, 0.96, h - 0.1, 0.55), F(front, 0.96, h - 0.1, 0)], [0, -1, 0], teinte); });
  }
  // Lucarne : seulement sur le pan qui regarde la rue.
  if (archi.lucarne && type === "maison" && !plat && !croupes && enTravers === front >= 2 && montee > 2 && faite > 1.5) {
    const e = (enTravers ? -nu : nw) >= 0 ? 1 : -1, a0 = haut + montee * 0.15, a1 = a0 + 1, vA = W * (1 - 0.15), vB = W * (1 - 1 / montee - 0.15), r = 0.6;
    poser(6, 16, () => {
      t.toits.vers([Q(-r * e, vA * e, a0), Q(r * e, vA * e, a0), Q(r * e, vA * e, a1), Q(-r * e, vA * e, a1)], M(0, 0, e), b.mur);
      for (const g of [1, -1]) { const q = [Q(r * g * e, vA * e, a1), Q(0, vA * e, a1 + 0.45), Q(0, Math.max(0, vB - 0.45 / Math.max(0.2, montee / W)) * e, a1 + 0.45), Q(r * g * e, Math.max(0, vB) * e, a1)]; t.toits.vers(q, M(g * e * 0.6, 0.8, 0), b.toit); }
    });
  }
}

/** Clocher d'une tour : flèche, toit bas, bulbe ou créneaux. */
function clocher(t: Lot, archi: Habit, toit: number, mur: number, haut: number, hl: number, hp: number, P: (u: number, v: number, y: number) => number[], N: (u: number, ny: number, v: number) => number[]) {
  const coins = (k: number, y: number) => [P(-hl * k, -hp * k, y), P(-hl * k, hp * k, y), P(hl * k, hp * k, y), P(hl * k, -hp * k, y)], n = [[-1, 0], [0, 1], [1, 0], [0, -1]];
  const pointe = (k: number, y: number, y1: number, teinte: number) => { const S = coins(k, y); S.forEach((q, i) => t.face([q, S[(i + 1) % 4], P(0, 0, y1)], N(n[i][0] * 0.9, 0.4, n[i][1] * 0.9), teinte)); };
  const tronc = (k0: number, y0: number, k1: number, y1: number) => { const A = coins(k0, y0), B = coins(k1, y1); A.forEach((q, i) => t.face([q, A[(i + 1) % 4], B[(i + 1) % 4], B[i]], N(n[i][0] * 0.9, 0.4, n[i][1] * 0.9), toit)); };
  if (archi.clocher === "fleche") pointe(1, haut, haut + Math.max(5, hl * 3.4), toit);
  else if (archi.clocher === "carre") pointe(1.08, haut, haut + Math.max(1.2, hl * 0.6), toit);
  else if (archi.clocher === "bulbe") { const h = Math.max(4.5, hl * 2.6); tronc(0.75, haut, 1.05, haut + h * 0.3); tronc(1.05, haut + h * 0.3, 0.3, haut + h * 0.65); pointe(0.3, haut + h * 0.65, haut + h, toit); }
  else {
    const S = coins(1, haut); t.face([S[1], S[2], S[3], S[0]], [0, 1, 0], 0x7a7d80);
    S.forEach((q, i) => { const r = S[(i + 1) % 4], m = (f: number, y: number) => [q[0] + (r[0] - q[0]) * f, y, q[2] + (r[2] - q[2]) * f]; for (const f of [0, 0.75]) t.face([m(f, haut), m(f + 0.25, haut), m(f + 0.25, haut + 0.9), m(f, haut + 0.9)], N(n[i][0], 0, n[i][1]), mur); });
  }
}
