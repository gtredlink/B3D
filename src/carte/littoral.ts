// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Routes de bord de mer de la Grande Île d'Azur : Port-Mimosa, station balnéaire de la côte sud, et la côte sauvage du massif du Nord.
 * Tracées et équipées après tout le reste (`mondeProcedural.ts`), donc sans rien déplacer de ce qui existait.
 */
import type { GenreLieu } from "../lieux.ts";
import { type TraceLointain, type Traceur } from "./terresNouvelles.ts";

/** Préfixe des rues de Port-Mimosa, et ses quadrillages : le dernier rang est le front de mer. */
export const PORT_MIMOSA = { prefixe: "ville5-", nom: "Port-Mimosa", xs: [0, 320, 640, 960], zs: [4230, 4395, 4560], ys: [17, 12.5, 8] } as const;

/** Plages sans aménagement. */
export const PLAGES_SAUVAGES: ReadonlySet<string> = new Set(["calanque", "etang", "bac", "salicornes", "ocre", "bruyeres", "sud"].map((n) => `mer-${n}-plage`));

export function tracerLittoral(t: Traceur): TraceLointain {
  const { N, noeud, route } = t, parNom = (nom: string) => { const n = N.find((q) => q.nom === nom); if (!n) throw new Error(`carrefour inconnu : ${nom}`); return n.id; };
  const COTE = { largeur: 8.8, vmax: 80, importance: 3 }, { prefixe, nom, xs, zs, ys } = PORT_MIMOSA;
  const est = ["Rue des Pinèdes", "Rue du Marché aux Fleurs", "Front de Mer"], sud = ["Rue du Couchant", "Avenue de la Plage", "Rue des Palmiers", "Rue du Levant"];
  const g = xs.map((x, i) => zs.map((z, k) => noeud(`${nom} — ${sud[i]} / ${est[k]}`, x, z, ys[k])));
  const rue = (large: boolean) => ({ largeur: large ? 11 : 9.6, vmax: large ? 50 : 30, importance: 2, profil: { palierA: 0, palierB: 0 } });
  for (let k = 0; k < zs.length; k++) for (let i = 1; i < xs.length; i++) route(`${prefixe}e${k}${i}`, est[k], nom, g[i - 1][k], g[i][k], [], rue(k === 2));
  for (let i = 0; i < xs.length; i++) for (let k = 1; k < zs.length; k++) route(`${prefixe}s${i}${k}`, sud[i], nom, g[i][k - 1], g[i][k], [], rue(i === 1));
  // De l'échangeur Sud au front de mer, puis la corniche jusqu'à l'échangeur de la Plage Sud-Est
  route("mimosa-entree", "Avenue des Mimosas", "Port-Mimosa — Entrée nord", N[13].id, g[2][0], [[540, 3760], [620, 4000]], { largeur: 10.2, vmax: 80, importance: 2 });
  const pins = noeud("Pointe des Pins", 1990, 4085);
  route("mimosa-corniche", "Corniche des Mimosas", "Corniche des Mimosas", g[3][2], pins, [[1190, 4510], [1500, 4355], [1780, 4205]], COTE);
  route("mimosa-levant", "Corniche des Mimosas", "Corniche des Mimosas", pins, N[14].id, [[2200, 3960], [2430, 3775], [2700, 3580], [2960, 3490], [3125, 3425]], COTE);
  route("mimosa-pinede", "Route de la Pinède", "Port-Mimosa — Pinède", g[3][0], pins, [[1230, 4120], [1520, 4000], [1800, 3965]], { ...COTE, vmax: 70 });

  // Côte sauvage : le rivage sud du massif du Nord, de la digue à Roche-Grise
  const [pa, pb] = [noeud("Port-Calanque", -560, -5850), noeud("Port-Calanque (ouest)", -930, -5800)];
  route("sauvage-est", "Route des Calanques", "Côte sauvage", parNom("Culée du Massif Nord"), pa, [[190, -5925], [-180, -5870]], COTE);
  route("village-calanque", "Rue des Pêcheurs", "Port-Calanque", pa, pb, [], { largeur: 8, vmax: 50, importance: 3 });
  route("sauvage-ouest", "Corniche des Calanques", "Côte sauvage", pb, parNom("Culée de Roche-Grise"), [[-1300, -5790], [-1750, -5765], [-2230, -5760], [-2650, -5850]], COTE);
  return {
    axes: [], feux: [], villes: [{ xs, zs, prefixe, nom, haut: 9, mer: true, murs: [0xf6efe0, 0xf3dcc0, 0xf1c9a8, 0xf4e3b2, 0xe9b99a, 0xfaf6ec, 0xcfe3e4] }], villages: ["village-calanque"],
    semis: [{ x: 1500, z: 3990, r: 200, n: 7, style: "maison" }, { x: -740, z: -5900, r: 170, n: 7, style: "maison" }], phares: [],
  };
}

