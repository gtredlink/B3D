/** Rendu 3D HD natif : antialiasing, ombres douces PCF et tone mapping ACES Filmic. */
import * as THREE from "three";

export type Qualite = "fluide" | "hd" | "ultra";
export type Style = Qualite;

export class Rendu {
  gl: THREE.WebGLRenderer;
  style: Qualite = "hd";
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
    const dpr = devicePixelRatio || 1;
    const ratio = this.style === "fluide" ? Math.min(dpr, 0.85) : this.style === "hd" ? Math.min(dpr, 1.5) : Math.min(dpr, 2);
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
