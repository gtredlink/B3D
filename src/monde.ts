// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Décor de la piste d'essai : sol, route, vibreurs, arbres, rails, station, montagnes, ciel. */
import * as THREE from "three";
import { Atelier, place, toon, type P3 } from "./formes.ts";
import type { DecorProcedural } from "./carte/renduMonde.ts";
import { etatCiel, type EtatCiel } from "./heure.ts";
import { centreObstacle, type Obstacle } from "./chocs.ts";
import { SunLight } from "three/addons/lights/SunLight.js";
import { brumeRonde, fondBrume } from "./brume.ts";
import { parTuile, placerOmbreSol, semerOmbresSol } from "./ombres.ts";
import { obstaclesGarage } from "./garage.ts";
import { construireGarage } from "./modeleGarage.ts";
import { construireRelais } from "./modeleRelais.ts";
import { construireStation } from "./modeleStation.ts";
import { ACCOTEMENT, AIRE_GARAGE, AIRE_STATION, capPiste, GARAGE_PISTE, hauteurSol, LARGEUR, PISTE, projeter, RELAIS_PISTE, STATION_PISTE } from "./piste.ts";
import { obstaclesStation } from "./stations.ts";

let graine = 7;
const alea = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };

/** Texture procédurale lisse. */
function texture(t: number, peindre: (x: number, y: number) => number): THREE.DataTexture {
  const d = new Uint8Array(t * t * 4), c = new THREE.Color();
  for (let y = 0; y < t; y++) for (let x = 0; x < t; x++) {
    c.setHex(peindre(x, y), THREE.LinearSRGBColorSpace); // octets écrits tels quels, déclarés sRGB
    d.set([c.r * 255, c.g * 255, c.b * 255, 255], (y * t + x) * 4);
  }
  const x = new THREE.DataTexture(d, t, t);
  x.colorSpace = THREE.SRGBColorSpace; x.wrapS = x.wrapT = THREE.RepeatWrapping;
  x.magFilter = THREE.LinearFilter; x.minFilter = THREE.LinearMipmapLinearFilter; x.generateMipmaps = true; x.anisotropy = 8;
  x.needsUpdate = true;
  return x;
}
const choix = (l: number[]) => l[Math.floor(alea() * l.length)];


/** Demi-angle du cône des phares : large, le dessin projeté fait le reste. */
const OUVERTURE_PHARE = 1.0;
/**
 * Dessin projeté par les phares. Croisement : nappe basse et large, coupée net sous l'horizon, relevée côté droit.
 * Route : la même nappe, plus un pinceau central qui porte loin.
 */
function dessinerFaisceau(route: boolean): THREE.DataTexture {
  const N = 128, d = new Uint8Array(N * N * 4), t = Math.tan(OUVERTURE_PHARE), pas = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const lat = Math.atan((((i + 0.5) / N) * 2 - 1) * t), haut = Math.atan((((j + 0.5) / N) * 2 - 1) * t);
    const coupure = -0.045 + Math.max(0, Math.min(0.05, lat * 0.2));
    const nappe = (1 - pas(coupure - 0.03, coupure + 0.03, haut)) * Math.exp(-((lat / 0.62) ** 2)) * (0.5 + 0.5 * Math.exp(-((haut / 0.16) ** 2)));
    const pinceau = route ? Math.exp(-((lat / 0.24) ** 2) - ((haut - 0.02) / 0.13) ** 2) : 0;
    const v = Math.round(255 * Math.min(1, nappe * (route ? 0.85 : 1) + pinceau * 0.8)), k = (j * N + i) * 4;
    d[k] = d[k + 1] = d[k + 2] = v; d[k + 3] = 255;
  }
  const tex = new THREE.DataTexture(d, N, N); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return tex;
}

/** Distance d'affichage des ombres portées en Ultra, en mètres. */
const PORTEE_OMBRES = 170, AXE_OMBRE = new THREE.Vector3();

brumeRonde();
const COULEUR_MOUILLEE = new THREE.Color(0x8a909c), BRUME = new THREE.Color();

export class Monde {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  scene = new THREE.Scene();
  obstacles: Obstacle[] = [];
  private obstaclesPiste: Obstacle[] = [];
  private grille = new Map<string, Obstacle[]>();
  private grillePiste = new Map<string, Obstacle[]>();
  private groupePiste = new THREE.Group();
  private decorProcedural: DecorProcedural | null = null;
  private soleil = new THREE.DirectionalLight(0xfff0d2, 2.9);
  /** Soleil du mode Ultra : deux cartes d'ombres emboîtées qui suivent le regard, au lieu d'un carré de 28 m autour du véhicule. */
  private soleilLoin: SunLight | null = null;
  private ciel = new THREE.HemisphereLight(0xbcd8ff, 0x7c8a5a, 1.12);
  private dome: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private loin = new THREE.Group();
  private montagnesLoin = new THREE.Group();
  private pluie: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private etat: EtatCiel = etatCiel(10.5);
  /** Couverture du ciel et force de la pluie, de 0 à 1. */
  private sousPluie = 0; private gouttes = 0;
  private matLoin!: THREE.MeshBasicMaterial;
  /** Phares du joueur et lampadaires les plus proches. Présents seulement si la nuit peut tomber. */
  private faisceaux = [dessinerFaisceau(false), dessinerFaisceau(true)];
  /** Feux de route : plus loin, plus large, plus haut. */
  pleinPhare = false;
  private phare = new THREE.SpotLight(0xfff1d0, 0, 130, OUVERTURE_PHARE, 0.25, 0);
  /** Phares de deux autres usagers au plus : ceux qui éclairent le joueur. */
  private autres = [0, 1].map(() => { const l = new THREE.SpotLight(0xfff1d8, 0, 70, 0.42, 0.85, 0.5); l.userData.qui = null; return l; });
  private reverberes = Array.from({ length: 3 }, () => new THREE.PointLight(0xffc27a, 0, 34, 1));
  private prochainTri = 0;
  private pmrem: THREE.PMREMGenerator | null = null; private cibleEnv: THREE.WebGLRenderTarget | null = null; private cleEnv = "";
  private voute: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial> | null = null;
  /** Bitume de la piste d'essai, une fois son décor bâti. */
  private route?: THREE.MeshStandardMaterial;

  constructor() {
    const s = this.scene;
    s.fog = new THREE.Fog(0xc4d9e6, 220, 1500);
    this.soleil.castShadow = true; this.soleil.shadow.mapSize.set(2048, 2048);
    const o = this.soleil.shadow.camera; o.left = o.bottom = -14; o.right = o.top = 14; o.near = 1; o.far = 160;
    parTuile(this.soleil.shadow); this.soleil.shadow.bias = -0.00035; this.soleil.shadow.normalBias = 0.014; this.soleil.shadow.radius = 2.0;
    s.add(this.soleil, this.soleil.target, this.ciel);
    this.dome = this.construireCiel(); this.loin.add(this.dome); this.loin.add(this.montagnesLoin); this.montagnes(); s.add(this.loin);
    this.grainePiste = graine;
    this.pluie = this.construirePluie(); s.add(this.pluie);
    this.obstaclesPiste = this.obstacles;
    this.grillePiste = this.grille;
  }

  private grainePiste: number | null = null;
  /** Décor de la piste d'essai, bâti à la première visite : la plupart des parties se passent sur l'île et n'en ont pas besoin. */
  private batirPiste() {
    if (this.grainePiste === null) return;
    const g = graine; graine = this.grainePiste; this.grainePiste = null; this.obstacles = this.obstaclesPiste;
    this.terrain(); this.construireRoute(); this.arbres(); this.bordures(); this.paddock();
    this.indexerObstacles(this.obstaclesPiste, this.grillePiste);
    this.scene.add(this.groupePiste); graine = g;
    this.route!.color.set(0xffffff).lerp(COULEUR_MOUILLEE, this.sousPluie);
  }

