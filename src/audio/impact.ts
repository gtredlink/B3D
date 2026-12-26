/**
 * Bruits d'accident calculés une fois : coup sourd de la structure, tôle qui se plie (froissement râpeux et plis qui se chevauchent),
 * et débris qui raclent. Ni son pur (« clochettes ») ni grain aigu isolé (« clics ») : l'énergie audible sur un téléphone est entre 250 et 1500 Hz.
 */
export type ForceImpact = 0 | 1 | 2;
/** Léger (bordure, touchette), moyen, violent. */
const REGLAGES = [
  { duree: 0.35, craquements: 5, etale: 0.05, verre: 0, racle: 0, grave: 0.9 },
  { duree: 0.9, craquements: 40, etale: 0.13, verre: 0, racle: 0.10, grave: 1 },
  { duree: 1.6, craquements: 90, etale: 0.24, verre: 0, racle: 0.2, grave: 1.15 },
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

  /** Souffle continu filtré, à attaque adoucie et chute lente, dont le volume tremble : le corps du bruit, sans clic isolé. */
  const souffle = (t0: number, f: number, q: number, montee: number, tau: number, amp: number, rugueux: number) => {
    const i0 = Math.floor(t0 * sr), w = (2 * Math.PI * f) / sr, a = Math.sin(w) / (2 * q), a0 = 1 + a, b1 = (-2 * Math.cos(w)) / a0, b2 = (1 - a) / a0, b = a / a0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, m = 1, cible = 1;
    for (let i = i0; i < n; i++) {
      const s = (i - i0) / sr;
      if ((i - i0) % Math.floor(sr * 0.011) === 0) cible = 1 - rugueux * alea();
      m += (cible - m) * (1 / (0.003 * sr));
      const e = blanc(), y = b * (e - x2) - b1 * y1 - b2 * y2;
      x2 = x1; x1 = e; y2 = y1; y1 = y;
      x[i] += y * amp * m * Math.min(1, s / montee) * Math.exp(-s / tau);
    }
  };

  // 1. Coup sourd. Le haut-parleur d'un téléphone ne rend rien sous 250 Hz : le choc doit aussi exister entre 250 et 900 Hz.
  let phase = 0;
  for (let i = 0; i < Math.min(n, 0.4 * sr); i++) {
    const t = i / sr; phase += (2 * Math.PI * (42 + 110 * Math.exp(-t / 0.03))) / sr;
    x[i] += Math.sin(phase) * Math.exp(-t / 0.075) * Math.min(1, t / 0.003) * 0.8 * r.grave;
  }
  souffle(0, 130, 0.6, 0.003, 0.09, 3.2 * r.grave, 0.2);
  souffle(0, 380, 0.7, 0.003, 0.05 + 0.03 * force, 3.4, 0.3);
  souffle(0, 760, 0.7, 0.004, 0.03 + 0.035 * force, 1.7 + 0.4 * force, 0.5);

  // 2. Tôle qui se plie : un froissement grave et râpeux, puis des plis longs qui se chevauchent.
  if (force > 0) souffle(0.012, 560, 0.6, 0.012, r.etale * 1.1, 2.2, 0.85);
  for (let i = 0; i < r.craquements; i++) {
    const t = -Math.log(1 - alea() * 0.985) * r.etale;
    grain(t, 170 * 7 ** alea(), 0.7 + alea() * 0.9, 0.014 + alea() * 0.03, (0.4 + alea() ** 3 * 1.3) * Math.exp(-t / (r.etale * 2.4)));
  }
  // 3. Verre (coupé : jugé bizarre à l'écoute, remonter `verre` pour le remettre) : une nappe voilée, pas des grains séparés, qui s'entendraient comme des clics.
  if (r.verre > 0) souffle(0.02, 2300, 0.7, 0.02, 0.09 + 0.05 * force, r.verre, 0.7);
  // 4. Débris et bas de caisse qui raclent.
  if (r.racle > 0) souffle(0.1, 640, 0.8, 0.06, r.duree * 0.22, r.racle * 4, 0.9);

  // Rien d'aigu dans une carrosserie qui s'écrase : deux passe-bas à 3,2 kHz.
  // Saturation douce, puis fondu de sortie et niveau crête à 0,95.
  let pic = 0, l1 = 0, l2 = 0; const kl = 1 - Math.exp((-2 * Math.PI * 3200) / sr);
  for (let i = 0; i < n; i++) { l1 += (Math.tanh(x[i] * 1.5) - l1) * kl; l2 += (l1 - l2) * kl; x[i] = l2; pic = Math.max(pic, Math.abs(x[i])); }
  const sortie = Math.floor(0.05 * sr);
  for (let i = 0; i < n; i++) x[i] *= (0.95 / pic) * Math.min(1, (n - 1 - i) / sortie);
  return x;
}
