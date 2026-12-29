/**
 * Prix du marché français, euros : `neuf` tant que le modèle dont chacun s'inspire est au catalogue, sinon `null` ; puis occasion fatiguée, correcte
 * et très belle, avec le kilométrage qui va avec. Fichier écrit par `node outils/cotes.ts prix.json` : corriger la source, pas ce tableau.
 */
export interface Cote { debut: number; fin: number | null; neuf: number | null; bas: number; moyen: number; haut: number; kmBas: number; kmHaut: number; collection?: true }
export const COTES: Record<"voiture" | "moto", Readonly<Record<string, Cote>>> = { voiture: {}, moto: {} };
