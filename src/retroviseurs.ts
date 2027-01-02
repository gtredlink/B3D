// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Rétroviseurs : une seule vue de l'arrière, calculée à part, sert aux glaces du véhicule (vue intérieure) et au rétroviseur virtuel en haut de l'écran.
 * La caméra regarde derrière depuis la poupe ; chaque glace en montre la part qu'elle renverrait vraiment à l'œil du pilote.
 */
import * as THREE from "three";
import type { Qualite } from "./rendu.ts";

/** Largeur de l'image (px), lissage des bords, distance montrée (m) en tout puis par famille (0 : aucun), images par seconde, ombres portées, petits éléments (`DETAIL`). */
export interface ReglageRetro { large: number; bords: number; portee: number; vehicules: number; arbres: number; passants: number; ips: number; ombres: boolean; details: boolean }
const SOBRE = { ombres: false, details: false } as const;
/** L'essentiel, à la mesure de la qualité choisie : un miroir est petit et se regarde un instant. Fluide n'en a pas. */
export const REGLAGE_RETRO: Record<Qualite, ReglageRetro | null> = {
  fluide: null, moyen: { ...SOBRE, large: 512, bords: 0, portee: 120, vehicules: 120, arbres: 60, passants: 0, ips: 15 }, hd: { ...SOBRE, large: 832, bords: 2, portee: 200, vehicules: 200, arbres: 100, passants: 40, ips: 20 }, ultra: { ...SOBRE, large: 1152, bords: 2, portee: 300, vehicules: 300, arbres: 160, passants: 80, ips: 30 },
};
/** Ce que le joueur a changé aux rétroviseurs de sa qualité. */
export type ChoixRetro = Partial<Omit<ReglageRetro, "bords">>;
export const CURSEURS_RETRO: Record<"large" | "portee" | "vehicules" | "arbres" | "passants" | "ips", { nom: string; aide: string; min: number; max: number; pas: number; unite: string; zero?: string }> = {
  ips: { nom: "Images par seconde", aide: "À gauche, glaces saccadées et légères ; à droite, fluides et lourdes", min: 5, max: 60, pas: 5, unite: "" },
  large: { nom: "Définition", aide: "À gauche, glaces floues et légères ; à droite, nettes et lourdes", min: 256, max: 1280, pas: 64, unite: " px" },
  portee: { nom: "Décor jusqu'à", aide: "Distance du décor visible dans les glaces : plus loin à droite", min: 60, max: 800, pas: 20, unite: " m" },
  vehicules: { nom: "Véhicules jusqu'à", aide: "Distance des véhicules visibles dans les glaces : plus loin à droite", min: 60, max: 800, pas: 20, unite: " m" },
  arbres: { nom: "Arbres jusqu'à", aide: "Distance des arbres visibles dans les glaces ; tout à gauche, aucun", min: 0, max: 800, pas: 20, unite: " m", zero: "Aucun" },
  passants: { nom: "Piétons jusqu'à", aide: "Distance des piétons visibles dans les glaces ; tout à gauche, aucun", min: 0, max: 400, pas: 20, unite: " m", zero: "Aucun" },
};
export function lireRetro(v: unknown): ChoixRetro {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>, g: ChoixRetro = {};
  for (const k of Object.keys(CURSEURS_RETRO) as (keyof typeof CURSEURS_RETRO)[]) { const c = CURSEURS_RETRO[k], x = o[k]; if (typeof x === "number" && x >= c.min && x <= c.max) g[k] = x; }
  for (const k of ["ombres", "details"] as const) if (typeof o[k] === "boolean") g[k] = o[k]; return g;
}
/** Rétroviseurs de l'habitacle : le choix du joueur, sinon allumés en Ultra seulement. Les anciennes parties notaient « éteint » sans que personne l'ait choisi : `choisi` fait la différence. */
export const choixGlaces = (note: unknown, choisi: unknown): boolean | null => (note === true || (choisi === true && note === false) ? note as boolean : null);
export const glacesParDefaut = (q: Qualite) => q === "ultra";
export function reglageRetro(q: Qualite, g: ChoixRetro): ReglageRetro | null { const R = REGLAGE_RETRO[q]; return R && { ...R, ...g }; }
/** Couches de rendu que la caméra du joueur voit toujours, les rétroviseurs seulement si on le demande : petits éléments, passants, ombre au pied des arbres. */
export const DETAIL = 1, PASSANT = 2, PIED_ARBRE = 4, COUCHES = [DETAIL, PASSANT, PIED_ARBRE] as const;
export const ranger = (o: THREE.Object3D, couche: number) => o.traverse((m) => { if (m.layers.isEnabled(0)) m.layers.set(couche); });

