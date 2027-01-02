// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Missions de secours : ambulance (aller chercher un blessé, le conduire à l'hôpital en douceur) et pompiers (accident, feu de véhicule, feu urbain, feu de végétation).
 * Données et règles pures. Les lieux sont tirés de la carte elle-même (routes, bâtiments, lieux), jamais d'indices en dur : une carte agrandie
 * en offre simplement davantage. À graine et position égales, les propositions sont les mêmes.
 */
import type { BatimentMonde, Carte, TronconRoute } from "./carte/types.ts";
import { Incendie, type PointFeu } from "./incendie.ts";
import type { GenreLieu } from "./lieux.ts";
import { RAYON_RELAIS, SEUIL_CONFORT, VITESSE_ARRET_RELAIS, type MissionLivraison, type PointCourse } from "./livraisons.ts";
import { borne } from "./physique/maths.ts";

export type GenreIntervention = "ambulance" | "accident" | "vehicule" | "urbain" | "foret";
export type Niveau = 1 | 2 | 3;
/** Véhicule accidenté ou en feu : `modele` est une silhouette du parc de la circulation. */
export interface Epave { x: number; z: number; cap: number; modele: string; teinte: number }
export interface Coupure { route: string; s: number; marge: number }
export interface Intervention {
  id: string; genre: GenreIntervention; niveau: Niveau; titre: string; raison: string;
  /** Véhicule adapté : identifiant du catalogue. */
  vehicule: "ambulance" | "fpt" | "ccf";
  /** Où aller d'abord ; pour l'ambulance, `arrivee` est l'hôpital. */
  lieu: PointCourse; arrivee: PointCourse | null;
  distanceM: number; gain: number;
  /** Délai (s) du départ de la mission à l'arrivée sur place, ou à l'hôpital pour une ambulance ; refait au moment de partir (`chiffrer`). */ tempsCible: number;
  /** Urgence : deux-tons, ni radars ni police. Sinon simple transport, au code de la route. */ urgence: boolean;
  /** Multiplie le délai. */ rythme: number;
  /** Usure du confort du blessé en conduite brusque : 1 = comme un client de taxi. */
  fragilite: number;
  feux: PointFeu[]; epaves: Epave[]; borne: { x: number; z: number; cap: number } | null; coupure: Coupure | null;
}

/** Distances (m) entre lesquelles un camion à l'arrêt est « sur place » devant un accident ou un feu. */
export const ABORD = { min: 7, max: 34 } as const;
/** Toute la scène tient dans ce rayon (m) autour du point d'arrêt : la lance la couvre depuis la route. */
export const RAYON_SCENE = 30;
export const DUREE_BALISAGE = 3, RAYON_BORNE = 9;
const MIN_TRAJET = 500, MAX_TRAJET = 5500;

export const NOMS_GENRES: Record<GenreIntervention, string> = {
  ambulance: "Ambulance", accident: "Accident de la route", vehicule: "Feu de véhicule", urbain: "Feu d'habitation", foret: "Feu de végétation",
};
export const NOMS_NIVEAUX: Record<Niveau, string> = { 1: "Simple", 2: "Sérieux", 3: "Majeur" };

