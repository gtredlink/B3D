// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Architecture des lieux réels : d'après la position, l'altitude et l'usage, de quoi habiller un bâtiment. Fonction pure et
 * déterministe (aucun hasard, aucune horloge). Ne touche jamais à l'emprise, au cap ni à la hauteur : couleurs, forme du toit, ornements.
 * Les régions se recouvrent en ellipses douces : à la frontière, les maisons se tirent des deux côtés, sans ligne nette.
 * Traits : fiches de couverture des services du patrimoine (culture.gouv.fr : Alsace, Rhône « tuile creuse au sud, ardoise au nord »,
 * Isère), parc Loire-Anjou-Touraine (tuffeau et ardoise) ; le reste (hors de France surtout) vient de connaissances générales, à relire.
 */
import { typeBati, type TypeBati } from "./facades.ts";

export type Usage = "village" | "ville" | "activite";
export type Forme = "pans" | "croupes" | "demi" | "pignon";
export type Clocher = "fleche" | "carre" | "bulbe" | "crenele";

export interface Habit {
  region: string; /** Ce que le bâtiment est, d'après son usage et sa taille ; absent : déduit au dessin. */ type?: TypeBati; mur: number; toit: number; forme: Forme;
  /** Tangente de la pente ; débord du toit (m). */
  pente: number; debord: number;
  /** Couleurs ; absentes : pas de ce détail. `pignon` : bardage du pignon. */
  volets?: number; colombage?: number; chainage?: number; pignon?: number; balcon?: number;
  cheminees: number; lucarne: boolean; clocher: Clocher;
}

interface Region {
  /** Latitude, longitude, demi-axes (degrés). */
  zones: number[][];
  /** Altitude (m) où le style commence, puis règne seul ; en dessous, un restant. */
  alt?: [number, number];
  murs: number[]; toits: number[];
  pente: number; debord: number;
  /** Parts des formes : croupes, demi-croupe, pignon sur rue ; le reste en deux pans, faîtage le long de la rue. */
  croupes?: number; demi?: number; pignonRue?: number;
  volets?: [number, number[]]; colombage?: [number, number[]]; chainage?: [number, number[]];
  /** Pignon couvert d'ardoises, sans balcon. */
  bardage?: [number, number[]];
  /** Chalet : pignon de bois et balcon. */
  chalet?: [number, number[]];
  cheminees: number; lucarnes?: number; clocher: Clocher;
}

const ARDOISE = [0x4d5661, 0x454d57, 0x59626d], PLATE = [0x86533f, 0x77503f, 0x915f47, 0x6a4a40], ROUGE = [0x9c4a37, 0x8f4434, 0xa35440],
  CANAL = [0xc4805a, 0xb97452, 0xcc9068, 0xab6a4c, 0xc78a66], COPPI = [0xad644a, 0x9c5a44, 0xbb7452];
const BRIQUES = [0xb0715a, 0xa2664f, 0xbd8468, 0x95604e, 0xc79a7e];
const CLAIRS = [0xe9dcc2, 0xdccbb0, 0xe4e0d6, 0xd2d7da, 0xead9c0], PIERRES = [0xe6ddc8, 0xd9d2c2, 0xdfe1e2, 0xd8b9a0, 0xc99a80];
/** Bardages : gris, sable, vert d'eau, bleu, rouille pâle. */
const TOLES = [0xc3cbce, 0xaebac0, 0xcfcabb, 0xa9b3b8, 0xb7c2b0, 0x9fb2c2, 0xc2a894, 0xd6d6cf];
const BOIS_SOMBRE = [0x4e3528, 0x5c4130], VOLETS = [0x6f8376, 0x7c8ea0, 0x8a6f58, 0xd8d6ce];

