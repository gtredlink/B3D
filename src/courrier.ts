// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Boîte aux lettres : contraventions des appareils automatiques et amendes impayées. Logique pure ; les délais comptent le temps passé à rouler.
 * Repères français (service-public.gouv.fr, fiche F18509) : 135 € se règlent 90 € tôt et 375 € trop tard ; 68 € donnent 45 et 180. Les délais sont ramenés à l'échelle du jeu.
 */
import { auNom, type Service } from "./voituresPolice.ts";

export interface Lettre {
  /** Ce qui s'est passé, et précisions : lieu, vitesse. */ titre: string; detail: string;
  /** Amende forfaitaire, points à retirer (au paiement ou à la majoration), délit. */ montant: number; points: number; delit: boolean;
  /** Secondes de conduite depuis l'infraction. Avant `AVIS`, l'avis n'est pas arrivé. */ age: number;
  lu: boolean; /** Points déjà retirés. */ retire: boolean; /** Solde d'une amende déjà commencée : ni réduction, ni majoration avant l'échéance. */ solde: boolean;
}
const MIN = 60;
/** Avis reçu, fin du tarif réduit, échéance, relance avant saisie, saisie : secondes de conduite depuis l'infraction. */
export const AVIS = 2 * MIN, REDUIT = 10 * MIN, ECHEANCE = 25 * MIN, RELANCE = 40 * MIN, SAISIE = 60 * MIN;
const TARIFS: Record<number, [number, number]> = { 135: [90, 375], 68: [45, 180] };
/** Part de la cote rendue par une vente aux enchères, et part des gains retenue quand il ne reste qu'un véhicule. */
export const ENCHERES = 0.7, RETENUE = 0.5;
export type Evenement = { quoi: "avis" | "majoree" | "relance" | "saisie"; lettre: Lettre };

export const nouvelleLettre = (titre: string, detail: string, montant: number, points: number, delit = false): Lettre => ({ titre, detail, montant, points, delit, age: 0, lu: false, retire: false, solde: false });
export const soldeImpaye = (titre: string, reste: number): Lettre => ({ titre, detail: "Reste à payer après un contrôle", montant: reste, points: 0, delit: false, age: AVIS, lu: true, retire: true, solde: true });
/** Dégâts causés sans assurance : la victime est payée par le fonds de garantie, qui se retourne contre le responsable. */
export const recours = (montant: number, fuite = false): Lettre => ({ titre: "Dégâts causés à un autre véhicule", detail: fuite ? "Causés pendant votre fuite devant la police : votre assurance refuse de payer et vous réclame la somme" : "Vous rouliez sans assurance : le fonds de garantie a payé la victime et vous réclame la somme", montant, points: 0, delit: false, age: 0, lu: false, retire: true, solde: true });
/** Dégâts de la voiture de police pendant une fuite : l'État les réclame au conducteur, assuré ou non. */
export const degatsPolice = (montant: number, service: Service = "police"): Lettre => ({ titre: auNom("Dégâts du véhicule de police", service), detail: "Votre fuite l'a endommagé : l'État vous réclame la réparation", montant, points: 0, delit: false, age: 0, lu: false, retire: true, solde: true });
/** Glissières et autres véhicules abîmés sur un circuit. */
export const factureTour = (montant: number): Lettre => ({ ...factureCircuit(montant, ""), detail: "Un tour de circuit" });
export const factureCircuit = (montant: number, quoi: string): Lettre => ({ titre: "Facture du circuit", detail: `Après votre accident : ${quoi}`, montant, points: 0, delit: false, age: 0, lu: false, retire: true, solde: true });
export const recue = (l: Lettre) => l.age >= AVIS;
export function aPayer(l: Lettre): number {
  const [bas, haut] = l.solde ? [l.montant, Math.round(l.montant * 1.1)] : TARIFS[l.montant] ?? [l.montant, 2 * l.montant];
  return l.age < REDUIT ? bas : l.age < ECHEANCE ? l.montant : haut;
}
/** Minutes de conduite avant que le montant change ; 0 : plus rien à attendre. */
export const delai = (l: Lettre) => { const but = l.age < REDUIT && aPayer(l) < l.montant ? REDUIT : l.age < ECHEANCE ? ECHEANCE : l.age < SAISIE ? SAISIE : l.age; return Math.ceil((but - l.age) / MIN); };
export const dette = (L: readonly Lettre[]) => L.filter(recue).reduce((s, l) => s + aPayer(l), 0);
/** Temps de conduite. Les lettres vieillissent ensemble ; ce qui arrive est rendu dans l'ordre. */
export function vieillirCourrier(L: Lettre[], dt: number): Evenement[] {
  const out: Evenement[] = [];
  for (const l of L) {
    const a = l.age, passe = (t: number) => a < t && l.age >= t; l.age += dt;
    if (passe(AVIS)) out.push({ quoi: "avis", lettre: l }); if (passe(ECHEANCE)) { l.lu = false; out.push({ quoi: "majoree", lettre: l }); }
    if (passe(RELANCE)) { l.lu = false; out.push({ quoi: "relance", lettre: l }); } if (l.age >= SAISIE) out.push({ quoi: "saisie", lettre: l });
  }
  return out;
}
/** Véhicule à saisir parmi ceux que le joueur ne conduit pas : le moins cher qui couvre la dette aux enchères, sinon le plus cher. */
export function choisirSaisie<T extends { valeur: number }>(parc: readonly T[], du: number): T | null {
  const l = [...parc].sort((a, b) => a.valeur - b.valeur); return l.find((p) => p.valeur * ENCHERES >= du) ?? l[l.length - 1] ?? null;
}
export function lireCourrier(x: unknown): Lettre[] {
  if (!Array.isArray(x)) return []; const n = (v: unknown, max: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(max, v)) : 0), t = (v: unknown) => (typeof v === "string" ? v.slice(0, 160) : "");
  return x.slice(0, 40).flatMap((o) => (o && typeof o === "object" && n(o.montant, 1e5) > 0 ? [{ titre: t(o.titre), detail: t(o.detail), montant: Math.round(n(o.montant, 1e5)), points: Math.round(n(o.points, 8)), delit: o.delit === true, age: n(o.age, 1e6), lu: o.lu === true, retire: o.retire === true, solde: o.solde === true }] : []));
}
