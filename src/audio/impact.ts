/**
 * Synthèse physique d'impacts multi-étapes (carrosserie, suspension/sol, poteau) :
 * - Onde de choc structurelle grave + poussée bas-médium (audible sur haut-parleur de téléphone)
 * - Vagues de froissement de tôle à balayage descendant (Q faible : aucune « clochette »)
 * - Craquements plastique de pare-chocs fondus dans l'attaque (aucun clic aigu isolé)
 * - Rebonds de débris décroissants et raclement de soubassement
 */
export type ForceImpact = 0 | 1 | 2;
export type StyleImpact = "choc" | "sol" | "poteau" | "plastique" | "eraflure";

const REGLAGES = [
  { duree: 0.38, vagues: 1, craq: 8, rebonds: 0, racle: 0.0, grave: 0.92 },
  { duree: 0.92, vagues: 2, craq: 32, rebonds: 4, racle: 0.14, grave: 1.05 },
  { duree: 1.55, vagues: 3, craq: 68, rebonds: 7, racle: 0.24, grave: 1.25 },
] as const;

export function synthetiserImpact(sr: number, force: ForceImpact, graine: number, style: StyleImpact = "choc"): Float32Array<ArrayBuffer> {
  const r = REGLAGES[force];
  const duree = style === "sol" ? Math.min(0.75, r.duree * 0.72) : style === "poteau" ? Math.min(1.05, r.duree * 0.85) : style === "plastique" ? 0.34 + 0.07 * force : style === "eraflure" ? 0.42 + 0.1 * force : r.duree;
  const n = Math.floor(duree * sr), x = new Float32Array(n);
  let g = Math.abs(Math.floor(graine * 7919 + 17)) % 2147483647 || 1;
  const alea = () => (g = (g * 16807) % 2147483647) / 2147483647;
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

  if (style === "sol") {
    // Suspension en butée + pneus qui claquent au sol + léger raclement de bas de caisse (bandes larges, sans pic dominant).
    coupGrave(0, 128, 48, 0.028, 0.085, 1.0 * r.grave);
    souffle(0, 155, 0.5, 0.005, 0.095, 3.0 * r.grave, 0.3);
    souffle(0.003, 390, 0.45, 0.006, 0.065 + 0.025 * force, 2.2, 0.5);
    souffle(0.006, 860, 0.5, 0.008, 0.05 + 0.025 * force, 1.5, 0.65);
    if (force > 0) souffle(0.035, 580, 0.55, 0.015, 0.08 + 0.05 * force, 1.35, 0.82);
  } else if (style === "plastique") {
    // Kart contre bloc ou pare-chocs : coup mat et court d'une caisse creuse, claque du plastique, petit rebond. Ni tôle ni verre.
    coupGrave(0, 165, 92, 0.016, 0.038, 0.62 + 0.12 * force);
    souffle(0, 235, 1.3, 0.004, 0.042 + 0.01 * force, 3.0, 0.2); souffle(0.002, 470, 1.1, 0.003, 0.03, 2.2, 0.35); pli(0, 1050, 620, 1.1, 0.014, 1.5, 0.002);
    const tb = 0.095 + alea() * 0.03; souffle(tb, 300, 1.2, 0.004, 0.028, 0.9 + 0.25 * force, 0.3); pli(tb, 760, 480, 1.1, 0.012, 0.55, 0.002);
    if (force > 0) souffle(0.03, 760, 0.7, 0.03, 0.07, 0.55 * force, 0.85);
  } else if (style === "eraflure") {
    // Frottement contre les protections : la gomme et le plastique raclent par saccades, sans souffle aigu.
    coupGrave(0, 150, 95, 0.014, 0.024, 0.22); souffle(0, 260, 1.1, 0.006, 0.035, 1.1, 0.4);
    souffle(0.004, 620, 0.9, 0.025, 0.095 + 0.03 * force, 2.4, 0.92); souffle(0.01, 1150, 0.9, 0.03, 0.075 + 0.025 * force, 1.25, 0.95);
  } else if (style === "poteau") {
    // Choc tubulaire creux non-musical (Q modéré, amorti vite) + chute/rebonds du mât.
    coupGrave(0, 210, 82, 0.018, 0.055, 0.72 * r.grave);
    pli(0, 620, 280, 2.2, 0.065, 2.4 * r.grave, 0.003);
    pli(0.006, 980, 460, 2.0, 0.048, 1.5, 0.004);
    souffle(0, 410, 0.85, 0.004, 0.075, 2.1, 0.55);
    // Rebond du poteau sur le bitume.
    const nb = force > 0 ? 3 : 2;
    let tb = 0.22 + alea() * 0.09, ab = 0.65;
    for (let i = 0; i < nb && tb < duree - 0.08; i++) {
      pli(tb, 520 + alea() * 180, 240 + alea() * 80, 1.9, 0.038, 1.3 * ab, 0.003);
      souffle(tb, 320, 0.8, 0.004, 0.05, 1.1 * ab, 0.5);
      tb += 0.14 + alea() * 0.12;
      ab *= 0.55;
    }
  } else {
    // Style "choc" : structure + vagues de froissement de tôle + pare-chocs + rebonds de débris.
    // 1. Onde de choc grave et poussée bas-médium (présente même sur haut-parleur de téléphone).
    coupGrave(0, 148, 46, 0.028, 0.08, 0.92 * r.grave);
    souffle(0, 140, 0.65, 0.004, 0.095, 3.0 * r.grave, 0.22);
    souffle(0, 340, 0.85, 0.004, 0.065 + 0.035 * force, 3.4, 0.35);
    souffle(0.004, 720, 0.75, 0.006, 0.045 + 0.04 * force, 1.8 + 0.45 * force, 0.58);

    // 2. Vagues d'écrasement successives (bouclier, aile/capot, châssis).
    const decalages = [0.008, 0.042 + alea() * 0.024, 0.105 + alea() * 0.045];
    for (let v = 0; v < r.vagues; v++) {
      const tv = decalages[v], poids = v === 0 ? 1 : v === 1 ? 0.78 : 0.58;
      if (v > 0) coupGrave(tv, 118, 48, 0.02, 0.055, 0.45 * poids * r.grave);
      souffle(tv, 490 + v * 90, 0.65, 0.012, 0.075 + 0.04 * force, 1.9 * poids, 0.88);
      const nbPli = 3 + force * 2;
      for (let j = 0; j < nbPli; j++) {
        const tj = tv + alea() * (0.06 + 0.035 * force);
        const f0 = 360 + alea() * 920;
        pli(tj, f0, f0 * (0.48 + alea() * 0.22), 1.4 + alea() * 1.1, 0.022 + alea() * 0.036, (0.55 + alea() * 0.65) * poids, 0.004);
      }
    }

    // 3. Craquement de pare-chocs plastique fondu dans l'attaque (650-2000 Hz, jamais > 3,5 kHz).
    for (let i = 0; i < r.craq; i++) {
      const t = 0.006 + (-Math.log(1 - alea() * 0.96)) * (0.028 + 0.022 * force);
      if (t >= duree - 0.06) continue;
      const f0 = 620 + alea() * 1350;
      pli(t, f0, f0 * (0.62 + alea() * 0.2), 0.9 + alea() * 0.9, 0.014 + alea() * 0.024, (0.32 + alea() * 0.52) * Math.exp(-t / 0.14), 0.003);
    }

    // 4. Raclement de bas de caisse et rebonds de pièces détachées sur l'asphalte.
    if (r.racle > 0) souffle(0.09, 580, 0.78, 0.055, duree * 0.22, r.racle * 3.8, 0.92);
    let tr = 0.17 + alea() * 0.07, ar = 0.78;
    for (let i = 0; i < r.rebonds && tr < duree - 0.09; i++) {
      const f0 = 300 + alea() * 580;
      pli(tr, f0, f0 * 0.6, 1.1 + alea() * 0.8, 0.02 + alea() * 0.024, 0.95 * ar, 0.004);
      souffle(tr, 420 + alea() * 260, 0.85, 0.005, 0.032, 0.7 * ar, 0.7);
      tr += (0.08 + alea() * 0.13) * (1 + i * 0.15);
      ar *= 0.68 + alea() * 0.12;
    }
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
