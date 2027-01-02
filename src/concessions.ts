// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Concessions : une par marque ayant assez de modèles, multimarques pour les autres, voitures et motos séparées.
 * Données pures : le placement est dans `carte/implantations.ts`, le bâtiment dans `modeleConcession.ts`, l'achat dans `showroom.ts`.
 */
import type { Obstacle } from "./chocs.ts";
import { facteurAge, prixAuKm, kmAuRang, reperesDe, tirerAnnee } from "./courbeCote.ts";
import { carnetOccasion, type Carnet, LISTE_ELECS } from "./usure.ts";
import { ENSEIGNES, MARQUES, type Enseigne } from "./marques.ts";
import type { FicheMoto } from "./motos.ts";
import type { FicheVoiture } from "./voitures.ts";

export type GenreConcession = "voiture" | "moto";
/** Silhouette du bâtiment : boîte de verre, toit en aile, grand portique, sheds d'atelier. */
export type StyleConcession = "boite" | "aile" | "portique" | "sheds";
export interface Vendeur { id: string; nom: string; genre: GenreConcession; marques: readonly string[]; couleur: number; accent: number; style: StyleConcession; police: string }
export interface Concession extends Vendeur {
  /** Milieu de l'aire d'arrêt. Cap comme les garages : avant = (sin, -cos), droite = (cos, sin), le bâtiment est à droite. */
  x: number; z: number; cap: number;
  /** Route qui la dessert. */
  lieu: string;
}

const DROITE = "system-ui, sans-serif", SERIF = "Georgia, serif";
type Allure = [couleur: number, accent: number, style: StyleConcession, police: string];
/** Couleurs de façade, inventées comme les marques. */
const ALLURES: Record<string, Allure> = {
  "voiture:Varnholt": [0x24506e, 0x9fd3e6, "boite", `600 % ${DROITE}`],
  "voiture:Arnfeld": [0x33373d, 0xe0793a, "aile", `800 % ${DROITE}`],
  "voiture:Brennwald": [0x274a43, 0xd6c27a, "portique", `800 % ${DROITE}`],
  "voiture:Markstein": [0x23262c, 0xb9c4cf, "boite", `500 % ${SERIF}`],
  "voiture:Pontvallier": [0x2f4a86, 0xf0e6cf, "aile", `800 % ${DROITE}`],
  "voiture:Rochevert": [0x23603f, 0xe9efd8, "boite", `700 % ${DROITE}`],
  "voiture:Cévenole": [0x4b6a34, 0xe3c79a, "aile", `700 % ${DROITE}`],
  "voiture:Arvenne": [0x1d3f73, 0xe6ebf2, "aile", `italic 800 % ${DROITE}`],
  "voiture:Ashdown": [0x153c2e, 0xd9c79e, "portique", `italic 700 % ${SERIF}`],
  "voiture:Fioravalle": [0x7d1f2d, 0xf1d9a7, "portique", `italic 700 % ${SERIF}`],
  "voiture:Leonazzi": [0x5b6b1f, 0xf2ead2, "aile", `italic 800 % ${DROITE}`],
  "voiture:Tsukimori": [0x5a3a6e, 0xf3c6cf, "boite", `800 % ${DROITE}`],
  "voiture:Harukaze": [0x2c7a72, 0xf7f3e6, "aile", `800 % ${DROITE}`],
  "voiture:Nagihara": [0x3a4f63, 0xffb45e, "sheds", `800 % ${DROITE}`],
  "voiture:Fairbrook": [0x6b4a2b, 0xf0d9a8, "sheds", `800 % ${SERIF}`],
  "voiture:Tamarack": [0xd9dee2, 0x2c8f6b, "boite", `500 % ${DROITE}`],
  "voiture:Larkmoor": [0x18422b, 0xefd044, "aile", `italic 800 % ${DROITE}`],
  "voiture:Jevington": [0x3d1f2b, 0xd8c9a3, "portique", `600 % ${SERIF}`],
  "voiture:Vintersund": [0x1f3f66, 0xe8f3fb, "boite", `600 % ${DROITE}`],
  "voiture:Cierzo": [0x2a2e33, 0xc8894f, "portique", `700 % ${DROITE}`],
  "moto:Yukimori": [0x2b5b8f, 0xdff0fa, "aile", `italic 800 % ${DROITE}`],
  "moto:Harukaze": [0x9a3a2e, 0xf7ead2, "boite", `800 % ${DROITE}`],
  "moto:Kazahiro": [0x4d5560, 0xd3e26a, "sheds", `italic 800 % ${DROITE}`],
  "moto:Shiranami": [0x276a77, 0xf6d06f, "boite", `800 % ${DROITE}`],
  "moto:Domenara": [0x8f2338, 0xf4efe6, "portique", `italic 700 % ${SERIF}`],
  "moto:Thornbury": [0x3b4a34, 0xe7d8ae, "sheds", `600 % ${SERIF}`],
  "moto:Brennwald": [0x3e4650, 0x9ad0c2, "portique", `800 % ${DROITE}`],
  "moto:Karwendel": [0x22252a, 0xf3761f, "aile", `800 % ${DROITE}`],
  "moto:Hawkridge": [0x2a2523, 0xe08a3a, "sheds", `800 % ${SERIF}`],
};
const STYLES: StyleConcession[] = ["boite", "aile", "portique", "sheds"];

