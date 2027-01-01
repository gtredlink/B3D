// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Devis de l'atelier : ce que le diagnostic a trouvé, ligne par ligne, avec son prix. Logique pure ; l'affichage est dans `main.ts`. */
import { MONTAGE } from "./pneumatiques.ts";
import { remiser, tarifOrgane, type Tarifs } from "./enseignes.ts";
import { type Carnet, coutElec, coutEntretien, detailEntretien, type Elec, ELECS, kmMoteur, LISTE_ORGANES, ORGANES, type Organe } from "./usure.ts";
import { causePrincipale, coutBruit, coutMoteur, PALIER_REFECTION, PALIER_VOYANT, usureMoteur } from "./surregime.ts";
import { COUT_MECHE, coutCreve, coutJante, nomRoue, pneusAChanger, reparable } from "./crevaison.ts";
import { coutCuve, troubleDe } from "./carburants.ts";
import { sansChoc } from "./usureChoc.ts";
import { aPrelever, type Difficulte, type Facture } from "./valeur.ts";

export type Urgence = "maintenant" | "bientot" | "attendre";
export const URGENCES: Record<Urgence, string> = { maintenant: "À faire maintenant", bientot: "À faire bientôt", attendre: "Peut attendre" };
export interface LigneDevis {
  cle: Organe | Elec | "choc" | "moteur" | "echange" | "poussoirs" | "silencieux" | "creve" | "meche" | "cuve" | "allumage";
  nom: string; etat: string; effet: string;
  piece: number; main: number;
  /** Retiré par le tarif du garage, et pris en charge par l'assurance ou la difficulté. */
  remise: number; assurance: number; /** Payé par l'assureur de l'autre conducteur. */ tiers?: number;
  prix: number;
  urgence: Urgence;
  /** Choc : le chiffrage élément par élément. */
  detail?: Facture["lignes"];
}
export interface Demande {
  carnet: Carnet; elecs: readonly Elec[]; electrique: boolean; sansEmbrayage: boolean;
  /** Prix neuf du véhicule. */
  neuf: number; genre: "voiture" | "moto";
  facture: Facture; credits: number; difficulte: Difficulte;
  /** Moteur diesel, et boîtier éthanol monté : jugent le carburant du réservoir. */
  diesel?: boolean; ethanol?: boolean;
  /** Prix d'un train des pneus montés, s'ils viennent de la boutique. */
  train?: number;
  tarifs: Pick<Tarifs, "reparation" | "entretien" | "organes">;
  /** Travaux qu'appelle la recherche d'un bruit (`bruits.ts`) : ouvre les réparations qu'un contrôle ordinaire ne propose pas. */
  bruits?: ReadonlySet<LigneDevis["cle"]>;
}
/** Plusieurs façons de soigner le même mal, moteur ou pneu crevé : on n'en retient qu'une. */
export const AU_CHOIX: readonly (readonly LigneDevis["cle"][])[] = [["poussoirs", "moteur", "echange"], ["meche", "creve", "pneus"]];
/** Nom d'un organe pour ce véhicule : ni vidange ni embrayage sur une électrique. */
export const nomElement = (k: Organe | Elec, electrique: boolean, sansEmbrayage: boolean) => (k in ELECS ? ELECS[k as Elec].nom : k === "revision" && electrique ? "Révision" : k === "transmission" && sansEmbrayage ? "Transmission" : ORGANES[k as Organe].nom);

