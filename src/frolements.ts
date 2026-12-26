/** Frôlements : passer vite et tout près d'un autre véhicule sans le toucher rapporte de l'argent. */
import { borne } from "./physique/maths.ts";
import type { Vehicule } from "./physique/vehicule.ts";
import type { Usager } from "./trafic.ts";

export interface Frolement { gain: number; ecart: number; serie: number }

export const ECART_FROLEMENT = 1.2;      // m entre les carrosseries
const VITESSE_MIN = 14;                  // m/s, joueur
const RELATIVE_MIN = 8;                  // m/s, entre les deux véhicules
const DELAI_SERIE = 8;                   // s pour enchaîner
const REPOS_USAGER = 10;                 // s avant de pouvoir refrôler le même véhicule

interface Passage { ecart: number; relative: number; touche: boolean }

export class Frolements {
  private enCours = new Map<Usager, Passage>();
  private repos = new WeakMap<Usager, number>();
  private serie = 0;
  private dernier = -Infinity;

  /** À appeler à chaque contact : il annule les passages en cours et la série. */
  choc() {
    this.serie = 0;
    for (const p of this.enCours.values()) p.touche = true;
  }

  /** Coefficient de la série en cours, repris par la prime de vitesse. */
  coefficient(temps: number) { return temps - this.dernier <= DELAI_SERIE ? Math.min(4, 1 + 0.3 * Math.max(0, this.serie - 1)) : 1; }

  vider() { this.enCours.clear(); this.serie = 0; }

  suivre(v: Vehicule, usagers: readonly Usager[], temps: number): Frolement | null {
    const s = Math.sin(v.cap), c = Math.cos(v.cap);
    const vx = v.u * s + v.v * c, vz = -v.u * c + v.v * s;
    const { demiLargeur: jl, demiLongueur: jL } = v.gabarit;
    let meilleur: Frolement | null = null;
    for (const o of usagers) {
      const dx = v.x - o.x, dz = v.z - o.z;
      let aCote = false;
      if (o.libre === 0 && Math.abs(dx) < 15 && Math.abs(dz) < 15) {
        const so = Math.sin(o.cap), co = Math.cos(o.cap), angle = v.cap - o.cap;
        const ca = Math.abs(Math.cos(angle)), sa = Math.abs(Math.sin(angle));
        const lon = Math.abs(dx * so - dz * co), lat = Math.abs(dx * co + dz * so);
        if (lon < o.dL + jL * ca + jl * sa) {
          aCote = true;
          const ecart = lat - o.dl - jl * ca - jL * sa;
          const relative = Math.hypot(vx - o.vx, vz - o.vz);
          const p = this.enCours.get(o);
          if (!p) this.enCours.set(o, { ecart, relative: v.vitesse >= VITESSE_MIN ? relative : 0, touche: false });
          else if (ecart < p.ecart) { p.ecart = ecart; p.relative = v.vitesse >= VITESSE_MIN ? relative : 0; }
        }
      }
      if (aCote) continue;
      const p = this.enCours.get(o);
      if (!p) continue;
      this.enCours.delete(o);
      if (p.touche || v.chute || o.libre > 0 || p.ecart <= 0 || p.ecart > ECART_FROLEMENT || p.relative < RELATIVE_MIN) continue;
      if (temps - (this.repos.get(o) ?? -Infinity) < REPOS_USAGER) continue;
      this.repos.set(o, temps);
      this.serie = temps - this.dernier <= DELAI_SERIE ? this.serie + 1 : 1;
      this.dernier = temps;
      const proximite = 5 + 15 * (1 - p.ecart / ECART_FROLEMENT);
      const gain = Math.round(proximite * borne(p.relative / 20, 0.6, 3.5) * Math.min(4, 1 + 0.3 * (this.serie - 1)));
      if (!meilleur || gain > meilleur.gain) meilleur = { gain, ecart: p.ecart, serie: this.serie };
    }
    return meilleur;
  }
}

/** Rouler vite paie, à la seconde et de plus en plus ; les frôlements enchaînés multiplient la prime. */
export class HauteVitesse {
  static readonly SEUIL = 36; // m/s, 130 km/h
  private duree = 0; private cumul = 0; private pointe = 0;

  annuler() { this.duree = this.cumul = this.pointe = 0; }

  /** Rend la prime quand on repasse sous le seuil, ou toutes les 15 s de pointe continue. */
  suivre(v: Vehicule, coefficient: number, dt: number): { gain: number; duree: number; pointe: number } | null {
    const vit = v.u, vite = vit > HauteVitesse.SEUIL && !v.chute;
    if (vite) {
      this.duree += dt; this.pointe = Math.max(this.pointe, vit);
      this.cumul += (1.2 + (vit - HauteVitesse.SEUIL) * 0.16) * coefficient * dt;
      if (this.duree < 15) return null;
    }
    const fin = this.duree >= 3 && !v.chute ? { gain: Math.round(this.cumul), duree: this.duree, pointe: this.pointe } : null;
    this.annuler();
    return fin;
  }
}
