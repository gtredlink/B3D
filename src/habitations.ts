// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Habitations de la campagne : maisons seules au bout d'un chemin, fermes en retrait, hameaux le long des routes et lotissements en lisière de bourg.
 * Données pures ; le décor est dans `modeleHabitations.ts`. Tirages à part : fermes, prés et forêts déjà semés ne bougent pas.
 * Plan d'un terrain : u s'éloigne de l'entrée, w la longe (comme dans `fondLieux.ts`).
 */
import { RAPPELS_CAMPAGNE } from "./carte/reperesCampagne.ts";
import type { Ferme } from "./campagne.ts";
import { type Chemin, libreDeSolide, Reseau } from "./chemins.ts";
import { CHEMINS_POSES } from "./carte/cheminsPoses.ts";
import { MONDES_PRETS } from "./carte/mondeProcedural.ts";
import { PLAN_FERME } from "./planFerme.ts";
import type { Obstacle } from "./chocs.ts";
import { limiteLegale } from "./carte/limites.ts";
import { ecartMats } from "./carte/types.ts";
import type { Biome, Carte, DonneesMonde, PointRoute, TronconRoute } from "./carte/types.ts";
import { type Fond, mondeDe, type Plan, type Rect, type Repere } from "./fondLieux.ts";

export type Bordure = "muret" | "haie" | "bois" | "grille";
/** Dessin d'une maison et de son jardin. `murs` : hauteurs à l'égout de la maison et de l'annexe. */
export interface Trait {
  P: number; w: number; maison: Rect; annexe: Rect | null; murs: readonly [number, number]; faitage: "u" | "w"; allee: readonly [number, number, number];
  treille?: Rect; piscine?: Rect; /** Tours rondes aux angles : centre u, w, rayon, et hauteur si elle ne suit pas les murs. */ tours?: readonly (readonly [number, number, number, number?])[]; /** Tours crénelées au lieu d'un toit pointu. */ creneaux?: boolean; /** Toit en terrasse, avec un étage en retrait au besoin. */ plat?: boolean; attique?: Rect; potager?: Rect; linge?: readonly [number, number, number]; bord: Bordure; arbres: readonly (readonly [number, number, number, "olivier" | "cypres" | "rond" | "sapin"])[];
}
export type Sorte = "mas" | "bastide" | "villa" | "bourg" | "neuve" | "chalet" | "chateau";
/** Sept dessins seulement : la couleur, le sens et la bordure font la variété. */
export const TRAITS: Record<Sorte, Trait> = {
  // Longère de pierre et sa remise
  mas: { P: 33, w: 14, maison: [11, 19, -11, 2], annexe: [12.4, 18.4, 2, 6.6], murs: [5.2, 3], faitage: "w", allee: [15, 8, 11.4], treille: [8.2, 11, -8.5, -2.5], potager: [22, 29.5, 3, 11.5], linge: [22.5, -10, -4], bord: "muret", arbres: [[4.5, -9, 1, "olivier"], [5, -2.5, 0.9, "olivier"], [26, -9.5, 1.5, "rond"], [30, 0, 2, "cypres"], [30.2, 2.2, 1.7, "cypres"]] },
  // Grande maison carrée à étage, bassin
  bastide: { P: 36, w: 15, maison: [12, 21, -8, 4], annexe: null, murs: [6.2, 0], faitage: "w", allee: [17, 6.6, 10.2], treille: [21, 24, -6, 2], piscine: [26, 30.4, -9, -1], linge: [25, 8, 13], bord: "muret", arbres: [[3, 4.9, 2.4, "cypres"], [3, 12, 2.4, "cypres"], [8, 4.9, 2.2, "cypres"], [6, -9, 1.1, "olivier"], [32, 9, 1.8, "rond"]] },
  // Plain-pied en L, garage
  villa: { P: 32, w: 13.5, maison: [11, 19, -10.5, 4], annexe: [8.6, 15, 4, 9], murs: [3.1, 2.9], faitage: "w", allee: [8.4, 4.8, 8.2], treille: [19, 22, -7, 0], piscine: [24, 28, -8, -0.5], bord: "haie", arbres: [[4, -9, 1, "olivier"], [4.6, -3, 0.9, "olivier"], [27.5, 8.5, 1.5, "rond"]] },
  // Maison étroite de hameau, près de la route
  bourg: { P: 26, w: 10.5, maison: [5, 13, -8, 0.5], annexe: [6, 11.5, 0.5, 4], murs: [5.6, 2.7], faitage: "w", allee: [12, 5.2, 8.6], potager: [17, 23, -8, 0], linge: [16.5, 2.5, 8], bord: "muret", arbres: [[2.4, -4, 0.8, "olivier"], [21.5, 6.5, 1.4, "rond"]] },
  // Pavillon récent
  neuve: { P: 27, w: 11, maison: [8, 16, -8.6, 2.6], annexe: [7, 13, 2.6, 6.4], murs: [2.9, 2.7], faitage: "w", allee: [6.8, 2.9, 6.1], treille: [16, 18.6, -6, 0], piscine: [20, 23.6, -7.6, -1.6], bord: "grille", arbres: [[3.4, -7.4, 0.7, "rond"], [23, 7, 0.9, "olivier"]] },
  // Chalet de pierre et de bois
  chalet: { P: 30, w: 13, maison: [11, 20, -8.5, 2.5], annexe: null, murs: [5.2, 0], faitage: "u", allee: [16, 5.2, 8.6], potager: [22.5, 27.5, -8, -2], linge: [23, 2, 7], bord: "bois", arbres: [[5, -9.5, 1.1, "sapin"], [25.5, 9.5, 1.4, "sapin"], [3.5, -4.5, 0.8, "sapin"]] },
  // Château : corps de logis haut, quatre tours. Même terrain que la bastide, dont il prend la place une fois par île
  chateau: { P: 36, w: 15, maison: [12, 21.5, -10, 3.4], annexe: null, murs: [9, 0], faitage: "w", allee: [17, 6.6, 10.2], tours: [[12, -10, 2.1], [12, 3.4, 2.1], [21.5, -10, 2.1], [21.5, 3.4, 2.1]], piscine: [27.4, 31, -9, -1], bord: "muret", arbres: [[3, 4.9, 2.4, "cypres"], [3, 12, 2.4, "cypres"], [6.5, 4.9, 2, "cypres"], [6.5, 12, 2, "cypres"], [32, 9, 1.8, "rond"]] },
};
/** Aspect d'un bien à vendre : ce qui le distingue des autres du même type. Le terrain, l'allée et l'entrée ne changent jamais. */
export interface Variante { nom: string; trait?: Partial<Trait>; couleurs?: { murs: number; toit: number; volets: number; /** Bardage d'un chalet. */ bois?: number }; piscine?: boolean }
/** Biens à vendre, dans l'ordre où ils sont choisis : autant d'annonces que d'aspects. */
export const VARIANTES: Record<Sorte, readonly Variante[]> = {
  bourg: [
    { nom: "Maison de village", couleurs: { murs: 0xe9d0a6, toit: 0xc4744c, volets: 0x55779a } },
    { nom: "Maison haute", couleurs: { murs: 0xe3a98c, toit: 0xb06a4a, volets: 0x5f8468 }, trait: { maison: [5, 12, -7.6, -0.4], annexe: null, murs: [8.2, 0], bord: "grille", treille: [12, 15, -7, -1.4], potager: undefined, linge: undefined, arbres: [[2.4, -8, 1.3, "cypres"], [20, -4, 1.6, "rond"], [21.5, 6.5, 1.1, "olivier"]] } },
    { nom: "Longère", couleurs: { murs: 0xcbbd9f, toit: 0x8a5a44, volets: 0x3f6f8f }, trait: { maison: [5, 12, -9, 0.6], annexe: [12, 17, -9, -3.4], murs: [3.1, 2.7], bord: "bois", potager: [18.5, 24, -8.5, -1], linge: [15, 2.5, 8], arbres: [[2.2, -5, 0.9, "olivier"], [20.5, 6.5, 1.7, "rond"]] } },
  ],
  neuve: [
    { nom: "Pavillon", couleurs: { murs: 0xf4eadb, toit: 0xb8633f, volets: 0x6f8f6a } },
    { nom: "Maison contemporaine", piscine: true, couleurs: { murs: 0xf1f0ec, toit: 0x4a5058, volets: 0x3c4249 }, trait: { murs: [3.1, 2.9], plat: true, attique: [9, 15, -8, -2.4], bord: "haie", arbres: [[3.4, -7.4, 1.2, "cypres"], [3.4, -4.6, 1.2, "cypres"], [23, 7, 1.2, "rond"]] } },
  ],
  chalet: [
    { nom: "Chalet", couleurs: { murs: 0xb2a48c, toit: 0x5d4c41, volets: 0x4d6b4a } },
    { nom: "Chalet en bois", couleurs: { murs: 0x6f4a30, toit: 0x5f6f62, volets: 0xb23a2e, bois: 0x7d5232 }, trait: { faitage: "w", maison: [11, 19, -9, 2.5], bord: "grille", potager: undefined, linge: undefined, arbres: [[5, -9.5, 1.5, "sapin"], [25.5, 9.5, 1.1, "sapin"], [24, -8, 1.6, "sapin"], [26.5, -3, 1.2, "sapin"], [4.5, -4.5, 1, "sapin"]] } },
    { nom: "Grand chalet", couleurs: { murs: 0xdcd3c2, toit: 0x6b6f75, volets: 0x8f3f34, bois: 0xb07a48 }, trait: { maison: [10, 21, -10, 3], annexe: [16.6, 22.4, 4.4, 9.4], murs: [6, 2.9], bord: "muret" } },
  ],
  mas: [
    { nom: "Mas", couleurs: { murs: 0xcbbd9f, toit: 0xc4744c, volets: 0x7f9bb5 } },
    { nom: "Mas au pigeonnier", couleurs: { murs: 0xe6cfa8, toit: 0xb06a4a, volets: 0x8f4b3b }, trait: { tours: [[12, -11, 2.2, 8.4]], treille: undefined, bord: "haie", potager: [22, 29.5, -9, 0], linge: undefined, arbres: [[4.5, -9, 1.2, "olivier"], [5, -2.5, 1.2, "olivier"], [22, 8, 1, "olivier"], [26, 9, 1.1, "olivier"], [30, 5, 2, "cypres"]] } },
    { nom: "Mas blanc", piscine: true, couleurs: { murs: 0xf7f2e8, toit: 0xcb8459, volets: 0x3f7fa6 }, trait: { maison: [11, 18, -11, 2], murs: [3.2, 2.8], piscine: [23, 28, -9, -2], potager: undefined, linge: undefined, arbres: [[4.5, -9, 1.8, "cypres"], [4.5, -6.5, 1.8, "cypres"], [4.5, -4, 1.8, "cypres"], [25, 8, 1.6, "rond"], [30, 4, 1, "olivier"]] } },
  ],
  villa: [
    { nom: "Villa", couleurs: { murs: 0xe8bf95, toit: 0xb8633f, volets: 0x9db6a5 } },
    { nom: "Villa moderne", piscine: true, couleurs: { murs: 0xf6f5f1, toit: 0x5a6169, volets: 0x8a6242 }, trait: { plat: true, attique: [12, 18, -9.5, -2.5], bord: "grille", arbres: [[4, -9, 2, "cypres"], [4, -6.4, 2, "cypres"], [4, -3.8, 2, "cypres"], [28.5, 9, 1.3, "olivier"]] } },
    { nom: "Villa à tourelle", couleurs: { murs: 0xecb9a4, toit: 0x5d6b78, volets: 0xf3f1ea }, trait: { murs: [5.8, 2.9], tours: [[11, -10.5, 1.9, 7.6]], treille: [19, 22, -4, 3], bord: "muret", arbres: [[4, -4, 1.7, "rond"], [27.5, 8.5, 1.8, "rond"], [3, 11.5, 2.2, "cypres"]] } },
  ],
  bastide: [
    { nom: "Bastide", couleurs: { murs: 0xf1e3c6, toit: 0xb8633f, volets: 0x7f9bb5 } },
    { nom: "Bastide à l'orangerie", piscine: true, couleurs: { murs: 0xe9b765, toit: 0xc4744c, volets: 0x6f8f6a }, trait: { annexe: [17.6, 23.4, 5.6, 11], murs: [6.4, 3.4], bord: "grille", linge: undefined, arbres: [[3, 4.9, 1, "olivier"], [3, 12, 1, "olivier"], [7, -9, 1.2, "olivier"], [7, -4, 1.2, "olivier"], [31, 9, 1.9, "rond"], [27, 12, 1.4, "rond"]] } },
    { nom: "Bastide de pierre", piscine: false, couleurs: { murs: 0xc2b394, toit: 0x8a5a44, volets: 0x7b3a3a }, trait: { murs: [8.4, 0], faitage: "u", treille: undefined, potager: [25, 32, -10, -1], bord: "haie", linge: [24, 6, 12], arbres: [[4, 4.6, 1.5, "rond"], [4, 12, 1.5, "rond"], [6, -9, 1.7, "rond"], [31, 8, 2.3, "cypres"], [33, 8, 2.3, "cypres"]] } },
  ],
  chateau: [
    { nom: "Château", couleurs: { murs: 0xe9dfc8, toit: 0x55606e, volets: 0x7b3a3a } },
    { nom: "Château aux deux tours", piscine: true, couleurs: { murs: 0xc98a6c, toit: 0x4c5560, volets: 0xefe9dc }, trait: { murs: [8.6, 0], tours: [[12, -10, 2.5], [12, 3.4, 2.5]], bord: "grille", arbres: [[3, 4.6, 1.6, "rond"], [3, 12, 1.6, "rond"], [5, -11, 1.8, "rond"], [30, 8, 2.1, "rond"], [25, 11, 1.7, "rond"]] } },
    { nom: "Château au donjon", couleurs: { murs: 0xb9ad94, toit: 0x8a5a44, volets: 0x4d5f52 }, trait: { murs: [6.4, 0], tours: [[13, -9, 3.3, 15], [21.5, 3.4, 2, 8.2]], creneaux: true, arbres: [[3, 4.9, 2.6, "cypres"], [3, 12, 2.6, "cypres"], [6, -1, 1.2, "olivier"], [30, 8, 1.3, "olivier"], [26, 11, 1.3, "olivier"]] } },
  ],
};
const DESSINS = new Map<string, Trait>();
export const varianteDe = (q: Pick<Maison, "sorte" | "vente">): Variante | null => (q.vente === undefined ? null : VARIANTES[q.sorte][q.vente] ?? null);
/** Dessin d'une maison, aspect propre compris si elle est à vendre. */
export function traitDe(q: Pick<Maison, "sorte" | "vente">): Trait {
  const v = varianteDe(q)?.trait; if (!v) return TRAITS[q.sorte];
  const k = `${q.sorte}${q.vente}`; let t = DESSINS.get(k); if (!t) DESSINS.set(k, (t = { ...TRAITS[q.sorte], ...v })); return t;
}
const E = 0.35;
/** Plan d'un dessin : obstacles, voiture dans l'allée, gens du jardin. `sansPiscine` : le terrain n'en a pas. */
function planDe(t: Trait, sansPiscine: boolean, voiture: number): Plan {
  const [fond, a0, a1] = t.allee, { P, w, maison: M, annexe: A } = t, B = t.bord === "haie" ? "une haie" : t.bord === "muret" ? "un muret" : "une clôture", pis = sansPiscine ? undefined : t.piscine;
  const boites: [Rect, string][] = [[M, "un bâtiment"], ...(A ? [[A, "un bâtiment"] as [Rect, string]] : []), ...(t.tours ?? []).map(([u, v, q]): [Rect, string] => [[u - q * 0.89, u + q * 0.89, v - q * 0.89, v + q * 0.89], "un bâtiment"]),
    [[0, E, -w, a0 - 0.4], B], [[0, E, a1 + 0.4, w], B], [[0, P, -w, -w + E], B], [[0, P, w - E, w], B], [[P - E, P, -w, w], B]];
  if (pis) boites.push([[pis[0] - 1.6, pis[1] + 1.6, pis[2] - 1.6, pis[3] + 1.6], "une clôture"]);
  const g = (M[0] + E) / 2, gens: Plan["gens"] = [
    { pts: [[g, a0 - 1.6], [g, Math.max(-w + 2, M[2] + 1)]] },
    t.potager ? { pts: [[t.potager[0] - 0.7, t.potager[2] + 0.5], [t.potager[0] - 0.7, t.potager[3] - 0.5]] } : { pts: [[M[1] + 4.2, w - 3]], pose: "telephone", vers: 0 },
    { pts: [[P - 2.6, w - 2.6], [P - 6, w - 3], [P - 3, w - 5.5]], enfant: true },
  ];
  return { P, w0: -w, w1: w, acces: (a0 + a1) / 2, entree: (a0 + a1) / 2, sols: [[[0, fond, a0, a1], "gravier"]], boites, parcs: [], autos: voiture ? [[Math.min(fond - 2.6, 9), (a0 + a1) / 2, voiture > 1 ? 180 : 0, "auto"]] : [], gens, pente: 0.13 };
}
const PLANS = new Map<string, Plan>();
const planCommun = (s: Sorte, sansPiscine: boolean, voiture: number) => { const k = `${s}${sansPiscine}${voiture}`; let p = PLANS.get(k); if (!p) PLANS.set(k, (p = planDe(TRAITS[s], sansPiscine, voiture))); return p; };

