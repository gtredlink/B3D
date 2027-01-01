// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Carburants à la pompe : ce que vend chaque station, ce que boit chaque moteur, et ce qui arrive quand on se trompe.
 * Tout se juge sur la part du mauvais carburant dans le réservoir, la même règle pour tous les véhicules. Logique pure ; le menu est dans `main.ts`.
 */
import { voixDe } from "./audio/voix.ts";
import { COTES } from "./cotes.ts";
import { lisse } from "./physique/maths.ts";
import type { Station } from "./stations.ts";

export type Carburant = "e10" | "sp98" | "gazole" | "e85";
/** Prix moyens en France, fin décembre 2026, €/L. */
export const CARBURANTS: Record<Carburant, { nom: string; prix: number; couleur: number; dire: string }> = {
  e10: { nom: "SP95-E10", prix: 1.9, couleur: 0x2f9e5b, dire: "Essence" },
  sp98: { nom: "SP98", prix: 2.0, couleur: 0x1f7a46, dire: "Essence" },
  gazole: { nom: "Gazole", prix: 1.94, couleur: 0xd9a514, dire: "Pour les diesels" },
  e85: { nom: "Superéthanol E85", prix: 0.88, couleur: 0x2f7fd0, dire: "Essence convertie à l'éthanol" },
};
export const LISTE_CARBURANTS = Object.keys(CARBURANTS) as Carburant[];

type Moteur = { genre: "voiture" | "moto"; electrique?: boolean; fiche: { id: string; architecture: string; electrique?: boolean; /** Boîtier éthanol monté. */ ethanol?: boolean } };
const diesels = new WeakMap<object, boolean>();
export function estDiesel(v: Moteur): boolean { let d = diesels.get(v.fiche); if (d === undefined) diesels.set(v.fiche, d = voixDe(v.fiche.architecture, v.genre).type === "diesel"); return d; }
/** Première année du modèle ; un modèle sans cote est récent. */
const anneeDe = (v: Moteur) => COTES[v.genre][v.fiche.id]?.debut ?? 2015;
/** Joints et durites d'avant 2000 : l'E10 y est déconseillé. */
export const ancien = (v: Moteur) => anneeDe(v) < 2000;
/** Ce que ce moteur accepte, le conseillé d'abord. */
export function acceptes(v: Moteur): readonly Carburant[] {
  if (v.electrique || v.fiche.electrique) return [];
  if (estDiesel(v)) return ["gazole"];
  return [...(v.fiche.ethanol ? ["e85"] as const : []), ...(ancien(v) ? ["sp98", "e10"] as const : ["e10", "sp98"] as const)];
}

/** Boîtier éthanol : voitures à essence (hybrides comprises) aux normes d'après 2000. Ni diesel, ni électrique, ni moto : aucune homologation. */
export const PRIX_ETHANOL = 900;
export const peutConvertir = (v: Moteur, annee?: number) => v.genre === "voiture" && Object.hasOwn(COTES.voiture, v.fiche.id) && !v.electrique && !v.fiche.electrique && !estDiesel(v) && Math.max(anneeDe(v), Math.floor(annee ?? 0)) > 2000;
/** L'éthanol contient moins d'énergie : un litre d'E85 mène moins loin, boîtier ou non. */
export const SURCONSO_E85 = 0.24;

// ----- Ce que vendent les stations -----
const ethanols = new WeakMap<readonly Station[], ReadonlySet<string>>();
/** La moitié des stations vend de l'E85 : chacune des retenues est la plus loin de celles qui le sont déjà, pour couvrir toute la carte. */
export function stationsE85(stations: readonly Station[]): ReadonlySet<string> {
  let s = ethanols.get(stations);
  if (!s) {
    const pris: Station[] = stations.slice(0, 1), D = (a: Station, b: Station) => Math.hypot(a.x - b.x, a.z - b.z);
    while (pris.length < Math.ceil(stations.length / 2)) { let m = stations[0], loin = -1; for (const q of stations) { const d = Math.min(...pris.map((p) => D(p, q))); if (d > loin) { loin = d; m = q; } } pris.push(m); }
    ethanols.set(stations, s = new Set(pris.map((p) => p.id)));
  }
  return s;
}
export const vend = (s: Station, stations: readonly Station[]): readonly Carburant[] => (stationsE85(stations).has(s.id) ? LISTE_CARBURANTS : ["e10", "sp98", "gazole"]);

