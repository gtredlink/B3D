// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Lieux où se rendent les clients du taxi (gare, hôpital, marché, plage, point de vue…) et raisons de s'y faire conduire.
 * Données pures : le placement est dans `carte/mondeProcedural.ts`, le décor dans `modeleLieux.ts`.
 */
import type { Anse } from "./carte/rivages.ts";
import type { Obstacle } from "./chocs.ts";
import type { PointRelais } from "./livraisons.ts";

export type GenreLieu = "gare" | "hopital" | "medecin" | "pharmacie" | "supermarche" | "marche" | "hotel" | "restaurant" | "plage" | "musee"
  | "panorama" | "refuge" | "phare" | "port" | "ecole" | "cinema" | "stade" | "mairie" | "quartier" | "bureaux";

export interface LieuTaxi extends PointRelais {
  genre: GenreLieu;
  /** Distance (m) du centre de l'aire à sa rive : l'abri et le décor commencent juste derrière, sur la droite. */
  bord: number;
  /** Plage : relief retouché et ligne d'eau. */
  anse?: Anse;
  /** Plage loin de tout : ni buvette, ni cabines, ni transats, et presque personne. */
  sauvage?: true;
}

interface Genre { nom: string; teinte: number; /** Tracé du pictogramme, grille de 24. */ picto: string; /** Décor propre au genre, demi-emprises (m) en profondeur et en longueur. */ dl: number; dL: number }
export const GENRES: Record<GenreLieu, Genre> = {
  gare: { nom: "Gare", teinte: 0x3a4a9c, dl: 0.55, dL: 1.7, picto: "M6 3h12v13l-2 2H8l-2-2zM8 5v5h8V5zM8 12h2v2H8zM14 12h2v2h-2zM7 22l2-3h6l2 3h-2l-1-1.5h-4L9 22z" },
  hopital: { nom: "Hôpital", teinte: 0x1d6fb8, dl: 0.6, dL: 2.1, picto: "M5 3h4v7h6V3h4v18h-4v-7H9v7H5z" },
  medecin: { nom: "Cabinet médical", teinte: 0x2a93a8, dl: 0.55, dL: 1.8, picto: "M8 3h8v4h5v13H3V7h5zM10 5v2h4V5zM10.7 9.500v2.700H8v2.600h2.700v2.700h2.600v-2.700H16v-2.600h-2.700V9.500z" },
  pharmacie: { nom: "Pharmacie", teinte: 0x1f9d4d, dl: 0.55, dL: 1.6, picto: "M8.500 2h7v6.500H22v7h-6.500V22h-7v-6.500H2v-7h6.500z" },
  supermarche: { nom: "Supermarché", teinte: 0xc2562a, dl: 0.75, dL: 2.0, picto: "M1 4h4l1 3h16l-3 9H8L4.200 6H1zM9 17.500a2 2 0 1 0 .01 0zM17 17.500a2 2 0 1 0 .01 0z" },
  marche: { nom: "Marché", teinte: 0xc98a1b, dl: 0.75, dL: 2.0, picto: "M4 3h16l2 6a2.500 2.500 0 0 1-5 0 2.500 2.500 0 0 1-5 0 2.500 2.500 0 0 1-5 0 2.500 2.500 0 0 1-5 0zM4 13h2v3h12v-3h2v8h-2v-3H6v3H4z" },
  hotel: { nom: "Hôtel", teinte: 0x7a4a9a, dl: 0.65, dL: 2.0, picto: "M2 5h2v9h7V8h7a4 4 0 0 1 4 4v8h-2v-3H4v3H2zM7.500 8a2.400 2.400 0 1 0 .01 0z" },
  restaurant: { nom: "Restaurant", teinte: 0xb23a48, dl: 0.75, dL: 2.1, picto: "M5 2h1.500v6h1.200V2h1.600v6h1.200V2H12v7a3.500 3.500 0 0 1-2.300 3.300V22H7.300v-9.700A3.500 3.500 0 0 1 5 9zM15 2c3 1 4 5 4 11h-1.700v9H15z" },
  plage: { nom: "Plage", teinte: 0x1ba3b5, dl: 0.75, dL: 2.1, picto: "M12 2a10 9 0 0 1 10 9.500h-9V19h6v2.500H5V19h6v-7.500H2A10 9 0 0 1 12 2z" },
  musee: { nom: "Musée", teinte: 0x7b6240, dl: 0.6, dL: 2.0, picto: "M12 2l10 5v2H2V7zM4 10h3v8H4zM10.500 10h3v8h-3zM17 10h3v8h-3zM2 19h20v3H2z" },
  panorama: { nom: "Point de vue", teinte: 0x3f7d4a, dl: 0.55, dL: 2.0, picto: "M1 20L9 7l4 6.500 2-3L23 20zM18 3a2.700 2.700 0 1 0 .01 0z" },
  refuge: { nom: "Refuge", teinte: 0x6b4a2e, dl: 0.55, dL: 1.9, picto: "M10 1h2l1 2.500L22 21H2l9-17.500zM12 11l-4.500 8h9z" },
  phare: { nom: "Phare côtier", teinte: 0xb8322c, dl: 0.75, dL: 1.9, picto: "M10 2h4v2h1v4h-1l2 11h2v3H6v-3h2l2-11H9V4h1zM2 4l5 1.500v1L2 8zM22 4l-5 1.500v1L22 8z" },
  port: { nom: "Port", teinte: 0x1f4e79, dl: 0.65, dL: 2.0, picto: "M12 1.500a3 3 0 0 1 1.300 5.700V10H17v2h-3.700v7.200c2.900-.4 4.900-2.400 5.300-5l-1.900.7 2.600-4.700L22 15l-1.500-.5C19.800 19 16.500 22 12 22s-7.800-3-8.500-7.500L2 15l2.700-4.800 2.600 4.700-1.900-.7c.4 2.600 2.400 4.600 5.300 5V12H7v-2h3.700V7.200A3 3 0 0 1 12 1.500zM12 3.500a1 1 0 1 0 .01 0z" },
  ecole: { nom: "École", teinte: 0xd08a12, dl: 0.55, dL: 2.0, picto: "M12 4l11 5-11 5L1 9zM5 12.500l7 3.200 7-3.200V17c-2 2-4 3-7 3s-5-1-7-3z" },
  cinema: { nom: "Cinéma", teinte: 0x8a1f3d, dl: 0.6, dL: 2.0, picto: "M3 10h18v11H3zM3 7.500L20 3l.8 2.500L3.800 10zM10 12v7l6-3.500z" },
  stade: { nom: "Autodrome", teinte: 0x2b2f38, dl: 0.7, dL: 2.0, picto: "M4 2h2v20H4zM7 3h3.500v3.700H7zM14 3h3.500v3.700H14zM10.500 6.700H14v3.700h-3.500zM17.500 6.700H21v3.700h-3.500zM7 10.400h3.500V14H7zM14 10.400h3.500V14H14z" },
  mairie: { nom: "Mairie", teinte: 0x35557d, dl: 0.6, dL: 1.9, picto: "M11 1h6v3h-4v2l8 4v2H3v-2l8-4zM4 13h3v6H4zM10.500 13h3v6h-3zM17 13h3v6h-3zM2 20h20v2H2z" },
  quartier: { nom: "Quartier d'habitation", teinte: 0x5c7a3a, dl: 0.55, dL: 2.0, picto: "M12 3l10 9h-3v9h-5v-6h-4v6H5v-9H2z" },
  bureaux: { nom: "Bureaux", teinte: 0x4d5a6b, dl: 0.6, dL: 2.0, picto: "M5 2h14v20h-5v-4h-4v4H5zM8 5v2h2V5zM14 5v2h2V5zM8 9v2h2V9zM14 9v2h2V9zM8 13v2h2v-2zM14 13v2h2v-2z" },
};

