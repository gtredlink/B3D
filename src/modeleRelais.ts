/** Décors 3D des points relais colis et balises lumineuses animées des livraisons actives. */
import * as THREE from "three";
import { Atelier } from "./formes.ts";
import { estTaxi, RAYON_RELAIS, type MissionLivraison, type PointRelais } from "./livraisons.ts";

function texturePanneauRelais(nom: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#102838";
  ctx.fillRect(0, 0, 256, 96);
  ctx.fillStyle = "#3bc6c9";
  ctx.fillRect(0, 76, 256, 20);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 30px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("RELAIS COLIS", 128, 38);
  ctx.fillStyle = "#f5b83d";
  ctx.font = "600 18px system-ui, -apple-system, sans-serif";
  ctx.fillText(nom.slice(0, 22), 128, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/** Petit décor non bloquant d'un point relais : zone marquée + caisses/palette hors voie + panneau. */
export function construireRelais(r: PointRelais, hauteurSol: (x: number, z: number) => number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(r.x, hauteurSol(r.x, r.z), r.z);
  g.rotation.y = -r.cap;

  const a = new Atelier();
  // Zone de chargement peinte au sol (bordure discrète)
  a.boite([3.8, 0.03, 0.16], [0, 0.03, -2.8], 0x3bc6c9);
  a.boite([3.8, 0.03, 0.16], [0, 0.03, 2.8], 0x3bc6c9);
  a.boite([0.16, 0.03, 5.7], [-1.9, 0.03, 0], 0x3bc6c9);
  a.boite([0.16, 0.03, 5.7], [1.9, 0.03, 0], 0x3bc6c9);

  // Palette + caisses rangées sur le côté (hors zone de passage centrale)
  a.boite([1.8, 0.18, 2.6], [3.3, 0.09, 0], 0x9c7444);
  a.boite([0.95, 0.85, 0.95], [3.1, 0.6, -0.55], 0xc89d66);
  a.boite([0.8, 0.65, 0.85], [3.5, 0.5, 0.6], 0xb88b52);
  a.boite([0.65, 0.55, 0.65], [3.2, 1.25, -0.5], 0xd4ae78);
  // Mât du panneau
  a.boite([0.14, 2.9, 0.14], [3.4, 1.45, -1.85], 0x2c3645);
  g.add(a.maillage());

  const mat = new THREE.MeshBasicMaterial({ map: texturePanneauRelais(r.nom) });
  const av = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.78), mat);
  av.position.set(3.4, 3.05, -1.76);
  const ar = av.clone();
  ar.position.z = -1.94;
  ar.rotation.y = Math.PI;
  g.add(av, ar);

  return g;
}

interface SlotBalise {
  groupe: THREE.Group;
  anneau: THREE.Mesh;
  colonne: THREE.Mesh;
  fleche: THREE.Mesh;
  matAnneau: THREE.MeshBasicMaterial;
  matColonne: THREE.MeshBasicMaterial;
  matFleche: THREE.MeshBasicMaterial;
}

const MAX_BALISES = 10;

/** Balises 3D lumineuses pour prises de colis (cyan/vert) et livraisons (or/ambre). */
export class BalisesLivraison {
  private slots: SlotBalise[] = [];
  private clients: THREE.Group[] = [];

  constructor(scene: THREE.Scene) {
    const geoAnneau = new THREE.RingGeometry(RAYON_RELAIS * 0.68, RAYON_RELAIS * 0.82, 32).rotateX(-Math.PI / 2);
    const geoColonne = new THREE.CylinderGeometry(RAYON_RELAIS * 0.68, RAYON_RELAIS * 0.74, 34, 24, 1, true);
    const geoFleche = new THREE.ConeGeometry(1.9, 4.2, 4).rotateX(Math.PI);

    for (let i = 0; i < MAX_BALISES; i++) {
      const matAnneau = new THREE.MeshBasicMaterial({ color: 0x3bc6c9, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false });
      const matColonne = new THREE.MeshBasicMaterial({ color: 0x3bc6c9, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
      const matFleche = new THREE.MeshBasicMaterial({ color: 0x3bc6c9 });
      const anneau = new THREE.Mesh(geoAnneau, matAnneau);
      const colonne = new THREE.Mesh(geoColonne, matColonne);
      colonne.position.y = 17;
      const fleche = new THREE.Mesh(geoFleche, matFleche);
      fleche.position.y = 11;
      const groupe = new THREE.Group();
      groupe.add(anneau, colonne, fleche);
      groupe.visible = false;
      scene.add(groupe);
      this.slots.push({ groupe, anneau, colonne, fleche, matAnneau, matColonne, matFleche });
    }
    for (let i = 0; i < 4; i++) {
      const c = this.construireClient(i);
      c.visible = false;
      scene.add(c);
      this.clients.push(c);
    }
  }

  private construireClient(i: number): THREE.Group {
    const a = new Atelier();
    const [haut, bas] = [[0xc9322c, 0x2c3645], [0x245ca0, 0x5a4a3c], [0xf5b83d, 0x24262c], [0x3a8f5c, 0x3d4a63]][i];
    for (const x of [-0.11, 0.11]) a.tube([x, 0.02, 0], [x, 0.86, 0], 0.085, bas);
    a.tube([0, 0.84, 0], [0, 1.42, 0], 0.17, haut, 0.21);
    a.tube([-0.25, 1.38, 0], [-0.3, 0.84, 0.05], 0.055, haut);
    // Bras levé pour héler le véhicule
    a.tube([0.25, 1.38, 0], [0.46, 1.86, -0.08], 0.055, haut);
    a.bille(0.125, [0, 1.62, 0], 0xd9a47c);
    const g = new THREE.Group();
    g.add(a.maillage());
    return g;
  }

  suivre(actives: readonly MissionLivraison[], hauteurSol: (x: number, z: number) => number, temps: number) {
    let idx = 0;
    for (const m of actives) {
      if (idx >= MAX_BALISES) break;
      const s = this.slots[idx++];
      const estPrise = m.statut === "a_recuperer";
      const cible = estPrise ? m.depart : m.arrivee;
      const col = estPrise ? 0x3bc6c9 : 0xf5b83d;
      s.matAnneau.color.setHex(col);
      s.matColonne.color.setHex(col);
      s.matFleche.color.setHex(col);
      s.groupe.position.set(cible.x, hauteurSol(cible.x, cible.z) + 0.12, cible.z);
      s.fleche.position.y = 9.5 + Math.sin(temps * 3.4 + idx) * 1.4;
      s.fleche.rotation.y = temps * 1.8;
      const pulse = 1 + Math.sin(temps * 4.2 + idx) * 0.06;
      s.anneau.scale.setScalar(pulse);
      s.groupe.visible = true;
    }
    const attente = actives.find((m) => estTaxi(m) && m.statut === "a_recuperer");
    this.clients.forEach((c, i) => {
      c.visible = !!attente && i < attente.passagers;
      if (!attente || !c.visible) return;
      const r = attente.depart, la = -2.6, lo = -1.2 + i * 0.8;
      const x = r.x + Math.sin(r.cap) * lo + Math.cos(r.cap) * la, z = r.z - Math.cos(r.cap) * lo + Math.sin(r.cap) * la;
      c.position.set(x, hauteurSol(x, z), z);
      c.rotation.y = -r.cap + Math.PI / 2 + Math.sin(temps * 1.3 + i * 2) * 0.25;
    });
    for (let i = idx; i < MAX_BALISES; i++) {
      this.slots[i].groupe.visible = false;
    }
  }
}
