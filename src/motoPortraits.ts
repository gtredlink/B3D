// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Portraits de motos : ce qui rend un modèle reconnaissable et ne se partage pas. Ce fichier porte les types et le registre ;
 * les portraits sont dans src/portraitsMoto/, un fichier par famille, et ne se servent que des outils reçus (`OutilsMoto`).
 *
 * REPÈRES. Mètres réels, z vers l'arrière (roue avant en G.zAv, arrière en G.zAr), y au-dessus du sol, x ≥ 0 côté droit.
 *
 * ORDRE DE TRAVAIL
 * 1. Photos : `python3 .reprise/refs-ov.py chercher id "requête"` puis `prendre id profil n°` (profil au téléobjectif, face, dos).
 * 2. `python3 .reprise/redresse.py id profil` donne une règle en pixels ; relancé avec centre et rayon des deux pneus, il ramène la
 *    photo dans le repère de la moto, quadrillée tous les 10 cm : les contours se lisent directement en (z, y).
 * 3. Une `surface` par zone (quelques points connus en 3D, le reste est tendu entre eux), puis des `peau` : contours lus sur la photo.
 *    `corps` tend un volume fermé entre une ligne haute et une ligne basse (réservoir, coque, selle).
 * 4. `node .reprise/planche-motos.mjs id --nu --vues=profil,av,face,ar` puis `python3 .reprise/regard-moto.py id` : photo et jeu en regard.
 * 5. `npm run vehicule -- id`, `node --test tests/modelesMoto.test.ts`.
 *
 * PIÈGES
 * - Le guidon, le compteur, la selle et le pilote viennent du gabarit : caler la photo dessus, pas l'inverse (`reglage` les corrige).
 * - La roue avant tourne et s'enfonce de 8 cm : rien à moins de 5 cm du pneu.
 * - Un contour croisé ou trop fin se triangule mal ; un point en trop vaut mieux qu'un angle rentrant très aigu.
 */
import type { Forge, Matiere, P3, Section } from "./motoFormes.ts";
import type { Gabarit } from "./motoGabarit.ts";
import { ANCETRES } from "./portraitsMoto/ancetre.ts";
import { CLASSIQUES } from "./portraitsMoto/classiques.ts";
import { ROADSTERS } from "./portraitsMoto/roadsters.ts";
import { MOTARDS } from "./portraitsMoto/motards.ts";
import { CUSTOMS } from "./portraitsMoto/customs.ts";
import { LEGERS } from "./portraitsMoto/legers.ts";
import { ROUTIERES } from "./portraitsMoto/routieres.ts";
import { TRAILS } from "./portraitsMoto/trails.ts";
import { SPORTIVES } from "./portraitsMoto/sportives.ts";
import { DEUX_TEMPS } from "./portraitsMoto/deuxTemps.ts";
import { KARWENDEL } from "./portraitsMoto/karwendel.ts";
import { SCOOTERS } from "./portraitsMoto/scooters.ts";
import { MINIS } from "./portraitsMoto/minis.ts";
import { ANNEES80 } from "./portraitsMoto/annees80.ts";
import { HUIT } from "./portraitsMoto/huit.ts";
import { QUATRE650 } from "./portraitsMoto/quatre650.ts";
import { ELECTRIQUES } from "./portraitsMoto/electriques.ts";
import { NUS_2000 } from "./portraitsMoto/nus2000.ts";
import { MESANGES } from "./portraitsMoto/mesanges.ts";
import { SUPERSPORTS_2020 } from "./portraitsMoto/rn2020.ts";
import { CHINOISES } from "./portraitsMoto/chinoises.ts";
import { V72 } from "./portraitsMoto/v72.ts";

/** Point de contour (abscisse, hauteur) ; troisième valeur à 1 : angle arrondi. */
export type P2 = readonly [number, number, number?];
/** Nappe tendue par des points 3D, lue le long d'un axe : x (flanc), z (face ou dos), y (dessus). */
export interface Surface { axe: "x" | "y" | "z"; sens: number; h: (a: number, b: number) => number; n: (a: number, b: number) => [number, number];
  /** Nappe repliée (`coque`, motoCoque.ts) : point et normale dans l'espace, abscisse de l'axe de la moto. */
  p?: (a: number, b: number) => P3; no?: (a: number, b: number) => P3; bord?: number }
