/** Modèle 3D d'une station-service avec auvent, pompes, marquage et totem de prix. */
import * as THREE from "three";
import { type Etapes, finir } from "./cadence.ts";
import { AtelierEtale, toon, enseigne } from "./formes.ts";
import { CARBURANTS, enRupture, jourCourant, prixCarburant, vend } from "./carburants.ts";
import type { Station } from "./stations.ts";

function textureTotem(station: Station, stations: readonly Station[]): { texture: THREE.CanvasTexture; peindre(): void } {
  const c = document.createElement("canvas"); c.width = 128; c.height = 192; const x = c.getContext("2d")!;
  /** Une ligne par carburant vendu ; un tiret quand il manque ce jour-là. */
  const peindre = () => {
    x.fillStyle = "#1d2030"; x.fillRect(0, 0, 128, 192); x.fillStyle = "#d8372f"; x.fillRect(5, 5, 118, 28);
    x.fillStyle = "#f4efe2"; x.textAlign = "center"; x.font = "bold 19px sans-serif"; x.fillText("ESSENCE", 64, 26);
    vend(station, stations).forEach((k, i) => {
      const y = 40 + i * 37, F = CARBURANTS[k], manque = enRupture(station, k, jourCourant(), stations);
      x.fillStyle = "#0e151d"; x.fillRect(5, y, 118, 33); x.fillStyle = `#${F.couleur.toString(16).padStart(6, "0")}`; x.fillRect(5, y, 6, 33);
      x.textAlign = "left"; x.fillStyle = "#f4efe2"; x.font = "bold 17px sans-serif"; x.fillText(k === "gazole" ? "Gaz." : k.toUpperCase(), 16, y + 23);
      x.textAlign = "right"; x.fillStyle = manque ? "#e07b39" : "#7fc97a"; x.font = "bold 20px sans-serif"; x.fillText(manque ? "—" : prixCarburant(station, k).toFixed(2).replace(".", ","), 119, y + 24);
    });
  };
  peindre();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  return { texture: t, peindre };
}

