// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Voyageurs des arrêts : ils attendent près de l'abri, montent par l'avant, descendent par le milieu et s'éloignent. Données pures.
 * Ils restent en retrait de la bordure et s'écartent d'un véhicule qui monterait sur le quai : personne n'est jamais renversé.
 */
import { flaner, humeur, tourner } from "./flanerie.ts";
import { localDe } from "./fondLieux.ts";
import { PORTE_AVANT, placeQuai, type Quai, type TypePassager } from "./lignesBus.ts";
import { type Menace, type Pieton, tirerTenue } from "./pietons.ts";

type Etat = "attend" | "monte" | "descend" | "part";
interface Voyageur { g: Pieton; etat: Etat; u: number; w: number; delai: number; etapes: [number, number][]; u0: number; w0: number }
/** Places d'attente : deux rangs devant l'abri, puis de part et d'autre ; jamais à moins d'un mètre de la bordure. */
export const PLACES: readonly (readonly [number, number])[] = [[1.35, -2.6], [1.2, -3.7], [1.35, -4.8], [1.25, -0.9], [1.2, -5.8], [2.0, -0.7], [1.4, -6.9], [2.05, -6.6], [1.25, -7.9], [2.0, -7.7]];
/** Porte du milieu, comptée depuis la porte avant. */
export const PORTE_MILIEU = -4.7;
/** Au plus tant de silhouettes à la fois ; le compte des voyageurs, lui, est exact. */
export const MAX_VISIBLES = 8;

export class VoyageursArret {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly gens: Pieton[] = []; quai: Quai | null = null; private l: Voyageur[] = []; private h: () => number; private sol: (x: number, z: number) => number;
  constructor(sol: (x: number, z: number) => number, h: () => number = Math.random) { this.sol = sol; this.h = h; }
  get attente() { return this.l.filter((v) => v.etat === "attend").length; }
  private creer(type: TypePassager, u: number, w: number, etat: Etat, delai = 0): Voyageur {
    const tenue = tirerTenue(this.h, { age: type === "enfant" ? "enfant" : undefined }), q = this.quai!; if (type === "enfant") tenue.sac = "dos";
    const p = placeQuai(q, u, w), g = { actif: etat !== "descend", t: 0, s: this.h() * 20, lat: 0, voie: 0, sens: this.h() < 0.5 ? 1 : -1, allure: type === "enfant" ? 1.5 : 1.25 + this.h() * 0.3, vit: 0, x: p.x, y: this.sol(p.x, p.z), z: p.z, cap: q.cap - Math.PI / 2 + (this.h() - 0.5) * 1.6, phase: this.h() * 6.28, pose: this.h() < 0.3 ? "telephone" : "marche", fuite: 0, tenue, k: 0, numero: 0, evite: 0, veille: 0, droit: 1, ...humeur(this.h), enfant: type === "enfant" } as Pieton & { enfant: boolean };
    const v: Voyageur = { g, etat, u, w, delai, etapes: [], u0: u, w0: w }; this.l.push(v); this.gens.push(g); return v;
  }
  /** Quai dont on s'occupe, avec tant de personnes qui attendent. Les places prises ne bougent pas quand le nombre augmente. */
  peupler(q: Quai | null, n: number, type: TypePassager) {
    if (q !== this.quai) { this.quai = q; this.l = []; this.gens.length = 0; } if (!q) return;
    const prises = new Set(this.l.filter((v) => v.etat === "attend").map((v) => v.u0 + "," + v.w0)); let reste = Math.min(n, MAX_VISIBLES) - this.attente;
    for (const [u, w] of PLACES) if (reste > 0 && !prises.has(u + "," + w)) { this.creer(type, u, w, "attend"); reste--; }
  }
  /** Le bus est à quai, la porte avant en `w` : tout le monde monte, `n` descendent. */
  ouvrir(w: number, descendent: number, type: TypePassager, avant: number = PORTE_AVANT) {
    let k = 0; const porte = w + (PORTE_AVANT - avant);
    for (const v of this.l.filter((q) => q.etat === "attend").sort((a, b) => b.w - a.w)) { v.etat = "monte"; v.delai = 0.5 + 0.5 * k++; v.etapes = [[0.75, porte - 0.2], [-0.35, porte]]; }
    for (let i = 0; i < Math.min(descendent, MAX_VISIBLES); i++) { const a = i % 2 ? 1 : -1, v = this.creer(type, -0.35, porte + PORTE_MILIEU, "descend", 0.4 + i * 0.6); v.etapes = [[0.85, porte + PORTE_MILIEU + a * 0.4], [0.95, a > 0 ? 4 : -12.5], [1.2, a > 0 ? 16 : -26]]; }
  }
  /** Tout le monde est à bord : les retardataires montent d'un coup avant que le bus ne reparte. */
  fermer() { for (const v of this.l) if (v.etat === "monte") v.g.actif = false; this.nettoyer(); }
  get montee() { return this.l.some((v) => v.etat === "monte"); }
  private nettoyer() { this.l = this.l.filter((v) => v.g.actif || (v.etat === "descend" && v.delai > 0)); this.gens.length = 0; this.gens.push(...this.l.map((v) => v.g)); }

