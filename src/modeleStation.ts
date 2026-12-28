/** Modèle 3D d'une station-service avec auvent, pompes, marquage et totem de prix. */
import * as THREE from "three";
import { type Etapes, finir } from "./cadence.ts";
import { AtelierEtale, toon } from "./formes.ts";
import type { Station } from "./stations.ts";

function textureTotem(station: Station): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 48;
  c.height = 72;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#1d2030";
  ctx.fillRect(0, 0, 48, 72);
  ctx.fillStyle = "#d8372f";
  ctx.fillRect(2, 2, 44, 16);
  ctx.fillStyle = "#f4efe2";
  ctx.font = "bold 9px monospace";
  ctx.textAlign = "center";
  ctx.fillText("ESSENCE", 24, 13);
  ctx.fillStyle = "#0e151d";
  ctx.fillRect(4, 24, 40, 20);
  ctx.fillStyle = "#7fc97a";
  ctx.font = "bold 11px monospace";
  const prix = station.prixEssence ? `${station.prixEssence.toFixed(2).replace(".", ",")}€` : "SP95";
  ctx.fillText(prix, 24, 38);
  ctx.fillStyle = "#f2b53c";
  ctx.fillRect(4, 50, 40, 14);
  ctx.fillStyle = "#1d2030";
  ctx.font = "bold 8px monospace";
  ctx.fillText("24H/24", 24, 60);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  return t;
}

export const construireStation = (s: Station, hauteurSol: (x: number, z: number) => number): THREE.Group => finir(etapesStation(s, hauteurSol));
export function* etapesStation(s: Station, hauteurSol: (x: number, z: number) => number): Etapes<THREE.Group> {
  const g = new THREE.Group();
  const y = hauteurSol(s.x, s.z);
  g.position.set(s.x, y, s.z);
  // La station est posée sur la bretelle bitumée : elle en épouse la pente longitudinale
  const sin = Math.sin(s.cap), cos = Math.cos(s.cap);
  const pente = Math.atan2(hauteurSol(s.x + sin * 5, s.z - cos * 5) - hauteurSol(s.x - sin * 5, s.z + cos * 5), 10);
  g.rotation.order = "YXZ";
  g.rotation.set(pente, -s.cap, 0);

  const a = new AtelierEtale();
  // Zone d'arrêt peinte en jaune autour de (0, 0)
  a.boite([3.2, 0.015, 0.14], [0, 0.045, -2.5], 0xf2b53c);
  a.boite([3.2, 0.015, 0.14], [0, 0.045, 2.5], 0xf2b53c);
  a.boite([0.14, 0.015, 5.1], [-1.6, 0.045, 0], 0xf2b53c);
  a.boite([0.14, 0.015, 5.1], [1.6, 0.045, 0], 0xf2b53c);

  // Quatre piliers d'auvent (correspondent à obstaclesStation)
  for (const x of [-3.1, 3.2]) {
    for (const z of [-4.2, 4.2]) {
      a.boite([0.38, 4.1, 0.38], [x, 2.05, z], 0xd8dce2);
      a.boite([0.46, 0.45, 0.46], [x, 0.25, z], 0xf2b53c);
    }
  }

  // Auvent rouge/blanc/bleu
  a.boite([8.4, 0.36, 10.6], [0.05, 4.25, 0], 0xf4efe2);
  a.boite([8.54, 0.32, 10.74], [0.05, 4.55, 0], 0xd8372f);
  a.boite([8.6, 0.14, 10.8], [0.05, 4.32, 0], 0x2d4f7f);
  // Sous-plafond éclairé
  a.boite([1.8, 0.05, 3.4], [0, 4.06, 0], 0xfff6d0);

  // Îlot de pompes à gauche de la voie de ravitaillement
  a.boite([0.9, 0.18, 4.6], [-3.1, 0.09, 0], 0x7b8088);
  for (const z of [-1.25, 1.25]) {
    a.boite([0.52, 1.65, 0.62], [-3.1, 1.0, z], 0xf4efe2);
    a.boite([0.54, 0.34, 0.64], [-3.1, 1.68, z], 0xd8372f);
    a.boite([0.56, 0.12, 0.66], [-3.1, 1.44, z], 0x2d4f7f);
    a.boite([0.56, 0.24, 0.36], [-3.1, 1.18, z], 0x162430);
    // Tuyau et pistolet
    a.boite([0.1, 0.45, 0.08], [-2.78, 1.05, z + 0.12], 0x1d2028);
    a.courbe([[-2.8, 1.22, z + 0.22], [-2.68, 0.78, z + 0.28], [-2.82, 0.62, z + 0.05]], 0.025, 0x1d2028, 8);
  }

  // Totem de prix à l'entrée
  a.boite([0.18, 1.8, 0.18], [3.5, 0.9, 5.2], 0x39404e);
  a.boite([1.28, 1.88, 0.22], [3.5, 2.35, 5.2], 0x1d2030);
  // Panneau lumineux vert au sol
  a.boite([0.6, 0.6, 0.6], [3.5, 0.32, 5.2], 0x39404e);

  const maille = yield* a.monter();
  g.add(maille);

  const tex = textureTotem(s);
  const matTotem = new THREE.MeshBasicMaterial({ map: tex });
  const faceAv = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.78), matTotem);
  faceAv.position.set(3.5, 2.35, 5.32);
  const faceAr = faceAv.clone();
  faceAr.position.z = 5.08;
  faceAr.rotation.y = Math.PI;
  g.add(faceAv, faceAr);

  // Petite enseigne frontale lumineuse sur l'auvent
  const band = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.06), toon({ color: 0xfff4c2 }));
  band.position.set(0, 4.35, 5.4);
  g.add(band);

  return g;
}
