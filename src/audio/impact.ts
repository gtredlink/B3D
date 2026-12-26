/**
 * Bruits d'accident calculés une fois : coup sourd de la structure, tôle qui se plie (rafale de craquements très amortis),
 * verre qui éclate (grains de bruit aigu) et débris qui raclent. Aucun son pur qui dure : c'est lui qui faisait « clochette ».
 */
export type ForceImpact = 0 | 1 | 2;
/** Léger (bordure, touchette), moyen, violent. */
const REGLAGES = [
  { duree: 0.35, craquements: 14, etale: 0.05, verre: 0, racle: 0, grave: 0.9 },
  { duree: 0.9, craquements: 90, etale: 0.13, verre: 26, racle: 0.10, grave: 1 },
  { duree: 1.6, craquements: 230, etale: 0.24, verre: 110, racle: 0.2, grave: 1.15 },
] as const;

export function synthetiserImpact(sr: number, force: ForceImpact, graine: number): Float32Array<ArrayBuffer> {
  const r = REGLAGES[force], n = Math.floor(r.duree * sr), x = new Float32Array(n);
  let g = (graine * 7919 + 17) % 2147483647;
  const alea = () => (g = (g * 16807) % 2147483647) / 2147483647, blanc = () => alea() * 2 - 1;

  /** Grain de bruit filtré passe-bande (facteur Q faible, donc sans note), attaque immédiate et chute exponentielle. */
  const grain = (t0: number, f: number, q: number, tau: number, amp: number) => {
    const i0 = Math.floor(t0 * sr), fin = Math.min(n, i0 + Math.floor(tau * 6 * sr));
    const w = (2 * Math.PI * Math.min(f, sr * 0.42)) / sr, a = Math.sin(w) / (2 * q), a0 = 1 + a, b1 = (-2 * Math.cos(w)) / a0, b2 = (1 - a) / a0, b = a / a0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, env = amp; const k = Math.exp(-1 / (tau * sr));
    for (let i = i0; i < fin; i++) {
      const e = blanc() * env; env *= k;
      const y = b * (e - x2) - b1 * y1 - b2 * y2;
      x2 = x1; x1 = e; y2 = y1; y1 = y; x[i] += y;
    }
  };

  // 1. Coup sourd : la masse s'arrête. Glissement grave très bref, et bruit grave qui l'habille.
  let phase = 0;
  for (let i = 0; i < Math.min(n, 0.3 * sr); i++) {
    const t = i / sr; phase += (2 * Math.PI * (38 + 70 * Math.exp(-t / 0.025))) / sr;
    x[i] += Math.sin(phase) * Math.exp(-t / 0.055) * Math.min(1, t / 0.0015) * 0.9 * r.grave;
  }
  grain(0, 95, 0.6, 0.06, 5 * r.grave); grain(0, 320, 0.6, 0.035, 2.6); grain(0, 1300, 0.5, 0.012, 1.8);

  // 2. Tôle qui se plie : craquements serrés au début, de plus en plus rares, du grave à l'aigu.
  for (let i = 0; i < r.craquements; i++) {
    const t = -Math.log(1 - alea() * 0.985) * r.etale, f = 160 * 14 ** (alea() ** 1.4);
    grain(t, f, 0.8 + alea() * 1.6, 0.004 + alea() * 0.014, (0.5 + alea() ** 3 * 2.6) * Math.exp(-t / (r.etale * 2.4)));
  }
  // 3. Verre : grains de bruit aigu, juste après le coup.
  for (let i = 0; i < r.verre; i++) {
    const t = 0.02 - Math.log(1 - alea() * 0.98) * 0.16;
    grain(t, 3800 + alea() * 5200, 0.7 + alea() * 0.8, 0.0012 + alea() * 0.005, (0.35 + alea() ** 2 * 1.1) * Math.exp(-t / 0.4));
  }
  // 4. Débris et bas de caisse qui raclent, par à-coups.
  if (r.racle > 0) for (let t = 0.12; t < r.duree - 0.1; t += 0.012 + alea() * 0.03) grain(t, 500 + alea() * 1700, 0.7, 0.02, r.racle * 5 * alea() * Math.exp(-(t - 0.12) / (r.duree * 0.3)));

  // Saturation douce, puis fondu de sortie et niveau crête à 0,95.
  let pic = 0;
  for (let i = 0; i < n; i++) { x[i] = Math.tanh(x[i] * 1.5); pic = Math.max(pic, Math.abs(x[i])); }
  const sortie = Math.floor(0.05 * sr);
  for (let i = 0; i < n; i++) x[i] *= (0.95 / pic) * Math.min(1, (n - 1 - i) / sortie);
  return x;
}