const TRACES = new Map<GenreLieu, Path2D>();
/** Pictogramme centré en (x, y), de côté `t`, dans la couleur de remplissage courante. */
export function dessinerPicto(c: CanvasRenderingContext2D, genre: GenreLieu, x: number, y: number, t: number) {
  if (typeof Path2D === "undefined") return; // sans navigateur (tests)
  let p = TRACES.get(genre);
  if (!p) TRACES.set(genre, (p = new Path2D(GENRES[genre].picto)));
  c.save(); c.translate(x - t / 2, y - t / 2); c.scale(t / 24, t / 24); c.fill(p, "evenodd"); c.restore();
}

/** Repère du décor : `av` = recul derrière la rive de l'aire ; l'abri et son panneau d'un côté, l'élément du genre de l'autre. */
export const DECOR_LIEU = { recul: 0.75, abri: { dl: 0.7, dL: 2.15, z: -2.1 }, element: { z: 2.7 } } as const;
/** Emprise à garder libre derrière la rive : profondeur, et demi-longueur le long de la route. */
export const EMPRISE_LIEU = { profondeur: 2.4, demi: 5.2 } as const;

export function obstaclesLieu(l: LieuTaxi): Obstacle[] {
  const s = Math.sin(l.cap), c = Math.cos(l.cap), { abri, element, recul } = DECOR_LIEU, g = GENRES[l.genre];
  const boite = (lz: number, dl: number, dL: number, nom: string): Obstacle => {
    const lx = l.bord + recul + dl; return { forme: "boite", x: l.x + c * lx - s * lz, z: l.z + s * lx + c * lz, cap: l.cap, dl, dL, nom };
  };
  return [boite(abri.z, abri.dl, abri.dL, "l'abri du taxi"), boite(element.z, g.dl, g.dL, "le mobilier du lieu")];
}

