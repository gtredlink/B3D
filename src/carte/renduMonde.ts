/**
 * Moteur de rendu 3D HD chunké pour le grand monde ouvert procédural (~121 km²) :
 * terrain multi-biomes en tuiles LRU (pas 10 m, dépression -1,6 m garantie sous routes),
 * esplanade urbaine pavée continue (Port-Azur), trottoirs surélevés, passages piétons,
 * lampadaires, vibreurs d'Autodrome, accotements gravier + talus conformes, glissières 3 lisses,
 * chevrons bleu/blanc, bornes rouge/blanc, bâtiments, phare, mer animée et végétation streamée O(1).
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Atelier, place, toon } from "../formes.ts";
import { construireGarage } from "../modeleGarage.ts";
import { construireRelais } from "../modeleRelais.ts";
import { construireStation } from "../modeleStation.ts";
import { borne, lisse, melange } from "../physique/maths.ts";
import { ALTITUDE_VILLE, empriseVille, type ZoneRect } from "./mondeProcedural.ts";
import type { BatimentMonde, Biome, Carte, DonneesMonde, SurfaceRoute, TronconRoute } from "./types.ts";

const TAILLE_CHUNK = 240;
const SEG_CHUNK = 24; // pas de 10 m exactement
const RAYON_ACTIF = 4;
const MAX_CHUNKS_CACHE = 110;
const MAX_CHUNKS_FRAME = 3;
const TAILLE_BLOC = 700;

const COUL_BIOME: Record<Biome, [number, number, number]> = {
  mer: [0.16, 0.34, 0.42],
  cote: [0.86, 0.80, 0.60],
  plaine: [0.49, 0.65, 0.31],
  foret: [0.30, 0.49, 0.25],
  canyon: [0.76, 0.48, 0.30],
  montagne: [0.54, 0.53, 0.50],
  neige: [0.94, 0.96, 0.99],
};

function hash2(x: number, z: number) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function textureRoute(surface: SurfaceRoute): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;

  if (surface === "bitume") {
    ctx.fillStyle = "#444952";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 6500; i++) {
      const v = 56 + Math.floor(Math.random() * 28);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
    ctx.fillStyle = "rgba(244,242,235,0.90)";
    ctx.fillRect(8, 0, 6, 256);
    ctx.fillRect(242, 0, 6, 256);
    ctx.fillRect(125, 22, 6, 92);
    ctx.fillRect(125, 150, 6, 92);
  } else if (surface === "paves") {
    // Dalles de pierre calcaire claire et propre (centre-ville Port-Azur)
    ctx.fillStyle = "#aba598";
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      const off = (y / 32) % 2 === 0 ? 0 : 24;
      for (let x = -24; x < 256; x += 48) {
        const g = 166 + Math.floor(Math.random() * 18);
        ctx.fillStyle = `rgb(${g + 4},${g + 1},${g - 7})`;
        ctx.fillRect(x + off + 1, y + 1, 46, 30);
      }
    }
    // Joints subtils
    ctx.fillStyle = "rgba(110,104,95,0.22)";
    for (let y = 0; y < 256; y += 32) ctx.fillRect(0, y, 256, 1);
    // Bandes de guidage latérales claires
    ctx.fillStyle = "rgba(246,244,238,0.65)";
    ctx.fillRect(10, 0, 5, 256);
    ctx.fillRect(241, 0, 5, 256);
  } else if (surface === "gravier") {
    ctx.fillStyle = "#b2a186";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5500; i++) {
      const g = 140 + Math.floor(Math.random() * 52);
      ctx.fillStyle = `rgb(${g + 12},${g + 2},${g - 16})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
    }
    ctx.fillStyle = "rgba(120,104,84,0.26)";
    ctx.fillRect(48, 0, 34, 256);
    ctx.fillRect(174, 0, 34, 256);
  } else {
    ctx.fillStyle = "#8a6846";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4800; i++) {
      const g = 92 + Math.floor(Math.random() * 48);
      ctx.fillStyle = `rgb(${g + 26},${g + 6},${g - 18})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
    }
    ctx.fillStyle = "rgba(68,46,26,0.30)";
    ctx.fillRect(52, 0, 38, 256);
    ctx.fillRect(166, 0, 38, 256);
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 8;
  return t;
}

function textureAutoroute(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#3e434d";
  ctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 9000; i++) {
    const v = 50 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 256, 2, 2);
  }
  ctx.fillStyle = "rgba(244,242,235,0.92)";
  ctx.fillRect(18, 0, 8, 256);
  ctx.fillRect(486, 0, 8, 256);
  for (const x of [136, 372]) {
    ctx.fillRect(x, 18, 6, 86);
    ctx.fillRect(x, 148, 6, 86);
  }
  ctx.fillStyle = "#525864";
  ctx.fillRect(244, 0, 24, 256);
  ctx.fillStyle = "#f2c94c";
  ctx.fillRect(240, 0, 5, 256);
  ctx.fillRect(267, 0, 5, 256);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 8;
  return t;
}

function textureAccotement(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#b5a589";
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2400; i++) {
    const v = 148 + Math.floor(Math.random() * 44);
    ctx.fillStyle = `rgb(${v + 12},${v + 2},${v - 18})`;
    ctx.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  return t;
}

function textureVibreur(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#d23b32";
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = "#f4f1ea";
  ctx.fillRect(0, 32, 32, 32);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

function textureEsplanade(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#c0bdb4";
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      const g = 185 + Math.floor(Math.random() * 14);
      ctx.fillStyle = `rgb(${g + 3},${g + 1},${g - 5})`;
      ctx.fillRect(x + 1, y + 1, 62, 62);
    }
  }
  ctx.fillStyle = "rgba(110,108,100,0.20)";
  for (let i = 0; i < 256; i += 64) {
    ctx.fillRect(i, 0, 2, 256);
    ctx.fillRect(0, i, 256, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  return t;
}

function creerEauShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTemps: { value: 0 },
      uSoleil: { value: new THREE.Vector3(0.55, 0.72, 0.42).normalize() },
      uPluie: { value: 0 },
    },
    vertexShader: `
      uniform float uTemps;
      varying vec3 vMonde;
      varying float vVague;
      void main() {
        vec4 m = modelMatrix * vec4(position, 1.0);
        float w = sin(m.x * 0.028 + uTemps * 1.1) * 0.4 + cos(m.z * 0.034 - uTemps * 0.85) * 0.35;
        m.y += w;
        vMonde = m.xyz;
        vVague = w;
        gl_Position = projectionMatrix * viewMatrix * m;
      }
    `,
    fragmentShader: `
      uniform float uTemps;
      uniform vec3 uSoleil;
      uniform float uPluie;
      varying vec3 vMonde;
      varying float vVague;
      void main() {
        float dist = length(vMonde.xz);
        vec3 n = normalize(vec3(
          cos(vMonde.x * 0.052 + uTemps * 1.3) * 0.14 + sin(vMonde.z * 0.09 - uTemps * 1.9) * 0.06,
          1.0,
          sin(vMonde.z * 0.058 - uTemps * 1.1) * 0.14 + cos(vMonde.x * 0.075 + uTemps * 1.6) * 0.06
        ));
        vec3 vue = normalize(cameraPosition - vMonde);
        float fresnel = pow(1.0 - max(dot(n, vue), 0.0), 3.0);
        vec3 profond = mix(vec3(0.06, 0.28, 0.44), vec3(0.08, 0.19, 0.28), uPluie);
        vec3 ciel = mix(vec3(0.46, 0.72, 0.90), vec3(0.42, 0.48, 0.54), uPluie);
        vec3 eau = mix(profond, ciel, clamp(fresnel * 0.85 + 0.1, 0.0, 1.0));
        float spec = pow(max(dot(reflect(-uSoleil, n), vue), 0.0), 48.0) * (1.0 - uPluie * 0.75);
        float ecume = smoothstep(0.38, 0.65, vVague) * 0.12 + smoothstep(4400.0, 5200.0, dist) * 0.04;
        vec3 col = eau + vec3(1.0, 0.96, 0.86) * spec * 0.85 + vec3(0.88, 0.94, 0.98) * ecume;
        float brume = smoothstep(2400.0, 6200.0, length(cameraPosition.xz - vMonde.xz));
        col = mix(col, mix(vec3(0.68, 0.81, 0.92), vec3(0.50, 0.55, 0.60), uPluie), brume * 0.88);
        gl_FragColor = vec4(col, 0.94);
      }
    `,
    transparent: true,
    depthWrite: true,
  });
}

function construireBatiment(b: BatimentMonde, hSol: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(b.x, hSol, b.z);
  g.rotation.y = -b.cap;

  const a = new Atelier();
  if (b.style === "phare") {
    a.rouleau(4.4, 1.2, [0, 0.5, 0], 0x807e7a, 14);
    for (let i = 0; i < 6; i++) {
      const r0 = melange(2.8, 1.8, i / 6), r1 = melange(2.8, 1.8, (i + 1) / 6);
      const y = 1.0 + i * 3.8;
      a.tube([0, y, 0], [0, y + 3.8, 0], r0, i % 2 === 0 ? 0xf4efe2 : 0xc93b2f, r1, 16);
    }
    a.tube([0, 23.8, 0], [0, 24.5, 0], 2.3, 0x262934, 2.3, 16);
    a.bille(1.75, [0, 26.8, 0], 0xc93b2f, [1, 0.72, 1]);
    g.add(a.maillage());
    const lanterne = new THREE.Mesh(
      new THREE.CylinderGeometry(1.45, 1.45, 2.2, 14),
      new THREE.MeshBasicMaterial({ color: 0xfff3b0 }),
    );
    lanterne.position.y = 25.5;
    g.add(lanterne);
    return g;
  }

  if (b.style === "clocher") {
    a.boite([b.largeur, b.hauteur, b.profondeur], [0, b.hauteur / 2 - 0.5, 0], b.mur);
    a.boite([b.largeur * 1.12, 0.55, b.profondeur * 1.12], [0, b.hauteur - 0.3, 0], 0x3b414c);
    const fleche = new THREE.ConeGeometry(b.largeur * 0.62, 8.2, 4).rotateY(Math.PI / 4);
    a.ajouter(fleche, b.toit, new THREE.Matrix4().makeTranslation(0, b.hauteur + 3.8, 0));
    a.boite([2.4, 2.4, 0.15], [0, b.hauteur - 2.8, b.profondeur / 2 + 0.08], 0xf4efe2);
    a.boite([2.4, 2.4, 0.15], [0, b.hauteur - 2.8, -b.profondeur / 2 - 0.08], 0xf4efe2);
    g.add(a.maillage());
    return g;
  }

  if (b.style === "immeuble") {
    const fond = 2.5;
    a.boite([b.largeur, b.hauteur + fond, b.profondeur], [0, (b.hauteur - fond) / 2, 0], b.mur);
    // Socle commercial sombre au rez-de-chaussée pour ancrage urbain cohérent
    a.boite([b.largeur + 0.25, 3.2, b.profondeur + 0.25], [0, 1.6, 0], 0x525a66);
    a.boite([b.largeur + 0.7, 0.8, b.profondeur + 0.7], [0, b.hauteur + 0.28, 0], b.toit);
    a.boite([b.largeur * 0.42, 1.8, b.profondeur * 0.36], [b.largeur * 0.14, b.hauteur + 1.35, -b.profondeur * 0.12], 0x5c6572);
    const etages = Math.max(2, Math.floor((b.hauteur - 3.6) / 3.1));
    const nbF = Math.max(2, Math.floor(b.largeur / 3.4));
    for (let e = 0; e < etages; e++) {
      const y = 4.5 + e * 3.0;
      if (y > b.hauteur - 1.2) break;
      for (let i = 0; i < nbF; i++) {
        const x = -b.largeur * 0.38 + (nbF > 1 ? (i / (nbF - 1)) * b.largeur * 0.76 : 0);
        const col = (e + i) % 5 === 0 ? 0x6285a6 : 0x2c3f54;
        a.boite([1.45, 1.6, 0.16], [x, y, b.profondeur / 2 + 0.04], col);
        a.boite([1.45, 1.6, 0.16], [x, y, -b.profondeur / 2 - 0.04], col);
      }
    }
    const nbFC = Math.max(2, Math.floor(b.profondeur / 3.4));
    for (let e = 0; e < etages; e++) {
      const y = 4.5 + e * 3.0;
      if (y > b.hauteur - 1.2) break;
      for (let i = 0; i < nbFC; i++) {
        const z = -b.profondeur * 0.38 + (nbFC > 1 ? (i / (nbFC - 1)) * b.profondeur * 0.76 : 0);
        const col = (e + i) % 4 === 0 ? 0x6285a6 : 0x2c3f54;
        a.boite([0.16, 1.6, 1.45], [b.largeur / 2 + 0.04, y, z], col);
        a.boite([0.16, 1.6, 1.45], [-b.largeur / 2 - 0.04, y, z], col);
      }
    }
    g.add(a.maillage());
    return g;
  }

  // Maison, hangar ou refuge
  const fond = 2.6;
  a.boite([b.largeur, b.hauteur + fond, b.profondeur], [0, (b.hauteur - fond) / 2, 0], b.mur);
  const hw = b.largeur * 0.56, hp = b.profondeur * 0.56;
  const ht = b.style === "hangar" ? 1.6 : 2.8;
  const toit = new THREE.CylinderGeometry(0.1, hw, hp * 2, 4).rotateX(Math.PI / 2).scale(1.42, ht / hw, 1);
  a.ajouter(toit, b.toit, new THREE.Matrix4().makeTranslation(0, b.hauteur + ht * 0.42, 0));
  const nbF = Math.max(1, Math.floor(b.largeur / 3.4));
  for (let i = 0; i < nbF; i++) {
    const x = -b.largeur * 0.32 + (nbF > 1 ? (i / (nbF - 1)) * b.largeur * 0.64 : 0);
    a.boite([1.1, 1.25, 0.14], [x, b.hauteur * 0.55, b.profondeur / 2 + 0.04], 0x354a60);
    a.boite([1.1, 1.25, 0.14], [x, b.hauteur * 0.55, -b.profondeur / 2 - 0.04], 0x354a60);
  }
  g.add(a.maillage());
  return g;
}

interface ChunkEnt {
  groupe: THREE.Group;
  geoTerrain: THREE.BufferGeometry;
  ims: THREE.InstancedMesh[];
  vu: number;
}

export class DecorProcedural {
  readonly groupe = new THREE.Group();
  private donnees: DonneesMonde;
  private carte: Carte;
  private zoneVille: ZoneRect;
  private matTerrain: THREE.MeshStandardMaterial;
  private matRoutes: Record<SurfaceRoute, THREE.MeshStandardMaterial>;
  private matAutoroute: THREE.MeshStandardMaterial;
  private matAccotement: THREE.MeshStandardMaterial;
  private matVibreur: THREE.MeshStandardMaterial;
  private matEsplanade: THREE.MeshStandardMaterial;
  private matTalus: THREE.MeshStandardMaterial;
  private matVeg: THREE.MeshStandardMaterial;
  private geoPin: THREE.BufferGeometry;
  private geoArbre: THREE.BufferGeometry;
  private geoCypres: THREE.BufferGeometry;
  private geoRoc: THREE.BufferGeometry;
  private textures: THREE.Texture[] = [];
  private eau: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private chunks = new Map<string, ChunkEnt>();
  private grilleRouteSeg = new Map<string, { x1: number; z1: number; y1: number; x2: number; z2: number; y2: number; demi: number }[]>();
  private grilleObjets = new Map<string, { x: number; z: number; r: number }[]>();
  private tick = 0;
  private geometriesDispose: THREE.BufferGeometry[] = [];
  private materiauxDispose: THREE.Material[] = [];

  constructor(donnees: DonneesMonde, carte: Carte) {
    this.donnees = donnees;
    this.carte = carte;
    this.zoneVille = empriseVille(donnees);

    // Grille de segments de routes au sol pour creuser le terrain sous la route (pad 24 m) et écarter la végétation
    for (const r of donnees.routes) {
      if (r.niveau > 0) continue;
      const demi = r.largeur / 2;
      const pad = demi + 24.0;
      for (let i = 0; i < r.points.length - 1; i++) {
        const a = r.points[i], b = r.points[i + 1];
        const x0 = Math.floor((Math.min(a.x, b.x) - pad) / 40);
        const x1 = Math.floor((Math.max(a.x, b.x) + pad) / 40);
        const z0 = Math.floor((Math.min(a.z, b.z) - pad) / 40);
        const z1 = Math.floor((Math.max(a.z, b.z) + pad) / 40);
        const seg = { x1: a.x, z1: a.z, y1: a.y, x2: b.x, z2: b.z, y2: b.y, demi };
        for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
          const k = `${cx},${cz}`;
          const l = this.grilleRouteSeg.get(k); if (l) l.push(seg); else this.grilleRouteSeg.set(k, [seg]);
        }
      }
    }

    // Grille spatiale O(1) des stations, garages, relais et bâtiments (dégagement végétation)
    const addObj = (x: number, z: number, r: number) => {
      const k = `${Math.floor(x / 80)},${Math.floor(z / 80)}`;
      const l = this.grilleObjets.get(k);
      if (l) l.push({ x, z, r });
      else this.grilleObjets.set(k, [{ x, z, r }]);
    };
    for (const s of donnees.stations) addObj(s.x, s.z, 20);
    for (const g of donnees.garages) addObj(g.x, g.z, 22);
    for (const r of donnees.relais) addObj(r.x, r.z, 15);
    for (const b of donnees.batiments) addObj(b.x, b.z, Math.hypot(b.largeur, b.profondeur) / 2 + 8);

    this.matTerrain = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.01,
      side: THREE.FrontSide,
    });
    this.matTalus = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.01,
      side: THREE.DoubleSide,
    });
    this.materiauxDispose.push(this.matTerrain, this.matTalus);

    const surfaces: SurfaceRoute[] = ["bitume", "paves", "gravier", "terre"];
    this.matRoutes = {} as Record<SurfaceRoute, THREE.MeshStandardMaterial>;
    for (const s of surfaces) {
      const tex = textureRoute(s);
      this.textures.push(tex);
      const m = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: s === "bitume" ? 0.72 : 0.88,
        metalness: 0.03,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      this.matRoutes[s] = m;
      this.materiauxDispose.push(m);
    }
    const texA = textureAutoroute();
    const texAcc = textureAccotement();
    const texVib = textureVibreur();
    const texEsp = textureEsplanade();
    this.textures.push(texA, texAcc, texVib, texEsp);
    texEsp.repeat.set(
      (this.zoneVille.xMax - this.zoneVille.xMin) / 24,
      (this.zoneVille.zMax - this.zoneVille.zMin) / 24,
    );

    this.matAutoroute = new THREE.MeshStandardMaterial({
      map: texA, roughness: 0.70, metalness: 0.03,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    this.matAccotement = new THREE.MeshStandardMaterial({
      map: texAcc, roughness: 0.94, metalness: 0.01,
    });
    this.matVibreur = new THREE.MeshStandardMaterial({
      map: texVib, roughness: 0.65, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    this.matEsplanade = new THREE.MeshStandardMaterial({
      map: texEsp, roughness: 0.90, metalness: 0.02,
      polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
    });
    this.materiauxDispose.push(this.matAutoroute, this.matAccotement, this.matVibreur, this.matEsplanade);

    // Géométries partagées pour la végétation par chunk
    const sapin = new Atelier().tube([0, 0, 0], [0, 1.8, 0], 0.28, 0x6b4a35, 0.20, 6);
    for (let i = 0; i < 4; i++) {
      sapin.ajouter(
        new THREE.ConeGeometry(2.6 - i * 0.52, 3.3 - i * 0.22, 8),
        i % 2 ? 0x3f7448 : 0x33623d,
        place([0, 2.8 + i * 1.9, 0], [0, i * 0.6, 0]),
      );
    }
    this.geoPin = sapin.geometrie();

    const feuillu = new Atelier().tube([0, 0, 0], [0.1, 3.2, 0], 0.34, 0x6f5140, 0.22, 6);
    ([[0, 5.0, 0, 2.3, 0x5f9446], [1.3, 4.3, 0.6, 1.55, 0x528540], [-1.3, 4.4, -0.4, 1.6, 0x6ba24c], [0.2, 6.4, -0.3, 1.55, 0x78ae54]] as number[][])
      .forEach(([x, y, z, r, c]) => feuillu.ajouter(new THREE.IcosahedronGeometry(r, 1), c, place([x, y, z], [r, x, 0], [1, 0.86, 1])));
    this.geoArbre = feuillu.geometrie();

    this.geoCypres = new Atelier()
      .tube([0, 0, 0], [0, 1.8, 0], 0.24, 0x5c3e26, 0.18, 6)
      .ajouter(new THREE.ConeGeometry(1.15, 9.2, 7).translate(0, 6.0, 0), 0x264b2e)
      .geometrie();

    const geoRoc = new THREE.DodecahedronGeometry(2.1, 0);
    geoRoc.scale(1.25, 0.78, 1.05);
    const posR = geoRoc.getAttribute("position");
    const colR = new Float32Array(posR.count * 3);
    for (let i = 0; i < posR.count; i++) { colR[i * 3] = 0.56; colR[i * 3 + 1] = 0.51; colR[i * 3 + 2] = 0.47; }
    geoRoc.setAttribute("color", new THREE.BufferAttribute(colR, 3));
    this.geoRoc = geoRoc;

    this.matVeg = toon({ vertexColors: true, roughness: 0.88, metalness: 0.02 });
    this.geometriesDispose.push(this.geoPin, this.geoArbre, this.geoCypres, this.geoRoc);
    this.materiauxDispose.push(this.matVeg);

    // Mer animée agrandie pour l'île de 11 km
    const geoEau = new THREE.PlaneGeometry(26000, 26000, 64, 64).rotateX(-Math.PI / 2);
    const matEau = creerEauShader();
    this.eau = new THREE.Mesh(geoEau, matEau);
    this.eau.position.y = 0;
    this.groupe.add(this.eau);
    this.geometriesDispose.push(geoEau);
    this.materiauxDispose.push(matEau);

    this.construireHorizon();
    this.construireEsplanadeVille();
    this.construireRoutesEtOuvrages();
    this.construireBatiments();
    this.construireStations();
    this.construireGarages();
    this.construireRelais();

    const dep = carte.depart();
    this.suivre(new THREE.Vector3(dep.x, 0, dep.z), 0, true);
  }

  /** Distance minimale signée au bord d'une route au sol et altitude interpolée de cette route. */
  private routeProche(x: number, z: number): { dBord: number; yRoute: number } {
    const l = this.grilleRouteSeg.get(`${Math.floor(x / 40)},${Math.floor(z / 40)}`);
    if (!l) return { dBord: Infinity, yRoute: 0 };
    let best = Infinity;
    let yBest = 0;
    for (const s of l) {
      const dx = s.x2 - s.x1, dz = s.z2 - s.z1;
      const l2 = dx * dx + dz * dz || 1;
      const t = borne(((x - s.x1) * dx + (z - s.z1) * dz) / l2, 0, 1);
      const d = Math.hypot(x - (s.x1 + dx * t), z - (s.z1 + dz * t)) - s.demi;
      if (d < best) {
        best = d;
        yBest = melange(s.y1, s.y2, t);
      }
    }
    return { dBord: best, yRoute: yBest };
  }

  private procheObjet(x: number, z: number): boolean {
    const cx = Math.floor(x / 80), cz = Math.floor(z / 80);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const l = this.grilleObjets.get(`${cx + dx},${cz + dz}`);
      if (!l) continue;
      for (const o of l) {
        if (Math.hypot(x - o.x, z - o.z) < o.r) return true;
      }
    }
    return false;
  }

  private dansZoneVille(x: number, z: number, marge = 0): boolean {
    return (
      x >= this.zoneVille.xMin - marge &&
      x <= this.zoneVille.xMax + marge &&
      z >= this.zoneVille.zMin - marge &&
      z <= this.zoneVille.zMax + marge
    );
  }

  private couleurTerrain(x: number, z: number, y: number, pente: number): [number, number, number] {
    const b = this.donnees.lireBiome(x, z, y);
    const base = COUL_BIOME[b];
    const varBruit = (hash2(x * 0.03, z * 0.03) - 0.5) * 0.055;
    let r = base[0] + varBruit, g = base[1] + varBruit, bl = base[2] + varBruit * 0.8;
    if (y > 16 && pente > 0.44) {
      const k = lisse(0.44, 0.76, pente);
      const rock = b === "canyon" ? [0.60, 0.36, 0.24] : [0.49, 0.48, 0.46];
      r = melange(r, rock[0], k);
      g = melange(g, rock[1], k);
      bl = melange(bl, rock[2], k);
    }
    if (y > 0.5 && y < 19) {
      const k = lisse(8, 19, y);
      r = melange(COUL_BIOME.cote[0], r, k);
      g = melange(COUL_BIOME.cote[1], g, k);
      bl = melange(COUL_BIOME.cote[2], bl, k);
    }
    return [borne(r, 0, 1), borne(g, 0, 1), borne(bl, 0, 1)];
  }

  private construireHorizon() {
    const seg = 96, taille = 13500;
    const geo = new THREE.PlaneGeometry(taille, taille, seg, seg).rotateX(-Math.PI / 2);
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const yNat = this.donnees.hauteurNaturelle(x, z);
      const ySol = this.carte.hauteurSol(x, z);
      // Toujours >= 12 m sous le relief ET sous toute tranchée routière
      pos.setY(i, Math.min(yNat, ySol) - 12.0);
      const [r, g, b] = this.couleurTerrain(x, z, yNat, 0.14);
      col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, this.matTerrain);
    m.receiveShadow = false;
    this.groupe.add(m);
    this.geometriesDispose.push(geo);
  }

  /** Esplanade urbaine continue de Port-Azur (dalles pierre claire, zéro herbe sous les immeubles). */
  private construireEsplanadeVille() {
    const w = this.zoneVille.xMax - this.zoneVille.xMin;
    const d = this.zoneVille.zMax - this.zoneVille.zMin;
    const cx = (this.zoneVille.xMin + this.zoneVille.xMax) / 2;
    const cz = (this.zoneVille.zMin + this.zoneVille.zMax) / 2;
    const geo = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, this.matEsplanade);
    mesh.position.set(cx, ALTITUDE_VILLE + 0.004, cz);
    mesh.receiveShadow = true;
    this.groupe.add(mesh);
    this.geometriesDispose.push(geo);

    // Bordure périmétrique nette (muret bas entourant le plateau urbain)
    const bord = new Atelier();
    const h = 1.6, e = 1.4;
    bord.boite([w + e * 2, h, e], [cx, ALTITUDE_VILLE - h / 2 + 0.15, this.zoneVille.zMin - e / 2], 0x9b9890);
    bord.boite([w + e * 2, h, e], [cx, ALTITUDE_VILLE - h / 2 + 0.15, this.zoneVille.zMax + e / 2], 0x9b9890);
    bord.boite([e, h, d], [this.zoneVille.xMin - e / 2, ALTITUDE_VILLE - h / 2 + 0.15, cz], 0x9b9890);
    bord.boite([e, h, d], [this.zoneVille.xMax + e / 2, ALTITUDE_VILLE - h / 2 + 0.15, cz], 0x9b9890);
    const gBord = bord.geometrie();
    if (gBord) {
      const mBord = new THREE.Mesh(gBord, toon({ vertexColors: true, roughness: 0.88 }));
      mBord.receiveShadow = true;
      this.groupe.add(mBord);
      this.geometriesDispose.push(gBord);
      this.materiauxDispose.push(mBord.material);
    }
  }

  private creerChunk(cx: number, cz: number): ChunkEnt {
    const groupe = new THREE.Group();
    const x0 = cx * TAILLE_CHUNK, z0 = cz * TAILLE_CHUNK;
    const geo = new THREE.PlaneGeometry(TAILLE_CHUNK, TAILLE_CHUNK, SEG_CHUNK, SEG_CHUNK).rotateX(-Math.PI / 2);
    geo.translate(x0 + TAILLE_CHUNK / 2, 0, z0 + TAILLE_CHUNK / 2);
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const y = this.carte.hauteurSol(x, z);
      const yX = this.carte.hauteurSol(x + 4, z);
      const yZ = this.carte.hauteurSol(x, z + 4);
      const pente = Math.hypot((yX - y) / 4, (yZ - y) / 4);
      const { dBord, yRoute } = this.routeProche(x, z);
      // Enfoncement garanti sous les routes même en pente alpine (transition 15..24 m)
      let yFinal = y;
      if (dBord < 24.0) {
        const k = 1 - lisse(15.0, 24.0, dBord);
        const yCreux = Math.min(y - 1.8, yRoute - 1.8);
        yFinal = melange(y, yCreux, k);
      }
      if (this.dansZoneVille(x, z, -2)) {
        yFinal = Math.min(yFinal, y - 0.65);
      }
      pos.setY(i, yFinal);
      const [r, g, b] = this.couleurTerrain(x, z, y, pente);
      col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, this.matTerrain);
    mesh.receiveShadow = true;
    groupe.add(mesh);

    // Végétation streamée O(1) locale au chunk (pas 48 m)
    const matsPin: THREE.Matrix4[] = [];
    const matsArbre: THREE.Matrix4[] = [];
    const matsCypres: THREE.Matrix4[] = [];
    const matsRoc: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();
    const pasVeg = 48;

    for (let lx = 24; lx < TAILLE_CHUNK; lx += pasVeg) {
      for (let lz = 24; lz < TAILLE_CHUNK; lz += pasVeg) {
        const bx = x0 + lx, bz = z0 + lz;
        const x = bx + (hash2(bx, bz) - 0.5) * pasVeg * 0.8;
        const z = bz + (hash2(bz + 17, bx - 13) - 0.5) * pasVeg * 0.8;
        if (this.dansZoneVille(x, z, 18)) continue;
        const y = this.donnees.hauteurNaturelle(x, z);
        if (y < 3.8) continue;
        if (this.routeProche(x, z).dBord < 10.5) continue;
        if (this.procheObjet(x, z)) continue;

        const b = this.donnees.lireBiome(x, z, y);
        const h = hash2(x * 0.71, z * 0.71);
        const sc = 0.78 + h * 0.78;
        dummy.position.set(x, this.carte.hauteurSol(x, z) - 0.25, z);
        dummy.rotation.set(0, h * Math.PI * 2, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();

        if (b === "foret") {
          if (h > 0.25) matsPin.push(dummy.matrix.clone());
          else matsArbre.push(dummy.matrix.clone());
        } else if (b === "plaine") {
          if (h > 0.64) matsArbre.push(dummy.matrix.clone());
          else if (h > 0.46) matsCypres.push(dummy.matrix.clone());
        } else if (b === "canyon" || b === "montagne") {
          if (h > 0.58) matsRoc.push(dummy.matrix.clone());
          else if (b === "montagne" && y < 310 && h < 0.28) matsPin.push(dummy.matrix.clone());
        } else if (b === "cote" && h > 0.78) {
          matsCypres.push(dummy.matrix.clone());
        } else if (b === "neige" && h > 0.74) {
          matsRoc.push(dummy.matrix.clone());
        }
      }
    }

    const ims: THREE.InstancedMesh[] = [];
    const ajouterIm = (g: THREE.BufferGeometry, mats: THREE.Matrix4[]) => {
      if (mats.length === 0) return;
      const im = new THREE.InstancedMesh(g, this.matVeg, mats.length);
      im.castShadow = true;
      im.receiveShadow = true;
      for (let i = 0; i < mats.length; i++) im.setMatrixAt(i, mats[i]);
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      groupe.add(im);
      ims.push(im);
    };
    ajouterIm(this.geoPin, matsPin);
    ajouterIm(this.geoArbre, matsArbre);
    ajouterIm(this.geoCypres, matsCypres);
    ajouterIm(this.geoRoc, matsRoc);

    this.groupe.add(groupe);
    return { groupe, geoTerrain: geo, ims, vu: this.tick };
  }

  private construireRoutesEtOuvrages() {
    const parBloc = new Map<string, THREE.BufferGeometry[]>();
    const ajoutBloc = (cleMat: string, x: number, z: number, geo: THREE.BufferGeometry) => {
      const k = `${cleMat}:${Math.floor(x / TAILLE_BLOC)},${Math.floor(z / TAILLE_BLOC)}`;
      const l = parBloc.get(k); if (l) l.push(geo); else parBloc.set(k, [geo]);
    };

    const ouvrages = new Atelier();
    const chevrons = new Atelier();
    const trottoirs = new Atelier();
    const mobilier = new Atelier();

    const quadRuban = (
      x1L: number, y1L: number, z1L: number,
      x1R: number, y1R: number, z1R: number,
      x2L: number, y2L: number, z2L: number,
      x2R: number, y2R: number, z2R: number,
      v0: number, v1: number,
      uScale = 1,
    ) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute([
        x1L, y1L, z1L, x1R, y1R, z1R, x2L, y2L, z2L,
        x1R, y1R, z1R, x2R, y2R, z2R, x2L, y2L, z2L,
      ], 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute([
        0, v0, uScale, v0, 0, v1,
        uScale, v0, uScale, v1, 0, v1,
      ], 2));
      g.computeVertexNormals();
      return g;
    };

    const quadTalus = (
      x1L: number, y1L: number, z1L: number,
      x1R: number, y1R: number, z1R: number,
      x2L: number, y2L: number, z2L: number,
      x2R: number, y2R: number, z2R: number,
      c1: [number, number, number],
      c2: [number, number, number],
    ) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute([
        x1L, y1L, z1L, x1R, y1R, z1R, x2L, y2L, z2L,
        x1R, y1R, z1R, x2R, y2R, z2R, x2L, y2L, z2L,
      ], 3));
      g.setAttribute("color", new THREE.Float32BufferAttribute([
        ...c1, ...c1, ...c2,
        ...c1, ...c2, ...c2,
      ], 3));
      g.computeVertexNormals();
      return g;
    };

    const ajouterRuban = (r: TronconRoute) => {
      const demi = r.largeur / 2;
      const pas = 2;
      const estVille = r.id.startsWith("ville-");
      const estCircuit = r.id.startsWith("circuit-");
      const cleMat = r.surface === "bitume" && r.voies >= 4 ? "autoroute" : r.surface;
      const largAcc = estCircuit ? 2.2 : r.surface === "bitume" ? 1.5 : 0.9;
      const largTalus = 15.0;
      const nPts = r.points.length;

      for (let i = 0; i < nPts - 1; i += pas) {
        const j = Math.min(nPts - 1, i + pas);
        const a = r.points[i], b = r.points[j];
        const lift = r.niveau > 0 ? 0.04 : 0.018;
        const axL = a.x + a.tz * demi, azL = a.z - a.tx * demi, ayL = a.y - a.devers * demi + lift;
        const axR = a.x - a.tz * demi, azR = a.z + a.tx * demi, ayR = a.y + a.devers * demi + lift;
        const bxL = b.x + b.tz * demi, bzL = b.z - b.tx * demi, byL = b.y - b.devers * demi + lift;
        const bxR = b.x - b.tz * demi, bzR = b.z + b.tx * demi, byR = b.y + b.devers * demi + lift;

        const v0 = a.s / 14, v1 = b.s / 14;
        const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
        const midY = (a.y + b.y) / 2;
        const cap = Math.atan2(b.x - a.x, -(b.z - a.z));
        const len = Math.hypot(b.x - a.x, b.z - a.z) + 0.3;

        // Chaussée principale
        ajoutBloc(cleMat, mx, mz, quadRuban(axL, ayL, azL, axR, ayR, azR, bxL, byL, bzL, bxR, byR, bzR, v0, v1));

        // ===== Ville : trottoirs surélevés + passages piétons + lampadaires =====
        if (estVille && r.niveau === 0) {
          const lTrot = 2.6;
          for (const c of [-1, 1]) {
            const ox = mx - a.tz * (demi + lTrot / 2) * c;
            const oz = mz + a.tx * (demi + lTrot / 2) * c;
            trottoirs.boite([lTrot, 0.24, len], [ox, midY + 0.08, oz], 0xd2cec5, [0, -cap, 0]);
            // Bordure de trottoir nette
            const bxB = mx - a.tz * (demi + 0.14) * c;
            const bzB = mz + a.tx * (demi + 0.14) * c;
            trottoirs.boite([0.28, 0.26, len], [bxB, midY + 0.09, bzB], 0xb2aea4, [0, -cap, 0]);
          }
          // Passages piétons blancs près des carrefours
          if (i === 4 || (j >= nPts - 6 && i < nPts - 4)) {
            const nbBandes = Math.max(4, Math.floor(r.largeur / 1.4));
            for (let k = 0; k < nbBandes; k++) {
              const d = -demi + 1.0 + (k / (nbBandes - 1)) * (r.largeur - 2.0);
              const px = mx - a.tz * d, pz = mz + a.tx * d;
              mobilier.boite([0.55, 0.02, 3.0], [px, midY + 0.026, pz], 0xf4f2ec, [0, -cap, 0]);
            }
          }
          // Lampadaires urbains tous les ~48 m
          if (i > 4 && i < nPts - 5 && i % 9 === 0) {
            for (const c of [-1, 1]) {
              const lx = a.x - a.tz * (demi + 1.8) * c;
              const lz = a.z + a.tx * (demi + 1.8) * c;
              mobilier.boite([0.16, 6.2, 0.16], [lx, a.y + 3.1, lz], 0x3b424d);
              const bx = lx + a.tz * 0.75 * c, bz = lz - a.tx * 0.75 * c;
              mobilier.boite([1.4, 0.14, 0.24], [bx, a.y + 6.15, bz], 0x3b424d, [0, -cap, 0]);
              mobilier.boite([0.6, 0.10, 0.30], [bx + a.tz * 0.35 * c, a.y + 6.06, bz - a.tx * 0.35 * c], 0xfff0b8, [0, -cap, 0]);
            }
          }
        } else if (r.niveau === 0) {
          // ===== Hors ville : accotements stabilisés + talus latéraux conformes =====
          const dA = demi + largAcc;
          const dT = dA + largTalus;
          const cA = this.couleurTerrain(a.x, a.z, a.y, 0.12);
          const cB = this.couleurTerrain(b.x, b.z, b.y, 0.12);

          for (const c of [-1, 1]) {
            const sgn = c; // -1 = gauche (normal +tz,-tx), +1 = droite (normal -tz,+tx)
            const a1x = a.x - a.tz * demi * sgn, a1z = a.z + a.tx * demi * sgn, a1y = (sgn > 0 ? ayR : ayL) - 0.025;
            const b1x = b.x - b.tz * demi * sgn, b1z = b.z + b.tx * demi * sgn, b1y = (sgn > 0 ? byR : byL) - 0.025;
            const a2x = a.x - a.tz * dA * sgn, a2z = a.z + a.tx * dA * sgn, a2y = a1y - 0.06;
            const b2x = b.x - b.tz * dA * sgn, b2z = b.z + b.tx * dA * sgn, b2y = b1y - 0.06;

            ajoutBloc("accotement", mx, mz, quadRuban(
              a1x, a1y, a1z, a2x, a2y, a2z,
              b1x, b1y, b1z, b2x, b2y, b2z,
              a.s / 6, b.s / 6,
            ));

            // Talus descendant proprement vers le terrain au-delà de dBord >= 15 m
            const a3x = a.x - a.tz * dT * sgn, a3z = a.z + a.tx * dT * sgn;
            const b3x = b.x - b.tz * dT * sgn, b3z = b.z + b.tx * dT * sgn;
            const a3y = Math.min(a2y - 0.5, this.carte.hauteurSol(a3x, a3z) - 0.15);
            const b3y = Math.min(b2y - 0.5, this.carte.hauteurSol(b3x, b3z) - 0.15);
            ajoutBloc("talus", mx, mz, quadTalus(
              a2x, a2y, a2z, a3x, a3y, a3z,
              b2x, b2y, b2z, b3x, b3y, b3z,
              cA, cB,
            ));
          }

          // Vibreurs rouge/blanc sur l'Autodrome en virage
          if (estCircuit && Math.abs(a.courbure) > 0.005) {
            const lVib = 0.95;
            for (const c of [-1, 1]) {
              const a1x = a.x - a.tz * demi * c, a1z = a.z + a.tx * demi * c, a1y = (c > 0 ? ayR : ayL) + 0.006;
              const b1x = b.x - b.tz * demi * c, b1z = b.z + b.tx * demi * c, b1y = (c > 0 ? byR : byL) + 0.006;
              const a2x = a.x - a.tz * (demi + lVib) * c, a2z = a.z + a.tx * (demi + lVib) * c;
              const b2x = b.x - b.tz * (demi + lVib) * c, b2z = b.z + b.tx * (demi + lVib) * c;
              ajoutBloc("vibreur", mx, mz, quadRuban(
                a1x, a1y, a1z, a2x, a1y, a2z,
                b1x, b1y, b1z, b2x, b1y, b2z,
                a.s / 4, b.s / 4,
              ));
            }
          }

          // Bornes blanches à bande rouge tous les ~55 m sur routes bitumées hors ville
          if (r.surface === "bitume" && i % 10 === 0) {
            for (const c of [-1, 1]) {
              const px = a.x - a.tz * (demi + largAcc + 0.3) * c;
              const pz = a.z + a.tx * (demi + largAcc + 0.3) * c;
              mobilier.boite([0.14, 0.95, 0.08], [px, a.y + 0.42, pz], 0xf0efe8, [0, -cap, 0]);
              mobilier.boite([0.15, 0.16, 0.09], [px, a.y + 0.72, pz], 0xd23b32, [0, -cap, 0]);
            }
          }
        }

        // ===== Grand Viaduc : tablier épais, parapets et piles =====
        if (r.niveau > 0) {
          ouvrages.boite([r.largeur + 1.8, 1.4, len], [mx, midY - 0.68, mz], 0x9aa2aa, [0, -cap, 0]);
          for (const c of [-1, 1]) {
            const ox = midX(a, b) - a.tz * (demi + 0.65) * c;
            const oz = midZ(a, b) + a.tx * (demi + 0.65) * c;
            ouvrages.boite([0.48, 1.15, len], [ox, midY + 0.56, oz], 0xd8dce2, [0, -cap, 0]);
          }
          if (i % 12 === 0) {
            const yFond = Math.min(-12, this.donnees.hauteurNaturelle(mx, mz) - 4);
            const hPile = midY - 1.2 - yFond;
            for (const c of [-1, 1]) {
              const px = mx - a.tz * (demi * 0.68) * c;
              const pz = mz + a.tx * (demi * 0.68) * c;
              ouvrages.boite([2.0, hPile, 2.4], [px, yFond + hPile / 2, pz], 0x9aa2aa, [0, -cap, 0]);
            }
          }
        } else if (r.niveau < 0 && i % 4 === 0) {
          // Galerie de montagne
          ouvrages.boite([r.largeur + 3.4, 1.0, 22.5], [a.x, a.y + 6.5, a.z], 0x6f747c, [0, -cap, 0]);
          for (const c of [-1, 1]) {
            const px = a.x - a.tz * (demi + 1.3) * c;
            const pz = a.z + a.tx * (demi + 1.3) * c;
            ouvrages.boite([1.2, 7.0, 1.4], [px, a.y + 3.0, pz], 0x8a8f96, [0, -cap, 0]);
          }
        } else if (r.surface === "bitume" && !estVille) {
          // Glissières 3 lisses et panneaux chevrons
          const seuil = estCircuit ? 0.0065 : 0.011;
          const dRail = estCircuit ? demi + 4.2 : demi + 2.1;
          if (Math.abs(a.courbure) > seuil && i % 2 === 0) {
            const cote = a.courbure > 0 ? -1 : 1;
            const rx = mx - a.tz * dRail * cote;
            const rz = mz + a.tx * dRail * cote;
            for (const [h, col, e] of [[0.72, 0xd5dae0, 0.13], [0.60, 0x9ba4b0, 0.07], [0.48, 0xd5dae0, 0.13]] as const) {
              ouvrages.boite([0.07, e, len], [rx, midY + h, rz], col, [0, -cap, 0]);
            }
            ouvrages.boite([0.12, 0.85, 0.14], [rx, midY + 0.36, rz], 0x6d7582);
            if (Math.abs(a.courbure) > 0.009 && i % 8 === 0) {
              const fx = rx - a.tz * cote * 0.7;
              const fz = rz + a.tx * cote * 0.7;
              chevrons.boite([0.09, 1.35, 0.09], [fx, midY + 0.65, fz], 0x707782);
              chevrons.boite([1.35, 0.88, 0.06], [fx, midY + 1.55, fz], 0x23305c, [0, -cap, 0]);
              for (const dx of [-0.28, 0.24]) {
                chevrons.boite([0.42, 0.12, 0.08], [fx + dx * Math.cos(cap), midY + 1.69, fz + dx * Math.sin(cap)], 0xf4f1ea, [0, -cap, -0.72]);
                chevrons.boite([0.42, 0.12, 0.08], [fx + dx * Math.cos(cap), midY + 1.41, fz + dx * Math.sin(cap)], 0xf4f1ea, [0, -cap, 0.72]);
              }
            }
          }
        }
      }
    };

    const midX = (a: { x: number }, b: { x: number }) => (a.x + b.x) / 2;
    const midZ = (a: { z: number }, b: { z: number }) => (a.z + b.z) / 2;

    for (const r of this.donnees.routes) ajouterRuban(r);

    for (const [key, geos] of parBloc) {
      const matCle = key.split(":")[0];
      const merged = mergeGeometries(geos);
      for (const g of geos) g.dispose();
      if (!merged) continue;
      let mat: THREE.Material;
      if (matCle === "autoroute") mat = this.matAutoroute;
      else if (matCle === "accotement") mat = this.matAccotement;
      else if (matCle === "vibreur") mat = this.matVibreur;
      else if (matCle === "talus") mat = this.matTalus;
      else mat = this.matRoutes[matCle as SurfaceRoute];
      const m = new THREE.Mesh(merged, mat);
      m.receiveShadow = true;
      this.groupe.add(m);
      this.geometriesDispose.push(merged);
    }

    // Disques de carrefours propres (polygonOffset pour zéro z-fighting)
    const matCarrefourBitume = toon({ color: 0x444952, roughness: 0.76, metalness: 0.03, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const matCarrefourPaves = toon({ color: 0xaba598, roughness: 0.88, metalness: 0.02, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    this.materiauxDispose.push(matCarrefourBitume, matCarrefourPaves);
    for (const nd of this.donnees.noeuds) {
      const incidentes = this.donnees.routes.filter((r) => r.niveau === 0 && (r.noeudDepart === nd.id || r.noeudArrivee === nd.id));
      if (incidentes.length < 2) continue;
      const rMax = Math.max(...incidentes.map((r) => r.largeur)) * 0.64;
      const estPave = incidentes.every((r) => r.surface === "paves");
      const gDisc = new THREE.CircleGeometry(rMax, 24).rotateX(-Math.PI / 2);
      const mDisc = new THREE.Mesh(gDisc, estPave ? matCarrefourPaves : matCarrefourBitume);
      mDisc.position.set(nd.x, nd.y + 0.014, nd.z);
      mDisc.receiveShadow = true;
      this.groupe.add(mDisc);
      this.geometriesDispose.push(gDisc);
    }

    for (const at of [ouvrages, chevrons, trottoirs, mobilier]) {
      const geo = at.geometrie();
      if (!geo) continue;
      const m = new THREE.Mesh(geo, toon({ vertexColors: true, roughness: 0.76, metalness: 0.08 }));
      m.castShadow = at !== trottoirs;
      m.receiveShadow = true;
      this.groupe.add(m);
      this.geometriesDispose.push(geo);
      this.materiauxDispose.push(m.material);
    }
  }

  private construireBatiments() {
    for (const b of this.donnees.batiments) {
      const y = this.carte.hauteurSol(b.x, b.z);
      this.groupe.add(construireBatiment(b, y));
    }
  }

  private construireStations() {
    for (const s of this.donnees.stations) {
      this.groupe.add(construireStation(s, (x, z) => this.carte.hauteurSol(x, z)));
    }
  }

  private construireGarages() {
    for (const g of this.donnees.garages) {
      this.groupe.add(construireGarage(g, (x, z) => this.carte.hauteurSol(x, z)));
    }
  }

  private construireRelais() {
    for (const r of this.donnees.relais) {
      this.groupe.add(construireRelais(r, (x, z) => this.carte.hauteurSol(x, z)));
    }
  }

  suivre(pos: THREE.Vector3, temps: number, toutCharger = false) {
    this.tick++;
    this.eau.material.uniforms.uTemps.value = temps;
    const cx0 = Math.floor(pos.x / TAILLE_CHUNK);
    const cz0 = Math.floor(pos.z / TAILLE_CHUNK);
    let crees = 0;
    const aCreer: { cx: number; cz: number; d2: number; k: string }[] = [];

    for (let dx = -RAYON_ACTIF; dx <= RAYON_ACTIF; dx++) {
      for (let dz = -RAYON_ACTIF; dz <= RAYON_ACTIF; dz++) {
        const cx = cx0 + dx, cz = cz0 + dz;
        const k = `${cx},${cz}`;
        const exist = this.chunks.get(k);
        if (exist) exist.vu = this.tick;
        else aCreer.push({ cx, cz, d2: dx * dx + dz * dz, k });
      }
    }
    aCreer.sort((a, b) => a.d2 - b.d2);
    for (const c of aCreer) {
      if (!toutCharger && crees >= MAX_CHUNKS_FRAME) break;
      this.chunks.set(c.k, this.creerChunk(c.cx, c.cz));
      crees++;
    }

    if (this.chunks.size > MAX_CHUNKS_CACHE) {
      const tries = [...this.chunks.entries()].sort((a, b) => a[1].vu - b[1].vu);
      while (this.chunks.size > MAX_CHUNKS_CACHE && tries.length > 0) {
        const [k, ent] = tries.shift()!;
        this.groupe.remove(ent.groupe);
        ent.geoTerrain.dispose();
        for (const im of ent.ims) im.dispose();
        this.chunks.delete(k);
      }
    }
  }

  mettrePluie(v: number) {
    this.eau.material.uniforms.uPluie.value = v;
  }

  dispose() {
    for (const c of this.chunks.values()) {
      this.groupe.remove(c.groupe);
      c.geoTerrain.dispose();
      for (const im of c.ims) im.dispose();
    }
    this.chunks.clear();
    for (const g of this.geometriesDispose) g.dispose();
    for (const m of this.materiauxDispose) m.dispose();
    for (const t of this.textures) t.dispose();
    this.geometriesDispose = [];
    this.materiauxDispose = [];
    this.textures = [];
  }
}
