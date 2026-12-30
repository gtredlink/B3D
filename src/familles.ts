/**
 * Familles de véhicules : un même modèle vendu avec plusieurs moteurs et boîtes. Chaque version reste une fiche complète avec son identifiant
 * (sauvegardes, garage, cote, pannes, son et circulation n'ont rien de particulier à savoir) ; la famille ne sert qu'à les présenter ensemble.
 * Une fiche sans famille se comporte comme une famille d'elle seule. Seules les combinaisons moteur et boîte réellement vendues sont inscrites.
 */
export interface Famille {
  /** Nom commun, sans la marque. */
  nom: string;
  /** Libellé court de la motorisation : deux boîtes d'un même moteur le partagent. */
  version: string;
  /** Ordre de présentation, du plus modeste au plus sportif. */
  rang: number;
  boite?: string;
  /** Forme de caisse quand le modèle en a plusieurs ; absente : « 5 portes ». */
  caisse?: string;
  /** Version sportive d'origine : voix plus présente et bruit grave au passage en double embrayage. */
  sport?: boolean;
  /** Chiffres constructeur affichés au choix : 0 à 100 km/h (s), consommation mixte (L ou kWh aux 100 km). */
  zeroCent?: number;
  conso?: number;
}

type Genre = "voiture" | "moto";
type Fiche = { id: string; famille?: Famille };

export const FAMILLES: Record<Genre, Record<string, Famille>> = {
  voiture: {
    tarn7_10: { nom: "Tarn 7", version: "1.0 essence 110", rang: 1, boite: "Manuelle 6", zeroCent: 9.9, conso: 4.8 },
    tarn7_10a: { nom: "Tarn 7", version: "1.0 essence 110", rang: 1.5, boite: "Double embrayage 7", zeroCent: 9.9, conso: 4.8 },
    mistral: { nom: "Tarn 7", version: "1.5 essence 150", rang: 1.8, boite: "Manuelle 6", zeroCent: 8.3, conso: 5.1 },
    tarn7_15a: { nom: "Tarn 7", version: "1.5 essence 150", rang: 1.85, boite: "Double embrayage 7", zeroCent: 8.3, conso: 5.0 },
    tarn7_15sw: { nom: "Tarn 7", version: "1.5 essence 150", rang: 1.9, boite: "Double embrayage 7", caisse: "Break", zeroCent: 8.7, conso: 5.1 },
    tarn7_16d: { nom: "Tarn 7", version: "1.6 diesel 115", rang: 2, boite: "Manuelle 5", zeroCent: 10.2, conso: 4.1 },
    tarn7_16da: { nom: "Tarn 7", version: "1.6 diesel 115", rang: 2.5, boite: "Double embrayage 7", zeroCent: 10.5, conso: 3.9 },
    tarn7_20d: { nom: "Tarn 7", version: "2.0 diesel 150", rang: 3, boite: "Manuelle 6", zeroCent: 8.6, conso: 4.2 },
    tarn7_20da: { nom: "Tarn 7", version: "2.0 diesel 150", rang: 3.5, boite: "Double embrayage 7", zeroCent: 8.6, conso: 4.5 },
    tarn7_20sw: { nom: "Tarn 7", version: "2.0 diesel 150", rang: 3.6, boite: "Double embrayage 7", caisse: "Break", zeroCent: 8.9, conso: 4.6 },
    tarn7_elec: { nom: "Tarn 7", version: "Électrique 136", rang: 3.7, boite: "Directe", zeroCent: 9.6, conso: 15.3 },
    tarn7_gtdm: { nom: "Tarn 7", version: "Sport diesel 184", rang: 3.8, boite: "Manuelle 6", sport: true, zeroCent: 7.5, conso: 4.2 },
    tarn7_gtd: { nom: "Tarn 7", version: "Sport diesel 184", rang: 3.9, boite: "Double embrayage 6", sport: true, zeroCent: 7.5, conso: 4.5 },
    gti7_m: { nom: "Tarn 7", version: "Sport 220", rang: 4, boite: "Manuelle 6", sport: true, zeroCent: 6.5, conso: 6.0 },
    gti7: { nom: "Tarn 7", version: "Sport 220", rang: 4.5, boite: "Double embrayage 6", sport: true, zeroCent: 6.5, conso: 6.4 },
    gti7_230m: { nom: "Tarn 7", version: "Sport 230", rang: 4.6, boite: "Manuelle 6", sport: true, zeroCent: 6.5, conso: 6.0 },
    gti7_230: { nom: "Tarn 7", version: "Sport 230", rang: 4.7, boite: "Double embrayage 6", sport: true, zeroCent: 6.4, conso: 6.5 },
    gti7_245m: { nom: "Tarn 7", version: "Sport 245", rang: 4.8, boite: "Manuelle 6", sport: true, zeroCent: 6.2, conso: 6.6 },
    gti7_245: { nom: "Tarn 7", version: "Sport 245", rang: 4.9, boite: "Double embrayage 7", sport: true, zeroCent: 6.2, conso: 6.3 },
    gti7_265m: { nom: "Tarn 7", version: "Sport 265 Piste", rang: 4.92, boite: "Manuelle 6", sport: true, zeroCent: 6.3, conso: 6.9 },
    gti7_265: { nom: "Tarn 7", version: "Sport 265 Piste", rang: 4.94, boite: "Double embrayage 6", sport: true, zeroCent: 6.3, conso: 6.9 },
    gti7_290: { nom: "Tarn 7", version: "Sport 290 Coupe", rang: 4.96, boite: "Double embrayage 7", sport: true, zeroCent: 5.6, conso: 6.7 },
    tarn7_x: { nom: "Tarn 7", version: "X 310", rang: 5, boite: "Manuelle 6", sport: true, zeroCent: 5.1, conso: 7.9 },
    tarn7_xa: { nom: "Tarn 7", version: "X 310", rang: 5.5, boite: "Double embrayage 7", sport: true, zeroCent: 4.6, conso: 7.0 },
    tarn7_xsw: { nom: "Tarn 7", version: "X 310", rang: 5.6, boite: "Double embrayage 7", caisse: "Break", sport: true, zeroCent: 4.8, conso: 7.2 },
    eclair_sr: { nom: "Arc", version: "Propulsion", rang: 1, boite: "Directe", zeroCent: 6.1, conso: 13.2 },
    electrique: { nom: "Arc", version: "Intégrale", rang: 2, boite: "Directe", zeroCent: 4.4, conso: 14.0 },
    arc_perf: { nom: "Arc", version: "Performance", rang: 3, boite: "Directe", sport: true, zeroCent: 3.1, conso: 16.5 },
  },
  moto: {},
};

