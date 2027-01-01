// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Usagers dont le vrai modèle n'est pas encore sorti de l'usine : une silhouette à leurs cotes et à leur couleur roule à leur place. */
import * as THREE from "three";
import { Atelier } from "./formes.ts";
import type { VehiculeGare } from "./gares.ts";
import { MAT_SILHOUETTE, silhouetteGaree } from "./modeleGares.ts";
import { TYPES, type Usager } from "./trafic.ts";
import { type Commande, prete } from "./usine.ts";

export const commandeUsager = (type: number, teinte: number): Commande => { const g = TYPES[type]; return g.deux ? { genre: "moto", id: g.fiche!, teinte } : { genre: "auto", type, teinte }; };
const formeDe = (type: number, teinte: number): VehiculeGare => { const g = TYPES[type]; return { fiche: g.fiche ?? null, type, teinte, sorte: "", L: g.L, l: g.l, h: g.h }; };
let deuxRoues: THREE.BufferGeometry | null = null;
/** Moto et pilote en quelques volumes, avant vers −z. */
const silhouetteMoto = () => (deuxRoues ??= new Atelier().rouleau(0.31, 0.14, [0, 0.31, -0.72], 0x17181b, 14).rouleau(0.31, 0.17, [0, 0.31, 0.72], 0x17181b, 14).boite([0.3, 0.42, 0.72], [0, 0.55, 0.02], 0x2a2e35)
  .boite([0.28, 0.24, 0.5], [0, 0.87, -0.2], 0x7a2f33).boite([0.24, 0.1, 0.68], [0, 0.84, 0.36], 0x15161a).tube([0, 0.95, -0.42], [0, 0.32, -0.72], 0.05, 0x8d939b).boite([0.62, 0.05, 0.05], [0, 1.02, -0.4], 0x23272f)
  .boite([0.4, 0.56, 0.26], [0, 1.16, 0.12], 0x23272f, [0.3, 0, 0]).bille(0.15, [0, 1.52, -0.04], 0xe9ecee).geometrie());

export class Provisoires {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly groupe = new THREE.Group(); private l: (THREE.Mesh | null)[] = [];
  /** `o` nul : le vrai modèle est là. À appeler à chaque image pour chaque usager. */
  montrer(i: number, o: Usager | null, x: number, z: number, sol: (x: number, z: number, y?: number) => number) {
    let m = this.l[i]; const d = o ? Math.hypot(o.x - x, o.z - z) : Infinity;
    if (!o || !(d < 900)) { if (m) { m.removeFromParent(); this.l[i] = null; } return; }
    if (!m) {
      if (TYPES[o.type].velo) return; const deux = TYPES[o.type].deux, v = formeDe(o.type, o.teinte); if (!deux && !prete({ genre: "silhouette", v }, d * 0.1)) return;
      m = this.l[i] = new THREE.Mesh(deux ? silhouetteMoto() : silhouetteGaree(v), MAT_SILHOUETTE); m.castShadow = m.receiveShadow = true; m.rotation.order = "YXZ"; this.groupe.add(m);
    }
    const s = Math.sin(o.cap), c = Math.cos(o.cap), e = o.dL * 0.6, y = o.y === undefined ? undefined : o.y + 0.5, av = sol(o.x + s * e, o.z - c * e, y), ar = sol(o.x - s * e, o.z + c * e, y);
    m.position.set(o.x, (av + ar) / 2 + (o.vol?.y ?? 0), o.z); m.rotation.set(Math.atan2(av - ar, 2 * e), -o.cap, -(o.vol?.roulis ?? 0));
  }
  vider() { for (const m of this.l) m?.removeFromParent(); this.l = []; }
}
