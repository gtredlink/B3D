// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Réglages passés en revue au début d'une carrière, un écran à la fois. `blocs` : morceaux du menu montrés à cette étape, les mêmes que l'on retrouve ensuite en jeu. */
export interface Etape { titre: string; texte: string; blocs: readonly string[]; /** Seulement si la difficulté prévoit une assurance. */ assurance?: true; /** Seulement si des radars ou la police sont activés. */ controles?: true }
export const ETAPES: readonly Etape[] = [
  { titre: "Circulation et conducteurs", texte: "Combien de monde sur les routes, et comment il conduit.", blocs: ["bloc-circulation"] },
  { titre: "Police, radars et secours", texte: "Tout est activé. Retirez ce que vous ne voulez pas.", blocs: ["bloc-police", "bloc-secours"] },
  { titre: "Avertisseur de dangers et de radars", texte: "Un boîtier sur le tableau de bord, si vous en voulez un. Vous pourrez aussi l'acheter plus tard.", blocs: ["bloc-boitier"], controles: true },
  { titre: "Niveau de conduite", texte: "Du plus facile au plus exigeant, et la boîte de vitesses.", blocs: ["bloc-niveau"] },
  { titre: "Aides à la conduite", texte: "Le niveau choisi les a déjà réglées ; ajustez ce que vous voulez.", blocs: ["bloc-aides"] },
  { titre: "Carburant, usure et entretien", texte: "À quelle vitesse le réservoir se vide et le véhicule s'use.", blocs: ["bloc-usure"] },
  { titre: "Assurance", texte: "La cotisation dépendra du véhicule acheté. Sans assurance, vous payez tous vos dégâts.", blocs: ["bloc-assurance"], assurance: true },
];
/** Dernier écran : libellé et bloc dont on relit les choix cochés. */
export const RECAPITULATIF: readonly (readonly [string, string])[] = [["Circulation", "circulation"], ["Conducteurs", "conduites"], ["Niveau d'aide", "niveaux"], ["Boîte de vitesses", "boites"], ["Carburant", "carburant"], ["Usure et entretien", "usures"], ["Assurance", "assurances"], ["Police et radars", "police"], ["Secours après un accident", "secours-reels"], ["Boîtier d'alerte", "boitier"]];
