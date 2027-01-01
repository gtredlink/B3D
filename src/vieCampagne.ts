// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Vie de la campagne à l'écran : bêtes, oiseaux et gens des fermes. Un seul point de branchement pour `main.ts`. */
import type { Object3D } from "three";
import { Animaux, type Niveau } from "./animaux.ts";
import { avancerEngins } from "./champs.ts";
import { type Campagne, campagneDe } from "./campagne.ts";
import type { Carte } from "./carte/types.ts";
import { Flaneurs } from "./fondLieux.ts";
import { Gibier } from "./gibier.ts";
import { ModeleAnimaux, YeuxGibier } from "./modeleAnimaux.ts";
import { QUALITE } from "./modeleCampagne.ts";
import type { Menace, Pieton } from "./pietons.ts";

export class VieCampagne {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private c: Campagne | null = null; animaux: Animaux | null = null; private fermiers: Flaneurs | null = null; private modele = new ModeleAnimaux(); gibier: Gibier | null = null; private yeux = new YeuxGibier();
  constructor(scene: Object3D) { scene.add(this.modele.racine, this.yeux.points); }
  /** Change de monde ; `null` ou carte sans campagne : plus rien. */
  installer(carte: Carte | null) { const c = (this.c = carte && campagneDe(carte)); this.animaux = c ? new Animaux(carte!, c) : null; this.gibier = c && !carte!.estPiste ? new Gibier(carte!, c) : null; this.yeux.suivre(null); this.fermiers = c ? new Flaneurs(carte!, [...c.fermes, ...c.habitations.maisons].map((f) => f.fond)) : null; if (this.fermiers) this.fermiers.milieu = "ferme"; this.modele.racine.visible = Boolean(c); }
  /** Phares du joueur allumés : les yeux des bêtes les renvoient. */
  phares = true;
  get gens(): readonly Pieton[] { return this.fermiers?.gens ?? []; }
  /** @param part habitants dehors (moins la nuit et sous la pluie). */
  pas(dt: number, x: number, z: number, menaces: readonly Menace[], niveau: Niveau, part: number, nuit: number, heure = 12) {
    QUALITE.niveau = niveau; if (!this.animaux) return;
    if (dt > 0) { if (this.fermiers) this.fermiers.heure = heure; this.animaux.pas(dt, x, z, menaces, niveau, nuit); this.fermiers?.pas(dt, x, z, part, menaces); }
    if (dt > 0 && this.c) avancerEngins(this.c.champs, dt, x, z, menaces);
    const g = this.gibier; this.modele.suivre(g?.betes.length ? [...this.animaux.betes, ...g.betes] : this.animaux.betes, this.animaux.oiseaux);
    this.yeux.suivre(g && nuit > 0.3 && this.phares ? (out) => g.yeux(x, z, out) : null);
  }
}