const simple = (s: string) => s.normalize("NFD").replace(/[^\p{L}\d]+/gu, "").toLowerCase();
/** Nombre de modèles à partir duquel une marque a sa propre concession. */
export const SEUIL_MARQUE = 3;
/**
 * Vendeurs d'un monde selon sa longueur de routes : les petites îles se contentent des réseaux multimarques, les plus grandes
 * accueillent une concession par marque importante. Toute marque du catalogue est vendue quelque part.
 */
export function vendeursPour(km: number, fiches: Record<GenreConcession, readonly { marque?: string }[]>): Vendeur[] {
  const out: Vendeur[] = [], seuil = km >= 130 ? SEUIL_MARQUE : Infinity;
  for (const genre of ["voiture", "moto"] as const) {
    const reste = new Map<Enseigne, string[]>();
    for (const m of MARQUES[genre]) {
      const n = fiches[genre].filter((f) => f.marque === m.nom).length; if (!n) continue;
      if (n < seuil) { reste.set(m.enseigne, [...(reste.get(m.enseigne) ?? []), m.nom]); continue; }
      const [couleur, accent, style, police] = ALLURES[`${genre}:${m.nom}`] ?? [ENSEIGNES[m.enseigne].couleur, 0xf4efe6, STYLES[m.nom.length % 4], `800 % ${DROITE}`];
      out.push({ id: `conc-${genre}-${simple(m.nom)}`, nom: `${m.nom} ${genre === "moto" ? "Motos" : "Automobiles"}`, genre, marques: [m.nom], couleur, accent, style, police });
    }
    for (const [e, marques] of reste) {
      const E = ENSEIGNES[e], clair = (E.couleur >> 16) + ((E.couleur >> 8) & 255) + (E.couleur & 255) > 480;
      out.push({ id: `conc-${genre}-${simple(e)}`, nom: E.nom, genre, marques, couleur: E.couleur, accent: clair ? 0xb3283a : 0xf4efe6, style: "sheds", police: `800 % ${DROITE}` });
    }
  }
  return out;
}

/** Succursales des terres lointaines : un vendeur sur trois, les réseaux multimarques d'abord, pour ne pas traverser toute la carte. */
export function succursales(vendeurs: readonly Vendeur[]): Vendeur[] {
  return (["voiture", "moto"] as const).flatMap((g) => {
    const l = vendeurs.filter((v) => v.genre === g).sort((a, b) => b.marques.length - a.marques.length);
    return l.slice(0, Math.ceil(l.length / 3)).map((v) => ({ ...v, id: `${v.id}-2`, nom: `${v.nom} II` }));
  });
}

/** Parcelle : façade `plat` le long de la route, `biseau` d'entrée de chaque côté, `profondeur` revêtue, `axe` de la rive à l'aire d'arrêt. */
export const PARCELLE = {
  voiture: { plat: 46, biseau: 7, profondeur: 31, axe: 11, bati: { x0: 10.4, x1: 19.4, demi: 14, h: 5.8 }, podium: { x: 13.6, z: 18.6, r: 2.9 } },
  moto: { plat: 34, biseau: 7, profondeur: 26, axe: 10, bati: { x0: 8.4, x1: 15.4, demi: 10, h: 5 }, podium: { x: 10.8, z: 13.2, r: 1.6 } },
} as const;
/** Haie et totem entre la route et le parking : recul depuis la rive et demi-longueur. */
export const HAIE = { recul: 1.9, demi: { voiture: 12, moto: 7.5 } } as const;