export function etablirDevis(d: Demande): LigneDevis[] {
  const l: LigneDevis[] = [];
  if (d.facture.total > 0) {
    // Le prélèvement suit l'assurance, la difficulté et le tarif du garage : le devis annonce exactement ce qui sera payé.
    const plein = aPrelever(d.facture, d.credits, d.difficulte), prix = aPrelever(d.facture, d.credits, d.difficulte, d.tarifs.reparation), main = d.facture.lignes.reduce((s, x) => s + x.main, 0);
    // Les éléments de carrosserie sont dans le détail ; restent les organes que le choc a abîmés dessous.
    const organes = LISTE_ORGANES.filter((k) => d.carnet.choc?.[k]).map((k) => nomElement(k, d.electrique, d.sansEmbrayage));
    l.push({ cle: "choc", nom: "Réparation du choc", etat: organes.length ? `Touché : ${organes.join(", ")}` : "Carrosserie, détail par pièce", effet: "Tenue de route, moteur ou carrosserie touchés", piece: d.facture.total - main, main, remise: plein - prix, assurance: d.facture.total - (d.facture.tiers ?? 0) - plein, tiers: d.facture.tiers, prix, urgence: "maintenant", detail: d.facture.lignes });
  }
  const ligne = (cle: Organe | Elec, etat: string, effet: string, p: { piece: number; main: number }, urgence: Urgence) => {
    const total = p.piece + p.main, prix = remiser(total, tarifOrgane(d.tarifs, cle in ELECS ? "elec" : cle as Organe));
    l.push({ cle, nom: nomElement(cle, d.electrique, d.sansEmbrayage), etat, effet, ...p, remise: total - prix, assurance: 0, prix, urgence });
  };
  for (const k of LISTE_ORGANES) {
    // Les pièces abîmées par le choc sont comprises dans sa réparation.
    const u = d.facture.total > 0 ? sansChoc(d.carnet, k) : d.carnet.use[k]; if (u < 0.4) continue;
    ligne(k, u >= 1 ? d.carnet.choc?.[k] && !d.facture.total ? "Abîmé par un choc" : "Échéance dépassée" : `Usé à ${Math.round(u * 100)} %`, k === "revision" && d.electrique ? "Liquides et filtre d'habitacle à remplacer" : ORGANES[k].dire, k === "pneus" && d.train ? { piece: d.train - 4 * MONTAGE, main: 4 * MONTAGE } : detailEntretien(k, d.neuf), u >= 1 ? "maintenant" : u >= 0.8 ? "bientot" : "attendre");
  }
  const m = usureMoteur(d.carnet), casse = Boolean(d.carnet.casse), entendu = !d.electrique && !casse && Boolean(d.bruits?.has("poussoirs") || d.bruits?.has("moteur")), grave = m >= PALIER_REFECTION || Boolean(d.bruits?.has("moteur"));
  if (!d.electrique && (casse || m >= PALIER_REFECTION || entendu)) {
    const p = coutMoteur(d.genre, d.neuf, casse), total = p.piece + p.main, tarif = remiser(total, d.tarifs.entretien), cause = causePrincipale(d.carnet);
    // Moteur cassé : comme pour un choc, l'atelier ne demande jamais plus que ce que l'on possède.
    const prix = casse ? Math.min(tarif, Math.max(0, d.credits)) : tarif;
    l.push({ cle: "moteur", nom: casse ? "Remplacement du moteur" : "Réfection du moteur", etat: `${casse ? "Moteur cassé" : `Fatigué à ${Math.round(m * 100)} %`}${cause ? ` : ${cause}` : ""}`, effet: casse ? "Le véhicule ne roule plus" : "Il cliquette, puis cogne, puis casse. La vidange est comprise", ...p, remise: total - tarif, assurance: tarif - prix, prix, urgence: casse ? "maintenant" : m >= PALIER_VOYANT + 0.15 ? "maintenant" : m >= PALIER_VOYANT || (entendu && grave) ? "bientot" : "attendre" });
  }
 const enPlus = (cle: "echange" | "poussoirs" | "silencieux" | "allumage", nom: string, etat: string, effet: string, p: { piece: number; main: number }, urgence: Urgence) => {
    const total = p.piece + p.main, prix = remiser(total, d.tarifs.entretien); l.push({ cle, nom, etat, effet, ...p, remise: total - prix, assurance: 0, prix, urgence });
  };
  if (entendu) {
    enPlus("poussoirs", "Réglage du jeu aux soupapes", "Cliquetis entendu à l'essai", "Le cliquetis se tait ; l'usure du moteur reste", coutBruit("poussoirs", d.genre, d.neuf), grave ? "attendre" : "bientot");
    enPlus("echange", "Échange du moteur", "Moteur neuf posé, vidange comprise", "Repart de zéro kilomètre : ni bruit, ni usure", coutMoteur(d.genre, d.neuf, true), "attendre");
  }
  if (!d.electrique && d.bruits?.has("silencieux")) enPlus("silencieux", "Échappement complet", "Ligne percée", "Le souffle à l'accélération disparaît", coutBruit("silencieux", d.genre, d.neuf), "bientot");
  if (!d.electrique && !casse && d.carnet.allumage) enPlus("allumage", d.diesel ? "Capteur et injecteur" : "Capteur et bobine d'allumage", `Ratés, moteur de ${Math.round(kmMoteur(d.carnet) / 1000).toLocaleString("fr-FR")} 000 km`, "Ratés à l'accélération, ralenti instable", { piece: Math.round((110 + 0.005 * d.neuf) / 10) * 10, main: 90 }, d.carnet.allumage >= 1 ? "maintenant" : "bientot");
  const e = d.carnet.creve;
  if (e) {
    // Du moins cher au plus complet : la mèche si le pneu s'y prête, ce pneu ou les deux du même essieu, ou tout le train.
    const moto = d.genre === "moto", use = d.carnet.use.pneus, n = pneusAChanger(use, moto), meche = reparable(e, use), train = l.find((x) => x.cle === "pneus"), roue = nomRoue(e.roue, moto), mort = use >= 1 && train !== undefined;
    const poser = (cle: "creve" | "meche", nom: string, etat: string, effet: string, p: { piece: number; main: number }, urgence: Urgence) => { const total = p.piece + p.main, prix = remiser(total, tarifOrgane(d.tarifs, "pneus")); l.push({ cle, nom, etat, effet, ...p, remise: total - prix, assurance: 0, prix, urgence }); };
    if (meche) poser("meche", "Réparation du pneu", `Roue ${roue}, crevaison lente`, "Mèche posée de l'intérieur, étanchéité refaite : le pneu garde son usure", { ...COUT_MECHE }, "maintenant");
    const jante = e.jante > 0.05, pourquoi = jante ? ", roulée sur la jante" : meche ? "" : e.vite ? ", pneu éclaté" : e.flanc ? ", flanc coupé" : use >= 1 ? ", gomme trop usée pour réparer" : ", roulé à plat trop longtemps";
    poser("creve", n > 1 ? `Deux pneus ${e.roue < 2 ? "avant" : "arrière"}${jante ? " et jante" : ""}` : jante ? "Pneu et jante" : "Pneu neuf", `Roue ${roue}${pourquoi}`, n > 1 ? "Sur un même essieu, les pneus s'usent ensemble" : "Tenue de route et freinage très réduits", coutCreve(e, d.train ?? coutEntretien("pneus", d.neuf), moto, d.neuf, n), meche || mort ? "attendre" : "maintenant");
    if (train) { const x = coutJante(e, moto, d.neuf); train.piece += x; train.prix += x; train.urgence = mort ? "maintenant" : "attendre"; }
  }
  const u = d.carnet.cuve, t = troubleDe(u, Boolean(d.diesel), d.ethanol);
  if (u && !d.electrique && (t || u.mal >= 1)) {
    // Moteur arrêté : jamais plus que ce que l'on possède, sinon le véhicule resterait bloqué.
    const p = coutCuve(u, Boolean(d.diesel), d.genre === "moto", d.neuf), total = p.piece + p.main, tarif = remiser(total, d.tarifs.entretien), stop = u.mal >= 1, prix = stop ? Math.min(tarif, Math.max(0, d.credits)) : tarif;
    l.push({ cle: "cuve", nom: p.injection ? "Vidange du réservoir et injection" : "Vidange du réservoir", etat: `${stop ? "Moteur arrêté" : "Mauvais mélange"} : ${u.faux >= u.e85 || d.ethanol ? d.diesel ? "essence dans un diesel" : "gazole dans un moteur à essence" : "trop d'E85 sans boîtier"}`, effet: p.injection ? "Pompe et injecteurs à remplacer, circuit rincé" : "Réservoir vidé, circuit rincé, filtre neuf", piece: p.piece, main: p.main, remise: total - tarif, assurance: tarif - prix, prix, urgence: "maintenant" });
  }
  for (const k of d.elecs) {
    const e = d.carnet.elec[k]; if (e.mal <= 0 && e.use < 1) continue;
    ligne(k, e.mal >= 1 ? "En panne" : e.mal > 0 ? "Panne qui va et vient" : "Pièce âgée, encore bonne", ELECS[k].dire, coutElec(k, d.neuf), e.mal >= 1 ? "maintenant" : e.mal > 0 ? "bientot" : "attendre");
  }
  const rang = { maintenant: 0, bientot: 1, attendre: 2 };
  return l.sort((a, b) => rang[a.urgence] - rang[b.urgence]);
}
export const totalDevis = (l: readonly LigneDevis[], choix: ReadonlySet<string>) => l.reduce((s, x) => s + (choix.has(x.cle) ? x.prix : 0), 0);
/** Lignes cochées d'avance : tout ce qui presse. */
export const choixConseille = (l: readonly LigneDevis[]) => new Set<string>(l.filter((x) => x.urgence !== "attendre").map((x) => x.cle));
