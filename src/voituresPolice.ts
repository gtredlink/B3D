/**
 * Véhicules de police, tirés des fiches du catalogue : même moteur, même masse, mêmes pneus. Livrée générique, aucun insigne réel.
 * SUV familial et berline en patrouille, break rapide ou coupé léger pour intercepter sur autoroute.
 */
import { prixVehicule } from "./valeur.ts";
import { type FicheVoiture, voitureParId } from "./voitures.ts";

const service = (id: string, nom: string, base: string, plus: Partial<FicheVoiture> = {}): FicheVoiture => {
  const f = voitureParId(base); return { ...f, ...plus, id, nom, prix: prixVehicule(f), visuel: { ...f.visuel, couleur: 0xf3f5f7, jantes: 0x9aa2ab, signature: f.visuel.signature } };
};
/** Version longue à trois rangs du SUV compact : empattement allongé de 16 cm, et la masse qui va avec. */
function suvLong(): FicheVoiture {
  const f = voitureParId("versant"), k = 2.84 / f.empattement, m = 1.06;
  const s = service("police_suv", "SUV de police", "versant", { longueur: 4.641, empattement: 2.84, cgArriere: f.cgArriere * k, masse: Math.round(f.masse * m), inertieLacet: f.inertieLacet * m * k * k, inertieTangage: f.inertieTangage * m * k * k, passagers: 6 });
  s.visuel.hauteur = 1.66; return s;
}
/** Voiture banalisée de l'équipe qui mesure : un break comme un autre. */
export const banalisee = (): FicheVoiture => { const f = voitureParId("tarn7_20sw"); return { ...f, id: "police_banalisee", visuel: { ...f.visuel, couleur: 0x6f7a86 } }; };
let parc: { suv: FicheVoiture; berline: FicheVoiture; break: FicheVoiture; coupe: FicheVoiture } | null = null;
export const parcPolice = () => (parc ??= { suv: suvLong(), berline: service("police_berline", "Berline de police", "estuaire"), break: service("police_break", "Break d'interception", "tarn7_xsw"), coupe: service("police_coupe", "Coupé d'interception", "berlinette250") });
/** Fiche de police d'après son nom, pour l'usine à carrosseries (`usine.ts`). */
export const fichePolice = (id: string): FicheVoiture | undefined => (id.startsWith("police_") ? [...Object.values(parcPolice()), banalisee()].find((f) => f.id === id) : undefined);
/** Le coupé d'intervention reste rare : une fois sur quatre. */
export const PART_COUPE = 0.25;
export const patrouilleur = (alea: () => number) => (alea() < 0.55 ? parcPolice().suv : parcPolice().berline);
export const intercepteur = (alea: () => number) => (alea() < PART_COUPE ? parcPolice().coupe : parcPolice().break);
