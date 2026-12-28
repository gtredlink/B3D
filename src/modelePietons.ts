import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { toon } from "./formes.ts";
import type { Pieton } from "./pietons.ts";

/** Passants dessinés par pièces instanciées : une vingtaine d'appels de dessin pour toute la foule. Cotes pour 1,75 m, avant = −z. */
const HANCHE = 0.9, CUISSE = 0.42, TIBIA = 0.4, PIED = 0.08, EPAULE = 1.41, BRAS = 0.28;

const profil = (pts: [number, number][], n = 12) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
/** Membre fuselé aux bouts arrondis, articulé en haut, pendant vers −y. */
const membre = (r0: number, r1: number, L: number) => profil([[0.001, -L - r1 * 0.7], [r1 * 0.75, -L - r1 * 0.35], [r1, -L], [r0 * 1.02, -L * 0.35], [r0, 0], [r0 * 0.7, r0 * 0.6], [0.001, r0 * 0.85]], 9);
const boule = (rx: number, ry: number, rz: number, x = 0, y = 0, z = 0, w = 10, h = 8, ...reste: number[]) => new THREE.SphereGeometry(1, w, h, ...reste).scale(rx, ry, rz).translate(x, y, z);
/** Fusion avec teinte propre : 1 = couleur de l'instance, 0 = noir. */
function unir(...p: [THREE.BufferGeometry, number][]) {
  const g = mergeGeometries(p.map(([o, t]) => { const n = o.getAttribute("position").count; o.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 3).fill(t), 3)); return o; }))!;
  p.forEach(([o]) => o.dispose()); return g;
}

const GEOS = {
  tete: () => unir([boule(0.078, 0.112, 0.092, 0, 1.615, 0, 12, 9), 1], [boule(0.052, 0.05, 0.05, 0, 1.55, -0.032), 1], [profil([[0.05, 1.42], [0.046, 1.5], [0.05, 1.55]]), 0.94],
    [boule(0.012, 0.02, 0.018, 0, 1.6, -0.094, 6, 5), 0.95], [boule(0.011, 0.008, 0.006, -0.031, 1.63, -0.084, 6, 5), 0.06], [boule(0.011, 0.008, 0.006, 0.031, 1.63, -0.084, 6, 5), 0.06],
    [boule(0.024, 0.005, 0.006, 0, 1.562, -0.082, 6, 4), 0.55], [boule(0.012, 0.024, 0.015, -0.079, 1.61, 0.005, 6, 5), 0.95], [boule(0.012, 0.024, 0.015, 0.079, 1.61, 0.005, 6, 5), 0.95]),
  court: () => unir([boule(0.087, 0.107, 0.1, 0, 1.633, 0.011, 12, 7, 0, 6.2832, 0, 1.45).rotateX(0), 1], [boule(0.08, 0.08, 0.062, 0, 1.625, 0.045), 0.95]),
  long: () => unir([boule(0.09, 0.11, 0.102, 0, 1.632, 0.011, 12, 7, 0, 6.2832, 0, 1.42), 1], [boule(0.092, 0.17, 0.06, 0, 1.535, 0.055), 0.95]),
  chignon: () => unir([boule(0.087, 0.107, 0.1, 0, 1.633, 0.011, 12, 7, 0, 6.2832, 0, 1.45), 1], [boule(0.08, 0.075, 0.06, 0, 1.63, 0.045), 0.95], [boule(0.045, 0.045, 0.045, 0, 1.7, 0.1), 1]),
  casquette: () => unir([boule(0.092, 0.098, 0.104, 0, 1.655, 0.004, 16, 8, 0, 6.2832, 0, 1.57), 1], [boule(0.07, 0.009, 0.075, 0, 1.66, -0.115, 12, 6), 0.8]),
  busteH: () => unir([profil([[0.166, 0.84], [0.166, 0.88], [0.162, 0.96], [0.157, 1.06], [0.175, 1.22], [0.192, 1.33], [0.178, 1.395], [0.12, 1.44], [0.052, 1.475], [0.001, 1.475]], 16).scale(1, 1, 0.7), 1]),
  busteF: () => unir([profil([[0.168, 0.84], [0.168, 0.88], [0.156, 0.96], [0.124, 1.08], [0.142, 1.21], [0.161, 1.32], [0.15, 1.39], [0.098, 1.435], [0.048, 1.475], [0.001, 1.475]], 16).scale(1, 1, 0.72), 1], [boule(0.12, 0.1, 0.05, 0, 1.255, -0.058, 16, 12), 1]),
  // Veste ouverte : pans séparés devant, sur le haut.
  veste: () => unir([new THREE.LatheGeometry([[0.186, 0.8], [0.178, 0.95], [0.172, 1.08], [0.192, 1.24], [0.203, 1.35], [0.176, 1.42], [0.095, 1.47]].map(([r, y]) => new THREE.Vector2(r, y)), 18, Math.PI + 0.3, 6.2832 - 0.6).scale(1, 1, 0.76), 1]),
  bassin: () => unir([boule(0.15, 0.1, 0.1, 0, 0.9, 0), 1]),
  jupe: () => unir([profil([[0.262, 0.52], [0.258, 0.54], [0.222, 0.74], [0.184, 0.93], [0.172, 0.985], [0.1, 0.995]], 18).scale(1, 1, 0.98), 1]),
  cuisse: () => unir([membre(0.082, 0.058, CUISSE), 1]),
  tibia: () => unir([membre(0.056, 0.04, TIBIA), 1]),
  soulier: () => unir([boule(0.046, 0.042, 0.075, 0, -TIBIA - 0.034, -0.012, 10, 7), 1], [boule(0.045, 0.032, 0.075, 0, -TIBIA - 0.045, -0.085, 10, 7), 1], [new THREE.BoxGeometry(0.078, 0.018, 0.21).translate(0, -TIBIA - 0.071, -0.05), 0.55]),
  bras: () => unir([membre(0.056, 0.041, BRAS), 1]),
  avant: () => unir([membre(0.038, 0.028, 0.23), 1]),
  main: () => unir([boule(0.027, 0.05, 0.036, 0, -0.3, -0.004, 9, 7), 1]),
  dos: () => unir([boule(0.13, 0.19, 0.08, 0, 1.2, 0.155), 1], [boule(0.095, 0.085, 0.04, 0, 1.12, 0.22), 0.8]),
  cabas: () => unir([new THREE.BoxGeometry(0.07, 0.2, 0.26).translate(0, -0.52, 0), 1], [new THREE.TorusGeometry(0.075, 0.008, 5, 12, Math.PI).rotateY(Math.PI / 2).translate(0, -0.42, 0), 0.7]),
  telephone: () => unir([new THREE.BoxGeometry(0.07, 0.014, 0.14).translate(0, -0.33, -0.02), 1]),
};
type Piece = keyof typeof GEOS;
const DOUBLES = new Set<Piece>(["cuisse", "tibia", "soulier", "bras", "avant", "main"]);

