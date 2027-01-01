// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Rendu 3D HD natif : antialiasing, ombres douces PCF et tone mapping ACES Filmic. */
import * as THREE from "three";
import { placerTout } from "./placement.ts";
import { ratioRendu, resolutionMax } from "./qualite.ts";
import { dedoubler } from "./variantes.ts";

export type Qualite = "fluide" | "moyen" | "hd" | "ultra";
export type Style = Qualite;

export class Rendu {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  gl: THREE.WebGLRenderer;
  style: Qualite = "hd";
  /** Part de cette finesse gardée pour tenir 60 images par seconde (`finesse.ts`). */
  part = 1;
  /** Part de la résolution de l'écran imposée par le joueur ; 0 : automatique. */
  resolution = 0;
  largeur = 1280;
  hauteur = 720;

  constructor(conteneur: HTMLElement) {
    this.gl = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    // Relire le journal de chaque programme compilé fige l'image au premier choc ou au premier éclat : réservé au développement.
    this.gl.debug.checkShaderErrors = Boolean(import.meta.env?.DEV);
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.gl.toneMapping = THREE.ACESFilmicToneMapping;
    this.gl.toneMappingExposure = 1.04;
    this.gl.outputColorSpace = THREE.SRGBColorSpace;
    this.gl.info.autoReset = false; dedoubler(this.gl);
    conteneur.appendChild(this.gl.domElement);
    addEventListener("resize", () => this.ajuster());
    addEventListener("orientationchange", () => this.ajuster());
    this.ajuster();
  }

  regler(style: Qualite) {
    this.style = style;
    this.ajuster();
  }

  ajuster() {
    const ratio = ratioRendu(devicePixelRatio || 1, this.style, this.part, Math.min(this.resolution, resolutionMax(innerWidth, innerHeight, devicePixelRatio || 1)));
    this.gl.setPixelRatio(ratio);
    this.gl.setSize(innerWidth, innerHeight, true);
    this.largeur = Math.round(innerWidth * ratio);
    this.hauteur = Math.round(innerHeight * ratio);
  }

  /** Compile d'avance ce qui attend caché (éclats, fumée, étincelles, débris) : sinon le premier choc fige l'image le temps de le faire. */
  prechauffer(scene: THREE.Scene, cam: THREE.PerspectiveCamera, ailleurs: THREE.Object3D) {
    this.gl.compileAsync(scene, cam).then(() => this.gl.compileAsync(ailleurs, cam, scene)).catch(() => {});
  }

  /** `avant` : vue annexe (rétroviseurs) calculée sur la même scène, dont les places ne sont mises à jour qu'une fois. `apres` : ce qui se pose sur l'image. */
  dessiner(scene: THREE.Scene, cam: THREE.PerspectiveCamera, _pluie: boolean, avant?: (() => void) | null, apres?: (() => void) | null) {
    this.gl.info.reset();
    placerTout(scene); scene.matrixWorldAutoUpdate = false;
    avant?.();
    this.gl.render(scene, cam);
    scene.matrixWorldAutoUpdate = true; apres?.();
  }
}
