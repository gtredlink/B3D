// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Véhicules des secours réels autres que la dépanneuse : police, ambulance et pompiers repris de leur fiche, camion de voirie et fourgon de patrouille d'autoroute. Livrées génériques. */
import * as THREE from "three";
import { geometries } from "./autoCaisse.ts";
import { M, Soupe } from "./autoCoque.ts";
import { Gyrophares } from "./gyrophares.ts";
import { ModeleOrange } from "./modeleDepanneuse.ts";
import { ModelePolice } from "./modelePolice.ts";
import { cabinePorteur, construireUtilitaire, outils } from "./modeleUtilitaire.ts";
import { ModeleUsager } from "./modeleVoiture.ts";
import { COTES, type Service } from "./secoursReels.ts";
import type { Commande } from "./usine.ts";
import { ficheSecours } from "./flotteSecours.ts";

/** Ce que `VueSecours` demande à un véhicule. `cligno` : −1, 0, 1, ou 2 pour les deux côtés. */
export interface ModeleEngin { readonly racine: THREE.Group; readonly av: number; readonly ar: number; readonly rayon: number; rouler(tour: number, braquage: number): void; image(t: number, nuit: number, freine: boolean, cligno: number): void; /** À l'arrêt pour protéger : panneau à flèche levé, brosses au sol. */ travailler?(oui: boolean, t: number): void }

const ORANGE = 0xe8862a, JAUNE = 0xf2b41c, BLANC = 0xe9ebee, NOIR = 0x0c0e11, BRUT = 0x1b1d21, ALU = 0xaab1b8, ROUGE = 0xc4161c;

/** Véhicule du catalogue, feux bleus en marche. */
class ModeleBleu implements ModeleEngin {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  readonly racine = new THREE.Group(); readonly av: number; readonly ar: number; readonly rayon: number; private modele: ModeleUsager; private feux: (t: number, nuit: number) => void;
  constructor(m: ModeleUsager, feux: (t: number, nuit: number) => void, decal = 0) {
    this.modele = m; this.feux = feux; this.av = m.av - decal; this.ar = m.ar - decal; this.rayon = m.rayonRoue; m.racine.position.z = -decal; this.racine.add(m.racine); this.racine.rotation.order = "YXZ";
  }
  rouler(tour: number, braquage: number) { this.modele.tourner(tour, braquage); }
  image(t: number, nuit: number, freine: boolean, cligno: number) { this.feux(t, nuit); this.modele.freiner(freine); this.modele.clignoter(t % 0.7 < 0.38 ? cligno : 0); }
}

