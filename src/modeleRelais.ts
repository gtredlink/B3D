// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Décors 3D des points relais colis et balises lumineuses animées des livraisons actives. */
import * as THREE from "three";
import { type Etapes, finir } from "./cadence.ts";
import { AtelierEtale, enseigne } from "./formes.ts";
import { ModelePietons } from "./modelePietons.ts";
import { flaner, humeur } from "./flanerie.ts";
import { type Pieton, tirerTenue } from "./pietons.ts";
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
export const construireRelais = (r: PointRelais, hauteurSol: (x: number, z: number) => number): THREE.Group => finir(etapesRelais(r, hauteurSol));
export function* etapesRelais(r: PointRelais, hauteurSol: (x: number, z: number) => number): Etapes<THREE.Group> {
  const g = new THREE.Group();
  g.position.set(r.x, hauteurSol(r.x, r.z), r.z);
  g.rotation.y = -r.cap;

  const a = new AtelierEtale();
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
  g.add(yield* a.monter());

  const mat = enseigne(texturePanneauRelais(r.nom));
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
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private slots: SlotBalise[] = [];
  /** Clients qui attendent : les mêmes silhouettes que les passants, habillées d'après la mission. */
  private clients = new ModelePietons(4);
  private gens: Pieton[] = [];
  private attendue = "";

  private tClients = 0;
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
    scene.add(this.clients.racine);
  }

  suivre(actives: readonly MissionLivraison[], hauteurSol: (x: number, z: number) => number, temps: number, pluie = false) {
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
    if ((attente?.id ?? "") !== this.attendue) {
      this.attendue = attente?.id ?? "";
      let h = 7 + (attente?.titre ?? "").split("").reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 0);
      const hasard = () => (h = (h * 16807 + 11) % 2147483647) / 2147483647, r = attente?.depart, bord = r?.bord;
      // Devant l'abri, tournés vers la route ; aux relais (piste d'essai), entre la route et l'aire
      this.gens = r ? Array.from({ length: attente!.passagers }, (_, i) => {
        const la = bord ? bord + 0.42 : -2.6, lo = (bord ? 0.9 : -1.2) + i * (bord ? 0.62 : 0.8), x = r.x + Math.sin(r.cap) * lo + Math.cos(r.cap) * la, z = r.z - Math.cos(r.cap) * lo + Math.sin(r.cap) * la;
        return { actif: true, x, y: hauteurSol(x, z), z, cap: r.cap + (bord ? -1 : 1) * Math.PI / 2, phase: 0, vit: 0, s: i * 2, sens: i % 2 ? 1 : -1, pose: i ? (["discute", "telephone", "discute"] as const)[i - 1] : "hele", tenue: tirerTenue(hasard), droit: 1, ...humeur(hasard) } as Pieton;
      }) : [];
      if (!this.gens.length) this.clients.suivre(this.gens, temps);
    }
    const dt = Math.max(0, Math.min(0.1, temps - this.tClients)); this.tClients = temps;
    for (const g of this.gens) flaner(g, dt, Math.random, false);
    if (this.gens.length) this.clients.suivre(this.gens, temps, pluie);
    for (let i = idx; i < MAX_BALISES; i++) {
      this.slots[i].groupe.visible = false;
    }
  }
}
