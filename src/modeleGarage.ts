/** Modèle 3D HD d'un garage / atelier de préparation en bord de route. */
import * as THREE from "three";
import { Atelier, toon } from "./formes.ts";
import type { Garage } from "./garage.ts";

/** Enseigne « Garage AD » : lettres AD dessinées en grand dans un cartouche, sobre, sans reprise d'un logo existant. */
function textureEnseigne(g: Garage): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#f3f5f7";
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = "#16335c";
  ctx.fillRect(0, 0, 512, 10);
  ctx.fillRect(0, 118, 512, 10);
  // Cartouche bleu nuit avec les lettres AD
  ctx.fillRect(18, 22, 132, 84);
  ctx.fillStyle = "#f3f5f7";
  ctx.font = "900 78px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("AD", 84, 68);
  ctx.fillStyle = "#c62f2a";
  ctx.fillRect(18, 100, 132, 6);
  ctx.fillStyle = "#16335c";
  ctx.textAlign = "left";
  ctx.font = "800 40px system-ui, -apple-system, sans-serif";
  ctx.fillText("GARAGE AD", 172, 50);
  ctx.fillStyle = "#4a5565";
  ctx.font = "600 24px system-ui, -apple-system, sans-serif";
  ctx.fillText(g.nom.replace(/^Garage AD\s*/i, "").toUpperCase().slice(0, 22), 174, 92);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  return t;
}

export function construireGarage(g: Garage, hauteurSol: (x: number, z: number) => number): THREE.Group {
  const grp = new THREE.Group();
  const y = hauteurSol(g.x, g.z);
  grp.position.set(g.x, y, g.z);
  // Le garage est posé sur sa bretelle bitumée : il en épouse la pente longitudinale
  const sin = Math.sin(g.cap), cos = Math.cos(g.cap);
  const pente = Math.atan2(hauteurSol(g.x + sin * 5, g.z - cos * 5) - hauteurSol(g.x - sin * 5, g.z + cos * 5), 10);
  grp.rotation.order = "YXZ";
  grp.rotation.set(pente, -g.cap, 0);

  const a = new Atelier();
  // Seuil béton sous l'atelier (la baie d'accueil est sur le bitume de la bretelle)
  a.boite([4.6, 0.5, 11.2], [5.2, -0.15, 0], 0x8d959e);
  // Marquage bleu/orange de la baie de stationnement centrée sur (0, 0)
  a.boite([4.2, 0.02, 0.18], [0, 0.05, -3.2], 0x16335c);
  a.boite([4.2, 0.02, 0.18], [0, 0.05, 3.2], 0x16335c);
  a.boite([0.18, 0.02, 6.6], [-2.1, 0.05, 0], 0xc62f2a);
  a.boite([0.18, 0.02, 6.6], [2.1, 0.05, 0], 0xc62f2a);

  // Bâtiment principal de l'atelier à droite (correspond à obstaclesGarage : la = 5.2, dl = 1.9, dL = 5.2)
  a.boite([3.8, 5.2, 10.4], [5.2, 2.6, 0], 0xdce2e8);
  // Deux grandes portes de garage sectionnelles
  for (const z of [-2.4, 2.4]) {
    a.boite([0.14, 3.3, 3.4], [3.28, 1.65, z], 0x2d3a4b);
    for (let h = 0.6; h <= 2.9; h += 0.55) {
      a.boite([0.18, 0.06, 3.3], [3.27, h, z], 0x1d2633);
    }
  }
  // Établi rouge et pile de pneus sous l'auvent
  a.boite([0.85, 1.0, 2.4], [2.85, 0.5, -4.4], 0x16335c);
  for (let i = 0; i < 4; i++) a.rouleau(0.36, 0.24, [2.75, 0.25 + i * 0.25, 4.5], 0x24262c, 14);
  // Colonnes de pont élévateur orange décoratives contre le mur
  a.boite([0.32, 3.6, 0.32], [2.5, 1.8, -1.6], 0xc62f2a);
  a.boite([0.32, 3.6, 0.32], [2.5, 1.8, 1.6], 0xc62f2a);

  // Deux piliers d'auvent à gauche (correspond à obstaclesGarage : la = -3.4)
  for (const z of [-4.8, 4.8]) {
    a.boite([0.46, 4.8, 0.46], [-3.4, 2.4, z], 0x243447);
    a.boite([0.56, 0.65, 0.56], [-3.4, 0.35, z], 0xc62f2a);
  }

  // Grand auvent bleu acier avec bandeau orange
  a.boite([11.8, 0.48, 11.4], [1.9, 5.05, 0], 0x16335c);
  a.boite([12.0, 0.28, 11.6], [1.9, 4.78, 0], 0xc62f2a);
  // Néons sous plafond
  for (const z of [-2.4, 2.4]) a.boite([4.0, 0.08, 0.36], [0, 4.76, z], 0xfff6d8);

  grp.add(a.maillage());

  // Enseignes HD sur les deux façades (avant et arrière)
  const tex = textureEnseigne(g);
  const matSign = new THREE.MeshBasicMaterial({ map: tex });
  const signAv = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.4), matSign);
  signAv.position.set(1.2, 5.85, 5.55);
  const signAr = signAv.clone();
  signAr.position.z = -5.55;
  signAr.rotation.y = Math.PI;
  grp.add(signAv, signAr);

  // Petite bande lumineuse d'accueil
  const bord = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.56, 0.14), toon({ color: 0x16335c }));
  bord.position.set(1.2, 5.85, 5.46);
  const bord2 = bord.clone();
  bord2.position.z = -5.46;
  grp.add(bord, bord2);

  return grp;
}
