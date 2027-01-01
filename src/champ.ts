// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Ce que la caméra peut voir, vu de dessus : le secteur du sol balayé par l'image, quelle que soit l'altitude.
 * Sert à ne pas poser ni habiller ce qui est hors champ. Jamais à changer un comportement : seulement ce qui est dessiné.
 */
import * as THREE from "three";

export class Champ {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  /** Autour du joueur, tout reste posé : ombres portées et rétroviseurs montrent aussi ce qui est derrière (m). */
  pres = 40;
  private x = 0; private z = 0; private jx = 0; private jz = 0; private large = true;
  private n = new Float64Array(6); private d = new THREE.Vector3();

  /** À appeler une fois la caméra placée. `jx`, `jz` : joueur. */
  regler(cam: THREE.PerspectiveCamera, jx: number, jz: number) {
    const M = cam.matrixWorld.elements; this.x = M[12]; this.z = M[14]; this.jx = jx; this.jz = jz;
    let ax = -M[8], az = -M[10]; const l = Math.hypot(ax, az); this.large = l < 0.3; if (this.large) return; ax /= l; az /= l;
    // Le secteur est celui des quatre coins de l'image, rabattus sur le sol.
    let g = 0, dr = 0;
    for (let k = 0; k < 4; k++) {
      const d = this.d.set(k & 1 ? 1 : -1, k & 2 ? 1 : -1, 0.5).applyMatrix4(cam.projectionMatrixInverse).transformDirection(cam.matrixWorld), av = d.x * ax + d.z * az, la = d.z * ax - d.x * az;
      if (av < 0.12) { this.large = true; return; } // regard plongeant : tout peut être vu
      g = Math.min(g, la / av); dr = Math.max(dr, la / av);
    }
    // Normales tournées vers le dehors : bord droit, bord gauche, arrière. La droite de (ax, az) est (−az, ax).
    const c = Math.hypot(1, dr), e = Math.hypot(1, g), n = this.n;
    n[0] = (-az - ax * dr) / c; n[1] = (ax - az * dr) / c; n[2] = (az + ax * g) / e; n[3] = (-ax + az * g) / e; n[4] = -ax; n[5] = -az;
  }
  /** Vrai si un objet de rayon `r` au point donné peut être à l'image, ou tout près du joueur. */
  voit(x: number, z: number, r: number, pres = this.pres): boolean {
    if (this.large) return true;
    const jx = x - this.jx, jz = z - this.jz, p = pres + r; if (jx * jx + jz * jz < p * p) return true;
    const dx = x - this.x, dz = z - this.z, n = this.n;
    return dx * n[0] + dz * n[1] < r && dx * n[2] + dz * n[3] < r && dx * n[4] + dz * n[5] < r;
  }
}