export interface Maison { x: number; z: number; r: number; fond: Fond; sorte: Sorte; graine: number; piscine: boolean; hameau: string | null; /** À vendre : rang de son aspect dans `VARIANTES`. */ vente?: number; biome?: Biome; /** Par où l'on arrive. */ acces: "route" | "chemin" | "impasse" }
export interface Hameau { nom: string; route: string; s0: number; s1: number; x: number; z: number; maisons: Maison[]; neuf: boolean }
export interface Habitations { /** Fermes en retrait de la route. */ fermes: Ferme[]; liens: number; maisons: Maison[]; hameaux: Hameau[]; reseau: Reseau; /** Maisons d'origine et leur chemin (null : la route passe devant). */ anciennes: { x: number; z: number; chemin: Chemin | null }[] }

const NOMS = ["Les Oliviers", "La Bergerie", "Les Restanques", "Font-Claire", "Le Pigeonnier", "Les Amandiers", "La Garrigue", "Les Micocouliers", "Le Vallon Bleu", "Les Cigales", "La Treille", "Le Plan des Figues", "Les Lavandes", "Le Four à Chaux", "La Source"];
const NOMS_HAUTS = ["Les Mélèzes", "Le Praz d'en Haut", "Les Chalets du Vent", "La Combe Froide", "Le Creux des Marmottes"];
const NOMS_NEUFS = ["Clos des Tamaris", "Clos des Genêts"];
const SORTES: Partial<Record<Biome, readonly Sorte[]>> = { plaine: ["mas", "villa", "bastide", "mas"], cote: ["villa", "bastide", "mas", "villa"], foret: ["mas", "villa", "chalet"], canyon: ["mas", "bastide"], montagne: ["chalet"] };

