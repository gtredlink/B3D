// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Frein de stationnement du joueur : tenu trois secondes à l'arrêt, il reste serré et la boîte passe au point mort (P sur une automatique). */
import type { Commandes, Vehicule } from "./vehicule.ts";

export const TENUE = 3;
/** Boîte qui se passe de levier : automatique choisie, ou véhicule à un seul rapport. */
export const sansLevier = (v: Vehicule): boolean => {
  const f = v.fiche as Vehicule["fiche"] & { variateur?: unknown; hybride?: unknown; rapports: readonly number[] };
  return v.aides.boiteAuto || v.electrique || Boolean(f.variateur || f.hybride) || f.rapports.length < 2;
};

export class Stationnement {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private t = 0;
  private de: Vehicule | null = null;
  /** Commande relâchée depuis que le frein est serré : un nouvel appui le desserre, en boîte manuelle. */
  private lache = false;
  /** Garé par le jeu (garage, stand, départ, dépannage) : les gaz suffisent pour repartir, même en boîte manuelle. */
  private pose = false;
  /** Vrai à l'instant où le frein vient d'être serré. */
  vient = false;

  /** Serre le frein d'un véhicule posé à l'arrêt : il ne roule pas tout seul dans une pente. Un kart n'a pas ce frein. */
  garer(v: Vehicule) {
    if ((v.fiche as { kart?: unknown }).kart || v.chute) return;
    if (this.de && this.de !== v) this.de.parking = false; this.de = v; this.t = 0; this.lache = false; this.pose = true; v.parking = true; v.rapport = 0; if (v.recul) v.recul = false;
  }

  suivre(v: Vehicule, cmd: Commandes, dt: number): Commandes {
    this.vient = false;
    if (this.de !== v) { if (this.de) this.de.parking = false; this.de = v; this.t = 0; }
    if ((v.fiche as { kart?: unknown }).kart) return cmd;
    const appui = (v.genre === "moto" ? cmd.freinArriere : cmd.freinMain) > 0.5;
    if (!v.parking) {
      this.t = appui && v.vitesse < 0.3 && !v.chute && cmd.gaz < 0.05 && !v.canon.tenu ? this.t + dt : 0;
      if (this.t < TENUE) return cmd;
      v.parking = this.vient = true; this.lache = this.pose = false; this.t = 0; v.rapport = 0; if (v.recul) v.recul = false;
    }
    // Un rapport engagé, une marche arrière au pied, une chute ou une poussée desserrent le frein.
    if (v.rapport !== 0 || v.recul || v.chute || v.vitesse > 3) { v.parking = false; return cmd; }
    if (cmd.gaz > 0.05 && (this.pose || sansLevier(v))) { v.parking = false; v.rapport = 1; return cmd; }
    if (sansLevier(v)) { /* seuls les gaz */ }
    else if (!appui) this.lache = true;
    else if (this.lache) { v.parking = false; this.t = -Infinity; return cmd; }
    return v.genre === "moto" ? { ...cmd, freinAvant: Math.max(cmd.freinAvant, 0.08), freinArriere: Math.max(cmd.freinArriere, 0.9) } : { ...cmd, freinMain: 1 };
  }
}