/** Chance qu'une rupture commence, par station, par carburant et par jour ; elle dure un à trois jours. */
export const CHANCE_RUPTURE = 0.012;
const tirage = (t: string) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Force de la rupture tirée ce jour-là, 0 s'il n'y en a pas : la même pour un même jour, sans rien garder en mémoire. */
function tiree(s: Station, c: Carburant, jour: number): number {
  for (let j = 0; j < 3; j++) { const n = jour - j; if (n < 1) break; const t = tirage(`${s.id}/${c}/${n}`); if (t < CHANCE_RUPTURE && j < 1 + Math.floor(tirage(`${s.id}/${c}/${n}/duree`) * 3)) return 1 + t; }
  return 0;
}
const voisines = new WeakMap<readonly Station[], Map<string, Station[]>>();
function voisinesDe(s: Station, stations: readonly Station[]): Station[] {
  let m = voisines.get(stations);
  if (!m) {
    m = new Map(stations.map((q) => [q.id, []]));
    for (const a of stations) for (const b of [...stations].sort((p, q) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z)).slice(1, 5)) { if (!m.get(a.id)!.includes(b)) m.get(a.id)!.push(b); if (!m.get(b.id)!.includes(a)) m.get(b.id)!.push(a); }
    voisines.set(stations, m);
  }
  return m.get(s.id) ?? [];
}
/** Carburant en rupture à cette station ce jour-là. Deux stations voisines n'en manquent jamais ensemble : la plus faible des deux est livrée. Une station seule ne manque de rien. */
export function enRupture(s: Station, c: Carburant, jour: number, stations: readonly Station[]): boolean {
  const f = tiree(s, c, jour); if (!f) return false; const l = voisinesDe(s, stations).filter((q) => c !== "e85" || stationsE85(stations).has(q.id));
  return l.length > 0 && l.every((q) => { const g = tiree(q, c, jour); return !g || g < f || (g === f && q.id < s.id); });
}
export const disponible = (s: Station, c: Carburant, jour: number, stations: readonly Station[]) => vend(s, stations).includes(c) && !enRupture(s, c, jour, stations);
/** Prix de ce carburant ici : chaque station s'écarte de la moyenne dans la même proportion pour tous. */
export const prixCarburant = (s: Station, c: Carburant) => Math.round(CARBURANTS[c].prix * ((s.prixEssence ?? CARBURANTS.e10.prix) / CARBURANTS.e10.prix) * 100) / 100;
/** Le bon carburant à prendre ici, ou null si aucun de ceux qu'il accepte n'est là. */
export const conseille = (v: Moteur, s: Station, jour: number, stations: readonly Station[]): Carburant | null => acceptes(v).find((c) => disponible(s, c, jour, stations)) ?? null;
/** Jour de la partie, compté depuis 1 : les ruptures en dépendent seules. */
let jour = 1;
export const jourCourant = () => jour;
export const reglerJour = (n: unknown) => { jour = typeof n === "number" && Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1; return jour; };
const utiles = new WeakMap<object, { jour: number; stations: readonly Station[]; l: readonly Station[] }>();
/** Stations où ce véhicule peut faire le plein aujourd'hui ; toutes si aucune ne convient, pour ne jamais laisser sans repère. */
export function stationsUtiles(v: Moteur, stations: readonly Station[]): readonly Station[] {
  const m = utiles.get(v.fiche); if (m && m.jour === jour && m.stations === stations) return m.l;
  const bon = stations.filter((s) => conseille(v, s, jour, stations) !== null), l = bon.length ? bon : stations; utiles.set(v.fiche, { jour, stations, l }); return l;
}

