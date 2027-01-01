// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Peintures et jantes proposées d'usine à l'achat d'un véhicule neuf ou restauré : gratuites, puis gardées comme une préparation (garage.ts).
 * Noms inventés, teintes approchées. La teinte et les jantes de la fiche restent toujours le choix « d'origine ».
 */
import { FAMILLES } from "./familles.ts";

export interface Teinte { nom: string; hex: number }
export interface ChoixUsine { couleur: number | null; jantes: number | null }

const t = (nom: string, hex: number): Teinte => ({ nom, hex });
const BLANC = t("Blanc pôle", 0xf2f3f0), ARDOISE = t("Gris ardoise", 0x62666a), ARGENT = t("Argent brume", 0xd5d8da), GRAPHITE = t("Gris graphite", 0x6f7378),
  NOIR = t("Noir nacré", 0x0b0c0e), CERISE = t("Rouge cerise", 0xb4121b), LARGE = t("Bleu grand large", 0x22344f), LAZULI = t("Bleu lazuli", 0x1b4f9c);
const ALU = t("Alu clair", 0xc3c8ce), ANTHRACITE = t("Anthracite", 0x3a3e46), TITANE = t("Titane", 0x8a9099), LAQUE = t("Noir brillant", 0x15171b);

const AZUR = t("Bleu dragée", 0x86abc2), SOLEIL = t("Jaune tournesol", 0xe8b820), ACIER = t("Gris acier", 0xa9aeb5);
interface Palette { couleurs: readonly Teinte[]; jantes: readonly Teinte[] }
const SOBRE: Palette = { couleurs: [BLANC, ARGENT, GRAPHITE, NOIR, LARGE, CERISE], jantes: [ALU, ANTHRACITE, LAQUE] };
const TARN_SAGE: Palette = { couleurs: [BLANC, ARDOISE, ARGENT, GRAPHITE, NOIR, CERISE, LARGE], jantes: [ALU, ANTHRACITE] };
const TARN_SPORT: Palette = { couleurs: [BLANC, ARDOISE, ARGENT, GRAPHITE, NOIR, CERISE], jantes: [ANTHRACITE, ALU] };
/** Le bleu lazuli reste à l'intégrale. */
const TARN_X: Palette = { couleurs: [LAZULI, BLANC, GRAPHITE, NOIR, CERISE], jantes: [TITANE, LAQUE, ALU] };

const GRIFFE2: Palette = { couleurs: [BLANC, ARGENT, GRAPHITE, NOIR, LARGE, CERISE, AZUR, SOLEIL], jantes: [ACIER, ALU] };
const GRIFFE2_SPORT: Palette = { couleurs: [ARGENT, GRAPHITE, NOIR, CERISE, AZUR, BLANC], jantes: [TITANE, ANTHRACITE, ALU] };

const FARALLON: Palette = { couleurs: [BLANC, ARGENT, t("Gris magnétique", 0x55595f), NOIR, t("Bleu pétrole", 0x2f4a57), CERISE, t("Vert maquis", 0x4a5045)], jantes: [ALU, ANTHRACITE, LAQUE] };
const FARALLON_SPORT: Palette = { couleurs: FARALLON.couleurs, jantes: [ALU, LAQUE, t("Cuivre", 0xb8763f)] };

