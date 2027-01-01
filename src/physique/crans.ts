// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Crans de réglage de l'antipatinage, de l'antidérapage et de l'anti-wheeling que propose chaque modèle, en plus de l'arrêt.
 *
 * Relevés dans les notices et dossiers de presse des modèles dont les fiches s'inspirent (décembre 2026). Certains sont sûrs (`gt3rs`, `m4`, `bramwell_s`, `fleuret430`,
 * `r1_cp4`, `aspic`, `busard`, `pelerin`, `circaete`, `guepard`, `panigale_v4`) ; les autres suivent l'usage de la marque et de l'époque. Un modèle absent d'ici n'a qu'un réglage : marche ou arrêt.
 */
import type { Aides } from "./aides.ts";

export type AideCran = "antipatinage" | "stabilite" | "cabrage";
type Genre = "moto" | "voiture";

/** Antipatinage : nombre de crans. Le plus haut aide le plus. */
const TC: Record<Genre, Record<string, number>> = {
  voiture: { gransport: 3, fleuret430: 5, corsaire: 3, sirio_v6: 3, m4: 10, nevada: 3, gt3rs: 7, stingray: 5, bramwell_s: 8},
  moto: { sterne800: 3, fulmar800: 3, roadster: 8, energica: 6, milan900: 3, libellule_400: 3, gypaete: 10, r1_cp4: 9, ouragan: 3, panigale_v4: 8, mouflon: 4, sportive: 15, hyper950: 8, aspic: 8, pelerin: 9, grue: 4, loup1290: 3, autour: 8, bourdon: 4, gerfaut: 8, circaete: 5, busard: 10, guepard: 4, triple: 3, hayase900: 3},
};
/** Anti-wheeling à plusieurs crans. */
const CABRAGE: Record<string, number> = { r1_cp4: 3, panigale_v4: 8, sportive: 4, hyper950: 8, aspic: 3, pelerin: 3, autour: 4, gerfaut: 8, busard: 10, triple: 3, hayase900: 3};
/** Antidérapage : modèles à deux réglages (normal, sport), à réglage de piste en plus du normal, et à trois réglages. */
const SPORT = new Set("estu2_s250 estu2_s270 estu2_s263 arceau_r crotale5 crotale5_piste boxer6_c boxer6_s boxer6_sa boxer6_t boxer7_s boxer7_sa boxer7_s2 boxer7_club boxer7_clubt boxer8_c boxer8_s boxer8_gts boxer8_club boxer8_ts farallon farallon_a farallon_hr farallon_x farallon_c absolue altair avant_rs baroudeur berline_l6 braise colosse corsaire coupe endurance godai gransport gt3rs gti gti7 gti7_230 gti7_230m gti7_245 gti7_245m gti7_265 gti7_265m gti7_290 gti7_m griffe2_rc m4 massif mistral muscle_v8 nordmark quadri rallye riviera stingray tarn7_10 tarn7_10a tarn7_15a tarn7_15sw tarn7_16d tarn7_16da tarn7_20d tarn7_20da tarn7_20sw tarn7_elec tarn7_gtd tarn7_gtdm tarn7_x tarn7_xa tarn7_xsw taxi_elec tribu vipere zephyr_r".split(" "));
const PISTE = new Set("arc_perf belgrave bramwell_s eclair_r2 onyx plaid sterling".split(" "));
const TROIS = new Set("alcyon berlinette250 berl2_252l berl2_252v berl2_292 berl2_292v berl2_300v berl2_300 berl2_300a berl2_300s berl2_300p berl2_300c berl2_300e berl2_345 fleuret430 nevada sirio_v6 supercar tempete urus".split(" "));

const nombre = (a: AideCran, g: Genre, id: string) => (a === "antipatinage" ? TC[g][id] : a === "cabrage" ? (g === "moto" ? CABRAGE[id] : 1) : g === "moto" ? 1 : TROIS.has(id) ? 3 : SPORT.has(id) || PISTE.has(id) ? 2 : 1) ?? 1;
/** Crans proposés par ce modèle, 1 s'il n'a que marche et arrêt. Un modèle qui ne porte pas l'aide n'en a pas à régler. */
export const cransDe = (a: AideCran, genre: Genre, id: string): number => nombre(a, genre, id);
/** Cran à la livraison : le réglage de route. L'antidérapage part du plus protecteur, les autres un peu au-dessus du milieu. */
export const cranUsine = (a: AideCran, n: number): number => (a === "stabilite" ? n : Math.ceil(n * 0.6));

/** Cran choisi par le joueur pour ce modèle, sinon celui d'usine. */
export function cranDe(aides: Aides, a: AideCran, genre: Genre, id: string): number {
  const n = cransDe(a, genre, id), c = aides.crans?.[`${genre}/${id}`]?.[a]; return c && c >= 1 && c <= n ? Math.round(c) : cranUsine(a, n);
}
/** Liberté laissée au conducteur : 0 au cran d'usine, jusqu'à 1 au cran le plus bas, un peu négative au-dessus de l'usine. */
export function liberte(aides: Aides, a: AideCran, genre: Genre, id: string): number {
  const n = cransDe(a, genre, id); if (n < 2) return 0;
  const c = cranDe(aides, a, genre, id), u = cranUsine(a, n); return c < u ? (u - c) / (u - 1) : c > u ? (-0.35 * (c - u)) / (n - u) : 0;
}
export function mettreCran(aides: Aides, a: AideCran, genre: Genre, id: string, cran: number) {
  const k = `${genre}/${id}`; aides.crans = { ...aides.crans, [k]: { ...aides.crans?.[k], [a]: cran } };
}
/** Appui sur l'aide : cran en dessous, puis arrêt, puis retour au plus haut. Rend le nouvel état. */
export function cranSuivant(aides: Aides, a: AideCran, genre: Genre, id: string) {
  const n = cransDe(a, genre, id); if (n < 2) { aides[a] = !aides[a]; return; }
  const c = cranDe(aides, a, genre, id), mettre = (x: number) => mettreCran(aides, a, genre, id, x);
  if (!aides[a]) { aides[a] = true; mettre(n); } else if (c > 1) mettre(c - 1); else aides[a] = false;
}
/** Ce que montre le bouton : « 5/7 », « Sport »… ; vide si l'aide n'a qu'un réglage. */
export function direCran(aides: Aides, a: AideCran, genre: Genre, id: string): string {
  const n = cransDe(a, genre, id), c = cranDe(aides, a, genre, id); if (n < 2) return "";
  return a !== "stabilite" ? `${c}/${n}` : c === n ? "Normal" : c === 1 && (n === 3 || PISTE.has(id)) ? "Piste" : "Sport";
}
/** Crans relus d'une sauvegarde : le reste est ignoré. */
export function relireCrans(lus: unknown): Aides["crans"] {
  const s: NonNullable<Aides["crans"]> = {}; if (!lus || typeof lus !== "object") return s;
  for (const [k, v] of Object.entries(lus)) { if (!/^(moto|voiture)\/\w+$/.test(k) || !v || typeof v !== "object") continue; for (const a of ["antipatinage", "stabilite", "cabrage"] as const) { const c = (v as Record<string, unknown>)[a]; if (typeof c === "number" && c >= 1 && c <= 20) (s[k] ??= {})[a] = Math.round(c); } }
  return s;
}
