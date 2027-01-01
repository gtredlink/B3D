// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Multijoueur : les voitures et motos des autres à l'image, leur nom au-dessus. */
import * as THREE from "three";
import type { FicheMoto } from "../motos.ts";
import type { FicheVoiture } from "../voitures.ts";
import { ModeleUsager } from "../modeleVoiture.ts";
import { ModeleMotoUsager } from "../modeleMotoUsager.ts";
import { LIVREES_KART } from "../karts.ts";
import { CorpsKart } from "../modeleKart.ts";
import { RAYON_ROUE } from "../trafic.ts";
import { DRAPEAUX } from "./etat.ts";
import type { Bosse, Joueur } from "./partie.ts";
import { Lisse } from "./distant.ts";

/** Kart : ceinture de pare-chocs, ni tôle à plier ni pièce à perdre. Sa « couleur » est le rang de sa livrée. */
class KartMulti {
  readonly moto = false; readonly racine: THREE.Group; private k: CorpsKart; private freine = false; private rayon: number;
  constructor(f: FicheVoiture, livree: number) { this.k = new CorpsKart(livree % LIVREES_KART.length); this.racine = this.k.groupe; this.racine.rotation.order = "YXZ"; this.rayon = f.rayonRoue; }
  approcher(d: number) { this.k.alleger(d > 35); }
  freiner(v: boolean) { this.freine = v; }
  tourner(t: number, braquage: number) { this.k.poser({ braquage, tour: (t * RAYON_ROUE) / this.rayon, freine: this.freine, interieur: false }); }
  deformer() {} reparer() {} casserFeux() {}
  abimerVitres(): boolean { return false; }
  arracher(): { objet: THREE.Object3D; nom: string }[] { return []; }
}
type Modele = ModeleUsager | ModeleMotoUsager | KartMulti;
/** Pente du sol sous les roues, dans l'axe (avant plus haut : positive) et en travers (droite plus haute : positive), rad. */
export function penteSous(sol: (x: number, z: number, y: number) => number, c: { x: number; y: number; z: number; cap: number }, [L, l]: readonly [number, number]): [number, number] {
  const s = Math.sin(c.cap), k = Math.cos(c.cap), h = (av: number, d: number) => sol(c.x + s * av + k * d, c.z - k * av + s * d, c.y);
  return [Math.atan2(h(L / 2, 0) - h(-L / 2, 0), L), Math.atan2(h(0, l / 2) - h(0, -l / 2), l)];
}
interface Vu { cle: string; m: Modele; nom: THREE.Sprite; H: number; spectre: Map<THREE.Mesh, THREE.Material | THREE.Material[]> | null; /** Hauteur sur le sol, tangage, roulis, braquage : lissés entre deux nouvelles. */ lisse: Lisse[]; /** Empattement et voie ; dernière nouvelle lue et pente du sol sous elle. */ porte: [number, number]; chez: object | null; pente: [number, number] }
const SPECTRE = new THREE.MeshBasicMaterial({ color: 0x8fb4e8, transparent: true, opacity: 0.32, depthWrite: false });
function etiquette(texte: string): THREE.Sprite {
  const e = document.createElement("canvas"), c = e.getContext("2d")!, police = "700 44px system-ui, sans-serif"; c.font = police; const l = Math.ceil(c.measureText(texte).width) + 36; e.width = l; e.height = 64;
  c.font = police; c.fillStyle = "rgba(14,18,26,.72)"; c.beginPath(); c.roundRect(0, 0, l, 64, 20); c.fill(); c.fillStyle = "#fff"; c.textBaseline = "middle"; c.textAlign = "center"; c.fillText(texte, l / 2, 34);
  const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, fog: false, toneMapped: false })); s.userData.l = l / 64; return s;
}
export interface AccesVue { scene: THREE.Scene; fiche(j: Joueur): FicheVoiture | FicheMoto | null; retirer(o: THREE.Object3D): void; sol(x: number, z: number, y: number): number }

