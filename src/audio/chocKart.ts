// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Chocs de kart : coup mat et creux des blocs et des pare-chocs en plastique, raclement par saccades le long des protections. Ni tôle, ni verre, ni grondement. */
import { suivante } from "./froissement.ts";

export type MatiereKart = "plastique" | "eraflure";

export function synthetiserKart(sr: number, force: 0 | 1 | 2, graine: number, style: MatiereKart): Float32Array<ArrayBuffer> {
  const duree = style === "plastique" ? 0.34 + 0.07 * force : 0.42 + 0.1 * force;
  const n = Math.floor(duree * sr), x = new Float32Array(n);
  let g = Math.abs(Math.floor(graine * 7919 + 17)) % 2147483647 || 1;
  const alea = () => (g = suivante(g)) / 2147483647;
  const blanc = () => alea() * 2 - 1;

  /** Grain de bruit filtré passe-bande (Q faible, aucune note tenue) avec léger balayage descendant de fréquence. */
  const pli = (t0: number, fStart: number, fEnd: number, q: number, tau: number, amp: number, montee = 0.004) => {
    const i0 = Math.floor(t0 * sr);
    if (i0 >= n) return;
    const fin = Math.min(n, i0 + Math.floor((tau * 6 + montee) * sr));
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, env = amp;
    const k = Math.exp(-1 / (tau * sr));
    const pasB = Math.max(1, Math.floor(sr * 0.004));
    let b1 = 0, b2 = 0, b = 0;
    const calcFiltre = (f: number) => {
      const fc = Math.max(60, Math.min(f, sr * 0.4));
      const w = (2 * Math.PI * fc) / sr, a = Math.sin(w) / (2 * q), a0 = 1 + a;
      b1 = (-2 * Math.cos(w)) / a0; b2 = (1 - a) / a0; b = a / a0;
    };
    calcFiltre(fStart);
    for (let i = i0; i < fin; i++) {
      const d = i - i0;
      if (d > 0 && d % pasB === 0) {
        const u = Math.min(1, d / Math.max(1, (fin - i0) * 0.65));
        calcFiltre(fStart + (fEnd - fStart) * u);
      }
      const att = Math.min(1, d / Math.max(1, montee * sr));
      const e = blanc() * env * att;
      env *= k;
      const y = b * (e - x2) - b1 * y1 - b2 * y2;
      x2 = x1; x1 = e; y2 = y1; y1 = y;
      x[i] += y;
    }
  };

  /** Souffle continu modulé en amplitude (rugosité mécanique de tôle ou d'asphalte). */
  const souffle = (t0: number, f: number, q: number, montee: number, tau: number, amp: number, rugueux: number) => {
    const i0 = Math.floor(t0 * sr);
    if (i0 >= n) return;
    const fc = Math.max(55, Math.min(f, sr * 0.4));
    const w = (2 * Math.PI * fc) / sr, a = Math.sin(w) / (2 * q), a0 = 1 + a;
    const b1 = (-2 * Math.cos(w)) / a0, b2 = (1 - a) / a0, b = a / a0;
    const pasM = Math.max(1, Math.floor(sr * 0.01));
    const km = 1 / Math.max(1, 0.003 * sr);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, m = 1, cible = 1;
    const fin = Math.min(n, i0 + Math.floor((tau * 6 + montee) * sr));
    for (let i = i0; i < fin; i++) {
      const d = i - i0, s = d / sr;
      if (d % pasM === 0) cible = 1 - rugueux * alea();
      m += (cible - m) * km;
      const e = blanc(), y = b * (e - x2) - b1 * y1 - b2 * y2;
      x2 = x1; x1 = e; y2 = y1; y1 = y;
      x[i] += y * amp * m * Math.min(1, s / montee) * Math.exp(-s / tau);
    }
  };

  /** Onde de choc structurelle grave (sinusoïde à chute rapide de hauteur, zéro résonance longue). */
  const coupGrave = (t0: number, f0: number, f1: number, tauFreq: number, tauAmp: number, amp: number) => {
    const i0 = Math.floor(t0 * sr), fin = Math.min(n, i0 + Math.floor(tauAmp * 6 * sr));
    let phase = 0;
    for (let i = i0; i < fin; i++) {
      const t = (i - i0) / sr;
      phase += (2 * Math.PI * (f1 + (f0 - f1) * Math.exp(-t / tauFreq))) / sr;
      x[i] += Math.sin(phase) * Math.exp(-t / tauAmp) * Math.min(1, t / 0.0035) * amp;
    }
  };

  if (style === "plastique") {
    // Kart contre bloc ou pare-chocs : coup mat et court d'une caisse creuse, claque du plastique, petit rebond. Ni tôle ni verre.
    coupGrave(0, 165, 92, 0.016, 0.038, 0.62 + 0.12 * force);
    souffle(0, 235, 1.3, 0.004, 0.042 + 0.01 * force, 3.0, 0.2); souffle(0.002, 470, 1.1, 0.003, 0.03, 2.2, 0.35); pli(0, 1050, 620, 1.1, 0.014, 1.5, 0.002);
    const tb = 0.095 + alea() * 0.03; souffle(tb, 300, 1.2, 0.004, 0.028, 0.9 + 0.25 * force, 0.3); pli(tb, 760, 480, 1.1, 0.012, 0.55, 0.002);
    if (force > 0) souffle(0.03, 760, 0.7, 0.03, 0.07, 0.55 * force, 0.85);
  } else {
    // Frottement contre les protections : la gomme et le plastique raclent par saccades, sans souffle aigu.
    coupGrave(0, 150, 95, 0.014, 0.024, 0.22); souffle(0, 260, 1.1, 0.006, 0.035, 1.1, 0.4);
    souffle(0.004, 620, 0.9, 0.025, 0.095 + 0.03 * force, 2.4, 0.92); souffle(0.01, 1150, 0.9, 0.03, 0.075 + 0.025 * force, 1.25, 0.95);
  }

  // Passe-bas double pôle à 3,0 kHz, légère saturation asymétrique (tôle), retrait du DC et fondu propre.
  const kl = 1 - Math.exp((-2 * Math.PI * 3000) / sr);
  let l1 = 0, l2 = 0, moy = 0;
  for (let i = 0; i < n; i++) {
    const s = Math.tanh((x[i] + 0.06 * x[i] * Math.abs(x[i])) * 1.45);
    l1 += (s - l1) * kl;
    l2 += (l1 - l2) * kl;
    x[i] = l2;
    moy += l2;
  }
  moy /= Math.max(1, n);
  let pic = 1e-6;
  for (let i = 0; i < n; i++) {
    x[i] -= moy;
    const a = Math.abs(x[i]);
    if (a > pic) pic = a;
  }
  const sortie = Math.floor(0.055 * sr), norm = 0.95 / pic;
  for (let i = 0; i < n; i++) x[i] *= norm * Math.min(1, (n - 1 - i) / sortie);
  return x;
}
