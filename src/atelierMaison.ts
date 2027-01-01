// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Atelier chez soi : outils à acheter, et ce que chaque entretien demande avant de pouvoir le faire sans main-d'œuvre facturée.
 * Prix publics relevés en décembre 2026 (magasins d'outillage et guides de prix), TTC, arrondis ; pont : achat, livraison et pose ; fosse : maçonnée, terrassement compris.
 * Logique pure, l'affichage est dans `main.ts`.
 */
import type { LigneDevis } from "./devis.ts";
import type { Elec, Organe } from "./usure.ts";

type Genre = "voiture" | "moto";
export type Outil = "servante" | "dynamo" | "vidange" | "cric" | "bequilles" | "table" | "pistons" | "ressorts" | "gonfleur" | "air" | "pneus" | "boite" | "chaine" | "valise" | "pont" | "fosse";
/** `avant` : à posséder d'abord, un seul de chaque groupe suffit. `fixe` : scellé dans une maison, il ne suit pas le joueur. */
export const OUTILS: Record<Outil, { nom: string; prix: number; role: string; avant?: readonly (readonly Outil[])[]; fixe?: true }> = {
  gonfleur: { nom: "Gonfleur 12 V à manomètre", prix: 40, role: "Regonfle les pneus chez vous" },
  servante: { nom: "Servante avec outils à main", prix: 450, role: "La base : rien ne se démonte sans elle" },
  vidange: { nom: "Bac de vidange et clés à filtre", prix: 50, role: "Vidange", avant: [["servante"]] },
  cric: { nom: "Cric rouleur et chandelles", prix: 150, role: "Lève la voiture : vidange, freins, pneus, amortisseurs" },
  bequilles: { nom: "Béquilles d'atelier avant et arrière", prix: 110, role: "Lèvent la moto : vidange, chaîne, freins, pneus" },
  dynamo: { nom: "Clé dynamométrique", prix: 200, role: "Serrage au couple : roues, freins, trains", avant: [["servante"]] },
  pistons: { nom: "Repousse-pistons d'étrier", prix: 35, role: "Plaquettes et disques", avant: [["servante"]] },
  chaine: { nom: "Dérive-chaîne", prix: 40, role: "Kit chaîne de moto", avant: [["servante"]] },
  ressorts: { nom: "Compresseur de ressorts", prix: 90, role: "Amortisseurs de voiture", avant: [["servante"]] },
  valise: { nom: "Valise de diagnostic", prix: 170, role: "Capteurs et calculateurs" },
  air: { nom: "Compresseur d'air 50 L", prix: 150, role: "Gonflage, et air pour le démonte-pneu" },
  pneus: { nom: "Démonte-pneu et équilibreuse", prix: 2000, role: "Pneus et crevaisons", avant: [["air"]] },
  table: { nom: "Table élévatrice pour moto", prix: 700, role: "Fourche et amortisseur de moto, travail debout" },
  pont: { nom: "Pont élévateur à deux colonnes", prix: 3400, role: "Tout le dessous, roues libres : le plus rapide", fixe: true },
  fosse: { nom: "Fosse maçonnée", prix: 5500, role: "Dessous de la voiture ; les roues restent au sol", fixe: true },
  boite: { nom: "Vérin de boîte et centreur d'embrayage", prix: 180, role: "Embrayage de voiture", avant: [["servante"], ["pont", "fosse"]] },
};
export const LISTE_OUTILS = Object.keys(OUTILS) as Outil[];
/** Ce qui se scelle selon la maison : pas de place au village, la roche sous le chalet. */
const PLACE: Record<string, readonly Outil[]> = { appart: [], bourg: [], chalet: ["pont"] };
export const peutSceller = (idMaison: string, o: Outil) => !OUTILS[o].fixe || (PLACE[idMaison.split(":")[0]] ?? ["pont", "fosse"]).includes(o);

export type Travail = Organe | Elec | "creve" | "choc" | "moteur" | "echange" | "poussoirs" | "silencieux" | "cuve" | "allumage" | "meche";
export interface Besoin { /** Un outil de chaque groupe. */ groupes: readonly (readonly Outil[])[]; /** Heures de travail, véhicule sur un pont ou une table. */ heures: number }
const ROUES: readonly Outil[] = ["pont", "cric"], DESSOUS: readonly Outil[] = ["pont", "fosse", "cric"], DEUX_ROUES: readonly Outil[] = ["table", "bequilles"];
/** Ce que demande un travail, ou la raison de le laisser à un garage. */
export function besoinDe(k: Travail, v: { genre: Genre; electrique: boolean; sansEmbrayage: boolean }): Besoin | string {
  const moto = v.genre === "moto", roues = moto ? DEUX_ROUES : ROUES;
  switch (k) {
    case "revision": return { groupes: v.electrique ? [["servante"], roues] : [["servante"], ["vidange"], moto ? DEUX_ROUES : DESSOUS], heures: 1.5 };
    case "freins": return { groupes: [["servante"], ["dynamo"], ["pistons"], roues], heures: 2 };
    case "pneus": return { groupes: [["servante"], ["dynamo"], ["air"], ["pneus"], roues], heures: 2 };
    case "meche": return { groupes: [["servante"], ["air"], ["pneus"], roues], heures: 0.5 };
    case "creve": return { groupes: [["servante"], ["dynamo"], ["air"], ["pneus"], roues], heures: 0.75 };
    // Des béquilles prennent appui sur la fourche ou le bras : impossible de les déposer.
    case "suspension": return { groupes: moto ? [["servante"], ["dynamo"], ["table"]] : [["servante"], ["dynamo"], ["ressorts"], ROUES], heures: 4 };
    case "transmission":
      if (v.electrique && !moto) return "Haute tension : habilitation obligatoire";
      if (moto) return v.sansEmbrayage ? "Transmission scellée : à confier à un garage" : { groupes: [["servante"], ["dynamo"], ["chaine"], DEUX_ROUES], heures: 1.5 };
      // Sous une voiture sur chandelles, une boîte de 50 kg ne se descend pas.
      return v.sansEmbrayage ? "Boîte automatique : à confier à un garage" : { groupes: [["servante"], ["dynamo"], ["boite"], ["pont", "fosse"]], heures: 7 };
    case "abs": return { groupes: [["servante"], ["valise"], roues], heures: 1.5 };
    case "motricite": case "regulateur": return { groupes: [["servante"], ["valise"]], heures: 1 };
    case "camera": return "Caméra à recalibrer sur cible, en garage";
    case "allumage": return { groupes: [["servante"], ["valise"]], heures: 1 };
    case "cuve": return "Carburant pollué : à faire pomper par un garage";
    case "poussoirs": return "Réglage fin : à confier à un garage";
    case "silencieux": return "Ligne à découper et souder : à confier à un garage";
    case "echange": case "moteur": return "Moteur à sortir : à confier à un garage";
    case "choc": return "Tôlerie et peinture : à confier à un garage";
  }
}
/** Éléments qui se remplacent sans peinture ni marbre. */
const LEGERS: readonly string[] = ["phare", "phares", "feu arrière", "feux arrière", "leviers, pédale et rétroviseur"];
/** Un choc léger, sans organe touché, se répare chez soi : optiques et commandes. */
export const chocLeger = (l: Pick<LigneDevis, "cle" | "detail" | "etat">) => l.cle === "choc" && Boolean(l.detail?.length) && !l.etat.startsWith("Touché") && l.detail!.every((x) => LEGERS.includes(x.nom));

export interface Chantier { ligne: LigneDevis; /** Pièces seules. */ prix: number; heures: number; /** Groupes sans outil. */ manque: readonly (readonly Outil[])[]; /** Impossible chez soi. */ refus?: string }
/** Plus lent sur chandelles ou dans une fosse que sur un pont. */
const LENTEUR: Partial<Record<Outil, number>> = { cric: 1.8, fosse: 1.4, bequilles: 1.4 };
export function chantiers(l: readonly LigneDevis[], v: Parameters<typeof besoinDe>[1], outils: ReadonlySet<Outil>): Chantier[] {
  return l.map((ligne) => {
    const b = chocLeger(ligne) ? { groupes: [["servante"]] as const, heures: 1 } : besoinDe(ligne.cle, v); if (typeof b === "string") return { ligne, prix: 0, heures: 0, manque: [], refus: b };
    const manque = b.groupes.filter((g) => !g.some((o) => outils.has(o))), lent = Math.max(1, ...b.groupes.map((g) => LENTEUR[g.find((o) => outils.has(o)) ?? "servante"] ?? 1));
    return { ligne, prix: ligne.piece, heures: Math.round(b.heures * lent * 4) / 4, manque };
  });
}
/** Gestes d'un travail, dans l'ordre, montrés pendant qu'il avance. */
export function etapesDe(k: Travail, v: { genre: Genre; electrique: boolean }): readonly string[] {
  const moto = v.genre === "moto";
  switch (k) {
    case "revision": return v.electrique ? ["Purger les liquides", "Changer le filtre", "Contrôler les niveaux"] : ["Vidanger l'huile", "Changer le filtre", "Remplir et contrôler les niveaux"];
    case "freins": return ["Déposer les roues", "Repousser les pistons", "Changer plaquettes et disques", "Serrer au couple"];
    case "meche": return ["Déposer la roue", "Poser la mèche", "Contrôler l'étanchéité", "Serrer au couple"];
    case "pneus": case "creve": return ["Déposer les roues", "Changer le pneu", "Équilibrer", "Serrer au couple"];
    case "suspension": return moto ? ["Déposer la fourche", "Changer l'huile et les joints", "Serrer au couple"] : ["Déposer les roues", "Comprimer les ressorts", "Changer les amortisseurs", "Serrer au couple"];
    case "transmission": return moto ? ["Ouvrir la chaîne", "Changer pignon et couronne", "River et tendre"] : ["Descendre la boîte", "Changer le disque", "Centrer et remonter", "Serrer au couple"];
    case "choc": return ["Déposer les pièces cassées", "Monter les pièces neuves"];
    default: return ["Lire les défauts", "Remplacer la pièce", "Effacer les défauts"];
  }
}
/** Secondes réelles pour une heure de travail : le pont fait gagner du temps au joueur aussi. */
export const SECONDES_HEURE = 4;
/** Aiguille du coup de main : va-et-vient de 0 à 1, bonne dans la zone verte. */
export const ZONE_VERTE = [0.62, 0.82] as const;
export const aiguille = (t: number) => 0.5 - 0.5 * Math.cos(t * 3.4);

/** L'un ou l'autre regonfle les pneus chez soi. */
export const peutGonfler = (outils: ReadonlySet<Outil>) => outils.has("gonfleur") || outils.has("air");
/** Ce qui manque avant d'acheter cet outil. */
export const avantAchat = (o: Outil, outils: ReadonlySet<Outil>) => (OUTILS[o].avant ?? []).filter((g) => !g.some((x) => outils.has(x)));
export const nomsOutils = (g: readonly (readonly Outil[])[]) => g.map((x) => x.map((o) => OUTILS[o].nom).join(" ou "));
