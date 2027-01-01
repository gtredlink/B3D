// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Projet de préparation : le joueur choisit pièces, pneus et peinture, voit le résultat sur son véhicule, et rien n'est monté ni payé avant qu'il accepte le devis.
 * Logique pure ; l'affichage est dans `main.ts`, la facturation reste celle de `GestionnaireGarage`.
 */
import { emportVehicule } from "./livraisons.ts";
import { PRIX_ETHANOL } from "./carburants.ts";
import { type Echappement, LIGNES, lireEchappement } from "./echappements.ts";
import { MOTOS } from "./motos.ts";
import { remiser } from "./enseignes.ts";
import { CATEGORIES_PIECES, type CategoriePiece, type GenreVehicule, type GestionnaireGarage, LIVREES, type Livree, nomNiveau, type PreparationVehicule, PRIX_ACCENT, PRIX_AILERON, PRIX_CONDUITE_AUTO, PRIX_JANTES, PRIX_LIVREE, PRIX_PEINTURE } from "./garage.ts";
import { SERVICES, type Service } from "./livrees.ts";
import { NOM_CONDUITE_AUTO } from "./physique/conduiteAuto.ts";
import { GAMMES_PNEUS, type Monte, MONTAGE, prixTrain, TYPES_PNEUS } from "./pneumatiques.ts";
import type { FicheVoiture } from "./voitures.ts";

export type Champ = "couleur" | "jantes" | "accent" | "aileron";
export interface Choix {
  pieces: Record<CategoriePiece, number>; couleur: number | null; jantes: number | null; accent: number | "aucun" | null; aileron: boolean | null;
  service: Service | null; autonome: boolean; /** Boîtier éthanol. */ ethanol: boolean; /** Ligne d'échappement d'une moto ; `null` : celle d'origine. */ echappement: Echappement | null; /** Train neuf, ou jeu repris au râtelier. */ pneus: { neuf: Monte } | { jeu: number } | null;
}
export interface LigneProjet { cle: string; nom: string; /** Ce qui est monté aujourd'hui, puis ce qui le remplace. */ de: string; vers: string; prix: number; /** Retire la ligne du projet. */ annuler(): void; /** Monte et facture. */ poser(): { ok: boolean; raison?: string } }
export const choixDe = (p: PreparationVehicule): Choix => ({ pieces: { ...p.pieces }, couleur: p.couleur ?? null, jantes: p.jantes ?? null, accent: p.accent ?? null, aileron: p.aileron ?? null, service: p.service ?? null, autonome: p.autonome === true, ethanol: p.ethanol === true, echappement: lireEchappement(p.echappement) ?? null, pneus: null });
export const choixOrigine = (c: Choix): Choix => ({ ...c, pieces: { moteur: 0, turbo: 0, transmission: 0, poids: 0, pneus: 0, freins: 0, chassis: 0, emport: 0 }, couleur: null, jantes: null, accent: null, aileron: null, ethanol: false, echappement: null, pneus: null });
/** Préparation telle qu'elle serait une fois le devis accepté : sert à montrer le véhicule et ses chiffres. */
export function apercu(p: PreparationVehicule, c: Choix): PreparationVehicule {
  const r: PreparationVehicule = { ...p, pieces: { ...c.pieces }, couleur: c.couleur, jantes: c.jantes, accent: c.accent, aileron: c.aileron, service: c.service, autonome: c.autonome, ...(c.ethanol || p.ethanol !== undefined ? { ethanol: c.ethanol } : {}), echappement: c.echappement ?? undefined };
  if (c.pneus) { const m = "neuf" in c.pneus ? c.pneus.neuf : p.jeux?.[c.pneus.jeu]?.monte; if (m) r.monte = m; else delete r.monte; r.pieces.pneus = 0; }
  return r;
}
export function peindre(c: Choix, champ: Champ, valeur: number | boolean | "aucun" | null) {
  if (champ === "aileron") c.aileron = valeur === null ? null : Boolean(valeur); else (c as unknown as Record<string, unknown>)[champ] = valeur;
  if (champ === "couleur" || (champ === "accent" && typeof valeur === "number")) c.service = null;
}
export const habiller = (c: Choix, l: Livree) => { c.couleur = l.couleur; c.accent = l.accent; c.jantes = l.jantes; };