export class VueMulti {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  /** Noms affichés au-dessus des véhicules. */ noms = true;
  private vus = new Map<string, Vu>(); private a: AccesVue;
  constructor(a: AccesVue) { this.a = a; }
  modele(j: Joueur): Modele | null { return this.vus.get(j.id)?.m ?? null; }
  /** Bâtit le véhicule d'un joueur, ou le refait s'il en a changé. */
  installer(j: Joueur) {
    const f = this.a.fiche(j), p = j.p; if (!f || !p) return; const cle = `${p.genre}/${p.vehicule}/${p.couleur}/${p.nom}`; if (this.vus.get(j.id)?.cle === cle) return; this.oter(j.id);
    const peinte = { ...f, visuel: { ...f.visuel, couleur: p.couleur } }, m: Modele = p.genre === "moto" ? new ModeleMotoUsager(peinte as FicheMoto, 0, 0.8, 2.1, true) : "kart" in f && f.kart ? new KartMulti(f as FicheVoiture, p.couleur) : new ModeleUsager(0, 0, peinte as FicheVoiture, true);
    const nom = etiquette(p.nom); this.a.scene.add(m.racine, nom); m.racine.visible = nom.visible = false; this.vus.set(j.id, { cle, m, nom, H: f.cgHauteur, spectre: null, lisse: Array.from({ length: 6 }, () => new Lisse()), porte: [f.empattement, "voie" in f ? f.voie : 1], chez: null, pente: [0, 0] });
  }
  oter(id: string) { const q = this.vus.get(id); if (!q) return; this.normal(q); this.a.scene.remove(q.nom); q.nom.material.map?.dispose(); q.nom.material.dispose(); if (q.m instanceof KartMulti) this.a.scene.remove(q.m.racine); else this.a.retirer(q.m.racine); this.vus.delete(id); }
  vider() { for (const id of [...this.vus.keys()]) this.oter(id); }
  private normal(q: Vu) { if (!q.spectre) return; for (const [o, m] of q.spectre) o.material = m; q.spectre = null; }
  /** Joueur en pause ou dont la liaison coupe : translucide, on passe au travers. */
  private voiler(q: Vu) { if (q.spectre) return; q.spectre = new Map(); q.m.racine.traverse((o) => { if (o instanceof THREE.Mesh) { q.spectre!.set(o, o.material); o.material = SPECTRE; } }); }
  bosse(j: Joueur, b: Bosse): Modele | null { const q = this.vus.get(j.id); if (!q) return null; this.normal(q); q.m.deformer(b.x, b.z, b.nx, b.nz, b.force); return q.m; }
  reparer(j: Joueur) { const q = this.vus.get(j.id); if (q) { this.normal(q); q.m.reparer(); } }
  /** Pose chaque voiture à l'instant `t` de l'horloge commune (ms). */
  suivre(joueurs: Iterable<Joueur>, t: number, dt: number, oeil: THREE.Vector3) {
    for (const j of joueurs) {
      const q = this.vus.get(j.id), d = j.distant, e = d?.etat; if (!q) continue; if (!d || !e) { q.m.racine.visible = q.nom.visible = false; continue; }
      d.avancer(t); const c = d.corps, r = q.m.racine, [haut, tang, roul, braq, long, trav] = q.lisse, y = this.a.sol(c.x, c.z, c.y) + haut.suivre(e.y - this.a.sol(e.x, e.z, e.y), dt, 0.03, 1.5), u = Math.hypot(c.vx, c.vz), av = Math.sin(c.cap) * c.vx - Math.cos(c.cap) * c.vz;
      if (d.absent(t) || e.drapeaux & DRAPEAUX.protege) this.voiler(q); else this.normal(q);
      const metres = e.tour + av * Math.max(0, (t - e.t) / 1000);
      r.visible = true;
      if (q.m.moto) { r.position.set(c.x, y - q.H, c.z); r.rotation.set(0, -c.cap, 0); q.m.pencher(c.cap, u, (e.drapeaux & DRAPEAUX.chute) !== 0, dt); }
      else {
        // La caisse suit la route d'ici, là où on la voit ; du propriétaire ne vient que le travail de sa suspension.
        if (q.chez !== e) { q.chez = e; q.pente = penteSous(this.a.sol, e, q.porte); }
        const ici = penteSous(this.a.sol, c, q.porte);
        r.rotation.set(long.suivre(ici[0], dt, 0.02, 1) + tang.suivre(e.tangage - q.pente[0], dt, 0.03, 1), -c.cap, trav.suivre(ici[1], dt, 0.02, 1) - roul.suivre(e.roulis + q.pente[1], dt, 0.03, 1)); r.position.set(0, -q.H, 0).applyEuler(r.rotation); r.position.x += c.x; r.position.y += y; r.position.z += c.z; }
      const loin = oeil.distanceTo(r.position); if ("approcher" in q.m) q.m.approcher(loin);
      if (!q.spectre) { q.m.freiner((e.drapeaux & DRAPEAUX.frein) !== 0); if ("appeler" in q.m) q.m.appeler((e.drapeaux & DRAPEAUX.appel) !== 0); q.m.tourner(metres / RAYON_ROUE, braq.suivre(e.braquage, dt, 0.03)); }
      // Taille lue à l'écran presque constante, jusqu'à 400 m.
      const h = Math.min(4.5, Math.max(0.15, loin * 0.012)); q.nom.visible = this.noms && loin > 5 && loin < 400; q.nom.scale.set(h * q.nom.userData.l, h, 1); q.nom.position.set(r.position.x, r.position.y + 1.75 + h * 0.6, r.position.z);
    }
  }
}
