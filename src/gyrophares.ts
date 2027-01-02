// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Feux bleus des véhicules de secours : dômes éteints ou en double éclat, halos additifs. Aucune lumière dynamique : le coût reste celui de quelques triangles. */
import * as THREE from "three";
import type { Gyro } from "./modeleSecours.ts";

const ETEINT = new THREE.MeshStandardMaterial({ color: 0x16357f, roughness: 0.25, metalness: 0.1 }), ALLUME = new THREE.MeshBasicMaterial({ color: 0x5b9dff, toneMapped: false });
const textures: (THREE.Texture | null)[] = [null, null];
/** Halo bleu, ou orange quand `bleu` vaut 0. */
function lueur(bleu: 0 | 1 = 1) {
  if (textures[bleu] || typeof document === "undefined") return textures[bleu];
  const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d")!, g = x.createRadialGradient(32, 32, 1, 32, 32, 32);
  const [a, b, d] = bleu ? ["190,215,255", "80,140,255", "20,60,255"] : ["255,236,200", "255,170,60", "255,110,0"];
  g.addColorStop(0, `rgba(${a},1)`); g.addColorStop(0.22, `rgba(${b},.55)`); g.addColorStop(1, `rgba(${d},0)`); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return (textures[bleu] = new THREE.CanvasTexture(c));
}
/** Une seule matière pour tous les halos : changer de véhicule ou de livrée ne laisse rien en mémoire. */
let halo: THREE.SpriteMaterial | null = null;
const halos = () => (halo ??= new THREE.SpriteMaterial({ map: lueur(), color: 0x6ea6ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
/** Gyrophares orange des dépanneuses. */
const ETEINT_ORANGE = new THREE.MeshStandardMaterial({ color: 0x8a4a10, roughness: 0.25, metalness: 0.1 }), ALLUME_ORANGE = new THREE.MeshBasicMaterial({ color: 0xffa62b, toneMapped: false });
let haloOrange: THREE.SpriteMaterial | null = null;
const halosOrange = () => { if (!haloOrange) { haloOrange = halos().clone(); haloOrange.map = lueur(0); haloOrange.color.set(0xffb347); } return haloOrange; };
/** Double éclat, deux fois par seconde, à gauche puis à droite. */
export const eclat = (t: number, pair: boolean) => { const p = ((t * 1.9 + (pair ? 0.5 : 0)) % 1 + 1) % 1; return p < 0.13 || (p > 0.2 && p < 0.35); };

/** Taille du halo (m) selon la distance de l'œil. */
export const tailleHalo = (base: number, d: number) => Math.max(base, Math.min(7, d * 0.02) * (base > 1 ? 1 : 0.7));

export class Gyrophares {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  racine = new THREE.Group();
  private feux: { dome: THREE.Mesh; halo: THREE.Sprite; pair: boolean }[] = [];
  private orange: boolean;
  constructor(gyros: readonly Gyro[], orange = false) {
    this.orange = orange;
    gyros.forEach((g, i) => {
      const dome = new THREE.Mesh(g.l > 0.2 ? new THREE.BoxGeometry(g.l, 0.09, 0.2) : new THREE.CylinderGeometry(0.06, 0.075, 0.11, 12), orange ? ETEINT_ORANGE : ETEINT); dome.position.set(g.x, g.y + 0.045, g.z);
      const halo = new THREE.Sprite(orange ? halosOrange() : halos());
      halo.position.copy(dome.position); halo.scale.setScalar(g.l > 0.2 ? 1.5 : 0.8); halo.visible = false; const base = halo.scale.x;
      // Vu de loin, l'éclat garde une taille à l'écran : on le repère comme un vrai feu à éclats, bien avant le véhicule.
      halo.onBeforeRender = (_r, _s, camera) => { const e = halo.matrixWorld.elements, c = camera.matrixWorld.elements, k = tailleHalo(base, Math.hypot(e[12] - c[12], e[13] - c[13], e[14] - c[14])); e[0] = e[5] = k; e[1] = e[2] = e[4] = e[6] = 0; };
      this.feux.push({ dome, halo, pair: i % 2 === 1 }); this.racine.add(dome, halo);
    });
  }
  /** `nuit` de 0 à 1 : les halos portent plus loin dans le noir. */
  suivre(actif: boolean, t: number, nuit = 0) {
    for (const f of this.feux) { const on = actif && eclat(t, f.pair); f.dome.material = this.orange ? (on ? ALLUME_ORANGE : ETEINT_ORANGE) : on ? ALLUME : ETEINT; f.halo.visible = on; if (on) { const m = f.halo.material as THREE.SpriteMaterial; m.opacity = 1; m.blending = nuit > 0.5 ? THREE.AdditiveBlending : THREE.NormalBlending; } } // en plein jour, un halo additif se perd dans le ciel clair
  }
}
