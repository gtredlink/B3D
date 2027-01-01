// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Naturel des passants : allure qui varie, pauses, regards, demi-tours. Commun aux trottoirs (`pietons.ts`) et aux lieux (`fondLieux.ts`). */
export interface Humeur {
  /** Horloge propre, décalage et vivacité : deux personnes ne font jamais la même chose en même temps. */
  tic: number; decale: number; vif: number;
  /** Pause en cours (s), et temps avant la prochaine. */
  pause: number; avant: number; geste: "aucun" | "telephone" | "vitrine";
  /** Part de l'allure atteinte : on démarre et on s'arrête en une demi-seconde, pas d'un coup. */
  elan: number;
  /** Tête : angle actuel (rad, droite positive), angle visé, temps avant de regarder ailleurs. */
  tete: number; vise: number; regard: number;
  /** Vitesse réellement tenue sur les deux axes du déplacement (m/s) ; absente à la naissance. */
  va?: number; vb?: number;
}
export const humeur = (h: () => number): Humeur => ({ tic: h() * 100, decale: h() * 6.28, vif: h(), pause: 0, avant: 3 + h() * 25, geste: "aucun", elan: 1, tete: 0, vise: 0, regard: h() * 3 });

/** Fait vivre une personne. Rend vrai à l'instant où une pause se termine : c'est le moment d'un éventuel demi-tour. */
export function flaner(p: Humeur, dt: number, h: () => number, marche: boolean): boolean {
  p.tic += dt; let fini = false;
  if (p.pause > 0) { if ((p.pause -= dt) <= 0) { fini = true; p.pause = 0; p.geste = "aucun"; p.avant = 9 + h() * 32; } }
  else if (marche && (p.avant -= dt) <= 0) { const g = h(); arreter(p, 1.6 + h() * h() * 9, g < 0.35 ? "telephone" : g < 0.65 ? "vitrine" : "aucun"); }
  if ((p.regard -= dt) <= 0) {
    // En marche on regarde surtout devant soi ; arrêté, on regarde autour.
    const loin = p.pause > 0 || !marche; p.regard = 0.9 + h() * (loin ? 3 : 5); p.vise = h() < (loin ? 0.3 : 0.55) ? 0 : (h() - 0.5) * (loin ? 2 : 1.3);
  }
  p.tete += ((p.geste === "telephone" ? 0 : p.vise) - p.tete) * Math.min(1, dt * 4.5);
  const but = !marche || p.pause > 0 ? 0 : 1 + 0.12 * Math.sin(p.tic * 0.37 + p.decale) + 0.06 * Math.sin(p.tic * 0.93 + 2 * p.decale);
  p.elan += Math.max(-2.4 * dt, Math.min(1.7 * dt, but - p.elan));
  return fini;
}
export function arreter(p: Humeur, duree: number, geste: Humeur["geste"] = "aucun") { p.pause = duree; p.geste = geste; p.regard = Math.min(p.regard, 0.4); }
/** Écart latéral (m) par rapport à la ligne droite : lent, irrégulier, borné par `ampleur`. */
export const derive = (p: Humeur, ampleur: number) => ampleur * (0.62 * Math.sin(p.tic * 0.23 + p.decale) + 0.38 * Math.sin(p.tic * 0.61 + 3 * p.decale));
/** Inertie du corps : la vitesse voulue s'atteint en deux dixièmes de seconde. Une consigne qui hésite au bord d'un obstacle ne fait plus trembler ; en fuite, réponse immédiate. */
export function lisserPas(p: Humeur, a: number, b: number, dt: number, urgent: boolean): [number, number] {
  const k = urgent ? 1 : Math.min(1, dt * 6); p.va = p.va === undefined ? a : p.va + (a - p.va) * k; p.vb = p.vb === undefined ? b : p.vb + (b - p.vb) * k; return [p.va, p.vb];
}
/** Tourne vers `vise` à vitesse humaine ; rend la part d'allure permise : on pivote avant d'avancer, sans glisser de côté. */
export function tourner(o: { cap: number }, vise: number, dt: number, urgent: boolean): number {
  const e = Math.atan2(Math.sin(vise - o.cap), Math.cos(vise - o.cap)), max = (urgent ? 14 : 3.1) * dt;
  o.cap += Math.max(-max, Math.min(max, e * Math.min(1, dt * (urgent ? 14 : 5)))); return Math.max(0.12, Math.cos(e));
}
