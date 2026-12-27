/** Reconnaît les figures et annonce leur durée. */
import { borne } from "./physique/maths.ts";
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

/** Primes de figures : chaque type ne rapporte qu'une fois par période, pour qu'elles ne remplacent pas les missions. */
export class PrimesFigures {
  static readonly DELAI = 30;
  private derniere = new Map<string, number>();

  prime(figure: string, temps: number): number {
    const nom = figure.split(" : ")[0];
    const montant = ({ Wheeling: 90, Stoppie: 90, "Dérapage": 70, Burn: 40 } as Record<string, number>)[nom] ?? 0;
    if (temps - (this.derniere.get(nom) ?? -Infinity) < PrimesFigures.DELAI) return 0;
    this.derniere.set(nom, temps);
    // Une figure à équilibre se paie à la durée : tenir la roue en l'air est tout l'exercice.
    const s = nom === "Wheeling" || nom === "Stoppie" ? parseFloat((figure.split(" : ")[1] ?? "2").replace(",", ".")) : 2;
    return Math.round(montant * borne(s / 2, 0.5, 5));
  }
}
