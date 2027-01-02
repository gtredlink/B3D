// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import type { Obstacle } from "./chocs.ts";
import { HAUTEUR_TROTTOIR, LARGEUR_TROTTOIR } from "./carte/mondeProcedural.ts";
import type { Biome, TronconRoute } from "./carte/types.ts";
import { arreter, derive, flaner, humeur, tourner, lisserPas, type Humeur } from "./flanerie.ts";

/**
 * Piétons des villes : ils marchent sur les trottoirs autour du joueur, seuls ou à deux, s'arrêtent pour discuter ou lire leur
 * téléphone, et s'écartent toujours à temps d'un véhicule : personne n'est jamais renversé.
 * Position tenue en abscisse le long de la rue (`s`) et écart depuis la bordure (`lat`, vers les façades).
 */
export type Age = "enfant" | "adulte" | "aine";
/** Ce que l'endroit impose à la garde-robe. L'île est sur la côte d'Azur : l'été partout, sauf en altitude. */
export type Milieu = "ville" | "plage" | "sport" | "travail" | "ferme" | "froid";
export interface Tenue {
  femme: boolean; age: Age; milieu: Milieu;
  /** `ventre` : embonpoint, de 0 à 1. */
  taille: number; carrure: number; ventre: number; peau: number; cheveux: number; barbe: boolean;
  coiffure: "court" | "long" | "carre" | "chignon" | "queue" | "boucles" | "chauve";
  couvre: "aucun" | "casquette" | "chapeau" | "bob" | "bonnet"; teinteCouvre: number; lunettes: boolean;
  haut: number; col: number; rayures: number | null; manches: "longues" | "courtes" | "aucune";
  /** Vêtement ouvert porté par-dessus, avec ou sans manches ; `bande` : rayure réfléchissante des gilets de travail. */
  /** Haut à bretelles, et ceinture d'une robe ; parfum du cornet tenu à la main. */
  bretelles: boolean; ceinture: number | null; glace: number | null;
  dessus: number | null; dessusManches: boolean; bande: number | null;
  jambes: "pantalon" | "short" | "jupe" | "robe" | "maillot"; bas: number; ourlet: number; lisere: number;
  /** Nuances d'été : décolleté, bikini deux pièces ou string, jupe moulante, silhouette un peu plus galbée, rouge à lèvres discret. */
  decollete: boolean; bikini: boolean; string: boolean; moulante: boolean; poitrine: boolean; hanches: boolean; levres: number | null;
  pieds: "fermes" | "sandales" | "bottes" | "talons" | "sandalesTalons"; chaussures: number; semelle: number;
  sac: "aucun" | "dos" | "main" | "plage"; teinteSac: number; canne: boolean;
  /** Sorti seulement quand il pleut. */
  averse: "parapluie" | "coupevent" | "rien"; teinteAverse: number;
  /** Mot écrit en grand dans le dos, sur le gilet. */
  dos?: string;
}
export interface Menace { x: number; z: number; vx: number; vz: number; cap: number; dl: number; dL: number }
interface Trottoir { r: TronconRoute; c: number; i0: number; i1: number; s0: number; s1: number;
  /** Passage côté façades, tous les `MAILLE` mètres : jusqu'où l'on peut marcher (m depuis la bordure), 0 si c'est bouché. Troncs et poteaux : (s, lat, rayon). */
  fond?: Float32Array; troncs?: { s: number; lat: number; r: number }[] }
/** Ce qui gêne un passant autour d'un point. */
export type Autour = (x: number, z: number) => readonly Obstacle[];
export interface Pieton extends Humeur {
  actif: boolean; t: number; s: number; lat: number; voie: number; sens: number; allure: number; vit: number;
  x: number; y: number; z: number; cap: number; phase: number; pose: "marche" | "telephone" | "discute" | "hele" | "assis" | "allonge" | "transat" | "attable" | "vise"; fuite: number; tenue: Tenue; k: number;
  /** Numéro propre, compagnon de marche (et son numéro : les places sont réutilisées), pas de côté en croisant quelqu'un, et droiture du dernier pas. */
  numero: number; avec?: Pieton; avecNo?: number; evite: number; veille: number; droit: number;
  /** Pente du sol devant soi (rad, positive vers le bas) : un corps allongé la suit. */
  pente?: number;
  /** Buste incliné pour regarder de près, rad. */
  penche?: number;
  /** Côté de la main donnée (1 à droite, −1 à gauche), 0 sinon. */
  main?: number;
  /** Côté choisi pour s'écarter du véhicule qui arrive (1 : façades, −1 : bordure). */
  refuge?: number;
}

