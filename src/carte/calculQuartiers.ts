// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Calcul des quartiers hors du jeu : la carte refaite à partir de sa graine, et un décor sans matière ni image qui ne sait que calculer. */
import { avecCampagne } from "../campagne.ts";
import { avecFonds } from "../fondLieux.ts";
import { avecFourgons } from "../fourgonsAd.ts";
import type { MondeDemande } from "./filQuartiers.ts";
import { construireCarteMonde, genererMonde } from "./mondeProcedural.ts";
import { type CalculSecteur, DecorProcedural } from "./renduMonde.ts";

export function calculateur({ graine, id, nom }: MondeDemande): (x0: number, z0: number) => CalculSecteur {
  const d = genererMonde(graine, id, nom), decor = new DecorProcedural(d, avecCampagne(avecFonds(avecFourgons(construireCarteMonde(d), d), d), d), "calcul");
  return (x0, z0) => decor.calculer(x0, z0);
}
