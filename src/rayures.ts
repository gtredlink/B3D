// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Rayures de peinture. Un frottement marque les cases de la caisse qu'il touche : tout le flanc le long d'une glissière, une traînée au passage
 * d'un poteau. Les traits eux-mêmes sont calculés à l'affichage, au pixel, dans la matière commune des voitures : une voiture sans rayure
 * n'a ni mémoire ni calcul en plus.
 */
import * as THREE from "three";

const FLANC = 24, BOUT = 8, TOIT = 2 * FLANC + 2 * BOUT;
/** Cases : flanc gauche, flanc droit (de l'avant vers l'arrière), avant, arrière (de gauche à droite), toit. */
export const CASES = TOIT + 1;
/** Ce qui frotte : une lisse ou une voiture à mi-hauteur, un mur sur tout le flanc, des branches à peine. */
export type Frotteur = "lisse" | "mur" | "branches";
/** Épaisseur de tôle et de bouclier qui s'écrase assez pour toucher, m : une caisse bien parallèle touche sur toute sa longueur. */
const PORTEE = 0.09;
/** Mètres de frottement pour user les deux tiers de la peinture. */
const USURE: Record<Frotteur, number> = { lisse: 25, mur: 15, branches: 160 };
/** Part de flanc rayée à partir de laquelle un polissage est utile, puis ne suffit plus. */
export const A_POLIR = 0.04, A_PEINDRE = 0.3;

export class Rayures {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  /** Usure de 0 à 1 par case : à mi-hauteur, puis sur toute la hauteur. */
  readonly bande = new Float32Array(CASES); readonly plein = new Float32Array(CASES);
  change = false;
  private demiL: number; private demil: number;
  constructor(longueur: number, largeur: number) { this.demiL = longueur / 2; this.demil = largeur / 2; }

  /**
   * Frottement de `metres` au point (x, z) de la caisse, normale (nx, nz) de l'obstacle vers elle. Plus la caisse est parallèle à
   * l'obstacle, plus elle est marquée en longueur. `court` : un poteau ne touche qu'en un point.
   */
  frotter(x: number, z: number, nx: number, nz: number, metres: number, quoi: Frotteur, court = false) {
    if (!(metres > 0)) return;
    const flanc = Math.abs(nx) >= Math.abs(nz), biais = Math.min(Math.abs(nx), Math.abs(nz)) / (Math.hypot(nx, nz) || 1), long = court ? 0.12 : Math.max(0.12, PORTEE / Math.max(0.015, biais));
    const n = flanc ? FLANC : BOUT, demi = flanc ? this.demiL : this.demil, ou = flanc ? z : x, base = flanc ? (nx > 0 ? 0 : FLANC) : 2 * FLANC + (nz > 0 ? 0 : BOUT), pas = (2 * demi) / n;
    const c = quoi === "mur" ? this.plein : this.bande, part = 1 - Math.exp((-metres * (court ? 8 : 1)) / USURE[quoi]); // un poteau appuie sur quelques centimètres
    for (let i = 0; i < n; i++) {
      const m = -demi + (i + 0.5) * pas, k = Math.min(1, Math.max(0, (long + pas - Math.abs(m - Math.min(demi, Math.max(-demi, ou)))) / pas)); if (k <= 0) continue;
      c[base + i] += (1 - c[base + i]) * part * k; this.change = true;
    }
  }
  /** Tonneau : l'arête du toit ou le flanc a raclé le sol du côté `cote` (-1 gauche), à `v` m/s. */
  racler(cote: number, toit: boolean, v: number) {
    const part = Math.min(0.5, v * 0.03); this.change = true;
    if (toit) this.plein[TOIT] += (1 - this.plein[TOIT]) * part;
    for (let i = 0; i < FLANC; i++) { const k = (cote < 0 ? 0 : FLANC) + i; this.plein[k] += (1 - this.plein[k]) * part * (toit ? 0.4 : 1); }
  }
  effacer() { this.bande.fill(0); this.plein.fill(0); this.change = true; }
  /** Un chiffre par case, vide si la peinture est intacte. */
  get texte(): string {
    const l = [...this.bande, ...this.plein].map((x) => Math.round(x * 9)).join(""); return /[1-9]/.test(l) ? l : "";
  }
  lire(t: string) { const ok = new RegExp(`^\\d{${2 * CASES}}$`).test(t); for (let i = 0; i < CASES; i++) { this.bande[i] = ok ? +t[i] / 9 : 0; this.plein[i] = ok ? +t[CASES + i] / 9 : 0; } this.change = true; }