/** Un enfant ne descend jamais du trottoir, même pour s'écarter. */
/** Distance (m) d'un point au bord d'un obstacle. */
const distanceObstacle = (o: Obstacle, x: number, z: number): number => {
  if (o.forme === "segment") { const u = o.x2 - o.x1, w = o.z2 - o.z1, t = Math.max(0, Math.min(1, ((x - o.x1) * u + (z - o.z1) * w) / (u * u + w * w || 1))); return Math.hypot(x - o.x1 - u * t, z - o.z1 - w * t) - o.r; }
  if (o.forme === "boite") { const c = Math.cos(o.cap), s = Math.sin(o.cap), dx = x - o.x, dz = z - o.z; return Math.hypot(Math.max(0, Math.abs(dx * c + dz * s) - o.dl), Math.max(0, Math.abs(dx * s - dz * c) - o.dL)); }
  return Math.hypot(x - o.x, z - o.z) - o.r;
};
const LAT_ENFANT = 0.3, LAT_MIN = -0.8, LAT_MAX = 3.7, MAILLE = 1.5, FACADE = 2.75, FOND_MAX = 5.4, PRES = 28, LOIN = 115, OUBLI = 140;
/** Devant un commerce : à moins de tant de mètres de sa façade ; et taille d'un petit groupe, au-delà de laquelle on va plus loin. */
const DEVANTURE = 9, GRAPPE = 6;
const PEAUX = [0xf3d0b2, 0xecc19c, 0xe0ae86, 0xd09a70, 0xb9835a, 0x98643f, 0x7a4c30, 0x553422];
const CHEVEUX = [0x1c1714, 0x2a1d16, 0x3d2919, 0x5a3b22, 0x7a5230, 0xa67a42, 0xcfa868, 0x8a4426];
/** Cheveux vraisemblables : noirs à bruns sur une peau foncée. */
const cheveuxPour = (peau: number) => (PEAUX.indexOf(peau) > 3 ? CHEVEUX.slice(0, 3) : CHEVEUX);
const GRIS = [0xe4e1db, 0xc3c0ba, 0x97948f];
const CLAIRS = [0xf6f3ea, 0xf6f3ea, 0xece2cc, 0xb9d6e6, 0xf2c9c4, 0xf4dd9a, 0xbfdcc4, 0xd8cbe6];
const VIFS = [0xe0705a, 0x4a94c8, 0xefbb4e, 0x45a58e, 0xdb86a0, 0x3f68ac, 0xe99550, 0x84b05c, 0xc4525a];
const SOBRES = [0x24303f, 0x3d5a80, 0x6f7f6a, 0x8b8f94, 0x9c5a48, 0x2c2e33];
const TOILES = [0xe8dcc0, 0xd3bf98, 0xb59f78, 0xf2efe6, 0x8fa9bd, 0x54708e, 0x2f4262, 0x7d8a6a, 0xc98a72];
const JEANS = [0x3b5475, 0x2b3a55, 0x5d7796, 0x46566e];
const PAILLES = [0xe6cd92, 0xd9b976, 0xf0e2bd];
const PARFUMS = [0xf2a9c0, 0xf6ecd0, 0x7a4a32, 0xb8dca0, 0xf08a3c], MARINS = [0x24406e, 0x1b3a5c, 0x2b2b2e, 0x1f8fb8];
const BIKINIS = [0xe05562, 0xf2a7b8, 0x63c7d9, 0xf4d35e, 0xf08a4b, 0x7ad6a7, 0x8f79d4, 0x3b7ec9, 0x2b2b2e, 0xd94f70, 0x4aa6c9];
const TALONS = [0x1c1b20, 0x6f2231, 0xb83b47, 0xd6a18a, 0xf1ece3, 0xc7a04b, 0xb9bec4];
const LEVRES = [0xb23a46, 0xc24a56, 0x9e3340, 0xcf5a63, 0xb14a42, 0xa63c4b];
const TRAVAIL = [0x2f4f7d, 0x4a5058, 0x3f5c48, 0xe9e7e0];