export const versMonde = (c: { x: number; z: number; cap: number }, la: number, lo: number) => ({ x: c.x + Math.cos(c.cap) * la + Math.sin(c.cap) * lo, z: c.z + Math.sin(c.cap) * la - Math.cos(c.cap) * lo });
/** Vrai sur le parking, de la haie aux vitrines : s'y arrêter ouvre le menu d'achat. */
export function surParking(c: Concession, x: number, z: number): boolean {
  const P = PARCELLE[c.genre], dx = x - c.x, dz = z - c.z, s = Math.sin(c.cap), k = Math.cos(c.cap), la = dx * k + dz * s, lo = dx * s - dz * k;
  return la > -P.axe + 3.4 && la < P.bati.x0 && Math.abs(lo) < P.plat / 2 - 2;
}
export const concessionSous = (l: readonly Concession[] | undefined, x: number, z: number) => l?.find((c) => Math.abs(c.x - x) < 45 && Math.abs(c.z - z) < 45 && surParking(c, x, z)) ?? null;

export function obstaclesConcession(c: Concession): Obstacle[] {
  const P = PARCELLE[c.genre], B = P.bati, bloc = versMonde(c, (B.x0 + B.x1) / 2, 0), pod = versMonde(c, P.podium.x, P.podium.z);
  const h = -P.axe + HAIE.recul, d = HAIE.demi[c.genre], a = versMonde(c, h, -d), b = versMonde(c, h, d);
  return [
    { forme: "boite", x: bloc.x, z: bloc.z, cap: c.cap, dl: (B.x1 - B.x0) / 2, dL: B.demi, nom: "la concession" },
    { x: pod.x, z: pod.z, r: P.podium.r, nom: "le podium de la concession" },
    { forme: "segment", x1: a.x, z1: a.z, x2: b.x, z2: b.z, r: 0.5, nom: "la haie de la concession" },
  ];
}

const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); return (h ^ (h >>> 13)) >>> 0; };
type Fiche = FicheMoto | FicheVoiture;
/** Modèles vendus par cette concession. */
export const modelesDe = <T extends { marque?: string }>(v: Pick<Vendeur, "marques">, fiches: readonly T[]) => fiches.filter((f) => v.marques.includes(f.marque ?? ""));
/** Modèles exposés, le dernier sur le podium : quatre au plus, une marque différente à chaque place quand il y en a plusieurs. */
export function exposes<T extends Fiche>(c: Vendeur, fiches: readonly T[], max = 4): T[] {
  const parMarque = c.marques.map((m) => fiches.filter((f) => f.marque === m).sort((a, b) => hash(c.id + a.id) - hash(c.id + b.id))), out: T[] = [];
  for (let k = 0; out.length < max && parMarque.some((l) => l.length > k); k++) for (const l of parMarque) if (l[k] && out.length < max) out.push(l[k]);
  return out;
}