/** Lignes du devis : chaque écart entre le véhicule et le projet, au prix que l'atelier facturera. */
export function lignesProjet(g: GestionnaireGarage, genre: GenreVehicule, id: string, c: Choix, o: { fiche: FicheVoiture | null; tarifPneus: number; teinte(champ: Champ, hex: number): string }): LigneProjet[] {
  const p = g.preparation(genre, id), a = choixDe(p), l: LigneProjet[] = [], paye = (plein: number, acquis: boolean) => (g.illimite || acquis ? 0 : remiser(plein, g.tarif));
  const livree = (LIVREES[id] ?? []).find((x) => c.couleur === x.couleur && c.accent === x.accent && c.jantes === x.jantes && (a.couleur !== x.couleur || a.accent !== x.accent || a.jantes !== x.jantes)), nom = (ch: Champ, x: number | "aucun" | null) => (x === null ? "Origine" : x === "aucun" ? "Sans bandes" : o.teinte(ch, x));
  if (livree) l.push({ cle: "livree", nom: "Livrée complète", de: "", vers: livree.nom, prix: paye(PRIX_LIVREE, g.livreeAcquise(genre, id, livree)), annuler: () => { c.couleur = a.couleur; c.accent = a.accent; c.jantes = a.jantes; }, poser: () => g.acheterLivree(genre, id, livree) });
  else for (const [ch, titre, plein, acquis] of [["couleur", "Peinture carrosserie", PRIX_PEINTURE, p.couleursAchetees], ["jantes", "Jantes", PRIX_JANTES, p.jantesAchetees], ["accent", "Bandes et accents", PRIX_ACCENT, p.accentsAchetes]] as const) {
    const x = c[ch]; if (x === a[ch]) continue;
    l.push({ cle: ch, nom: titre, de: nom(ch, a[ch]), vers: nom(ch, x), prix: paye(plein, typeof x !== "number" || acquis.includes(x)), annuler: () => { (c as unknown as Record<string, unknown>)[ch] = a[ch]; }, poser: () => g.acheterVisuel(genre, id, ch, x) });
  }
  if (c.aileron !== a.aileron) l.push({ cle: "aileron", nom: "Aileron", de: "", vers: c.aileron ? "Aileron sport" : c.aileron === null ? "Origine" : "Sans aileron", prix: paye(PRIX_AILERON, !c.aileron || p.aileronAchete), annuler: () => { c.aileron = a.aileron; }, poser: () => g.acheterVisuel(genre, id, "aileron", c.aileron) });
  // Après la peinture : repeindre retire la livrée de service.
  if (o.fiche && c.service !== a.service) { const s = c.service, f = o.fiche; l.push({ cle: "service", nom: "Livrée de service", de: a.service ? SERVICES[a.service].nom : "", vers: s ? SERVICES[s].nom : "Retirée", prix: s ? paye(SERVICES[s].prix, g.serviceAcquis(id, s)) : 0, annuler: () => { c.service = a.service; }, poser: () => g.poserService(id, s, f) }); }
  for (const { id: k, nom: titre } of CATEGORIES_PIECES) if (c.pieces[k] !== a.pieces[k] && !(k === "pneus" && c.pneus)) l.push({ cle: k, nom: titre, de: nomNiveau(genre, id, k, a.pieces[k], emportVehicule), vers: nomNiveau(genre, id, k, c.pieces[k], emportVehicule), prix: g.prixPiece(genre, id, k, c.pieces[k]), annuler: () => { c.pieces[k] = a.pieces[k]; }, poser: () => g.acheterPiece(genre, id, k, c.pieces[k]) });
  if (o.fiche && c.pneus) {
    const f = o.fiche, q = c.pneus, m = "neuf" in q ? q.neuf : p.jeux?.[q.jeu]?.monte;
    l.push({ cle: "train", nom: "neuf" in q ? "Quatre pneus neufs" : "Pneus du râtelier", de: "", vers: !m ? "Pneus d'origine" : TYPES_PNEUS[m.type].piste ? TYPES_PNEUS[m.type].nom : `${TYPES_PNEUS[m.type].nom}, ${GAMMES_PNEUS[m.gamme].nom.toLowerCase()}`, prix: g.illimite ? 0 : "neuf" in q ? remiser(prixTrain(f, q.neuf), o.tarifPneus) : 4 * MONTAGE, annuler: () => { c.pneus = null; c.pieces.pneus = a.pieces.pneus; }, poser: () => ("neuf" in q ? g.acheterPneus(f, q.neuf, o.tarifPneus) : g.remonterPneus(f, q.jeu)) });
  }
  if (c.autonome && !g.autonomeAcquise(id)) l.push({ cle: "autonome", nom: NOM_CONDUITE_AUTO, de: "", vers: "", prix: paye(PRIX_CONDUITE_AUTO, false), annuler: () => { c.autonome = a.autonome; }, poser: () => g.acheterAutonome(id) });
  if (o.fiche && c.ethanol !== a.ethanol) l.push({ cle: "ethanol", nom: "Boîtier éthanol E85", de: a.ethanol ? "Monté" : "", vers: c.ethanol ? "Monté, homologué" : "Retiré", prix: paye(PRIX_ETHANOL, !c.ethanol || g.ethanolAcquis(id)), annuler: () => { c.ethanol = a.ethanol; }, poser: () => g.reglerEthanol(id, c.ethanol) });
  if (c.echappement !== a.echappement) l.push({ cle: "echappement", nom: "Ligne d'échappement", de: nomLigne(id, a.echappement), vers: nomLigne(id, c.echappement), prix: c.echappement === null || c.echappement === "serie" ? 0 : paye(LIGNES[c.echappement].prix, g.ligneAcquise(id, c.echappement)), annuler: () => { c.echappement = a.echappement; }, poser: () => g.reglerEchappement(id, c.echappement) });
  return l;
}
/** Nom affiché d'une ligne ; celle d'origine dit ce qu'elle est. */
export const nomLigne = (id: string, x: Echappement | null): string => { const l = x ?? MOTOS.find((m) => m.id === id)?.echappement ?? "serie"; return l === "serie" ? "Ligne de série" : `${LIGNES[l].marque} ${LIGNES[l].nom}`; };
export const totalProjet = (l: readonly LigneProjet[]) => l.reduce((s, x) => s + x.prix, 0);
/** Tout ou rien : sans la somme entière, rien n'est monté. */
export function accepterProjet(g: GestionnaireGarage, l: readonly LigneProjet[]): { ok: boolean; raison?: string } {
  const manque = totalProjet(l) - g.credits; if (!g.illimite && manque > 0) return { ok: false, raison: "Crédits insuffisants" };
  for (const x of l) { const r = x.poser(); if (!r.ok) return r; }
  return { ok: true };
}