/** Tenue d'après l'endroit : `h` donne tout le hasard, la même suite rend la même personne. */
export function tirerTenue(h: () => number, o: { milieu?: Milieu; age?: Age; baignade?: boolean } = {}): Tenue {
  const de = <T,>(t: readonly T[]) => t[Math.floor(h() * t.length)], ou = (p: number) => h() < p;
  const femme = ou(0.5), a = h(), age = o.age ?? (a < 0.17 ? "aine" : "adulte"), enfant = age === "enfant", aine = age === "aine";
  let milieu = o.milieu ?? "ville"; if (milieu === "ville" && !enfant) { const v = h(); if (v < 0.07) milieu = "travail"; else if (v < 0.16 && !aine) milieu = "sport"; else if (v < 0.25) milieu = "plage"; }
  if (enfant && milieu === "travail") milieu = "ville";
  let peau = PEAUX[0]; const clairOuVif = () => de(ou(0.45) ? CLAIRS : ou(0.75) ? VIFS : SOBRES), c = h();
  const t: Tenue = {
    femme, age, milieu, taille: enfant ? 1.1 + h() * 0.38 : (femme ? 1.56 + h() * 0.2 : 1.67 + h() * 0.22) - (aine ? 0.05 : 0), carrure: 0.93 + h() * 0.16, ventre: enfant ? h() * 0.15 : h() * h() * (aine ? 0.9 : 0.75),
    peau: (peau = de(PEAUX)), cheveux: de(cheveuxPour(peau)), barbe: !femme && !enfant && ou(0.28),
    coiffure: femme ? (c < 0.27 ? "long" : c < 0.46 ? "carre" : c < 0.62 ? "chignon" : c < 0.8 ? "queue" : c < 0.9 ? "boucles" : "court") : c < 0.76 ? "court" : c < 0.86 ? "boucles" : "chauve",
    couvre: "aucun", teinteCouvre: de(PAILLES), lunettes: !enfant && ou(0.27), haut: clairOuVif(), col: 0, rayures: null, manches: ou(0.16) ? "aucune" : "courtes", bretelles: false, ceinture: null, glace: null, dessus: null, dessusManches: true, bande: null,
    jambes: "pantalon", bas: de(ou(0.25) ? JEANS : TOILES), ourlet: 0.78 + h() * 0.47, lisere: 0, decollete: false, bikini: false, string: false, moulante: false, poitrine: false, hanches: false, levres: null, pieds: ou(0.45) ? "sandales" : "fermes", chaussures: de([0xf0eee8, 0xe0d2b4, 0x8a5a3a, 0x3d5a80, 0xc65a48, 0x2b2b2e]), semelle: 0xe9e2d2,
    sac: "aucun", teinteSac: de(ou(0.5) ? VIFS : TOILES), canne: aine && ou(0.28), averse: "rien", teinteAverse: de(VIFS),
  };
  if (aine) { t.cheveux = de(GRIS); if (femme && t.coiffure === "long") t.coiffure = "carre"; if (!femme && ou(0.3)) t.coiffure = "chauve"; }
  if (enfant && t.coiffure === "chauve") t.coiffure = "court";
  const j = h(), k = h();
  // Garde-robe d'été : le fond commun, que l'endroit corrige ensuite.
  if (femme) t.jambes = j < 0.3 ? "robe" : j < 0.5 ? "jupe" : j < 0.76 ? "short" : "pantalon"; else t.jambes = j < (enfant ? 0.85 : aine ? 0.35 : 0.58) ? "short" : "pantalon";
  t.couvre = k < 0.12 ? "chapeau" : k < (femme ? 0.17 : 0.3) ? "casquette" : k < (enfant ? 0.42 : 0.33) ? "bob" : "aucun";
  if (t.couvre === "casquette" || t.couvre === "bob") t.teinteCouvre = clairOuVif();
  if (ou(0.17)) { t.haut = 0xf6f3ea; t.rayures = de([0x24406e, 0x24406e, 0xc2453f]); if (ou(0.4)) t.manches = "longues"; }
  else if (!enfant && ou(0.2)) { t.dessus = de(CLAIRS); t.dessusManches = ou(0.75); }
  else if (t.jambes === "pantalon" && ou(0.35)) t.manches = "longues";
  if (t.jambes === "jupe") t.bas = clairOuVif();
  const s = h(); t.sac = s < 0.15 ? "dos" : femme && !enfant && s < 0.4 ? "main" : "aucun";
  if (milieu === "plage") {
    if (t.manches === "longues") t.manches = "courtes"; if (t.jambes === "pantalon") t.jambes = "short"; t.bas = clairOuVif(); t.pieds = "sandales"; if (ou(0.3)) t.manches = "aucune";
    if (t.couvre === "aucun" && ou(0.25)) { t.couvre = ou(0.6) ? "chapeau" : "bob"; t.teinteCouvre = de(PAILLES); } if (!enfant && ou(0.4)) t.lunettes = true; if (!enfant && ou(0.5)) { t.sac = "plage"; t.teinteSac = de(PAILLES); }
  } else if (milieu === "sport") {
    t.haut = de(VIFS); t.rayures = null; t.dessus = null; t.manches = ou(0.4) ? "aucune" : "courtes"; t.jambes = "short"; t.bas = de(SOBRES); t.pieds = "fermes"; t.chaussures = de([0xf0eee8, ...VIFS]); t.semelle = 0xf6f6f4; t.sac = ou(0.3) ? "dos" : "aucun"; if (t.couvre !== "aucun") { t.couvre = "casquette"; t.teinteCouvre = de(CLAIRS); }
  } else if (milieu === "travail") {
    t.haut = de(TRAVAIL); t.rayures = null; t.jambes = "pantalon"; t.bas = ou(0.5) ? t.haut : de([0x4a5058, 0x2b3a55]); t.manches = ou(0.3) ? "longues" : "courtes"; t.dessus = ou(0.55) ? de([0xf2d21f, 0xf07a22]) : null; t.dessusManches = false; if (t.dessus !== null) t.bande = 0xe6e8ea;
    t.couvre = ou(0.4) ? "casquette" : "aucun"; t.teinteCouvre = t.haut; t.pieds = "fermes"; t.chaussures = de([0x2b2b2e, 0x6b472e]); t.semelle = 0x222225; t.sac = "aucun"; t.canne = false;
  } else if (milieu === "ferme") {
    t.haut = de([0xb9d6e6, 0xf6f3ea, 0xb5483c, 0x54708e, 0x7d8a6a]); t.rayures = ou(0.4) ? de([0x24303f, 0xf6f3ea]) : null; t.manches = enfant || ou(0.5) ? "courtes" : "longues"; if (!enfant || t.jambes === "robe") t.jambes = enfant ? "short" : "pantalon"; t.bas = de([...JEANS, 0x7d6f52]);
    t.dessus = !enfant && ou(0.3) ? de([0x6f5a3c, 0x5f6e4a]) : null; t.dessusManches = false; t.couvre = ou(0.45) ? "chapeau" : ou(0.45) ? "casquette" : "aucun"; t.teinteCouvre = t.couvre === "chapeau" ? de(PAILLES) : de(SOBRES); t.pieds = ou(0.6) ? "bottes" : "fermes"; t.chaussures = t.pieds === "bottes" ? de([0x3f5a3c, 0x2b2b2e]) : 0x6b472e; t.semelle = 0x222225; t.sac = "aucun";
  } else if (milieu === "froid") {
    t.haut = de([...SOBRES, 0xece2cc]); t.manches = "longues"; t.jambes = "pantalon"; t.bas = de([...JEANS, ...SOBRES]); t.dessus = de([...VIFS, ...SOBRES]); t.dessusManches = true; t.pieds = "fermes"; t.chaussures = de([0x6b472e, 0x2b2b2e, 0x4a5058]); t.semelle = 0x222225; t.couvre = ou(0.65) ? "bonnet" : "aucun"; t.teinteCouvre = clairOuVif(); if (t.sac !== "dos") t.sac = ou(0.35) ? "dos" : "aucun";
  }
  if (t.pieds === "sandales" && !o.baignade) { t.semelle = t.chaussures; t.chaussures = t.peau; }
  if (t.jambes === "robe") { t.bas = t.haut; if (t.rayures === null && ou(0.4)) t.manches = "aucune"; }
  t.lisere = (t.jambes === "robe" || t.jambes === "jupe") && ou(0.3) ? de(CLAIRS) : t.bas;
  // Robes et hauts à bretelles, ceinture assortie ; ceux qui flânent au soleil ont parfois une glace.
  if (femme && !enfant && t.manches === "aucune" && t.dessus === null && t.rayures === null && milieu !== "sport") t.bretelles = true;
  if (t.jambes === "robe" && t.bretelles && ou(0.6)) t.ceinture = de([0xc98a72, 0x8a5a3a, 0xf6f3ea, 0x24303f]);
  if ((milieu === "plage" && ou(0.2)) || (milieu === "ville" && ou(0.05))) t.glace = de(PARFUMS);
  // Sur le sable : torse nu et short de bain, ou maillot une pièce ; les enfants gardent tee-shirt et short.
  if (o.baignade) {
    t.dessus = null; t.rayures = null; t.sac = "aucun"; t.canne = false; t.glace = null; t.ceinture = null; t.pieds = "sandales"; t.manches = enfant ? "courtes" : "aucune"; t.jambes = femme && !enfant ? "maillot" : "short"; t.bas = de(ou(0.6) ? VIFS : MARINS);
    if (femme && !enfant) { // sur le sable : davantage de deux-pièces, quelques silhouettes plus galbées, rien de vulgaire
      t.bikini = !aine && ou(0.58);
      if (t.bikini) { t.bas = de(BIKINIS); if (!aine) { t.string = ou(0.3); t.poitrine = ou(0.32); t.hanches = !t.string && ou(0.38); if ((t.poitrine || t.hanches) && ou(0.35)) t.levres = de(LEVRES); } }
      else if (!aine && ou(0.28)) t.hanches = true;
    }
    if (!enfant) { t.haut = femme ? t.bas : t.peau; t.bretelles = femme; } if (t.couvre === "casquette") t.couvre = "aucun"; t.chaussures = t.semelle = t.peau;
  }
  // Couleurs accordées : à un haut vif, un bas clair, de toile ou marine ; à un haut clair, un bas de couleur.
  else if ((milieu === "ville" || milieu === "plage") && t.jambes !== "robe" && VIFS.includes(t.haut) && !TOILES.includes(t.bas) && !JEANS.includes(t.bas)) { const meme = t.lisere === t.bas; t.bas = de([0xf2efe6, 0xe8dcc0, 0xd3bf98, 0x2f4262, 0x54708e]); if (meme) t.lisere = t.bas; }
  // Quelques jupes d'été plus courtes et moulantes, tirées à part des tenues chic.
  if (femme && !enfant && !aine && (milieu === "ville" || milieu === "plage") && t.jambes === "jupe" && ou(0.32)) { t.moulante = true; t.ourlet = 0.6 + h() * 0.12; }
  // Côte d'Azur : quelques femmes en tenue d'été chic, robe décolletée ou mini-jupe, talons ou sandales à talons.
  const chic = femme && !enfant && !aine && !o.baignade && (milieu === "ville" || milieu === "plage") && ou(milieu === "plage" ? 0.2 : 0.15);
  if (chic) {
    t.dessus = null; t.rayures = null; t.manches = "aucune"; t.bretelles = true; t.decollete = true;
    const robe = ou(0.58), teinte = ou(0.55) ? de(CLAIRS) : de(VIFS);
    t.jambes = robe ? "robe" : "jupe"; t.haut = teinte;
    if (robe) { t.moulante = false; t.bas = teinte; t.ourlet = ou(0.35) ? 1.08 + h() * 0.15 : 0.82 + h() * 0.12; t.lisere = ou(0.25) ? de(CLAIRS) : teinte; }
    else { t.moulante = ou(0.65); t.bas = ou(0.55) ? de([0xf2efe6, 0xe8dcc0, 0xd3bf98, 0x2f4262, 0x54708e, 0x24303f]) : de(CLAIRS); t.ourlet = t.moulante ? 0.58 + h() * 0.1 : 0.72 + h() * 0.12; t.lisere = ou(0.3) ? de(CLAIRS) : t.bas; }
    if (robe && ou(0.55)) t.ceinture = de([0xc98a72, 0x8a5a3a, 0xf6f3ea, 0x24303f]);
    const style = ou(0.2) ? "sandales" : ou(0.475) ? "talons" : "sandalesTalons";
    t.pieds = style;
    if (style === "sandales") { t.semelle = de(TALONS); t.chaussures = t.peau; } else { t.chaussures = de(TALONS); t.semelle = t.chaussures; }
    t.poitrine = ou(0.28); t.hanches = ou(0.35); if (ou(0.55)) t.levres = de(LEVRES);
    if (t.sac === "dos") t.sac = "main"; if (t.lunettes && ou(0.5)) t.lunettes = false;
  }
  // Encolure : nue, col assorti ou contrasté.
  t.col = t.haut === t.peau ? t.peau : t.decollete || (milieu !== "froid" && ou(femme ? 0.5 : 0.2)) ? t.peau : ou(0.2) ? 0xf6f3ea : t.haut;
  if (t.canne && (t.sac === "main" || t.sac === "plage")) t.sac = "aucun";
  // Enfants : tenues simples, genoux couverts, souvent le cartable.
  if (aine) t.ourlet = Math.max(1, t.ourlet);
  if (enfant) { if (t.manches === "aucune") t.manches = "courtes"; t.ourlet = 1.02 + 0.1 * h(); t.col = t.haut; if (milieu === "ville" && ou(0.35)) { t.sac = "dos"; t.teinteSac = de(VIFS); } }
  const r = h(); t.averse = r < 0.4 && !enfant && !t.canne && t.sac !== "main" && t.sac !== "plage" ? "parapluie" : r < 0.8 ? "coupevent" : "rien";
  return t;
}
/** Milieu imposé par l'altitude : on se couvre dans la neige, souvent en montagne. */
export const milieuDe = (b: Biome | undefined, h: () => number): Milieu => b === "neige" || (b === "montagne" && h() < 0.6) ? "froid" : "ville";
/** Longueur du pas rapportée à celle d'un adulte de 1,75 m : un enfant trottine, une personne âgée fait de petits pas. */
export const foulee = (t: Tenue) => (t.taille / 1.75) * (t.age === "aine" ? 0.8 : 1);
/** Part des enfants dehors selon l'heure : personne la nuit ; à l'école, l'entrée, la sortie et les récréations. */
export function enfantsDehors(heure: number, ecole = false): number {
  const h = ((heure % 24) + 24) % 24, entre = (a: number, b: number) => h >= a && h < b; if (!ecole) return entre(7.5, 20.5) ? 1 : 0;
  return entre(7.75, 9) || entre(16, 17.25) ? 1 : entre(10, 10.75) || entre(12, 13.5) ? 0.85 : entre(9, 16) ? 0.35 : entre(17.25, 18.5) ? 0.2 : 0;
}
export const rythme = (a: Age) => (a === "aine" ? 0.7 : 1);

