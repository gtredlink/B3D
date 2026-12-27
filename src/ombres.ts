/**
 * Ombres de contact réalistes (ambient occlusion + taches sombres sous chaque pneu)
 * pour ancrer visuellement la moto, la voiture et la circulation sur le sol.
 */
import * as THREE from "three";
import { borne } from "./physique/maths.ts";

let texVoitureCache: THREE.CanvasTexture | null = null;
let texMotoCache: THREE.CanvasTexture | null = null;

function creerTexture(largeur: number, hauteur: number, peindre: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = largeur;
  c.height = hauteur;
  const ctx = c.getContext("2d")!;
  peindre(ctx, largeur, hauteur);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  return t;
}

function ovaleDoux(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, alphaCoeur: number, rgb = "6,9,16") {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0.08, 0, 0, 1.0);
  g.addColorStop(0.0, `rgba(${rgb},${alphaCoeur})`);
  g.addColorStop(0.58, `rgba(${rgb},${(alphaCoeur * 0.62).toFixed(3)})`);
  g.addColorStop(1.0, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 1.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function textureOmbreVoiture(): THREE.CanvasTexture {
  if (texVoitureCache) return texVoitureCache;
  texVoitureCache = creerTexture(128, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    // Grande occlusion ambiante sous le châssis
    ovaleDoux(ctx, w * 0.5, h * 0.5, w * 0.49, h * 0.48, 0.72, "8,12,20");
    // 4 taches de contact plus marquées sous les pneus
    const xs = [w * 0.22, w * 0.78];
    const ys = [h * 0.23, h * 0.77];
    for (const x of xs) for (const y of ys) ovaleDoux(ctx, x, y, w * 0.17, h * 0.12, 0.90, "4,6,12");
  });
  return texVoitureCache;
}

export function textureOmbreMoto(): THREE.CanvasTexture {
  if (texMotoCache) return texMotoCache;
  texMotoCache = creerTexture(128, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    // Ombre centrale étroite (moteur + pilote)
    ovaleDoux(ctx, w * 0.5, h * 0.5, w * 0.40, h * 0.46, 0.64, "8,12,20");
    // Contact net pneu avant & pneu arrière
    ovaleDoux(ctx, w * 0.5, h * 0.22, w * 0.22, h * 0.15, 0.92, "4,6,12");
    ovaleDoux(ctx, w * 0.5, h * 0.78, w * 0.24, h * 0.15, 0.92, "4,6,12");
  });
  return texMotoCache;
}

export class OmbreContact {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private baseL = 1;
  private baseP = 1;

  constructor(type: "moto" | "voiture", largeur: number, longueur: number) {
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      map: type === "moto" ? textureOmbreMoto() : textureOmbreVoiture(),
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.renderOrder = 2;
    this.mesh.frustumCulled = false;
    this.mesh.rotation.order = "YXZ";
    this.reglerTaille(largeur, longueur);
  }

  reglerTaille(largeur: number, longueur: number) {
    this.baseL = largeur;
    this.baseP = longueur;
    this.mesh.scale.set(largeur, 1, longueur);
  }

  suivre(
    x: number,
    z: number,
    cap: number,
    solY: number,
    degagement: number,
    penteLong: number,
    devers: number,
    roulis: number,
    estPluie: boolean,
  ) {
    // Léger décalage latéral dans le sens de l'inclinaison à moto
    const decLat = Math.sin(roulis) * 0.22;
    this.mesh.position.set(
      x + Math.cos(cap) * decLat,
      solY + 0.024,
      z + Math.sin(cap) * decLat,
    );
    this.mesh.rotation.set(penteLong, -cap, -devers);

    // Quand le véhicule s'élève (saut / wheeling), l'ombre s'élargit légèrement et s'estompe
    const d = Math.max(0, degagement);
    const kTaille = 1 + Math.min(0.45, d * 0.25);
    this.mesh.scale.set(this.baseL * kTaille, 1, this.baseP * kTaille);
    const opBase = estPluie ? 0.78 : 0.94;
    this.mesh.material.opacity = borne(opBase * Math.exp(-d * 0.65), 0.12, opBase);
  }
}

export function creerOmbreUsager(largeur: number, longueur: number, moto = false): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(largeur, longueur).rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: moto ? textureOmbreMoto() : textureOmbreVoiture(),
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.y = 0.024;
  m.renderOrder = 2;
  return m;
}
