// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Programme d'entretien de chaque véhicule : intervalles d'usine selon l'époque, la mécanique et l'usage, puis resserrés par la préparation.
 * Repères : vidange fixe de 15 000 km sur la plupart des essence récentes, 20 000 à 30 000 km sur les diesels et utilitaires, 5 000 à 10 000 km avant 1995 ;
 * motos de 6 000 à 12 000 km selon la cylindrée ; 5 000 km conseillés par les préparateurs après une préparation poussée.
 */
import { COTES } from "./cotes.ts";
import type { PreparationVehicule } from "./garage.ts";
import { bilanDe, monteOrigine } from "./pneumatiques.ts";
import { LISTE_ORGANES, ORGANES, type Organe, RECUPERATION } from "./usure.ts";
import type { FicheVoiture } from "./voitures.ts";

export type Programme = Record<Organe, number>;
interface Fiche { id: string; architecture: string; categorie: string; electrique?: boolean; hybride?: unknown; dureePneus?: number; kart?: unknown; pneuAvant?: { gomme?: string } }
/** Pneus de moto, km, selon ce que la moto porte d'origine : une gomme de sportive s'use bien plus vite qu'une gomme de routière (ordres de grandeur). */
const PNEUS_MOTO: readonly [RegExp, number][] = [[/superbike|^sportive$|supersport/i, 6_000], [/supermotard|tout-terrain/i, 5_000], [/sportive|sport-gt|roadster\+/i, 8_000], [/routière|^gt$|custom|cruiser|scooter/i, 14_000], [/125|trail|classique|rétro|scrambler|café/i, 12_000]];
/** Vidange propre à un modèle, km, quand la règle ne lui va pas. */
const VIDANGES: Record<string, number> = { puce: 10_000, gt3rs: 15_000, heritage: 10_000, absolue: 16_000, taxi_diesel: 25_000 };

/** Préparation : ce que chaque niveau (origine, sport, compétition, course) laisse de l'intervalle. */
const SEVERE = { moteur: [1, 0.85, 0.68, 0.5], turbo: [1, 0.85, 0.7, 0.55], pneus: [1, 0.85, 0.65, 0.4], freins: [1, 1.1, 1.25, 1.4] } as const;
type Pieces = Partial<Pick<PreparationVehicule["pieces"], "moteur" | "turbo" | "pneus" | "freins">>;
const part = (t: readonly number[], n = 0) => t[n] ?? 1;
/** Contrainte ajoutée au moteur, de 1 (origine) à 3 environ. */
export const contrainte = (p: Pieces = {}) => 1 / Math.max(0.3, part(SEVERE.moteur, p.moteur) * part(SEVERE.turbo, p.turbo));

export function programmeDe(genre: "voiture" | "moto", f: Fiche, p: Pieces = {}): Programme {
  const r = {} as Programme; for (const k of LISTE_ORGANES) r[k] = ORGANES[k][genre];
  const annee = COTES[genre][f.id]?.debut ?? 2015, a = f.architecture, c = f.categorie;
  if (genre === "moto") {
    r.pneus = PNEUS_MOTO.find(([t]) => t.test(c))?.[1] ?? 10_000;
    const cm3 = Number(/(\d{3,4})/.exec(a)?.[1] ?? 700);
    r.revision = f.electrique ? 20_000 : /deux.?temps|2T/i.test(a) ? 4_000 : /cross|supermotard|enduro/i.test(c) && cm3 < 500 ? 5_000 : cm3 <= 150 ? 5_000 : annee < 1980 ? 5_000 : annee < 2000 ? 6_000 : cm3 < 600 ? 8_000 : cm3 >= 1100 ? 10_000 : 12_000;
  } else r.revision = f.electrique ? 30_000 : annee < 1975 ? 5_000 : annee < 1986 ? 7_500 : annee < 1998 ? 10_000 : /utilitaire|bus|secours|taxi/i.test(c) || /diesel/i.test(a) ? 20_000 : 15_000;
  // Voiture : la durée de la gomme d'origine, celle que la boutique affiche.
  if (genre === "voiture" && f.pneuAvant && !f.kart && f.pneuAvant.gomme !== "lourd") r.pneus = bilanDe(monteOrigine(f as unknown as FicheVoiture)).duree;
  if (VIDANGES[f.id]) r.revision = VIDANGES[f.id];
  if (f.hybride || f.electrique) r.freins *= RECUPERATION.duree; // la récupération freine à leur place
  const dur = contrainte(p); r.pneus *= part(SEVERE.pneus, p.pneus); r.freins *= part(SEVERE.freins, p.freins);
  if (!f.electrique) r.revision /= dur; r.transmission /= Math.sqrt(dur); r.freins /= dur ** 0.25; r.pneus /= dur ** 0.25;
  for (const k of LISTE_ORGANES) r[k] = Math.round(r[k] / 500) * 500;
  if (f.dureePneus) r.pneus = Math.max(100, Math.round((r.pneus * f.dureePneus) / 100) * 100);
  return r;
}
