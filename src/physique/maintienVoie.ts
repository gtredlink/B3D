// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Maintien de voie : une caméra lit le marquage, le volant reçoit un petit couple borné. Deux familles, selon le modèle :
 * « bord » ne pousse que près de la ligne, pour ramener dans la voie ; « centrage » suit le milieu. Le conducteur a toujours le dernier
 * mot : dès que son geste ne va pas dans le même sens, l'aide s'efface, sans lutte.
 */
import { borne, lisse } from "./maths.ts";
import type { TypeVoie } from "./regulateur.ts";

/** Place dans la voie, vue dans le sens de la marche. */
export interface VueVoie {
  /** Écart au milieu de la voie, à droite positif, et demi-largeur de la voie, m. */
  e: number; demi: number;
  /** Écart de cap avec la route, rad, à droite positif. */
  angle: number;
  /** Courbure de la route un peu plus loin, 1/m, à droite positive. */
  courbe: number;
  /** Marquage lisible : ni carrefour, ni bretelle, ni petite route sans lignes. */
  lisible: boolean;
  /** Rang de la voie depuis le milieu : 1 ou 2 sur une chaussée à plusieurs voies par sens, 0 sinon. Et son milieu, m depuis l'axe. */
  rang: number; centre: number;
}
/** Ce que l'aide sait du véhicule. `course` : angle des roues au bout du volant à cette allure, rad. */
export interface EtatVoiture { u: number; lacet: number; empattement: number; demiLargeur: number; course: number; sousVirage?: number }
export interface Contexte { volant: number; frein: number; aveugle: boolean; panne: boolean }
export type EtatVoie = "absent" | "coupe" | "attente" | "actif" | "corrige" | "panne";

export const VOIE = {
  /** Seuils de mise en marche et d'arrêt, m/s. */
  marche: 60 / 3.6, arret: 55 / 3.6,
  /** Plus fort effort demandé aux pneus, m/s², et plus grande part du volant : le conducteur l'emporte toujours. */
  lateral: 2.6, volant: 0.4,
  /** Geste du conducteur, en part du volant : au-dessous, bruit de capteur ou main posée ; au-dessus et contraire, l'aide s'efface. */
  bruit: 0.05, reponse: 0.08, desaccord: 0.18,
  /** Secondes sans geste avant l'appel, puis avant l'arrêt. */
  mains: 25, rendu: 10,
} as const;

export class MaintienVoie {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly type: TypeVoie | null;
  /** Coupé ou non par le conducteur. */
  voulu = true;
  etat: EtatVoie = "absent";
  /** « Reprenez le volant ». */
  mains = false;
  /** Message à montrer une fois ; à vider après lecture. */
  avis = "";
  /** Doigt posé sur la direction tactile. */
  touche = false;
  private aide = 0; private integre = 0; private force = 0; private sansGeste = 0; private repos = 0; private rang = -1; private decale = 0; private dernierGeste = 99; private suivait = 0;
  private corrige = false; private marche = false; private lache = false; private geste = 0; private filtre = 0;

  constructor(type: TypeVoie | null) { this.type = type; }

  /** Un choc coupe l'aide : le conducteur la remet lui-même. */
  choc = false;
  heurter() { if (this.type && this.voulu && !this.choc) { this.choc = true; this.suivait = 0; } }

  basculer(): string {
    if (!this.type) return "Ce véhicule n'a pas de maintien de voie";
    this.voulu = this.choc || !this.voulu; this.choc = false; this.sansGeste = 0; this.lache = false;
    return this.voulu ? "Maintien de voie activé" : "Maintien de voie coupé";
  }

