// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import type { ModeBoite } from "./physique/boite.ts";

/**
 * Boîte d'origine : quelques voitures ne se conduisent qu'en automatique, quel que soit le niveau de difficulté.
 * Le choix fait au volant de l'une d'elles lui reste propre ; les autres véhicules gardent le réglage commun.
 */
export type ChoixBoite = ModeBoite | "manuelle";
export const AUTO_DORIGINE: ReadonlySet<string> = new Set(["ravenscar", "selkie_r", "estu2_12a", "estu2_15d", "estu2_sw", "estu2_gtd", "estu3_12", "estu3_15d", "estu3_sw", "estu3_hr180", "estu3_hr225", "kanade", "kanade_piste", "gti7", "gti7_230", "gti7_245", "tarn7_10a", "tarn7_16da", "tarn7_20da", "tarn7_xa", "tarn7_15a", "tarn7_15sw", "tarn7_20sw", "tarn7_gtd", "gti7_265", "gti7_290", "tarn7_xsw", "griffe2_16a", "griffe2_cc16a", "farallon_a", "farallon_hr", "farallon_x", "farallon_c", "boxer6_sa", "boxer7_sa", "boxer7_s2", "boxer7_club", "boxer7_clubt", "boxer8_c", "boxer8_s", "boxer8_gts", "boxer8_club", "boxer8_ts", "berlinette250", "berl2_252l", "berl2_252v", "berl2_292", "berl2_292v", "berl2_300v", "berl2_300", "berl2_300a", "berl2_300s", "berl2_300p", "berl2_300c", "berl2_300e", "berl2_345"]);
const CHOIX: readonly string[] = ["eco", "route", "sport", "manuelle"];
const estChoix = (x: unknown): x is ChoixBoite => typeof x === "string" && CHOIX.includes(x);

export class MemoireBoite {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  /** Véhicule en cours, réglage des véhicules ordinaires, réglages propres aux voitures à boîte automatique. */
  id = ""; commun: ChoixBoite | null = null; propres: Record<string, ChoixBoite> = {};

  /** Relit une sauvegarde ; toute valeur inconnue est ignorée. */
  lire(x: any) {
    if (typeof x?.id === "string") this.id = x.id;
    if (estChoix(x?.commun)) this.commun = x.commun;
    for (const id of AUTO_DORIGINE) if (estChoix(x?.propres?.[id])) this.propres[id] = x.propres[id];
    return this;
  }
  /** Le joueur vient de choisir une boîte. */
  noter(choix: ChoixBoite) { if (AUTO_DORIGINE.has(this.id)) this.propres[this.id] = choix; else this.commun = choix; }
  /** Changement de véhicule : `actuelle` est la boîte en service, le résultat celle à enclencher. */
  prendre(id: string, actuelle: ChoixBoite): ChoixBoite {
    if (id === this.id) return actuelle;
    this.noter(actuelle); this.id = id;
    return AUTO_DORIGINE.has(id) ? this.propres[id] ?? "route" : this.commun ?? actuelle;
  }
  /** Nouvelle carrière : les choix de la partie d'avant ne suivent pas, tout repart en Route. */
  neuve(): ChoixBoite { this.propres = {}; this.commun = "route"; return "route"; }
  /** Nouveau niveau de difficulté : il règle les véhicules ordinaires, pas une boîte automatique d'origine. */
  niveau(choix: ChoixBoite): ChoixBoite { this.commun = choix; return AUTO_DORIGINE.has(this.id) ? this.propres[this.id] ?? "route" : choix; }
}