/** Camion de voirie : cabine de porteur, cuve à eau, brosses sous le châssis et bandes obliques à l'arrière. */
function voirie() {
  const so = new Soupe(), { L, l } = COTES.voirie, { boite, tube } = outils(so), q = cabinePorteur(so, { L, l, h: 2.6 }, ORANGE), { D, w, r, ar, zc } = q, b0 = zc + 0.12, b1 = D - 0.1, zm = (b0 + b1) / 2, lg = b1 - b0;
  for (const s of [-1, 1]) {
    boite(0.1, 0.2, lg + 0.3, s * 0.42, 0.74, zm, M.PLASTIQUE, BRUT); tube(r - 0.005, 0.22, s * (w - 0.5), r, ar, M.PLASTIQUE, 0x141518, "x", 24);
    boite(0.012, 0.16, lg - 0.3, s * (w - 0.085), 1.3, zm, M.LAQUE, BLANC); boite(0.3, 0.3, 0.02, s * (w - 0.3), 0.46, ar + r + 0.1, M.PLASTIQUE, NOIR);
    boite(0.26, 0.13, 0.03, s * (w - 0.34), 0.78, D - 0.05, M.FEU, ROUGE); boite(0.13, 0.13, 0.03, s * (w - 0.14), 0.78, D - 0.05, M.CLIGNO, 0);
    // Bandes obliques rouges et blanches au dos.
    for (let k = 0; k < 4; k++) boite(0.24, 0.3, 0.012, s * (0.16 + k * 0.25), 1.24, b1 + 0.012, M.LAQUE, k % 2 ? BLANC : ROUGE);
  }
  tube(0.055, l - 0.5, 0, r, ar, M.PLASTIQUE, NOIR); boite(l - 0.18, 0.1, lg, 0, 0.9, zm, M.PLASTIQUE, BRUT);
  // Cuve à pans arrondis et trémie.
  boite(l - 0.18, 0.92, lg, 0, 1.4, zm, M.LAQUE, ORANGE); for (const s of [-1, 1]) tube(0.2, lg, s * (w - 0.29), 1.86, zm, M.LAQUE, ORANGE, "z", 14); boite(l - 0.58, 0.4, lg, 0, 1.86, zm, M.LAQUE, ORANGE);
  boite(0.7, 0.07, 0.7, 0, 2.09, zm, M.ALU, ALU); boite(l - 0.24, 0.12, 0.08, 0, 0.5, D - 0.12, M.PLASTIQUE, BRUT); boite(0.52, 0.11, 0.02, 0, 0.62, D - 0.1, M.PLASTIQUE, 0xf2f2ee);
  boite(1.1, 0.1, 0.24, 0, 2.62, -D + 1.15, M.PLASTIQUE, NOIR);
  return { ...q, geo: geometries(so) };
}
/** Une brosse : disque de poils sous son carter. */
function brosse() {
  const so = new Soupe(); so.geo(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 18), M.PLASTIQUE, BRUT, new THREE.Matrix4().setPosition(0, 0.34, 0));
  for (let k = 0; k < 14; k++) { const a = (k / 14) * 2 * Math.PI; so.geo(new THREE.BoxGeometry(0.1, 0.3, 0.05), M.TISSU, k % 2 ? 0x3a6fb0 : 0x2b5588, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, -a, -0.45)).setPosition(Math.cos(a) * 0.29, 0.18, Math.sin(a) * 0.29)); }
  return geometries(so).opaque;
}
class ModeleVoirie extends ModeleOrange implements ModeleEngin {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private brosses: THREE.Mesh[];
  constructor() {
    const b = voirie(), { L, l } = COTES.voirie, g = brosse(); super(b, [-0.42, 0.42].map((x) => ({ x, y: 2.67, z: -b.D + 1.15, l: 0.1 })), { L, l });
    this.brosses = [-1, 1].map((s) => { const m = this.mettre(g, this.racine.children.find((o): o is THREE.Mesh => o instanceof THREE.Mesh)!.material as THREE.Material); m.position.set(s * (b.w - 0.25), 0.25, 0.25); return m; });
  }
  travailler(oui: boolean, t: number) { this.brosses.forEach((m, i) => { m.position.y = oui ? -0.02 : 0.25; if (oui) m.rotation.y = (i ? -6 : 6) * t; }); }
}

