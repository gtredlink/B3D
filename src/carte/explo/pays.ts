// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Pays d'un lieu réel : il choisit la signalisation et les limitations par défaut. La France est le cas sans marque (`undefined`) ;
 * ajouter un pays = un contour ici, ses règles dans `REGLES`, et ses panneaux là où `pays` est lu (`mondeProcedural.ts`, `renduMonde.ts`).
 */
export type Pays = "DE";
/** Valeur écrite dans une tuile pour une route sans limitation générale (km/h au compteur : aucune). */
export const SANS_LIMITE = 255;
/** Allure de la circulation là où la loi n'en fixe pas : celle que conseille le code allemand. */
export const ALLURE_LIBRE = 130;
/** Contour grossier, longitude et latitude, à quelques kilomètres près ; la France est écartée avant, par ses propres données. */
const CONTOURS: Record<Pays, readonly (readonly [number, number])[]> = {
  DE: [[6.9, 53.6], [7.2, 53.2], [7.05, 52.3], [6.7, 51.9], [6, 51.8], [6.2, 51.4], [5.9, 51.05], [6.02, 50.75], [6.2, 50.5], [6.4, 50.32], [6.13, 50.13], [6.15, 49.98], [6.5, 49.8], [6.37, 49.47], [6.7, 49.2], [7.4, 49.17], [8.23, 48.97], [7.8, 48.5], [7.6, 48.1], [7.58, 47.6], [8.4, 47.6], [9.2, 47.65], [9.6, 47.53], [10.2, 47.35], [11, 47.4], [12.2, 47.65], [13, 47.6], [12.8, 48.2], [13.8, 48.7], [12.4, 49.7], [12.1, 50.3], [14.3, 51], [15, 51.1], [14.7, 51.9], [14.4, 53.3], [14.2, 54.6], [11, 54.5], [9.5, 54.85], [8.3, 55]],
};
export function paysDe(lat: number, lon: number): Pays | undefined {
  for (const [p, c] of Object.entries(CONTOURS) as [Pays, (typeof CONTOURS)[Pays]][]) { let d = false; for (let i = 0, j = c.length - 1; i < c.length; j = i++) if (c[i][1] > lat !== c[j][1] > lat && lon < ((c[j][0] - c[i][0]) * (lat - c[i][1])) / (c[j][1] - c[i][1]) + c[i][0]) d = !d; if (d) return p; }
  return undefined;
}
/** Ce que dit la loi sans panneau : en localité, hors localité (retour après une section limitée), et les valeurs que savent montrer les panneaux. */
export const REGLES: Record<Pays | "FR", { localite: number; campagne: number; panneaux: readonly number[] }> = {
  FR: { localite: 50, campagne: 80, panneaux: [30, 50, 70, 80, 90, 100, 110, 130] },
  DE: { localite: 50, campagne: 100, panneaux: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 120, 130] },
};
type Balises = Record<string, string | undefined>;
/** Limitation écrite sur une voie d'OpenStreetMap : km/h, `SANS_LIMITE`, ou `undefined` si rien n'est relevé. */
export function limiteBalisee(t: Balises): number | undefined {
  const m = t.maxspeed ?? "", n = /^\d+$/.test(m) ? Number(m) : 0; if (n >= 5 && n <= 130) return n; if (m === "none") return SANS_LIMITE; if (m === "walk" || t.highway === "living_street") return 10;
  const regle = [m, t["maxspeed:type"], t["zone:maxspeed"], t["source:maxspeed"]].join(" "), zone = /DE:(?:zone:?)?(\d{2})\b/.exec(regle); return zone ? Number(zone[1]) : /DE:urban/.test(regle) ? 50 : /DE:rural/.test(regle) ? 100 : /DE:motorway/.test(regle) ? SANS_LIMITE : undefined;
}
/** Vrai en localité, faux hors localité, `undefined` si la carte ne le dit pas. */
export function enLocalite(t: Balises): boolean | undefined {
  const r = [t["zone:traffic"], t["maxspeed:type"], t["source:maxspeed"], t.maxspeed].join(" "); return /DE:urban/.test(r) ? true : /DE:rural|DE:motorway/.test(r) ? false : undefined;
}
/** Limitation d'une voie allemande sans relevé : chaussées séparées hors localité, aucune limite générale. */
export const limiteParDefaut = (ville: boolean, separees: boolean, chemin: boolean): number => (ville ? 50 : chemin ? 50 : separees ? SANS_LIMITE : 100);
