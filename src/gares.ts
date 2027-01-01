// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Véhicules garés : devant les lieux, dans les fermes, à côté des garages. Données pures : quel véhicule du catalogue, sa teinte, ses cotes.
 * Le tirage part d'une graine : une place donnée porte toujours le même véhicule. Le modèle 3D est dans `modeleGares.ts`.
 */
import type { Niveau } from "./animaux.ts";
import type { GenreLieu } from "./lieux.ts";
import type { GenreRelais } from "./relaisFonds.ts";
import { TYPES } from "./trafic.ts";
import { VOITURES } from "./voitures.ts";

/** Qualité d'image choisie : règle le nombre de vrais modèles, d'arbres et d'animaux. */
export const QUALITE: { niveau: Niveau } = { niveau: "hd" };

export type ModeleGare = "auto" | "taxi" | "fourgon" | "ambulance" | "campingcar" | "suv" | "pickup" | "camion";
/** Véhicule d'une place : fiche du catalogue, ou à défaut type d'utilitaire de la circulation (`type`). */
export interface VehiculeGare {
  fiche: string | null; type: number; teinte: number; sorte: "" | "ambulance";
  /** Longueur, largeur et hauteur réelles : obstacles et silhouettes les suivent. */
  L: number; l: number; h: number;
}

/** Modèles qu'on s'attend à voir garés là. Pris parmi ceux de la circulation : leur carrosserie est souvent déjà construite. */
const COURANTS = ["citadine", "swift", "gti7", "s16", "fjord", "nordmark", "tribu", "massif", "luciole", "facteur", "eclair_y", "versant", "plai", "biglia", "rainette", "noisette"], SPORTIFS = ["s16", "gti7", "mx", "coupe", "avant_rs", "altair", "gt3rs", "swift"], CHICS = ["berline_l6", "altair", "avant_rs", "eclair_sr", "arc_perf", "massif", "nordmark", "mx", "eclair_y", "tribu"];
const PAR_LIEU: Partial<Record<GenreLieu, readonly string[]>> = {
  hotel: CHICS, bureaux: CHICS, mairie: ["berline_l6", "eclair_sr", "facteur", "luciole", "fjord"], cinema: [...COURANTS, "mx", "coupe"],
  restaurant: ["berline_l6", "fjord", "tribu", "mx", "swift", "massif", "s16", "eclair_sr", "citadine"], stade: SPORTIFS, panorama: ["mx", "massif", "fjord", "coupe", "tribu", "swift"],
  plage: ["swift", "fjord", "mx", "tribu", "citadine", "massif", "luciole"], port: ["facteur", "fjord", "massif", "citadine"], refuge: ["massif", "fjord"], quartier: COURANTS,
};
const FIXES: Partial<Record<ModeleGare, readonly string[]>> = { taxi: ["taxi_diesel"], fourgon: ["atelier"], ambulance: ["atelier"], suv: ["massif", "nordmark", "plai", "4x4"], pickup: ["baroudeur"] };

const tirer = (graine: number, sel: number) => { let h = Math.imul(graine ^ sel, 0x9e3779b1); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); return (h ^ (h >>> 13)) >>> 0; };
const TYPE_DE = new Map(TYPES.flatMap((g, i) => (g.radar ? [] : [[g.fiche ?? g.modele, i] as const])));

/** Véhicule du catalogue par son identifiant. */
export function ficheGaree(id: string, teinte = 0, sorte: VehiculeGare["sorte"] = ""): VehiculeGare {
  const f = VOITURES.find((v) => v.id === id)!; return { fiche: id, type: TYPE_DE.get(id) ?? -1, teinte, sorte, L: f.longueur, l: f.largeur, h: f.visuel.hauteur };
}
/** Véhicule d'une place selon ce qu'elle attend, le lieu et sa graine. `evite` : modèles des places voisines. */
export function tirerVehicule(modele: ModeleGare, genre: GenreLieu | GenreRelais, graine: number, evite: readonly (string | null)[] = []): VehiculeGare {
  if (modele === "campingcar" || modele === "camion") { const type = TYPE_DE.get(modele === "camion" ? "porteur" : modele)!, g = TYPES[type]; return { fiche: null, type, teinte: modele === "camion" ? tirer(graine, 0x2f3b) % 4 : 0, sorte: "", L: g.L, l: g.l, h: g.h }; }
  const tous = FIXES[modele] ?? PAR_LIEU[genre as GenreLieu] ?? COURANTS, l = modele === "auto" ? tous.filter((id) => !evite.includes(id)) : tous;
  return ficheGaree((l.length ? l : tous)[tirer(graine, 0x51ed) % (l.length || tous.length)], modele === "auto" ? tirer(graine, 0x2f3b) % 4 : 0, modele === "ambulance" ? "ambulance" : "");
}
