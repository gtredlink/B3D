/**
 * Consommation d'un moteur thermique, d'après sa cylindrée. Le carburant paie trois choses : ce qui sort au vilebrequin,
 * les frottements (ils montent avec la cylindrée et le régime) et, à l'essence, l'aspiration à travers un papillon
 * presque fermé. D'où les vrais écarts : un gros V8 boit déjà au ralenti et à petite allure, un petit turbo ou un diesel
 * reste sobre tant qu'on ne le force pas, et lever le pied coupe l'injection.
 */
import { borne, lisse } from "./maths.ts";
import { voixDe } from "../audio/voix.ts";

/** Cylindrées (cm³) des modèles dont la description ne la donne pas. */
const CYLINDREES: Record<string, number> = {
  citadine: 1000, coupe: 2000, berline_l6: 2998, rallye: 2457, mistral: 1498, zephyr_r: 1996, altair: 2480, groupeb: 2110, m4: 2993,
  ambassade: 1991, tribu: 1498, massif: 1984, baroudeur: 1996, colosse: 5200,
};
/** À carburateur : rendement d'époque, mélange riche, et pas de coupure au lever de pied. */
const CARBURATEUR = new Set(["chamois", "berlinette", "bronco68", "kitsune_240"]);

export interface FicheConso {
  id: string; architecture: string; consoSpecifique: number; ralenti: number;
  couple: readonly (readonly [number, number])[];
}

export interface ProfilConso {
  /** Cylindrée (m³) balayée par radian de vilebrequin. */
  balayage: number;
  /** Énergie utile tirée d'un litre (J), avant frottements. */
  parLitre: number;
  /** Alternateur, pompes, direction assistée (W au vilebrequin). */
  accessoires: number;
  diesel: boolean; carburateur: boolean; deuxTemps: boolean; ralenti: number;
}

const profils = new WeakMap<FicheConso, ProfilConso>();

export function profilConso(f: FicheConso, genre: "moto" | "voiture"): ProfilConso {
  let p = profils.get(f);
  if (!p) {
    const v = voixDe(f.architecture, genre), diesel = v.type === "diesel", deuxTemps = v.type.endsWith("2t"), carburateur = CARBURATEUR.has(f.id);
    // Sans cylindrée connue : celle qu'il faut pour ce couple (100 N·m par litre, 160 en suralimenté)
    const cm3 = CYLINDREES[f.id] ?? (v.cylindree || Math.max(...f.couple.map((c) => c[1])) / (v.suralimente || v.compresseur ? 0.16 : 0.1));
    // `consoSpecifique` est celle du meilleur point, frottements compris (environ 12 %) ; un diesel fait 18 % de mieux.
    const gParKwh = f.consoSpecifique * (diesel ? 0.82 : 1) * (carburateur ? 1.2 : 1) * 0.88;
    p = { balayage: cm3 * 1e-6 / (deuxTemps ? 2 * Math.PI : 4 * Math.PI), parLitre: (3.6e6 * (diesel ? 835 : 745)) / gParKwh, accessoires: genre === "voiture" ? 500 : 80 + 0.12 * cm3, diesel, carburateur, deuxTemps, ralenti: f.ralenti };
    profils.set(f, p);
  }
  return p;
}

/**
 * Débit de carburant en L/s. `couple` : au vilebrequin (N·m, négatif en frein moteur) ; `omega` : rad/s ;
 * `gaz` : ouverture 0 à 1 ; `entraine` : la voiture tire le moteur (rapport engagé, embrayage collé).
 */
export function debitCarburant(p: ProfilConso, couple: number, omega: number, gaz: number, entraine: boolean): number {
  const tr = omega * 9.549;
  if (omega < 5) return 0;
  if (entraine && gaz < 0.01 && !p.carburateur && !p.deuxTemps && tr > 1.25 * p.ralenti) return 0; // coupure d'injection
  const frottement = (p.deuxTemps ? 55e3 : p.diesel ? 110e3 : 85e3) + 17 * tr;                      // Pa
  // Papillon presque fermé ; un deux-temps y perd aussi du mélange frais à l'échappement
  const papillon = p.diesel ? 6e3 : p.deuxTemps ? 25e3 + 150e3 * (1 - borne(gaz, 0, 1)) : 60e3 * (1 - borne(gaz, 0, 1));
  // Pleine charge à l'essence : mélange enrichi pour refroidir
  const riche = p.diesel ? 1 : 1 + 0.16 * lisse(0.8, 1, gaz) * lisse(0.4, 1, tr / (5 * p.ralenti));
  return (((Math.max(0, couple) + (frottement + papillon) * p.balayage) * omega + p.accessoires) * riche) / p.parLitre;
}

/** Affichage de bord : au-delà, l'ordinateur plafonne. */
export const CONSO_MAX = 99.9;