  private geo: THREE.BufferGeometry | null = null; private sommets: Int32Array = new Int32Array(0); private rang: Float32Array = new Float32Array(0);
  /** Reporte l'usure sur la tôle. Ne fait rien si rien n'a changé. */
  peindre(geo: THREE.BufferGeometry) {
    if (!this.change && this.geo === geo) return;
    this.change = false; const intact = !this.texte; let a = geo.getAttribute("raye") as THREE.BufferAttribute | undefined;
    if (!a) { if (intact) return; a = new THREE.BufferAttribute(new Uint8Array(geo.getAttribute("position").count * 4), 4, true); geo.setAttribute("raye", a); }
    if (this.geo !== geo) this.reperer(geo);
    const T = a.array as Uint8Array, { sommets: S, rang: R } = this;
    for (let k = 0; k < S.length; k++) {
      const i = S[k] * 4, r = R[k], b = Math.floor(r), f = r - b;
      if (b === TOIT) { T[i + 1] = this.plein[TOIT] * 255; T[i + 2] = 255; continue; }
      T[i] = (this.bande[b] * (1 - f) + (f ? this.bande[b + 1] * f : 0)) * 255; T[i + 1] = (this.plein[b] * (1 - f) + (f ? this.plein[b + 1] * f : 0)) * 255;
    }
    a.needsUpdate = true;
  }
  /** Sommets de la tôle extérieure et leur place parmi les cases. */
  private reperer(geo: THREE.BufferGeometry) {
    this.geo = geo; const P = geo.getAttribute("position"), N = geo.getAttribute("normal"), s: number[] = [], r: number[] = []; let haut = 0;
    for (let i = 0; i < P.count; i++) haut = Math.max(haut, P.getY(i));
    const place = (v: number, demi: number, n: number) => Math.min(n - 1, Math.max(0, ((v / demi + 1) / 2) * n - 0.5));
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
      if (ny > 0.6 && y > haut * 0.82) { s.push(i); r.push(TOIT); }
      else if (Math.abs(nx) >= 0.4 && nx * x > 0 && Math.abs(x) > this.demil * 0.68) { s.push(i); r.push((x < 0 ? 0 : FLANC) + place(z, this.demiL, FLANC)); }
      else if (Math.abs(nz) >= 0.4 && nz * z > 0 && Math.abs(z) > this.demiL * 0.72) { s.push(i); r.push(2 * FLANC + (z < 0 ? 0 : BOUT) + place(x, this.demil, BOUT)); }
    }
    this.sommets = Int32Array.from(s); this.rang = Float32Array.from(r);
  }
}

/** Part rayée de chaque face, de 0 à 1, pour le devis. */
export function partsRayees(t: string | undefined): { gauche: number; droite: number; avant: number; arriere: number; toit: number } {
  const r = new Rayures(4, 2); r.lire(t ?? ""); const moyenne = (d: number, n: number) => { let s = 0; for (let i = d; i < d + n; i++) s += Math.max(r.bande[i], r.plein[i]); return s / n; };
  return { gauche: moyenne(0, FLANC), droite: moyenne(FLANC, FLANC), avant: moyenne(2 * FLANC, BOUT), arriere: moyenne(2 * FLANC + BOUT, BOUT), toit: moyenne(TOIT, 1) };
}

/** Ajoute le dessin des rayures à une matière. Sans l'attribut `raye`, WebGL lit zéro et le pixel ne calcule rien. */
export function rayable<M extends THREE.Material>(m: M): M {
  const avant = m.onBeforeCompile, cle = m.customProgramCacheKey();
  m.onBeforeCompile = function (this: THREE.Material, s, r) {
    avant.call(this, s, r);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 raye;\nvarying vec3 vRaye;\nvarying vec3 vRayeP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRaye = raye.xyz; vRayeP = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vRaye; varying vec3 vRayeP; float trait = 0., terni = 0.;
float hacher( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
if ( vRaye.x + vRaye.y > 0.01 ) {
  float h = vRayeP.y, travers = vRaye.z > 0.5 ? vRayeP.x : h, fil = vRaye.z > 0.5 ? vRayeP.z : vRayeP.z + vRayeP.x;
  float bande = smoothstep( 0.36, 0.46, h ) * ( 1. - smoothstep( 0.74, 0.86, h ) ), tout = vRaye.z > 0.5 ? 1. : smoothstep( 0.18, 0.28, h ) * ( 1. - smoothstep( 0.95, 1.2, h ) );
  float d = clamp( vRaye.x * bande + vRaye.y * tout, 0., 1. ), serre = 34.;
  for ( int i = 0; i < 3; i ++ ) {
    float r = travers * serre + sin( fil * 1.9 + float( i ) * 2. ) * 0.35, rang = floor( r ), g = fract( r ), a = hacher( vec2( rang, float( i ) + 1.7 ) );
    float l = fil * ( 0.6 + 1.5 * a ) + a * 9., bout = fract( l ), pris = step( 1. - d * 0.62, hacher( vec2( rang + 0.5, floor( l ) + float( i ) * 31. ) ) );
    float net = ( 1. - smoothstep( 0.12, 0.34, abs( g - 0.5 ) ) ) * smoothstep( 0., 0.12, bout ) * ( 1. - smoothstep( 0.8, 1., bout ) );
    trait = max( trait, mix( pris * net, d * 0.24, clamp( fwidth( r ) * 1.4 - 0.4, 0., 1. ) ) * ( 1. - float( i ) * 0.18 ) ); serre *= 2.7;
  }
  terni = d * 0.5;
  float clair = dot( diffuseColor.rgb, vec3( 0.21, 0.72, 0.07 ) );
  diffuseColor.rgb = mix( diffuseColor.rgb, clair > 0.3 ? vec3( 0.13, 0.13, 0.14 ) : vec3( 0.46, 0.47, 0.49 ), trait * 0.85 );
}`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix( roughnessFactor, 0.6, max( trait, terni * 0.6 ) );")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = mix( metalnessFactor, 0.25, trait );")
      .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1. - max( trait, terni );\n#endif");
  };
  m.customProgramCacheKey = () => `${cle}|rayures`; return m;
}