/** Lampes du panneau : une flèche vers la gauche, trois lampes de haut en bas à la pointe, puis la hampe. */
const FLECHE: readonly (readonly [number, number])[] = [[-0.62, 0], [-0.44, 0.17], [-0.44, -0.17], [-0.26, 0.34], [-0.26, -0.34], ...[-0.38, -0.14, 0.1, 0.34, 0.58].map((x) => [x, 0] as const)];
const LAMPE = new THREE.MeshBasicMaterial({ color: 0xffb52e, toneMapped: false }), LAMPE_ETEINTE = new THREE.MeshStandardMaterial({ color: 0x4a3510, roughness: 0.4 });
function patrouille() {
  const so = new Soupe(), { L, l } = COTES.patrouille, h = 2.35, D = L / 2, w = l / 2, { boite } = outils(so), e = construireUtilitaire(so, "fourgon", { L, l, h }, JAUNE);
  for (const s of [-1, 1]) { boite(0.012, 0.16, L - 3.1, s * (w + 0.004), 0.95, 0.75, M.LAQUE, ORANGE); for (let k = 0; k < 4; k++) boite(0.22, 0.34, 0.012, s * (0.13 + k * 0.23), 0.86, D + 0.008, M.LAQUE, k % 2 ? BLANC : ROUGE); }
  boite(1.5, 0.07, 1.5, 0, h + 0.02, 0.9, M.ALU, ALU); return { ...e, w, D, h, geo: geometries(so) };
}
/** Panneau de rabattement, couché sur le toit en route, dressé à l'arrêt. Origine à sa charnière. */
function panneau() {
  const so = new Soupe(), { boite } = outils(so); boite(1.7, 1.1, 0.07, 0, 0.58, 0, M.PLASTIQUE, NOIR);
  for (const y of [0.05, 1.11]) for (let k = 0; k < 8; k++) boite(0.2, 0.07, 0.012, -0.74 + k * 0.211, y, 0.045, M.LAQUE, k % 2 ? BLANC : ROUGE); return geometries(so).opaque;
}
class ModelePatrouille extends ModeleOrange implements ModeleEngin {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private mat = new THREE.Group(); private lampes: THREE.Mesh; private leve = 0; private avant = 0;
  constructor() {
    const b = patrouille(), { L, l } = COTES.patrouille; super(b, [-0.5, 0.5].map((x) => ({ x, y: b.h + 0.01, z: -b.D + 1.9, l: 0.1 })), { L, l }, { l: 0.225, jante: 0xb4bac2, retrait: 0.135 });
    const opaque = (this.racine.children.find((o) => o instanceof THREE.Mesh) as THREE.Mesh).material as THREE.Material, pos: number[] = [], nor: number[] = [];
    for (const [x, y] of FLECHE) for (let k = 0; k < 10; k++) { const a = (k / 10) * 2 * Math.PI, c = ((k + 1) / 10) * 2 * Math.PI; for (const [u, v] of [[0, 0], [Math.cos(a), Math.sin(a)], [Math.cos(c), Math.sin(c)]]) { pos.push(x + u * 0.075, 0.58 + y + v * 0.075, 0.05); nor.push(0, 0, 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    this.mettre(panneau(), opaque, true, this.mat); this.lampes = this.mettre(g, LAMPE_ETEINTE, false, this.mat); this.mat.position.set(0, b.h + 0.06, 1.5); this.racine.add(this.mat); this.travailler(false, 0);
  }
  travailler(oui: boolean, t: number) {
    const dt = Math.min(0.1, Math.max(0, t - this.avant)); this.avant = t; this.leve = Math.min(1, Math.max(0, this.leve + (oui ? dt : -dt) / 1.5)); this.mat.rotation.x = -(1 - this.leve) * (Math.PI / 2); this.lampes.material = oui && this.leve > 0.9 && t % 1.1 < 0.65 ? LAMPE : LAMPE_ETEINTE;
  }
}

/** Véhicule par défaut d'un service, quand l'intervention n'en a pas choisi. */
const DEFAUT = { police: "police_suv", ambulance: "ambulance", pompiers: "fpt" } as const;
/** Pièces à demander d'abord au second fil : construites ici, elles coûteraient une saccade. */
export const commandeEngin = (q: Service, id?: string): Commande | null => (q === "police" || q === "ambulance" || q === "pompiers" ? { genre: "expo", id: id ?? DEFAUT[q] } : null);
export function creerEngin(q: Exclude<Service, "depanneuse">, id?: string): ModeleEngin {
  if (q === "voirie") return new ModeleVoirie(); if (q === "patrouille") return new ModelePatrouille(); const f = ficheSecours(id ?? DEFAUT[q])!;
  if (q === "police") { const p = new ModelePolice(f); return new ModeleBleu(p.modele, (t, nuit) => p.image(true, t, nuit)); }
  const m = new ModeleUsager(0, 0, f), g = new Gyrophares(m.gyros); m.racine.add(g.racine); return new ModeleBleu(m, (t, nuit) => g.suivre(true, t, nuit), m.milieu);
}
/** Cône de chantier, d'un seul maillage pour tous : la foule de cônes ne coûte qu'un dessin. */
export function creerCones(nombre: number): THREE.InstancedMesh {
  const so = new Soupe(), { boite } = outils(so); boite(0.36, 0.035, 0.36, 0, 0.018, 0, M.PLASTIQUE, 0x24262a);
  for (const [y0, y1, c] of [[0.03, 0.28, 0xf0641c], [0.28, 0.42, BLANC], [0.42, 0.54, 0xf0641c], [0.54, 0.62, BLANC], [0.62, 0.72, 0xf0641c]] as const) { const r = (y: number) => 0.15 - 0.165 * y; so.geo(new THREE.CylinderGeometry(r(y1), r(y0), y1 - y0, 12, 1, y1 < 0.7), M.LAQUE, c, new THREE.Matrix4().setPosition(0, (y0 + y1) / 2, 0)); }
  const m = new THREE.InstancedMesh(geometries(so).opaque, conique, nombre); m.castShadow = true; m.receiveShadow = true; m.count = 0; m.frustumCulled = false; return m;
}
const conique = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