export const REGIONS: Record<string, Region> = {
  neutre: { zones: [], murs: CLAIRS, toits: [...ROUGE, ...PLATE, ...ARDOISE], pente: 0.75, debord: 0.25, cheminees: 0.4, clocher: "carre", volets: [0.35, VOLETS] },
  nord: { zones: [[50.4, 2.8, 0.65, 1.5]], murs: CLAIRS, toits: [...ROUGE, 0x6a4a40, 0x59626d], pente: 0.9, debord: 0.15, cheminees: 0.85, clocher: "fleche", chainage: [0.25, [0xe4dccb]] },
  normandie: { zones: [[49.1, 0.2, 0.65, 1.5]], murs: [0xefe6cf, 0xe7dcc0, 0xf1ebdc, 0xd9ccb0], toits: [...ARDOISE, ...PLATE], pente: 1.1, debord: 0.3, demi: 0.3, cheminees: 0.7, lucarnes: 0.25, clocher: "fleche", colombage: [0.55, BOIS_SOMBRE] },
  bretagne: { zones: [[48.15, -2.9, 0.75, 2.2]], murs: [0xefece4, 0xf4f2ec, 0xe6e4de, 0xb4b2ac, 0xa7a49d], toits: ARDOISE, pente: 1.1, debord: 0.1, cheminees: 0.95, lucarnes: 0.35, clocher: "fleche", chainage: [0.5, [0x8d8a84]], volets: [0.45, [0x4f7191, 0x5d8a8c, 0xe8e6e0, 0x7d4b45]] },
  bassinparisien: { zones: [[49.1, 2.7, 1.0, 1.9]], murs: [0xe6ddc8, 0xded2b6, 0xd9d2c2, 0xe9dfc9, 0xcfc4aa], toits: [...PLATE, ...PLATE, ...ARDOISE], pente: 1.0, debord: 0.15, croupes: 0.12, cheminees: 0.75, lucarnes: 0.2, clocher: "fleche", chainage: [0.3, [0xbfb49c]], volets: [0.5, VOLETS] },
  alsace: { zones: [[48.35, 7.55, 0.85, 0.55]], murs: [0xf0e3c4, 0xd9a86a, 0xb9c8cc, 0xe8c9b4, 0xf3efe2, 0xc6d0b2], toits: [...PLATE, 0x8f4434], pente: 1.25, debord: 0.35, demi: 0.25, pignonRue: 0.4, cheminees: 0.6, lucarnes: 0.25, clocher: "bulbe", colombage: [0.5, BOIS_SOMBRE], volets: [0.6, [0x6f4b38, 0x5d7a5c, 0x8a4a3c]] },
  alpes: { zones: [[45.75, 6.65, 1.4, 1.1], [46.6, 6.1, 0.7, 0.7]], alt: [300, 1000], murs: [0xf0ebde, 0xe8dfcd, 0x9a7152, 0x86604a], toits: [...ARDOISE, 0x6a4a40, 0x7d8388], pente: 0.5, debord: 0.75, cheminees: 0.6, clocher: "bulbe", chalet: [0.75, [0x7b5238, 0x8c6040, 0x69462f]], volets: [0.5, [0x7a4b33, 0x8a3f36, 0x4f6b50]] },
  loire: { zones: [[47.4, 0.8, 0.85, 2.5]], murs: [0xf0e9d6, 0xeae0c8, 0xf3eede, 0xe2d8bf], toits: [...ARDOISE, ...ARDOISE, ...PLATE], pente: 1.15, debord: 0.15, croupes: 0.15, cheminees: 0.85, lucarnes: 0.3, clocher: "fleche", chainage: [0.35, [0xcfc3a3]], volets: [0.5, [0xd8d6ce, 0x8fa0a8, 0x6f8376]] },
  sudouest: { zones: [[44.1, 0.2, 1.35, 1.9]], murs: [0xe8d3b0, 0xeddfc2, 0xdfc6a0, 0xf0e8d6], toits: [...CANAL, 0xa35440], pente: 0.45, debord: 0.45, croupes: 0.25, cheminees: 0.45, clocher: "carre", volets: [0.65, [0x7b3b32, 0x4f6f5a, 0x8aa0ae, 0x7a5a45]] },
  provence: { zones: [[43.7, 4.9, 1.05, 2.5]], murs: [0xe8bd84, 0xdfa873, 0xefd3a4, 0xd99a76, 0xf0dfbc], toits: CANAL, pente: 0.34, debord: 0.25, croupes: 0.2, cheminees: 0.25, clocher: "carre", volets: [0.8, [0x7f9ab0, 0x8ea58c, 0xb9c4cc, 0x8a6a8a]] },
  belgique: { zones: [[50.9, 4.2, 0.75, 1.9]], murs: CLAIRS, toits: [...ARDOISE, ...ROUGE, 0x6a4a40], pente: 0.95, debord: 0.15, pignonRue: 0.25, cheminees: 0.85, lucarnes: 0.2, clocher: "fleche", chainage: [0.3, [0xe4dccb]] },
  paysbas: { zones: [[52.3, 5.3, 1.2, 1.7]], murs: [0xe9e4d8, 0x6f5a50, 0xd8d0be, 0xf2efe6], toits: [0x9c4a37, 0x3f444c, 0x4d5661, 0x8f4434], pente: 1.2, debord: 0.1, pignonRue: 0.45, cheminees: 0.7, lucarnes: 0.3, clocher: "fleche", chainage: [0.25, [0xf2efe6]] },
  rhenanie: { zones: [[50.4, 7.2, 1.45, 1.5], [52.1, 8.6, 1.4, 2.0]], murs: [0xf0ece0, 0xe9dfc6, 0xe2cfa6, 0xdcc8ae, 0xd3d6d2, 0xc9c0ae, 0xe6cdb6, 0xefe6d2, 0xcfd5c2], toits: [...ARDOISE, 0x3f464f, 0x53545c, 0x6b4f45], pente: 1.05, debord: 0.3, demi: 0.25, pignonRue: 0.2, cheminees: 0.6, lucarnes: 0.2, clocher: "fleche", colombage: [0.35, [0x2f2824, 0x4e3528]], bardage: [0.3, [0x5b646e, 0x666f79, 0x525a63]] },
  alpesest: { zones: [[47.0, 10.2, 0.95, 3.6]], murs: [0xf3f0e6, 0xeee3c8, 0xf0d9a8, 0xe9e9e2], toits: [...PLATE, 0x7d8388, 0x8f4434], pente: 0.55, debord: 0.7, demi: 0.1, cheminees: 0.6, clocher: "bulbe", chalet: [0.6, [0x7b5238, 0x8c6040, 0x69462f]], volets: [0.55, [0x4f6b50, 0x8a3f36, 0x7a5a3a]] },
  italienord: { zones: [[45.2, 9.6, 0.9, 3.0]], murs: [0xe6b97c, 0xd8926a, 0xefd7a6, 0xcf8f72, 0xf0e2c0], toits: COPPI, pente: 0.38, debord: 0.55, croupes: 0.35, cheminees: 0.5, clocher: "carre", volets: [0.85, [0x4f6b50, 0x5e4636, 0x6d7f74]] },
  espagne: { zones: [[40.6, -3.2, 2.7, 4.6]], murs: [0xeadbc0, 0xd9bd94, 0xf2ebdc, 0xcfa880], toits: CANAL, pente: 0.38, debord: 0.3, croupes: 0.2, cheminees: 0.35, clocher: "carre", volets: [0.4, [0x6d5442, 0x4f6b50]] },
  andalousie: { zones: [[37.4, -5.0, 1.2, 3.2]], murs: [0xf8f6f0, 0xfbfaf4, 0xf2efe6, 0xf3e4bb], toits: CANAL, pente: 0.32, debord: 0.15, croupes: 0.15, cheminees: 0.25, clocher: "carre", chainage: [0.2, [0xd9b056]], volets: [0.35, [0x4f6b50, 0x35558a]] },
  portugal: { zones: [[39.6, -8.4, 2.6, 1.15]], murs: [0xf7f4ec, 0xf1e6c8, 0xe9c7b4, 0xcbdbe2, 0xf4d98e], toits: [0xbf6a48, 0xb45f40, 0xca7a55], pente: 0.45, debord: 0.35, croupes: 0.45, cheminees: 0.75, clocher: "carre", chainage: [0.35, [0xb9b3a4, 0xd9a441]], volets: [0.35, [0x3f6b55, 0x7b3b32]] },
  iles: { zones: [[53.0, -1.9, 3.0, 3.2], [53.3, -7.8, 1.9, 2.4]], murs: [0xe8e4da, 0xd6cfc0, 0xc9c2b4, 0xf1eee6], toits: [0x4a515b, 0x545b66, 0x5f5a62, 0x7a4b3e], pente: 0.8, debord: 0.15, croupes: 0.25, cheminees: 1, clocher: "crenele", chainage: [0.2, [0xbdb6a6]] },
};

