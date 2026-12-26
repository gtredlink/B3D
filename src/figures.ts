/** Reconnaît les figures et annonce leur durée. */
import type { Vehicule } from "./physique/vehicule.ts";

const nombre = (x: number, d: number) => x.toFixed(d).replace(".", ",");

export class Figures {
  private nom = ""; private duree = 0; private distance = 0; private trou = 0;

  private lire(v: Vehicule): string {
    if (v.chute) return "";
    if (v.burn && v.effortAr.usage > 1) return "Burn";
    if (v.genre === "voiture") return Math.abs(v.u) > 6 && Math.abs(Math.atan2(v.v, Math.abs(v.u))) > 0.21 && Math.abs(v.v) > 1.5 ? "Dérapage" : "";
    const cabre = v.tangage - v.penteLong;
    return v.u > 2 && v.chargeAv <= 0 && cabre > 0.14 ? "Wheeling" : v.u > 1 && v.chargeAr <= 0 && cabre < -0.12 ? "Stoppie" : "";
  }

  /** Rend un message quand une figure d'au moins une seconde se termine. */
  suivre(v: Vehicule, dt: number): string {
    const n = this.lire(v);
    if (n && (!this.nom || n === this.nom)) { this.nom = n; this.duree += dt; this.distance += v.vitesse * dt; this.trou = 0; return ""; }
    if (!this.nom || (this.trou += dt) < 0.25) return "";
    const texte = this.duree > 0.9 && !v.chute ? `${this.nom} : ${nombre(this.duree, 1)} s${this.nom === "Burn" ? "" : `, ${nombre(this.distance, 0)} m`}` : "";
    this.nom = ""; this.duree = this.distance = this.trou = 0;
    return texte;
  }
}
