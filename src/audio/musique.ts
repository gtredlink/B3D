// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Musique du menu : nappes chaudes, piano électrique feutré et notes éparses, composées à mesure (rien à télécharger, jamais deux fois la même boucle).
 * Elle a son propre contexte audio, endormi dès qu'on roule : aucune musique et aucun calcul en jeu.
 */
export interface Note { /** Temps dans la mesure, en noires. */ t: number; /** Durée, en noires. */ d: number; midi: number; force: number; voix: "nappe" | "basse" | "piano" }

export const NOIRE = 60 / 64, TEMPS = 4;
/** Grille de ré majeur, deux mesures par accord : basse, puis quatre voix qui bougent à peine de l'une à l'autre. */
const GRILLE = [[38, 57, 61, 64, 66], [35, 57, 61, 62, 66], [43, 57, 59, 62, 66], [45, 57, 59, 62, 64], [40, 55, 59, 62, 66], [42, 57, 61, 64, 66], [43, 57, 59, 62, 66], [45, 57, 59, 62, 64]];
const GAMME = [69, 71, 74, 76, 78, 81];
/** Hasard reproductible : même graine, même morceau. */
export function hasard(graine: number) { let s = graine >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let x = Math.imul(s ^ (s >>> 15), s | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }

/** Notes d'une mesure. `etat.degre` garde la mélodie conjointe d'une mesure à l'autre. */
export function composer(mesure: number, etat: { degre: number }, h: () => number): Note[] {
  const [basse, ...accord] = GRILLE[Math.floor(mesure / 2) % GRILLE.length], debut = mesure % 2 === 0, l: Note[] = [];
  if (debut) for (const m of accord) l.push({ t: 0, d: TEMPS * 2, midi: m, force: 0.5, voix: "nappe" });
  l.push({ t: 0, d: 3.2, midi: basse, force: debut ? 0.8 : 0.55, voix: "basse" });
  if (mesure < 2) return l; // la nappe s'installe seule
  // Accord égrené à la main, jamais tout à fait ensemble ; une mesure sur quatre respire.
  if (debut || h() < 0.5) accord.forEach((m, i) => l.push({ t: (debut ? 0 : 2) + i * (0.05 + h() * 0.03), d: 3, midi: m, force: 0.32 + h() * 0.1, voix: "piano" }));
  if (mesure % 4 === 3) return l;
  for (const t of [1, 1.5, 2.5, 3, 3.5]) if (h() < 0.42) {
    etat.degre = Math.max(0, Math.min(GAMME.length - 1, etat.degre + Math.round((h() - 0.5) * 3.4)));
    l.push({ t: t + h() * 0.04, d: 2, midi: GAMME[etat.degre], force: 0.3 + h() * 0.18, voix: "piano" });
  }
  return l;
}

/** Table de mixage : tout passe par un filtre doux et un écho discret. */
function pupitre(c: BaseAudioContext, sortie: AudioNode) {
  const filtre = c.createBiquadFilter(), echo = c.createDelay(2), retour = c.createGain(), sourd = c.createBiquadFilter(), part = c.createGain();
  filtre.type = sourd.type = "lowpass"; filtre.frequency.value = 2200; filtre.Q.value = sourd.Q.value = 0.3; sourd.frequency.value = 1100; echo.delayTime.value = NOIRE * 1.5; retour.gain.value = 0.34; part.gain.value = 0.3;
  filtre.connect(sortie); filtre.connect(part).connect(echo).connect(sourd).connect(sortie); sourd.connect(retour).connect(echo);
  return filtre;
}
/** Pose une note : quelques sinus et une enveloppe, libérés à la fin. */
function jouer(c: BaseAudioContext, vers: AudioNode, n: Note, t0: number) {
  const f = 440 * 2 ** ((n.midi - 69) / 12), t = t0 + n.t * NOIRE, d = n.d * NOIRE, env = c.createGain(), g = env.gain; let fin: number, ondes: [number, number, OscillatorType][];
  g.setValueAtTime(0, t);
  if (n.voix === "nappe") { fin = t + d + 2.6; g.linearRampToValueAtTime(0.05 * n.force, t + 2.4); g.setValueAtTime(0.05 * n.force, t + d); g.linearRampToValueAtTime(0, fin); ondes = [[0.9985, 1, "triangle"], [1.0015, 1, "triangle"], [0.5, 0.5, "sine"]]; }
  else if (n.voix === "basse") { fin = t + d + 0.5; g.linearRampToValueAtTime(0.16 * n.force, t + 0.06); g.exponentialRampToValueAtTime(0.03 * n.force, t + d); g.linearRampToValueAtTime(0, fin); ondes = [[1, 1, "sine"], [2, 0.22, "sine"]]; }
  else { fin = t + d + 0.6; g.linearRampToValueAtTime(0.13 * n.force, t + 0.012); g.exponentialRampToValueAtTime(0.004 * n.force, t + d); g.linearRampToValueAtTime(0, fin); ondes = [[1, 1, "sine"], [2, 0.16, "sine"], [3, 0.035, "sine"]]; }
  env.connect(vers);
  ondes.forEach(([k, a, type], i) => { const o = c.createOscillator(), p = c.createGain(); o.type = type; o.frequency.value = f * k; p.gain.value = a; o.connect(p).connect(env); o.start(t); o.stop(fin + 0.02); if (!i) o.onended = () => env.disconnect(); });
}
/** Rend quelques mesures hors ligne : contrôle et écoute seulement. */
export async function rendreMusique(mesures: number, graine = 7, taux = 44100): Promise<AudioBuffer> {
  const c = new OfflineAudioContext(2, Math.ceil(mesures * TEMPS * NOIRE * taux), taux), p = pupitre(c, c.destination), h = hasard(graine), e = { degre: 2 }; for (let m = 0; m < mesures; m++) for (const n of composer(m, e, h)) jouer(c, p, n, m * TEMPS * NOIRE); return c.startRendering();
}

export class MusiqueMenu {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  /** Réglage du joueur, 0 à 1 ; 0 : pas de musique. */ volume = 0.5;
  private c?: AudioContext; private sortie?: GainNode; private entree?: AudioNode; private mesure = 0; private suivante = 0; private h = hasard(Date.now()); private etat = { degre: 2 }; private cible = -1; private arret = 0; private geste = false;
  constructor(libre = false) {
    this.geste = libre; // jeu installé : aucun geste exigé, la manette suffit
    // Un navigateur ne laisse jouer un son qu'après un geste.
    const ok = () => { this.geste = true; for (const e of ["pointerup", "keydown"]) removeEventListener(e, ok, true); }; for (const e of ["pointerup", "keydown"]) addEventListener(e, ok, true);
    // Onglet caché ou téléphone verrouillé : la boucle du jeu s'arrête, la musique aussi.
    document.addEventListener("visibilitychange", () => { if (document.hidden) void this.c?.suspend(); else if (this.joue) void this.c?.resume(); });
  }
  get joue() { return this.cible > 0; }
  /** À chaque image. `general` : volume du jeu, 0 quand le son est coupé. */
  suivre(voulue: boolean, general: number) {
    const cible = voulue && this.geste ? this.volume * general * 0.9 : 0; if (!this.c && !cible) return;
    if (!this.c) { try { this.c = new AudioContext({ latencyHint: "playback" }); } catch { this.geste = false; return; } this.sortie = this.c.createGain(); this.sortie.gain.value = 0; this.sortie.connect(this.c.destination); this.entree = pupitre(this.c, this.sortie); }
    const c = this.c, g = this.sortie!.gain;
    if (cible !== this.cible) { const avant = this.cible; this.cible = cible; if (cible && c.state !== "running") void c.resume(); g.cancelScheduledValues(c.currentTime); g.setTargetAtTime(cible, c.currentTime, cible ? (avant > 0 ? 0.1 : 1.2) : 0.15); this.arret = cible ? 0 : performance.now() + 900; }
    if (this.arret && performance.now() > this.arret) { this.arret = 0; void c.suspend(); }
    if (!cible || c.state !== "running") return;
    if (this.suivante < c.currentTime) this.suivante = c.currentTime + 0.1;
    while (this.suivante < c.currentTime + 1.5) { for (const n of composer(this.mesure++, this.etat, this.h)) jouer(c, this.entree!, n, this.suivante); this.suivante += TEMPS * NOIRE; }
  }
}