/** Distance (m) où s'arrêtent les arbres dans la vue en cours : sans limite pour le joueur. */
export const VUE_ARBRES = { value: 1e6 };
/** Arbres semés d'un bloc : chacun rapetisse puis disparaît à l'approche de `VUE_ARBRES`, sans rien changer aux ombres. */
export function limiterArbres<M extends THREE.Material>(m: M): M {
  const avant = m.onBeforeCompile, cle = m.customProgramCacheKey();
  m.onBeforeCompile = function (this: THREE.Material, s, r) {
    avant.call(this, s, r); s.uniforms.vueArbres = VUE_ARBRES;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float vueArbres;").replace("#include <begin_vertex>", "#include <begin_vertex>\n#ifdef USE_INSTANCING\ntransformed *= 1. - smoothstep(vueArbres * .8, vueArbres + .01, distance((modelMatrix * instanceMatrix[3]).xyz, cameraPosition));\n#endif");
  };
  m.customProgramCacheKey = () => `${cle}|arbres`; return m;
}
/** Range parmi les détails le petit mobilier répété (bornes, potelets, lentilles) : il ne fait que quelques pixels dans un miroir. */
export function petitsDetails(o: THREE.Object3D) { o.traverse((m) => { const i = m as THREE.InstancedMesh; if (!i.isInstancedMesh || !m.layers.isEnabled(0)) return; const g = i.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); if (g.boundingSphere!.radius < 1.2) m.layers.set(DETAIL); }); }

/** Place d'ombre hors du cadre : le programme de la matière reste le même et ne lit plus aucune ombre. */
const SANS_OMBRE = new THREE.Matrix4().set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 1);
type Ombre = { matrix: THREE.Matrix4; getViewportCount(): number; getMatrix?(k: number): THREE.Matrix4 };
/** Dessine sans ombres portées, sans rien recompiler. */
export function sansOmbres(scene: THREE.Scene, dessiner: () => void) {
  const l: [THREE.Matrix4, THREE.Matrix4][] = [];
  for (const o of scene.children) { const s = (o as unknown as { shadow?: Ombre }).shadow; if (!s || !(o as THREE.Light).castShadow) continue; for (const m of s.getMatrix ? Array.from({ length: s.getViewportCount() }, (_, k) => s.getMatrix!(k)) : [s.matrix]) l.push([m, m.clone()]); }
  for (const [m] of l) m.copy(SANS_OMBRE); try { dessiner(); } finally { for (const [m, avant] of l) m.copy(avant); }
}
/** Demi-ouverture de la vue arrière (tangentes) : 90° de large, 28° de haut. */
export const OUVRE = { x: 1, y: 0.25 };
/** Part de cette largeur montrée par le rétroviseur virtuel, et ses proportions. */
export const PART_VIRTUEL = 0.8, RAPPORT_VIRTUEL = (OUVRE.x * PART_VIRTUEL) / OUVRE.y;

/** Point de la vue arrière (0 à 1) vu dans la direction `r` du véhicule (x à droite, y en haut, z derrière). */
export function pointVu(r: THREE.Vector3): [number, number] { const z = Math.max(0.05, r.z); return [0.5 - r.x / z / (2 * OUVRE.x), 0.5 + r.y / z / (2 * OUVRE.y)]; }