/** Ce que `campagne.ts` prête au placement. */
export interface Terrain {
  h: () => number; pluie: () => boolean; facette: (x: number, z: number) => number;
  libre: (l: Repere, x0: number, x1: number, z0: number, z1: number, pente: number, creux: number, recul: number) => boolean;
  /** Essai jugé sur le terrain : relu s'il est rangé d'avance. */ verdict: (f: () => boolean) => boolean; /** Ordre de passage, de même. */ ordonner: (f: () => number[]) => readonly number[];
  ranger: (o: { x: number; z: number; r: number }) => void;
  /** Fermes du bord de route. */ fermes: readonly Ferme[];
  /** Terrains déjà pris, en rectangles, et équipements, en ronds. */
  pris: readonly { l: Repere; rect: Rect }[]; ronds: readonly { x: number; z: number; r: number }[];
}

export function placerHabitations(carte: Carte, d: DonneesMonde, T: Terrain): Habitations {
  const { h } = T, R = new Reseau(carte, d, T.facette), maisons: Maison[] = [], hameaux: Hameau[] = [], fermes: Ferme[] = [], anciennes: Habitations["anciennes"] = [];
  // Recherches rangées d'avance pour l'île fournie
  if (MONDES_PRETS.some((m) => m.id === d.id && m.graine === d.graine)) R.utiliser(CHEMINS_POSES[d.id] ?? null);
  for (const p of T.pris) R.occuper(p); for (const o of T.ronds) R.occuperRond(o); for (const a of d.arbres ?? []) R.occuperRond({ x: a.x, z: a.z, r: 0.6 });
  const reperes = d.batiments.map((b) => ({ x: b.x, z: b.z, cap: b.cap })); d.batiments.forEach((b, i) => R.occuper({ l: reperes[i], rect: [-b.largeur / 2, b.largeur / 2, -b.profondeur / 2, b.profondeur / 2] }));

  // ===== Maisons d'origine : un chemin dès que la route ne passe pas devant la porte =====
  const loin = () => d.batiments.filter((b) => (b.style === "maison" && b.ilot === undefined) || b.style === "refuge" || b.style === "phare").map((b) => ({ b, e: carte.bordRoute!(b.x, b.z) - Math.min(b.largeur, b.profondeur) / 2 }));
  // Négatif : la route passe devant la porte
  for (const k of T.ordonner(() => loin().sort((p, q) => p.e - q.e || p.b.x - q.b.x).map(({ b, e }) => (e < 7.5 ? -1 : 1) * (d.batiments.indexOf(b) + 1)))) {
    const b = d.batiments[Math.abs(k) - 1]; if (k < 0) { anciennes.push({ x: b.x, z: b.z, chemin: null }); continue; }
    const s = Math.sin(b.cap), c = Math.cos(b.cap), a = b.largeur / 2, p = b.profondeur / 2, porte = (u: number, w: number, nu: number, nw: number) => ({ x: b.x + c * u - s * w, z: b.z + s * u + c * w, nx: c * nu - s * nw, nz: s * nu + c * nw });
    const portes = [porte(a, 0, 1, 0), porte(-a, 0, -1, 0), porte(0, p, 0, 1), porte(0, -p, 0, -1)], chemin = R.tracer(portes, 900) ?? R.direct(portes); anciennes.push({ x: b.x, z: b.z, chemin });
  }

  // ===== Outils communs =====
  const avant = d.routesAnciennes ?? d.routes, routes = avant.filter((r) => r.niveau === 0 && !r.sensUnique && !r.terrePlein && !r.bretelle && !r.agglo && r.voies < 4 && r.surface === "bitume" && !r.id.startsWith("circuit-") && r.points[r.points.length - 1].s > 420), cumul: number[] = []; let total = 0;
  for (const r of routes) cumul.push((total += r.points[r.points.length - 1].s));
  const auBord = (): { r: TronconRoute; i: number; p: PointRoute; c: 1 | -1 } => { const q = h() * total, c = h() < 0.5 ? -1 : 1, k = Math.max(0, cumul.findIndex((s) => s >= q)), r = routes[k], P = r.points; return { r, c, i: Math.min(P.length - 1, Math.round(((q - (k ? cumul[k - 1] : 0)) / P[P.length - 1].s) * (P.length - 1))), get p() { return P[this.i]; } }; };
  const repere = (r: TronconRoute, i: number, c: number): Repere => { const p = r.points[i], nx = -p.tz * c, nz = p.tx * c, sur = (c > 0 ? r.surLargeurD : r.surLargeurG)?.[i] ?? 0, e = r.largeur / 2 + sur; return { x: p.x + nx * e, z: p.z + nz * e, cap: Math.atan2(nz, nx) }; };
  /** Maison au repère `l`, terrain à `x0` de lui ; null si la place est prise. */
  const batir = (l: Repere, x0: number, sorte: Sorte, acces: Maison["acces"], hameau: string | null, recul: number, serre = 0): Maison | null => {
    const g = Math.floor(h() * 1e9), m = h() < 0.5 ? 1 : -1, bassin = h(), auto = h(), t = TRAITS[sorte], piscine = !!t.piscine && bassin < 0.4;
    const plan = planCommun(sorte, !piscine, auto < 0.3 ? 0 : auto < 0.75 ? 1 : 2), c = mondeDe(l, x0 + t.P / 2, 0); if (!T.libre(l, x0, x0 + t.P, -t.w - serre, t.w + serre, plan.pente!, 3.4, recul) || R.traverse({ l, rect: [x0, x0 + t.P, -t.w, t.w] })) return null;
    const B = d.lireBiome(c.x, c.z); if (!SORTES[B] || (B === "montagne") !== (sorte === "chalet" && B !== "foret")) return null;
    const large = acces === "chemin" ? 0 : 3.2, zA = m * plan.acces;
    if (acces === "route" && !T.verdict(() => [0.8, 3, x0].every((x) => { const p = mondeDe(l, x, zA); return libreDeSolide(carte.autour(p.x, p.z), p.x, p.z, 2); }))) return null;
    const r = Math.hypot(t.P, 2 * t.w) / 2, fond: Fond = { l: { id: "", nom: "", zone: "", genre: "quartier", bord: 0, ...l } as Fond["l"], plan, x0, z0: 0, m, zA, large, xRoute: 0.05, passage: null, facade: null, etals: [], cx: c.x, cz: c.z, r };
    return { x: c.x, z: c.z, r, fond, sorte, graine: g, piscine, hameau, acces };
  };
  const retenir = (q: Maison) => { maisons.push(q); T.ranger({ x: q.x, z: q.z, r: q.r - 5 }); R.occuper({ l: q.fond.l, rect: [q.fond.x0, q.fond.x0 + q.fond.plan!.P, q.fond.plan!.w0, q.fond.plan!.w1] }); };
  const loinDe = (x: number, z: number, m: number) => maisons.every((q) => Math.hypot(q.x - x, q.z - z) > m) && hameaux.every((q) => Math.hypot(q.x - x, q.z - z) > m + 120);
  const ampleur = total / 1000;

  // ===== Hameaux : 4 à 12 maisons de part et d'autre d'une route =====
  const panneauxRoute = new Map<string, { x: number; z: number }[]>(); for (const [x, z, route] of RAPPELS_CAMPAGNE) { const l = panneauxRoute.get(route); if (l) l.push({ x, z }); else panneauxRoute.set(route, [{ x, z }]); }
  const viseHameaux = Math.min(NOMS.length, Math.round(ampleur / 17)); let nHaut = 0, nBas = 0;
  for (let essai = 0; essai < viseHameaux * 60 && hameaux.length < viseHameaux; essai++) {
    const { r, i, p } = auBord(), but = 4 + Math.floor(h() * 9), L = r.points[r.points.length - 1].s, B = d.lireBiome(p.x, p.z), S = SORTES[B]; if (!S || p.s < 190 || L - p.s < 190) continue;
    const haut = B === "montagne", nom = haut ? NOMS_HAUTS[nHaut] : NOMS[nBas]; if (!nom || !hameaux.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > 1500) || d.batiments.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < 260)) continue;
    const pas = L / (r.points.length - 1), lot: { q: Maison; s: number }[] = [];
    // On remonte la route, chaque côté à son rythme ; un terrain refusé décale le suivant de quelques mètres
    const prov: Maison[] = [];
    for (const c of [1, -1]) for (let s = p.s - 110 + h() * 14; s < p.s + 115 && prov.length < but;) {
      const sorte: Sorte = haut ? "chalet" : h() < 0.62 ? "bourg" : S[Math.floor(h() * S.length)], t = TRAITS[sorte], k = Math.max(2, Math.min(r.points.length - 3, Math.round((s + t.w) / pas)));
      if (Math.abs(r.points[k].courbure) > 0.006 || s < 60 || L - s < 60) { s += 8; continue; }
      const q = batir(repere(r, k, c), 4.6, sorte, "route", nom, 3.9);
      if (!q || prov.some((o) => coupe(o, q))) { s += 7; continue; }
      prov.push(q); lot.push({ q, s: r.points[k].s }); s = r.points[k].s + t.w + 2 + h() * 9;
    }
    if (prov.length < 4) continue;
    const s0 = Math.min(...lot.map((o) => o.s - o.q.fond.plan!.w1)) - 28, s1 = Math.max(...lot.map((o) => o.s + o.q.fond.plan!.w1)) + 28; if (s0 < 40 || L - s1 < 40) continue;
    // Un rappel de limitation déjà planté là contredirait l'entrée du hameau
    if ((panneauxRoute.get(r.id) ?? []).some((q) => { let s = 0, e = 1e9; for (const o of r.points) { const D = Math.hypot(o.x - q.x, o.z - q.z); if (D < e) { e = D; s = o.s; } } return s > s0 - 30 && s < s1 + 30; })) continue;
    for (const q of prov) retenir(q); if (haut) nHaut++; else nBas++; hameaux.push({ nom, route: r.id, s0, s1, x: p.x, z: p.z, maisons: prov, neuf: false });
  }

  // ===== Lotissements : une impasse goudronnée en lisière de bourg =====
  const portes: { r: TronconRoute; debut: boolean }[] = []; for (const r of routes) for (const debut of [true, false]) { const n = debut ? r.noeudDepart : r.noeudArrivee; if (d.routes.some((q) => q.agglo && q !== r && (q.noeudDepart === n || q.noeudArrivee === n))) portes.push({ r, debut }); }
  let neufs = 0;
  for (let essai = 0; essai < 500 && neufs < 2 && portes.length; essai++) {
    const { r, debut } = portes[Math.floor(h() * portes.length)], e = 70 + h() * 330, c = h() < 0.5 ? 1 : -1, L = r.points[r.points.length - 1].s, s = debut ? e : L - e, i = Math.round((s / L) * (r.points.length - 1)); if (e > L - 60) continue;
    const l = repere(r, i, c), LONG = 104, m = mondeDe(l, LONG / 2, 0); if (hameaux.some((q) => Math.hypot(q.x - m.x, q.z - m.z) < 900) || Math.abs(r.points[i].courbure) > 0.004 || !T.libre(l, 9, LONG + 6, -33, 33, 0.09, 7, 6)) continue;
    if (!T.verdict(() => [0.8, 4, 9].every((x) => { const p = mondeDe(l, x, 0); return libreDeSolide(carte.autour(p.x, p.z), p.x, p.z, 4); }))) continue;
    const nom = NOMS_NEUFS[neufs], prov: Maison[] = [];
    for (const cote of [1, -1]) for (let u = 9 + TRAITS.neuve.w; u + TRAITS.neuve.w < LONG; u += 2 * TRAITS.neuve.w + 0.6) { const o = mondeDe(l, u, cote * 2.75), q = batir({ x: o.x, z: o.z, cap: l.cap + (cote * Math.PI) / 2 }, 1.8, "neuve", "impasse", nom, 5); if (q) prov.push(q); }
    if (prov.length < 6) continue;
    for (const q of prov) retenir(q); neufs++;
    // Du rond-point de retournement jusqu'à la route
    const n = 42, axe = Array.from({ length: n + 1 }, (_, k) => mondeDe(l, 0.05 + ((LONG - 4) * (n - k)) / n, 0)); R.garder(axe, "bitume", "route", r.id, true, 2.75, (s) => (s < 11 ? 3.4 * Math.sqrt(Math.max(0, 1 - ((s - 5.5) / 5.5) ** 2)) : 0));
    hameaux.push({ nom, route: r.id, s0: 0, s1: 0, x: m.x, z: m.z, maisons: prov, neuf: true });
  }

  // ===== Maisons seules et fermes en retrait, au bout d'un chemin =====
  const viseSeules = Math.round(ampleur / 3.2), seules: Maison[] = [];
  for (let essai = 0; essai < viseSeules * 30 && seules.length < viseSeules; essai++) {
    const { r, i, c } = auBord(), e = 34 + h() * h() * 150, tour = (h() - 0.5) * 1.3, k = h(), l0 = repere(r, i, c), o = mondeDe(l0, e, 0), S = SORTES[d.lireBiome(o.x, o.z)]; if (!S || !loinDe(o.x, o.z, 190)) continue;
    const q = batir({ x: o.x, z: o.z, cap: l0.cap + tour }, 0, S[Math.floor(k * S.length)], "chemin", null, 14, 1); if (!q) continue;
    const p = q.fond.plan!, z = q.fond.m * p.acces, s = mondeDe(q.fond.l, 0, z), v = mondeDe(q.fond.l, -1, z); const pris = { l: q.fond.l, rect: [0, p.P, p.w0, p.w1] as Rect }; R.occuper(pris);
    if (!R.tracer([{ x: s.x, z: s.z, nx: v.x - s.x, nz: v.z - s.z }], 420)) { R.oublier(pris); continue; }
    maisons.push(q); seules.push(q); T.ranger({ x: q.x, z: q.z, r: q.r - 5 });
  }
  const viseFermes = Math.round(ampleur / 16), P = PLAN_FERME;
  for (let essai = 0; essai < viseFermes * 60 && fermes.length < viseFermes; essai++) {
    const { r, i, c } = auBord(), e = 45 + h() * 150, tour = (h() - 0.5) * 0.9, m = h() < 0.5 ? 1 : -1, g = Math.floor(h() * 1e9), st = h(), l0 = repere(r, i, c), o = mondeDe(l0, e, 0), B = d.lireBiome(o.x, o.z), l = { ...o, cap: l0.cap + tour };
    if (B !== "plaine" && B !== "foret" && B !== "cote" && B !== "montagne") continue;
    const q = mondeDe(l, P.P / 2, 0); if (!loinDe(q.x, q.z, 200) || T.fermes.some((f) => Math.hypot(f.x - q.x, f.z - q.z) < 380) || fermes.some((f) => Math.hypot(f.x - q.x, f.z - q.z) < 900) || !T.libre(l, 0, P.P, P.w0, P.w1, P.pente!, 3.6, 14) || R.traverse({ l, rect: [0, P.P, P.w0, P.w1] })) continue;
    const pris = { l, rect: [0, P.P, P.w0, P.w1] as Rect }, v = mondeDe(l, -1, 0); R.occuper(pris); if (!R.tracer([{ x: l.x, z: l.z, nx: v.x - l.x, nz: v.z - l.z }], 520)) { R.oublier(pris); continue; }
    const ray = Math.hypot(P.P, P.w1 - P.w0) / 2, fond: Fond = { l: { id: "", nom: "", zone: "", genre: "quartier", bord: 0, ...l } as Fond["l"], plan: P, x0: 0, z0: 0, m, zA: 0, large: 0, xRoute: 0.05, passage: null, facade: null, etals: [], cx: q.x, cz: q.z, r: ray };
    fermes.push({ fond, style: B === "montagne" ? "chalet" : B === "cote" || st < 0.6 ? "pierre" : "bois", graine: g, x: q.x, z: q.z, r: ray }); T.ranger({ x: q.x, z: q.z, r: ray - 4 });
  }
  // Quelques chemins d'une habitation à l'autre
  const bouts = [...seules.map((q) => ({ x: q.x, z: q.z, l: q.fond.l, w: q.fond.m * q.fond.plan!.acces })), ...fermes.map((f) => ({ x: f.x, z: f.z, l: f.fond.l, w: 0 }))];
  let liens = 0; const vise = Math.round(ampleur / 18);
  for (const a of bouts) {
    if (liens >= vise) break; const sa = mondeDe(a.l, 0, a.w), v = mondeDe(a.l, -1, a.w);
    for (const b of bouts.filter((q) => q !== a && Math.hypot(q.x - a.x, q.z - a.z) < 650).sort((p, q) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z)).slice(0, 2)) if (R.tracer([{ x: sa.x, z: sa.z, nx: v.x - sa.x, nz: v.z - sa.z }], 1500, mondeDe(b.l, 0, b.w))) { liens++; break; }
  }
  // Le château : la bastide seule la plus haut perchée. Terrain, entrée et chemin ne changent pas
  const perchees = maisons.filter((q) => q.sorte === "bastide" && q.acces === "chemin" && !q.hameau);
  if (perchees.length > 2) { const q = perchees.reduce((a, b) => (carte.hauteurSol(b.x, b.z) > carte.hauteurSol(a.x, a.z) ? b : a)); q.sorte = "chateau"; q.fond = { ...q.fond, plan: planCommun("chateau", !q.piscine, q.fond.plan!.autos?.length ? 1 : 0) }; }
  mettreEnVente(carte, d, maisons);
  return { fermes, liens, maisons, hameaux, reseau: R, anciennes };
}
/** Biens à vendre depuis la première version : leur choix ne change pas, une partie peut les avoir achetés. */
const ANCIENS: readonly (readonly [Sorte, number])[] = [["bourg", 3], ["neuve", 1], ["chalet", 2], ["mas", 2], ["villa", 2], ["bastide", 1], ["chateau", 1]];
/** Écart minimal (m) entre un bien ajouté et tous les autres. */
export const ECART_BIENS = 1500;
/** Région d'un point, sans le quartier : « Grand Sud — Coteaux » reste le Grand Sud. */
export const regionDe = (carte: Carte, x: number, z: number) => carte.zoneEn(x, z).split(" — ")[0];
/** Choisit les biens à vendre : les anciens, puis, du type le plus rare au plus courant, la maison la plus loin de toutes les annonces, une région encore vide passant d'abord. */
function mettreEnVente(carte: Carte, d: DonneesMonde, maisons: readonly Maison[]) {
  const pris: Maison[] = [], loin = (m: Maison) => Math.min(9000, ...pris.map((q) => Math.hypot(q.x - m.x, q.z - m.z))), nombre = (s: Sorte) => pris.filter((q) => q.sorte === s).length;
  const mieux = (l: Maison[], note: (m: Maison) => number) => l.filter((q) => !pris.includes(q)).reduce<Maison | null>((a, b) => (a && note(a) >= note(b) ? a : b), null);
  const cher = (s: Sorte) => s === "villa" || s === "bastide" || s === "chateau";
  for (const [sorte, n] of ANCIENS) for (let i = 0; i < n; i++) { const m = mieux(maisons.filter((q) => q.sorte === sorte), (q) => loin(q) + (q.piscine && cher(sorte) ? 1500 : 0) - (q.fond.plan!.autos?.length ? 6000 : 0) + (q.graine % 1000) / 1000); if (m) { m.vente = i; pris.push(m); } }
  const vues = new Set(pris.map((q) => regionDe(carte, q.x, q.z)));
  for (const sorte of ["chalet", "neuve", "chateau", "bastide", "villa", "mas", "bourg"] as const) while (nombre(sorte) < VARIANTES[sorte].length) {
    // Un château ajouté prend, comme le premier, la place d'une bastide seule au bout de son chemin
    const l = maisons.filter((q) => (sorte === "chateau" ? q.sorte === "bastide" && q.acces === "chemin" && !q.hameau : q.sorte === sorte) && loin(q) > ECART_BIENS), m = mieux(l, (q) => loin(q) + (vues.has(regionDe(carte, q.x, q.z)) ? 0 : 3000) + (q.graine % 1000) / 1000); if (!m) break;
    m.vente = nombre(sorte); m.sorte = sorte; pris.push(m); vues.add(regionDe(carte, m.x, m.z));
  }
  // Chacun prend son aspect ; personne n'est garé dans l'allée d'une maison à vendre
  for (const m of pris) { const t = traitDe(m); m.biome = d.lireBiome(m.x, m.z); m.piscine = !!t.piscine && (varianteDe(m)!.piscine ?? m.piscine); m.fond = { ...m.fond, plan: planDe(t, !m.piscine, 0) }; }
}
/** Deux terrains se touchent. */
function coupe(a: Maison, b: Maison) {
  const coins = (q: Maison) => { const p = q.fond.plan!; return [0, 0.5, 1].flatMap((i) => [0, 0.5, 1].map((j) => mondeDe(q.fond.l, q.fond.x0 + p.P * i, p.w0 + (p.w1 - p.w0) * j))); };
  const dans = (q: Maison, x: number, z: number) => { const s = Math.sin(q.fond.l.cap), c = Math.cos(q.fond.l.cap), dx = x - q.fond.l.x, dz = z - q.fond.l.z, u = c * dx + s * dz - q.fond.x0, w = c * dz - s * dx, p = q.fond.plan!; return u > -1 && u < p.P + 1 && w > p.w0 - 1 && w < p.w1 + 1; };
  return coins(a).some((p) => dans(b, p.x, p.z)) || coins(b).some((p) => dans(a, p.x, p.z));
}