/** Profils : temps visé, sensibilité aux secousses, prime de rapidité et pourboire maximal (parts de la récompense). */
export type ProfilTaxi = "presse" | "fragile" | "urgence" | "touriste";
export interface Profil { nom: string; temps: number; confort: number; rapide: number; pourboire: number; accueil: string }
export const PROFIL_COURANT: Omit<Profil, "nom"> = { temps: 1, confort: 1, rapide: 0.2, pourboire: 0.25, accueil: "Client à bord, conduisez en douceur" };
export const PROFILS: Record<ProfilTaxi, Profil> = {
  presse: { nom: "Pressé", temps: 0.88, confort: 0.9, rapide: 0.35, pourboire: 0.15, accueil: "Client à bord, le temps presse" },
  fragile: { nom: "Fragile", temps: 1.15, confort: 1.5, rapide: 0.1, pourboire: 0.4, accueil: "Client à bord, conduisez en douceur" },
  urgence: { nom: "Urgence", temps: 0.92, confort: 1.25, rapide: 0.35, pourboire: 0.25, accueil: "Urgence à bord : vite, mais sans secousses" },
  touriste: { nom: "Touriste", temps: 1.35, confort: 0.6, rapide: 0.1, pourboire: 0.35, accueil: "Client à bord, prenez le temps d'admirer la vue" },
};
export const profilDe = (p?: ProfilTaxi) => (p ? PROFILS[p] : PROFIL_COURANT);