interface Motif { de: readonly GenreLieu[]; titre: string; raison: string; temps: number; fragilite: number; niveau: Niveau; urgence: boolean }
/** Pourquoi on appelle l'ambulance. `temps` multiplie le délai ; une fracture craint surtout les secousses. Sans `urgence`, c'est un transport ordinaire. */
export const MOTIFS_SECOURS: readonly Motif[] = [
  { de: ["marche", "supermarche", "gare", "mairie", "bureaux"], titre: "Malaise dans la foule", raison: "Une personne s'est évanouie, elle est consciente", temps: 1.1, fragilite: 1, niveau: 1, urgence: true },
  { de: ["restaurant", "hotel", "cinema", "musee"], titre: "Allergie grave", raison: "La réaction s'aggrave : l'hôpital l'attend au plus vite", temps: 0.95, fragilite: 0.8, niveau: 3, urgence: true },
  { de: ["panorama", "refuge", "phare"], titre: "Chute en randonnée", raison: "Jambe cassée : chaque secousse fait souffrir", temps: 1.1, fragilite: 2, niveau: 2, urgence: true },
  { de: ["plage", "port"], titre: "Noyade évitée", raison: "Le nageur respire, il faut le surveiller à l'hôpital", temps: 1, fragilite: 1, niveau: 2, urgence: true },
  { de: ["stade", "ecole"], titre: "Blessure au sport", raison: "Épaule démise : roulez en souplesse", temps: 1.1, fragilite: 1.7, niveau: 1, urgence: false },
  { de: ["quartier", "medecin", "pharmacie"], titre: "Douleur à la poitrine", raison: "Suspicion d'infarctus : le temps compte", temps: 0.95, fragilite: 1, niveau: 3, urgence: true },
];
/** Transports ordinaires : rendez-vous, retour d'examen. L'ambulance y suit le code de la route comme tout le monde. */
export const MOTIFS_TRANSPORT: readonly Motif[] = [
  ...MOTIFS_SECOURS.filter((m) => !m.urgence),
  { de: ["quartier", "hotel", "mairie"], titre: "Consultation à l'hôpital", raison: "Le patient ne peut pas voyager assis : rendez-vous prévu, sans urgence", temps: 1, fragilite: 1.3, niveau: 1, urgence: false },
  { de: ["medecin", "pharmacie", "quartier"], titre: "Examens de contrôle", raison: "Transport allongé demandé par le médecin, sans urgence", temps: 1.05, fragilite: 1.2, niveau: 1, urgence: false },
];
const URGENCES = MOTIFS_SECOURS.filter((m) => m.urgence);
const MOTIF_ROUTE: Omit<Motif, "de"> = { titre: "Conducteur blessé", raison: "Accident sans feu : mal au dos, ni freinage sec ni virage brusque", temps: 1.1, fragilite: 1.8, niveau: 2, urgence: true };

/** Endroit où l'on peut travailler sur la route : ligne assez droite et plate, loin des carrefours. */
export interface SiteRoute { route: string; s: number; x: number; z: number; cap: number; demi: number; zone: string; nom: string; biome: string; surface: string }
export interface SiteUrbain extends SiteRoute { feux: PointFeu[] }
export interface Sites { accident: SiteRoute[]; urbain: SiteUrbain[]; foret: SiteRoute[] }

const droite = (cap: number) => ({ x: Math.cos(cap), z: Math.sin(cap) }), avant = (cap: number) => ({ x: Math.sin(cap), z: -Math.cos(cap) });
/** Point à `lat` mètres à droite et `long` mètres devant un site. */
const autourDe = (s: { x: number; z: number; cap: number }, lat: number, long: number) => { const d = droite(s.cap), a = avant(s.cap); return { x: s.x + d.x * lat + a.x * long, z: s.z + d.z * lat + a.z * long }; };

function sitesDeRoute(r: TronconRoute, carte: Carte, recul: number, pas: number): SiteRoute[] {
  const p = r.points, out: SiteRoute[] = []; if (r.niveau !== 0 || r.id.startsWith("circuit") || p.length < 8) return out;
  const L0 = p[0].s, L1 = p[p.length - 1].s; let prochain = L0 + recul;
  for (let i = 3; i < p.length - 3; i++) {
    const q = p[i]; if (q.s < prochain || q.s > L1 - recul) continue;
    if (Math.abs(q.courbure) > 0.012 || Math.abs(p[i + 3].y - p[i - 3].y) / (p[i + 3].s - p[i - 3].s) > 0.07) continue;
    prochain = q.s + pas;
    out.push({ route: r.id, s: q.s - L0, x: q.x, z: q.z, cap: Math.atan2(q.tx, -q.tz), demi: r.largeur / 2, zone: r.zone, nom: r.nom, biome: carte.lireBiome?.(q.x, q.z) ?? "plaine", surface: r.surface });
  }
  return out;
}

