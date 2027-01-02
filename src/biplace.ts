// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Places d'une moto et clients qu'on peut y prendre. Tout se déduit de la fiche : aucune liste de modèles.
 * `tests/biplace.test.ts` vérifie sur tout le catalogue que la selle dessinée porte bien un passager là où la règle en annonce un.
 */
import type { FicheMoto } from "./motos.ts";
import { gabarit, type Gabarit } from "./motoGabarit.ts";
import type { ProfilTaxi } from "./lieux.ts";

/** Recul (m) du bassin du passager derrière celui du pilote, et longueur de selle qu'il lui faut. */
export const RECUL_PASSAGER = 0.28, SELLE_DUO = 0.34;
/** Machines dessinées pour une seule personne : selle monoplace, dosseret de course ou pure machine de tout-terrain. */
const SEULES = ["bobber", "cafe", "enduro"];
/** Supermotard de compétition : pas de repose-pieds passager sous ce poids, kg. */
const POIDS_SM = 125;

export function deuxPlaces(G: Gabarit): boolean {
  return !G.rigide && !SEULES.includes(G.variante) && !/café racer|tout-terrain/i.test(G.f.categorie) && !(G.genre === "sm" && G.f.masse < POIDS_SM) && G.zQ - G.bassin[1] >= SELLE_DUO;
}
const connues = new Map<string, boolean>();
/** Passagers admis : 0 ou 1. */
export function passagersMoto(f: FicheMoto | undefined): 0 | 1 {
  if (!f) return 0;
  let d = connues.get(f.id); if (d === undefined) connues.set(f.id, (d = deuxPlaces(gabarit(f)))); return d ? 1 : 0;
}

/** Bagages, ventre rond ou jambes qui tremblent : ces clients demandent une voiture. */
const CHARGES = /enceinte|bless|valise|chargée|enfant|bébé|famille/i;
export const clientPourMoto = (titre: string, passagers: number, profil?: ProfilTaxi) => passagers === 1 && profil !== "fragile" && !CHARGES.test(titre);
