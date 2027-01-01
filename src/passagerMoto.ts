// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Client du taxi assis derrière le pilote : même corps articulé que lui, tenue neutre et casque sobre. Il monte, se tient à la taille du pilote et descend du côté gauche. */
import * as THREE from "three";
import { porterLegere } from "./ombreLegere.ts";
import { matiereMoto, pli, tendre } from "./motoFormes.ts";
import { RECUL_PASSAGER } from "./biplace.ts";
import type { Gabarit } from "./motoGabarit.ts";
import { EPAULE, HANCHE, MEMBRES, OS, pilote } from "./motoPilote.ts";

const VESTES = [0x2f4a68, 0x5b6b4e, 0x7a3b36, 0x6b6470, 0x3a3f4c, 0x8a6a3c], CASQUES = [0xd9dde2, 0x9aa3ad, 0x3b4656, 0x6f7f8c];
/** Durée de la montée et de la descente ; attente du client au bord, s, et distance (m) à laquelle on ne le voit plus partir. */
const MOUVEMENT = 1.3, ATTENTE = 14, LOIN = 28;
const borne = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)), V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Dessus de la moto dans l'axe, à la cote `z` : là où l'on s'assied. 0 s'il n'y a rien. */
export function dessusSelle(g: THREE.BufferGeometry, z: number, x = 0.03): number {
  const p = g.getAttribute("position"), ix = g.index, n = ix ? ix.count : p.count, A = p.array as Float32Array; let h = 0;
  for (let t = 0; t < n; t += 3) {
    const a = (ix ? ix.getX(t) : t) * 3, b = (ix ? ix.getX(t + 1) : t + 1) * 3, c = (ix ? ix.getX(t + 2) : t + 2) * 3;
    const bx = A[b] - A[a], bz = A[b + 2] - A[a + 2], cx = A[c] - A[a], cz = A[c + 2] - A[a + 2], d = bx * cz - cx * bz; if (Math.abs(d) < 1e-9) continue;
    const px = x - A[a], pz = z - A[a + 2], u = (px * cz - cx * pz) / d, w = (bx * pz - px * bz) / d; if (u < 0 || w < 0 || u + w > 1) continue;
    h = Math.max(h, A[a + 1] + u * (A[b + 1] - A[a + 1]) + w * (A[c + 1] - A[a + 1]));
  }
  return h;
}

export class PassagerMoto {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly groupe = new THREE.Group(); readonly veste: number;
  private os: Record<string, THREE.Bone> = {}; private squelette: THREE.Skeleton; private corps: THREE.SkinnedMesh; private G: Gabarit;
  /** Selle : hauteur du bassin et recul ; repose-pieds. */
  private y: number; private z: number; private pied: [number, number, number];
  /** 0 : debout à côté ; 1 : assis. */
  private t: number; private sens: 1 | -1 = 1; private avant = performance.now(); private reste = ATTENTE; private penche = 0;

  constructor(G: Gabarit, caisse: THREE.Object3D, selle: THREE.BufferGeometry, graine: number, assis: boolean) {
    this.G = G; this.veste = VESTES[graine % VESTES.length]; this.t = assis ? 1 : 0;
    this.z = G.bassin[1] + RECUL_PASSAGER;
    const h = Math.max(...[-0.07, 0, 0.07].map((d) => dessusSelle(selle, this.z + d)));
    this.y = borne(h, G.hs - 0.06, G.hs + 0.27) + 0.105;
    // Repose-pieds passager : derrière et au-dessus de ceux du pilote, à portée de jambe.
    this.pied = [0.19, Math.max(G.pied[1] + 0.07, this.y - 0.74), borne(G.pied[2] + 0.27, this.z - 0.4, this.z - 0.08)];
    // Mêmes formes que le pilote, sans cuir ni couleurs de course.
    const neutre: Gabarit = { ...G, genre: "gt", variante: "gt", f: { ...G.f, visuel: { ...G.f.visuel, casque: CASQUES[(graine >>> 4) % CASQUES.length], couleur: 0x6d7681, accent: 0x33383f } } };
    const os = OS.map((n) => { const b = new THREE.Bone(); b.name = n; this.os[n] = b; this.groupe.add(b); return b; });
    this.corps = new THREE.SkinnedMesh(pilote(neutre, this.veste), matiereMoto()); porterLegere(this.corps); this.corps.frustumCulled = false;
    this.squelette = new THREE.Skeleton(os, os.map(() => new THREE.Matrix4())); this.groupe.add(this.corps); this.corps.bind(this.squelette, new THREE.Matrix4());
    this.groupe.name = "client"; caisse.add(this.groupe);
  }
  private pas() { const n = performance.now(), dt = Math.min(0.1, (n - this.avant) / 1000); this.avant = n; this.t = borne(this.t + (this.sens * dt) / MOUVEMENT, 0, 1); return dt; }

