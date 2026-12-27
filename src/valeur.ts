/** Valeur des véhicules et coût des accidents : une rayure de supercar coûte plus cher qu'une citadine à refaire. */
import type { EtatDegats } from "./degats.ts";
import type { FicheMoto } from "./motos.ts";
import type { FicheVoiture } from "./voitures.ts";

type Fiche = FicheMoto | FicheVoiture;
const chevaux = (f: Fiche) => f.couple.reduce((m, [t, n]) => Math.max(m, (n * t) / 7023.5), 0);

/** Prix neuf estimé, en dollars : gabarit, puissance rapportée à la masse et catégorie. */
export function prixVehicule(f: Fiche): number {
  if (f.prix) return f.prix;
  const ch = chevaux(f), rapport = ch / (f.masse / 1000);
  if (!("carrosserie" in f.visuel)) {
    const luxe = /Custom|GT|Routière|Trail/.test(f.categorie) ? 1.55 : /Superbike|Hyper|Café/.test(f.categorie) ? 1.35 : 1;
    return Math.round(((2600 + f.masse * 7 + 3300 * (rapport / 400) ** 1.6) * luxe) / 100) * 100;
  }
  const base = 4000 + f.masse * 8, elec = f.electrique ? 0.32 : 1;
  return Math.round((base * (f.electrique ? 1.35 : 1) * (1 + elec * (rapport / 130) ** 2.05)) / 100) * 100;
}

export type Difficulte = "facile" | "moyen" | "difficile" | "libre";
/** Règles d'argent. `plafond` : part maximale du portefeuille qu'un accident peut prendre, pour ne jamais ruiner une partie. */
export const DIFFICULTES: Record<Difficulte, { nom: string; somme: number; gains: number; casse: number; plafond: number; dire: string }> = {
  facile: { nom: "Facile", somme: 25_000, gains: 2, casse: 0.4, plafond: 0.08, dire: "Gains doublés, accidents presque indolores." },
  moyen: { nom: "Moyen", somme: 15_000, gains: 1.3, casse: 0.75, plafond: 0.2, dire: "Gains majorés de 30 %, accidents raisonnables." },
  difficile: { nom: "Difficile", somme: 5_000, gains: 1, casse: 1, plafond: 0.45, dire: "Gains normaux, chaque accident compte." },
  libre: { nom: "Libre", somme: 15_000, gains: 1.3, casse: 0.75, plafond: 0.2, dire: "La somme de votre choix, avec les règles du niveau moyen." },
};

/** Prix de reprise : 65 % du neuf, moins ce que coûtent les bosses. */
export const prixReprise = (prix: number, total = 0) => Math.round((prix * 0.65 * (1 - 0.6 * Math.max(0, Math.min(1, total)))) / 50) * 50;

export type Assurance = "franchise" | "aucune" | "gratuit";
export const ASSURANCES: Record<Assurance, { nom: string; dire: string }> = {
  franchise: { nom: "Assuré", dire: "Vous payez une petite franchise (100 $ + 0,6 % de la valeur), puis 5 % du reste." },
  aucune: { nom: "Sans assurance", dire: "Vous payez toute la réparation, au prix réel." },
  gratuit: { nom: "Gratuit", dire: "Les accidents ne coûtent rien." },
};

export interface Facture {
  /** Coût réel de la réparation. */
  total: number;
  /** Part à la charge du joueur. */
  aPayer: number;
  /** Réparer coûterait plus que l'essentiel du prix d'achat. */
  epave: boolean;
  lignes: { nom: string; cout: number }[];
}

/** Au-delà de cette part de la valeur, le véhicule est remplacé au lieu d'être réparé. */
const SEUIL_EPAVE = 0.72;

/** Facture détaillée : chaque organe touché, au prorata de la valeur du véhicule et de la gravité. */
export function factureReparation(d: EtatDegats, prix: number, assurance: Assurance = "aucune"): Facture {
  const g = Math.max(0, Math.min(1, d.total)), roues = d.roues.reduce((s, r) => s + (r > 0.05 ? Math.min(1, r) : 0), 0);
  let lignes = [
    // Une rayure reste bon marché ; au-delà de la moitié des dégâts, la structure est touchée.
    { nom: "carrosserie", cout: g < 0.05 ? 0 : prix * (0.30 * g ** 1.6 + 0.16 * Math.max(0, g - 0.5) * 2) },
    { nom: "roues", cout: roues * Math.max(110, prix * 0.012) },
    { nom: "direction", cout: Math.abs(d.tirage) > 0.05 ? Math.min(1, Math.abs(d.tirage)) * prix * 0.03 : 0 },
    { nom: "moteur", cout: d.moteurCasse ? prix * 0.2 : 0 },
    { nom: "pare-chocs", cout: (Number(d.pareChocsAvPerdu) + Number(d.pareChocsArPerdu)) * prix * 0.018 },
    { nom: "capot", cout: d.capotPlie ? prix * 0.02 : 0 },
    { nom: "aileron", cout: d.aileronPerdu ? prix * 0.012 : 0 },
    { nom: "phare", cout: d.phareCasse ? prix * 0.012 : 0 },
  ].map((l) => ({ nom: l.nom, cout: Math.round(l.cout / 10) * 10 })).filter((l) => l.cout > 0);
  let total = lignes.reduce((s, l) => s + l.cout, 0);
  const epave = total > prix * SEUIL_EPAVE;
  if (epave) { total = Math.round((prix * 0.8) / 10) * 10; lignes = [{ nom: "véhicule détruit, remplacé", cout: total }]; }
  const franchise = 100 + prix * 0.006;
  const aPayer = assurance === "gratuit" ? 0 : assurance === "aucune" ? total
    : Math.round((Math.min(total, franchise) + Math.max(0, total - franchise) * 0.05) / 10) * 10;
  return { total, aPayer, epave, lignes };
}

/** Somme réellement prélevée : adoucie par la difficulté, et jamais plus qu'une part du portefeuille. */
export function aPrelever(f: Facture, credits: number, d: Difficulte): number {
  const { casse, plafond } = DIFFICULTES[d];
  return Math.max(0, Math.min(credits, Math.round(Math.min(f.aPayer * casse, credits * plafond) / 10) * 10));
}