const doux = (v: number) => { const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t); };

/** Part de chaque style à un endroit (somme 1), continue en latitude, longitude et altitude. */
export function styleRegional(lat: number, lon: number, alt = 0): [string, number][] {
  const l: [string, number][] = []; let somme = 0, plein = 0;
  for (const [nom, r] of Object.entries(REGIONS)) {
    let w = 0; for (const [a, o, da, d] of r.zones) w = Math.max(w, doux((1.4 - Math.hypot((lat - a) / da, (lon - o) / d)) / 0.9));
    // Un style d'altitude l'emporte en montagne sur ses voisins, et s'efface en plaine.
    const haut = r.alt ? 0.1 + 0.9 * doux((alt - r.alt[0]) / (r.alt[1] - r.alt[0])) : 1;
    if (w > 0) { plein = Math.max(plein, w * haut); w = w ** 3 * haut * (r.alt ? 2 : 1); l.push([nom, w]); somme += w; } // au cube : le style du cœur reste franc
  }
  const reste = Math.max(0, 0.7 - plein) ** 2; if (reste > 0) { l.push(["neutre", reste]); somme += reste; }
  return l.map(([n, w]) => [n, w / somme]);
}

const tirer = (x: number, z: number, n: number) => { const s = Math.sin(x * 12.9898 + z * 78.233 + n * 37.719) * 43758.5453123; return s - Math.floor(s); };
const parmi = <T,>(l: readonly T[], h: number) => l[Math.min(l.length - 1, Math.floor(h * l.length))];
/** Côté (m) du pâté qui partage une dominante. */
const PATE = 70;

