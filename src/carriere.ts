// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Mode carrière : objectifs libres. Tous ouverts dès le départ, dans n'importe quel ordre, sans histoire, sans délai et sans rien d'imposé ; chacun verse une prime une seule fois.
 * Logique pure : ce qui compte est relevé par `main.ts`.
 */
import type { Abonnement } from "./abonnements.ts";

export type Collection = "france" | "italie" | "japon" | "allemagne" | "anciennes" | "annees90" | "electriques" | "motos";
/** Collections d'un véhicule ; `annee` : millésime du modèle visé. */
export function collectionsDe(v: { genre: "moto" | "voiture"; pays: string; annee: number; electrique: boolean }): Collection[] {
  const l: Collection[] = []; if (v.pays === "France") l.push("france"); if (v.pays === "Italie") l.push("italie"); if (v.pays === "Japon") l.push("japon"); if (v.pays === "Allemagne") l.push("allemagne");
  if (v.annee < 1980) l.push("anciennes"); else if (v.annee < 2000) l.push("annees90"); if (v.electrique) l.push("electriques"); if (v.genre === "moto") l.push("motos"); return l;
}
export interface Bilan { missions: number; medailles: number; /** 0 à 1. */ routes: number; /** Routes différentes parcourues, km. */ km: number; vehicules: number; /** Plus belle cote du parc, €. */ cote: number; maisons: number; bastides: number; chateaux: number; bonus: number; /** Main-d'œuvre économisée chez soi, €. */ economie: number; /** Véhicules de chaque collection. */ collections: Record<Collection, number>; /** Pièces au niveau maximal sur le véhicule le mieux préparé, et leur nombre. */ pieces: number }
export interface Objectif { id: string; nom: string; prime: number; cible: number; compte: (b: Bilan) => number; unite?: "€" | "%" | "km" }
/** Super bonus de la découverte : [km de routes différentes, prime]. Repasser au même endroit n'avance à rien. */
export const PALIERS_KM = [[10, 300], [25, 750], [50, 1500], [100, 3000], [200, 6000], [300, 10_000], [400, 15_000]] as const;
export const OBJECTIFS: readonly Objectif[] = [
  { id: "mission", nom: "Terminer une première mission", prime: 500, cible: 1, compte: (b) => b.missions },
  { id: "missions10", nom: "Terminer 10 missions", prime: 2500, cible: 10, compte: (b) => b.missions },
  { id: "missions50", nom: "Terminer 50 missions", prime: 12_000, cible: 50, compte: (b) => b.missions },
  { id: "medailles3", nom: "Gagner 3 médailles aux épreuves", prime: 2000, cible: 3, compte: (b) => b.medailles },
  { id: "medailles15", nom: "Gagner 15 médailles aux épreuves", prime: 10_000, cible: 15, compte: (b) => b.medailles },
  { id: "routes30", nom: "Découvrir 30 % des routes", prime: 5000, cible: 30, unite: "%", compte: (b) => Math.floor(b.routes * 100) },
  { id: "routes80", nom: "Découvrir 80 % des routes", prime: 15_000, cible: 80, unite: "%", compte: (b) => Math.floor(b.routes * 100) },
  ...PALIERS_KM.map(([km, prime]): Objectif => ({ id: `km${km}`, nom: `Super bonus : ${km} km de routes découvertes`, prime, cible: km, unite: "km", compte: (b) => Math.floor(b.km) })),
  { id: "parc4", nom: "Posséder 4 véhicules", prime: 6000, cible: 4, compte: (b) => b.vehicules },
  { id: "cote100", nom: "Posséder un véhicule à 100 000 €", prime: 10_000, cible: 100_000, unite: "€", compte: (b) => Math.round(b.cote) },
  { id: "bonus10", nom: "Trouver 10 bonus au bord des routes", prime: 3000, cible: 10, compte: (b) => b.bonus },
  { id: "bonus30", nom: "Trouver les 30 bonus", prime: 15_000, cible: 30, compte: (b) => b.bonus },
  { id: "prepare", nom: "Pousser 3 pièces au maximum sur un véhicule", prime: 5000, cible: 3, compte: (b) => b.pieces },
  { id: "col-france", nom: "Collection : 4 françaises", prime: 8000, cible: 4, compte: (b) => b.collections.france },
  { id: "col-allemagne", nom: "Collection : 4 allemandes", prime: 12_000, cible: 4, compte: (b) => b.collections.allemagne },
  { id: "col-japon", nom: "Collection : 4 japonaises", prime: 10_000, cible: 4, compte: (b) => b.collections.japon },
  { id: "col-italie", nom: "Collection : 3 italiennes", prime: 15_000, cible: 3, compte: (b) => b.collections.italie },
  { id: "col-anciennes", nom: "Collection : 3 anciennes d'avant 1980", prime: 15_000, cible: 3, compte: (b) => b.collections.anciennes },
  { id: "col-90", nom: "Collection : 4 des années 80 et 90", prime: 10_000, cible: 4, compte: (b) => b.collections.annees90 },
  { id: "col-elec", nom: "Collection : 3 électriques", prime: 10_000, cible: 3, compte: (b) => b.collections.electriques },
  { id: "col-motos", nom: "Collection : 5 motos", prime: 8000, cible: 5, compte: (b) => b.collections.motos },
  { id: "atelier", nom: "Faire un premier entretien soi-même", prime: 1000, cible: 1, compte: (b) => Math.min(1, b.economie) },
  { id: "atelier2000", nom: "Économiser 2 000 € de main-d'œuvre", prime: 4000, cible: 2000, unite: "€", compte: (b) => b.economie },
  { id: "maison", nom: "Acheter une maison", prime: 6000, cible: 1, compte: (b) => b.maisons },
  { id: "bastide", nom: "Acheter la bastide", prime: 30_000, cible: 1, compte: (b) => b.bastides },
  { id: "chateau", nom: "Acheter un château", prime: 60_000, cible: 1, compte: (b) => b.chateaux },
];

