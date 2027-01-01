// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Bêtes et oiseaux de la campagne : troupeaux des enclos, chevreuils et lapins en lisière, vols d'oiseaux.
 * Rien ne vit au-delà de quelques centaines de mètres du joueur. Aucune bête n'est jamais touchée : elles esquivent toujours,
 * ne sont pas des obstacles, et les sauvages ne s'approchent pas des chaussées.
 */
import { alea, COINS, type Campagne, type Enclos, type Espece, type Massif } from "./campagne.ts";
import type { Carte } from "./carte/types.ts";
import { mondeDe } from "./fondLieux.ts";
import type { Menace } from "./pietons.ts";

export type Animal = Espece | "chevreuil" | "lapin" | "biche" | "sanglier"; // les deux derniers : `gibier.ts`
export interface Bete {
  espece: Animal; x: number; y: number; z: number; cap: number; vit: number; phase: number; e: number; robe: number; tic: number; vif: number;
  etat: "broute" | "marche" | "regarde" | "couche" | "fuite"; reste: number;
  /** But de marche. */
  bx: number; bz: number;
  /** Tête : tournée (rad, droite positive), baissée (0 à 1) ; corps couché (0 à 1) ; pente du sol sous la bête (rad). */
  tete: number; vise: number; bas: number; couche: number; pente: number; pas: number;
}
/** Demi-longueur, demi-largeur (m), allure de pas et de fuite (m/s). */
export const CARRURE: Record<Animal, { L: number; l: number; marche: number; fuite: number }> = {
  vache: { L: 1.15, l: 0.36, marche: 0.7, fuite: 5.5 }, cheval: { L: 1.15, l: 0.32, marche: 0.95, fuite: 8 }, mouton: { L: 0.6, l: 0.27, marche: 0.55, fuite: 5 },
  chevreuil: { L: 0.6, l: 0.17, marche: 0.8, fuite: 10.5 }, lapin: { L: 0.2, l: 0.09, marche: 0.7, fuite: 7.5 },
  biche: { L: 0.85, l: 0.24, marche: 1, fuite: 8.5 }, sanglier: { L: 0.7, l: 0.27, marche: 0.9, fuite: 6 },
};
export type SorteOiseau = "mouette" | "corbeau" | "passereau" | "rapace";
export interface Oiseau { sorte: SorteOiseau; x: number; y: number; z: number; vx: number; vy: number; vz: number; cap: number; roulis: number; /** Battement (rad) et ouverture des ailes (0 repliées). */ aile: number; ouvert: number; phase: number; plane: number; retard: number; ox: number; oy: number; oz: number; pique: number; e: number }
interface Vol { sorte: SorteOiseau; pose: boolean; x: number; y: number; z: number; cap: number; tour: number; haut: number; vit: number; tic: number; fuite: number; oiseaux: Oiseau[] }
type Droit = (x: number, z: number) => boolean;
interface Troupeau { e: Enclos; betes: Bete[]; ok: Droit }
interface Harde { m: Massif; betes: Bete[]; alerte: number }

const VUE = 230, OUBLI = 290, RECUL_ROUTE = 10;
const ecart = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export type Niveau = "fluide" | "moyen" | "hd" | "ultra";
const NOMBRES: Record<Niveau, { vue: number; hardes: number; vols: number }> = { fluide: { vue: 120, hardes: 1, vols: 1 }, moyen: { vue: 150, hardes: 1, vols: 2 }, hd: { vue: VUE, hardes: 2, vols: 3 }, ultra: { vue: VUE + 50, hardes: 3, vols: 5 } };

export class Animaux {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly betes: Bete[] = []; readonly oiseaux: Oiseau[] = [];
  readonly troupeaux: Troupeau[] = []; readonly hardes: Harde[] = []; readonly vols: Vol[] = [];
  private c: Campagne; private carte: Carte; private h: () => number; private attente = 0; private neuf = true;
  /** Vitesse voulue par la dernière esquive. */
  private ex = 0; private ez = 0;
  constructor(carte: Carte, c: Campagne, hasard: () => number = Math.random) { this.carte = carte; this.c = c; this.h = hasard; }

