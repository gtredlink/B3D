/**
 * Revendre un véhicule de son garage : reprise immédiate, ou annonce à un particulier, mieux payée mais qui demande d'attendre une offre.
 * Règle de fond : acheter puis revendre sans travail ne rapporte jamais. Seuls les frais d'entretien réellement payés relèvent ce qu'on peut en tirer.
 */
import { prixAuKm, reperesDe } from "./courbeCote.ts";
import { type Carnet, LISTE_ELECS, LISTE_ORGANES } from "./usure.ts";

export interface Annonce { /** Temps de conduite avant la prochaine offre, s. */ reste: number; /** Offre reçue, en part du prix estimé. */ offre?: number }
/** Attente d'une offre, s de conduite. */
export const ATTENTE = [240, 660] as const;
const rond = (p: number) => { const n = p < 10_000 ? 50 : p < 100_000 ? 100 : 1000; return Math.floor(p / n) * n; };

/** Ce que le véhicule a coûté : prix d'achat et entretien. Sans trace (ancienne partie), le prix d'achat se déduit du plafond de revente. */
export const coutTotal = (c: Carnet, base: number) => (c.paye ?? (c.plafond && c.plafond < 1 ? (c.plafond * 0.7 * base) / 0.95 : base)) + (c.investi ?? 0);

/** Prix qu'un particulier peut mettre : le marché à ce kilométrage, moins les défauts, et un peu des pièces de préparation. `reprise` : ce qu'un garage donne tout de suite. */
export function prixParticulier(genre: "voiture" | "moto", id: string, base: number, c: Carnet, fois: number, degats: number, pieces: number, reprise: number): number {
  const marche = Math.min(base * 0.97, prixAuKm(reperesDe(genre, id, base), c.km * Math.max(1, fois)));
  const defauts = LISTE_ORGANES.filter((k) => c.use[k] > 1).length * 0.05 + LISTE_ELECS.filter((k) => c.elec[k].mal > 0).length * 0.05;
  const vu = marche * (1 - Math.min(0.4, defauts)) * (1 - 0.7 * Math.min(1, Math.max(0, degats)));
  // Un entretien payé se retrouve dans le prix, avec une petite marge ; le reste ne dépasse pas ce qu'on a mis.
  const plafond = coutTotal(c, base) * 0.97 + (c.investi ?? 0) * 0.25;
  return rond(Math.max(reprise, Math.min(vu, plafond)) + pieces * 0.25);
}

/** Une reprise ne dépasse jamais ce que le véhicule a coûté. */
export const bornerReprise = (reprise: number, c: Carnet, base: number) => Math.min(reprise, rond(coutTotal(c, base) * 0.95));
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
