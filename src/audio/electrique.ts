/**
 * Voix du moteur électrique d'une hybride : une note grave et sa quinte, à peine posées sur le bruit de roulement. Sur les vraies, l'onduleur
 * et le réducteur chantent doucement au départ et au freinage, puis le roulement les couvre. Rien au-delà de 450 Hz : ni sifflement ni clochette.
 */
import { borne, lisse } from "../physique/maths.ts";

export interface VoixElectrique { hz: number; hz2: number; gain: number; gain2: number }
/** `kW` : puissance aux roues, négative en récupération ; `thermique` : le moteur à essence tourne et couvre le reste. */
export function voixElectrique(vitesse: number, kW: number, thermique: boolean): VoixElectrique {
  const v = Math.abs(vitesse), effort = borne(Math.abs(kW) / (kW < 0 ? 22 : 30), 0, 1);
  const hz = 105 + 175 * (1 - Math.exp(-v / 15));
  const gain = lisse(0.2, 3, v) * (1 - 0.75 * lisse(12, 30, v)) * (0.010 + (kW < 0 ? 0.010 : 0.022) * Math.sqrt(effort)) * (thermique ? 0.45 : 1);
  return { hz, hz2: hz * 1.5, gain, gain2: gain * 0.22 };
}
