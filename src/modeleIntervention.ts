// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Scène d'une intervention : véhicules accidentés, flammes, fumée, jet d'eau, cônes et borne incendie.
 * Flammes, fumée et gouttes sont trois maillages instanciés de quelques triangles par élément, sans lumière dynamique ni texture : trois appels de rendu en tout.
 */
import * as THREE from "three";
import { Atelier } from "./formes.ts";
import type { Foyer, Lance } from "./incendie.ts";
import type { Epave, Intervention } from "./interventions.ts";
import { creerUsager } from "./modeleVoiture.ts";
import { TYPES } from "./trafic.ts";

export const MAX_FOYERS = 14, LANGUES_FEU = 3, BOUFFEES = 5, GOUTTES = 46;
/** Index dans le parc de la circulation de la silhouette voulue. */
export const typeEpave = (modele: string) => {
  const quatre = TYPES.map((t, i) => ({ t, i })).filter(({ t }) => !t.deux), l = quatre.filter(({ t }) => t.modele === modele);
  // Silhouette absente du parc du moment : la première voiture ordinaire fait l'affaire.
  return (l.find(({ t }) => !t.fiche) ?? l[0] ?? quatre[0]).i;
};
export const gabaritEpave = (e: Epave) => { const g = TYPES[typeEpave(e.modele)]; return { dl: g.l / 2, dL: g.L / 2, nom: g.nom }; };

/** Langue de feu à six pans, base jaune et pointe rouge, haute de 1. */
function geoFlamme() {
  const g = new THREE.LatheGeometry([[0, 0], [0.3, 0.06], [0.36, 0.26], [0.2, 0.6], [0, 1]].map(([r, y]) => new THREE.Vector2(r, y)), 6), p = g.getAttribute("position"), c = new Float32Array(p.count * 3), bas = new THREE.Color(0xffd45a), mil = new THREE.Color(0xff7a1c), haut = new THREE.Color(0xd8300c), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); t.copy(y < 0.4 ? bas : mil).lerp(y < 0.4 ? mil : haut, y < 0.4 ? y / 0.4 : (y - 0.4) / 0.6).toArray(c, i * 3); }
  g.setAttribute("color", new THREE.BufferAttribute(c, 3)); return g;
}
const instances = (g: THREE.BufferGeometry, m: THREE.Material, n: number, ordre: number) => { const i = new THREE.InstancedMesh(g, m, n); i.count = 0; i.frustumCulled = false; i.visible = false; i.renderOrder = ordre; i.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return i; };
const bruit = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

