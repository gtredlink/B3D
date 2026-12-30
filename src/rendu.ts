/** Rendu 3D HD natif : antialiasing, ombres douces PCF et tone mapping ACES Filmic. */
import * as THREE from "three";

export type Qualite = "fluide" | "moyen" | "hd" | "ultra";
/** Finesse au plus : pixels calculés par point d'écran. */
const FINESSE: Record<Qualite, number> = { fluide: 0.85, moyen: 1.15, hd: 1.5, ultra: 2 };
export type Style = Qualite;

export class Rendu {
  gl: THREE.WebGLRenderer;
  style: Qualite = "hd";
  /** Part de cette finesse gardée pour tenir 60 images par seconde (`finesse.ts`). */
  part = 1;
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
    this.gl.info.autoReset = false;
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
    const ratio = Math.min(devicePixelRatio || 1, FINESSE[this.style]) * this.part;
    this.gl.setPixelRatio(ratio);
    this.gl.setSize(innerWidth, innerHeight, true);
    this.largeur = Math.round(innerWidth * ratio);
    this.hauteur = Math.round(innerHeight * ratio);
  }

  dessiner(scene: THREE.Scene, cam: THREE.PerspectiveCamera, _pluie: boolean) {
    this.gl.info.reset();
    this.gl.render(scene, cam);
  }
}
