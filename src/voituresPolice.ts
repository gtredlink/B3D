// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Véhicules de police et de gendarmerie, tirés des fiches du catalogue : même moteur, même masse, mêmes pneus. Livrée générique, aucun insigne réel.
 * Police : SUV familial et berline en patrouille. Gendarmerie, sur autoroute : break rapide, coupé léger ou grosse moto pour intercepter.
 */
import { type FicheMoto, MOTOS } from "./motos.ts";
import { prixVehicule } from "./valeur.ts";
import { type FicheVoiture, voitureParId } from "./voitures.ts";

const service = (id: string, nom: string, base: string, plus: Partial<FicheVoiture> = {}): FicheVoiture => {
  const f = voitureParId(base); return { ...f, ...plus, id, nom, prix: prixVehicule(f), visuel: { ...f.visuel, couleur: 0xf3f5f7, jantes: 0x9aa2ab, signature: f.visuel.signature ?? base } };
};
/** Version longue à trois rangs du SUV compact : empattement allongé de 16 cm, et la masse qui va avec. */
function suvLong(): FicheVoiture {
  const f = voitureParId("versant"), k = 2.84 / f.empattement, m = 1.06;
  const s = service("police_suv", "SUV de police", "versant", { longueur: 4.641, empattement: 2.84, cgArriere: f.cgArriere * k, masse: Math.round(f.masse * m), inertieLacet: f.inertieLacet * m * k * k, inertieTangage: f.inertieTangage * m * k * k, passagers: 6 });
  s.visuel.hauteur = 1.65; s.visuel.signature = "versant7"; return s;
}
/** Voiture banalisée de l'équipe qui mesure : un break comme un autre. */
export const banalisee = (): FicheVoiture => { const f = voitureParId("tarn7_20sw"); return { ...f, id: "police_banalisee", visuel: { ...f.visuel, couleur: 0x6f7a86 } }; };
/** Police partout, gendarmerie sur autoroute. */
export type Service = "police" | "gendarmerie";
export type FichePolice = FicheVoiture | FicheMoto;
export const estMoto = (f: FichePolice): f is FicheMoto => !("carrosserie" in f.visuel);
/** Demi-largeur et demi-longueur, m : le guidon et les sacoches d'une moto débordent du gabarit de ses chocs. */
export const emprise = (f: FichePolice) => (estMoto(f) ? { dl: 0.48, dL: 1.1 } : { dl: f.largeur / 2, dL: f.longueur / 2 });
const MARINE = 0x14264d, POLO = 0x9dbfe0;
const marine = (f: FicheVoiture): FicheVoiture => ({ ...f, visuel: { ...f.visuel, couleur: MARINE } });
/** Grosse routière du catalogue, telle quelle : seule la tenue change. */
function motoGendarme(): FicheMoto {
  const f = MOTOS.find((m) => m.id === "gt")!; return { ...f, id: "police_moto", nom: "Moto d'interception", visuel: { ...f.visuel, couleur: MARINE, accent: 0xf3f5f7, jantes: 0x24262b, piloteCouleur: MARINE, casque: 0xf3f5f7, uniforme: true } };
}
const batirParc = () => {
  const suv = suvLong(), berline = service("police_berline", "Berline de police", "estuaire"), compact = service("police_compact", "SUV compact de police", "versant"), citadine = service("police_citadine", "Citadine de police", "luciole"), fourgonnette = service("police_fourgonnette", "Fourgonnette de police", "facteur");
  return {
    suv, berline, compact, citadine, fourgonnette, toutChemin: marine(service("police_tout_chemin", "Tout-chemin de gendarmerie", "plai")), fourgonnetteGendarme: marine({ ...fourgonnette, id: "police_fourgonnette_gend", nom: "Fourgonnette de gendarmerie" }), break: marine(service("police_break", "Break d'interception", "tarn7_xsw")), coupe: marine(service("police_coupe", "Coupé d'interception", "berlinette250")), moto: motoGendarme(),
    // Mêmes véhicules que la police, pour les barrages d'autoroute.
    suvGendarme: marine({ ...suv, id: "police_suv_gend", nom: "SUV de gendarmerie" }), berlineGendarme: marine({ ...berline, id: "police_berline_gend", nom: "Berline de gendarmerie" }),
  };
};
let parc: ReturnType<typeof batirParc> | null = null;
export const parcPolice = () => (parc ??= batirParc());
const GENDARMES = new Set(["police_break", "police_coupe", "police_moto", "police_suv_gend", "police_berline_gend", "police_tout_chemin", "police_fourgonnette_gend"]);
export const serviceDe = (f: { id: string } | null): Service => (f && GENDARMES.has(f.id) ? "gendarmerie" : "police");
/** Le même véhicule aux couleurs de la gendarmerie. */
export const enGendarmerie = (f: FicheVoiture): FicheVoiture => (f.id === "police_suv" ? parcPolice().suvGendarme : f.id === "police_berline" ? parcPolice().berlineGendarme : f.id === "police_compact" ? parcPolice().toutChemin : f);
/** Nom lu par le joueur quand il le percute. */
export const nomDe = (f: FichePolice) => (estMoto(f) ? "une moto de gendarmerie" : `une voiture de ${serviceDe(f)}`);
/** Polo bleu clair et pantalon marine en gendarmerie, marine en police. */
export const TENUES: Record<Service, { haut: number; bas: number; dos: string }> = { police: { haut: 0x1b2a44, bas: 0x1b2a44, dos: "POLICE" }, gendarmerie: { haut: POLO, bas: 0x16223f, dos: "GENDARMERIE" } };
/** Un texte écrit pour la police, tel que le joueur le lit quand la gendarmerie s'occupe de lui. */
export const auNom = (texte: string, s: Service, moto = false) => (s === "police" ? texte : texte.replace(/([Ll]a) police/g, "$1 gendarmerie").replace(/de police/g, "de gendarmerie").replace(/^Police :/, "Gendarmerie :").replace("La voiture de", moto ? "La moto de" : "La voiture de"));

/** Fiche de police d'après son nom, pour l'usine à carrosseries (`usine.ts`). */
export const fichePolice = (id: string): FicheVoiture | undefined => (id.startsWith("police_") ? [...Object.values(parcPolice()), banalisee()].find((f): f is FicheVoiture => f.id === id && !estMoto(f)) : undefined);
export const motoPolice = (id: string): FicheMoto | undefined => (id === "police_moto" ? parcPolice().moto : undefined);
/** Sur autoroute, l'équipe qui s'élance : un coupé une fois sur quatre, une moto une fois sur quatre, sinon un break. */
export const PART_COUPE = 0.25, PART_MOTO = 0.25;
export const patrouilleur = (alea: () => number) => { const x = alea(), p = parcPolice(); return x < 0.35 ? p.suv : x < 0.65 ? p.compact : p.berline; };
/** Un seul tirage : le hasard des contrôles suivants n'en dépend pas. */
export const intercepteur = (alea: () => number): FichePolice => { const k = alea(), p = parcPolice(); return k < PART_COUPE ? p.coupe : k < PART_COUPE + PART_MOTO ? p.moto : p.break; };
