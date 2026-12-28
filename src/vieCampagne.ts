/** Vie de la campagne à l'écran : bêtes, oiseaux et gens des fermes. Un seul point de branchement pour `main.ts`. */
import type { Object3D } from "three";
import { Animaux, type Niveau } from "./animaux.ts";
import { avancerEngins } from "./champs.ts";
import { type Campagne, campagneDe } from "./campagne.ts";
import type { Carte } from "./carte/types.ts";
import { Flaneurs } from "./fondLieux.ts";
import { ModeleAnimaux } from "./modeleAnimaux.ts";
import { QUALITE } from "./modeleCampagne.ts";
import type { Menace, Pieton } from "./pietons.ts";

export class VieCampagne {
  private c: Campagne | null = null; animaux: Animaux | null = null; private fermiers: Flaneurs | null = null; private modele = new ModeleAnimaux();
  constructor(scene: Object3D) { scene.add(this.modele.racine); }
  /** Change de monde ; `null` ou carte sans campagne : plus rien. */
  installer(carte: Carte | null) { const c = (this.c = carte && campagneDe(carte)); this.animaux = c ? new Animaux(carte!, c) : null; this.fermiers = c ? new Flaneurs(carte!, [...c.fermes, ...c.habitations.maisons].map((f) => f.fond)) : null; if (this.fermiers) this.fermiers.milieu = "ferme"; this.modele.racine.visible = Boolean(c); }
  get gens(): readonly Pieton[] { return this.fermiers?.gens ?? []; }
  /** @param part habitants dehors (moins la nuit et sous la pluie). */
  pas(dt: number, x: number, z: number, menaces: readonly Menace[], niveau: Niveau, part: number, nuit: number, heure = 12) {
    QUALITE.niveau = niveau; if (!this.animaux) return;
    if (dt > 0) { if (this.fermiers) this.fermiers.heure = heure; this.animaux.pas(dt, x, z, menaces, niveau, nuit); this.fermiers?.pas(dt, x, z, part, menaces); }
    if (dt > 0 && this.c) avancerEngins(this.c.champs, dt, x, z, menaces);
    this.modele.suivre(this.animaux.betes, this.animaux.oiseaux);
  }
}