/** Façade tournée vers la rue : les fenêtres en feu, ou null si un autre bâtiment la masque ou si elle est trop loin. */
function facade(b: BatimentMonde, site: SiteRoute, autres: readonly BatimentMonde[], sol: Carte["hauteurSol"]): PointFeu[] | null {
  const D = droite(b.cap), A = avant(b.cap);
  const faces = [{ n: D, t: A, r: b.largeur / 2, w: b.profondeur }, { n: { x: -D.x, z: -D.z }, t: A, r: b.largeur / 2, w: b.profondeur }, { n: A, t: D, r: b.profondeur / 2, w: b.largeur }, { n: { x: -A.x, z: -A.z }, t: D, r: b.profondeur / 2, w: b.largeur }];
  const f = faces.map((q) => ({ ...q, x: b.x + q.n.x * q.r, z: b.z + q.n.z * q.r })).sort((p, q) => Math.hypot(p.x - site.x, p.z - site.z) - Math.hypot(q.x - site.x, q.z - site.z))[0];
  const dx = site.x - f.x, dz = site.z - f.z, d = Math.hypot(dx, dz); if (d < site.demi + 1.5 || d > 24 || (dx * f.n.x + dz * f.n.z) / d < 0.75) return null;
  for (let k = 1; k < 6; k++) { const x = f.x + (dx * k) / 6, z = f.z + (dz * k) / 6; if (autres.some((o) => o !== b && dedans(o, x, z, 0.5))) return null; }
  const y0 = sol(f.x + f.n.x, f.z + f.n.z), etages = Math.max(1, Math.min(4, Math.floor((b.hauteur - 0.6) / 2.9))), n = Math.max(1, Math.min(4, Math.floor(f.w / 3.4))), out: PointFeu[] = [];
  for (let e = 0; e < etages; e++) for (let k = 0; k < n; k++) { const t = (k - (n - 1) / 2) * Math.min(4, f.w / n); out.push({ x: f.x + f.t.x * t + f.n.x * 0.3, z: f.z + f.t.z * t + f.n.z * 0.3, y: y0 + 1.1 + e * 2.9, taille: 1.9 }); }
  return out;
}
const dedans = (b: BatimentMonde, x: number, z: number, m: number) => { const dx = x - b.x, dz = z - b.z, D = droite(b.cap), A = avant(b.cap); return Math.abs(dx * D.x + dz * D.z) < b.largeur / 2 + m && Math.abs(dx * A.x + dz * A.z) < b.profondeur / 2 + m; };

/** Tous les endroits d'une carte où une intervention est praticable. Calculé une fois par carte. */
export function sitesDe(carte: Carte, batiments: readonly BatimentMonde[]): Sites {
  const revetues = carte.routes.filter((r) => (r.surface === "bitume" || r.surface === "paves") && r.voies <= 2 && !r.sensUnique), pistes = carte.routes.filter((r) => r.surface === "gravier" || r.surface === "terre");
  const accident = revetues.flatMap((r) => sitesDeRoute(r, carte, 95, 120)).filter((s) => s.demi >= 2.7);
  const rue = revetues.flatMap((r) => sitesDeRoute(r, carte, 42, 18)), urbain: SiteUrbain[] = [];
  const cases = new Map<string, SiteRoute[]>(), cle = (x: number, z: number) => `${Math.floor(x / 60)},${Math.floor(z / 60)}`;
  for (const s of rue) { const k = cle(s.x, s.z), l = cases.get(k); if (l) l.push(s); else cases.set(k, [s]); }
  for (const b of batiments) {
    if (b.style !== "maison" && b.style !== "immeuble") continue;
    const l: SiteRoute[] = []; for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) l.push(...(cases.get(cle(b.x + i * 60, b.z + k * 60)) ?? []));
    const s = l.sort((p, q) => Math.hypot(p.x - b.x, p.z - b.z) - Math.hypot(q.x - b.x, q.z - b.z))[0]; if (!s) continue;
    const feux = facade(b, s, batiments.filter((o) => Math.hypot(o.x - s.x, o.z - s.z) < 70), carte.hauteurSol);
    if (feux) urbain.push({ ...s, feux });
  }
  const boise = (s: SiteRoute) => s.biome === "foret" || s.biome === "plaine" || s.biome === "montagne";
  const foret = pistes.flatMap((r) => sitesDeRoute(r, carte, 60, 80)).filter((s) => boise(s) && [1, -1].some((c) => foyersForet(carte, s, c, 13).length >= 13));
  return { accident, urbain, foret };
}

/** Foyers dans la végétation, d'un côté de la piste : hors chaussée, hors de l'eau, tous à portée de lance depuis la route. */
export function foyersForet(carte: Carte, s: SiteRoute, cote: number, n: number): PointFeu[] {
  const out: PointFeu[] = [];
  for (let rang = 0; rang < 4; rang++) for (const k of [0, 1, -1, 2, -2]) {
    if (out.length >= n) return out;
    const { x, z } = autourDe(s, cote * (s.demi + 6 + rang * 5.2 + (k % 2 ? 1.6 : 0)), k * 5.4 + (rang % 2 ? 2.2 : 0)), d = Math.hypot(x - s.x, z - s.z), y = carte.hauteurSol(x, z);
    if (d > RAYON_SCENE - 2 || carte.estDansEau?.(x, z) || (carte.bordRoute?.(x, z) ?? 9) < 3 || Math.abs(y - carte.hauteurSol(s.x, s.z)) > 9) continue;
    out.push({ x, y, z, taille: 2.6 });
  }
  return out;
}

