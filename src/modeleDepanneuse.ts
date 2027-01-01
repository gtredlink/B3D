// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Dépanneuse à plateau et triangle de signalisation des secours réels : livrée générique, plateau qui glisse et s'incline. */
import { geoStop } from "./feuxStop.ts";
import * as THREE from "three";
import { geometries } from "./autoCaisse.ts";
import { M, Soupe } from "./autoCoque.ts";
import { CLIGNO_ALLUME, CLIGNO_ETEINT, FEU, OPAQUE, centres, PHARE, STOP, STOP_HALO, VERRE } from "./autoMatieres.ts";
import { geoRoue } from "./autoRoues.ts";
import { Gyrophares } from "./gyrophares.ts";
import { cabinePorteur, outils } from "./modeleUtilitaire.ts";
import { creerOmbreUsager } from "./ombres.ts";
import { berceau, CAMION, signaux } from "./secoursReels.ts";

const ORANGE = 0xe8862a, BLANC = 0xe9ebee, BRUT = 0x1b1d21, NOIR = 0x0c0e11, ALU = 0xaab1b8, ROUGE = 0xc4161c;
/** Longueur du plateau, m. */
const LONG = 6.3;

function chassis() {
  const so = new Soupe(), { L, l, h } = CAMION, { boite, tube } = outils(so), q = cabinePorteur(so, { L, l, h }, ORANGE), { D, w, r, ar, zc } = q;
  // Longerons, essieu, coffres à outils, treuil derrière la cabine, arceau et rampe.
  for (const s of [-1, 1]) {
    boite(0.1, 0.2, ar + 1.9, s * 0.42, 0.74, (ar - 1.9) / 2, M.PLASTIQUE, BRUT); boite(0.1, 0.16, 0.7, s * 0.42, 0.5, ar + 0.2, M.PLASTIQUE, BRUT); tube(r - 0.005, 0.22, s * (w - 0.5), r, ar, M.PLASTIQUE, 0x141518, "x", 24);
    boite(0.42, 0.5, 1.5, s * (w - 0.24), 0.62, -0.7, M.LAQUE, BLANC); boite(0.012, 0.42, 1.38, s * (w - 0.025), 0.62, -0.7, M.LAQUE, ORANGE); boite(0.02, 0.035, 0.2, s * (w - 0.015), 0.76, -0.7, M.ALU, ALU);
    boite(0.08, 1.35, 0.08, s * (w - 0.16), 1.72, zc + 0.12, M.ALU, ALU);
    boite(0.34, 0.3, 0.02, s * (w - 0.3), 0.46, ar + r + 0.1, M.PLASTIQUE, NOIR);
  }
  tube(0.055, l - 0.5, 0, r, ar, M.PLASTIQUE, NOIR); boite(l - 0.3, 0.09, 0.09, 0, 2.38, zc + 0.12, M.ALU, ALU); boite(l - 0.34, 0.06, 0.06, 0, 1.55, zc + 0.12, M.ALU, ALU);
  boite(1.3, 0.1, 0.24, 0, CAMION.h - 0.17, -D + 1.15, M.PLASTIQUE, NOIR);
  return { ...q, geo: geometries(so), arriere: arriere(D, w) };
}
/** Barre anti-encastrement et feux, sous le bout du plateau : elle s'efface vers l'avant et vers le bas quand il descend. */
function arriere(D: number, w: number) {
  const so = new Soupe(), { l } = CAMION, { boite } = outils(so);
  boite(l - 0.3, 0.12, 0.08, 0, 0.5, D - 0.32, M.PLASTIQUE, BRUT);
  for (const s of [-1, 1]) { boite(0.26, 0.13, 0.03, s * (w - 0.34), 0.66, D - 0.26, M.FEU, ROUGE); boite(0.13, 0.13, 0.03, s * (w - 0.14), 0.66, D - 0.26, M.CLIGNO, 0); }
  boite(0.52, 0.11, 0.02, 0, 0.66, D - 0.26, M.PLASTIQUE, 0xf2f2ee);
  return geometries(so);
}
/** Plateau, origine à son bout arrière, dessus à y = 0 et avant vers -z. */
function plateau() {
  const so = new Soupe(), l = CAMION.l, { boite, tube } = outils(so);
  boite(l - 0.06, 0.05, LONG, 0, -0.025, -LONG / 2, M.ALU, 0x7f868d);
  for (let k = 0; k < 15; k++) boite(l - 0.34, 0.012, 0.05, 0, 0.005, -0.3 - k * 0.41, M.ALU, 0x9aa1a8);
  for (const s of [-1, 1]) {
    boite(0.07, 0.15, LONG, s * (l / 2 - 0.035), -0.02, -LONG / 2, M.LAQUE, ORANGE); boite(0.09, 0.16, LONG - 0.4, s * 0.42, -0.13, -LONG / 2, M.PLASTIQUE, BRUT);
    for (let k = 0; k < 4; k++) boite(0.012, 0.05, 0.22, s * (l / 2 + 0.002), -0.02, -0.5 - k * 1.7, M.LAQUE, BLANC);
  }
  boite(l - 0.1, 0.3, 0.06, 0, 0.13, -LONG + 0.03, M.LAQUE, ORANGE); tube(0.12, 0.5, 0, 0.14, -LONG + 0.26, M.PLASTIQUE, BRUT); tube(0.15, 0.03, 0.27, 0.14, -LONG + 0.26, M.ALU, ALU); tube(0.15, 0.03, -0.27, 0.14, -LONG + 0.26, M.ALU, ALU);
  boite(l - 0.1, 0.03, 0.16, 0, -0.02, 0.06, M.ALU, 0x9aa1a8, 0.12);
  return geometries(so).opaque;
}
let fait: ReturnType<typeof chassis> | null = null, pont: THREE.BufferGeometry | null = null;