  /** `bassin` et `L` : place et inclinaison du dos du pilote ; `roulis` : angle de la moto. */
  suivre(bassin: THREE.Vector3, L: number, roulis: number) { this.pas(); this.poser(bassin, L, roulis); }
  sortir() { this.sens = -1; this.avant = performance.now(); }
  /** Descente, puis attente au bord. Faux quand il n'est plus là. */
  partir(bassin: THREE.Vector3, moto: THREE.Object3D): boolean {
    const dt = this.pas(), scene = moto.parent;
    if (this.t > 0) { this.poser(bassin, 0.1, 0); return true; }
    if (this.groupe.parent !== scene) {
      if (!scene) { this.liberer(); return false; }
      this.poser(bassin, 0, 0); scene.attach(this.groupe); this.groupe.position.y = moto.position.y; this.groupe.rotation.set(0, moto.rotation.y, 0);
    }
    this.reste -= dt; if (this.reste > 0 && this.groupe.position.distanceTo(moto.position) < LOIN) return true;
    this.liberer(); return false;
  }
  liberer() { this.groupe.removeFromParent(); this.corps.geometry.dispose(); this.squelette.dispose(); }

  private poser(bassin: THREE.Vector3, L: number, roulis: number) {
    const k = this.t * this.t * (3 - 2 * this.t), arc = Math.sin(Math.PI * this.t), mix = (a: THREE.Vector3, b: THREE.Vector3) => a.lerp(b, k), X = -0.66;
    // Le dos suit celui du pilote sans se coucher autant : on se tient à lui, pas au guidon.
    this.penche += (borne(L * 0.7, 0, 0.62) - this.penche) * 0.25;
    const l = this.penche * k, sl = Math.sin(l), cl = Math.cos(l), O = mix(V(X, 1.04, this.z - 0.06), V(bassin.x * 0.7, this.y, this.z)); O.y += arc * 0.1;
    const B = new THREE.Matrix4().makeBasis(V(-1, 0, 0), V(0, sl, cl), V(0, cl, -sl)), q = new THREE.Quaternion().setFromRotationMatrix(B).premultiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, -1), bassin.x * 0.9 * k));
    this.os.buste.position.copy(O); this.os.buste.quaternion.copy(q);
    const en = (p: readonly [number, number, number], c: number) => V(-c * p[0], p[1], p[2]).applyQuaternion(q).add(O), cou = V(0, 0, EPAULE[2]).applyQuaternion(q).add(O);
    this.os.casque.position.set(cou.x, cou.y + 0.115 + 0.075 * cl, cou.z - 0.02 - 0.085 * sl);
    // Il regarde la route par-dessus l'épaule intérieure au virage, tête un peu redressée.
    this.os.casque.rotation.set(0.04, -roulis * 0.35 * k, roulis * 0.35 * k);
    for (const [n, c] of [["G", -1], ["D", 1]] as const) {
      const ep = en(EPAULE, c), ha = en(HANCHE, c), taille = V(bassin.x + c * 0.165, bassin.y + 0.13 * Math.cos(L) + 0.02, bassin.z - 0.13 * Math.sin(L) + 0.02), main = mix(V(X + c * 0.25, 0.95, this.z - 0.1), taille);
      const coude = pli(ep, main, MEMBRES.bras, MEMBRES.avant, V(c * 0.9, -0.45, 0.35));
      tendre(this.os["bras" + n], ep, coude, MEMBRES.bras); tendre(this.os["avant" + n], coude, main, MEMBRES.avant);
      this.os["coude" + n].position.copy(coude); this.os["main" + n].position.copy(main); this.os["main" + n].rotation.set(0, 0, 0);
      const pied = mix(V(X + c * 0.11, 0.06, this.z - 0.06), V(c * this.pied[0], this.pied[1], this.pied[2]));
      // La jambe droite passe par-dessus la selle, l'autre la suit au repose-pieds.
      if (c > 0) { pied.y += arc * 0.62; pied.z += arc * 0.3; }
      const cheville = pied.clone().add(V(0, 0.045, 0.05)), genou = pli(ha, cheville, MEMBRES.cuisse, MEMBRES.tibia, V(c * 0.42 * k, 0.2, -1));
      tendre(this.os["cuisse" + n], ha, genou, MEMBRES.cuisse); tendre(this.os["tibia" + n], genou, cheville, MEMBRES.tibia);
      this.os["genou" + n].position.copy(genou); this.os["botte" + n].position.copy(pied).add(V(0, 0, -0.04)); this.os["botte" + n].rotation.x = -0.1 * k;
    }
  }
}
