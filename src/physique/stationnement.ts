/** Frein de stationnement du joueur : tenu trois secondes à l'arrêt, il reste serré et la boîte passe au point mort (P sur une automatique). */
import type { Commandes, Vehicule } from "./vehicule.ts";

export const TENUE = 3;
/** Boîte qui se passe de levier : automatique choisie, ou véhicule à un seul rapport. */
export const sansLevier = (v: Vehicule): boolean => {
  const f = v.fiche as Vehicule["fiche"] & { variateur?: unknown; hybride?: unknown; rapports: readonly number[] };
  return v.aides.boiteAuto || v.electrique || Boolean(f.variateur || f.hybride) || f.rapports.length < 2;
};

export class Stationnement {
  private t = 0;
  private de: Vehicule | null = null;
  /** Commande relâchée depuis que le frein est serré : un nouvel appui le desserre, en boîte manuelle. */
  private lache = false;
  /** Vrai à l'instant où le frein vient d'être serré. */
  vient = false;

  suivre(v: Vehicule, cmd: Commandes, dt: number): Commandes {
    this.vient = false;
    if (this.de !== v) { if (this.de) this.de.parking = false; this.de = v; this.t = 0; }
    if ((v.fiche as { kart?: unknown }).kart) return cmd;
    const appui = (v.genre === "moto" ? cmd.freinArriere : cmd.freinMain) > 0.5;
    if (!v.parking) {
      this.t = appui && v.vitesse < 0.3 && !v.chute && cmd.gaz < 0.05 ? this.t + dt : 0;
      if (this.t < TENUE) return cmd;
      v.parking = this.vient = true; this.lache = false; this.t = 0; v.rapport = 0; if (v.recul) v.recul = false;
    }
    // Un rapport engagé, une marche arrière au pied, une chute ou une poussée desserrent le frein.
    if (v.rapport !== 0 || v.recul || v.chute || v.vitesse > 3) { v.parking = false; return cmd; }
    if (sansLevier(v)) { if (cmd.gaz > 0.05) { v.parking = false; v.rapport = 1; return cmd; } }
    else if (!appui) this.lache = true;
    else if (this.lache) { v.parking = false; this.t = -Infinity; return cmd; }
    return v.genre === "moto" ? { ...cmd, freinAvant: Math.max(cmd.freinAvant, 0.08), freinArriere: Math.max(cmd.freinArriere, 0.9) } : { ...cmd, freinMain: 1 };
  }
}
