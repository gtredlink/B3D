/** Voix d'un moteur, lue dans la description de son architecture : une seule source pour le texte affiché et le son entendu. */
import type { TypeSonMoteur } from "../physique/vehicule.ts";

export interface Voix {
  type: TypeSonMoteur;
  cylindres: number;
  /** cm³ ; 0 = inconnue. */
  cylindree: number;
  suralimente: boolean;
}

export function voixDe(architecture: string, genre: "moto" | "voiture"): Voix {
  const a = architecture.toLowerCase(), suralimente = /turbo|compresseur/.test(a);
  const cc = /(\d[\d\s\u202f]*\d)\s*(?:cm³|·)/.exec(a), litres = /(\d+[.,]\d+)/.exec(a), kei = /\b(660)\b/.exec(a);
  const cylindree = cc ? Number(cc[1].replace(/\D/g, "")) : litres ? Number(litres[1].replace(",", ".")) * 1000 : kei ? 660 : 0;
  const v = (type: TypeSonMoteur, cylindres: number): Voix => ({ type, cylindres, cylindree, suralimente });
  if (/électrique|trimoteur|moteurs/.test(a)) return { type: "elec", cylindres: 0, cylindree: 0, suralimente: false };
  if (/diesel/.test(a)) return v("diesel", 4);
  if (/w16/.test(a)) return v("w16", 16);
  if (/v12/.test(a)) return v("v12", 12);
  if (/v10/.test(a)) return v("v10", 10);
  if (/v8.*vilebrequin plat/.test(a)) return v("v8plat", 8);
  if (/v8/.test(a)) return v("v8", 8);
  if (/v6/.test(a)) return v("v6", 6);
  if (/flat-6/.test(a)) return v("flat6", 6);
  if (/6 cyl/.test(a)) return v("l6", 6);
  if (/5 cyl/.test(a)) return v("l5", 5);
  if (/v4/.test(a)) return v("v4", 4);
  if (/crossplane/.test(a)) return v("cp4", 4);
  if (/boxer/.test(a)) return genre === "moto" ? v("boxer2", 2) : v("boxer", 4);
  if (/v-twin/.test(a)) return cylindree > 850 && cylindree < 1000 && !/883/.test(a.replace(/\D/g, "")) ? v("ltwin", 2) : v("vtwin", 2);
  if (/twin/.test(a)) return v("twin", 2);
  if (/3 cyl/.test(a)) return v("triple", 3);
  if (/mono/.test(a)) return v("mono", 1);
  return v("i4", 4);
}
