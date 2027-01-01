// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Consommation moyenne et autonomie restante du véhicule en main, thermique, électrique ou hybride (l'essence seule pour une hybride ; batterie et essence, comptées à part, pour une rechargeable). */
import { borne } from "./physique/maths.ts";
import { debitCarburant, profilConso, type FicheConso } from "./physique/consommation.ts";
import type { Vehicule } from "./physique/vehicule.ts";

/** Distance sur laquelle la moyenne récente s'oublie, m : l'autonomie suit la conduite sans sauter à chaque accélération. */
const MEMOIRE = 12_000;
/** Poids de l'estimation de départ, en mètres déjà parcourus : une valeur crédible dès le premier tour de roue. */
const AMORCE = 3_000;

interface Prise { ve: boolean; utiles: number }
const priseDe = (v: Vehicule) => (v as { prise?: Prise | null }).prise ?? null;
/** Consommation d'un trajet tranquille, L ou kWh aux 100 km : trois quarts à 80 km/h, relances comprises. */
export function consoType(v: Vehicule, electrique = v.electrique): number {
  const f = v.fiche as { scx?: number; masse: number; hybride?: unknown }, moto = v.genre === "moto";
  const force = 0.6 * (f.scx ?? (moto ? 0.36 : 0.68)) * 22.2 ** 2 + f.masse * 9.81 * (moto ? 0.022 : 0.016), kWh = force / 36;
  if (!electrique && !f.hybride) {
    // Moteur au tiers de son régime maximal, faible charge : c'est là que grosses cylindrées et petits moteurs se séparent.
    const w = v.fiche.rupteur * 0.33 * (Math.PI / 30);
    return (debitCarburant(profilConso(v.fiche as unknown as FicheConso, v.genre), (force * 22.2) / 0.9 / w, w, 0.3, false) / 22.2) * 1e5 * 1.15;
  }
  return electrique ? kWh / 0.85 + 1 : (kWh / 8.9) / (f.hybride ? 0.36 : 0.25) + (moto ? 0.4 : 1);
}

export class Trajet {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private de = "";
  private dernier = 0;
  private m = 0; private e = 0;
  private mRecent = 0; private eRecent = 0;
  /** Rechargeable : énergie vue la dernière fois, puis mètres et kWh récents sur la batterie seule. */
  private derniereCharge = 0; private mVe = 0; private eVe = 0;

  /** À chaque image, après la physique. `metres` : distance parcourue depuis la dernière. */
  suivre(v: Vehicule, metres: number) {
    const p = priseDe(v), dB = p ? this.derniereCharge - p.utiles : 0; if (p) this.derniereCharge = p.utiles;
    const id = `${v.genre}:${v.fiche.id}`; // l'atelier refait l'objet : c'est toujours le même véhicule, son trajet continue
    if (id !== this.de) { this.de = id; this.dernier = v.carburant; this.m = this.e = 0; this.mRecent = AMORCE; this.eRecent = (consoType(v) * AMORCE) / 1e5; this.mVe = AMORCE; this.eVe = p ? (consoType(v, true) * AMORCE) / 1e5 : 0; return; }
    const dE = this.dernier - v.carburant; this.dernier = v.carburant;
    // Un plein, une recharge à la borne ou un réglage du menu ne sont pas de la conduite ; la récupération, si.
    if (v.consoFacteur <= 0 || !(metres >= 0) || metres > 20 || Math.abs(dE) > v.capaciteReservoir * 0.004 || (dE < 0 && (!v.electrique || metres < 0.001))) return;
    const e = dE / v.consoFacteur, oubli = Math.exp(-metres / MEMOIRE);
    this.m += metres; this.e += e;
    if (p?.ve) {
      // Sur batterie, rien n'est appris de l'essence ; arrêtée à la borne, la voiture ne récupère pas.
      if (v.vitesse > 0.8 && Math.abs(dB) < 0.05) { this.mVe = this.mVe * oubli + metres; this.eVe = this.eVe * oubli + dB / v.consoFacteur; }
      return;
    }
    this.mRecent = this.mRecent * oubli + metres; this.eRecent = this.eRecent * oubli + e;
  }
  /** L ou kWh aux 100 km depuis la prise en main ; null tant que le trajet est trop court pour compter. */
  get moyenne(): number | null { return this.m > 300 ? borne((this.e / this.m) * 1e5, 0, 99.9) : null; }
  /** Kilomètres restants, réglage de consommation du jeu compris ; null quand le plein est infini. */
  autonomie(v: Vehicule): number | null {
    if (v.consoFacteur <= 0) return null;
    if (v.panneSeche) return 0;
    return this.surEssence(v) + (this.surBatterie(v) ?? 0);
  }
  /** Rechargeable : kilomètres possibles avant la réserve de la batterie ; null pour les autres. */
  surBatterie(v: Vehicule): number | null {
    const p = priseDe(v);
    if (!p || v.consoFacteur <= 0) return null;
    const type = consoType(v, true), conso = this.mVe ? Math.max(type * 0.4, (this.eVe / this.mVe) * 1e5) : type;
    return (p.utiles / (conso * v.consoFacteur)) * 100;
  }
  private surEssence(v: Vehicule): number {
    const type = consoType(v), conso = this.mRecent ? Math.max(type * 0.3, (this.eRecent / this.mRecent) * 1e5) : type; // jeu repris en pause : rien n'a encore roulé
    return (v.carburant / (conso * v.consoFacteur)) * 100;
  }
}
const enKm = (km: number) => `${km < 10 ? km.toFixed(1).replace(".", ",") : km < 100 ? Math.round(km) : Math.round(km / 5) * 5}`;
/** `batterie` : part électrique du total, montrée à part tant qu'elle compte. */
export const texteAutonomie = (km: number, batterie: number | null = null) => (batterie !== null && batterie >= 0.5 ? `EV ${enKm(batterie)} + ${enKm(Math.max(0, km - batterie))} km` : `${enKm(km)} km`);