const hacher = (t: string) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0; };
export function tirage(graine: string): () => number { let g = hacher(graine) || 1; return () => { g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Borne incendie : au bord de la même route, assez loin du feu pour y rouler, sans obstacle ni eau. */
export function placerBorne(carte: Carte, site: SiteRoute): { x: number; z: number; cap: number } | null {
  const r = carte.routes.find((q) => q.id === site.route); if (!r) return null;
  const p = r.points, L0 = p[0].s, L = p[p.length - 1].s - L0;
  for (const saut of [70, -70, 95, -95, 55, -55, 130, -130, 40, -40]) for (const cote of [1, -1]) {
    const s = site.s + saut; if (s < 18 || s > L - 18) continue;
    const q = p.reduce((a, b) => (Math.abs(b.s - L0 - s) < Math.abs(a.s - L0 - s) ? b : a)), cap = Math.atan2(q.tx, -q.tz), { x, z } = autourDe({ x: q.x, z: q.z, cap }, cote * (r.largeur / 2 + 1.5), 0);
    const v = carte.recaler(x, z); if (Math.hypot(v.x - x, v.z - z) >= RAYON_BORNE - 1) continue; // le camion se branche depuis la chaussée
    if (carte.estDansEau?.(x, z) || (carte.bordRoute?.(x, z) ?? 1) < 0.4) continue;
    if (carte.autour(x, z).some((o) => o.forme === undefined || o.forme === "rond" ? Math.hypot(o.x - x, o.z - z) < o.r + 0.8 : o.forme === "boite" ? Math.hypot(o.x - x, o.z - z) < Math.hypot(o.dl, o.dL) + 0.6 : false)) continue;
    return { x, z, cap: cote > 0 ? cap : cap + Math.PI };
  }
  return null;
}

export type Mesureur = (a: { x: number; z: number }, b: { x: number; z: number }) => { longueur: number; duree?: number } | null;
const point = (s: SiteRoute, id: string): PointCourse => ({ id, nom: s.nom, zone: s.zone, x: s.x, z: s.z, cap: s.cap, difficulte: 1 });
const VOITURES_ACCIDENT = ["citadine", "berline", "compacte", "suv", "break", "monospace"];
/** Véhicules brûlés selon le niveau : demi-longueur, écart latéral et hauteur des flammes, qui sortent par les flancs des plus hauts. */
const BRULES: Record<Niveau, [string, number, number, number, string]> = { 1: ["compacte", 2.1, 0, 0.7, "Une voiture brûle sur le bas-côté"], 2: ["fourgon", 2.7, 0.95, 1.3, "Un fourgon de livraison a pris feu"], 3: ["bus", 5.3, 1.3, 1.6, "Un autocar vide est en flammes"] };

/** Construit une intervention de ce genre à cet endroit ; null si l'endroit ne convient finalement pas. */
export function construire(genre: Exclude<GenreIntervention, "ambulance">, niveau: Niveau, site: SiteRoute | SiteUrbain, carte: Carte, h: () => number, id: string): Intervention | null {
  const epaves: Epave[] = []; let feux: PointFeu[] = [], raison = "", marge = 48;
  const sol = (x: number, z: number) => carte.hauteurSol(x, z), teinte = () => Math.floor(h() * 12);
  const surEpave = (e: Epave, demi: number, n: number, cote = 0, haut = 0.7) => { for (let k = 0; k < n; k++) { const a = avant(e.cap), t = n < 2 ? demi * 0.5 : (0.7 - (1.4 * k) / (n - 1)) * demi, d = droite(e.cap), c = k % 2 ? cote : -cote, x = e.x + a.x * t + d.x * c, z = e.z + a.z * t + d.z * c; feux.push({ x, z, y: sol(x, z) + haut, taille: 1.7 }); } };
  if (genre === "accident") {
    const poses = [[1.2, 1.5, 0.55], [-1.3, -3.6, 2.5], [site.demi - 0.4, -10.5, -0.35]] as const, n = niveau === 1 ? 2 : niveau === 2 ? 2 : 3;
    for (let k = 0; k < n; k++) { const [lat, long, a] = poses[k], p = autourDe(site, lat, long); epaves.push({ ...p, cap: site.cap + a, modele: VOITURES_ACCIDENT[Math.floor(h() * VOITURES_ACCIDENT.length)], teinte: teinte() }); }
    epaves.slice(0, niveau).forEach((e) => surEpave(e, 1.9, 2));
    raison = ["", "Deux voitures en travers, l'une fume et prend feu", "Collision de face, les deux moteurs brûlent", "Carambolage : trois véhicules en feu"][niveau];
  } else if (genre === "vehicule") {
    const [modele, demi, cote, haut, texte] = BRULES[niveau], p = autourDe(site, site.demi - 0.9, 0), e = { ...p, cap: site.cap, modele, teinte: teinte() };
    epaves.push(e); surEpave(e, demi, niveau * 2, cote, haut); raison = texte;
  } else if (genre === "urbain") {
    const l = (site as SiteUrbain).feux; feux = l.slice(0, Math.min(l.length, [0, 3, 6, 10][niveau])); marge = 26;
    raison = l.length < 4 ? "Un feu de cuisine sort par les fenêtres" : ["", "Le rez-de-chaussée est en feu", "Le feu gagne l'étage", "Toute la façade brûle"][niveau];
  } else {
    const cotes = h() < 0.5 ? [1, -1] : [-1, 1], n = [0, 6, 9, 13][niveau]; feux = foyersForet(carte, site, cotes[0], n); if (feux.length < n) feux = foyersForet(carte, site, cotes[1], n); if (feux.length < n) return null;
    raison = ["", "Des broussailles brûlent au bord de la piste", "Le feu entre dans les arbres", "Un front de flammes le long de la piste"][niveau]; marge = 40;
  }
  if (!feux.length) return null;
  const eau = placerBorne(carte, site); if (!eau) return null;
  return { id, genre, niveau, titre: NOMS_GENRES[genre], raison, vehicule: genre === "foret" ? "ccf" : "fpt", lieu: point(site, id), arrivee: null, distanceM: 0, gain: 0, tempsCible: 0, urgence: true, rythme: 1, fragilite: 0, feux, epaves, borne: eau, coupure: { route: site.route, s: site.s, marge } };
}

const PRIX: Record<Exclude<GenreIntervention, "ambulance">, number> = { vehicule: 520, accident: 680, urbain: 820, foret: 900 }, PART_NIVEAU: Record<Niveau, number> = { 1: 1, 2: 1.45, 3: 2 };
/**
 * Délai (s) d'un trajet, d'après sa durée aux limitations (`Itineraire.duree`), qui ignore virages, démarrages et carrefours.
 * Mesuré au volant des trois véhicules (`.reprise/banc-delais.mts`) : route dégagée 1,5 à 2,15 fois cette durée sans dépasser les limitations,
 * et 1,6 à 2,5 fois avec les feux et la circulation.
 */
export const delaiDe = (dureeGuide: number, urgence: boolean, rythme = 1) => Math.round(((urgence ? 2 * dureeGuide + 30 : 2.6 * dureeGuide + 60) * rythme) / 10) * 10;
/** Retard : chaque demi-minute entamée retire un dixième de la rémunération, jamais plus de six. */
export const RETARD = { tranche: 30, part: 0.1, max: 0.6 } as const;
export const malusRetard = (temps: number, cible: number) => (temps <= cible ? 0 : Math.min(RETARD.max, Math.ceil((temps - cible) / RETARD.tranche) * RETARD.part));
const dureeDe = (t: ReturnType<Mesureur>) => (t ? t.duree ?? t.longueur / 14 : 0);
/** Refait le délai depuis l'endroit où l'on part vraiment. */
export function chiffrer(m: Intervention, depuis: { x: number; z: number }, mesurer: Mesureur) {
  const a = mesurer(depuis, m.lieu), b = m.arrivee ? mesurer(m.lieu, m.arrivee) : null; if (a) m.tempsCible = delaiDe(dureeDe(a) + dureeDe(b), m.urgence, m.rythme); return m;
}
const dizaine = (x: number) => Math.round(x / 10) * 10;

/**
 * Propositions du moment autour de `depuis` : un transport ordinaire, deux urgences médicales et une intervention de chaque sorte.
 * `mesurer` donne le trajet par la route, longueur et durée aux limitations, ou null s'il n'y en a pas : une mission sans trajet n'est jamais proposée.
 */
export function proposer(carte: Carte, sites: Sites, graine: string, depuis: { x: number; z: number }, mesurer: Mesureur): Intervention[] {
  const out: Intervention[] = [], h = tirage(`${carte.id}:${graine}`), de = <T,>(l: readonly T[]) => l[Math.floor(h() * l.length)], vol = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
  const hopital = carte.lieux.filter((l) => l.genre === "hopital").sort((a, b) => vol(a, depuis) - vol(b, depuis))[0];
  /** Les endroits à bonne distance, sinon les plus proches de cette distance : une petite carte reste jouable. */
  const choix = <T extends { x: number; z: number }>(l: readonly T[], ref: { x: number; z: number }) => { const bons = l.filter((s) => { const d = vol(s, ref); return d > MIN_TRAJET && d < MAX_TRAJET; }); return bons.length ? bons : l; };
  if (hopital) {
    const pris = new Set<string>();
    for (let k = 0, essais = 0; k < 3 && essais < 40; essais++) {
      const route = k === 2 && sites.accident.length > 0, id = `secours-ambulance-${k}`; let motif: Omit<Motif, "de">, lieu: PointCourse, epaves: Epave[] = [], coupure: Coupure | null = null;
      if (route) {
        const s = de(choix(sites.accident, hopital)); motif = MOTIF_ROUTE; lieu = { ...point(s, id), ...autourDe(s, 1.9, -11) };
        epaves = [[1.1, 0, 0.5], [-1.4, 5, 2.6]].map(([lat, long, a]) => ({ ...autourDe(s, lat, long), cap: s.cap + a, modele: de(VOITURES_ACCIDENT), teinte: Math.floor(h() * 12) })); coupure = { route: s.route, s: s.s, marge: 48 };
      } else {
        const m = de(k === 0 ? MOTIFS_TRANSPORT : URGENCES), l = choix(carte.lieux.filter((q) => m.de.includes(q.genre)), hopital); if (!l.length || pris.has(m.titre)) continue;
        motif = m; lieu = de(l); pris.add(m.titre);
      }
      const trajet = mesurer(lieu, hopital); if (mesurer(depuis, lieu) === null || trajet === null || vol(lieu, hopital) < 150) continue;
      const d = Math.max(220, vol(lieu, hopital));
      out.push({ id, genre: "ambulance", niveau: motif.niveau, titre: motif.titre, raison: motif.raison, vehicule: "ambulance", lieu, arrivee: hopital, distanceM: Math.round(d), gain: dizaine(borne((160 + d * 0.27) * (0.9 + motif.niveau * 0.12), 260, 3800)),
        tempsCible: delaiDe(dureeDe(mesurer(depuis, lieu)) + dureeDe(trajet), motif.urgence, motif.temps), urgence: motif.urgence, rythme: motif.temps, fragilite: motif.fragilite, feux: [], epaves, borne: null, coupure });
      k++;
    }
  }
  const premier = Math.floor(h() * 3);
  (["accident", "vehicule", "urbain", "foret"] as const).forEach((genre, g) => {
    const l = choix(genre === "urbain" ? sites.urbain : genre === "foret" ? sites.foret : sites.accident, depuis), niveau = (((premier + g) % 3) + 1) as Niveau;
    for (let essai = 0; essai < 12 && l.length; essai++) {
      const m = construire(genre, niveau, de(l), carte, h, `secours-${genre}`), trajet = m && mesurer(depuis, m.lieu); if (!m || trajet === null) continue;
      m.distanceM = Math.round(vol(depuis, m.lieu)); m.gain = dizaine(PRIX[genre] * PART_NIVEAU[niveau] + Math.min(m.distanceM, 8000) * 0.12); m.tempsCible = delaiDe(dureeDe(trajet), true); out.push(m); break;
    }
  });
  return out;
}

export type Etape = "route" | "balisage" | "feu" | "transport";
export type EvenementSecours =
  | { type: "sur_place" } | { type: "balise" } | { type: "charge" } | { type: "eteint" }
  | { type: "fini"; gain: number; rapide: number; soin: number; /** Retenue pour retard, déjà déduite du gain. */ retenue: number };
export interface EtatVehicule { x: number; z: number; vitesse: number; acceleration: number; gyro: boolean; portee: number }

/** Déroulement d'une intervention acceptée. Le retard réduit la rémunération, secouer le blessé coûte la prime de douceur ; seul un véhicule détruit la fait échouer (`vieSecours.ts`). */
export class DeroulementSecours {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  etape: Etape = "route"; temps = 0; confort = 100; balisage = 0;
  readonly m: Intervention; readonly feu: Incendie;
  constructor(m: Intervention) { this.m = m; this.feu = new Incendie(m.feux); }

  avancer(dt: number, v: EtatVehicule): EvenementSecours[] {
    const m = this.m, d = Math.hypot(v.x - m.lieu.x, v.z - m.lieu.z);
    // Le chronomètre part avec la mission ; il s'arrête sur place pour les pompiers, à l'hôpital pour une ambulance.
    if (this.etape === "route" || this.etape === "transport") this.temps += dt;
    if (m.genre === "ambulance") {
      if (this.etape === "route") {
        if (d > RAYON_RELAIS || v.vitesse > VITESSE_ARRET_RELAIS) return [];
        this.etape = "transport"; return [{ type: "charge" }];
      }
      const exces = Math.min(v.acceleration, 14) - (SEUIL_CONFORT - 0.7); if (exces > 0) this.confort = Math.max(0, this.confort - exces * 1.5 * m.fragilite * dt);
      const a = m.arrivee!; if (Math.hypot(v.x - a.x, v.z - a.z) > RAYON_RELAIS || v.vitesse > VITESSE_ARRET_RELAIS) return [];
      return [this.finir(0.4, 0.3 * borne((this.confort - 50) / 50, 0, 1))];
    }
    if (this.etape === "route") {
      if (v.vitesse > 0.8 || d > ABORD.max || (m.epaves.length > 0 && d < ABORD.min)) return [];
      this.etape = "balisage"; return [{ type: "sur_place" }];
    }
    if (this.etape === "balisage") {
      if (v.vitesse > 0.8 || d > ABORD.max + 4) { this.balisage = 0; return []; }
      // Un feu isolé s'attaque tout de suite ; sur la route, on protège d'abord la zone, gyrophares allumés.
      if (m.genre === "accident" && !v.gyro) return [];
      if (m.genre === "accident" && (this.balisage += dt) < DUREE_BALISAGE) return [];
      this.etape = "feu"; return m.genre === "accident" ? [{ type: "balise" }] : [];
    }
    this.feu.avancer(dt); if (!this.feu.eteint) return [];
    return [{ type: "eteint" }, this.finir(0.35, 0)];
  }
  /** Part de la rémunération perdue en retard, 0 à temps. */
  get malus() { return malusRetard(this.temps, this.m.tempsCible); }
  /** Prime de rapidité entière à un quart du délai d'avance, nulle au délai. */
  private finir(rapide: number, soin: number): EvenementSecours {
    const { gain: g, tempsCible: c } = this.m, r = Math.round(g * rapide * borne((c - this.temps) / (0.25 * c), 0, 1)), s = Math.round(g * soin), retenue = Math.round(g * this.malus);
    return { type: "fini", gain: g - retenue + r + s, rapide: r, soin: s, retenue };
  }
  choc(vn: number) { if (this.etape === "transport" && vn > 3.5) this.confort = Math.max(0, this.confort - borne((vn - 3) * 4 * this.m.fragilite, 2, 40)); }

  /** La même mission dans la forme des livraisons : balise, mini-carte, grande carte et bandeau la montrent sans rien savoir des secours. */
  pourAffichage(): MissionLivraison[] {
    const m = this.m; if (this.etape === "balisage" || this.etape === "feu") return [];
    const amb = m.genre === "ambulance";
    return [{ id: m.id, titre: m.titre, taille: "S", emplacements: 0, poidsKg: 0, depart: m.lieu, arrivee: m.arrivee ?? m.lieu, distanceM: m.distanceM, recompenseBase: m.gain, tempsCible: m.tempsCible, fragile: false,
      statut: this.etape === "transport" ? "en_cours" : "a_recuperer", integrite: this.confort, tempsEcoule: this.temps, chrono: { malus: this.malus }, passagers: amb ? 1 : 0, etiquettes: amb ? ["BLESSÉ", "HÔPITAL"] : ["INTERVENTION", "INTERVENTION"] }];
  }
}