export interface MotifTaxi {
  raison: string;
  de: readonly GenreLieu[]; vers: readonly GenreLieu[];
  /** Client et nombre de personnes. */
  clients: readonly (readonly [string, number])[];
  profil?: ProfilTaxi;
}
export const MOTIFS: readonly MotifTaxi[] = [
  { raison: "Urgences : le bébé arrive !", de: ["quartier", "hotel", "supermarche", "bureaux"], vers: ["hopital"], clients: [["Femme enceinte", 1], ["Futurs parents", 2]], profil: "urgence" },
  { raison: "Urgences : une mauvaise chute", de: ["stade", "plage", "refuge", "panorama", "ecole"], vers: ["hopital"], clients: [["Blessé qui serre les dents", 1]], profil: "urgence" },
  { raison: "Garde de nuit à l'hôpital", de: ["quartier", "restaurant"], vers: ["hopital"], clients: [["Médecin de garde", 1], ["Deux infirmières", 2]], profil: "presse" },
  { raison: "Visite à un proche hospitalisé", de: ["gare", "quartier", "hotel"], vers: ["hopital"], clients: [["Visiteuse inquiète", 1], ["Famille au complet", 4]] },
  { raison: "Sortie d'hôpital, retour à la maison", de: ["hopital"], vers: ["quartier"], clients: [["Convalescent", 1], ["Jeunes parents et leur bébé", 3]], profil: "fragile" },
  { raison: "Rendez-vous chez le médecin", de: ["quartier", "bureaux", "hotel", "ecole"], vers: ["medecin"], clients: [["Retraité enrhumé", 1], ["Mère et enfant fiévreux", 2]], profil: "fragile" },
  { raison: "Ordonnance à retirer", de: ["medecin", "hopital", "quartier"], vers: ["pharmacie"], clients: [["Patiente fatiguée", 1]], profil: "fragile" },
  { raison: "Train à prendre", de: ["quartier", "hotel", "bureaux", "mairie", "musee"], vers: ["gare"], clients: [["Voyageur pressé", 1], ["Deux collègues", 2], ["Famille au complet", 4]], profil: "presse" },
  { raison: "Arrivée en train, direction l'hôtel", de: ["gare"], vers: ["hotel"], clients: [["Touriste perdu", 1], ["Couple en week-end", 2], ["Famille avec enfant", 3]], profil: "touriste" },
  { raison: "Retour de voyage, enfin la maison", de: ["gare", "port"], vers: ["quartier"], clients: [["Voyageuse et ses valises", 1], ["Famille au complet", 4]] },
  { raison: "Bateau à ne pas manquer", de: ["gare", "hotel", "quartier"], vers: ["port"], clients: [["Voyageur pressé", 1], ["Trois musiciens", 3]], profil: "presse" },
  { raison: "Escale : une journée à terre", de: ["port"], vers: ["marche", "musee", "restaurant", "plage"], clients: [["Marin en permission", 1], ["Couple de croisiéristes", 2], ["Groupe de touristes", 4]], profil: "touriste" },
  { raison: "Courses faites, retour à la maison", de: ["supermarche", "marche"], vers: ["quartier"], clients: [["Cliente bien chargée", 1], ["Famille avec enfant", 3], ["Colocataires affamés", 4]] },
  { raison: "Courses de la semaine", de: ["quartier"], vers: ["supermarche", "marche"], clients: [["Retraitée bavarde", 1], ["Jeune couple", 2]] },
  { raison: "Produits frais à choisir au marché", de: ["restaurant", "hotel"], vers: ["marche"], clients: [["Cheffe cuisinière", 1]], profil: "presse" },
  { raison: "Réunion qui commence bientôt", de: ["gare", "hotel", "quartier"], vers: ["bureaux", "mairie"], clients: [["Cadre en retard", 1], ["Deux collègues", 2]], profil: "presse" },
  { raison: "Journée finie, retour à la maison", de: ["bureaux", "ecole", "mairie"], vers: ["quartier"], clients: [["Employée fatiguée", 1], ["Deux collègues", 2]] },
  { raison: "Mariage à la mairie", de: ["quartier", "hotel"], vers: ["mairie"], clients: [["Témoin en retard", 1], ["Futurs mariés", 2], ["Famille au complet", 4]], profil: "presse" },
  { raison: "Papiers à signer à la mairie", de: ["quartier", "bureaux"], vers: ["mairie"], clients: [["Retraitée bavarde", 1], ["Jeune couple", 2]] },
  { raison: "Lune de miel au point de vue", de: ["hotel", "mairie", "gare"], vers: ["panorama"], clients: [["Jeunes mariés", 2]], profil: "touriste" },
  { raison: "Photos au coucher du soleil", de: ["quartier", "hotel", "gare", "plage"], vers: ["panorama", "phare"], clients: [["Photographe amateur", 1], ["Bande d'amis", 4]], profil: "touriste" },
  { raison: "Départ en randonnée", de: ["gare", "hotel", "quartier"], vers: ["refuge"], clients: [["Guide de montagne", 1], ["Deux randonneurs", 2], ["Quatre grimpeurs", 4]] },
  { raison: "Retour de randonnée, jambes en coton", de: ["refuge", "panorama"], vers: ["hotel", "gare", "quartier"], clients: [["Randonneuse épuisée", 1], ["Deux randonneurs", 2]] },
  { raison: "Journée à la plage", de: ["quartier", "hotel", "gare"], vers: ["plage"], clients: [["Nageuse matinale", 1], ["Trois surfeurs", 3], ["Famille avec enfant", 3]], profil: "touriste" },
  { raison: "Retour de plage, du sable partout", de: ["plage"], vers: ["hotel", "quartier", "gare"], clients: [["Vacancier bronzé", 1], ["Trois surfeurs", 3], ["Famille avec enfant", 3]] },
  { raison: "Table réservée au restaurant", de: ["quartier", "hotel", "bureaux", "cinema"], vers: ["restaurant"], clients: [["Critique culinaire", 1], ["Couple en week-end", 2], ["Bande d'amis", 4]] },
  { raison: "Fin de repas, plus question de conduire", de: ["restaurant"], vers: ["quartier", "hotel"], clients: [["Convive raisonnable", 1], ["Deux collègues", 2], ["Bande d'amis", 4]], profil: "fragile" },
  { raison: "Séance de cinéma dans un instant", de: ["quartier", "restaurant", "hotel"], vers: ["cinema"], clients: [["Cinéphile", 1], ["Jeune couple", 2]], profil: "presse" },
  { raison: "Sortie de cinéma", de: ["cinema"], vers: ["quartier", "restaurant", "hotel"], clients: [["Cinéphile", 1], ["Jeune couple", 2], ["Bande d'amis", 4]] },
  { raison: "La cloche de l'école va sonner", de: ["quartier", "gare"], vers: ["ecole"], clients: [["Institutrice en retard", 1], ["Mère et ses jumeaux", 3]], profil: "presse" },
  { raison: "Sortie d'école", de: ["ecole"], vers: ["quartier"], clients: [["Instituteur sans voiture", 1], ["Mère et ses jumeaux", 3]] },
  { raison: "Course automobile à ne pas rater", de: ["gare", "hotel", "quartier"], vers: ["stade"], clients: [["Pilote sans volant", 1], ["Deux supporters", 2], ["Équipe de mécanos", 4]], profil: "presse" },
  { raison: "Fin de course, les oreilles qui sifflent", de: ["stade"], vers: ["gare", "hotel", "restaurant", "quartier"], clients: [["Pilote sans volant", 1], ["Deux supporters", 2], ["Équipe de mécanos", 4]] },
  { raison: "Visite du musée", de: ["gare", "hotel", "ecole", "quartier"], vers: ["musee"], clients: [["Étudiante en histoire", 1], ["Couple en week-end", 2], ["Famille avec enfant", 3]], profil: "touriste" },
  { raison: "Relève du gardien de phare", de: ["quartier", "port"], vers: ["phare"], clients: [["Gardien de phare", 1]] },
  { raison: "Tour des curiosités de l'île", de: ["hotel", "gare", "port", "phare", "panorama", "musee"], vers: ["phare", "panorama", "plage", "musee"], clients: [["Touriste perdu", 1], ["Couple en week-end", 2], ["Famille avec enfant", 3], ["Groupe de touristes", 4]], profil: "touriste" },
];
/** Sans lieux (piste d'essai), les clients visitent les installations d'un relais à l'autre. */
export const MOTIF_PISTE: MotifTaxi = { raison: "Visite de la piste d'essai", de: [], vers: [], clients: [["Pilote sans volant", 1], ["Touriste perdu", 1], ["Deux collègues", 2], ["Trois musiciens", 3], ["Équipe de mécanos", 4]] };