/** `trous` : ouvertures découpées dans le panneau ; `nus` : parties du bord sans retour, là où une cuvette de même contour porte déjà sa paroi ; `ep` négatif : cuvette (voir `cuvette`, portraitsMoto/commun.ts). */
export interface OptionsPeau { d?: number; ep?: number; pas?: number; trous?: readonly (readonly P2[])[]; nus?: readonly (readonly P2[])[] }
export interface Volume { haut: readonly P2[]; bas: readonly P2[]; large: readonly P2[]; e?: number; wb?: number; wt?: number; ym?: number; n?: number; pas?: number; peindre?: (z: number, y: number, x: number) => Matiere | null | undefined }
export interface OutilsMoto {
  F: Forge; V: Forge; G: Gabarit;
  surface: (points: readonly P3[], axe?: "x" | "y" | "z", sens?: number) => Surface;
  /** Panneau découpé dans une surface, bord replié de `ep`, décollé de `d`. À appeler dans `sym` pour les deux côtés. */
  peau: (m: Matiere, contour: readonly P2[], S: Surface, o?: OptionsPeau) => void;
  /** Même panneau, en verre. */
  verre: (m: Matiere, contour: readonly P2[], S: Surface, o?: OptionsPeau) => void;
  /** Bande de demi-largeur `r` le long d'une ligne brisée, posée sur la surface. */
  filet: (m: Matiere, ligne: readonly P2[], r: number, S: Surface, d?: number) => void;
  corps: (m: Matiere, v: Volume) => void;
  sym: (f: () => void) => void;
  phareRond: (p: P3, r: number, coque: Matiere, cercle?: Matiere, prof?: number) => void;
  clignotant: (a: P3, b: P3, rond?: boolean) => void;
  supportPlaque: (a: P3, b: P3, rond?: boolean) => void;
  bouchon: (y: number, z: number, incl?: number) => void;
  gardeBoueArriere: (coul: Matiere, a0: number, a1: number, jeu?: number, jupe?: number) => (a: number, dr?: number) => P3;
  assise: (s: Section[], n?: number) => void;
  /** Silencieux : du point a au point b, rayons, section aplatie de `ex`. */
  silencieux: (a: P3, b: P3, r0: number, r1: number, coul: Matiere, o?: { ex?: number; bout?: Matiere }) => void;
  /** Couvercle de carter boulonné, plat, côté x du signe de `x`. */
  couvercle: (m: Matiere, x: number, y: number, z: number, r: number, o?: { ep?: number; bord?: Matiere; vis?: number }) => void;
  retroCarene: (a: P3, b: P3, coul: Matiere) => void;
}
export interface HabitMoto { stop: P3; stopTaille: P3 }
export interface Jante { n: number; forme: "Y" | "droite" | "double"; l: number; y?: number }
export interface PortraitMoto {
  /** Corrige le gabarit : hauteur de selle, poste, couleurs mécaniques, pneus, jantes. */
  reglage?: (G: Gabarit) => void;
  /** Tout ce qui est fixé au cadre, à la place de l'habillage du genre. */
  caisse: (o: OutilsMoto) => HabitMoto;
  /** Ce qui tourne avec le guidon, axes remis d'aplomb (origine : colonne) ; sans objet quand la tête de fourche est fixe. */
  tete?: (o: OutilsMoto) => void;
  /** Cadre principal ; la colonne, les platines et la béquille restent communes. */
  cadre?: (o: OutilsMoto) => void;
  /** Garde les tubes de la boucle arrière du cadre commun. */
  boucle?: boolean;
  /** Moteur complet ; renvoie les sorties d'échappement. */
  moteur?: (o: OutilsMoto) => P3[];
  echappement?: (o: OutilsMoto, ports: P3[]) => void;
  /** Garde-boue avant, axes d'aplomb, origine à l'axe de roue. */
  gardeBoue?: (o: OutilsMoto) => void;
}

const PORTRAITS: Record<string, PortraitMoto> = { ...SPORTIVES, ...DEUX_TEMPS, ...ROADSTERS, ...MOTARDS, ...KARWENDEL, ...TRAILS, ...CUSTOMS, ...ROUTIERES, ...LEGERS, ...CLASSIQUES, ...ANCETRES, ...SCOOTERS, ...MINIS, ...ANNEES80, ...HUIT, ...QUATRE650, ...ELECTRIQUES, ...NUS_2000, ...MESANGES, ...SUPERSPORTS_2020, ...CHINOISES, ...V72 };
export const portraitMoto = (id: string): PortraitMoto | undefined => PORTRAITS[id];