export class ModelePietons {
  readonly racine = new THREE.Group();
  private pieces = {} as Record<Piece, THREE.InstancedMesh>;
  private mat = toon({ vertexColors: true, roughness: 0.82, metalness: 0 });
  private matTissu = toon({ vertexColors: true, roughness: 0.82, metalness: 0, side: THREE.DoubleSide });
  private c = new THREE.Color(); private corps = new THREE.Matrix4(); private a = new THREE.Matrix4(); private b = new THREE.Matrix4(); private o = new THREE.Object3D();

  constructor(max = 80) {
    for (const nom of Object.keys(GEOS) as Piece[]) {
      const m = new THREE.InstancedMesh(GEOS[nom](), nom === "veste" || nom === "jupe" ? this.matTissu : this.mat, max * (DOUBLES.has(nom) ? 2 : 1));
      m.setColorAt(0, this.c); m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = nom !== "telephone" && nom !== "main"; m.receiveShadow = true;
      this.pieces[nom] = m; this.racine.add(m);
    }
  }
  private mettre(nom: Piece, m: THREE.Matrix4, teinte: number) {
    const p = this.pieces[nom]; if (p.count >= p.instanceMatrix.count) return;
    p.setMatrixAt(p.count, m); p.setColorAt(p.count++, this.c.setHex(teinte));
  }
  /** Articulation : pièce posée en (x, y, z) du parent, tournée de `rx` (vers l'avant) et `rz`. */
  private articuler(parent: THREE.Matrix4, sortie: THREE.Matrix4, x: number, y: number, z: number, rx: number, rz = 0) {
    this.o.position.set(x, y, z); this.o.rotation.set(rx, 0, rz); this.o.updateMatrix(); return sortie.multiplyMatrices(parent, this.o.matrix);
  }

  suivre(gens: readonly Pieton[], temps: number) {
    for (const p of Object.values(this.pieces)) p.count = 0;
    for (const p of gens) if (p.actif) this.dessiner(p, temps);
    for (const p of Object.values(this.pieces)) { p.visible = p.count > 0; if (p.visible) { p.instanceMatrix.needsUpdate = true; p.instanceColor!.needsUpdate = true; } }
  }

