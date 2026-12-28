/** Consommation moyenne et autonomie restante du véhicule en main, thermique, électrique ou hybride (l'essence seule pour une hybride). */
import { borne } from "./physique/maths.ts";
import { debitCarburant, profilConso, type FicheConso } from "./physique/consommation.ts";
import type { Vehicule } from "./physique/vehicule.ts";

/** Distance sur laquelle la moyenne récente s'oublie, m : l'autonomie suit la conduite sans sauter à chaque accélération. */
const MEMOIRE = 12_000;
/** Poids de l'estimation de départ, en mètres déjà parcourus : une valeur crédible dès le premier tour de roue. */
const AMORCE = 3_000;

/** Consommation d'un trajet tranquille, L ou kWh aux 100 km : trois quarts à 80 km/h, relances comprises. */
export function consoType(v: Vehicule): number {
  const f = v.fiche as { scx?: number; masse: number; hybride?: unknown }, moto = v.genre === "moto";
  const force = 0.6 * (f.scx ?? (moto ? 0.36 : 0.68)) * 22.2 ** 2 + f.masse * 9.81 * (moto ? 0.022 : 0.016), kWh = force / 36;
  if (!v.electrique && !f.hybride) {
    // Moteur au tiers de son régime maximal, faible charge : c'est là que grosses cylindrées et petits moteurs se séparent.
    const w = v.fiche.rupteur * 0.33 * (Math.PI / 30);
    return (debitCarburant(profilConso(v.fiche as unknown as FicheConso, v.genre), (force * 22.2) / 0.9 / w, w, 0.3, false) / 22.2) * 1e5 * 1.15;
  }
  return v.electrique ? kWh / 0.85 + 1 : (kWh / 8.9) / (f.hybride ? 0.36 : 0.25) + (moto ? 0.4 : 1);
}

export class Trajet {
  private de = "";
  private dernier = 0;
  private m = 0; private e = 0;
  private mRecent = 0; private eRecent = 0;

  /** À chaque image, après la physique. `metres` : distance parcourue depuis la dernière. */
  suivre(v: Vehicule, metres: number) {
    const id = `${v.genre}:${v.fiche.id}`; // l'atelier refait l'objet : c'est toujours le même véhicule, son trajet continue
    if (id !== this.de) { this.de = id; this.dernier = v.carburant; this.m = this.e = 0; this.mRecent = AMORCE; this.eRecent = (consoType(v) * AMORCE) / 1e5; return; }
    const dE = this.dernier - v.carburant; this.dernier = v.carburant;
    // Un plein, une recharge à la borne ou un réglage du menu ne sont pas de la conduite ; la récupération, si.
    if (v.consoFacteur <= 0 || !(metres >= 0) || metres > 20 || Math.abs(dE) > v.capaciteReservoir * 0.004 || (dE < 0 && (!v.electrique || metres < 0.001))) return;
    const e = dE / v.consoFacteur, oubli = Math.exp(-metres / MEMOIRE);
    this.m += metres; this.e += e;
    this.mRecent = this.mRecent * oubli + metres; this.eRecent = this.eRecent * oubli + e;
  }
  /** L ou kWh aux 100 km depuis la prise en main ; null tant que le trajet est trop court pour compter. */
  get moyenne(): number | null { return this.m > 300 ? borne((this.e / this.m) * 1e5, 0, 99.9) : null; }
  /** Kilomètres restants, réglage de consommation du jeu compris ; null quand le plein est infini. */
  autonomie(v: Vehicule): number | null {
    if (v.consoFacteur <= 0) return null;
    if (v.panneSeche) return 0;
    const conso = Math.max(consoType(v) * 0.3, (this.eRecent / this.mRecent) * 1e5);
    return (v.carburant / (conso * v.consoFacteur)) * 100;
  }
}
export const texteAutonomie = (km: number) => `${km < 10 ? km.toFixed(1).replace(".", ",") : km < 100 ? Math.round(km) : Math.round(km / 5) * 5} km`;
