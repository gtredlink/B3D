/**
 * Bruit des pneus et de l'antiblocage, déduit de ce que font vraiment les roues. Sans antiblocage, une roue bloquée crisse, d'une voix basse et tenue.
 * Avec, elle ne se bloque pas : on entend la pompe et les électrovannes battre dans la caisse (`cadenceAbs`), et la gomme gémir à peine.
 */
import { borne, lisse, melange } from "../physique/maths.ts";
import { cadenceAbs } from "../physique/equipements.ts";
import type { Vehicule } from "../physique/vehicule.ts";

export interface BruitFrein {
  /** Crissement, 0 à 0,36, et hauteur de ses deux bandes (Hz). */
  crisse: number; bas: number; haut: number;
  /** Battement de l'antiblocage, 0 à 1, et sa cadence (coups par seconde). */
  battement: number; cadence: number;
}
type Lu = Pick<Vehicule, "effortAv" | "effortAr" | "absActif" | "abs" | "u" | "electronique" | "masse">;

export function bruitFrein(v: Lu): BruitFrein {
  let g = 0, bloque = 0;
  for (const e of [v.effortAv, v.effortAr]) {
    const f = Math.hypot(e.fx, e.fy), long = f > 1 ? e.fx / f : 0, freine = long * v.u < 0 ? Math.abs(long) : 0, arrete = lisse(3, 5, e.usage) * freine;
    // Freinage régulé : seule la part qui part en travers fait crier le pneu. Une roue bloquée au frein à main crisse, antiblocage ou non.
    const u = v.abs ? melange(e.usage * Math.sqrt(1 - freine ** 2), e.usage, arrete) : e.usage;
    g = Math.max(g, u); bloque = Math.max(bloque, arrete);
  }
  const vif = borne(g - 0.6, 0, 1);
  return {
    crisse: borne((g - 0.68) * 0.85, 0, melange(0.36, 0.3, bloque)), bas: melange(880 + vif * 240, 660, bloque), haut: melange(1520 + vif * 320, 1080, bloque),
    battement: v.abs ? lisse(0.08, 0.4, v.absActif) * lisse(1.5, 5, Math.abs(v.u)) : 0, cadence: cadenceAbs(v.electronique.annee, v.masse),
  };
}

/** Une bosse douce par période, puis un silence : ni clic ni souffle continu. */
export const COUP_ABS = Float32Array.from({ length: 513 }, (_, i) => Math.max(0, i / 256 - 1) ** 1.5);

/** Nœuds sonores du battement : corps grave, bruit d'eau étouffé et gémissement discret de la gomme, tous hachés à la même cadence. */
export class BattementAbs {
  private readonly rythme: OscillatorNode; private readonly niveau: GainNode;
  constructor(c: BaseAudioContext, bruit: () => AudioNode, sortie: AudioNode) {
    this.niveau = c.createGain(); this.niveau.gain.value = 0; this.niveau.connect(sortie);
    const hache = c.createGain(); hache.gain.value = 0; hache.connect(this.niveau);
    this.rythme = c.createOscillator(); this.rythme.frequency.value = 27;
    // Les roues ne sont jamais tout à fait en phase : la cadence flotte un peu
    for (const [hz, g] of [[3.7, 2.2], [6.1, 1.6]] as const) { const o = c.createOscillator(), n = c.createGain(); o.frequency.value = hz; n.gain.value = g; o.connect(n).connect(this.rythme.frequency); o.start(); }
    const forme = c.createWaveShaper(); forme.curve = COUP_ABS; this.rythme.connect(forme).connect(hache.gain); this.rythme.start();
    for (const [hz, g] of [[58, 0.5], [116, 0.32], [174, 0.2]] as const) { const o = c.createOscillator(), n = c.createGain(); o.frequency.value = hz; n.gain.value = g; o.connect(n).connect(hache); o.start(); }
    const filtre = (type: BiquadFilterType, hz: number, q: number, g: number) => { const f = c.createBiquadFilter(), n = c.createGain(); f.type = type; f.frequency.value = hz; f.Q.value = q; n.gain.value = g; bruit().connect(f).connect(n).connect(hache); };
    filtre("lowpass", 260, 0.7, 0.5); filtre("bandpass", 560, 3, 0.5);
  }
  suivre(t: number, b: BruitFrein, muet: boolean) {
    this.rythme.frequency.setTargetAtTime(b.cadence, t, 0.05);
    this.niveau.gain.setTargetAtTime(muet ? 0 : b.battement * 0.34, t, b.battement > 0.05 ? 0.025 : 0.07);
  }
}