export const construireStation = (s: Station, hauteurSol: (x: number, z: number) => number, stations: readonly Station[] = [s]): THREE.Group => finir(etapesStation(s, hauteurSol, stations));
export function* etapesStation(s: Station, hauteurSol: (x: number, z: number) => number, stations: readonly Station[] = [s]): Etapes<THREE.Group> {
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

  // Quatre piliers d'auvent (correspondent à obstaclesStation), habillés de clair, pied protégé
  for (const x of [-3.1, 3.2]) for (const z of [-4.2, 4.2]) {
    a.galet([0.34, 4.1, 0.34], [x, 2.05, z], 0xe9ecef, [0, 0, 0], 0.06);
    a.boite([0.36, 0.5, 0.36], [x, 2.75, z], 0xd8372f);
    a.galet([0.48, 0.42, 0.48], [x, 0.21, z], 0x9aa0a6, [0, 0, 0], 0.05);
  }

  // Auvent : bandeau blanc à liseré rouge, dessous clair avec ses projecteurs encastrés
  a.galet([8.6, 0.62, 10.8], [0.05, 4.48, 0], 0xf4f5f2, [0, 0, 0], 0.09);
  a.boite([8.64, 0.17, 10.84], [0.05, 4.36, 0], 0xd8372f);
  a.boite([8.3, 0.04, 10.5], [0.05, 4.16, 0], 0xdfe4e8);
  for (const x of [-1.9, 0.05, 2]) for (const z of [-3.2, 0, 3.2]) { a.boite([0.72, 0.03, 0.72], [x, 4.135, z], 0x9aa5ae); a.boite([0.58, 0.03, 0.58], [x, 4.125, z], 0xfff6d8); }

  // Îlot en béton aux bouts arrondis, bordure claire, arceaux aux deux bouts
  const X = -3.1, vendus = vend(s, stations);
  a.boite([0.86, 0.16, 3.8], [X, 0.08, 0], 0x8d9298); for (const z of [-1.9, 1.9]) a.tube([X, 0, z], [X, 0.16, z], 0.43, 0x8d9298, 0.43, 16);
  a.boite([0.74, 0.02, 3.7], [X, 0.17, 0], 0xb9bdc0);
  for (const z of [-2.12, 2.12]) a.courbe([[X - 0.3, 0.12, z], [X - 0.3, 0.72, z], [X - 0.2, 0.86, z], [X + 0.2, 0.86, z], [X + 0.3, 0.72, z], [X + 0.3, 0.12, z]], 0.04, 0xf2b53c, 18);
  // Deux distributeurs à double face : socle, corps, écran, pistolets rangés avec leur flexible, un par carburant vendu
  for (const z of [-1.05, 1.05]) {
    a.boite([0.46, 0.12, 0.96], [X, 0.23, z], 0x2b3038);
    a.galet([0.44, 1.02, 1.0], [X, 0.8, z], 0xeef0f1, [0, 0, 0], 0.05);
    a.boite([0.462, 0.1, 1.012], [X, 0.42, z], 0xd8372f);
    a.galet([0.3, 0.62, 0.92], [X, 1.6, z], 0x2b3038, [0, 0, 0], 0.05);
    a.galet([0.4, 0.2, 1.04], [X, 1.99, z], 0xd8372f, [0, 0, 0], 0.06);
    a.boite([0.41, 0.03, 0.9], [X, 1.99, z], 0xfdf3e0);
    for (const c of [-1, 1]) {
      const bord = X + c * 0.152;
      // Écran des litres et du prix, lecteur de carte
      a.boite([0.012, 0.36, 0.56], [bord, 1.66, z - 0.12], 0x0d1a22);
      for (const [y, l] of [[1.76, 0.4], [1.66, 0.32], [1.56, 0.22]]) a.boite([0.006, 0.05, l], [bord + c * 0.008, y, z - 0.12], 0x9fe0c0);
      a.boite([0.02, 0.3, 0.2], [bord, 1.66, z + 0.31], 0x59636e); a.boite([0.012, 0.09, 0.14], [bord + c * 0.01, 1.74, z + 0.31], 0xbfe2f5); a.boite([0.012, 0.03, 0.12], [bord + c * 0.01, 1.6, z + 0.31], 0x11161c);
      const pas = 0.86 / Math.max(3, vendus.length);
      vendus.forEach((k, i) => {
        const q = z + (i - (vendus.length - 1) / 2) * pas, teinte = CARBURANTS[k].couleur, f = X + c * 0.22;
        a.boite([0.014, 0.36, pas * 0.82], [f, 1.05, q], 0x39414b); a.boite([0.016, 0.07, pas * 0.82], [f + c * 0.002, 1.22, q], teinte);
        // Pistolet : poignée de la couleur du carburant, bec vers le bas
        a.galet([0.075, 0.2, 0.06], [f + c * 0.05, 1.07, q], teinte, [0, 0, c * 0.22], 0.02);
        a.tube([f + c * 0.06, 0.98, q], [f + c * 0.015, 0.86, q], 0.014, 0xc3c9ce, 0.012, 6);
        // Flexible : part de la tête, pend le long du corps et remonte à la poignée
        a.courbe([[f - c * 0.03, 1.87, q], [f + c * 0.09, 1.7, q], [f + c * 0.13, 1.1, q + 0.02], [f + c * 0.12, 0.6, q + 0.03], [f + c * 0.09, 0.52, q + 0.01], [f + c * 0.08, 0.7, q - 0.01], [f + c * 0.06, 1.16, q]], 0.016, 0x15181d, 14);
      });
    }
  }
  // Entre les deux : seau et raclette, distributeur de papier, poubelle, extincteur
  a.tube([X, 0.17, 0.2], [X, 0.95, 0.2], 0.03, 0x6d757e, 0.03, 6); a.galet([0.22, 0.26, 0.2], [X, 1.05, 0.2], 0x2f6fb5, [0, 0, 0], 0.03);
  a.tube([X, 0.17, -0.22], [X, 0.72, -0.22], 0.15, 0x3c444d, 0.17, 12); a.tube([X, 0.72, -0.22], [X, 0.76, -0.22], 0.18, 0x23282e, 0.18, 12);
  a.tube([X + 0.24, 0.17, 0.12], [X + 0.24, 0.4, 0.12], 0.1, 0x2f6fb5, 0.12, 10); a.tube([X + 0.24, 0.3, 0.12], [X + 0.3, 0.85, 0.16], 0.012, 0xd8dce2, 0.012, 5);
  a.tube([X - 0.24, 0.17, 0.12], [X - 0.24, 0.56, 0.12], 0.07, 0xc9252b, 0.06, 10);

  // Totem de prix à l'entrée
  a.boite([0.18, 1.8, 0.18], [3.5, 0.9, 5.2], 0x39404e);
  a.boite([1.28, 1.88, 0.22], [3.5, 2.35, 5.2], 0x1d2030);
  // Panneau lumineux vert au sol
  a.boite([0.6, 0.6, 0.6], [3.5, 0.32, 5.2], 0x39404e);

  const maille = yield* a.monter();
  g.add(maille);

  const { texture: tex, peindre } = textureTotem(s, stations); let peint = jourCourant();
  const matTotem = enseigne(tex), relire = () => { if (peint !== jourCourant()) { peint = jourCourant(); peindre(); tex.needsUpdate = true; } };
  const faceAv = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.78), matTotem);
  faceAv.position.set(3.5, 2.35, 5.32);
  const faceAr = faceAv.clone();
  faceAr.position.z = 5.08;
  faceAr.rotation.y = Math.PI;
  faceAv.onBeforeRender = faceAr.onBeforeRender = relire; // au matin, les prix et les ruptures du jour
  g.add(faceAv, faceAr);

  // Petite enseigne frontale lumineuse sur l'auvent
  const band = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.06), toon({ color: 0xfff4c2 }));
  band.position.set(0, 4.62, 5.42);
  g.add(band);

  return g;
}