  pas(dt: number, menaces: readonly Menace[]) {
    const q = this.quai; if (!q) return; let ote = false;
    for (const v of this.l) {
      const { g } = v; if (v.delai > 0) { v.delai -= dt; if (v.delai > 0) { if (v.etat === "monte") flaner(g, dt, this.h, false); continue; } g.actif = true; }
      let u = v.u0, w = v.w0, vite = g.allure; const marche = v.etat !== "attend";
      if (marche) { const e = v.etapes[0]; if (!e) { g.actif = false; ote = true; continue; } [u, w] = e; vite *= 1.15; } else flaner(g, dt, this.h, false);
      let du = u - v.u, dw = w - v.w, d = Math.hypot(du, dw); if (marche && d < 0.2) { v.etapes.shift(); if (!v.etapes.length) { g.actif = false; ote = true; } continue; }
      // Un véhicule monte sur le quai ou le mord : on recule loin de la chaussée, ou l'on s'écarte de sa route.
      if (v.etat !== "monte") for (const m of menaces) {
        const p = localDe(q, m.x, m.z), a = m.cap - q.cap, S = Math.abs(Math.sin(a)), C = Math.abs(Math.cos(a)), eu = C * m.dl + S * m.dL, ew = S * m.dl + C * m.dL, vw = m.vx * Math.sin(q.cap) - m.vz * Math.cos(q.cap), vu = m.vx * Math.cos(q.cap) + m.vz * Math.sin(q.cap), wm = -p.z;
        const bord = p.x + eu + Math.max(0, vu) * 0.7, loin = v.w < wm - ew - 0.6 - Math.max(0, -vw) * 1.6 || v.w > wm + ew + 0.6 + Math.max(0, vw) * 1.6; if (loin || bord < v.u - 0.45 || p.x - eu > v.u + 0.6) continue;
        if (bord < 2.4 && Math.hypot(m.vx, m.vz) < 12) { du = Math.min(2.7, bord + 0.75) - v.u; dw = 0; } else { du = 0.6; dw = v.w > wm ? 6 : -6; } d = Math.hypot(du, dw); vite = 6; break;
      }
      const pas = d > 0.06 ? Math.min(vite * dt, d) : 0; if (pas) { v.u += (du / d) * pas; v.w += (dw / d) * pas; }
      const p = placeQuai(q, v.u, v.w); g.x = p.x; g.z = p.z; g.y = this.sol(p.x, p.z) + (v.u < 0 ? 0.3 : 0); const vr = dt > 0 ? pas / dt : 0; g.vit += (vr - g.vit) * Math.min(1, dt * 8); g.phase = (g.phase + (g.vit * dt * 6.283) / (0.9 + 0.35 * g.vit)) % 6.2832;
      if (vr > 0.3) { g.pose = "marche"; tourner(g, q.cap + Math.atan2(du, dw), dt, vite > 4); } else tourner(g, q.cap - Math.PI / 2 + Math.sin(g.decale) * 0.8, dt, false);
    }
    if (ote) this.nettoyer();
  }
}