  pas(dt: number, x: number, z: number, menaces: readonly Menace[], niveau: Niveau, nuit = 0) {
    if ((this.attente -= dt) <= 0) { this.attente = 0.4; this.peupler(x, z, niveau, nuit); this.neuf = false; }
    for (const t of this.troupeaux) for (const b of t.betes) this.brouter(b, dt, t, menaces);
    for (const t of this.hardes) this.vivre(t, dt, menaces);
    for (const v of this.vols) this.voler(v, dt, menaces);
  }

  // ===== Qui vit autour du joueur =====
  private peupler(x: number, z: number, niveau: Niveau, nuit: number) {
    const N = NOMBRES[niveau]; let change = false;
    for (let i = this.troupeaux.length - 1; i >= 0; i--) { const { e } = this.troupeaux[i]; if (Math.hypot(e.x - x, e.z - z) > N.vue + OUBLI - VUE + e.r) { this.troupeaux.splice(i, 1); change = true; } }
    for (const e of this.c.enclos) if (Math.hypot(e.x - x, e.z - z) < N.vue + e.r && !this.troupeaux.some((t) => t.e === e)) { this.troupeaux.push(this.troupeau(e, nuit)); change = true; }
    for (let i = this.hardes.length - 1; i >= 0; i--) { const b = this.hardes[i].betes; if (b.every((q) => Math.hypot(q.x - x, q.z - z) > (this.hardes[i].alerte > 5 ? 110 : 190))) { this.hardes.splice(i, 1); change = true; } }
    if (this.hardes.length < N.hardes && this.harde(x, z)) change = true;
    for (let i = this.vols.length - 1; i >= 0; i--) { const v = this.vols[i]; if (Math.hypot(v.x - x, v.z - z) > 420 || nuit > 0.6 && Math.hypot(v.x - x, v.z - z) > 120) { this.vols.splice(i, 1); change = true; } }
    if (nuit < 0.5 && this.vols.length < N.vols && this.envoler(x, z)) change = true;
    if (!change) return;
    this.betes.length = this.oiseaux.length = 0;
    for (const t of this.troupeaux) this.betes.push(...t.betes); for (const t of this.hardes) this.betes.push(...t.betes); for (const v of this.vols) this.oiseaux.push(...v.oiseaux);
  }
  private naitre(espece: Animal, x: number, z: number, h: () => number, robe: number, petit = false): Bete {
    const b: Bete = { espece, x, y: 0, z, cap: h() * 6.283, vit: 0, phase: h() * 6.283, e: (petit ? 0.62 : 0.92) + h() * 0.16, robe, tic: h() * 100, vif: h(), etat: "broute", reste: h() * 6, bx: x, bz: z, tete: 0, vise: 0, bas: h() < 0.7 ? 1 : 0, couche: 0, pente: 0, pas: 0 };
    b.y = this.c.facette(x, z); this.pencher(b); return b;
  }
  /** Le troupeau d'un enclos est toujours le même, à peu près aux mêmes places. */
  private troupeau(e: Enclos, nuit: number): Troupeau {
    const h = alea(e.graine), marge = CARRURE[e.espece].L * 1.08 + 0.25, t: Troupeau = { e, betes: [], ok: (x, z) => this.permis(e, x, z, marge) }, cx = e.x0 + (e.x1 - e.x0) * (0.35 + 0.3 * h()), cz = e.z0 + (e.z1 - e.z0) * (0.35 + 0.3 * h());
    for (let i = 0; i < e.n; i++) for (let k = 0; k < 8; k++) {
      // Groupe lâche, et quelques solitaires
      const loin = h() < 0.3 ? 1 : 0.42, p = mondeDe(e.l, cx + (h() - 0.5) * (e.x1 - e.x0) * loin, cz + (h() - 0.5) * (e.z1 - e.z0) * loin); if (!this.permis(e, p.x, p.z, 1.6) || t.betes.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < 2.6)) continue;
      const b = this.naitre(e.espece, p.x, p.z, h, (e.robe + h() * 0.35) % 1, i > 2 && h() < 0.2); if (h() < 0.16 + nuit * 0.5 && e.espece !== "cheval") { b.etat = "couche"; b.couche = 1; b.bas = 0; b.reste = 15 + h() * 40; } t.betes.push(b); break;
    }
    return t;
  }
  /** Chevreuils ou lapins en lisière d'une forêt voisine, jamais près d'une route. */
  private harde(x: number, z: number): boolean {
    let m: Massif | null = null, d = 230; for (const q of this.c.massifs) { const e = Math.hypot(q.x - x, q.z - z) - q.r; if (e < d && !this.hardes.some((t) => t.m === q)) { d = e; m = q; } }
    if (!m) return false; const p = this.c.peuplement(m, 1); if (!p.fini || !p.nl) return false;
    for (let essai = 0; essai < 6; essai++) {
      const k = Math.floor(this.h() * p.nl) * 2, X = p.lisiere[k], Z = p.lisiere[k + 1], D = Math.hypot(X - x, Z - z); if (D < (this.neuf ? 35 : 75) || D > 170 || !this.sauvagePermis(X, Z, 6)) continue;
      const lapin = this.h() < 0.45, n = lapin ? 2 + Math.floor(this.h() * 3) : 1 + Math.floor(this.h() * 3), t: Harde = { m, betes: [], alerte: 0 };
      for (let i = 0; i < n * 3 && t.betes.length < n; i++) { const a = this.h() * 6.283, r = 1 + this.h() * (lapin ? 4 : 6), bx = X + Math.cos(a) * r, bz = Z + Math.sin(a) * r; if (this.sauvagePermis(bx, bz, 5)) t.betes.push(this.naitre(lapin ? "lapin" : "chevreuil", bx, bz, this.h, this.h())); }
      if (t.betes.length) { this.hardes.push(t); return true; }
    }
    return false;
  }

  // ===== Terrain =====
  /** Dans le pré, à `marge` des clôtures, hors de l'abri et de l'auge. */
  permis(e: Enclos, x: number, z: number, marge: number): boolean {
    // Appelée sans cesse : changement de repère écrit en clair, sans objet temporaire
    const s = Math.sin(e.l.cap), c = Math.cos(e.l.cap), dx = x - e.l.x, dz = z - e.l.z, u = c * dx + s * dz, w = c * dz - s * dx; if (u < e.x0 + marge || u > e.x1 - marge || w < e.z0 + marge || w > e.z1 - marge) return false;
    const m = marge * 0.7, { ABRI: A, AUGE: G } = COINS; return !(Math.abs(u - e.x1 + A.x) < A.dx + m && Math.abs(w - e.z0 - A.z) < A.dz + m) && !(Math.abs(u - e.x0 - G.x) < G.dx + m && Math.abs(w - e.z1 + G.z) < G.dz + m) && !(u < e.x0 + 6.2 && Math.abs(w - (e.z0 + e.z1) / 2 - 3.6) < 1.5 + m);
  }
  private sauvage: Droit = (x, z) => this.sauvagePermis(x, z);
  private sauvagePermis(x: number, z: number, plus = 0) { return this.carte.bordRoute!(x, z) > RECUL_ROUTE + plus && this.c.facette(x, z) > 2.5 && !this.clos(x, z); }
  private clos(x: number, z: number) { for (const t of this.troupeaux) if (Math.hypot(t.e.x - x, t.e.z - z) < t.e.r + 1) return true; for (const f of this.c.fermes) if (Math.hypot(f.x - x, f.z - z) < f.r + 2) return true; for (const f of this.c.habitations.maisons) if (Math.hypot(f.x - x, f.z - z) < f.r + 2) return true; return false; }
  private pencher(b: Bete) { const L = CARRURE[b.espece].L * 0.7 * b.e, s = Math.sin(b.cap) * L, c = Math.cos(b.cap) * L; b.pente = Math.atan2(this.c.facette(b.x + s, b.z - c) - this.c.facette(b.x - s, b.z + c), 2 * L); }

  // ===== Esquive =====
  /** Vrai si un véhicule va passer sur la bête : la vitesse d'esquive est dans (ex, ez). `ok` dit où elle a le droit d'aller. */
  private esquiver(b: Bete, menaces: readonly Menace[], ok: Droit): boolean {
    const C = CARRURE[b.espece], R = C.L * b.e;
    for (const m of menaces) {
      const dx = b.x - m.x, dz = b.z - m.z; if (dx * dx + dz * dz > 3600) continue;
      const v = Math.hypot(m.vx, m.vz), roule = v > 1, ax = roule ? m.vx / v : Math.sin(m.cap), az = roule ? m.vz / v : -Math.cos(m.cap), lo = dx * ax + dz * az, tr = dz * ax - dx * az;
      const biais = Math.abs(ax * Math.cos(m.cap) + az * Math.sin(m.cap)), droit = Math.sqrt(Math.max(0, 1 - biais * biais)), marge = m.dl * droit + m.dL * biais + R + 0.5, long = m.dL * droit + m.dl * biais + R;
      if (Math.abs(tr) > marge || lo < -long - 0.3 || lo > long + 1 + v * 2.2) continue;
      const cote = tr >= 0 ? 1 : -1;
      for (let i = 0; i < 2; i++) {
        const c = i ? -cote : cote, e = c * marge * 1.06 - tr; if (!ok(b.x - az * e, b.z + ax * e)) continue;
        const vf = Math.min(C.fuite * 1.3, Math.max(1.6, Math.abs(e) / (roule ? Math.max(0.1, (lo - long) / v - 0.3) : 0.6))); this.ex = -az * Math.sign(e) * vf; this.ez = ax * Math.sign(e) * vf; return true;
      }
      const s = lo >= 0 ? 1 : -1; this.ex = ax * s * C.fuite; this.ez = az * s * C.fuite; return true; // coincée : elle file droit devant
    }
    return false;
  }
  /** Dernier recours : jamais de recouvrement, la bête bondit du côté libre le plus proche. */
  private degager(b: Bete, menaces: readonly Menace[], ok: Droit) {
    const R = CARRURE[b.espece].L * b.e * 0.85;
    for (const m of menaces) {
      const dx = b.x - m.x, dz = b.z - m.z; if (dx * dx + dz * dz > 64) continue;
      const s = Math.sin(m.cap), c = Math.cos(m.cap), lo = dx * s - dz * c, la = dx * c + dz * s, A = m.dL + R, B = m.dl + R; if (Math.abs(lo) >= A || Math.abs(la) >= B) continue;
      let mieux = Infinity, mx = b.x, mz = b.z;
      for (let k = 0; k < 4; k++) { const l = k === 0 ? A : k === 1 ? -A : lo, t = k === 2 ? B : k === 3 ? -B : la, X = m.x + l * s + t * c, Z = m.z - l * c + t * s, q = Math.hypot(X - b.x, Z - b.z) + (ok(X, Z) ? 0 : 100); if (q < mieux) { mieux = q; mx = X; mz = Z; } }
      b.x = mx; b.z = mz;
    }
  }

  // ===== Troupeaux =====
  private brouter(b: Bete, dt: number, t: Troupeau, menaces: readonly Menace[]) {
    const e = t.e, C = CARRURE[b.espece], ok = t.ok; b.tic += dt; b.reste -= dt;
    let vx = 0, vz = 0;
    // Un véhicule dans le pré, ou qui y vient : le troupeau s'écarte ; un passage sur la route fait seulement lever la tête
    let proche: Menace | null = null, dp = 26; for (const m of menaces) { const d = Math.hypot(m.x - b.x, m.z - b.z); if (d < dp) { dp = d; proche = m; } }
    const urgent = proche !== null && this.esquiver(b, menaces, ok);
    if (urgent) { vx = this.ex; vz = this.ez; b.etat = "fuite"; b.reste = 0.8 + this.h() * 1.4; }
    else if (proche && dp < 11 + 5 * b.vif && this.permis(e, proche.x, proche.z, -1)) { if (b.etat !== "fuite") { b.etat = "fuite"; b.pas = 0; } b.reste = Math.max(b.reste, 0.6); }
    else if (proche && b.etat === "broute" && Math.hypot(proche.vx, proche.vz) > 4 && this.h() < dt * 0.5) { b.etat = "regarde"; b.reste = 2 + this.h() * 4; b.vise = Math.max(-1.1, Math.min(1.1, ecart(Math.atan2(proche.x - b.x, b.z - proche.z) - b.cap))); }
    if (b.etat === "fuite" && !urgent) {
      if ((b.pas -= dt) <= 0) {
        // Meilleure échappée parmi dix directions : loin du véhicule, dans le pré, sans tourner sur place
        b.pas = 0.35 + this.h() * 0.4; let score = -Infinity; const a0 = this.h() * 6.283;
        for (let k = 0; k < 10; k++) { const a = a0 + k * 0.6283, L = 3 + 3 * this.h(), x = b.x + Math.sin(a) * L, z = b.z - Math.cos(a) * L; if (!ok(x, z)) continue; const s = (proche ? Math.hypot(x - proche.x, z - proche.z) : 0) - Math.abs(ecart(a - b.cap)) * 0.7; if (s > score) { score = s; b.bx = x; b.bz = z; } }
      }
      const dx = b.bx - b.x, dz = b.bz - b.z, d = Math.hypot(dx, dz), v = C.fuite * (0.4 + 0.25 * b.vif) * Math.min(1, d); if (d > 0.3) { vx = (dx / d) * v; vz = (dz / d) * v; }
      if (b.reste <= 0) { b.etat = "regarde"; b.reste = 2 + this.h() * 5; b.vise = proche ? Math.max(-1.2, Math.min(1.2, ecart(Math.atan2(proche.x - b.x, b.z - proche.z) - b.cap))) : 0; }
    }
    this.vaquer(b, dt, ok, t.betes);
    if (b.etat === "marche") { const dx = b.bx - b.x, dz = b.bz - b.z, d = Math.hypot(dx, dz), dr = Math.max(0, Math.cos(ecart(Math.atan2(dx, -dz) - b.cap))); if (d < 0.35) b.reste = 0; else { const v = C.marche * (0.75 + 0.4 * b.vif) * (0.9 + 0.15 * Math.sin(b.tic * 0.9)) * dr; vx = Math.sin(b.cap) * v; vz = -Math.cos(b.cap) * v; if (dr < 0.05) this.pivoter(b, Math.atan2(dx, -dz), dt, 1.1); else this.pivoter(b, Math.atan2(dx, -dz), dt, 0.9); } }
    this.bouger(b, dt, vx, vz, ok, urgent ? 9 : 4, t.betes); this.degager(b, menaces, ok);
  }
  /** Vie tranquille : brouter par petits pas, relever la tête, marcher un peu, se coucher. */
  private vaquer(b: Bete, dt: number, ok: Droit, voisins: readonly Bete[]) {
    if (b.reste <= 0 && b.etat !== "fuite") {
      const q = this.h(), petit = b.espece === "lapin" || b.espece === "chevreuil", but = (L: number) => { for (let k = 0; k < 6; k++) { const a = b.cap + (this.h() - 0.5) * (k < 3 ? 1.6 : 6), l = L * (0.5 + this.h()), x = b.x + Math.sin(a) * l, z = b.z - Math.cos(a) * l; if (ok(x, z) && !voisins.some((o) => o !== b && Math.hypot(o.x - x, o.z - z) < 2.1)) { b.bx = x; b.bz = z; return true; } } return false; };
      if (b.etat === "broute" ? q < 0.5 : q < 0.12) { if (but(b.etat === "broute" ? 1.4 : 5)) { b.etat = "marche"; b.reste = 12; } else b.reste = 2; }
      else if (q < 0.7) { b.etat = "broute"; b.reste = (petit ? 1.5 : 4) + this.h() * (petit ? 4 : 13); b.vise = 0; }
      else if (q < 0.76 && !petit && b.espece !== "cheval" && b.etat === "regarde") { b.etat = "couche"; b.reste = 25 + this.h() * 60; }
      else { b.etat = "regarde"; b.reste = 1.2 + this.h() * 6; b.vise = (this.h() - 0.5) * 2; }
    }
    if ((b.etat === "regarde" || b.etat === "couche") && this.h() < dt * 0.35) b.vise = this.h() < 0.3 ? 0 : (this.h() - 0.5) * 2.1;
    // En broutant la tête balaie l'herbe ; en marchant elle se relève à moitié
    const vise = b.etat === "broute" ? 0.22 * Math.sin(b.tic * 0.8 + b.vif * 6) : b.etat === "marche" || b.etat === "fuite" ? 0 : b.vise, bas = b.etat === "broute" ? 0.93 + 0.07 * Math.sin(b.tic * 3.1) : b.etat === "marche" ? 0.35 + 0.35 * Math.sin(b.vif * 9) : b.etat === "fuite" ? -0.15 : 0;
    b.tete += (vise - b.tete) * Math.min(1, dt * 2.6); b.bas += (bas - b.bas) * Math.min(1, dt * (b.etat === "fuite" ? 6 : 1.7)); b.couche += ((b.etat === "couche" ? 1 : 0) - b.couche) * Math.min(1, dt * (b.etat === "fuite" ? 7 : 1.2));
  }
  private pivoter(b: Bete, cap: number, dt: number, w: number) { const e = ecart(cap - b.cap); b.cap += Math.max(-w * dt, Math.min(w * dt, e)); }
  private bouger(b: Bete, dt: number, vx: number, vz: number, ok: Droit, vif: number, voisins: readonly Bete[]) {
    for (const o of voisins) if (o !== b) { const dx = b.x - o.x, dz = b.z - o.z, d = Math.hypot(dx, dz), m = (CARRURE[b.espece].L * b.e + CARRURE[o.espece].L * o.e) * 0.72; if (d < m && d > 0.01) { const f = ((m - d) / m) * 1.5; vx += (dx / d) * f; vz += (dz / d) * f; } }
    const v = Math.hypot(vx, vz); if (v < 0.05) { b.vit += -b.vit * Math.min(1, dt * 6); return; }
    // Le long de la clôture, on glisse au lieu de s'arrêter
    const x = b.x + vx * dt, z = b.z + vz * dt; if (ok(x, z) || !ok(b.x, b.z)) { b.x = x; b.z = z; } else if (ok(x, b.z)) b.x = x; else if (ok(b.x, z)) b.z = z;
    if (v > 0.45 && b.etat !== "marche") this.pivoter(b, Math.atan2(vx, -vz), dt, vif);
    b.vit += (v - b.vit) * Math.min(1, dt * 8); const L = CARRURE[b.espece].L; b.phase = (b.phase + (b.vit * dt * 6.283) / (L * (0.95 + b.vit * 0.22))) % 6.2832; b.y = this.c.facette(b.x, b.z); this.pencher(b);
  }

  // ===== Bêtes sauvages =====
  private vivre(t: Harde, dt: number, menaces: readonly Menace[]) {
    let alerte = false;
    for (const b of t.betes) for (const m of menaces) { const d = Math.hypot(m.x - b.x, m.z - b.z), v = Math.hypot(m.vx, m.vz); if (d < (b.espece === "lapin" ? 24 : 42) + Math.min(14, v * 0.4)) alerte = true; }
    if (alerte) t.alerte = Math.max(t.alerte, 0.01); if (t.alerte > 0) t.alerte += dt; if (!alerte && t.alerte > 9) t.alerte = 0;
    for (const b of t.betes) {
      const C = CARRURE[b.espece], ok = this.sauvage; b.tic += dt; b.reste -= dt; let vx = 0, vz = 0;
      const urgent = this.esquiver(b, menaces, ok); if (urgent) { vx = this.ex; vz = this.ez; b.etat = "fuite"; b.reste = 2; t.alerte = Math.max(t.alerte, 0.5); }
      else if (t.alerte > 0 && t.alerte < 7 && b.etat !== "fuite") {
        // On se fige, tête haute, puis tout le monde détale, pas exactement ensemble
        b.etat = "regarde"; b.reste = 1; if (t.alerte > 0.35 + b.vif * 0.8) { b.etat = "fuite"; b.pas = 0; b.reste = 5; }
      }
      if (b.etat === "fuite" && !urgent) {
        if ((b.pas -= dt) <= 0) {
          b.pas = b.espece === "lapin" ? 0.35 + this.h() * 0.4 : 0.6 + this.h() * 0.6; let score = -Infinity, D = Infinity, px = b.x, pz = b.z; for (const m of menaces) { const d = Math.hypot(m.x - b.x, m.z - b.z); if (d < D) { D = d; px = m.x; pz = m.z; } }
          const a0 = this.h() * 6.283; for (let k = 0; k < 8; k++) { const a = a0 + k * 0.7854, L = 9, x = b.x + Math.sin(a) * L, z = b.z - Math.cos(a) * L; if (!this.sauvagePermis(x, z, 2) || !ok((b.x + x) / 2, (b.z + z) / 2)) continue; const s = Math.hypot(x - px, z - pz) * 1.2 - Math.hypot(x - t.m.x, z - t.m.z) * 0.6 - Math.abs(ecart(a - b.cap)) * 1.5 + this.h() * 3; if (s > score) { score = s; b.bx = x; b.bz = z; } }
          if (score === -Infinity) { b.bx = b.x; b.bz = b.z; }
        }
        const dx = b.bx - b.x, dz = b.bz - b.z, d = Math.hypot(dx, dz), v = C.fuite * (0.75 + 0.25 * b.vif) * Math.min(1, d * 0.6); if (d > 0.4) { vx = (dx / d) * v; vz = (dz / d) * v; }
        if (b.reste <= 0) { b.etat = "regarde"; b.reste = 3 + this.h() * 5; }
      }
      this.vaquer(b, dt, ok, t.betes);
      if (b.etat === "marche") { const dx = b.bx - b.x, dz = b.bz - b.z; if (Math.hypot(dx, dz) < 0.3) b.reste = 0; else { this.pivoter(b, Math.atan2(dx, -dz), dt, 1.6); const v = C.marche * (b.espece === "lapin" ? Math.max(0, Math.sin(b.tic * 4)) * 2 : 1); vx = Math.sin(b.cap) * v; vz = -Math.cos(b.cap) * v; } }
      // Un tronc devant : on le contourne
      const o = Math.hypot(vx, vz) > 0.5 ? this.c.tronc(b.x + vx * 0.25, b.z + vz * 0.25, 1.1) : null; if (o) { const dx = b.x + vx * 0.25 - o.x, dz = b.z + vz * 0.25 - o.z, d = Math.hypot(dx, dz) || 1; vx += (dx / d) * (1.1 - d) * 7; vz += (dz / d) * (1.1 - d) * 7; }
      this.bouger(b, dt, vx, vz, ok, 7, t.betes); this.degager(b, menaces, ok);
    }
  }

  // ===== Oiseaux =====
  private envoler(x: number, z: number): boolean {
    const a = this.h() * 6.283, D = 90 + this.h() * 130, X = x + Math.cos(a) * D, Z = z + Math.sin(a) * D, B = this.carte.lireBiome!(X, Z), q = this.h(), y = this.c.facette(X, Z);
    let sorte: SorteOiseau = B === "mer" || B === "cote" ? "mouette" : B === "plaine" ? (q < 0.6 ? "corbeau" : "passereau") : B === "foret" ? (q < 0.75 ? "passereau" : "rapace") : "rapace";
    if (sorte === "passereau" && this.vols.some((v) => v.sorte === "rapace") === false && q > 0.93) sorte = "rapace";
    if (this.vols.filter((v) => v.sorte === sorte).length >= (sorte === "mouette" ? 3 : sorte === "rapace" ? 1 : 2)) return false;
    const pose = sorte === "corbeau"; if (pose && (this.carte.bordRoute!(X, Z) < 16 || this.clos(X, Z) || this.c.foret(X, Z) || y < 6)) return false;
    const n = sorte === "rapace" ? 1 + Math.floor(this.h() * 1.6) : sorte === "passereau" ? 9 + Math.floor(this.h() * 7) : 4 + Math.floor(this.h() * 5), haut = sorte === "mouette" ? 14 + this.h() * 16 : sorte === "rapace" ? 45 + this.h() * 30 : 18 + this.h() * 16;
    const v: Vol = { sorte, pose, x: X, y: Math.max(0, y) + haut, z: Z, cap: this.h() * 6.283, tour: (this.h() < 0.5 ? -1 : 1) * (sorte === "passereau" ? 0.12 : sorte === "rapace" ? 0.28 : 0.35), haut, vit: sorte === "passereau" ? 10 : sorte === "rapace" ? 7 : 8, tic: this.h() * 50, fuite: 0, oiseaux: [] };
    for (let i = 0; i < n; i++) {
      const r = sorte === "passereau" ? 5 : pose ? 8 : 13, ox = (this.h() - 0.5) * 2 * r, oz = (this.h() - 0.5) * 2 * r, oy = (this.h() - 0.5) * (sorte === "passereau" ? 3 : 7), o: Oiseau = { sorte, x: X + ox, y: v.y + oy, z: Z + oz, vx: 0, vy: 0, vz: 0, cap: pose ? this.h() * 6.283 : v.cap, roulis: 0, aile: 0, ouvert: pose ? 0 : 1, phase: this.h() * 6.283, plane: this.h() * 4, retard: this.h() * 0.8, ox, oy, oz, pique: 0, e: 0.9 + this.h() * 0.2 };
      if (pose) o.y = this.c.facette(o.x, o.z); else { o.vx = Math.sin(v.cap) * v.vit; o.vz = -Math.cos(v.cap) * v.vit; } v.oiseaux.push(o);
    }
    this.vols.push(v); return true;
  }
  private voler(v: Vol, dt: number, menaces: readonly Menace[]) {
    v.tic += dt;
    if (v.pose) {
      for (const m of menaces) { const d = Math.hypot(m.x - v.x, m.z - v.z), vm = Math.hypot(m.vx, m.vz); if (d < 24 + Math.min(26, vm * 1.1)) { v.pose = false; v.cap = Math.atan2(v.x - m.x, m.z - v.z) + (this.h() - 0.5) * 0.8; v.y = this.c.facette(v.x, v.z) + 3; v.fuite = 0; break; } }
      if (v.pose) { for (const o of v.oiseaux) this.picorer(o, dt); return; }
    }
    v.fuite += dt; const loin = v.sorte === "corbeau" && v.fuite < 6; if (!loin) v.cap += v.tour * dt * (0.8 + 0.5 * Math.sin(v.tic * 0.21));
    v.x += Math.sin(v.cap) * v.vit * dt; v.z -= Math.cos(v.cap) * v.vit * dt; const sol = Math.max(0, this.c.facette(v.x, v.z)) + v.haut + 2.5 * Math.sin(v.tic * 0.3); v.y += Math.max(-2.5 * dt, Math.min(5 * dt, sol - v.y));
    for (const o of v.oiseaux) {
      if (v.sorte === "corbeau" && v.fuite < o.retard) { this.picorer(o, dt); continue; }
      // Chacun garde sa place à peu près, et en change lentement
      const f = 0.5 * Math.sin(v.tic * 0.23 + o.phase), tx = v.x + o.ox * (1 + f) + 2 * Math.sin(v.tic * 0.5 + o.retard * 9), ty = v.y + o.oy + 1.2 * Math.sin(v.tic * 0.7 + o.retard * 14), tz = v.z + o.oz * (1 - f) + 2 * Math.cos(v.tic * 0.43 + o.phase);
      const k = Math.min(1, dt * 1.6); let ax = Math.sin(v.cap) * v.vit + (tx - o.x) * 0.55, ay = (ty - o.y) * 0.8, az = -Math.cos(v.cap) * v.vit + (tz - o.z) * 0.55; const n = Math.hypot(ax, az), max = v.vit * 1.7; if (n > max) { ax *= max / n; az *= max / n; } ay = Math.max(-3, Math.min(4.6, ay));
      o.vx += (ax - o.vx) * k; o.vy += (ay - o.vy) * k; o.vz += (az - o.vz) * k; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
      // Terrain qui monte : l'envol suit la pente au lieu de la traverser
      if (v.sorte === "corbeau") o.y = Math.max(o.y, this.c.facette(o.x, o.z) + Math.min(4, (v.fuite - o.retard) * 1.8));
      const e = ecart(Math.atan2(o.vx, -o.vz) - o.cap); o.cap += e * Math.min(1, dt * 5); o.roulis += (Math.max(-0.8, Math.min(0.8, e * 2.2)) - o.roulis) * Math.min(1, dt * 3); o.ouvert += (1 - o.ouvert) * Math.min(1, dt * 9); o.pique += (0 - o.pique) * Math.min(1, dt * 6);
      // Battre, puis planer : les grands planent plus ; en montant on bat toujours
      if ((o.plane -= dt) < -3.5) o.plane = v.sorte === "passereau" ? 0.4 * this.h() : v.sorte === "corbeau" ? 0.8 * this.h() : 2 + 5 * this.h(); const plane = o.plane > 0 && o.vy < 1.2;
      o.phase += dt * (v.sorte === "passereau" ? 24 : v.sorte === "corbeau" ? 13 : v.sorte === "mouette" ? 10 : 7); const vise = plane ? 0.12 + 0.03 * Math.sin(v.tic * 2 + o.retard * 7) : 0.75 * Math.sin(o.phase); o.aile += (vise - o.aile) * Math.min(1, dt * (plane ? 6 : 40));
    }
  }
  private picorer(o: Oiseau, dt: number) {
    if ((o.plane -= dt) <= 0) { o.plane = 0.4 + this.h() * 2.6; const q = this.h(); if (q < 0.45) o.oy = 1; else { o.oy = 0; if (q < 0.75) { const a = o.cap + (this.h() - 0.5) * 2, l = 0.25 + this.h() * 0.5; o.cap = a; o.x += Math.sin(a) * l; o.z -= Math.cos(a) * l; o.y = this.c.facette(o.x, o.z); } } }
    const bas = o.oy === 1 ? 0.55 + 0.35 * Math.sin((o.phase += dt * 9)) : 0; o.pique += (bas - o.pique) * Math.min(1, dt * 12);
  }
}