/** Pose `famille` sur les fiches inscrites. */
export function apparenter(genre: Genre, fiches: readonly Fiche[]) {
  for (const f of fiches) { const x = FAMILLES[genre][f.id]; if (x) f.famille = x; }
}

export const cleFamille = (f: Fiche) => f.famille?.nom ?? f.id;

/** Un groupe par famille, versions dans l'ordre du rang ; les groupes gardent l'ordre de leur première fiche. */
export function regrouper<T extends Fiche>(fiches: readonly T[]): T[][] {
  const g = new Map<string, T[]>();
  for (const f of fiches) { const k = cleFamille(f), l = g.get(k); if (l) l.push(f); else g.set(k, [f]); }
  return [...g.values()].map((l) => l.sort((a, b) => (a.famille?.rang ?? 0) - (b.famille?.rang ?? 0)));
}

/** Motorisations d'un groupe, sans doublon. */
export const motorisations = (g: readonly Fiche[]) => [...new Set(g.map((f) => f.famille?.version ?? f.id))];
/** Versions d'une motorisation : une par boîte proposée. */
export const boitesDe = <T extends Fiche>(g: readonly T[], version: string) => g.filter((f) => (f.famille?.version ?? f.id) === version);
export const CAISSE = "5 portes";
export const caisseDe = (f: Fiche) => f.famille?.caisse ?? CAISSE;
/** La version demandée, avec la même caisse puis la même boîte si elles existent pour ce moteur. */
export function versionDe<T extends Fiche>(g: readonly T[], version: string, boite?: string, caisse = CAISSE): T {
  const l = boitesDe(g, version), note = (f: T) => (caisseDe(f) === caisse ? 2 : 0) + (f.famille?.boite === boite ? 1 : 0);
  return [...l].sort((a, b) => note(b) - note(a))[0] ?? g[0];
}