  private indexerObstacles(liste: Obstacle[], grille: Map<string, Obstacle[]>) {
    grille.clear();
    const cell = 12;
    for (const b of liste) {
      const { x, z, demi } = centreObstacle(b);
      const x0 = Math.floor((x - demi) / cell), x1 = Math.floor((x + demi) / cell);
      const z0 = Math.floor((z - demi) / cell), z1 = Math.floor((z + demi) / cell);
      for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
        const c = `${i},${j}`;
        const l = grille.get(c); if (l) l.push(b); else grille.set(c, [b]);
      }
    }
  }

  /** Bascule entre le décor de la piste d'essai et le grand monde procédural. */
  utiliserPiste() {
    this.batirPiste();
    if (this.decorProcedural) {
      this.scene.remove(this.decorProcedural.groupe);
      this.decorProcedural.dispose();
      this.decorProcedural = null;
    }
    this.groupePiste.visible = true;
    this.loin.visible = true;
    this.montagnesLoin.visible = true;
    const f = this.scene.fog as THREE.Fog;
    f.near = 220; f.far = 1500;
    this.obstacles = this.obstaclesPiste;
    this.grille = this.grillePiste;
  }

  utiliserDecorProcedural(decor: DecorProcedural) {
    if (this.decorProcedural) {
      this.scene.remove(this.decorProcedural.groupe);
      this.decorProcedural.dispose();
    }
    this.groupePiste.visible = false;
    this.loin.visible = true;
    this.montagnesLoin.visible = false;
    this.decorProcedural = decor; decor.regler({ brume: this.brume, arbres: this.vueArbres });
    const f = this.scene.fog as THREE.Fog;
    f.near = this.brume / 8; f.far = this.brume;
    this.scene.add(decor.groupe);
  }

  /** Obstacles fixes proches d'un point (sur la piste d'essai). */
  autour = (x: number, z: number): Obstacle[] => {
    const cx = Math.floor(x / 12), cz = Math.floor(z / 12), vus = new Set<Obstacle>(), l: Obstacle[] = [];
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++)
      for (const o of this.grillePiste.get(`${i},${j}`) ?? []) {
        if (vus.has(o)) continue;
        vus.add(o);
        const { x: ox, z: oz, demi } = centreObstacle(o);
        if (Math.hypot(ox - x, oz - z) < demi + 5) l.push(o);
      }
    return l;
  };

  /** Le joueur est dans un tunnel : la pluie ne se voit pas. */
  abri = false;
  /** `ciel` : nuages, brume et lumière ; `gouttes` : pluie qui tombe. Sans effet si rien n'a bougé. */
  mettrePluie(ciel: number, gouttes: number, force = false) {
    const v = ciel, m = (a: number, b: number) => a + (b - a) * v; if (!force && Math.abs(v - this.sousPluie) < 0.004 && Math.abs(gouttes - this.gouttes) < 0.004 && (v > 0 && v < 1 || v === this.sousPluie) && (gouttes > 0 && gouttes < 1 || gouttes === this.gouttes)) return;
    this.sousPluie = v; this.gouttes = gouttes;
    this.pluie.visible = gouttes > 0; this.pluie.geometry.setDrawRange(0, 2 * Math.ceil(900 * gouttes)); this.pluie.material.opacity = 0.3 + 0.25 * gouttes;
    const f = this.scene.fog as THREE.Fog;
    if (this.decorProcedural) { f.near = m(this.brume / 8, Math.min(220, this.brume / 8)); f.far = fondBrume(this.brume, v); }
    else { f.near = m(220, 120); f.far = 1500 * (700 / 1500) ** v; }
    this.route?.color.set(0xffffff).lerp(COULEUR_MOUILLEE, v);
    this.decorProcedural?.mettrePluie(gouttes);
    this.appliquerCiel();
  }

  /** Reflets du ciel sur la peinture, les vitres et les chromes. À appeler une fois, avec le moteur de rendu. */
  preparerReflets(gl: THREE.WebGLRenderer) {
    this.pmrem = new THREE.PMREMGenerator(gl);
    const g = new THREE.SphereGeometry(10, 32, 24);
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(g.getAttribute("position").count * 3), 3));
    this.voute = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, toneMapped: false, fog: false }));
    this.scene.environmentIntensity = 0.45;
    this.majReflets();
  }
  /** Carte graphique revenue après une coupure : les reflets calculés sont perdus, on les refait. */
  refaireReflets(gl: THREE.WebGLRenderer) { this.pmrem = new THREE.PMREMGenerator(gl); this.cleEnv = ""; this.majReflets(); }
  private majReflets() {
    if (!this.pmrem || !this.voute) return;
    const e = this.etat, cle = `${e.nuit.toFixed(1)}|${e.astre.map((v) => v.toFixed(1))}|${Math.round(this.sousPluie * 5)}`;
    if (cle === this.cleEnv) return;
    this.cleEnv = cle;
    const p = this.voute.geometry.getAttribute("position"), c = this.voute.geometry.getAttribute("color") as THREE.BufferAttribute, gris = 0.6 * this.sousPluie, clair = 1 - e.nuit * 0.8;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / 10, y = p.getY(i) / 10, z = p.getZ(i) / 10, t = Math.sqrt(Math.max(0, y));
      // Halo de l'astre assez large pour laisser un reflet net sur un vernis.
      const s = Math.max(0, x * e.astre[0] + y * e.astre[1] + z * e.astre[2]), halo = (s ** 40 * 5 + s ** 6 * 0.35) * (e.intensiteAstre / 2.9) * (1 - gris);
      const val = [0, 1, 2].map((k) => (y < -0.02 ? e.couleurSol[k] * 0.42 * clair : (e.horizon[k] * (1 - t) + e.zenith[k] * t) * (1 - gris) + gris * 0.55 * clair) + halo * e.couleurAstre[k]);
      c.setXYZ(i, val[0], val[1], val[2]);
    }
    c.needsUpdate = true;
    const s = new THREE.Scene(); s.add(this.voute);
    const neuve = this.pmrem.fromScene(s, 0.02, 0.1, 50);
    this.scene.environment = neuve.texture;
    this.cibleEnv?.dispose(); this.cibleEnv = neuve;
  }

  get nuit() { return this.etat.nuit; }
  /** Prépare ou retire les lumières de nuit : leur nombre change les shaders, donc seulement au changement de réglage. */
  private nuitPermise = false; private eclaireurs = true;
  permettreNuit(oui: boolean) {
    this.nuitPermise = oui;
    const l = [this.phare, this.phare.target, ...this.reverberes], a = this.autres.flatMap((q) => [q, q.target]);
    if (oui) this.scene.add(...l); else this.scene.remove(...l);
    if (oui && this.eclaireurs) this.scene.add(...a); else this.scene.remove(...a);
  }
  /** Phares des autres sur le joueur : deux projecteurs de plus dans chaque matière, coupés en qualité fluide. */
  permettreEclaireurs(oui: boolean) { if (oui !== this.eclaireurs) { this.eclaireurs = oui; this.permettreNuit(this.nuitPermise); } }
  private heure = 12;
  reglerHeure(h: number) { this.heure = h; this.etat = etatCiel(h); this.appliquerCiel(); }

  private appliquerCiel() {
    const e = this.etat, v = this.sousPluie, u = this.dome.material.uniforms, clair = 1 - e.nuit * 0.88;
    this.soleil.color.setRGB(...e.couleurAstre, THREE.SRGBColorSpace); this.soleil.intensity = e.intensiteAstre * (1 - 0.6 * v);
    this.ciel.color.setRGB(...e.couleurCiel, THREE.SRGBColorSpace); this.ciel.groundColor.setRGB(...e.couleurSol, THREE.SRGBColorSpace);
    this.ciel.intensity = e.ambiante * (1 + 0.47 * v) * (this.pmrem ? 0.78 : 1);
    const f = this.scene.fog as THREE.Fog;
    f.color.setRGB(...e.horizon, THREE.SRGBColorSpace); if (v > 0) f.color.lerp(BRUME.setHex(0x9aa8b4).multiplyScalar(clair), v);
    u.pluie.value = v; u.nuit.value = e.nuit; u.lune.value = e.lune ? 1 : 0;
    u.zenith.value.set(...e.zenith); u.horizon.value.set(...e.horizon); u.astre.value.set(...e.astre);
    this.matLoin?.color.setScalar(clair);
    (this.decorProcedural as { mettreNuit?(nuit: number, astre: THREE.Vector3, heure: number): void } | null)?.mettreNuit?.(e.nuit, u.astre.value, this.heure);
    this.majReflets();
  }

  /** Phares et lampadaires autour du joueur. `cap` et `x, y, z` sont ceux du véhicule. */
  /** Feux tricolores : même horloge que la circulation. */
  mettreFeux(t: number) { this.decorProcedural?.mettreFeux(t); }

  eclairer(x: number, y: number, z: number, cap: number, avance: number, lampes: readonly { x: number; y: number; z: number; eteint?: boolean }[], t: number, phares = 3) {
    const n = this.etat.nuit, s = Math.sin(cap), c = Math.cos(cap);
    const loin = this.pleinPhare;
    this.phare.intensity = (phares === 3 ? 1 : phares ? 0.55 : 0) * (loin ? 60 : 58) * n; this.phare.distance = loin ? 300 : 105;
    this.phare.map = loin ? this.faisceaux[1] : this.faisceaux[0];
    // Un peu plus haut que les vraies optiques, sinon la chaussée, prise de profil, resterait noire ; le dessin du faisceau coupe la lumière vers le haut.
    // Un seul phare : moitié de lumière, décalée de son côté.
    const d = phares === 1 ? -0.6 : phares === 2 ? 0.6 : 0; x += c * d; z += s * d;
    this.phare.position.set(x + s * (avance - 0.3), y + 1.7, z - c * (avance - 0.3));
    this.phare.target.position.set(x + s * (avance + 26) + c * d * 3, y + 1.7, z - c * (avance + 26) + s * d * 3);
    if (n <= 0) { for (const r of this.reverberes) r.intensity = 0; return; }
    if (t < this.prochainTri && t > this.prochainTri - 1) return;
    this.prochainTri = t + 0.2;
    // Les plus proches devant le joueur d'abord.
    const px = x + s * 9, pz = z - c * 9, proches: { l: { x: number; y: number; z: number }; d: number }[] = [];
    for (const l of lampes) { if (l.eteint) continue; const d = Math.hypot(l.x - px, l.z - pz); if (d < 46) proches.push({ l, d }); }
    proches.sort((a, b) => a.d - b.d);
    this.reverberes.forEach((r, i) => {
      const p = proches[i];
      r.intensity = p ? 17 * n * Math.min(1, (46 - p.d) / 14) : 0;
      if (p) r.position.set(p.l.x, p.l.y, p.l.z);
    });
  }

  /** Phares des usagers qui suivent ou croisent le joueur. Chacun garde sa lampe tant qu'il l'éclaire. */
  eclairerParAutres(l: readonly { o: { x: number; z: number; cap: number; dL: number }; y: number; force: number }[]) {
    const libres = l.filter((e) => !this.autres.some((a) => a.userData.qui === e.o));
    for (const a of this.autres) {
      let e = l.find((q) => q.o === a.userData.qui);
      if (!e) { e = libres.shift(); a.userData.qui = e?.o ?? null; }
      a.intensity = e ? 34 * e.force * this.etat.nuit : 0;
      if (!e) continue;
      const s = Math.sin(e.o.cap), c = Math.cos(e.o.cap), d = e.o.dL + 0.15;
      a.position.set(e.o.x + s * d, e.y + 0.75, e.o.z - c * d);
      a.target.position.set(e.o.x + s * (d + 28), e.y + 0.75, e.o.z - c * (d + 28));
    }
  }

 brume = 3600;
  /** Brume, ombre et arbres isolés selon la qualité d'image. */
  regler(m: { ombre: number; brume: number; arbres: number }) {
    const o = this.soleil.shadow; if (o.mapSize.x !== m.ombre) { o.mapSize.set(m.ombre, m.ombre); o.map?.dispose(); o.map = null; }
    this.brume = m.brume; this.vueArbres = m.arbres; this.decorProcedural?.regler(m); this.mettrePluie(this.sousPluie, this.gouttes, true);
  }
  vueArbres = Infinity;

  /** Ombres portées jusqu'à `PORTEE_OMBRES` (Ultra) ou autour du véhicule seulement. Une seule des deux lumières est dans la scène : le changement recompile les matières. */
  ombresLointaines(oui: boolean) {
    if (oui === Boolean(this.soleilLoin)) return;
    if (!oui) { this.soleilLoin!.removeFromParent(); this.soleilLoin!.dispose(); this.soleilLoin = null; this.scene.add(this.soleil, this.soleil.target); return; }
    const s = this.soleilLoin = new SunLight(this.soleil.color, this.soleil.intensity); s.castShadow = true;
    s.shadow.mapSize.set(3072, 3072); s.shadow.camera.far = PORTEE_OMBRES; s.shadow.camera.near = 1;
    parTuile(s.shadow); s.shadow.bias = -0.0003; s.shadow.normalBias = 0.03; s.shadow.radius = 1.6;
    this.soleil.removeFromParent(); this.soleil.target.removeFromParent(); this.scene.add(s);
  }

  /**
   * Tuiles d'ombre où projette un passant. Proche : un rayon de soleil le relie à cette tuile (une image de retard possible, d'où la marge).
   * Lointaine : son ombre atteint la profondeur où elle prend le relais ; la plupart n'en ont donc qu'une.
   */
  ombresFoule(cam: THREE.PerspectiveCamera): { lire(x: number, y: number, z: number): { proche: boolean; loin: boolean; d: number } } {
    const s = this.soleilLoin, [dx, dy, dz] = AXE_OMBRE.fromArray(this.etat.astre).normalize().toArray(), M = cam.matrixWorld.elements; let c = this.soleil.target.position, R = 14 * Math.SQRT2, relais = Infinity;
    if (s) { s.updateMatrixWorld(); s.shadow.updateMatrices(s, cam); const o = s.shadow.getCamera(0) as THREE.OrthographicCamera; c = o.position; R = o.right * Math.SQRT2; relais = (s.shadow as unknown as { _cascadeData: THREE.Vector4[] })._cascadeData[0].z; }
    const cx = c.x, cy = c.y, cz = c.z, R2 = (R + 6) ** 2, L = Math.min(60, 2.2 / Math.max(0.03, dy)), avance = Math.max(0, dx * M[8] + dz * M[10]) * L + 2; // l'ombre part à l'opposé du soleil ; l'axe de vue est −z
    return { lire: (x, y, z) => { const a = x - cx, b = y - cy, e = z - cz, k = a * dx + b * dy + e * dz, u = x - M[12], v = y - M[13], w = z - M[14]; return { proche: a * a + b * b + e * e - k * k < R2, loin: -(u * M[8] + v * M[9] + w * M[10]) + avance > relais, d: Math.hypot(u, v, w) }; } };
  }

  /** Écarte d'un bloc le décor hors de vue. */
  echantillons() { return this.decorProcedural?.echantillons() ?? []; }
  elaguer(champ: { voit(x: number, z: number, r: number): boolean }) { this.decorProcedural?.elaguer(champ); }

  /** Dessine une vue courte : ciel et montagnes ramenés à `portee` autour de `cam`, brume qui ferme l'horizon juste avant. */
  vueCourte(cam: THREE.Vector3, portee: number, dessiner: () => void) {
    const f = this.scene.fog as THREE.Fog, [a, b] = [f.near, f.far], l = this.loin, p = l.position.clone(), pluie = this.pluie.visible;
    f.far = Math.min(b, portee * 0.97); f.near = Math.min(a, portee * 0.45); l.position.set(cam.x, cam.y * (1 - portee / 6400), cam.z); l.scale.setScalar(portee / 6400); l.updateMatrixWorld(true); this.pluie.visible = false;
    dessiner();
    f.near = a; f.far = b; l.position.copy(p); l.scale.setScalar(1); l.updateMatrixWorld(true); this.pluie.visible = pluie;
  }

  suivre(p: THREE.Vector3, cam: THREE.Vector3, vitesse: THREE.Vector3, t: number) {
    // L'ombre avance au pas exact d'un texel (28 m / 2048 = 1,36 cm) pour zéro scintillement ni décollement.
    const q = 28 / 2048, x = Math.round(p.x / q) * q, z = Math.round(p.z / q) * q, y = Math.round(p.y / q) * q;
    this.soleil.target.position.set(x, y, z); const a = this.etat.astre; this.soleil.position.set(x + a[0] * 78, y + a[1] * 78, z + a[2] * 78);
    if (this.soleilLoin) { this.soleilLoin.position.set(a[0], a[1], a[2]); this.soleilLoin.color.copy(this.soleil.color); this.soleilLoin.intensity = this.soleil.intensity; }
    this.loin.position.set(cam.x, 0, cam.z);
    this.decorProcedural?.suivre(p, t);
    this.pluie.visible = this.gouttes > 0 && !this.abri;
    if (this.pluie.visible) {
      this.pluie.position.copy(cam).addScaledVector(vitesse, 0.25); this.pluie.position.y -= (t * 14) % 6;
    }
  }

  private construireCiel() {
    const m = new THREE.Mesh(new THREE.SphereGeometry(6200, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { pluie: { value: 0 }, nuit: { value: 0 }, lune: { value: 0 }, zenith: { value: new THREE.Vector3(.14, .38, .72) }, horizon: { value: new THREE.Vector3(.68, .81, .92) }, astre: { value: new THREE.Vector3(-.48, .79, .38) } },
      vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z = gl_Position.w; }`, // au plus loin de tout
      fragmentShader: `varying vec3 vP; uniform float pluie, nuit, lune; uniform vec3 zenith, horizon, astre;
        // Bruit de gradient à raccord lisse (dérivées premières et secondes continues) : un bruit par cases laisse voir son quadrillage dans les nuages.
        vec2 dir(vec2 i){ vec3 p = fract(vec3(i.xyx)*vec3(.1031,.1030,.0973)); p += dot(p, p.yzx+33.33); return fract((p.xx+p.yz)*p.zy)*2.-1.; }
        float b(vec2 p){ vec2 i=floor(p), f=p-i, u=f*f*f*(f*(f*6.-15.)+10.); return .5+.62*mix(mix(dot(dir(i),f),dot(dir(i+vec2(1,0)),f-vec2(1,0)),u.x),mix(dot(dir(i+vec2(0,1)),f-vec2(0,1)),dot(dir(i+vec2(1,1)),f-vec2(1,1)),u.x),u.y); }
        vec2 r2(vec2 i){ vec3 p = fract(vec3(i.xyx)*vec3(.1031,.1030,.0973)); p += dot(p, p.yzx+33.33); return fract((p.xx+p.yz)*p.zy); }
        // Une étoile au plus par case, à une place, une taille et un éclat tirés au sort : jamais alignées.
        float etoiles(vec2 g, float part){ vec2 i = floor(g), a = r2(i), o = r2(i+71.7); float t = .09 + .2*a.y*a.y*a.y; return step(a.x, part) * smoothstep(t, t*.25, length(fract(g) - (.3 + .4*o))) * (.3 + .7*a.y*a.y); }
        void main(){ vec3 d = normalize(vP); float y = max(d.y, 0.);
          vec3 c = mix(horizon, zenith, pow(sqrt(y), .88));
          vec2 q = d.xz/(y+.18)*1.15; mat2 m = mat2(.8,.6,-.6,.8);
          // Chaque octave est tournée : les axes du quadrillage ne s'additionnent plus.
          q += (vec2(b(q*.7+5.2), b(q*.7+17.9))-.5)*1.1;
          vec2 q2 = m*q*2.03+3.1, q3 = m*q2*2.11+7.7, q4 = m*q3*2.07+1.3;
          float n = .5 + ((b(q)-.5)*.5 + (b(q2)-.5)*.27 + (b(q3)-.5)*.15 + (b(q4)-.5)*.08)*1.9;
          float a = smoothstep(.03,.20,y);
          float nuage = smoothstep(.52, .74, n) * a;
          vec2 g = d.xz/(y+.35); float et = etoiles(g*70., .035) + etoiles(mat2(.8,.6,-.6,.8)*g*113.+19., .03) * .7 + etoiles(mat2(.45,-.893,.893,.45)*g*31.+7., .012);
          c += vec3(.85,.9,1.) * et * nuit * a * (1.-nuage) * (1.-pluie);
          c = mix(c, mix(mix(vec3(.96,.97,.99), horizon*1.15, .35), vec3(.07,.09,.15), nuit), nuage * 0.85);
          float s = max(dot(d, astre), 0.0);
          c += mix(vec3(1.,.94,.78) * (pow(s, 320.0) * 1.4 + pow(s, 18.0) * 0.16), vec3(.85,.9,1.) * (smoothstep(.99955,.9997,s) + pow(s, 160.) * .10), lune) * (1.0 - pluie * 0.9);
          c = mix(c, vec3(.36,.41,.47)*(0.82+n*.35)*(1.-nuit*.88), pluie*.94);
          gl_FragColor = vec4(c + (r2(gl_FragCoord.xy).x-.5)/200., 1.); }`,
    }));
    // Peint après les objets pleins : ses nuages, coûteux à calculer, ne le sont que là où le ciel se voit.
    m.frustumCulled = false; m.renderOrder = 900;
    return m;
  }

  private montagnes() {
    const couche = (r: number, h: number, coul: number, neige: number, n: number) => {
      const pos: number[] = [], col: number[] = [], roche = new THREE.Color(coul), blanc = new THREE.Color(neige), c = new THREE.Color();
      const R = 5, bruit = Array.from({ length: n * (R + 1) }, () => alea() - 0.5), soleil = new THREE.Vector3(-0.5, 0.65, 0.4).normalize();
      const pt = (i: number, j: number) => {
        const k = i % n, b = bruit[j * n + k], a = ((i + (j % 2) * 0.5 + (j ? b * 0.7 : 0)) / n) * Math.PI * 2, q = (k / n) * Math.PI * 2;
        const crete = 0.5 + 0.24 * Math.sin(q * 5 + r) + 0.16 * Math.sin(q * 11 + r * 2) + 0.2 * bruit[k];
        const rr = r - (1 - j / R) * h * 0.8;
        return new THREE.Vector3(Math.cos(a) * rr, -60 + (60 + h * crete) * (j / R) ** 0.9 + (j && j < R ? b * h * 0.12 : 0), Math.sin(a) * rr);
      };
      const face = (a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3) => {
        const nrm = b.clone().sub(a).cross(d.clone().sub(a)).normalize(); if (nrm.y < 0) nrm.negate();
        const y = (a.y + b.y + d.y) / 3; c.copy(y > h * 0.47 ? blanc : roche).multiplyScalar(0.72 + 0.34 * Math.max(0, nrm.dot(soleil)) + (nrm.x < 0 ? 0.05 : 0));
        for (const v of [a, b, d]) { pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); }
      };
      for (let j = 0; j < R; j++) for (let i = 0; i < n; i++) {
        const a = pt(i, j), b = pt(i + 1, j), d = pt(i, j + 1), e = pt(i + 1, j + 1);
        if (j % 2) { face(a, b, e); face(a, e, d); } else { face(a, b, d); face(b, e, d); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
      const m = new THREE.Mesh(g, this.matLoin ??= new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }));
      m.frustumCulled = false; this.montagnesLoin.add(m);
    };
    couche(2300, 760, 0x9db6cf, 0xf2f6fa, 64); couche(1750, 330, 0x7d9fb0, 0x8fb0bd, 74);
  }

  /** Hauteur et pente du terrain tel qu'il est affiché (facettes de 7 m). */
  private facette: (x: number, z: number) => { y: number; px: number; pz: number } = () => ({ y: 0, px: 0, pz: 0 });
  private terrain() {
    const pas = 7, x0 = -420, x1 = 1870, z0 = -960, z1 = 660, nx = Math.round((x1 - x0) / pas), nz = Math.round((z1 - z0) / pas);
    const pos: number[] = [], col: number[] = [], uv: number[] = [], idx: number[] = [], c = new THREE.Color();
    const tons = [0x7fa651, 0x8bb058, 0x74994c, 0x97b562].map((h) => new THREE.Color(h));
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = x0 + i * pas, z = z0 + j * pas, p = projeter(x, z), a = p ? Math.abs(p.d) : 99;
      let y = hauteurSol(x, z, p); if (a < 6.5) y -= 0.5; else if (a < 16) y -= 0.05;
      pos.push(x, y, z); uv.push(x / 4, z / 4);
      const n = Math.sin(x * 0.021) * Math.cos(z * 0.017) + Math.sin(x * 0.007 + z * 0.011);
      c.copy(tons[Math.min(3, Math.max(0, Math.floor((n + 1.6) * 1.2)))]);
      if (y > 62) c.lerp(new THREE.Color(0x9b9a86), Math.min(1, (y - 62) / 25));
      col.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1; idx.push(a, d, b, b, d, e);
    }
    this.facette = (x, z) => {
      const fx = Math.min(nx - 1e-6, Math.max(0, (x - x0) / pas)), fz = Math.min(nz - 1e-6, Math.max(0, (z - z0) / pas)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, w = fz - j;
      const h = (k: number, l: number) => pos[(l * (nx + 1) + k) * 3 + 1], a = h(i, j), b = h(i + 1, j), d = h(i, j + 1), e = h(i + 1, j + 1), haut = u + w < 1, gx = haut ? b - a : e - d, gz = haut ? d - a : e - b;
      return { y: haut ? a + u * gx + w * gz : e - (1 - u) * gx - (1 - w) * gz, px: gx / pas, pz: gz / pas };
    };
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, toon({ vertexColors: true, map: this.herbe() })); m.receiveShadow = true; this.groupePiste.add(m);
  }

  private _herbe?: THREE.Texture;
  private herbe() {
    return this._herbe ??= texture(64, () => choix([0xffffff, 0xffffff, 0xf4f6ea, 0xe6ecd6, 0xd6e0c2, 0xfffde8]));
  }

  /** Ruban posé le long de la piste, entre deux écarts latéraux. */
  private ruban(bords: (i: number) => number[], haut: number, uvm: (d: number, s: number) => [number, number], mat: THREE.Material, garder: (i: number) => boolean = () => true, ombre = true) {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [], n = PISTE.length;
    let k = 0;
    for (let i = 0; i <= n; i++) {
      const p = PISTE[i % n], b = bords(i % n); k = b.length;
      for (const d of b) {
        const x = p.x - p.tz * d, z = p.z + p.tx * d;
        pos.push(x, hauteurSol(x, z) + haut - (Math.abs(d) > 15 ? 0.2 : 0), z); uv.push(...uvm(d, i * PISTE[1].s));
      }
    }
    for (let i = 0; i < n; i++) if (garder(i)) for (let j = 0; j < k - 1; j++) {
      const a = i * k + j, b = a + 1, c = a + k, d = c + 1; idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = ombre; this.groupePiste.add(m);
    return m;
  }

  private construireRoute() {
    const L = LARGEUR / 2;
    const bitume = texture(128, (_x, y) => { const v = alea(); return v < 0.03 ? 0x7e828c : v < 0.12 ? 0x565a65 : v < 0.55 ? 0x646873 : y % 64 === 0 && v < 0.6 ? 0x5a5e69 : 0x6a6e79; });
    this.route = toon({ map: bitume });
    this.ruban(() => [-16, -11, -8, -L - ACCOTEMENT], 0.0, (d, s) => [d / 4, s / 4], toon({ color: 0x84a953, map: this.herbe() }));
    this.ruban(() => [L + ACCOTEMENT, 8, 11, 16], 0.0, (d, s) => [d / 4, s / 4], toon({ color: 0x84a953, map: this.herbe() }));
    const grave = toon({ color: 0xffffff, map: texture(64, () => choix([0xb3a285, 0xa89778, 0xbcac90, 0xb3a285, 0x9a8a6d, 0xc7b99e])) });
    this.ruban(() => [-L - ACCOTEMENT, -L - 1, -L], 0.0, (d, s) => [d / 3, s / 3], grave); this.ruban(() => [L, L + 1, L + ACCOTEMENT], 0.0, (d, s) => [d / 3, s / 3], grave);
    this.ruban(() => [-L - 0.05, -L / 2, 0, L / 2, L + 0.05], 0.012, (d, s) => [d / 4, s / 4], this.route);
    const blanc = toon({ color: 0xf2f1ea, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.ruban(() => [-L + 0.2, -L + 0.35], 0.018, () => [0, 0], blanc); this.ruban(() => [L - 0.35, L - 0.2], 0.018, () => [0, 0], blanc);
    this.ruban(() => [-0.07, 0.07], 0.018, () => [0, 0], blanc, (i) => i % 7 < 2);
    // Trajectoire gommée, plus sombre
    this.ruban((i) => { const c = Math.max(-1, Math.min(1, PISTE[i].courbure * 90)) * 2.2; return [c - 0.8, c + 0.8]; }, 0.015, () => [0, 0],
      new THREE.MeshBasicMaterial({ color: 0x20222a, transparent: true, opacity: 0.16, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    const vib = texture(8, (_x, y) => (y < 4 ? 0xd23b32 : 0xf4f1ea)); vib.minFilter = THREE.LinearMipmapLinearFilter;
    const mv = toon({ map: vib, side: THREE.DoubleSide }), virage = (i: number) => Math.abs(PISTE[i].courbure) > 0.006;
    this.ruban(() => [-L - 0.9, -L], 0.03, (d, s) => [d, s / 4], mv, virage); this.ruban(() => [L, L + 0.9], 0.03, (d, s) => [d, s / 4], mv, virage);
    // Ligne de départ en damier
    const p = PISTE[8], g = new Atelier();
    for (let i = 0; i < 18; i++) for (let j = 0; j < 4; j++) g.boite([0.5, 0.004, 0.5], [-4.25 + i * 0.5, 0.022, j * 0.5], (i + j) % 2 ? 0x22242c : 0xf4f1ea);
    const m = g.maillage(); m.position.set(p.x, hauteurSol(p.x, p.z), p.z); m.rotation.y = -capPiste(8); m.castShadow = false; this.groupePiste.add(m);
    // Aire bitumée menant à la station du paddock
    const lAire = AIRE_STATION.xMax - AIRE_STATION.xMin;
    const pAire = AIRE_STATION.zMax - AIRE_STATION.zMin;
    const dalle = new THREE.Mesh(new THREE.PlaneGeometry(lAire, pAire).rotateX(-Math.PI / 2), this.route);
    dalle.position.set((AIRE_STATION.xMin + AIRE_STATION.xMax) / 2, 2.012, (AIRE_STATION.zMin + AIRE_STATION.zMax) / 2);
    dalle.receiveShadow = true;
    this.groupePiste.add(dalle);
    // Aire bitumée menant au garage du paddock
    const lGar = AIRE_GARAGE.xMax - AIRE_GARAGE.xMin;
    const pGar = AIRE_GARAGE.zMax - AIRE_GARAGE.zMin;
    const dalleGar = new THREE.Mesh(new THREE.PlaneGeometry(lGar, pGar).rotateX(-Math.PI / 2), this.route);
    dalleGar.position.set((AIRE_GARAGE.xMin + AIRE_GARAGE.xMax) / 2, 2.012, (AIRE_GARAGE.zMin + AIRE_GARAGE.zMax) / 2);
    dalleGar.receiveShadow = true;
    this.groupePiste.add(dalleGar);
  }

  private semer(geo: THREE.BufferGeometry, places: THREE.Matrix4[], teinte = 0.12) {
    // Découpé en blocs pour ne dessiner que ce que la caméra voit.
    const blocs = new Map<string, THREE.Matrix4[]>(), v = new THREE.Vector3();
    for (const m of places) {
      v.setFromMatrixPosition(m); const c = `${Math.floor(v.x / 180)},${Math.floor(v.z / 180)}`;
      const l = blocs.get(c); if (l) l.push(m); else blocs.set(c, [m]);
    }
    const mat = toon({ vertexColors: true }), c = new THREE.Color();
    for (const l of blocs.values()) {
      const im = new THREE.InstancedMesh(geo, mat, l.length); im.castShadow = im.receiveShadow = true;
      l.forEach((m, i) => { im.setMatrixAt(i, m); const t = 1 - teinte + alea() * teinte * 2; im.setColorAt(i, c.setRGB(t, t * (0.96 + alea() * 0.08), t * 0.95)); });
      im.computeBoundingSphere(); this.groupePiste.add(im);
    }
  }

  private arbres() {
    const sapin = new Atelier().tube([0, 0, 0], [0, 1.4, 0], 0.17, 0x6b4a35, 0.13, 6);
    for (let i = 0; i < 4; i++) sapin.ajouter(new THREE.ConeGeometry(1.75 - i * 0.38, 2.3 - i * 0.15, 8), i % 2 ? 0x3f7448 : 0x356640, place([0, 2 + i * 1.35, 0], [0, i * 0.6, 0]));
    const feuillu = new Atelier().tube([0, 0, 0], [0.1, 2.4, 0], 0.2, 0x6f5140, 0.12, 6);
    ([[0, 3.6, 0, 1.55, 0x5f9446], [0.9, 3.1, 0.4, 1.05, 0x528540], [-0.9, 3.2, -0.3, 1.1, 0x6ba24c], [0.1, 4.6, -0.2, 1.05, 0x78ae54]] as number[][])
      .forEach(([x, y, z, r, c]) => feuillu.ajouter(new THREE.IcosahedronGeometry(r, 1), c, place([x, y, z], [r, x, 0], [1, 0.86, 1])));
    const buisson = new Atelier();
    ([[0, 0.35, 0, 0.6, 0x6a9a4a], [0.5, 0.25, 0.2, 0.42, 0x5b8a42]] as number[][]).forEach(([x, y, z, r, c]) => buisson.ajouter(new THREE.IcosahedronGeometry(r, 1), c, place([x, y, z], [0, r, 0], [1, 0.75, 1])));
    const rocher = new Atelier().ajouter(new THREE.DodecahedronGeometry(0.7), 0x9a9a98, place([0, 0.25, 0], [0.4, 0.2, 0], [1.2, 0.7, 1]));
    const listes: THREE.Matrix4[][] = [[], [], [], []];
    for (let n = 0; n < 7600; n++) {
      const x = -400 + alea() * 2230, z = -930 + alea() * 1550, p = projeter(x, z), d = p ? Math.abs(p.d) : 99;
      if (d < 15 || (x > -75 && x < 35 && z > -140 && z < 70)) continue;
      const foret = Math.sin(x * 0.012 + 2) + Math.cos(z * 0.014 - x * 0.004), q = alea();
      const type = foret > 0.35 ? (q < 0.82 ? 0 : 1) : q < 0.10 ? 1 : q < 0.2 ? 0 : q < 0.33 ? 2 : q < 0.37 ? 3 : -1;
      if (type < 0) continue;
      const e = type < 2 ? 0.8 + alea() * 0.75 : 0.7 + alea() * 0.9;
      listes[type].push(place([x, Math.min(hauteurSol(x, z, p), this.facette(x, z).y) - 0.12, z], [0, alea() * 6.28, 0], [e, e * (0.9 + alea() * 0.25), e]));
      if (type !== 2 && d < 60) this.obstacles.push({ x, z, r: type === 3 ? 0.6 * e : 0.2 * e, nom: type === 3 ? "un rocher" : "un arbre" });
    }
    [sapin, feuillu, buisson, rocher].forEach((a, i) => this.semer(a.geometrie(), listes[i]));
    // Ombre au pied de chacun, posée sur la facette de terrain affichée.
    const o = new THREE.Vector3(), t0 = new THREE.Vector3(), q0 = new THREE.Quaternion(), ombres: THREE.Matrix4[] = [];
    [1.9, 2.1, 0.9, 0.95].forEach((r, i) => { for (const m of listes[i]) { m.decompose(o, q0, t0); const f = this.facette(o.x, o.z); ombres.push(placerOmbreSol(o.x, f.y, o.z, r * t0.x * 1.15, -f.px, -f.pz)); } });
    this.groupePiste.add(semerOmbresSol(ombres));
    const touffe = new Atelier();
    for (let i = 0; i < 4; i++) touffe.ajouter(new THREE.ConeGeometry(0.05, 0.34, 3), i % 2 ? 0x9bbb5e : 0x7da04c, place([Math.cos(i * 1.7) * 0.1, 0.13, Math.sin(i * 1.7) * 0.1], [Math.sin(i) * 0.4, i, Math.cos(i) * 0.4]));
    const t: THREE.Matrix4[] = [];
    for (let i = 0; i < 11000; i++) {
      const p = PISTE[Math.floor(alea() * PISTE.length)], d = (alea() < 0.5 ? -1 : 1) * (7.4 + alea() ** 1.6 * 16), x = p.x - p.tz * d, z = p.z + p.tx * d, e = 0.7 + alea() * 1.1;
      t.push(place([x, hauteurSol(x, z), z], [0, alea() * 6, 0], [e, e, e]));
    }
    this.semer(touffe.geometrie(), t);
  }

  private bordures() {
    const rail = new Atelier(), poteau: THREE.Matrix4[] = [], fleche: THREE.Matrix4[] = [], n = PISTE.length;
    const D = LARGEUR / 2 + 8;
    // Rails à l'extérieur des virages serrés
    for (let i = 0; i < n; i += 2) {
      let c = 0; for (let j = -8; j <= 8; j++) c += PISTE[(i + j + n) % n].courbure / 17;
      if (Math.abs(c) < 0.0065) continue;
      const cote = c > 0 ? -1 : 1, p = PISTE[i], q = PISTE[(i + 2) % n];
      const pt = (r: typeof p, h: number): P3 => { const x = r.x - r.tz * D * cote, z = r.z + r.tx * D * cote; return [x, hauteurSol(x, z) + h, z]; };
      const a = pt(p, 0), b = pt(q, 0), l = Math.hypot(b[0] - a[0], b[2] - a[2]) + 0.06, ang = Math.atan2(b[0] - a[0], b[2] - a[2]);
      const mil: P3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], pente = -Math.atan2(b[1] - a[1], l);
      for (const [h, k, e] of [[0.68, 0xd5dae0, 0.13], [0.58, 0x9ba4b0, 0.07], [0.48, 0xd5dae0, 0.13]])
        rail.ajouter(new THREE.BoxGeometry(0.05, e, l), k, place([mil[0], mil[1] + h, mil[2]], [pente, ang, 0]));
      poteau.push(place(pt(p, 0.33)));
      this.obstacles.push({ forme: "segment", x1: a[0], z1: a[2], x2: b[0], z2: b[2], r: 0.25, nom: "le rail" });
      if (i % 12 === 0 && Math.abs(c) > 0.009) {
        const f = pt(p, 0); fleche.push(place([f[0] - p.tz * cote * 0.8, f[1], f[2] + p.tx * cote * 0.8], [0, -Math.atan2(p.tx, -p.tz), 0], [c > 0 ? 1 : -1, 1, 1]));
      }
    }
    const m = rail.maillage(); this.groupePiste.add(m);
    this.semer(new Atelier().boite([0.09, 0.75, 0.12], [0, 0, 0], 0x7d8590).geometrie(), poteau, 0.02);
    // Panneaux à chevrons
    const pan = new Atelier().boite([0.07, 1.1, 0.07], [0, 0.55, 0], 0x7d8590).boite([1.3, 0.85, 0.05], [0, 1.45, 0], 0x23305c);
    for (const dx of [-0.3, 0.22]) { pan.boite([0.42, 0.12, 0.02], [dx, 1.58, 0.035], 0xf4f1ea, [0, 0, -0.75]); pan.boite([0.42, 0.12, 0.02], [dx, 1.32, 0.035], 0xf4f1ea, [0, 0, 0.75]); }
    const g = pan.geometrie(), droite = fleche.filter((k) => k.determinant() > 0), gauche = fleche.filter((k) => k.determinant() < 0);
    this.semer(g, droite, 0.01);
    if (gauche.length) {
      const inv = pan.boite([0, 0, 0], [0, 0, 0], 0).geometrie().scale(-1, 1, 1), pos = inv.getAttribute("position"), nor = inv.getAttribute("normal");
      for (const at of [pos, nor]) for (let i = 0; i < at.count; i += 3) { // face retournée par le miroir
        const [x, y, z] = [at.getX(i + 1), at.getY(i + 1), at.getZ(i + 1)];
        at.setXYZ(i + 1, at.getX(i + 2), at.getY(i + 2), at.getZ(i + 2)); at.setXYZ(i + 2, x, y, z);
      }
      this.semer(inv, gauche.map((k) => k.multiply(new THREE.Matrix4().makeScale(-1, 1, 1))), 0.01);
    }
    // Bornes blanches à bande rouge
    const borne: THREE.Matrix4[] = [];
    for (let i = 0; i < n; i += 12) for (const c of [-1, 1]) {
      const p = PISTE[i], x = p.x - p.tz * c * 7.1, z = p.z + p.tx * c * 7.1; borne.push(place([x, hauteurSol(x, z), z], [0, capPiste(i), 0]));
    }
    this.semer(new Atelier().boite([0.12, 0.95, 0.06], [0, 0.45, 0], 0xf0efe8).boite([0.125, 0.16, 0.065], [0, 0.72, 0], 0xd23b32).geometrie(), borne, 0.02);
  }

  private paddock() {
    const a = new Atelier(), maison = (x: number, z: number, l: number, p: number, h: number, mur: number, toit: number) => {
      const s = hauteurSol(x, z) - 0.4;
      a.boite([l, h, p], [x, s + h / 2, z], mur); a.boite([l + 0.3, 6, p + 0.3], [x, s - 2.6, z], 0x8f8a80);
      for (const c of [-1, 1]) a.boite([l * 0.58, 0.18, p + 0.8], [x + c * l * 0.265, s + h + l * 0.115, z], toit, [0, 0, -c * 0.42]);
      a.boite([l * 0.98, l * 0.2, p - 0.1], [x, s + h + l * 0.03, z], mur);
      for (let i = 0; i < Math.floor(p / 3); i++) { a.boite([0.06, 1.1, 0.9], [x + l / 2 + 0.02, s + h * 0.55, z - p / 2 + 1.7 + i * 3], 0x4d6e8c); a.boite([0.1, 1.3, 0.12], [x + l / 2 + 0.03, s + h * 0.55, z - p / 2 + 1.05 + i * 3], 0x8a5a3c); }
      this.obstacles.push({ forme: "boite", x, z, cap: 0, dl: l / 2, dL: p / 2, nom: "un bâtiment" });
    };
    maison(-32, -40, 10, 16, 5, 0xe9dcc2, 0xb5533c); maison(-34, -68, 8, 11, 4.2, 0xd9c7a5, 0x9c4a38); maison(-36, -8, 9, 12, 6, 0xcfd6d8, 0x5d6b7a);
    // Station-service & garage du paddock
    this.groupePiste.add(construireStation(STATION_PISTE, (x, z) => hauteurSol(x, z)));
    this.obstacles.push(...obstaclesStation(STATION_PISTE));
    this.groupePiste.add(construireGarage(GARAGE_PISTE, (x, z) => hauteurSol(x, z)));
    this.obstacles.push(...obstaclesGarage(GARAGE_PISTE));
    for (const r of RELAIS_PISTE) this.groupePiste.add(construireRelais(r, (x, z) => hauteurSol(x, z)));
    // Portique de départ
    const p = PISTE[8], h = hauteurSol(p.x, p.z);
    for (const c of [-1, 1]) { a.boite([0.35, 6, 0.35], [p.x + c * 6.6, h + 3, p.z], 0x39404e); this.obstacles.push({ x: p.x + c * 6.6, z: p.z, r: 0.3, nom: "le portique" }); }
    a.boite([13.6, 1.3, 0.4], [p.x, h + 5.6, p.z], 0xd8372f);
    for (let i = 0; i < 26; i++) for (let j = 0; j < 2; j++) a.boite([0.5, 0.25, 0.42], [p.x - 6.4 + i * 0.512, h + 6.4 + j * 0.25, p.z], (i + j) % 2 ? 0x22242c : 0xf4f1ea);
    this.groupePiste.add(a.maillage());
  }

  private construirePluie() {
    const pos: number[] = [];
    for (let i = 0; i < 900; i++) { const x = (alea() - 0.5) * 26, y = alea() * 14 - 2, z = (alea() - 0.5) * 26; pos.push(x, y, z, x, y + 0.45, z); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xc8d6e4, transparent: true, opacity: 0.55, depthWrite: false }));
    l.frustumCulled = false; l.visible = false; return l;
  }
}

/** Poussière et fumée en grains ronds aux bords fondus, bornés en taille près de la caméra. */
function fumee() {
  const m = new THREE.PointsMaterial({ size: 0.3, vertexColors: true, transparent: true, opacity: 0.5, depthWrite: false });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <logdepthbuf_vertex>", "gl_PointSize = min(gl_PointSize, 42.0);\n#include <logdepthbuf_vertex>");
    s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.a *= smoothstep(0.5, 0.05, length(gl_PointCoord - 0.5));");
  };
  return m;
}

/** Grains pleins : mottes, boue, gravillons. */
function grains() {
  const m = new THREE.PointsMaterial({ size: 0.085, vertexColors: true, alphaTest: 0.5 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <logdepthbuf_vertex>", "gl_PointSize = clamp(gl_PointSize * (0.6 + 0.8 * fract(float(gl_VertexID) * 0.618)), 1.5, 16.0);\n#include <logdepthbuf_vertex>");
    s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\nif (length(gl_PointCoord - 0.5) > 0.5) discard;");
  };
  return m;
}
const GOMME = new THREE.Color(0x17181d), EFFACEE = new THREE.Matrix4().makeScale(0, 0, 0);
/** Une trace de pneu reste dix minutes au plus, s ; au-delà de `TRACES`, les plus anciennes laissent la place. */
export const VIE_TRACE = 600, TRACES = 2400;

/** Traces de gomme et de terre, fumée, poussière, mottes. */
export class Effets {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private traces: THREE.InstancedMesh; private iT = 0; private neT = new Float32Array(TRACES).fill(-1); private vieux = 0; private horloge = 0;
  private points: THREE.Points; private vie: Float32Array; private vit: Float32Array; private iP = 0;
  private N = 420; private derniers: P3[] = [];
  /** Mottes de terre et éclaboussures de boue : grains pleins qui retombent. */
  private mottes: THREE.Points; private M = 260; private iM = 0; private vieM = new Float32Array(260); private vitM = new Float32Array(260 * 3);
  constructor(scene: THREE.Scene) {
    this.traces = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.11, 0.5).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), TRACES);
    this.traces.frustumCulled = false; this.traces.count = 0; scene.add(this.traces);
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(this.N * 3).fill(-999), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(this.N * 3), 3));
    this.vie = new Float32Array(this.N); this.vit = new Float32Array(this.N * 3);
    this.points = new THREE.Points(g, fumee());
    this.points.frustumCulled = false; scene.add(this.points);
    const gm = new THREE.BufferGeometry(); gm.setAttribute("position", new THREE.BufferAttribute(new Float32Array(this.M * 3).fill(-999), 3)); gm.setAttribute("color", new THREE.BufferAttribute(new Float32Array(this.M * 3), 3));
    this.mottes = new THREE.Points(gm, grains()); this.mottes.frustumCulled = false; scene.add(this.mottes);
  }
  /** Une même roue ne remarque pas deux fois le même endroit. Posée au-dessus de la chaussée affichée (jusqu'à 4 cm plus haute que le sol physique), sinon la trace disparaît près de la caméra. */
  trace(x: number, y: number, z: number, cap: number, roue: number, couleur = GOMME) {
    const p = this.derniers[roue]; if (p && Math.hypot(p[0] - x, p[2] - z) < 0.3) return; this.derniers[roue] = [x, y, z];
    this.traces.setMatrixAt(this.iT, place([x, y + 0.05, z], [0, -cap, 0])); this.traces.setColorAt(this.iT, couleur); this.traces.instanceColor!.needsUpdate = true;
    this.neT[this.iT] = this.horloge; if (this.vieux === (this.iT + 1) % TRACES) { this.traces.setMatrixAt(this.vieux, EFFACEE); this.vieux = (this.vieux + 1) % TRACES; }
    this.iT = (this.iT + 1) % TRACES; this.traces.count = this.iT ? Math.max(this.traces.count, this.iT) : TRACES; this.traces.instanceMatrix.needsUpdate = true;
  }
  vider() {
    this.iT = this.vieux = 0; this.neT.fill(-1);
    this.traces.count = 0;
    this.derniers = [];
    this.vie.fill(0); this.vieM.fill(0); (this.mottes.geometry.getAttribute("position").array as Float32Array).fill(-999); this.mottes.geometry.getAttribute("position").needsUpdate = true;
    const p = this.points.geometry.getAttribute("position");
    for (let i = 0; i < this.N; i++) p.setY(i, -999);
    p.needsUpdate = true;
  }
  souffler(x: number, y: number, z: number, v: P3, couleur: THREE.Color) {
    const i = this.iP; this.iP = (i + 1) % this.N; this.vie[i] = 0.9;
    this.points.geometry.getAttribute("position").setXYZ(i, x, y, z); couleur.toArray(this.points.geometry.getAttribute("color").array as Float32Array, i * 3);
    this.points.geometry.getAttribute("color").needsUpdate = true; this.vit.set(v, i * 3);
  }
  /** Motte projetée par une roue : elle suit une cloche et disparaît en touchant le sol. */
  projeter(x: number, y: number, z: number, v: P3, couleur: THREE.Color) {
    const i = this.iM, g = this.mottes.geometry, teinte = 0.8 + Math.random() * 0.35; this.iM = (i + 1) % this.M; this.vieM[i] = 1.2; this.vitM.set(v, i * 3);
    g.getAttribute("position").setXYZ(i, x, y, z); g.getAttribute("color").setXYZ(i, couleur.r * teinte, couleur.g * teinte, couleur.b * teinte); g.getAttribute("color").needsUpdate = true;
  }
  private retomber(dt: number, sol: (x: number, z: number) => number) {
    const p = this.mottes.geometry.getAttribute("position"), w = this.vitM; let actif = false;
    for (let i = 0; i < this.M; i++) if (this.vieM[i] > 0) {
      actif = true; const k = i * 3, x = p.getX(i) + w[k] * dt, y = p.getY(i) + w[k + 1] * dt, z = p.getZ(i) + w[k + 2] * dt; w[k + 1] -= 9.81 * dt; this.vieM[i] -= dt;
      // Le sol n'est relu qu'en fin de chute
      if (this.vieM[i] <= 0 || (w[k + 1] < -1 && y < sol(x, z))) { this.vieM[i] = 0; p.setY(i, -999); } else p.setXYZ(i, x, y, z);
    }
    if (actif) p.needsUpdate = true;
  }
  avancer(dt: number, sol: (x: number, z: number) => number) {
    this.retomber(dt, sol); this.horloge += dt;
    // Les traces s'effacent dans l'ordre où elles ont été laissées.
    while (this.vieux !== this.iT && this.horloge - this.neT[this.vieux] > VIE_TRACE) { this.traces.setMatrixAt(this.vieux, EFFACEE); this.traces.instanceMatrix.needsUpdate = true; this.vieux = (this.vieux + 1) % TRACES; }
    const p = this.points.geometry.getAttribute("position");
    for (let i = 0; i < this.N; i++) if (this.vie[i] > 0) {
      this.vie[i] -= dt;
      if (this.vie[i] <= 0) p.setY(i, -999);
      else p.setXYZ(i, p.getX(i) + this.vit[i * 3] * dt, p.getY(i) + this.vit[i * 3 + 1] * dt, p.getZ(i) + this.vit[i * 3 + 2] * dt);
    }
    p.needsUpdate = true;
  }
}