export interface Demande {
  lat: number; lon: number; alt: number; usage: Usage;
  /** Position sur la terre (m), graine du bâtiment. */
  x: number; z: number;
  /** Style des tuiles : 0 maison, 1 immeuble, 2 hangar, 3 tour, 4 église. */
  genre: number;
  /** Part des maisons en brique apparente à cet endroit. */
  brique: number;
  /** Largeur, profondeur et hauteur (m). */
  taille?: readonly [number, number, number];
}

export function habiller({ lat, lon, alt, usage, x, z, genre, brique, taille }: Demande): Habit {
  const i = Math.floor(x / PATE), j = Math.floor(z / PATE), seul = (n: number) => tirer(x, z, n), rue = (n: number) => tirer(i, j, n);
  /** Deux maisons sur trois suivent la dominante du pâté. */
  const commun = (n: number) => (seul(n + 20) < 0.66 ? rue(n) : seul(n));
  let h = commun(1), region = "neutre"; for (const [nom, w] of styleRegional(lat, lon, alt)) { region = nom; if ((h -= w) < 0) break; }
  const r = REGIONS[region], ville = usage === "ville", a = (p: [number, number[]] | undefined, n: number, part = 1): number | undefined => (p && seul(n) < p[0] * part ? parmi(p[1], rue(n + 1)) : undefined);
  const type = taille && typeBati(genre, ...taille, seul(17));
  const base: Habit = { region, type, mur: 0, toit: parmi(r.toits, commun(2)), forme: "pans", pente: r.pente * (0.9 + 0.2 * seul(9)), debord: r.debord, cheminees: 0, lucarne: false, clocher: r.clocher };
  if (genre === 2) return type === "ecole" || type === "commerce" ? { ...base, mur: parmi(r.murs === CLAIRS ? PIERRES : r.murs, seul(5)), toit: type === "ecole" ? base.toit : 0x747c82 } : { ...base, mur: parmi(TOLES, seul(3)), toit: 0x7b858d };
  if (genre >= 3) return { ...base, mur: r.murs === CLAIRS ? 0xe2d9c4 : r.murs[0], toit: r.pente > 0.7 ? 0x4b5560 : base.toit };
  const enBrique = seul(4) < brique * (ville ? 0.4 : 1), murs = genre === 1 && (r.murs === CLAIRS || region === "bassinparisien") ? PIERRES : r.murs, mur = enBrique ? parmi(BRIQUES, commun(5)) : parmi(murs, commun(5));
  if (genre === 1) return { ...base, mur, volets: a(r.volets, 10) };
  const s = seul(6), c = r.croupes ?? 0, d = r.demi ?? 0, forme: Forme = s < c ? "croupes" : s < c + d ? "demi" : seul(7) < (r.pignonRue ?? 0) ? "pignon" : "pans";
  const pignon = a(r.chalet, 14, ville ? 0.3 : 1), colombage = pignon === undefined && !enBrique && (type ?? "maison") === "maison" ? a(r.colombage, 11) : undefined;
  const ardoise = pignon === undefined && colombage === undefined && !ville ? a(r.bardage, 18) : undefined;
  return {
    ...base, forme, mur, volets: a(r.volets, 10), colombage, chainage: colombage === undefined && pignon === undefined ? a(r.chainage, 12) : undefined, pignon: pignon ?? ardoise, balcon: pignon,
    cheminees: seul(13) < r.cheminees ? (seul(15) < 0.25 ? 2 : 1) : 0, lucarne: seul(16) < (r.lucarnes ?? 0),
  };
}

/** Hauteur de mur d'une habitation quand la carte n'en donne aucune : deux niveaux au nord, plus bas au sud et en montagne. */
export function hauteurTypique(lat: number, lon: number): number {
  const H: Record<string, number> = { iles: 5.4, paysbas: 5.4, belgique: 5.6, nord: 5.4, bretagne: 4.6, provence: 6, italienord: 6.2, andalousie: 5.6, alsace: 5.8, alpes: 5.4, portugal: 4.8 };
  return Math.round(styleRegional(lat, lon).reduce((s, [n, w]) => s + w * (H[n] ?? 5.2), 0) * 10) / 10;
}
