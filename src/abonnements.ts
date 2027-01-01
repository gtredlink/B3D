// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Abonnements de recharge (mode carrière) : cartes d'un réseau, ou carte multi-réseaux. Sans carte, on paie à la borne, au prix affiché.
 * Modèles relevés en France fin 2026 : application gratuite d'une enseigne, 0,29 € au lieu de 0,39 € ; réseaux rapides, 0,39 € pour 6 € par mois ou 0,31 à 0,43 € pour 12 € ;
 * réseau de constructeur, 10 € par mois pour le tarif de la marque ; badge multi-réseaux, 4 € par mois pour 15 % de remise.
 */
import { MOIS } from "./carriere.ts";
import { type Borne, duReseau, facteurHeure, RESEAUX, type Reseau, tarif } from "./recharge.ts";

export interface Formule { id: string; nom: string; mensuel: number; /** Prix du kWh sur ce réseau. */ prix?: number; /** Part ôtée au prix de chaque réseau. */ remise?: number; reseaux: readonly Reseau[]; detail: string; /** Deux cartes du même groupe se remplacent. */ groupe?: string }
export const FORMULES: readonly Formule[] = [
  { id: "caddy", nom: "Carte Caddywatt", mensuel: 0, prix: 0.29, reseaux: ["commerce"], detail: "La carte de fidélité des magasins" },
  { id: "multi", nom: "Passe-Courant", mensuel: 4, remise: 0.15, reseaux: ["lente", "commerce", "rapide"], detail: "Multi-réseaux : parkings, magasins et Grand Volt" },
  { id: "voyage", nom: "Grand Volt Voyage", mensuel: 6, prix: 0.45, reseaux: ["rapide"], detail: "Pour quelques longs trajets", groupe: "grandvolt" },
  { id: "route", nom: "Grand Volt Grande Route", mensuel: 12, prix: 0.37, reseaux: ["rapide"], detail: "Pour rouler beaucoup", groupe: "grandvolt" },
  { id: "tamarack", nom: "Tamarack Rapide", mensuel: 10, prix: 0.4, reseaux: ["marque"], detail: "Le tarif des Tamarack pour toutes les marques" },
];
/** `fin` : premier jour non payé ; `suite` : repris d'office ce jour-là ; `gain` : € épargnés depuis la souscription. */
export interface Abonnement { id: string; fin: number; suite: boolean; gain: number }
export const formuleDe = (id: string) => FORMULES.find((f) => f.id === id);
export const enCours = (l: readonly Abonnement[], jour: number) => l.filter((a) => a.fin > jour);
type Client = Parameters<typeof tarif>[1];
/** Meilleur prix du kWh avec ces abonnements, et celui qui le donne (`null` : le prix sans abonnement est aussi bon). Les remises ne s'ajoutent pas. */
export function tarifAbonne(b: Pick<Borne, "reseau" | "ecart">, v: Client, l: readonly Abonnement[], heure?: number): { prix: number; par: Abonnement | null } {
  let prix = tarif(b, v, heure), par: Abonnement | null = null;
  for (const a of l) { const f = formuleDe(a.id); if (!f?.reseaux.includes(b.reseau)) continue; const p = Math.round((f.prix ?? RESEAUX[b.reseau].prix * (1 - (f.remise ?? 0))) * facteurHeure(b.reseau, heure) * (1 + b.ecart) * 100) / 100; if (p < prix) { prix = p; par = a; } }
  return { prix, par };
}
/** La formule n'apporte rien au véhicule : il a déjà ce tarif. */
export const inutile = (f: Formule, v: NonNullable<Client>) => f.id === "tamarack" && duReseau(v);
/** Souscrit pour un mois de jeu, ou reprend un abonnement arrêté qui court encore, sans rien payer. Rend ce qui est dû. */
export function souscrire(l: Abonnement[], id: string, jour: number): number {
  const f = formuleDe(id); if (!f) return 0; if (f.groupe) for (const q of l) if (q.id !== id && formuleDe(q.id)?.groupe === f.groupe) q.suite = false;
  const a = l.find((q) => q.id === id);
  if (a && a.fin > jour) { a.suite = true; return 0; }
  if (a) { a.fin = jour + MOIS; a.suite = true; } else l.push({ id, fin: jour + MOIS, suite: true, gain: 0 });
  return f.mensuel;
}
/** Sans engagement : l'abonnement reste valable jusqu'au bout du mois payé, puis s'arrête. */
export function resilier(l: Abonnement[], id: string) { const a = l.find((q) => q.id === id); if (a) a.suite = false; }
/** Échéances au jour dit. `payer` : vrai si le compte a suffi. Un long séjour ailleurs ne fait payer qu'un mois. Rend ce qui a été prélevé et ce qui s'est arrêté faute d'argent. */
export function renouveler(l: Abonnement[], jour: number, payer: (n: number) => boolean): { preleve: number; coupes: string[] } {
  let preleve = 0; const coupes: string[] = [];
  for (let i = l.length - 1; i >= 0; i--) {
    const a = l[i], f = formuleDe(a.id); if (a.fin > jour) continue;
    if (f && a.suite && (!f.mensuel || payer(f.mensuel))) { a.fin = jour + MOIS; preleve += f.mensuel; } else { if (f && a.suite) coupes.push(f.nom); l.splice(i, 1); }
  }
  return { preleve, coupes };
}
export function lireAbonnements(x: unknown, jour: number): Abonnement[] {
  const vus = new Set<string>(); return (Array.isArray(x) ? x : []).flatMap((a) => { if (!a || !formuleDe(a.id) || vus.has(a.id) || !Number.isFinite(a.fin)) return []; vus.add(a.id); return [{ id: a.id as string, fin: Math.max(jour, Math.min(jour + MOIS, Math.floor(a.fin))), suite: a.suite !== false, gain: Number.isFinite(a.gain) ? Math.max(0, Math.min(1e7, a.gain)) : 0 }]; });
}
