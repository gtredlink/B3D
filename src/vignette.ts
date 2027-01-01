// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Photo d'un véhicule en trois quarts avant, cadrée au plus juste : fiches du choix de véhicule (outils/miniatures.mjs) et atelier. */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export interface PoseVehicule { x: number; z: number; ySol: number; cap: number; demiLongueur: number; demiLargeur: number; hauteur: number }

let decor: { scene: THREE.Scene; gl: THREE.WebGLRenderer; soleil: THREE.DirectionalLight } | null = null;

/** Studio neutre, le même à toute heure ; construit à la première photo seulement. */
function studio(gl: THREE.WebGLRenderer) {
  if (decor?.gl === gl) return decor;
  const scene = new THREE.Scene(), pmrem = new THREE.PMREMGenerator(gl), soleil = new THREE.DirectionalLight(0xfff2e0, 2.4);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.75; pmrem.dispose();
  scene.add(soleil, soleil.target, new THREE.HemisphereLight(0xdfeaff, 0x77706a, 0.9));
  return (decor = { scene, gl, soleil });
}

/**
 * Dessine `racine` dans un coin du rendu puis copie l'image dans `toile` (dont la taille fait foi).
 * À appeler juste avant l'image du jeu, qui recouvre ce coin. Occupants et halos lumineux n'y figurent pas. `fond` absent : fond transparent, si le rendu le permet.
 */
export function photographier(gl: THREE.WebGLRenderer, racine: THREE.Object3D, p: PoseVehicule, toile: HTMLCanvasElement, occupants: THREE.Object3D[], fond?: number) {
  const { scene, soleil } = studio(gl), L = toile.width, H = toile.height, ratio = gl.getPixelRatio();
  const local = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -p.cap).add(new THREE.Vector3(p.x, p.ySol, p.z));
  const cam = new THREE.PerspectiveCamera(), d = p.demiLongueur * 5.2;
  cam.position.copy(local(-d * 0.66, d * 0.24, -d * 0.72)); cam.lookAt(local(0, p.hauteur * 0.45, 0)); cam.updateMatrixWorld(true);
  soleil.position.copy(local(-3, 7, -4)); soleil.target.position.copy(local(0, 0, 0));
  // Cadre exact : les huit coins du gabarit vus de l'appareil, puis une marge et les proportions de la toile.
  const vue = cam.matrixWorld.clone().invert(), b = new THREE.Box2();
  for (const x of [-1, 1]) for (const y of [0, p.hauteur]) for (const z of [-1, 1]) { const q = local(x * p.demiLargeur, y, z * p.demiLongueur).applyMatrix4(vue); b.expandByPoint(new THREE.Vector2(q.x / -q.z, q.y / -q.z)); }
  const c = b.getCenter(new THREE.Vector2()), t = b.getSize(new THREE.Vector2()), h = Math.max(t.y, (t.x * H) / L) * 0.52, l = (h * L) / H, n = 0.1;
  cam.projectionMatrix.makePerspective((c.x - l) * n, (c.x + l) * n, (c.y + h) * n, (c.y - h) * n, n, 100); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  const caches = [...occupants];
  racine.traverse((o) => { const m = (o as THREE.Mesh).material; if (m && !Array.isArray(m) && m.blending === THREE.AdditiveBlending) caches.push(o); });
  const etaient = caches.map((o) => o.visible); for (const o of caches) o.visible = false;
  const parent = racine.parent, visible = racine.visible, cadre = gl.getViewport(new THREE.Vector4());
  scene.background = fond === undefined ? null : new THREE.Color(fond); scene.add(racine); racine.visible = true;
  try {
    gl.setViewport(0, 0, L / ratio, H / ratio); gl.setScissor(0, 0, L / ratio, H / ratio); gl.setScissorTest(true);
    gl.render(scene, cam);
    const x = toile.getContext("2d")!; x.clearRect(0, 0, L, H); x.drawImage(gl.domElement, 0, gl.domElement.height - H, L, H, 0, 0, L, H);
  } finally {
    gl.setScissorTest(false); gl.setViewport(cadre); racine.visible = visible; caches.forEach((o, i) => { o.visible = etaient[i]; });
    if (parent) parent.add(racine); else scene.remove(racine);
  }
}
