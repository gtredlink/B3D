// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Airbags : ce que le vrai modèle emporte, quand ils partent, comment ils se gonflent puis retombent.
 * Repères : de face, environ 26 km/h contre un mur avec la ceinture (16 à 19 sans), de côté environ 13 km/h contre un poteau et 29 km/h quand une voiture de même poids nous rentre dedans ; rideaux aussi au tonneau.
 * Un coussin ne part qu'une fois : il reste dégonflé jusqu'à son remplacement au garage (`pieces.ts`), sauvegarde comprise (`EtatDegats.airbags`).
 */
import { lisse } from "./physique/maths.ts";

/** Un bit par groupe de coussins. `airbags` d'un véhicule : ceux qui sont déjà partis. */
export const FRONTAUX = 1, RIDEAU_G = 2, RIDEAU_D = 4;
export interface EquipementAirbag { conducteur: boolean; passager: boolean; rideaux: boolean; /** Les rideaux partent aussi au tonneau. */ tonneau: boolean }
const AUCUN: EquipementAirbag = { conducteur: false, passager: false, rideaux: false, tonneau: false };
/** Voitures de course : harnais et arceau, le volant d'origine et son coussin sont partis. */
const COURSE: ReadonlySet<string> = new Set(["endurance", "groupeb", "berl2_270k", "berl2_350k", "quaranta_lm"]);
export const airbagsPour = (f: { id: string; masse: number; kart?: unknown; categorie: string }, annee: number) => { const e = airbagsDe(annee, f.masse, Boolean(f.kart) || COURSE.has(f.id)); return f.categorie === "Cabriolet" ? { ...e, rideaux: false, tonneau: false } : e; }; // sans toit, pas de rideau
/** D'après l'année du modèle. `course` : harnais et arceau, sans airbag. Un poids lourd n'en a qu'un, au volant. */
export function airbagsDe(annee: number, masse: number, course = false): EquipementAirbag {
  if (!annee || course) return AUCUN; const lourd = masse > 3600;
  return { conducteur: annee >= (lourd ? 2008 : 1993), passager: !lourd && annee >= 1996, rideaux: !lourd && annee >= 2003, tonneau: !lourd && annee >= 2010 };
}

/** Variation de vitesse subie (m/s), la même que contre un mur rigide : face, flanc contre un mur, contre un poteau ou un arbre, contre un véhicule dont l'avant enfonce la portière. */
export const SEUILS = { face: 7.2, mur: 5.6, poteau: 3.6, vehicule: 4 } as const;
/** Ce que le choc change à notre vitesse : tout contre un obstacle fixe, selon les masses contre un véhicule ou un animal. C'est ce que mesure le capteur. */
export const subie = (vn: number, masse: number, autre?: number) => (autre === undefined ? vn : (vn * autre) / (masse + autre));
/** Coussins qui partent pour un choc qui change la vitesse de `vn` m/s (`subie`), reçu suivant la normale locale (x à droite, z vers l'arrière), hors ceux de `deja`. */
export function declencher(e: EquipementAirbag, deja: number, vn: number, nx: number, nz: number, contre: "mur" | "poteau" | "vehicule" = "mur"): number {
  let d = 0; const l = Math.hypot(nx, nz) || 1, face = nz / l, flanc = nx / l;
  // De face, à une trentaine de degrés près ; au-delà il faut frapper plus fort. Par l'arrière, jamais : le siège fait tout.
  if (e.conducteur && face > 0.35 && vn * Math.min(1, face / 0.86) >= SEUILS.face) d |= FRONTAUX;
  if (e.rideaux && Math.abs(flanc) > 0.5 && vn * Math.min(1, Math.abs(flanc) / 0.86) >= SEUILS[contre]) d |= flanc > 0 ? RIDEAU_G : RIDEAU_D;
  return d & ~deja;
}
/** Tonneau : les deux rideaux, pour ceux qui sentent la voiture se coucher. */
export const declencherTonneau = (e: EquipementAirbag, deja: number) => (e.tonneau ? (RIDEAU_G | RIDEAU_D) & ~deja : 0);

/** Gonflé en trente millisecondes, tenu le temps du choc, puis vidé par ses évents. Un rideau reste tendu plusieurs secondes. 0 : plié dehors, vide ; 1 : plein. */
export const gonflage = (t: number, rideau = false) => { const tenu = rideau ? 3.5 : 0.12, vide = rideau ? 4 : 1.7; return t < 0.03 ? Math.max(0, t / 0.03) : t < tenu ? 1 : 1 - lisse(0, 1, (t - tenu) / vide); };
/** Au bout de ce temps (s), plus rien ne bouge. */
export const POSE = 7.6;
