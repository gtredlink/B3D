/** Carnet d'entretien : kilométrage, échéances de chaque organe et effets d'un entretien en retard. */
export type Organe = "revision" | "pneus" | "freins" | "suspension" | "transmission";
export const ORGANES: Record<Organe, { nom: string; dire: string; voiture: number; moto: number; fixe: number; part: number }> = {
  // Intervalles réels, km. `fixe` + `part` du prix neuf : coût de l'intervention.
  revision: { nom: "Vidange et révision", dire: "Moteur moins puissant", voiture: 15_000, moto: 10_000, fixe: 80, part: 0.004 },
  pneus: { nom: "Pneus", dire: "Moins d'adhérence", voiture: 40_000, moto: 12_000, fixe: 160, part: 0.012 },
  freins: { nom: "Freins", dire: "Freinage plus long", voiture: 35_000, moto: 18_000, fixe: 110, part: 0.007 },
  suspension: { nom: "Amortisseurs", dire: "Tenue de route floue", voiture: 80_000, moto: 40_000, fixe: 240, part: 0.014 },
  transmission: { nom: "Embrayage et transmission", dire: "Reprises plus molles", voiture: 120_000, moto: 25_000, fixe: 260, part: 0.016 },
};
export const LISTE_ORGANES = Object.keys(ORGANES) as Organe[];

/** Kilomètres inscrits au compteur pour un kilomètre roulé. */
export const COMPTEURS = [1, 2, 5, 10, 100] as const;
export type Echelle = "aucun" | "x1" | "x2" | "x3" | "x5" | "x10" | "x100" | "x1000";
export const ECHELLES: Record<Echelle, { nom: string; fois: number }> = {
  aucun: { nom: "Aucun", fois: 0 }, x1: { nom: "Réaliste", fois: 1 }, x2: { nom: "×2", fois: 2 }, x3: { nom: "×3", fois: 3 }, x5: { nom: "×5", fois: 5 }, x10: { nom: "×10", fois: 10 }, x100: { nom: "×100", fois: 100 }, x1000: { nom: "×1000", fois: 1000 },
};

export interface Carnet {
  /** Kilomètres réellement parcourus. */
  km: number;
  /** Part de l'intervalle consommée : 1 = échéance atteinte, au-delà on est en retard. */
  use: Record<Organe, number>;
}
export const carnetNeuf = (): Carnet => ({ km: 0, use: { revision: 0, pneus: 0, freins: 0, suspension: 0, transmission: 0 } });
/** Carnet d'un véhicule d'occasion : du kilométrage et des organes entamés, tous encore bons et réparables. */
export function carnetOccasion(genre: "voiture" | "moto", h: () => number = Math.random): Carnet {
  const c = carnetNeuf(); c.km = Math.round(genre === "moto" ? 9_000 + h() * 31_000 : 35_000 + h() * 95_000);
  for (const k of LISTE_ORGANES) c.use[k] = 0.25 + h() * 0.5;
  return c;
}
/** Remet d'aplomb un carnet lu dans une sauvegarde, complet ou non. */
export function lireCarnet(b: unknown): Carnet {
  const c = carnetNeuf(), o = (b && typeof b === "object" ? b : {}) as Partial<Carnet>, bon = (x: unknown, max: number) => (typeof x === "number" && Number.isFinite(x) ? Math.min(max, Math.max(0, x)) : 0);
  c.km = bon(o.km, 1e7); for (const k of LISTE_ORGANES) c.use[k] = bon(o.use?.[k], 3);
  return c;
}

/** Façon de conduire pendant la distance parcourue, chaque valeur de 0 à 1. */
export interface Conduite { frein: number; regime: number; glisse: number; secousses: number }
/** Ajoute `metres` parcourus. Conduite coulée : un peu mieux que les intervalles ; conduite brutale : deux à trois fois plus vite. */
export function rouler(c: Carnet, metres: number, genre: "voiture" | "moto", fois: number, a: Conduite, compteur = 1) {
  c.km += (metres / 1000) * compteur;
  if (!fois) return;
  const d = (metres / 1000) * fois, plus: Record<Organe, number> = { revision: 0.75 + 0.8 * a.regime ** 2, pneus: 0.8 + 2.4 * a.glisse, freins: 0.55 + 4 * a.frein, suspension: 0.85 + 2 * a.secousses, transmission: 0.8 + 0.8 * a.regime ** 2 };
  for (const k of LISTE_ORGANES) c.use[k] = Math.min(3, c.use[k] + (d * plus[k]) / ORGANES[k][genre]);
}

/** Multiplicateurs appliqués à la physique. */
export interface Entretien { puissance: number; frein: number; adherence: number; amorti: number }
export const ENTRETIEN_NEUF: Entretien = { puissance: 1, frein: 1, adherence: 1, amorti: 1 };
/** Aucun effet jusqu'à l'échéance ; ensuite la baisse est progressive et atteint son plafond à deux fois l'intervalle. */
export function effets(c: Carnet): Entretien {
  const r = (k: Organe) => Math.min(1, Math.max(0, c.use[k] - 1));
  return { puissance: (1 - 0.25 * r("revision")) * (1 - 0.12 * r("transmission")), frein: 1 - 0.3 * r("freins"), adherence: 1 - 0.18 * r("pneus"), amorti: 1 - 0.45 * r("suspension") };
}
/** Coût d'une intervention, arrondi à 10 €. */
export const coutEntretien = (k: Organe, prix: number) => Math.round((ORGANES[k].fixe + ORGANES[k].part * prix) / 10) * 10;
/** Kilomètres restants avant l'échéance au rythme de l'intervalle, négatif en cas de retard. */
export const kmRestants = (c: Carnet, k: Organe, genre: "voiture" | "moto", fois: number) => (fois ? ((1 - c.use[k]) * ORGANES[k][genre]) / fois : Infinity);
/** Décote à la revente : 1 à neuf, jusqu'à 0,55 pour un véhicule très roulé et mal suivi. `fois` rapproche le compteur de l'usure choisie. */
export const decote = (c: Carnet, fois: number) => Math.max(0.55, 1 - Math.min(0.3, (c.km * Math.max(1, fois)) / 600_000) - 0.03 * LISTE_ORGANES.filter((k) => c.use[k] > 1).length);