/** Objectifs à montrer : de tous les paliers de kilomètres, seul le prochain. */
export const objectifsVus = (faits: readonly string[]) => { let km = false; return OBJECTIFS.filter((o) => !faits.includes(o.id) && (o.unite !== "km" || (!km && (km = true)))); };
/** Notoriété : un simple titre, selon la part des objectifs atteints. */
export const RANGS = ["Nouveau venu", "Conducteur connu", "Valeur sûre", "Collectionneur", "Figure de l'île", "Légende de l'île"] as const;
export const rangDe = (faits: readonly string[]): string => { const n = OBJECTIFS.filter((o) => faits.includes(o.id)).length; return RANGS[n >= OBJECTIFS.length ? 5 : Math.min(4, Math.floor((n * 5) / OBJECTIFS.length))]; };

/** Ce que la partie garde. `faits` : objectifs déjà payés ; `maisons` : identifiant et prix payé. */
export interface Carriere { faits: string[]; missions: number; maisons: { id: string; paye: number; /** Pont, fosse. */ equipe?: string[] }[]; /** Bonus ramassés. */ bonus: string[]; /** Outils portables. */ outils: string[]; /** Main-d'œuvre économisée, €. */ economie: number; /** Jours passés sur l'île, et jour du dernier prélèvement. */ jours: number; releve: number; /** Mètres roulés avec ses véhicules et tours de circuit bouclés. Absents : partie d'avant ce relevé. */ metres?: number; tours?: number; /** Abonnements de recharge. */ abos?: Abonnement[]; /** Présent : locataire. Absent : propriétaire, ou partie d'avant le bail. */ bail?: number }
/** Véhicules qu'on peut garer chez soi, par sorte de logement (début de son identifiant) ; plusieurs logements s'ajoutent. */
export const PLACES: Record<string, number> = { appart: 2, bourg: 3, neuve: 4, chalet: 4, mas: 6, villa: 8, bastide: 12, chateau: 20 };
export const placesLogement = (id: string) => PLACES[id.split(":")[0]] ?? 2;
/** Places du locataire : l'appartement loué n'a qu'un stationnement, le second vient avec l'achat. */
export const PLACES_LOCATAIRE = 1;
export const placesDe = (c: Pick<Carriere, "maisons">) => (c.maisons.length ? c.maisons.reduce((n, m) => n + placesLogement(m.id), 0) : PLACES_LOCATAIRE);
/** Loyer d'un deux-pièces de 44 m² sur la Côte d'Azur (22,7 €/m² relevés fin 2026), et durée d'un mois de jeu, en jours de l'île. */
export const LOYER = 1000, MOIS = 5;
export interface Facture { nom: string; montant: number }
/**
 * Factures d'un mois par sorte de logement : électricité, eau, assurance (€). Deux-pièces : 731 € d'électricité par an sans chauffage électrique, 254 € d'eau pour une personne,
 * 144 € d'assurance (comparateurs, 2026). Au-dessus : estimations selon la surface, le jardin et la piscine.
 */