export class ModeleIntervention {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly racine = new THREE.Group();
  private flammes = instances(geoFlamme(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.92, toneMapped: false, depthWrite: false }), MAX_FOYERS * LANGUES_FEU, 3);
  private fumee = instances(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: 0x55534f, transparent: true, opacity: 0.34, depthWrite: false }), MAX_FOYERS * BOUFFEES, 2);
  private eau = instances(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xd4ecfb, transparent: true, opacity: 0.6, depthWrite: false }), GOUTTES, 4);
  private decor: THREE.Group | null = null; private cones: THREE.Mesh | null = null; private propres: THREE.BufferGeometry[] = [];
  private o = new THREE.Object3D(); private vent = 0.5;
  constructor() { this.racine.add(this.fumee, this.flammes, this.eau); }

  installer(m: Intervention | null, sol: (x: number, z: number) => number) {
    if (this.decor) { this.racine.remove(this.decor); for (const g of this.propres) g.dispose(); this.propres = []; this.decor = this.cones = null; }
    if (!m) { for (const i of [this.flammes, this.fumee, this.eau]) { i.count = 0; i.visible = false; } return; }
    const d = (this.decor = new THREE.Group());
    for (const e of m.epaves) {
      const u = creerUsager(typeEpave(e.modele), e.teinte); u.racine.position.set(e.x, sol(e.x, e.z), e.z); u.racine.rotation.y = -e.cap; u.casserFeux?.(15); u.freiner?.(false); d.add(u.racine);
    }
    const garder = (a: Atelier) => { const o = a.maillage(); this.propres.push(o.geometry); return o; };
    if (m.borne) {
      // Poteau d'incendie rouge à trois raccords, sur sa dalle.
      const a = new Atelier(), R = 0xc3271f, G = 0xb9bfc4; a.boite([0.6, 0.06, 0.6], [0, 0.03, 0], 0x9a9a96); a.boite([0.26, 0.86, 0.26], [0, 0.46, 0], R); a.boite([0.34, 0.1, 0.34], [0, 0.9, 0], R); a.boite([0.18, 0.12, 0.18], [0, 1, 0], G);
      a.boite([0.5, 0.13, 0.13], [0, 0.6, 0], G); a.boite([0.16, 0.16, 0.2], [0, 0.44, -0.2], G);
      const b = garder(a); b.position.set(m.borne.x, sol(m.borne.x, m.borne.z), m.borne.z); b.rotation.y = -m.borne.cap; d.add(b);
    }
    if (m.genre === "accident") {
      const a = new Atelier(), s = Math.sin(m.lieu.cap), c = Math.cos(m.lieu.cap), y0 = sol(m.lieu.x, m.lieu.z);
      for (const long of [-36, 36]) for (const lat of [-2.6, -0.9, 0.9, 2.6]) {
        const l = long + Math.sign(long) * lat * 0.9, x = c * lat + s * l, z = s * lat - c * l, y = sol(m.lieu.x + x, m.lieu.z + z) - y0;
        a.boite([0.38, 0.04, 0.38], [x, y + 0.02, z], 0x26262a); a.boite([0.24, 0.24, 0.24], [x, y + 0.16, z], 0xf0641e); a.boite([0.17, 0.16, 0.17], [x, y + 0.36, z], 0xf4f1ea); a.boite([0.1, 0.2, 0.1], [x, y + 0.54, z], 0xf0641e);
      }
      this.cones = garder(a); this.cones.position.set(m.lieu.x, y0, m.lieu.z); this.cones.visible = false; d.add(this.cones);
    }
    this.racine.add(d);
  }
  baliser() { if (this.cones) this.cones.visible = true; }

  /** @param buse sortie de la lance dans le monde. */
  suivre(t: number, foyers: readonly Foyer[], lance: Lance | null, buse: THREE.Vector3) {
    const { o } = this; let n = 0, f = 0;
    foyers.slice(0, MAX_FOYERS).forEach((q, i) => {
      // Un foyer éteint fume encore blanc une vingtaine de secondes : on voit où l'on est passé.
      const vif = q.force > 0; if (!vif && q.sec > 20) return;
      if (vif) for (let k = 0; k < LANGUES_FEU; k++) {
        const g = i * 7 + k, bat = 0.75 + 0.25 * Math.sin(t * (7 + bruit(g) * 5) + g * 2.1), h = q.taille * (0.35 + 0.65 * q.force) * bat * (k ? 0.72 : 1), a = g * 2.4, e = k ? q.taille * 0.24 : 0;
        o.position.set(q.x + Math.cos(a) * e, q.y - 0.25, q.z + Math.sin(a) * e); o.rotation.set(Math.sin(t * 3 + g) * 0.12, t * 0.6 + g, Math.cos(t * 2.6 + g) * 0.12); o.scale.set(h * 0.62, h, h * 0.62); o.updateMatrix(); this.flammes.setMatrixAt(n++, o.matrix);
      }
      const force = vif ? 0.45 + 0.55 * q.force : 0.35 * (1 - q.sec / 20);
      for (let k = 0; k < BOUFFEES; k++) {
        const g = i * 13 + k, v = (t * 0.16 + bruit(g)) % 1, r = (0.35 + v * 1.7) * q.taille * 0.5 * force * Math.min(1, v * 6) * Math.min(1, (1 - v) * 4);
        o.position.set(q.x + Math.sin(g) * 0.4 + v * v * 6 * this.vent, q.y + 0.8 + v * 11 * (0.5 + 0.5 * force), q.z + Math.cos(g) * 0.4 + v * v * 3); o.rotation.set(g, t * 0.2 + g, 0); o.scale.setScalar(Math.max(0.001, r)); o.updateMatrix(); this.fumee.setMatrixAt(f++, o.matrix);
      }
    });
    this.poser(this.flammes, n); this.poser(this.fumee, f);
    let e = 0;
    if (lance && lance.jet > 0.03) {
      const { impact: p } = lance, L = Math.hypot(p.x - buse.x, p.z - buse.z), fleche = 0.8 + L * 0.075, jet = GOUTTES - 10;
      for (let k = 0; k < jet; k++) {
        const u = (k / jet + t * 1.9) % 1, w = Math.min(1, u + 0.02), y = (q: number) => buse.y + (p.y - buse.y) * q + fleche * 4 * q * (1 - q), g = (0.05 + 0.2 * u) * (bruit(k) - 0.5) * 2, r = (0.055 + 0.13 * u) * (0.5 + 0.5 * lance.jet);
        o.position.set(buse.x + (p.x - buse.x) * u + g, y(u) + g * 0.5, buse.z + (p.z - buse.z) * u - g); o.rotation.set(0, 0, 0); o.scale.set(r, r, L * 0.022 + r); o.lookAt(buse.x + (p.x - buse.x) * w + g, y(w) + g * 0.5, buse.z + (p.z - buse.z) * w - g); o.updateMatrix(); this.eau.setMatrixAt(e++, o.matrix);
      }
      for (let k = 0; k < 10; k++) { const u = (t * 2.2 + bruit(k + 50)) % 1, a = k * 2.4; o.rotation.set(0, 0, 0); o.position.set(p.x + Math.cos(a) * u * 1.5, p.y + 0.1 + u * (1 - u) * 3.2, p.z + Math.sin(a) * u * 1.5); o.scale.setScalar(0.17 * (1 - u) + 0.02); o.updateMatrix(); this.eau.setMatrixAt(e++, o.matrix); }
    }
    this.poser(this.eau, e);
  }
  private poser(m: THREE.InstancedMesh, n: number) { m.count = n; m.visible = n > 0; if (n) m.instanceMatrix.needsUpdate = true; }
}