/** Berlinette II : teintes du catalogue, et celles des séries limitées qui ne changent que la peinture (tournesol, ciel, bruyère, rallye…). */
const BRASIER = t("Orange brasier", 0xe2571c), SATINE = t("Argent satiné", 0xb9bdc2), ORAGE = t("Gris orage", 0x4b4f55), BERLINE = t("Bleu berlinette", 0x1655bd), CIEL = t("Bleu ciel d'été", 0x6aa9d6);
const BERLINETTE: Palette = { couleurs: [BERLINE, BLANC, NOIR, LARGE, ORAGE, CIEL, t("Rose bruyère", 0xc79aa6)], jantes: [ALU, ANTHRACITE, LAQUE] };
const BERLINETTE_VOYAGE: Palette = { couleurs: [BERLINE, BLANC, NOIR, LARGE, ORAGE, SATINE, t("Or mat", 0xa08a5a), t("Gris perle", 0x8d9296)], jantes: [ALU, ANTHRACITE, LAQUE] };
const BERLINETTE_SPORT: Palette = { couleurs: [BERLINE, BLANC, NOIR, ORAGE, SATINE, BRASIER, SOLEIL, CIEL], jantes: [LAQUE, ANTHRACITE, t("Blanc brillant", 0xeef0f2)] };
const BERLINETTE_SPRINT: Palette = { couleurs: [t("Bleu paon", 0x0f5b6e), t("Orange crépi", 0xd9662b), t("Orange couchant", 0xf08a24), t("Bleu éclipse", 0x1a2440), ACIER, BERLINE, BLANC, NOIR], jantes: [LAQUE, ANTHRACITE, ALU] };
const BERLINETTE_PISTE: Palette = { couleurs: [t("Bleu course mat", 0x2a5fae), BLANC, NOIR, ORAGE, BRASIER, CIEL, t("Rouge séisme", 0xc4161c), t("Bleu paon", 0x0f5b6e)], jantes: [LAQUE, ANTHRACITE, TITANE] };

/** Boxer : une palette par époque de peinture, vives pour les anciennes, nacrées et métallisées ensuite. */
const BOXER_ANCIENNE: Palette = { couleurs: [BLANC, t("Orange capucine", 0xd4501e), t("Vert fougère", 0x4f9a3c), SOLEIL, CERISE, t("Brun sépia", 0x4b3325), ARGENT, NOIR], jantes: [ALU, LAQUE] };
const BOXER_MODERNE: Palette = { couleurs: [BLANC, ARGENT, NOIR, CERISE, SOLEIL, LARGE, LAZULI, t("Bleu lagon", 0x2e8fc4), t("Vert d'eau", 0x8fc4ae)], jantes: [ALU, ANTHRACITE] };
const BOXER_RECENTE: Palette = { couleurs: [BLANC, ARGENT, GRAPHITE, t("Gris galet", 0xb9b9ae), NOIR, CERISE, SOLEIL, LAZULI, LARGE, t("Vert sous-bois", 0x2f7a3a)], jantes: [ALU, ANTHRACITE, LAQUE, t("Or satiné", 0xb39a6a)] };

export function paletteUsine(genre: "moto" | "voiture", id: string): Palette {
  const f = FAMILLES[genre][id];
  if (f?.nom === "Farallón") return f.sport ? FARALLON_SPORT : FARALLON;
  if (f?.nom === "Griffe II") return f.sport ? GRIFFE2_SPORT : GRIFFE2;
  if (f?.nom === "Berlinette II") return /Piste|Apogée|Coupe|Compétition/.test(f.version) ? BERLINETTE_PISTE : /Sprint/.test(f.version) ? BERLINETTE_SPRINT : /Voyage/.test(f.version) ? BERLINETTE_VOYAGE : f.sport ? BERLINETTE_SPORT : BERLINETTE;
  if (f?.nom.startsWith("Boxer ")) return /^Boxer (I|II)$/.test(f.nom) ? BOXER_ANCIENNE : /^Boxer (III|IV|V)$/.test(f.nom) ? BOXER_MODERNE : BOXER_RECENTE;
  if (f?.nom !== "Tarn 7") return SOBRE;
  return id.startsWith("tarn7_x") ? TARN_X : f.sport ? TARN_SPORT : TARN_SAGE;
}

/** Ne garde du choix que ce que l'usine propose pour ce véhicule : rien d'autre ne s'obtient gratuitement. */
export function choixUsine(genre: "moto" | "voiture", id: string, c: ChoixUsine): ChoixUsine {
  const p = paletteUsine(genre, id), garde = (l: readonly Teinte[], x: number | null) => (l.some((y) => y.hex === x) ? x : null);
  return { couleur: garde(p.couleurs, c.couleur), jantes: garde(p.jantes, c.jantes) };
}
