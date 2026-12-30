/** Radars fixes, contrôles de police et boîtier d'alerte dans le monde ouvert. Un seul point de branchement pour `main.ts`. */
import * as THREE from "three";
import { franchit, placerRadars, posteDevant, type Poste, type Radar, type RadarFeu, radarsFeux } from "./carte/radars.ts";
import type { Carte } from "./carte/types.ts";
import type { Obstacle } from "./chocs.ts";
import { humeur } from "./flanerie.ts";
import { Gyrophares } from "./gyrophares.ts";
import { gabaritExpo, ModeleUsager } from "./modeleVoiture.ts";
import { type Pieton, type Tenue, tirerTenue } from "./pietons.ts";
import { type EvenementPolice, Patrouille } from "./police.ts";
import { voitureParId } from "./voitures.ts";

export interface JoueurPolice { x: number; z: number; y: number; cap: number; vitesse: number; gabarit: { demiLargeur: number; demiLongueur: number } }
interface Contexte {
  /** Radar franchi trop vite : vitesse mesurée et limite, km/h. */ flasher(mesure: number, limite: number): void;
  evenement(e: EvenementPolice): void;
  /** Avertissement du boîtier. */ prevenir(texte: string): void;
  limite(p: Poste): number;
  sol(x: number, z: number): number;
  route(): string | undefined;
}
const FICHE = "belvedere", BLEU = 0x1b2a44;
const mat = (color: number, roughness = 0.6, metalness = 0.1) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
function toile(l: number, h: number, peindre: (c: CanvasRenderingContext2D) => void) {
  const e = document.createElement("canvas"); e.width = l; e.height = h; peindre(e.getContext("2d")!); const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** Panneau d'annonce : une voiture prise dans les ondes d'un appareil. */
const dessinPanneau = () => toile(256, 256, (c) => {
  c.fillStyle = "#15171c"; c.fillRect(0, 0, 256, 256); c.fillStyle = "#f6f4ee"; c.fillRect(8, 8, 240, 240);
  c.fillStyle = c.strokeStyle = "#15171c"; c.lineWidth = 9; c.lineCap = "round";
  c.fillRect(38, 34, 34, 44); for (const r of [34, 56, 78]) { c.beginPath(); c.arc(74, 56, r, -0.15, 0.95); c.stroke(); }
  c.beginPath(); c.roundRect(112, 122, 108, 34, 9); c.fill(); c.beginPath(); c.moveTo(130, 124); c.lineTo(144, 98); c.lineTo(188, 98); c.lineTo(204, 124); c.fill();
  c.fillStyle = "#f6f4ee"; c.beginPath(); c.moveTo(143, 121); c.lineTo(151, 105); c.lineTo(182, 105); c.lineTo(192, 121); c.fill();
  c.fillStyle = "#15171c"; for (const x of [138, 194]) { c.beginPath(); c.arc(x, 158, 13, 0, 7); c.fill(); }
  c.font = "800 27px system-ui, sans-serif"; c.textAlign = "center"; c.fillText("CONTRÔLES", 128, 204); c.fillText("AUTOMATIQUES", 128, 232);
});
const dessinFlanc = () => toile(512, 128, (c) => {
  c.fillStyle = "#1c3f94"; c.fillRect(0, 30, 512, 62); c.fillStyle = "#c8202c"; c.fillRect(0, 98, 512, 14);
  c.fillStyle = "#f7f8fa"; c.font = "800 56px system-ui, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("POLICE", 256, 63);
});
const tenue = (): Tenue => ({ ...tirerTenue(Math.random, { age: "adulte", milieu: "travail" }), haut: BLEU, col: BLEU, rayures: null, manches: "longues", dessus: 0xd6e02a, dessusManches: false, bande: 0xeef1f3, jambes: "pantalon", bas: BLEU, couvre: "casquette", teinteCouvre: BLEU, chaussures: 0x15171b, pieds: "fermes", sac: "aucun", canne: false, averse: "rien" });

export class ViePolice {
  /** Densité des radars, `DENSITES`. */ densite = 1;
  radars: Radar[] = []; feux: RadarFeu[] = []; patrouille = new Patrouille();
  private carte: Carte | null = null; private scene: THREE.Object3D; private c: Contexte; private decor: THREE.Group | null = null;
  private voiture: { racine: THREE.Group; modele: ModeleUsager; gyro: Gyrophares; dl: number; dL: number } | null = null;
  private agent: Pieton | null = null; private chemin: [number, number][] = []; private retour = false;
  private ax = NaN; private az = 0; private eclair = 0; private lueur: THREE.Sprite | null = null; private prevenus = new Set<string>(); private boite: Obstacle | null = null; private bornes: Obstacle[] = [];
  constructor(scene: THREE.Object3D, c: Contexte) { this.scene = scene; this.c = c; }

  /** Change de monde ; `null` ou carte sans circulation : plus rien. */
  installer(carte: Carte | null) { this.carte = carte && !carte.estPiste && !carte.circuit ? carte : null; this.retirerRadars(); this.patrouille.annuler(); this.agent = null; this.ax = NaN; this.prevenus.clear(); this.montrer(); }
  get gens(): readonly Pieton[] { return this.agent ? [this.agent] : []; }
  get sirene() { return this.patrouille.sirene; }
  regler(densite: number, frequence: number) { this.patrouille.frequence = frequence; if (densite !== this.densite) { this.densite = densite; this.retirerRadars(); this.prevenus.clear(); } }
  private retirerRadars() {
    if (!this.decor) return; this.scene.remove(this.decor); this.decor.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); this.decor = null; this.lueur = null; this.radars = []; this.feux = []; this.bornes = [];
  }
  private poserRadars() {
    this.radars = placerRadars(this.carte!, this.densite); const g = (this.decor = new THREE.Group()), gris = mat(0x9aa1a8, 0.5, 0.4), noir = mat(0x101216, 0.15, 0.2), jaune = mat(0xe2b714), face = new THREE.MeshStandardMaterial({ map: dessinPanneau(), roughness: 0.5 });
    const boite = (p: THREE.Object3D, m: THREE.Material, l: number, h: number, e: number, y: number, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(l, h, e), m); o.position.set(0, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
    for (const r of this.radars) {
      const a = new THREE.Group(); a.position.set(r.px, r.py, r.pz); a.rotation.y = -Math.atan2(r.tx, -r.tz);
      // Repère de la route : +z est du côté d'où l'on arrive.
      boite(a, gris, 0.5, 0.12, 0.5, 0.06); boite(a, gris, 0.34, 0.95, 0.3, 0.55); boite(a, gris, 0.66, 0.72, 0.56, 1.36); boite(a, jaune, 0.67, 0.07, 0.57, 1.04); boite(a, noir, 0.46, 0.36, 0.02, 1.42, r.face ? 0.285 : -0.285); g.add(a); // de dos, l'objectif regarde les véhicules qui s'éloignent
      const p = new THREE.Group(), q = r.panneau; p.position.set(q.x, q.y, q.z); p.rotation.y = -Math.atan2(q.tx, -q.tz);
      const mat2 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.9, 8), gris); mat2.position.y = 1.45; mat2.castShadow = true; p.add(mat2); boite(p, gris, 0.92, 0.92, 0.03, 2.5, 0.045);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), face); f.position.set(0, 2.5, 0.062); p.add(f); g.add(p);
      this.bornes.push({ x: r.px, z: r.pz, r: 0.36, nom: "un radar", pose: r.py }, { x: q.x, z: q.z, r: 0.07, nom: "un panneau", pose: q.y });
    }
    this.feux = radarsFeux(this.carte!, Math.max(1, Math.round(3 * this.densite)));
    for (const r of this.feux) {
      const a = new THREE.Group(); a.position.set(r.px, r.py, r.pz); a.rotation.y = -Math.atan2(r.tx, -r.tz);
      // Derrière la ligne d'arrêt : l'objectif suit la voiture qui passe au rouge.
      boite(a, gris, 0.4, 0.1, 0.4, 0.05); boite(a, gris, 0.16, 2.3, 0.16, 1.2); boite(a, gris, 0.5, 0.62, 0.44, 2.6); boite(a, jaune, 0.51, 0.06, 0.45, 2.33); boite(a, noir, 0.34, 0.3, 0.02, 2.66, -0.225); g.add(a); this.bornes.push({ x: r.px, z: r.pz, r: 0.2, nom: "un radar", pose: r.py });
    }
    // Un halo, pas une lampe : une lumière de plus ferait recompiler toutes les matières.
    this.lueur = new THREE.Sprite(new THREE.SpriteMaterial({ map: toile(64, 64, (c) => { const d = c.createRadialGradient(32, 32, 1, 32, 32, 32); d.addColorStop(0, "#fff"); d.addColorStop(0.3, "rgba(255,240,215,.7)"); d.addColorStop(1, "rgba(255,230,200,0)"); c.fillStyle = d; c.fillRect(0, 0, 64, 64); }), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); this.lueur.scale.setScalar(9); this.lueur.visible = false; g.add(this.lueur); this.scene.add(g);
  }
  /** Feu rouge franchi : vrai si un appareil surveille ce feu. */
  feuGrille(noeud: number, route: string): boolean {
    const r = this.feux.find((q) => q.noeud === noeud && q.route === route); if (!r) return false;
    this.eclair = 0.35; this.lueur!.position.set(r.px, r.py + 2.7, r.pz); return true;
  }
  /** Obstacles ajoutés à ceux de la carte : appareils, panneaux et voiture arrêtée. */
  autour(l: Obstacle[], x: number, z: number): Obstacle[] {
    let r: Obstacle[] | null = null;
    for (const o of this.bornes) if (o.forme === undefined && Math.hypot(o.x - x, o.z - z) < 10) (r ??= [...l]).push(o);
    const p = this.patrouille, b = this.boite; if (b?.forme === "boite" && p.visible && p.vit < 4 && Math.hypot(p.x - x, p.z - z) < 14) (r ??= [...l]).push(b);
    return r ?? l;
  }
  pas(dt: number, j: JoueurPolice, o: { moto: boolean; radars: boolean; police: boolean; boitier: boolean; accidents: readonly { x: number; z: number }[]; usagers: readonly { x: number; z: number }[]; alea?: () => number }) {
    if (!this.carte) return;
    if (o.radars !== Boolean(this.decor)) { if (o.radars) this.poserRadars(); else this.retirerRadars(); }
    if (!Number.isNaN(this.ax) && Math.hypot(j.x - this.ax, j.z - this.az) < 12) for (const r of this.radars) if (franchit(r, this.ax, this.az, j.x, j.z, j.y)) {
      const k = j.vitesse * 3.6, l = this.c.limite(r); if (this.eclair <= 0 && !(r.face && o.moto) && k * (k > 100 ? 0.95 : 1) - (k > 100 ? 0 : 5) >= l + 1) { this.eclair = 0.35; this.lueur!.position.set(r.px, r.py + 1.6, r.pz); this.c.flasher(k, l); }
    }
    this.ax = j.x; this.az = j.z; this.eclair -= dt;
    const p = this.patrouille;
    if (!o.police) { if (p.visible) { p.annuler(); this.agent = null; } }
    else p.pas(dt, j, (q) => this.c.limite(q), () => posteDevant(this.carte!, j.x, j.z, j.cap, this.c.route(), Math.random), (x, z, cap) => { const s = Math.sin(cap), c = Math.cos(cap); return o.usagers.some((u) => { const dx = u.x - x, dz = u.z - z, lo = dx * s - dz * c, la = dx * c + dz * s; return lo > -4 && lo < 22 && Math.abs(la) < 2.2; }); });
    this.animerAgent(dt, j);
    for (const e of p.evenements.splice(0)) this.c.evenement(e);
    if (o.boitier) this.guetter(j, o.accidents);
    this.montrer();
  }
  /** Le boîtier annonce une zone, sans dire où est l'appareil : c'est ce que la loi permet. */
  private guetter(j: JoueurPolice, accidents: readonly { x: number; z: number }[]) {
    const s = Math.sin(j.cap), c = Math.cos(j.cap), devant = (x: number, z: number, loin: number) => { const dx = x - j.x, dz = z - j.z, a = dx * s - dz * c; return a > 0 && a < loin && Math.abs(dx * c + dz * s) < 0.35 * a + 30; };
    const dire = (cle: string, x: number, z: number, loin: number, texte: string) => { if (Math.hypot(x - j.x, z - j.z) > 1800) { this.prevenus.delete(cle); return; } if (!this.prevenus.has(cle) && devant(x, z, loin)) { this.prevenus.add(cle); this.c.prevenir(texte); } };
    for (const [i, r] of this.radars.entries()) if (r.tx * s - r.tz * c > 0.3) dire(`r${i}`, r.x, r.z, r.limite > 100 ? 1000 : r.limite > 60 ? 600 : 300, "Zone de danger : contrôle de vitesse possible");
    const p = this.patrouille; if (p.etat === "poste") dire("police", p.x, p.z, 500, "Zone de danger : contrôle de vitesse possible"); else this.prevenus.delete("police");
    const a = accidents.find((q) => devant(q.x, q.z, 350)); if (a) dire(`a${Math.round(a.x / 60)},${Math.round(a.z / 60)}`, a.x, a.z, 350, "Danger : véhicule accidenté devant");
  }
  private animerAgent(dt: number, j: JoueurPolice) {
    const p = this.patrouille;
    if (p.etat === "poursuite" || !p.visible) { this.agent = null; return; }
    if (p.etat === "controle" && !this.agent) {
      const e = { s: Math.sin(p.cap), c: Math.cos(p.cap) }, f = { s: Math.sin(j.cap), c: Math.cos(j.cap) }, { demiLargeur: l, demiLongueur: L } = j.gabarit;
      const pt = (x: number, z: number, q: { s: number; c: number }, a: number, d: number): [number, number] => [x + q.s * a + q.c * d, z - q.c * a + q.s * d];
      this.chemin = [pt(p.x, p.z, e, 0.3, -1.45), pt(p.x, p.z, e, 2.6, -1.5), pt(j.x, j.z, f, -L - 0.4, -l - 0.7), pt(j.x, j.z, f, -0.55, -l - 0.62)]; this.retour = false; const [x, z] = this.chemin[0];
      this.agent = { actif: true, t: 0, s: 0, lat: 0, voie: 0, sens: 1, allure: 1.9, vit: 0, x, y: this.c.sol(x, z), z, cap: p.cap, phase: 0, pose: "marche", fuite: 0, tenue: tenue(), k: 1, numero: -7, evite: 0, veille: 0, droit: 1, ...humeur(Math.random) };
    }
    const g = this.agent; if (!g) return;
    if (p.etat === "repart" && !this.retour) { this.retour = true; this.chemin.reverse(); g.k = 1; g.pose = "marche"; }
    g.tic += dt; const but = this.chemin[g.k];
    if (!but) { g.vit = 0; if (this.retour) { this.agent = null; return; } let e = j.cap + Math.PI / 2 - g.cap; e = Math.atan2(Math.sin(e), Math.cos(e)); g.cap += e * Math.min(1, 6 * dt); g.pose = "discute"; if (Math.abs(e) < 0.3) p.arriver(); return; }
    const dx = but[0] - g.x, dz = but[1] - g.z, d = Math.hypot(dx, dz), v = Math.min(g.allure, g.vit + 3 * dt); if (d < 0.12) { g.k++; return; }
    let e = Math.atan2(dx, -dz) - g.cap; e = Math.atan2(Math.sin(e), Math.cos(e)); g.cap += e * Math.min(1, 8 * dt); g.vit = v; g.phase += (v * dt * Math.PI) / 0.72; const q = Math.min(d, v * dt); g.x += (dx / d) * q; g.z += (dz / d) * q; g.y = this.c.sol(g.x, g.z);
  }
  /** La voiture n'est construite qu'à la première patrouille. */
  private batir() {
    const f = voitureParId(FICHE), modele = new ModeleUsager(0, 0, { ...f, id: "patrouille", visuel: { ...f.visuel, couleur: 0xf3f5f7 } });
    modele.freiner(false); const g = gabaritExpo(f), L = g.L / 2, l = g.l / 2, h = f.visuel.hauteur, gyro = new Gyrophares([{ x: -0.3, y: h - 0.03, z: 0.05, l: 0.5 }, { x: 0.3, y: h - 0.03, z: 0.05, l: 0.5 }]); modele.racine.add(gyro.racine);
    const flanc = new THREE.MeshStandardMaterial({ map: dessinFlanc(), roughness: 0.35, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.48), flanc); o.position.set(s * (l + 0.008), h * 0.42, 0.15); o.rotation.y = (s * Math.PI) / 2; modele.racine.add(o); }
    this.scene.add(modele.racine); this.voiture = { racine: modele.racine, modele, gyro, dl: l, dL: L };
  }
  private montrer() {
    const p = this.patrouille; if (!p.visible) { if (this.voiture) this.voiture.racine.visible = false; this.boite = null; return; }
    if (!this.voiture) this.batir(); const q = this.voiture!, s = Math.sin(p.cap), c = Math.cos(p.cap), h = (a: number, l: number) => this.c.sol(p.x + s * a + c * l, p.z - c * a + s * l), av = h(1.35, 0), ar = h(-1.35, 0);
    q.racine.visible = true; q.racine.position.set(p.x, (av + ar) / 2, p.z); q.racine.rotation.set(Math.atan2(av - ar, 2.7), -p.cap, Math.atan2(h(0, q.dl) - h(0, -q.dl), 2 * q.dl)); q.modele.freiner(p.freine); q.modele.tourner(p.tour / 0.3);
    this.boite = { forme: "boite", x: p.x, z: p.z, cap: p.cap, dl: q.dl, dL: q.dL, nom: "une voiture de police", pose: (av + ar) / 2 };
  }
  image(t: number, nuit: number) {
    this.voiture?.gyro.suivre(this.patrouille.gyro, t, nuit);
    if (this.lueur) this.lueur.visible = this.eclair > 0.15;
  }
}
