// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Voix du moteur électrique d'une hybride : une note grave et sa quinte, posées sur le bruit de roulement. La quinte porte la voix sur un téléphone,
 * dont le haut-parleur ne rend presque rien sous 250 Hz. Sur les vraies, l'onduleur
 * et le réducteur chantent doucement au départ et au freinage, puis le roulement les couvre. Rien au-delà de 450 Hz : ni sifflement ni clochette.
 */
import { borne, lisse } from "../physique/maths.ts";

export interface VoixElectrique { hz: number; hz2: number; gain: number; gain2: number }
/** `kW` : puissance aux roues, négative en récupération ; `thermique` : le moteur à essence tourne et couvre le reste. */
export function voixElectrique(vitesse: number, kW: number, thermique: boolean): VoixElectrique {
  const v = Math.abs(vitesse), effort = borne(Math.abs(kW) / (kW < 0 ? 22 : 30), 0, 1);
  const hz = 105 + 175 * (1 - Math.exp(-v / 15));
  const gain = lisse(0.2, 3, v) * (1 - 0.68 * lisse(12, 30, v)) * (0.050 + (kW < 0 ? 0.040 : 0.070) * Math.sqrt(effort)) * (thermique ? 0.5 : 1);
  return { hz, hz2: hz * 1.5, gain, gain2: gain * 0.7 };
}