type Cote = 1 | -1;
/** Équipements : tronçon, position (0 à 1), prix ou difficulté, côté. */
export const EQUIPEMENTS_LITTORAL = {
  stations: [["st-mimosa", "Station de Port-Mimosa", "mimosa-entree", 0.45, 1.88, 1], ["st-calanque", "Relais des Calanques", "sauvage-ouest", 0.12, 1.98, 1]] as [string, string, string, number, number, Cote][],
  relais: [["rel-mimosa", "Halle aux Fleurs", "mimosa-entree", 0.75, 1.2, -1], ["rel-voiles", "École de voile", "mimosa-corniche", 0.2, 1.25, 1], ["rel-calanque", "Cabane des Pêcheurs", "sauvage-est", 0.6, 1.45, -1]] as [string, string, string, number, number, Cote][],
  garages: ["ad", "moto"] as const,
  /** Côté 1 : à droite en allant du départ à l'arrivée du tronçon. Le front de mer va d'ouest en est : la mer est à droite. */
  lieux: [
    ["plage", "mimosa", "Grande Plage de Port-Mimosa", 1.1, false, [["ville5-e22", 0.5, 1]]], ["hotel", "mimosa", "Hôtel des Mimosas", 1.1, false, [["ville5-e21", 0.5, -1]]], ["restaurant", "mimosa", "Terrasses du Front de Mer", 1.1, false, [["ville5-e23", 0.5, -1]]],
    ["quartier", "mimosa", "Quartier des Pinèdes", 1.1, false, [["ville5-e01", 0.5, -1]]], ["mairie", "mimosa", "Mairie de Port-Mimosa", 1.1, false, [["ville5-e02", 0.5, -1]]],
    ["plage", "pins", "Plage des Pins", 1.2, true, [["mimosa-corniche", 0.55, 1], ["mimosa-corniche", 0.75, 1]]], ["panorama", "mimosa", "Balcon des Mimosas", 1.2, true, [["mimosa-levant", 0.3, 1], ["mimosa-pinede", 0.6]]],
    ["plage", "calanque", "Calanque du Large", 1.5, true, [["sauvage-ouest", 0.55, -1], ["sauvage-est", 0.4, 1]]], ["panorama", "calanque", "Belvédère des Calanques", 1.5, true, [["sauvage-ouest", 0.75, -1], ["sauvage-ouest", 0.35, -1]]],
    // Plages sans village, au bord de routes qui existaient déjà
    ["plage", "etang", "Plage des Aigrettes", 1.4, true, [["m-112", 0.15, 1]]], ["plage", "bac", "Crique du Bac", 1.4, true, [["mouettes-pont", 0.5, 1]]], ["plage", "salicornes", "Plage des Salicornes", 1.45, true, [["m-3", 0.6, 1]]],
    ["plage", "ocre", "Grève Rouge", 1.55, true, [["m-108", 0.25, 1]]], ["plage", "bruyeres", "Plage des Bruyères", 1.55, true, [["m-123", 0.6, -1]]], ["plage", "sud", "Pointe du Sud", 1.45, true, [["m-125", 0.85, -1]]],
  ] as [GenreLieu, string, string, number, boolean, [string, number, Cote?][]][],
  departs: [["mimosa", "Port-Mimosa", "ville5-e22", 0.2, "Port-Mimosa"], ["mimosas", "Corniche des Mimosas", "mimosa-corniche", 0.1, "Corniche des Mimosas"], ["calanques", "Côte sauvage", "sauvage-ouest", 0.1, "Côte sauvage"]] as [string, string, string, number, string][],
};