  private dessiner(p: Pieton, temps: number) {
    const t = p.tenue, court = p.vit > 2.4, brut = Math.min(1, p.vit / 1.2) * (court ? 1.7 : 1), ample = brut * (court ? 1 : 0.86 + 0.28 * p.vif), e = t.taille / 1.75, jupe = t.jambes === "jupe" || t.jambes === "robe";
    const jambe = (c: number) => { const f = p.phase + (c > 0 ? 0 : Math.PI), h = 0.4 * Math.sin(f) * ample * (jupe && !court ? 0.75 : 1); return { h: h + (court ? 0.12 : 0.03), g: -(0.07 + Math.max(0, Math.cos(f)) * (court ? 0.95 : 0.72) * Math.min(1, ample)) }; };
    const J = [jambe(-1), jambe(1)], appui = Math.max(...J.map(({ h, g }) => CUISSE * Math.cos(h) + TIBIA * Math.cos(h + g))) + PIED;
    this.o.position.set(p.x, p.y + (appui - HANCHE) * e, p.z); 
    // Debout, le poids passe d'une jambe à l'autre ; en marche, le corps balance et les épaules contrent le bassin.
    const repos = 1 - Math.min(1, p.vit), pas = Math.sin(p.phase) * brut, berce = 0.022 * Math.sin(p.tic * (0.42 + 0.25 * p.vif) + p.decale) * repos + 0.018 * pas; this.o.rotation.set(0, -p.cap - 0.05 * pas, berce); this.o.scale.set(e * t.carrure, e, e * t.carrure); this.o.updateMatrix(); this.corps.copy(this.o.matrix); this.o.scale.set(1, 1, 1);
    const M = this.corps, dessus = t.veste ? t.teinteSac : t.haut;
    // Le bassin garde l'aplomb, le buste penche quand on court.
    this.mettre("bassin", M, jupe ? (t.jambes === "robe" ? t.haut : t.bas) : t.bas);
    if (jupe) this.mettre("jupe", M, t.jambes === "robe" ? t.haut : t.bas);
    [-1, 1].forEach((c, i) => {
      const A = this.articuler(M, this.a, c * 0.082, HANCHE, 0, J[i].h), nu = jupe || t.jambes === "short";
      this.mettre("cuisse", A, jupe ? t.peau : t.bas);
      const B = this.articuler(A, this.b, 0, -CUISSE, 0, J[i].g); this.mettre("tibia", B, nu ? t.peau : t.bas); this.mettre("soulier", B, t.chaussures);
    });
    const penche = court ? 0.16 : 0; if (penche) { this.articuler(M, this.b, 0, HANCHE, 0, -penche); this.o.position.set(0, -HANCHE, 0); this.o.rotation.set(0, 0, 0); this.o.updateMatrix(); M.copy(this.b).multiply(this.o.matrix); }
    this.o.position.set(0, 0, 0); this.o.rotation.set(0, 0.11 * pas, 0); this.o.updateMatrix(); M.multiply(this.o.matrix);
    this.mettre(t.femme ? "busteF" : "busteH", M, t.haut); if (t.veste) this.mettre("veste", M, dessus);
    const auTel = p.pose === "telephone" || p.geste === "telephone", parle = p.pose === "discute" && Math.sin(p.tic * 0.31 + (p.sens > 0 ? 0 : Math.PI)) > 0;
    // Tête tournée vers ce qu'on regarde, baissée sur le téléphone, qui acquiesce en écoutant.
    const R = this.o.rotation.set(auTel ? -0.42 : p.pose === "discute" && !parle ? -0.05 - 0.05 * Math.max(0, Math.sin(p.tic * 2.3)) : 0, -(p.pose === "discute" ? p.tete * 0.35 : p.tete) - 0.06 * pas, 0, "YXZ"); this.o.position.set(0, -1.5, 0).applyEuler(R); this.o.position.y += 1.5; this.o.updateMatrix(); const T = this.b.multiplyMatrices(M, this.o.matrix); this.o.rotation.order = "XYZ";
    this.mettre("tete", T, t.peau); if (t.coiffure !== "chauve") this.mettre(t.coiffure, T, t.coiffure === "casquette" ? t.teinteSac : t.cheveux);
    if (t.coiffure === "casquette" && t.femme) this.mettre("long", T, t.cheveux);
    if (t.sac === "dos") this.mettre("dos", M, t.teinteSac);
    const xE = t.femme ? 0.15 : 0.178;
    [-1, 1].forEach((c, i) => {
      let h = -J[i].h * (court ? 0.75 : 0.45 + 0.5 * p.vif), g = court ? 1.45 : 0.18 + 0.1 * p.vif + 0.12 * ample, ecart = c * 0.09;
      if (auTel && c > 0) { h = 0.45; g = 1.35; ecart = -0.1; }
      if (p.pose === "discute" && (c > 0) === (p.sens > 0)) { const vie = parle ? 1 : 0.12; h = 0.12 + 0.13 * vie + 0.18 * vie * Math.sin(p.tic * 1.7 + p.decale); g = 0.45 + 0.55 * vie + 0.35 * vie * Math.sin(p.tic * 2.6 + p.decale); }
      if (p.pose === "hele" && c > 0) { h = 2.75 + 0.12 * Math.sin(temps * 3.2 + p.s); g = 0.25 + 0.2 * Math.sin(temps * 3.2 + p.s); ecart = 0.2; }
      const porte = t.sac === "main" && c < 0 && p.pose !== "discute"; if (porte) { h *= 0.3; g = 0.1; ecart = c * 0.13; }
      const A = this.articuler(M, this.a, c * xE, EPAULE - 0.035, 0, h, ecart); this.mettre("bras", A, dessus);
      const B = this.articuler(A, this.b, 0, -BRAS, 0, g); this.mettre("avant", B, t.manches === "longues" ? dessus : t.peau); this.mettre("main", B, t.peau);
      if (porte) this.mettre("cabas", B, t.teinteSac);
      if (auTel && c > 0) this.mettre("telephone", B, 0x15171c);
    });
  }
  dispose() { for (const p of Object.values(this.pieces)) { p.geometry.dispose(); p.dispose(); } this.mat.dispose(); this.matTissu.dispose(); }
}