export class Pietons {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly gens: Pieton[] = [];
  readonly trottoirs: Trottoir[] = [];
  /** Heure du jeu et écoles : il y a plus d'enfants autour d'elles, surtout à l'entrée et à la sortie. */
  heure = 12; ecoles: readonly { x: number; z: number }[] = [];
  /** Commerces : centre et demi-étendue ; on flâne surtout devant. */
  private boutiques = new Map<string, { x: number; z: number; dx: number; dz: number }[]>();
  set commerces(l: readonly { x: number; z: number; dx: number; dz: number }[]) { this.boutiques.clear(); for (const b of l) { const q = this.cle(b.x, b.z); (this.boutiques.get(q) ?? this.boutiques.set(q, []).get(q)!).push(b); } }
  private commercant(x: number, z: number) { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const b of this.boutiques.get(this.cle(x + i * 100, z + j * 100)) ?? []) if (Math.hypot(Math.max(0, Math.abs(x - b.x) - b.dx), Math.max(0, Math.abs(z - b.z) - b.dz)) < DEVANTURE) return true; return false; }
  /** Où regarde le joueur, et dernier endroit peuplé : les suivants s'y joignent. */
  private ici = { ax: 0, az: 0 }; private appel: { t: number; s: number; n: number } | null = null;
  private grille = new Map<string, number[]>();
  private h: () => number; private sol: (x: number, z: number) => number; private attente = 0; private numero = 0; private biome?: (x: number, z: number) => Biome; private autour?: Autour;

  constructor(routes: readonly TronconRoute[], sol: (x: number, z: number) => number, hasard: () => number = Math.random, biome?: (x: number, z: number) => Biome, autour?: Autour) {
    this.autour = autour; this.biome = biome; this.h = hasard; this.sol = sol;
    for (const r of routes) for (const c of [-1, 1]) {
      const t = c > 0 ? r.trottoirD : r.trottoirG; if (!t) continue;
      for (let i = 0; i < t.length; i++) {
        if (t[i] < HAUTEUR_TROTTOIR * 0.99) continue;
        const i0 = i; while (i + 1 < t.length && t[i + 1] >= HAUTEUR_TROTTOIR * 0.99) i++;
        if (r.points[i].s - r.points[i0].s < 14) continue;
        const n = this.trottoirs.push({ r, c, i0, i1: i, s0: r.points[i0].s, s1: r.points[i].s }) - 1, cles = new Set<string>();
        for (let k = i0; k <= i; k++) cles.add(this.cle(r.points[k].x, r.points[k].z));
        for (const q of cles) (this.grille.get(q) ?? this.grille.set(q, []).get(q)!).push(n);
      }
    }
  }
  /** Zone glissante : reprend les passants d'avant, chacun sur son trottoir. */
  reprendre(avant: Pietons): this {
    const cle = (t: Trottoir) => `${t.r.id},${t.c},${t.i0}`, rang = new Map(this.trottoirs.map((t, i) => [cle(t), i]));
    for (const g of avant.gens) { const t = rang.get(cle(avant.trottoirs[g.t])); if (t === undefined) g.actif = false; else { g.t = t; this.gens.push(g); } }
    return this;
  }
  private cle(x: number, z: number) { return Math.floor(x / 100) + "," + Math.floor(z / 100); }

  /** Relève une fois le passage entre les arbres et les façades : c'est là que l'on marche le plus volontiers. */
  private relever(T: Trottoir) {
    const n = Math.max(1, Math.ceil((T.s1 - T.s0) / MAILLE) + 1), brut = new Float32Array(n), vus = new Set<Obstacle>(), P = T.r.points, demi = T.r.largeur / 2; T.fond = new Float32Array(n); T.troncs = [];
    if (!this.autour) return; let k = T.i0;
    for (let i = 0; i < n; i++) {
      const s = Math.min(T.s1, T.s0 + i * MAILLE); while (k < T.i1 - 1 && P[k + 1].s < s) k++;
      const a = P[k], b = P[k + 1], f = (s - a.s) / Math.max(0.01, b.s - a.s), nx = -a.tz * T.c, nz = a.tx * T.c, x0 = a.x + (b.x - a.x) * f, z0 = a.z + (b.z - a.z) * f, sol0 = a.y + (b.y - a.y) * f;
      const gene = this.autour(x0 + nx * (demi + 3), z0 + nz * (demi + 3));
      for (const o of gene) if ((o.forme === undefined || o.forme === "rond") && !vus.has(o)) { const lat = (o.x - x0) * nx + (o.z - z0) * nz - demi, ds = (o.x - x0) * a.tx + (o.z - z0) * a.tz; if (Math.abs(ds) <= MAILLE && lat > -0.3 && lat < FOND_MAX + 1) { vus.add(o); T.troncs.push({ s: s + ds, lat, r: o.r }); } }
      for (let l = FACADE; l <= FOND_MAX + 0.01; l += 0.3) { const x = x0 + nx * (demi + l), z = z0 + nz * (demi + l); if (Math.abs(this.sol(x, z) - sol0) > 0.3 || gene.some((o) => distanceObstacle(o, x, z) < 0.5)) break; brut[i] = l; }
    }
    // On se rabat un peu avant ce qui avance sur le passage : le plus étroit à quatre mètres à la ronde.
    const R = Math.round(4 / MAILLE); for (let i = 0; i < n; i++) { let m = Infinity; for (let j = Math.max(0, i - R); j <= Math.min(n - 1, i + R); j++) m = Math.min(m, brut[j]); T.fond[i] = m; }
  }
  /** Jusqu'où l'on peut marcher vers les façades à cette abscisse ; 0 sans passage. */
  private fond(t: number, s: number): number { const T = this.trottoirs[t]; if (!T.fond) this.relever(T); return T.fond![Math.max(0, Math.min(T.fond!.length - 1, Math.round((s - T.s0) / MAILLE)))]; }

  /** Repère de la rue à l'abscisse du piéton. */
  private repere(p: Pieton) {
    const { r, c, i0, i1 } = this.trottoirs[p.t], P = r.points;
    while (p.k < i1 - 1 && P[p.k + 1].s < p.s) p.k++;
    while (p.k > i0 && P[p.k].s > p.s) p.k--;
    const a = P[p.k], b = P[p.k + 1], f = Math.min(1, Math.max(0, (p.s - a.s) / Math.max(0.01, b.s - a.s)));
    let tx = a.tx + (b.tx - a.tx) * f, tz = a.tz + (b.tz - a.tz) * f; const n = Math.hypot(tx, tz); tx /= n; tz /= n;
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f, tx, tz, nx: -tz * c, nz: tx * c, demi: r.largeur / 2 };
  }
  private poser(p: Pieton) {
    const q = this.repere(p), l = q.demi + p.lat;
    p.x = q.x + q.nx * l; p.z = q.z + q.nz * l;
    p.y = p.lat > 0.1 && p.lat < LARGEUR_TROTTOIR - 0.1 ? q.y + HAUTEUR_TROTTOIR : this.sol(p.x, p.z);
    // Rive du trottoir : le pied monte ou descend la marche en une demi-foulée, sans saut.
    const e = p.lat - LARGEUR_TROTTOIR; if (e > -0.15 && e < 0.15) { const l2 = q.demi + LARGEUR_TROTTOIR + 0.2, bas = this.sol(q.x + q.nx * l2, q.z + q.nz * l2); p.y = q.y + HAUTEUR_TROTTOIR + (bas - q.y - HAUTEUR_TROTTOIR) * ((e + 0.15) / 0.3); }
    return q;
  }

  /** Où faire venir quelqu'un : près de ceux qui viennent d'arriver, sinon le meilleur de quelques endroits tirés au hasard : proche du joueur, devant lui, devant un commerce, sans foule. */
  private choisir(proches: number[], x: number, z: number, dMin: number): { t: number; s: number } {
    const A = this.appel; if (A && A.n > 0) { A.n--; const T = this.trottoirs[A.t], s = A.s + (this.h() < 0.5 ? -1 : 1) * (1.8 + this.h() * 3.4); if (T && s > T.s0 + 1.5 && s < T.s1 - 1.5) return { t: A.t, s }; }
    let mieux = { t: proches[0], s: 0 }, note = -Infinity;
    for (let i = 0; i < 7; i++) {
      const t = proches[Math.floor(this.h() * proches.length)], T = this.trottoirs[t], s = T.s0 + 1.5 + this.h() * (T.s1 - T.s0 - 3), P = T.r.points; let a = T.i0, b = T.i1; while (b - a > 1) { const m = (a + b) >> 1; if (P[m].s < s) a = m; else b = m; }
      const q = P[a], l = (T.r.largeur / 2 + 2) * T.c, px = q.x + q.tx * (s - q.s) - q.tz * l, pz = q.z + q.tz * (s - q.s) + q.tx * l, dx = px - x, dz = pz - z, d = Math.hypot(dx, dz); let foule = 0; for (const g of this.gens) if (g.actif && Math.abs(g.x - px) < 9 && Math.abs(g.z - pz) < 9) foule++;
      const n = this.h() * 0.5 - (d < dMin || d > LOIN - 3 ? 4 : d / LOIN) + 0.45 * ((dx * this.ici.ax + dz * this.ici.az) / Math.max(1, d)) + (this.commercant(px, pz) ? 0.6 : 0) - (foule >= GRAPPE ? 1.5 : 0); if (n > note) { note = n; mieux = { t, s }; }
    }
    this.appel = { ...mieux, n: this.h() < 0.55 ? 1 + Math.floor(this.h() * 2) : 0 }; return mieux;
  }
  private naitre(x: number, z: number, effectif: number, dMin: number, menaces: readonly Menace[]) {
    const cx = Math.floor(x / 100), cz = Math.floor(z / 100), proches = new Set<number>();
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const n of this.grille.get(cx + i + "," + (cz + j)) ?? []) proches.add(n);
    if (!proches.size) return;
    const { t, s } = this.choisir([...proches], x, z, dMin), T = this.trottoirs[t];
    const P0 = T.r.points[T.i0], habiller = (age?: Age) => tirerTenue(this.h, { age, milieu: milieuDe(this.biome?.(P0.x, P0.z), this.h) });
    const libre = () => { let p = this.gens.find((g) => !g.actif); if (!p && this.gens.length < effectif) this.gens.push((p = {} as Pieton)); return p; };
    // Deux sur trois longent les façades, derrière les arbres ; les autres restent sur le trottoir, devant.
    const F = this.fond(t, s), facade = F >= FACADE + 0.25 && this.h() < 0.68, voie = (l: number) => (facade ? Math.min(F - 0.2, FACADE + 0.15 + l * (F - FACADE) * 0.75) : l);
    const creer = (o: Partial<Pieton>) => {
      const p = libre(); if (!p) return; const tenue = o.tenue ?? habiller();
      Object.assign(p, { actif: true, t, s, lat: facade ? voie(this.h()) : 0.65 + this.h() * 1.05, sens: this.h() < 0.5 ? 1 : -1, allure: (1.05 + this.h() * 0.55) * rythme(tenue.age), phase: this.h() * 6.28, pose: "marche", fuite: 0, tenue, k: T.i0, numero: ++this.numero, avec: undefined, avecNo: 0, main: 0, refuge: 0, evite: 0, veille: this.h() * 0.4, droit: 1, va: undefined, vb: undefined }, humeur(this.h), o);
      p.voie = p.lat; p.vit = p.pose === "marche" ? p.allure : 0;
      const q = this.poser(p), d = Math.hypot(p.x - x, p.z - z);
      if (d < dMin || d > LOIN || menaces.some((m) => Math.hypot(p.x - m.x, p.z - m.z) < 5 + 2.7 * Math.hypot(m.vx, m.vz)) || this.gens.some((g) => g !== p && g.actif && g.t === t && Math.abs(g.s - p.s) < 0.6 && Math.abs(g.lat - p.lat) < 0.5)) { p.actif = false; return; }
      p.cap = Math.atan2(q.tx * p.sens, -q.tz * p.sens); return p;
    };
    const sorte = this.h(), ici = T.r.points.find((q) => q.s >= s) ?? P0, ecole = this.ecoles.some((e) => Math.hypot(e.x - ici.x, e.z - ici.z) < 170), enfants = enfantsDehors(this.heure) * (ecole ? 0.1 + 0.6 * enfantsDehors(this.heure, true) : 0.1);
    // Un enfant marche toujours avec un adulte, du côté des façades.
    if (this.h() < enfants) { const l = facade && F > FACADE + 0.85 ? FACADE + 0.1 : 0.7, a = creer({ lat: l }); if (a) { a.allure *= 0.85; creer({ lat: l + 0.5, sens: a.sens, allure: a.allure, avec: a, avecNo: a.numero, tenue: habiller("enfant") }); } }
    else if (sorte < 0.14) { if (creer({ pose: "discute", sens: 1, lat: facade ? voie(0.6) : 0.95, s: s - 0.42 })) creer({ pose: "discute", sens: -1, lat: facade ? voie(0.6) : 0.95, s: s + 0.42 }); }
    else if (sorte < 0.24) creer({ pose: "telephone", lat: facade ? voie(1) : 2.25 });
    else if (sorte < 0.42) { const l = facade && F > FACADE + 0.95 ? FACADE + 0.1 : 0.62, a = creer({ lat: l }); if (a) creer({ lat: l + 0.66, sens: a.sens, allure: a.allure, avec: a, avecNo: a.numero, tenue: habiller(a.tenue.age) }); }
    else creer({});
  }

  /** @param effectif nombre visé autour du joueur. @param cap où il regarde : on vient surtout devant lui. */
  pas(dt: number, x: number, z: number, effectif: number, menaces: readonly Menace[], cap?: number) {
    let actifs = 0; for (const p of this.gens) p.main = 0;
    if (cap !== undefined) { this.ici.ax = Math.sin(cap); this.ici.az = -Math.cos(cap); }
    for (const p of this.gens) {
      if (!p.actif) continue;
      if (Math.hypot(p.x - x, p.z - z) > OUBLI) { p.actif = false; continue; }
      actifs++; this.avancer(p, dt, menaces);
    }
    // Rue vide (arrivée en ville par la carte) : peuplée d'un coup ; ensuite les nouveaux arrivent de loin.
    if ((this.attente -= dt) > 0) return;
    this.attente = 0.15;
    const vide = actifs === 0;
    for (let i = 0; i < (vide ? effectif * 2 : 2) && this.gens.reduce((n, g) => n + +g.actif, 0) < effectif; i++) this.naitre(x, z, effectif, vide ? 6 : PRES + 30, menaces);
  }

  /** Quelqu'un arrive en face ou traîne devant : léger pas de côté, puis retour à sa ligne. */
  private croiser(p: Pieton, dt: number) {
    if ((p.veille -= dt) > 0) return; p.veille = 0.35; let vise = 0;
    for (const g of this.gens) {
      if (g === p || !g.actif || g.t !== p.t || g.avec === p) continue;
      const d = (g.s - p.s) * p.sens, e = p.lat - g.lat; if (d < 0.2 || d > 4 || Math.abs(e) > 0.75) continue;
      vise = (Math.abs(e) > 0.08 ? Math.sign(e) : p.sens) * 0.6; break;
    }
    p.evite += (vise - p.evite) * (vise ? 0.6 : 0.25);
  }

  private avancer(p: Pieton, dt: number, menaces: readonly Menace[]) {
    const T = this.trottoirs[p.t], q = this.repere(p), max = Math.max(LAT_MAX, this.fond(p.t, p.s));
    const marche = p.pose === "marche", chef = p.avec?.actif && p.avec.numero === p.avecNo && p.avec.t === p.t && marche ? p.avec : null;
    const enfant = p.tenue.age === "enfant";
    // Plus d'adulte à ses côtés (parti au loin) : l'enfant s'en va avec lui.
    if (enfant && !(p.avec?.actif && p.avec.numero === p.avecNo)) { p.actif = false; return; }
    if (flaner(p, dt, this.h, marche) && !chef && this.h() < 0.16) p.sens = -p.sens;
    // À deux, on règle son pas sur l'autre : mêmes départs, mêmes arrêts, demi-tours ensemble.
    if (chef) { p.sens = chef.sens; p.pause = chef.pause; p.elan = chef.elan; if (p.pause > 0 && p.geste !== "telephone") p.vise = 0.9 * p.sens * T.c; }
    else if (marche) this.croiser(p, dt);
    const F = this.fond(p.t, p.s), derriere = p.voie > FACADE - 0.1 && F >= FACADE;
    // Passage bouché devant les façades : on revient le long de la bordure, puis on y retourne.
    const base = p.voie > FACADE - 0.1 && !derriere ? 0.7 + (p.voie - FACADE) * 0.3 : p.voie;
    const voie = marche ? Math.max(derriere ? FACADE - 0.05 : 0.45, Math.min(derriere ? F : 1.95, base + (chef ? derive(chef, enfant ? 0.34 : 0.2) : derive(p, 0.34)) + p.evite)) : p.voie;
    let vs = marche ? p.sens * p.allure * p.elan * p.droit : 0, vl = Math.max(-0.45, Math.min(0.45, (voie - p.lat) * 0.9)) * (marche ? Math.min(1, p.elan) : 1), urgent = false;
    if (chef) vs += Math.max(-0.8, Math.min(0.8, (chef.s + derive(p, 0.14) - p.s) * 1.1));
    if (p.pose !== "marche" && Math.abs(p.voie - p.lat) < 0.05) vl = 0;
    // Tronc, lampadaire ou panneau : on vise sa ligne, mais du même côté de l'obstacle jusqu'à l'avoir passé. Une poussée relâchée dès l'écart suffisant ferait trembler.
    if (marche) {
      let ligne = voie, gene = false;
      for (const o of T.troncs!) {
        const ds = o.s - p.s, e = p.lat - o.lat, large = o.r + 0.42; if (Math.abs(ds) > 1.8) continue;
        const w = Math.abs(e) > 0.05 ? Math.sign(e) : -1, bord = o.lat + w * (large + 0.04); if ((ligne - bord) * w >= 0) continue;
        ligne = bord; gene = true; if (Math.abs(ds) < large + 0.15 && ds * vs > 0) vs *= Math.max(0, Math.min(1, (Math.abs(e) - o.r - 0.1) / 0.3));
      }
      if (gene) vl = Math.max(-0.9, Math.min(0.9, (ligne - p.lat) * 2.2)) * (p.pause > 0 ? Math.min(1, p.elan) : 1);
    }
    for (const m of menaces) {
      const dx = p.x - m.x, dz = p.z - m.z; if (dx * dx + dz * dz > (enfant ? 8100 : 2500)) continue;
      const v = Math.hypot(m.vx, m.vz), roule = v > 1.2;
      // Axe de la trajectoire (ou du véhicule arrêté), écart du piéton à cet axe.
      const ax = roule ? m.vx / v : Math.sin(m.cap), az = roule ? m.vz / v : -Math.cos(m.cap), long = dx * ax + dz * az, trav = dx * -az + dz * ax;
      const biais = Math.abs(ax * Math.sin(m.cap) - az * Math.cos(m.cap)), cote = Math.sqrt(Math.max(0, 1 - biais * biais));
      const large = m.dl * biais + m.dL * cote, longueur = m.dL * biais + m.dl * cote, marge = large + (roule ? 0.65 : 0.6) + (enfant ? 0.12 : 0);
      // Véhicule arrêté : une fois à côté, on le longe sans se rapprocher, au lieu d'entrer et de sortir sans cesse du couloir.
      if (!roule && Math.abs(trav) >= marge && Math.abs(trav) < marge + 0.25 && Math.abs(long) < longueur + 2.2) {
        const c = Math.sign(trav), nx = -az * c, nz = ax * c, ns = nx * q.tx + nz * q.tz, nl = nx * q.nx + nz * q.nz, va = vs * ns + vl * nl; if (va < 0) { const k = va * (1 - (Math.abs(trav) - marge) / 0.25); vs -= ns * k; vl -= nl * k; }
      }
      if (Math.abs(trav) >= marge || long < -longueur - 0.5 || long > longueur + (roule ? 1 + v * (enfant ? 2.7 : 1.9) : 2.2)) continue;
      // Deux côtés possibles : le plus proche qui reste dans l'emprise.
      let mieux: { ds: number; dl: number; d: number; bord?: number } | null = null;
      for (const w of [-1, 1]) {
        const e = w * marge * 1.05 - trav, ex = -az * e, ez = ax * e, ds = ex * q.tx + ez * q.tz; let dl = ex * q.nx + ez * q.nz;
        // Trottoir juste assez large : l'enfant se range tout au bord, et ne change pas d'avis en route.
        const bord = w * (ax * q.nz - az * q.nx) > 0 ? 1 : -1, garde = enfant && roule && p.refuge === bord;
        if (enfant) { const v = p.lat + dl, vise = Math.max(LAT_ENFANT, Math.min(max, v)); if (Math.abs(v - vise) < (garde ? 0.6 : 0.5)) dl = vise - p.lat; }
        if (p.lat + dl < (enfant ? LAT_ENFANT : LAT_MIN) || p.lat + dl > max || p.s + ds < T.s0 || p.s + ds > T.s1) continue;
        if (!mieux || garde || Math.abs(e) < mieux.d) mieux = { ds, dl, d: Math.abs(e), bord }; if (garde) break;
      }
      if (!mieux) mieux = { ds: (long >= 0 ? 1 : -1) * (ax * q.tx + az * q.tz) * 3, dl: 0, d: 3 };
      if (roule) p.refuge = mieux.bord;
      const delai = roule ? Math.max(0.05, (long - longueur) / v - 0.25) : 0.7, f = Math.max(roule ? 1.6 : 0.8, Math.min(7, mieux.d / delai)) / Math.max(0.01, mieux.d), borne = Math.min(f, 1 / dt);
      // Devant un véhicule arrêté, on se décale d'abord et on n'avance qu'ensuite : sinon on frôle le pare-chocs en biais.
      vs = mieux.ds * borne + (roule ? 0 : vs * Math.min(1, Math.max(0, (Math.abs(long) - longueur - 0.5) / 1.5))); vl = mieux.dl * borne; urgent ||= roule; break;
    }
    if (urgent) { p.fuite = 0.6; if (p.pose !== "marche") p.pose = "marche"; } else if ((p.fuite = Math.max(0, p.fuite - dt)) === 0) p.refuge = 0;
    [vs, vl] = lisserPas(p, vs, vl, dt, urgent);
    p.s += vs * dt; p.lat += vl * dt; if (enfant) p.lat = Math.max(LAT_ENFANT, p.lat);
    if (chef && enfant && !urgent && chef.fuite <= 0 && Math.abs(chef.s - p.s) < 0.4 && Math.abs(p.lat - chef.lat - 0.5) < 0.22) { p.main = -p.sens * T.c; chef.main = -p.main; }
    // Bout du trottoir : on s'y arrête un instant avant de rebrousser chemin.
    const bout = p.s < T.s0 + 0.8 ? 1 : p.s > T.s1 - 0.8 ? -1 : 0;
    if (bout) { p.s = Math.max(T.s0, Math.min(T.s1, p.s)); if (p.sens !== bout) { p.sens = bout; if (!urgent && marche && !chef) { arreter(p, 0.8 + this.h() * 3); p.elan = 0; } } }
    const v = Math.hypot(vs, vl); p.vit += (v - p.vit) * Math.min(1, dt * 8);
    p.phase = (p.phase + (p.vit * dt * 6.283) / ((0.9 + 0.35 * p.vit) * foulee(p.tenue))) % 6.2832;
    // Arrêté, on garde le cap, sauf devant une vitrine ; en repartant, on se tourne avant d'avancer.
    const vitrine = p.pause > 0 && p.geste === "vitrine", fixe = p.pause > 0 && !vitrine && v < 0.3; p.droit = 1;
    if (!fixe) {
      // Lent, on regarde le long de la rue ; lancé, là où l'on va. Passage fondu : un seuil franc ferait osciller les marcheurs lents.
      const f = Math.max(0, Math.min(1, (v - 0.3) / 0.5)), le = vs * f + p.sens * 0.5 * (1 - f), tr = vl * f, allant = Math.atan2(le * q.tx + tr * q.nx, -(le * q.tz + tr * q.nz));
      const vise = vitrine && v < 0.5 ? Math.atan2(q.nx, -q.nz) : p.pose === "marche" ? allant : p.pose === "discute" ? Math.atan2(q.tx * p.sens, -q.tz * p.sens) : Math.atan2(-q.nx, q.nz);
      p.droit = tourner(p, vise, dt, urgent); if (urgent) p.droit = 1;
    }
    this.poser(p);
  }
}
