/**
 * Rétroviseurs : une seule vue de l'arrière, calculée à part, sert aux glaces du véhicule (vue intérieure) et au rétroviseur virtuel en haut de l'écran.
 * La caméra regarde derrière depuis la poupe ; chaque glace en montre la part qu'elle renverrait vraiment à l'œil du pilote.
 */
import * as THREE from "three";
import type { Qualite } from "./rendu.ts";

/** Définition (px), lissage des bords, distance montrée (m) et une image sur combien : tout suit la qualité choisie. Fluide n'en a pas. */
export const REGLAGE_RETRO: Record<Qualite, { large: number; bords: number; portee: number; cadence: number } | null> = {
  fluide: null, moyen: { large: 512, bords: 0, portee: 200, cadence: 2 }, hd: { large: 896, bords: 2, portee: 360, cadence: 2 }, ultra: { large: 1280, bords: 4, portee: 800, cadence: 1 },
};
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
  private cible: THREE.WebGLRenderTarget | null = null; private pour: Qualite = "fluide"; private tour = 0;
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
    racine.updateMatrixWorld(true); const inv = caisse.matrixWorld.clone().invert(), o = new THREE.Vector3(...oeil), meshes: THREE.Mesh[] = []; racine.traverse((m) => { if ((m as THREE.Mesh).isMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(m as THREE.Mesh); });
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
  calculer(gl: THREE.WebGLRenderer, scene: THREE.Scene, q: Qualite, caisse: THREE.Object3D, arriere: number, haut: number, droit: boolean, loin: Loin) {
    const R = REGLAGE_RETRO[q]; this.actif = Boolean(R); if (!R) return;
    if (!this.cible || this.pour !== q) {
      this.cible?.dispose(); this.pour = q; this.tour = 0;
      const t = this.cible = new THREE.WebGLRenderTarget(R.large, Math.round((R.large * OUVRE.y) / OUVRE.x), { samples: R.bords, internalFormat: "RGBA8", colorSpace: THREE.SRGBColorSpace, generateMipmaps: false });
      (t as unknown as { isXRRenderTarget: boolean }).isXRRenderTarget = true; // mêmes programmes et mêmes teintes que l'écran : rien à recompiler
      this.vue.value = t.texture;
    }
    if (this.tour++ % R.cadence) return;
    const c = this.cam, d = caisse.getWorldDirection(new THREE.Vector3()), p = new THREE.Vector3(0, 0, arriere).applyMatrix4(caisse.matrixWorld);
    p.y += haut; c.position.copy(p); c.up.set(0, 1, 0); if (!droit) c.up.applyQuaternion(caisse.getWorldQuaternion(new THREE.Quaternion())); c.lookAt(p.add(d)); if (c.far !== R.portee) { c.far = R.portee; c.updateProjectionMatrix(); } c.updateMatrixWorld();
    const ombres = gl.shadowMap.autoUpdate; gl.shadowMap.autoUpdate = false; for (const v of this.vitres) v.layers.disableAll();
    loin(c.position, R.portee, () => { gl.setRenderTarget(this.cible); gl.render(scene, c); gl.setRenderTarget(null); });
    for (const v of this.vitres) v.layers.enable(0); gl.shadowMap.autoUpdate = ombres;
  }

  /** Rétroviseur virtuel, dans le cadre donné (pixels CSS, depuis le haut de l'écran). */
  afficher(gl: THREE.WebGLRenderer, z: CadreRetro) {
    if (!this.actif || !this.vue.value) return; const h = gl.getSize(new THREE.Vector2()), y = h.y - z.y - z.h, net = gl.autoClear;
    gl.autoClear = false; gl.setViewport(z.x, y, z.w, z.h); gl.render(this.ecran, this.oeilNu); gl.setViewport(0, 0, h.x, h.y); gl.autoClear = net;
  }
  /** Rend la mémoire graphique quand plus aucun rétroviseur n'est demandé. */
  eteindre() { if (!this.cible) return; this.cible.dispose(); this.cible = null; this.vue.value = null; this.actif = false; }
}