export class ModeleDepanneuse {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly racine = new THREE.Group(); readonly av: number; readonly ar: number;
  private plateau = new THREE.Group(); private gyros: Gyrophares; private essieux: THREE.Group[]; private feux: THREE.Mesh[] = []; private eclats: THREE.Mesh[] = []; private clignos: (THREE.Mesh | null)[][] = []; private arriere = new THREE.Group();
  private cable: THREE.Mesh;
  constructor() {
    const b = (fait ??= chassis()), g = b.geo, mettre = (geo: THREE.BufferGeometry, m: THREE.Material, ombre = true, sur: THREE.Group = this.racine) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = ombre; sur.add(o); return o; };
    this.av = b.av; this.ar = b.ar; this.racine.add(this.arriere); if (g.verre) mettre(g.verre, VERRE, false).renderOrder = 2; if (g.phare) mettre(g.phare, PHARE, false);
    for (const [q, sur] of [[g, this.racine], [b.arriere, this.arriere]] as const) { mettre(q.opaque, OPAQUE, true, sur); if (q.feu) { this.feux.push(mettre(q.feu, FEU, false, sur)); const e = mettre(geoStop(centres(q.feu, 0.04)), STOP_HALO, false, sur); e.visible = false; this.eclats.push(e); } this.clignos.push(q.clignos.map((c) => (c ? mettre(c, CLIGNO_ETEINT, false, sur) : null))); }
    mettre((pont ??= plateau()), OPAQUE, true, this.plateau); this.racine.add(this.plateau);
    this.cable = mettre(new THREE.CylinderGeometry(0.012, 0.012, 1, 5).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshStandardMaterial({ color: 0x3b3f44, roughness: 0.5, metalness: 0.6 }), false, this.plateau); this.cable.position.set(0, 0.16, -LONG + 0.3); this.cable.visible = false;
    const roue = geoRoue(b.r, 0.26, "tole", 0xc9ced3, 0.5);
    this.essieux = [b.av, b.ar].map((z) => { const e = new THREE.Group(); e.position.set(0, b.r, z); for (const s of [-1, 1]) { const m = new THREE.Mesh(roue, OPAQUE); m.position.x = s * (b.w - 0.17); m.scale.x = s; m.castShadow = m.receiveShadow = true; e.add(m); } this.racine.add(e); return e; });
    this.gyros = new Gyrophares([{ x: -0.48, y: CAMION.h - 0.12, z: -b.D + 1.15, l: 0.1 }, { x: 0.48, y: CAMION.h - 0.12, z: -b.D + 1.15, l: 0.1 }], signaux("depanneuse", true, 0).feux === "orange"); this.racine.add(this.gyros.racine);
    if (typeof document !== "undefined") this.racine.add(creerOmbreUsager(CAMION.l * 1.15, CAMION.L * 1.06));
    this.racine.rotation.order = "YXZ";
  }
  /** `p` : plateau de 0 (à plat) à 1 (posé au sol). `cable` : longueur tendue, m. */
  poserPlateau(p: number, cable = 0) { const b = berceau(p); this.plateau.position.set(0, b.y, b.z); this.plateau.rotation.x = b.pente; this.arriere.position.set(0, -0.22 * p, -0.35 * p); this.cable.visible = cable > 0.2; this.cable.scale.z = Math.max(0.01, cable); }
  rouler(tour: number, braquage: number) { this.essieux.forEach((e, i) => { e.rotation.y = i ? 0 : -braquage; for (const r of e.children) r.rotation.x = -tour; }); }
  image(t: number, nuit: number, freine: boolean, cligno: number) {
    this.gyros.suivre(true, t, nuit); for (const f of this.feux) f.material = freine ? STOP : FEU; for (const e of this.eclats) e.visible = freine;
    const on = t % 0.7 < 0.38; for (const q of this.clignos) q.forEach((c, i) => { if (c) c.material = on && (cligno === 2 || cligno === (i ? 1 : -1)) ? CLIGNO_ALLUME : CLIGNO_ETEINT; });
  }
}

/** Triangle de présignalisation : trois bandes rouges réfléchissantes sur un pied. */
export function creerTriangle(): THREE.Group {
  const g = new THREE.Group(), rouge = new THREE.MeshStandardMaterial({ color: 0xe02318, emissive: 0xb01408, emissiveIntensity: 0.7, roughness: 0.35, side: THREE.DoubleSide }), gris = new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.7 });
  const c = 0.5, forme = (k: number) => [0, 1, 2].map((i) => { const a = Math.PI / 2 + (i * 2 * Math.PI) / 3; return new THREE.Vector2((Math.cos(a) * c * k) / Math.sqrt(3), (Math.sin(a) * c * k) / Math.sqrt(3)); });
  const f = new THREE.Shape(forme(1)); f.holes.push(new THREE.Path(forme(0.62).reverse())); const t = new THREE.Mesh(new THREE.ShapeGeometry(f), rouge); t.position.y = 0.2; t.castShadow = true; g.add(t);
  for (const r of [0.5, -0.5]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.015, 0.025), gris); p.position.y = 0.03; p.rotation.y = r; g.add(p); }
  return g;
}