/** Entrées et sorties de hameau : plaques, limite à 50 entre elles (`limiteEn`), et panneaux solides comme les autres. */
export function avecHameaux(carte: Carte, d: DonneesMonde, hameaux: readonly Hameau[]): Carte {
  for (const r of d.routes) if (r.hameaux) r.hameaux = undefined;
  if (!carte.decor) return carte;
  const panneaux = [...carte.decor.panneaux], neufs = new Map<string, Obstacle[]>(), cle = (x: number, z: number) => `${Math.floor(x / 64)},${Math.floor(z / 64)}`;
  for (const q of hameaux) {
    if (q.neuf) continue; const r = d.routes.find((o) => o.id === q.route)!, P = r.points, L = P[P.length - 1].s;
    // Tiré sur la route d'avant : ses abscisses suivent celle d'aujourd'hui
    const A = d.routesAnciennes?.find((o) => o.id === q.route)?.points; if (A && A !== P) for (const k of ["s0", "s1"] as const) { const i = A.reduce((m, p, j) => (Math.abs(p.s - q[k]) < Math.abs(A[m].s - q[k]) ? j : m), 0); q[k] += P[i].s - A[i].s; }
    (r.hameaux ??= []).push({ nom: q.nom, s0: q.s0, s1: q.s1 });
    const planter = (s: number, c: 1 | -1, vers: 1 | -1, p: Omit<(typeof panneaux)[number], "x" | "y" | "z" | "cap">) => {
      // On s'éloigne du hameau jusqu'à une place libre
      for (let e = 0; e < 100; e += 5) {
        const o = P[Math.max(0, Math.min(P.length - 1, Math.round(((s + vers * e) / L) * (P.length - 1))))], sur = (c > 0 ? r.surLargeurD : r.surLargeurG)?.[P.indexOf(o)] ?? 0, lat = (r.largeur / 2 + sur + 2.6) * c, x = o.x - o.tz * lat, z = o.z + o.tx * lat;
        if (!libreDeSolide(carte.autour(x, z), x, z, 1.6) || carte.bordRoute!(x, z) < 1.4 || panneaux.some((k) => Math.hypot(k.x - x, k.z - z) < 4)) continue;
        // Une grande plaque ne se cache pas derrière un autre panneau, ni ne le cache
        const vers_ = Math.atan2(o.tx, -o.tz) + (c > 0 ? 0 : Math.PI);
        if (panneaux.some((k) => (k.type === "D" || p.type === "D") && Math.cos(k.cap - vers_) > 0.8 && Math.hypot(k.x - x, k.z - z) < 30)) continue;
        const i = panneaux.length, cap = Math.atan2(o.tx, -o.tz) + (c > 0 ? 0 : Math.PI); panneaux.push({ x, y: carte.hauteurSol(x, z), z, cap, route: r.id, ...p });
        const m = p.type === "D" ? [-1, 1] : [0]; for (const k of m) { const ob: Obstacle = { x: x + Math.cos(cap) * ecartMats(p.fond) * k, z: z + Math.sin(cap) * ecartMats(p.fond) * k, r: p.type === "D" ? 0.09 : 0.07, nom: "un panneau", casse: { energie: p.type === "D" ? 12000 : 6000, masse: p.type === "D" ? 60 : 25, hauteur: 2.6 }, mobilier: { famille: "panneau", i } }; const t = cle(ob.x, ob.z), l = neufs.get(t); if (l) l.push(ob); else neufs.set(t, [ob]); }
        return;
      }
    };
    const loi = limiteLegale(r)!;
    for (const [s, vers] of [[q.s0, -1], [q.s1, 1]] as const) {
      planter(s, vers > 0 ? -1 : 1, vers, { type: "D", lignes: [q.nom], fond: "agglo" }); planter(s, vers, vers, { type: "D", lignes: [q.nom], fond: "finAgglo" });
      // Le 80 revient de lui-même à la sortie ; toute autre limite se réaffiche
      if (loi !== 80) planter(s + vers * 30, vers, vers, { type: "B14", valeur: loi });
    }
  }
  if (!neufs.size) return carte;
  return { ...carte, decor: { ...carte.decor, panneaux }, autour: (x, z) => {
    const l = carte.autour(x, z), i = Math.floor(x / 64), j = Math.floor(z / 64); let r = l;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of neufs.get(`${i + a},${j + b}`) ?? []) if (o.forme !== "segment" && Math.hypot(o.x - x, o.z - z) < 10) { if (r === l) r = [...l]; r.push(o); }
    return r;
  } };
}