/** Glace réglée pour l'œil `oeil` : son centre renvoie vers l'arrière, un peu en dehors sur les côtés, et son bombé élargit la vue. */
export function reglerGlace(oeil: THREE.Vector3, centre: THREE.Vector3): (p: THREE.Vector3) => [number, number] {
  const cote = Math.abs(centre.x - oeil.x) > 0.12 && Math.abs(centre.x) > 0.2 ? Math.sign(centre.x) : 0, voulu = new THREE.Vector3(cote * 0.15, cote ? -0.03 : -0.015, 1).normalize();
  const n = voulu.clone().sub(centre.clone().sub(oeil).normalize()).normalize(), bombe = cote ? 0.75 : 0.12, m = new THREE.Vector3(), d = new THREE.Vector3();
  return (p) => { m.copy(p).sub(centre).multiplyScalar(bombe).add(n).normalize(); return pointVu(d.copy(p).sub(oeil).normalize().reflect(m)); };
}

const GLACES = [0x8fa0b0, 0x7b8998, 0xdfe6ee].map((h) => new THREE.Color(h));
/** Sommets des glaces d'une géométrie, par glace (gauche, milieu, droite) : teinte de miroir, tournée vers l'arrière, devant l'œil. `versCaisse` : repère du véhicule. */
export function trouverGlaces(g: THREE.BufferGeometry, versCaisse: THREE.Matrix4, oeil: THREE.Vector3): number[][] {
  const p = g.getAttribute("position"), n = g.getAttribute("normal"), c = g.getAttribute("color"), a = g.getAttribute("aMat"), l: number[][] = [[], [], []]; if (!p || !n || !c || g.index) return l;
  const v = new THREE.Vector3(), w = new THREE.Vector3(), pres = (i: number, k: THREE.Color) => Math.abs(c.getX(i) - k.r) + Math.abs(c.getY(i) - k.g) + Math.abs(c.getZ(i) - k.b) < 0.012;
  for (let i = 0; i + 2 < p.count; i += 3) {
    const q = GLACES.findIndex((k) => pres(i, k)); if (q < 0 || (q === 2) !== Boolean(a) || (a && (a.getW(i) > 0 || a.getX(i) > 0.2))) continue;
    v.set(0, 0, 0); w.set(0, 0, 0); for (let k = i; k < i + 3; k++) { v.x += p.getX(k) / 3; v.y += p.getY(k) / 3; v.z += p.getZ(k) / 3; w.x += n.getX(k); w.y += n.getY(k); w.z += n.getZ(k); }
    v.applyMatrix4(versCaisse); w.transformDirection(versCaisse);
    if (w.z < 0.45 || v.z > oeil.z - 0.05 || v.distanceTo(oeil) > 3 || Math.abs(v.y - oeil.y) > 0.8) continue;
    l[Math.abs(v.x) < 0.14 ? 1 : v.x < 0 ? 0 : 2].push(i, i + 1, i + 2);
  }
  return l;
}

/** Grande glace de fourgon : ce qu'elle verrait hors de la vue arrière est ramené dedans, sans déformer les autres. */
function cadrer(uv: Float32Array, s: readonly number[], k: number) {
  let a = Infinity, b = -Infinity; for (const i of s) { a = Math.min(a, uv[i * 2 + k]); b = Math.max(b, uv[i * 2 + k]); }
  const e = Math.min(1, 0.96 / Math.max(1e-6, b - a)), m = (a + b) / 2, c = Math.min(0.98 - (e * (b - a)) / 2, Math.max(0.02 + (e * (b - a)) / 2, m)); if (e === 1 && c === m) return;
  for (const i of new Set(s)) uv[i * 2 + k] = c + (uv[i * 2 + k] - m) * e;
}