// ----- Mélange dans le réservoir -----
/** `faux` : part de l'autre famille (essence pour un diesel, gazole pour une essence). `e85` : part de superéthanol. `mal` : chemin fait vers la panne, 1 = moteur arrêté. */
export interface Cuve { faux: number; e85: number; mal: number }
/** Mélange après avoir versé `litres` sur `avant` litres. Rien à retenir quand tout est bon : null. */
export function verser(cuve: Cuve | undefined, avant: number, litres: number, c: Carburant, diesel: boolean): Cuve | null {
  const total = avant + litres; if (total <= 0 || litres <= 0) return cuve ?? null;
  const a = Math.max(0, avant), m = (x: number, y: number) => (x * a + y * litres) / total, r = { faux: m(cuve?.faux ?? 0, diesel === (c === "gazole") ? 0 : 1), e85: m(cuve?.e85 ?? 0, !diesel && c === "e85" ? 1 : 0), mal: cuve?.mal ?? 0 };
  return r.faux < 0.002 && r.e85 < 0.002 && r.mal < 1 ? null : r;
}
export const lireCuve = (x: unknown): Cuve | undefined => {
  const o = x as Partial<Cuve> | null, n = (q: unknown) => (typeof q === "number" && Number.isFinite(q) ? Math.min(1, Math.max(0, q)) : 0); if (!o || typeof o !== "object") return undefined;
  const c = { faux: n(o.faux), e85: n(o.e85), mal: n(o.mal) }; return c.faux || c.e85 || c.mal ? c : undefined;
};
/** Part tolérée sans rien sentir, puis part à partir de laquelle le moteur finit par s'arrêter. Une rampe moderne de diesel n'admet presque pas d'essence ; un moteur à essence digère mieux l'éthanol que le gazole. */
export const SEUILS = { diesel: [0.05, 0.2], gazole: [0.05, 0.2], e85: [0.35, 0.75] } as const;
/** Mètres avant l'arrêt, réservoir entier du mauvais carburant : les conduites se vident d'abord du bon. */
export const METRES_ARRET = { diesel: 500, gazole: 400, e85: 2500 } as const;
export type Trouble = keyof typeof SEUILS;
/** Ce qui gêne ce moteur, et à quel point : 0 rien, 1 au plus fort. `arret` : part de la distance d'arrêt perdue par mètre. */
export function troubleDe(cuve: Cuve | undefined, diesel: boolean, converti = false): { quoi: Trouble; force: number; arret: number } | null {
  if (!cuve) return null; const l: { quoi: Trouble; part: number }[] = [{ quoi: diesel ? "diesel" : "gazole", part: cuve.faux }]; if (!diesel && !converti) l.push({ quoi: "e85", part: cuve.e85 });
  const t = l.map(({ quoi, part }) => { const [bon, stop] = SEUILS[quoi]; return { quoi, force: lisse(bon, Math.min(1, stop * 1.6), part), arret: part >= stop ? part / METRES_ARRET[quoi] : 0 }; }).filter((q) => q.force > 0).sort((a, b) => b.arret - a.arret || b.force - a.force);
  return t[0] ?? null;
}
/** Avance vers l'arrêt ; vrai à l'instant où le moteur s'arrête. */
export function userCuve(cuve: Cuve, metres: number, t: ReturnType<typeof troubleDe>): boolean {
  if (!t?.arret || !(metres > 0) || cuve.mal >= 1) return false; cuve.mal = Math.min(1, cuve.mal + metres * t.arret); return cuve.mal >= 1;
}
/** Couple restant, ralenti et consommation avec ce mélange, à l'instant `s` : perte régulière et ratés qui se rapprochent. */
export function effetCuve(cuve: Cuve | undefined, diesel: boolean, converti: boolean, s: number): { gaz: number; ralenti: number; conso: number } {
  const conso = 1 + SURCONSO_E85 * (diesel ? 0 : cuve?.e85 ?? 0), t = troubleDe(cuve, diesel, converti); if (!t) return { gaz: 1, ralenti: 1, conso };
  const f = Math.max(t.force, cuve!.mal), rate = Math.sin(s * 9.1) + Math.sin(s * 5.3) + Math.sin(s * 14.7) > 2.1 - 1.9 * f;
  return { gaz: (1 - (t.quoi === "e85" ? 0.25 : 0.4) * f) * (rate ? 0.3 : 1), ralenti: 1 - 0.12 * f * (0.6 + 0.4 * Math.sin(s * 7)), conso };
}
/** Vidange seule (100 à 300 €, filtre compris) ; moteur arrêté : circuit rincé, et pompe et injecteurs d'un diesel (1 000 à 2 500 €), davantage sur une voiture chère. */
export function coutCuve(cuve: Cuve, diesel: boolean, moto: boolean, neuf: number): { piece: number; main: number; injection: boolean } {
  const k = moto ? 0.6 : 1, injection = diesel && cuve.mal >= 0.5, d = (x: number) => Math.round(x / 10) * 10;
  if (injection) return { piece: d(k * Math.min(2200, 850 + 0.018 * neuf)), main: d(k * 520), injection };
  return cuve.mal >= 0.5 ? { piece: d(k * 110), main: d(k * 260), injection } : { piece: d(k * 40), main: d(k * 150), injection };
}
/** Le garage rend la voiture avec de quoi rejoindre une station, L. */
export const APRES_VIDANGE = 10;