/** Occasions renouvelées toutes les trente minutes : au plus une par concession, deux fois sur trois. */
export const CRENEAU_OCCASION = 30 * 60_000;
export interface Occasion { id: string; prix: number; graine: number; carnet: Carnet }
export function occasionDe(c: Vendeur, fiches: readonly Fiche[], prix: (f: Fiche) => number, t: number): Occasion | null {
  const l = modelesDe(c, fiches), h = hash(`${c.id}:${Math.floor(t / CRENEAU_OCCASION)}`);
  if (!l.length || h % 3 === 0) return null;
  return tirerOccasion(l[(h >>> 4) % l.length], c.genre, h, prix);
}
function tirerOccasion(f: Fiche, genre: GenreConcession, h: number, prix: (f: Fiche) => number, force?: number): Occasion {
  const u = ((h >>> 12) % 100) / 100;
  // Une sur deux est soignée ; les autres ont plus roulé et valent d'autant moins qu'elles sont fatiguées.
  const fatigue = force ?? Math.max(0, u - 0.5) * 2, n = tirages(h), carnet = carnetOccasion(genre, n, fatigue);
  return coter(f, genre, h, prix(f), carnet, 0.1 + 0.4 * n() + 0.5 * fatigue, 1 - 0.1 * fatigue);
}
/** Donne à une occasion un compteur de son modèle et le prix du marché qui va avec. `rang` : voir `kmAuRang` ; `etat` : décote d'état en plus du kilométrage. */
function coter(f: Fiche, genre: GenreConcession, h: number, base: number, carnet: Carnet, rang: number, etat: number, part = 1): Occasion {
  const c = reperesDe(genre, f.id, base), avant = carnet.km, pas = base < 10_000 ? 50 : 100;
  carnet.km = Math.max(5_100, Math.round(kmAuRang(c, rang))); for (const e of LISTE_ELECS) carnet.elec[e].use = Math.min(1.4, carnet.elec[e].use * Math.min(2, carnet.km / Math.max(1, avant)));
  carnet.annee = tirerAnnee(genre, f.id, carnet.km);
  const p = Math.min(base * 0.97, part < 1 ? Math.floor((base * part) / pas) * pas : Infinity, Math.round((prixAuKm(c, carnet.km) * facteurAge(genre, f.id, carnet.annee, carnet.km) * etat) / pas) * pas);
  // Ni la reprise (65 %) ni le remboursement après une perte (70 %) ne dépassent ce qu'on a payé.
  carnet.plafond = Math.min(1, (0.95 * p) / (0.7 * base));
  return { id: f.id, prix: Math.round(p), graine: h, carnet };
}
/** En bout de course : au-delà du kilométrage de la fatiguée, des révisions à prévoir, moins chère que le marché, et une revente bornée en conséquence. */
export function boutDeCourse(f: Fiche, genre: GenreConcession, h: number, prix: (f: Fiche) => number): Occasion {
  const n = tirages(h ^ 0x5bd1), carnet = carnetOccasion(genre, n, 1);
  return coter(f, genre, h, prix(f), carnet, 1.05 + 0.25 * n(), 0.6 + 0.2 * n(), 0.495); // jamais la moitié du neuf
}
/** Modèles courants : la moitié la moins chère, électriques et hybrides exclus. */
export const courants = (fiches: readonly Fiche[], prix: (f: Fiche) => number) => { const l = fiches.filter((f) => !f.electrique && !("hybride" in f && f.hybride)).sort((a, b) => prix(a) - prix(b)); return l.slice(0, Math.max(3, Math.ceil(l.length / 2))); };
/** Graine d'un vendeur pour le créneau du moment. */
export const graineDe = (id: string, t: number) => hash(`${id}:${Math.floor(t / CRENEAU_OCCASION)}`);
/** Occasions d'un garage BD : révisées, jamais fatiguées, annoncées telles qu'elles sont. */
export function occasionsSures(id: string, fiches: readonly Fiche[], prix: (f: Fiche) => number, t: number): Occasion[] {
  const h = tirages(graineDe(`ad:${id}`, t)), reste = courants(fiches, prix);
  return Array.from({ length: Math.min(2, reste.length) }, () => {
    const o = tirerOccasion(reste.splice(Math.floor(h() * reste.length), 1)[0], "voiture", (h() * 2 ** 32) >>> 0, prix, 0);
    o.carnet.use.revision = 0;
    return o;
  });
}
/** Petites annonces du premier achat : surtout des modèles populaires, trois hybrides pour les primes d'écoconduite, et quelques coups de cœur trop chers neufs. */
export const NB_ANNONCES = 18, HYBRIDES_DEPART = 3;
const POPULAIRES = /^(Citadine|Compacte|Familiale|SUV|Berline|Utilitaire|Roadster|Trail|125|Scooter|Néo-rétro|Classique)/;
/** Modèle de tous les jours : ni collection, ni sportive chère. */
export const populaire = (f: Fiche, genre: GenreConcession, base: number) => !reperesDe(genre, f.id, base).collection && POPULAIRES.test(f.categorie) && base <= (genre === "moto" ? 13_000 : 32_000);
export function occasionsDepart(genre: GenreConcession, fiches: readonly Fiche[], prix: (f: Fiche) => number, budget: number, t: number): Occasion[] {
  const l = fiches.map((f) => {
    const h = hash(`depart:${f.id}:${Math.floor(t / CRENEAU_OCCASION)}`), neuf = prix(f), o = tirerOccasion(f, genre, h, prix);
    // Deux sur cinq, et celles que le budget ne permet pas autrement, sont en bout de course.
    return { f, h, neuf, o: h % 5 < 3 && o.prix <= budget ? o : boutDeCourse(f, genre, h, prix) };
  }).filter((x) => x.o.prix <= budget).sort((a, b) => a.h - b.h);
  const pris = new Set<(typeof l)[number]>(), prendre = (n: number, test: (x: (typeof l)[number]) => boolean) => { for (const x of l) { if (n <= 0) break; if (!pris.has(x) && test(x)) { pris.add(x); n--; } } };
  prendre(HYBRIDES_DEPART, (x) => "hybride" in x.f && !!x.f.hybride);
  prendre(4, (x) => x.neuf > budget);
  prendre(NB_ANNONCES - pris.size, (x) => populaire(x.f, genre, x.neuf));
  prendre(NB_ANNONCES - pris.size, () => true);
  return [...pris].map((x) => x.o).sort((a, b) => a.prix - b.prix);
}
/** Suite de nombres de 0 à 1 tirée d'une graine : le carnet d'une occasion ne change pas entre deux regards. */
export function tirages(graine: number) { let g = graine >>> 0; return () => { g = (Math.imul(g, 1664525) + 1013904223) >>> 0; return g / 4294967296; }; }
