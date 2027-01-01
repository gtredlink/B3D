// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Feux bleus des véhicules de secours : dômes éteints ou en double éclat, halos additifs. Aucune lumière dynamique : le coût reste celui de quelques triangles. */
import * as THREE from "three";
import type { Gyro } from "./modeleSecours.ts";

const ETEINT = new THREE.MeshStandardMaterial({ color: 0x16357f, roughness: 0.25, metalness: 0.1 }), ALLUME = new THREE.MeshBasicMaterial({ color: 0x5b9dff, toneMapped: false });
let texture: THREE.Texture | null = null;
function lueur() {
  if (texture || typeof document === "undefined") return texture;
  const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d")!, g = x.createRadialGradient(32, 32, 1, 32, 32, 32);
  g.addColorStop(0, "rgba(190,215,255,1)"); g.addColorStop(0.22, "rgba(80,140,255,.55)"); g.addColorStop(1, "rgba(20,60,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return (texture = new THREE.CanvasTexture(c));
}
/** Une seule matière pour tous les halos : changer de véhicule ou de livrée ne laisse rien en mémoire. */
let halo: THREE.SpriteMaterial | null = null;
const halos = () => (halo ??= new THREE.SpriteMaterial({ map: lueur(), color: 0x6ea6ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
/** Double éclat, deux fois par seconde, à gauche puis à droite. */
export const eclat = (t: number, pair: boolean) => { const p = ((t * 1.9 + (pair ? 0.5 : 0)) % 1 + 1) % 1; return p < 0.09 || (p > 0.17 && p < 0.28); };

export class Gyrophares {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  racine = new THREE.Group();
  private feux: { dome: THREE.Mesh; halo: THREE.Sprite; pair: boolean }[] = [];
  constructor(gyros: readonly Gyro[]) {
    gyros.forEach((g, i) => {
      const dome = new THREE.Mesh(g.l > 0.2 ? new THREE.BoxGeometry(g.l, 0.09, 0.2) : new THREE.CylinderGeometry(0.06, 0.075, 0.11, 12), ETEINT); dome.position.set(g.x, g.y + 0.045, g.z);
      const halo = new THREE.Sprite(halos());
      halo.position.copy(dome.position); halo.scale.setScalar(g.l > 0.2 ? 1.5 : 0.8); halo.visible = false;
      this.feux.push({ dome, halo, pair: i % 2 === 1 }); this.racine.add(dome, halo);
    });
  }
  /** `nuit` de 0 à 1 : les halos portent plus loin dans le noir. */
  suivre(actif: boolean, t: number, nuit = 0) {
    for (const f of this.feux) { const on = actif && eclat(t, f.pair); f.dome.material = on ? ALLUME : ETEINT; f.halo.visible = on; if (on) (f.halo.material as THREE.SpriteMaterial).opacity = 0.55 + 0.45 * nuit; }
  }
}
