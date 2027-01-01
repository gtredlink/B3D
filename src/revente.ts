// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Revendre un véhicule de son garage : reprise immédiate, ou annonce à un particulier, mieux payée mais qui demande d'attendre une offre.
 * Règle de fond : acheter puis revendre sans travail ne rapporte jamais. Seuls les frais d'entretien réellement payés relèvent ce qu'on peut en tirer.
 */
import { facteurAge, prixAuKm, reperesDe } from "./courbeCote.ts";
import { auCatalogue } from "./marche.ts";
import { type Carnet, LISTE_ELECS, LISTE_ORGANES } from "./usure.ts";

export interface Annonce { /** Temps de conduite avant la prochaine offre, s. */ reste: number; /** Offre reçue, en part du prix estimé. */ offre?: number }
/** Attente d'une offre, s de conduite. */
export const ATTENTE = [240, 660] as const;
const rond = (p: number) => { const n = p < 10_000 ? 50 : p < 100_000 ? 100 : 1000; return Math.floor(p / n) * n; };

/** Ce que le véhicule a coûté : prix d'achat et entretien. Sans trace (ancienne partie), le prix d'achat se déduit du plafond de revente. */
export const coutTotal = (c: Carnet, base: number) => (c.paye ?? (c.plafond && c.plafond < 1 ? (c.plafond * 0.7 * base) / 0.95 : base)) + (c.investi ?? 0);

/** Un véhicule neuf perd la TVA et la marge du vendeur dès sa sortie du garage ; une voiture de collection se défend mieux. */
export const SORTIE_GARAGE = 0.8, SORTIE_COLLECTION = 0.92;
/** Part du prix d'un particulier que donne un garage, qui doit remettre en état et garder sa marge. */
export const PART_REPRISE = 0.86;

/**
 * Ce que vaut le véhicule : la cote selon le kilométrage, l'âge et l'état, jamais plus que le neuf moins sa décote de sortie de garage.
 * `particulier` : prix d'une annonce, un peu des pièces de préparation compris ; `reprise` : ce qu'un garage donne tout de suite.
 */
export function estimer(genre: "voiture" | "moto", id: string, base: number, c: Carnet, degats: number, pieces: number): { particulier: number; reprise: number } {
  const r = reperesDe(genre, id, base), { km } = c, sortie = "collection" in r && r.collection ? SORTIE_COLLECTION : SORTIE_GARAGE;
  // Les premiers kilomètres comptent aussi, jusqu'à rejoindre la cote.
  const presqueNeuf = base * sortie * (1 - 0.06 * Math.min(1, km / Math.max(5_000, r.kmHaut)));
  // Entre la sortie du garage et la plus belle des occasions, la baisse est progressive.
  const jeune = auCatalogue(genre, id) ? Math.max(0, base * sortie - r.haut) * Math.max(0, 1 - km / Math.max(1, r.kmHaut)) : 0;
  const cote = Math.min(presqueNeuf, (prixAuKm(r, km) + jeune) * facteurAge(genre, id, c.annee, km));
  const defauts = LISTE_ORGANES.filter((k) => c.use[k] > 1).length * 0.05 + LISTE_ELECS.filter((k) => c.elec[k].mal > 0).length * 0.05;
  const vu = cote * (1 - Math.min(0.4, defauts)) * (1 - 0.7 * Math.min(1, Math.max(0, degats)));
  // Un entretien payé se retrouve dans le prix, avec une petite marge ; le reste ne dépasse pas ce qu'on a mis.
  const total = coutTotal(c, base), vente = Math.min(vu, total * 0.97 + (c.investi ?? 0) * 0.25);
  return { particulier: rond(vente + pieces * 0.25), reprise: rond(Math.min(vente * PART_REPRISE, total * 0.95) + pieces * 0.1) };
}
/** Offre d'un particulier, jamais sous la reprise. */
export const montantOffre = (estime: number, part: number, reprise: number) => Math.max(reprise, Math.floor((estime * part) / 50) * 50);

export const publier = (h: () => number = Math.random): Annonce => ({ reste: ATTENTE[0] + (ATTENTE[1] - ATTENTE[0]) * h() });
/** Fait avancer une annonce ; vrai quand une offre vient d'arriver. */
export function avancerAnnonce(a: Annonce, dt: number, h: () => number = Math.random): boolean {
  if (a.offre !== undefined) return false;
  a.reste -= dt; if (a.reste > 0) return false;
  a.offre = 0.9 + 0.1 * h(); return true;
}
/** Relit une annonce de la sauvegarde. */
export function lireAnnonce(x: unknown): Annonce | null {
  const o = x as Partial<Annonce> | null; if (!o || typeof o !== "object" || typeof o.reste !== "number" || !Number.isFinite(o.reste)) return null;
  return { reste: Math.min(ATTENTE[1], Math.max(0, o.reste)), ...(typeof o.offre === "number" && o.offre >= 0.9 && o.offre <= 1 ? { offre: o.offre } : {}) };
}
