// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Écho léger des lieux fermés : rue entre deux façades, tunnel. Deux retards filtrés rebouclés, et rien du tout en campagne : les nœuds sont alors débranchés.
 *
 * Repères de terrain. La première réflexion arrive après un aller-retour jusqu'au mur, à 340 m/s. Dans une rue bâtie des deux côtés, la réverbération dure de 1 à 3 s,
 * plus longue si les façades sont hautes devant la largeur ; dans un tunnel en béton, de 5 à 20 s à 500 Hz. Ces durées noieraient le moteur : le jeu garde les retards et l'écart
 * entre les lieux, pas la longueur de la traîne.
 */
import type { Obstacle } from "../chocs.ts";

const SON = 340;
/** `force` : 0 à 1, part renvoyée. `gauche`, `droite` : distance aux parois, m. */
export interface Lieu { force: number; gauche: number; droite: number; tunnel: boolean }
export const DEGAGE: Lieu = { force: 0, gauche: 20, droite: 20, tunnel: false };
/** Au-delà, une façade ne renvoie plus rien qu'on distingue du moteur, m. */
export const PORTEE_ECHO = 22;
/** Plus petite demi-largeur d'un obstacle compté comme un mur, m : ni poteau, ni voiture garée, ni banc. */
const MUR = 2.6;

/** Distance à la façade la plus proche de chaque côté, à trois hauteurs le long du véhicule : une façade seule en face d'un champ ne fait pas une rue. */
export function rueAutour(x: number, z: number, cap: number, obstacles: readonly Obstacle[]): Lieu {
  const fx = Math.sin(cap), fz = -Math.cos(cap), d = [Infinity, Infinity], vus = [0, 0];
  for (const s of [-8, 0, 8]) {
    const px = x + fx * s, pz = z + fz * s, ici = [Infinity, Infinity];
    for (const o of obstacles) {
      if (o.forme !== "boite" || Math.min(o.dl, o.dL) < MUR) continue;
      // Rayon vers la droite (-fz, fx), dans le repère de la boîte.
      const c = Math.cos(o.cap), q = Math.sin(o.cap), ax = px - o.x, az = pz - o.z, ox = ax * c + az * q, oz = -ax * q + az * c, rx = -fz * c + fx * q, rz = fz * q + fx * c;
      let t0 = -Infinity, t1 = Infinity;
      for (const [p, r, m] of [[ox, rx, o.dl], [oz, rz, o.dL]]) {
        if (Math.abs(r) < 1e-6) { if (Math.abs(p) > m) t1 = -Infinity; continue; }
        const a = (-m - p) / r, b = (m - p) / r; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
      }
      if (t0 > t1) continue;
      if (t0 > 0) ici[1] = Math.min(ici[1], t0); else if (t1 < 0) ici[0] = Math.min(ici[0], -t1);
    }
    for (const k of [0, 1]) if (ici[k] < PORTEE_ECHO) { vus[k]++; d[k] = Math.min(d[k], ici[k]); }
  }
  if (!vus[0] || !vus[1]) return DEGAGE;
  const pres = 1 - Math.min(1, Math.max(0, (d[0] + d[1] - 12) / (2 * PORTEE_ECHO - 12)));
  return { force: 0.45 * ((vus[0] + vus[1]) / 6) * (0.35 + 0.65 * pres), gauche: d[0], droite: d[1], tunnel: false };
}
/** Tube : parois dures partout, l'écho est franc. `lat` : écart du véhicule à l'axe, vers la droite. */
export const dansTunnel = (lat: number, demi: number): Lieu => ({ force: 1, gauche: Math.max(1, demi + lat), droite: Math.max(1, demi - lat), tunnel: true });

/** Réglages du son pour un lieu : retards (s), retour de boucle, coupure (Hz) et niveau. La boucle reste sous 0,6 : elle s'éteint toujours. */
export function reglagesEcho(l: Lieu): { a: number; b: number; boucle: number; coupure: number; niveau: number } {
  const base = l.tunnel ? 0.045 : 0.018;
  return { a: base + (2 * l.gauche) / SON, b: base * 1.37 + (2 * l.droite) / SON, boucle: l.tunnel ? 0.55 : 0.22, coupure: l.tunnel ? 2600 : 1900, niveau: l.force * (l.tunnel ? 0.34 : 0.22) };
}

export class Echo {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private c: BaseAudioContext; private de: AudioNode; private vers: AudioNode;
  private retour: GainNode; private voies: { r: DelayNode; f: BiquadFilterNode; g: GainNode }[] = [];
  private branche = false; private repos = 0;
  /** `de` : le son du dehors. `vers` : l'entrée de l'habitacle, pour que l'écho soit étouffé comme le reste en vue intérieure. */
  constructor(c: BaseAudioContext, de: AudioNode, vers: AudioNode) {
    this.c = c; this.de = de; this.vers = vers; this.retour = c.createGain(); this.retour.gain.value = 0;
    for (let k = 0; k < 2; k++) {
      const r = c.createDelay(0.4), f = c.createBiquadFilter(), g = c.createGain(); f.type = "lowpass"; f.frequency.value = 2000; f.Q.value = 0.3; g.gain.value = 0; r.delayTime.value = 0.05;
      r.connect(f).connect(g).connect(r); f.connect(this.retour); this.voies.push({ r, f, g });
    }
  }
  get actif() { return this.branche; }
  suivre(l: Lieu, dt: number) {
    const q = reglagesEcho(l), t = this.c.currentTime;
    if (q.niveau > 0.004) { this.repos = 0; if (!this.branche) { this.branche = true; for (const v of this.voies) this.de.connect(v.r); this.retour.connect(this.vers); } } else if (this.branche && (this.repos += dt) > 2) {
      // La traîne est finie : plus rien n'est calculé.
      this.branche = false; for (const v of this.voies) this.de.disconnect(v.r); this.retour.disconnect(); return;
    }
    if (!this.branche) return;
    this.retour.gain.setTargetAtTime(q.niveau, t, 0.25); if (q.niveau <= 0.004) return;
    // Le retard glisse très lentement : plus vite, la hauteur du son bougerait.
    this.voies.forEach((v, k) => { v.r.delayTime.setTargetAtTime(k ? q.b : q.a, t, 1.2); v.f.frequency.setTargetAtTime(q.coupure, t, 0.3); v.g.gain.setTargetAtTime(q.boucle, t, 0.3); });
  }
}