const FACTURES: Record<string, readonly [number, number, number]> = { appart: [61, 21, 12], bourg: [95, 38, 18], neuve: [110, 45, 22], chalet: [140, 45, 28], mas: [170, 60, 35], villa: [260, 110, 55], bastide: [380, 160, 90], chateau: [900, 250, 240] };
/** Internet et mobile, un seul abonnement par joueur : 36,90 € et 14,30 € hors taxes (Arcep, 2025). */
export const TELEPHONE = 61;
/** Ce que coûte le prochain mois ; vide sans logement. */
export function facturesDuMois(c: Pick<Carriere, "maisons" | "bail">): Facture[] {
  const chez = c.maisons.length ? c.maisons.map((m) => m.id.split(":")[0]) : c.bail !== undefined ? ["appart"] : []; if (!chez.length) return [];
  const somme = (k: 0 | 1 | 2) => chez.reduce((t, s) => t + (FACTURES[s] ?? FACTURES.appart)[k], 0);
  return [...(c.maisons.length ? [] : [{ nom: "Loyer", montant: LOYER }]), { nom: "Électricité", montant: somme(0) }, { nom: "Eau", montant: somme(1) }, { nom: "Téléphone et internet", montant: TELEPHONE }, { nom: "Assurance habitation", montant: somme(2) }];
}
export const totalFactures = (l: readonly Facture[]) => l.reduce((t, f) => t + f.montant, 0);
/** Jours avant le prochain prélèvement. */
export const joursAvantFactures = (c: Pick<Carriere, "jours" | "releve">) => Math.max(1, MOIS - (c.jours - c.releve));
/** `n` jours passent. Un long séjour à l'hôpital ne fait tomber qu'un seul mois ; sans logement, rien ne court. */
export function passerJours(c: Carriere, n: number): "rappel" | "du" | null {
  c.jours += n; if (!facturesDuMois(c).length) { c.releve = c.jours; return null; }
  if (c.jours - c.releve >= MOIS) { c.releve = c.jours; return "du"; } return c.jours - c.releve === MOIS - 1 ? "rappel" : null;
}
export const carriereNeuve = (): Carriere => ({ faits: [], missions: 0, maisons: [], bonus: [], outils: [], economie: 0, jours: 0, releve: 0 });
export function lireCarriere(x: unknown): Carriere {
  const o = (x && typeof x === "object" ? x : {}) as Partial<Carriere>, n = (v: unknown, max: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0), vus = new Set<string>();
  const textes = (l: unknown) => [...new Set((Array.isArray(l) ? l : []).filter((f): f is string => typeof f === "string" && f.length < 40))].slice(0, 100);
  const maisons = (Array.isArray(o.maisons) ? o.maisons : []).slice(0, 40).flatMap((m) => (m && typeof m.id === "string" && m.id.length < 60 && !vus.has(m.id) && vus.add(m.id) ? [{ id: m.id, paye: n(m.paye, 1e7), ...(textes(m.equipe).length ? { equipe: textes(m.equipe) } : {}) }] : []));
  const jours = n(o.jours, 1e6);
  return { faits: textes(o.faits), missions: n(o.missions, 1e6), maisons, bonus: textes(o.bonus), outils: textes(o.outils), economie: n(o.economie, 1e8), jours, releve: Math.max(jours - MOIS + 1, Math.min(jours, n(o.releve, 1e6))), ...(typeof o.bail === "number" && !maisons.length ? { bail: 0 } : {}), ...(o.metres !== undefined ? { metres: n(o.metres, 1e10) } : {}), ...(o.tours !== undefined ? { tours: n(o.tours, 1e6) } : {}) };
}
/** Note les objectifs qui viennent d'être atteints et les rend. */
export function atteindre(c: Carriere, b: Bilan): Objectif[] { const l = OBJECTIFS.filter((o) => !c.faits.includes(o.id) && o.compte(b) >= o.cible); c.faits.push(...l.map((o) => o.id)); return l; }
/** Surprise de fin, jamais annoncée au joueur (ni aide, ni notes de version) : une pièce de collection offerte une seule fois quand tous les objectifs sont atteints. */
const SURPRISES = ["cantata", "quaranta", "belcanto"];
export function surprise(c: Carriere, possede: (id: string) => boolean): string | null {
  if (c.faits.includes("surprise") || OBJECTIFS.some((o) => !c.faits.includes(o.id))) return null;
  const id = SURPRISES.find((q) => !possede(q)) ?? null; if (id) c.faits.push("surprise"); return id;
}