const VERT = `varying vec2 vU; uniform float plein; void main(){ vU = uv; gl_Position = plein > .5 ? vec4(position.xy, 0., 1.) : projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
/** L'image est déjà prête à l'affichage (teintes et exposition comprises) : elle est recopiée telle quelle. */
const FRAG = `varying vec2 vU; uniform sampler2D vue; uniform float ton; void main(){ gl_FragColor = vec4(texture2D(vue, clamp(vU, .002, .998)).rgb * ton, 1.); }`;

export interface CadreRetro { x: number; y: number; w: number; h: number }
type Loin = (cam: THREE.Vector3, portee: number, dessiner: () => void) => void;

export class Retroviseurs {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private cible: THREE.WebGLRenderTarget | null = null; private pour = ""; private dernier = -Infinity;
  readonly cam = new THREE.PerspectiveCamera((2 * Math.atan(OUVRE.y) * 180) / Math.PI, OUVRE.x / OUVRE.y, 0.15, 500);
  private vue = { value: null as THREE.Texture | null };
  private matiere = (plein: number, ton: number) => new THREE.ShaderMaterial({ uniforms: { vue: this.vue, plein: { value: plein }, ton: { value: ton } }, vertexShader: VERT, fragmentShader: FRAG, toneMapped: false, fog: false, depthTest: !plein, depthWrite: false, polygonOffset: !plein, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  private glace = this.matiere(0, 0.92); private ecran = new THREE.Scene(); private oeilNu = new THREE.Camera();
  private vitres: THREE.Mesh[] = []; private modele: THREE.Object3D | null = null; private regle = ""; private actif = false;

  constructor() {
    const u0 = 0.5 - PART_VIRTUEL / 2, u1 = 0.5 + PART_VIRTUEL / 2, g = new THREE.PlaneGeometry(2, 2), uv = g.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) ? u0 : u1); // image retournée, comme dans un miroir
    const m = new THREE.Mesh(g, this.matiere(1, 1)); m.frustumCulled = false; this.ecran.add(m);
  }

  /** Pose les glaces du véhicule `racine` pour l'œil donné (repère de `caisse`) ; `null` : aucune glace à montrer. */
  poser(racine: THREE.Object3D, caisse: THREE.Object3D, oeil: readonly number[] | null) {
    const cle = oeil ? oeil.map((v) => v.toFixed(2)).join() : ""; if (racine !== this.modele) { this.vitres = []; this.modele = racine; this.regle = "?"; }
    for (const v of this.vitres) v.visible = Boolean(oeil); if (!oeil || cle === this.regle) return; this.regle = cle;
    for (const v of this.vitres) { v.removeFromParent(); v.geometry.dispose(); } this.vitres = [];
    racine.updateMatrixWorld(true); const inv = caisse.matrixWorld.clone().invert(), o = new THREE.Vector3(...oeil), meshes: THREE.Mesh[] = []; racine.traverse((m) => { if ((m as THREE.Mesh).isMesh && m.layers.isEnabled(0) && !(m as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(m as THREE.Mesh); });
    const vus = new Set<THREE.BufferGeometry>();
    for (const m of meshes) {
      const g = m.geometry; if (vus.has(g)) continue; vus.add(g); const M = inv.clone().multiply(m.matrixWorld), l = trouverGlaces(g, M, o); if (!l.some((x) => x.length)) continue;
      const p = g.getAttribute("position"), uv = new Float32Array(p.count * 2), v = new THREE.Vector3();
      for (const s of l) { if (!s.length) continue; const c = new THREE.Vector3(); for (const i of s) c.add(v.fromBufferAttribute(p, i)); const voir = reglerGlace(o, c.divideScalar(s.length).applyMatrix4(M)); for (const i of s) uv.set(voir(v.fromBufferAttribute(p, i).applyMatrix4(M)), i * 2); for (const k of [0, 1]) cadrer(uv, s, k); }
      // Mêmes sommets que la carrosserie : la glace se plie, tombe et disparaît avec elle.
      const q = new THREE.BufferGeometry(); q.setAttribute("position", p); q.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); q.setIndex(l.flat());
      const glace = new THREE.Mesh(q, this.glace); glace.frustumCulled = false; glace.userData.glace = true; m.add(glace); this.vitres.push(glace);
    }
  }
  /** Glaces trouvées sur le véhicule en cours. */
  get glaces() { return this.vitres.length; }

  /** Calcule la vue arrière si c'est son tour. `caisse` : véhicule ; `arriere` : distance de l'œil à la poupe (m) ; `droit` : horizon gardé de niveau. */
  calculer(gl: THREE.WebGLRenderer, scene: THREE.Scene, R: ReglageRetro | null, caisse: THREE.Object3D, arriere: number, haut: number, droit: boolean, loin: Loin) {
    this.actif = Boolean(R); if (!R) return;
    const pour = `${R.large},${R.bords}`;
    if (!this.cible || this.pour !== pour) {
      this.cible?.dispose(); this.pour = pour; this.dernier = -Infinity;
      const t = this.cible = new THREE.WebGLRenderTarget(R.large, Math.round((R.large * OUVRE.y) / OUVRE.x), { samples: R.bords, internalFormat: "RGBA8", colorSpace: THREE.SRGBColorSpace, generateMipmaps: false });
      (t as unknown as { isXRRenderTarget: boolean }).isXRRenderTarget = true; // mêmes programmes et mêmes teintes que l'écran : rien à recompiler
      this.vue.value = t.texture;
    }
    // Un peu d'avance permise : sinon 30 images par seconde n'en donneraient que 20 sur un écran à 60.
    const t = performance.now(); if (t - this.dernier < 1000 / R.ips - 5) return; this.dernier = t;
    const c = this.cam, d = caisse.getWorldDirection(new THREE.Vector3()), p = new THREE.Vector3(0, 0, arriere).applyMatrix4(caisse.matrixWorld);
    p.y += haut; c.position.copy(p); c.up.set(0, 1, 0); if (!droit) c.up.applyQuaternion(caisse.getWorldQuaternion(new THREE.Quaternion())); c.lookAt(p.add(d)); if (c.far !== R.portee) { c.far = R.portee; c.updateProjectionMatrix(); } c.updateMatrixWorld(); for (const [k, oui] of [[DETAIL, R.details], [PASSANT, R.passants > 0], [PIED_ARBRE, R.ombres && R.arbres > 0]] as const) if (oui) c.layers.enable(k); else c.layers.disable(k);
    const vus = VUE_ARBRES.value; VUE_ARBRES.value = R.arbres;
    const ombres = gl.shadowMap.autoUpdate; gl.shadowMap.autoUpdate = false; for (const v of this.vitres) v.layers.disableAll();
    loin(c.position, R.portee, () => { gl.setRenderTarget(this.cible); const vue = () => gl.render(scene, c); if (R.ombres) vue(); else sansOmbres(scene, vue); gl.setRenderTarget(null); });
    for (const v of this.vitres) v.layers.enable(0); gl.shadowMap.autoUpdate = ombres; VUE_ARBRES.value = vus;
  }

  /** Rétroviseur virtuel, dans le cadre donné (pixels CSS, depuis le haut de l'écran). */
  afficher(gl: THREE.WebGLRenderer, z: CadreRetro) {
    if (!this.actif || !this.vue.value) return; const h = gl.getSize(new THREE.Vector2()), y = h.y - z.y - z.h, net = gl.autoClear;
    gl.autoClear = false; gl.setViewport(z.x, y, z.w, z.h); gl.render(this.ecran, this.oeilNu); gl.setViewport(0, 0, h.x, h.y); gl.autoClear = net;
  }
  /** Rend la mémoire graphique quand plus aucun rétroviseur n'est demandé. */
  eteindre() { if (!this.cible) return; this.cible.dispose(); this.cible = null; this.vue.value = null; this.actif = false; }
}