  /** Volant réellement appliqué, de −1 à 1. À appeler une fois par image. */
  conduire(c: Contexte, v: EtatVoiture, vue: VueVoie | null, dt: number): number {
    if (!this.type) { this.etat = "absent"; return c.volant; }
    if (dt <= 0) return borne(c.volant + this.aide, -1, 1);
    this.horloge += dt;
    this.filtre += (c.volant - this.filtre) * Math.min(1, dt / 0.12);
    const tient = this.touche || Math.abs(this.filtre) > VOIE.bruit || Math.abs(this.filtre - this.geste) > VOIE.bruit; this.geste += (this.filtre - this.geste) * Math.min(1, dt / 2);
    this.touche = false;
    // Une simple pression brève sur la direction suffit à répondre à l'appel, même pendant que l'aide attend des lignes.
    if (tient || Math.abs(c.volant) > VOIE.reponse) { this.sansGeste = 0; this.lache = false; }
    this.marche = v.u > (this.marche ? VOIE.arret : VOIE.marche);
    // Virage trop serré pour un petit couple : la caméra et le moteur de direction rendent la main avant la limite des pneus.
    const serre = vue ? Math.abs(vue.courbe) * v.u * v.u > 3.4 || Math.abs(vue.angle) > 0.22 : false;
    const raison = c.panne ? "panne" : c.aveugle ? "averse" : !vue || !vue.lisible ? "marquage" : serre ? "virage" : "";
    if (!this.voulu || this.choc || !this.marche || raison) {
      if (this.voulu && !this.choc && this.marche && this.suivait > (c.panne ? 0 : 6) && raison) this.avertir(raison === "panne" ? "capteur défaillant" : raison === "averse" ? "l'averse cache les lignes" : raison === "virage" ? "virage trop serré" : "lignes perdues");
      this.etat = c.panne ? "panne" : this.voulu && !this.choc ? "attente" : "coupe"; this.suivait = 0; this.mains = false; if (!this.marche || !this.voulu) { this.sansGeste = 0; this.lache = false; }
      return this.rendre(c, dt);
    }
    // Mains sur le volant : un appel, puis l'aide se retire jusqu'au prochain geste.
    this.sansGeste += dt;
    if (this.sansGeste > VOIE.mains + VOIE.rendu && !this.lache) { this.lache = true; this.avertir("reprenez le volant"); }
    this.mains = this.sansGeste > VOIE.mains;
    if (this.lache) { this.etat = "attente"; this.suivait = 0; return this.rendre(c, dt); }

    // Ligne franchie : sur un geste du conducteur, c'est un changement de voie. Sans geste, la voiture a dérivé : on la ramène dans sa voie.
    this.dernierGeste = Math.abs(c.volant) > 0.1 || Math.abs(this.filtre) > 0.1 ? 0 : this.dernierGeste + dt;
    if (vue!.rang !== this.rang) {
      const voulu = this.dernierGeste < 2 || this.suivait === 0 || !this.rang || !vue!.rang;
      if (voulu) { if (this.rang > 0 && vue!.rang > 0 && this.suivait > 0) this.repos = 1; this.rang = vue!.rang; this.integre = 0; this.decale = 0; }
      else this.decale = (vue!.rang - this.rang) * 2 * vue!.demi;
    } else this.decale = 0;
    const u = v.u, e = vue!.e + this.decale, derive = u * Math.sin(vue!.angle), libre = vue!.demi - v.demiLargeur;
    // « Bord » : il entre en jeu quand la roue va atteindre la ligne, et ramène un peu à l'intérieur.
    const marge = libre - Math.abs(e), sortant = derive * Math.sign(e);
    if (this.type === "centrage") this.corrige = marge - sortant * 0.8 < 0.2;
    else if (marge - Math.max(0, sortant) * 1.4 < 0.25) this.corrige = true;
    else if (marge > 0.45 && Math.abs(sortant) < 0.1) this.corrige = false;
    // En courbe, « bord » accompagne aussi la route : sans cela, il arriverait à la ligne avec trop d'élan pour la tenir.
    const agit = this.type === "centrage" || this.corrige || Math.abs(vue!.courbe) * v.u * v.u > 0.35, but = this.type === "centrage" ? 0 : Math.sign(e) * Math.min(Math.abs(e), this.corrige ? Math.max(0, libre - 0.6) : Math.max(0, libre - 0.4));

    // Rattrapage amorti, d'autant plus doux qu'on va vite ; la courbe de la route est anticipée, le reste est appris du lacet mesuré.
    const w = this.type === "centrage" ? 0.8 : 0.8, rappel = borne(-(w * w * (e - but) + 2 * w * derive), -1.2, 1.2), voulue = borne(vue!.courbe * u * u + rappel, -VOIE.lateral - 0.8, VOIE.lateral + 0.8) / (u * u);
    if (agit) this.integre = borne(this.integre + (voulue * u - v.lacet) * 0.06 * dt * 5, -0.02, 0.02); else this.integre *= Math.exp(-dt / 0.5);
    const cible = (Math.atan(voulue * (v.empattement + (v.sousVirage ?? 0.0035) * u * u)) + this.integre) / Math.max(0.02, v.course);

    // Geste franc et contraire, ou freinage appuyé : on cède aussitôt, et on attend un instant après.
    if (c.frein > 0.45 || (Math.abs(c.volant) > 0.1 && Math.abs(c.volant - cible) > VOIE.desaccord)) this.repos = 0.8; else this.repos -= dt;
    this.force = borne(this.force + (agit && this.repos <= 0 ? 1.4 : -7) * dt, 0, 1);
    this.etat = this.repos > 0 ? "attente" : this.corrige ? "corrige" : "actif"; this.suivait += dt;
    // L'aide complète le geste du conducteur au lieu de s'y ajouter : tourner avec elle ne fait pas tourner deux fois.
    const part = lisse(0, 1, this.force) * borne(cible - c.volant, -VOIE.volant, VOIE.volant);
    this.aide += borne(part - this.aide, -2.5 * dt, 2.5 * dt); if (this.repos > 0) this.aide *= Math.exp(-dt / 0.08);
    return borne(c.volant + this.aide, -1, 1);
  }
  private rendre(c: Contexte, dt: number) { this.force = 0; this.corrige = false; this.integre *= Math.exp(-dt / 0.4); this.aide *= Math.exp(-dt / (Math.abs(c.volant) > 0.1 ? 0.08 : 0.35)); return borne(c.volant + this.aide, -1, 1); }
  private dit = ""; private quand = -Infinity; private horloge = 0;
  /** Une même raison n'est dite qu'une fois par minute de conduite. */
  private avertir(r: string) { if (r === this.dit && this.horloge - this.quand < 60) return; this.dit = r; this.quand = this.horloge; this.avis = `Maintien de voie coupé : ${r}`; }
}
