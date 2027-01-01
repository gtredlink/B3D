// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Radars fixes, contrôles de police et boîtier d'alerte dans le monde ouvert. Un seul point de branchement pour `main.ts`. */
import { type ZoneDanger, zoneRadar } from "./voitureRadar.ts";
import { forceSirene } from "./audio/sirene.ts";
import * as THREE from "three";
import { type AgentBarrage, type AutoBarrage, type Barrage, Barrages, type Tir } from "./barrage.ts";
import { placesBarrage } from "./carte/barrages.ts";
import { embuscadeDevant, suiteDe } from "./carte/embuscade.ts";
import { franchit, placerRadars, posteDevant, type Poste, type Radar } from "./carte/radars.ts";
import type { Carte } from "./carte/types.ts";
import type { InfoImpact, Obstacle } from "./chocs.ts";
import { appliquerImpactDegats, enfoncementChoc } from "./degats.ts";
import { humeur } from "./flanerie.ts";
import { creerCinemometre, creerModele, ModeleMotoPolice, type ModeleService } from "./modelePolice.ts";
import { corpsDe, rendre } from "./physique/collisions.ts";
import type { LecteurVoie } from "./physique/regulateur.ts";
import type { Sol } from "./physique/vehicule.ts";
import { type Pieton, type Tenue, tirerTenue } from "./pietons.ts";
import { type EvenementPolice, Patrouille } from "./police.ts";
import type { MondePolice } from "./poursuivant.ts";
import type { Usager } from "./trafic.ts";
import { prete } from "./usine.ts";
import type { FicheVoiture } from "./voitures.ts";
import { banalisee, emprise, enGendarmerie, estMoto, type FichePolice, nomDe, patrouilleur, type Service, TENUES } from "./voituresPolice.ts";

export interface JoueurPolice { x: number; z: number; y: number; cap: number; vitesse: number; gabarit: { demiLargeur: number; demiLongueur: number } }
interface Contexte {
  /** Radar franchi trop vite : vitesse mesurée et limite, km/h. */ flasher(mesure: number, limite: number): void;
  evenement(e: EvenementPolice): void;
  /** Avertissement du boîtier. */ prevenir(texte: string): void;
  limite(p: Poste): number;
  sol(x: number, z: number, y?: number): number;
  /** Sol sous une roue, pluie comprise. */ lire(x: number, z: number, y: number): Sol;
  voie(): LecteurVoie | null;
  usagers(): readonly Usager[];
  liberer(o: Usager): void;
  faucher(o: Obstacle, vx: number, vz: number, vitesse: number): void;
  /** Un agent tire dans les pneus, depuis un barrage. */ tir(t: Tir): void;
  /** La voiture de police a touché un usager ou le décor : tôle, éclats et bruit. */ choc(i: InfoImpact, corps: Usager): void;
  /** Le motard de la gendarmerie est jeté de sa selle. */ jeter?(o: { x: number; z: number; y: number; cap: number; vx: number; vz: number }, roulis: number, vn: number): void;
}
/** Part des contrôles d'autoroute tenus par deux équipes ; le reste du temps, les appareils automatiques suffisent. */
export const PART_EMBUSCADE = 0.5;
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
const tenue = (s: Service): Tenue => { const { haut, bas, dos } = TENUES[s]; return { ...tirerTenue(Math.random, { age: "adulte", milieu: "travail" }), haut, col: haut, rayures: null, manches: "longues", dessus: 0xd6e02a, dessusManches: false, bande: 0xeef1f3, jambes: "pantalon", bas, couvre: "casquette", teinteCouvre: bas, chaussures: 0x15171b, pieds: "fermes", sac: "aucun", canne: false, averse: "rien", dos }; };

export class ViePolice {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  /** Densité des radars, `DENSITES`. */ densite = 1;
  radars: Radar[] = []; patrouille = new Patrouille(); readonly barrages = new Barrages(); private hommes = new WeakMap<AgentBarrage, Pieton>(); private enTravers = new Map<AutoBarrage, ModeleService>(); private reserve: { id: string; m: ModeleService }[] = []; private ficheBarrage = patrouilleur(Math.random);
  private carte: Carte | null = null; private scene: THREE.Object3D; private c: Contexte; private decor: THREE.Group | null = null;
  /** Un modèle par fiche, gardé d'un contrôle à l'autre ; un choc le marque, le contrôle suivant le répare. */
  private modeles = new Map<string, ModeleService>(); private voiture: ModeleService | null = null; private mesureur: { auto: ModeleService; appareil: THREE.Group } | null = null; private boiteMesure: Obstacle | null = null;
  private corps: Usager | null = null; private j: JoueurPolice | null = null; readonly monde: MondePolice; private suivie: unknown = null;
  private agent: Pieton | null = null; private chemin: [number, number][] = []; private retour = false;
  private ax = NaN; private az = 0; private eclair = 0; private lueur: THREE.Sprite | null = null; private prevenus = new Set<string>(); private temps = 0; private dedans = new WeakSet<object>(); /** Zones mobiles que le boîtier d'alerte montre sur la carte. */ zones: ZoneDanger[] = []; private boite: Obstacle | null = null; private bornes: Obstacle[] = [];
  constructor(scene: THREE.Object3D, c: Contexte) {
    this.scene = scene; this.c = c; const vie = this;
    this.monde = {
      sol: (x, z, y) => c.lire(x, z, y), get voie() { return c.voie(); }, get usagers() { const b = vie.barrages.autos; return b.length ? [...c.usagers(), ...b.map((a) => a.corps)] : c.usagers(); }, obstacles: (x, z) => vie.bornesPres(vie.carte!.autour(x, z), x, z), liberer: (o) => { if (!vie.liberer(o)) c.liberer(o); }, faucher: (o, vx, vz, v) => c.faucher(o, vx, vz, v),
      choc: (i, vn) => { vie.marquer(i, vn); if (vie.corps) c.choc(i, vie.corps); }, suite: (loin) => (vie.carte && vie.j ? suiteDe(vie.carte, c.voie(), vie.j, loin) : []),
    };
  }

  /** Change de monde ; `null` ou carte sans circulation : plus rien. */
  installer(carte: Carte | null) { this.carte = carte && !carte.estPiste && !carte.circuit ? carte : null; this.retirerRadars(); this.patrouille.annuler(); this.barrages.vider(); this.agent = null; this.ax = NaN; this.prevenus.clear(); this.montrer(); }
  get gens(): readonly Pieton[] { const l = this.barrages.liste.flatMap((b) => b.agents.map((a) => this.homme(a, b))); if (this.agent) l.push(this.agent); return l; }
  private homme(a: AgentBarrage, b: Barrage): Pieton {
    let g = this.hommes.get(a); if (!g) { g = { actif: true, t: 0, s: 0, lat: 0, voie: 0, sens: 1, allure: 0, vit: 0, x: a.x, y: 0, z: a.z, cap: 0, phase: 0, pose: "marche", fuite: 0, tenue: tenue(b.gendarmes ? "gendarmerie" : "police"), k: 1, numero: -8, evite: 0, veille: 0, droit: 1, ...humeur(Math.random) }; this.hommes.set(a, g); }
    const court = a.recul > 0 && a.recul < 5; g.vit = court ? 5 : 0; g.phase += court ? 0.25 : 0; g.x = a.x; g.z = a.z; g.y = this.c.sol(a.x, a.z, a.y + 1); g.pose = a.vise && !court ? "vise" : "marche"; g.cap = court ? Math.atan2(a.nx, -a.nz) : this.j ? Math.atan2(this.j.x - a.x, a.z - this.j.z) : 0; return g;
  }
  /** Voiture d'un barrage poussée par un choc : vrai si c'en est une. */
  liberer(o: Usager): boolean { if (!this.barrages.autos.some((a) => a.corps === o)) return false; if (!o.libre) o.libre = 1e-3; return true; }
  /** Dégâts des voitures du barrage que le joueur ou la poursuite ont touchées. */
  percuterBarrage(o: Usager, i: InfoImpact, vn: number): boolean {
    const a = this.barrages.autos.find((q) => q.corps === o); if (!a) return false; const s = Math.sin(o.cap), c = Math.cos(o.cap), dx = i.px - o.x, dz = i.pz - o.z, x = dx * c + dz * s, z = -(dx * s - dz * c);
    appliquerImpactDegats(a.degats, x, z, vn, false, { annee: 2020 }); if (!this.touchees.includes(a)) this.touchees.push(a);
    if (vn > 1.6) this.enTravers.get(a)?.frapper(x, z, -(i.nx * c + i.nz * s), i.nx * s - i.nz * c, enfoncementChoc(vn)); return true;
  }
  /** Voitures de barrage abîmées et pas encore facturées. */ touchees: AutoBarrage[] = [];
  get ficheTouchees() { return this.ficheBarrage; }
  get sirene() { return this.patrouille.sirene; }
  /** Force du deux-tons à cette distance, 0 à 1. */
  sireneA(x: number, z: number) { return forceSirene(Math.hypot(this.patrouille.x - x, this.patrouille.z - z)); }
  regler(densite: number, frequence: number) { this.patrouille.frequence = frequence; if (densite !== this.densite) { this.densite = densite; this.retirerRadars(); this.prevenus.clear(); } }
  private retirerRadars() {
    if (!this.decor) return; this.scene.remove(this.decor); this.decor.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); this.decor = null; this.lueur = null; this.radars = []; this.bornes = [];
  }
  private poserRadars() {
    this.radars = placerRadars(this.carte!, this.densite); const g = (this.decor = new THREE.Group()), gris = mat(0x9aa1a8, 0.5, 0.4), noir = mat(0x101216, 0.15, 0.2), jaune = mat(0xe2b714), miroir = mat(0x23272d, 0.12, 0.75), face = new THREE.MeshStandardMaterial({ map: dessinPanneau(), roughness: 0.5 });
    const boite = (p: THREE.Object3D, m: THREE.Material, l: number, h: number, e: number, y: number, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(l, h, e), m); o.position.set(0, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
    for (const r of this.radars) {
      const a = new THREE.Group(); a.position.set(r.px, r.py, r.pz); a.rotation.y = -Math.atan2(r.tx, -r.tz);
      // Repère de la route : +z est du côté d'où l'on arrive.
      const cote = r.face ? 1 : -1, tube = (m: THREE.Material, r0: number, r1: number, h: number, y: number) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 14), m); o.position.y = y; o.castShadow = o.receiveShadow = true; a.add(o); };
      if (r.modele === "cabine") { boite(a, gris, 0.5, 0.12, 0.5, 0.06); boite(a, gris, 0.34, 0.95, 0.3, 0.55); boite(a, gris, 0.66, 0.72, 0.56, 1.36); boite(a, jaune, 0.67, 0.07, 0.57, 1.04); boite(a, noir, 0.46, 0.36, 0.02, 1.42, 0.285 * cote); }
      else {
        // Tête à vitre miroir sombre, dont on ne voit pas l'intérieur, entre un socle et un chapeau clairs.
        const ville = r.modele === "urbain", mat3 = ville ? 2.75 : 2.95, R = ville ? 0.17 : 0.27, H = ville ? 0.5 : 0.92;
        boite(a, gris, ville ? 0.3 : 0.46, 0.08, ville ? 0.3 : 0.46, 0.04); tube(gris, ville ? 0.07 : 0.12, ville ? 0.06 : 0.1, mat3, mat3 / 2); tube(gris, R * 0.7, R * 1.04, 0.1, mat3 + 0.05); tube(miroir, R, R, H, mat3 + 0.1 + H / 2); tube(gris, R * 1.06, R * 0.95, 0.09, mat3 + 0.145 + H);
        boite(a, noir, R * 0.9, H * 0.32, 0.02, mat3 + 0.1 + H * 0.6, R * 0.97 * cote);
      } g.add(a); // de dos, l'objectif regarde les véhicules qui s'éloignent
      const p = new THREE.Group(), q = r.panneau; p.position.set(q.x, q.y, q.z); p.rotation.y = -Math.atan2(q.tx, -q.tz);
      const mat2 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.9, 8), gris); mat2.position.y = 1.45; mat2.castShadow = true; p.add(mat2); boite(p, gris, 0.92, 0.92, 0.03, 2.5, 0.045);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), face); f.position.set(0, 2.5, 0.062); p.add(f); g.add(p);
      this.bornes.push({ x: r.px, z: r.pz, r: r.modele === "cabine" ? 0.36 : r.modele === "urbain" ? 0.12 : 0.2, nom: "un radar", pose: r.py }, { x: q.x, z: q.z, r: 0.07, nom: "un panneau", pose: q.y });
    }
    // Un halo, pas une lampe : une lumière de plus ferait recompiler toutes les matières.
    this.lueur = new THREE.Sprite(new THREE.SpriteMaterial({ map: toile(64, 64, (c) => { const d = c.createRadialGradient(32, 32, 1, 32, 32, 32); d.addColorStop(0, "#fff"); d.addColorStop(0.3, "rgba(255,240,215,.7)"); d.addColorStop(1, "rgba(255,230,200,0)"); c.fillStyle = d; c.fillRect(0, 0, 64, 64); }), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); this.lueur.scale.setScalar(9); this.lueur.visible = false; g.add(this.lueur); this.scene.add(g);
  }
  /** Obstacles ajoutés à ceux de la carte : appareils, panneaux et voiture arrêtée. */
  autour(l: Obstacle[], x: number, z: number): Obstacle[] {
    let r = this.bornesPres(l, x, z);
    for (const b of [this.boite, this.boiteMesure]) if (b?.forme === "boite" && Math.hypot(b.x - x, b.z - z) < 14) (r = r === l ? [...l] : r).push(b);
    return r;
  }
  private bornesPres(l: Obstacle[], x: number, z: number): Obstacle[] {
    let r: Obstacle[] | null = null; for (const o of this.bornes) if (o.forme === undefined && Math.hypot(o.x - x, o.z - z) < 10) (r ??= [...l]).push(o); return r ?? l;
  }
  /** La voiture de police en marche, vue par les chocs du joueur, les passants et les phares ; `null` tant qu'elle est garée. */
  get mobile(): Usager | null {
    const a = this.patrouille.auto; if (!a) return (this.corps = null); const v = a.voiture, k = corpsDe(v); if (this.corps && this.corps.nom !== nomDe(a.fiche)) this.corps = null; this.corps ??= { type: 0, teinte: 0, nom: nomDe(a.fiche), sens: 1, s: 0, d: 0, klaxon: 0, bloque: 0, deport: false, libre: 0, tour: 0, biais: 0, clignotant: 0 } as unknown as Usager;
    return Object.assign(this.corps, k, { y: v.y, vit: v.vitesse, freine: a.freine });
  }
  /** Un radar ou une patrouille à portée de regard. */
  enVue(j: { x: number; z: number }) { const pres = (q: { x: number; z: number }) => Math.hypot(q.x - j.x, q.z - j.z) < 110; return this.radars.some(pres) || (this.patrouille.visible && pres(this.patrouille)); }
  estElle(o: unknown) { return o !== undefined && o === this.corps; }
  /** Le joueur vient de la toucher : elle encaisse sa part du choc. */
  percuter(i: InfoImpact, vn: number) { this.patrouille.auto?.encaisser(i.px, i.pz, vn); this.marquer({ ...i, nx: -i.nx, nz: -i.nz }, vn); }
  /** Reporte sur la vraie voiture ce que le choc a changé à son corps. */
  rendreCorps(vn: number) { const a = this.patrouille.auto, k = this.corps; if (!a || !k) return; const v = a.voiture, u = v.u, w = v.v, l = v.lacet; rendre(v, k); if (v.genre === "moto") this.tomber(vn); v.subirChoc(v.u - u, v.v - w, v.lacet - l, vn); }
  /** Moto tombée : son motard est jeté, une seule fois. */
  private tomber(vn: number) {
    const v = this.patrouille.auto?.voiture, m = this.voiture; if (v?.genre !== "moto" || !v.chute || !(m instanceof ModeleMotoPolice) || !m.desarconner()) return;
    const s = Math.sin(v.cap), c = Math.cos(v.cap); this.c.jeter?.({ x: v.x, z: v.z, y: v.y, cap: v.cap, vx: v.u * s + v.v * c, vz: -v.u * c + v.v * s }, v.roulis, Math.max(vn, 3));
  }
  private marquer(i: InfoImpact, vn: number) {
    const a = this.patrouille.auto, m = this.voiture; if (!a || !m || vn < 1.6) return; const v = a.voiture, s = Math.sin(v.cap), c = Math.cos(v.cap), dx = i.px - v.x, dz = i.pz - v.z;
    m.frapper(dx * c + dz * s, -(dx * s - dz * c), i.nx * c + i.nz * s, -(i.nx * s - i.nz * c), enfoncementChoc(vn));
  }
  /** Fait rouler la voiture de police, au rythme de la circulation. */
  rouler(dt: number, j: JoueurPolice) { if (this.carte && this.patrouille.auto) { this.j = j; this.patrouille.rouler(dt, j, this.monde); this.tomber(3); } }
  /** Une colline ou un ouvrage entre les deux : elle ne voit plus le joueur. */
  private cache(j: { x: number; y: number; z: number }, x: number, z: number, y: number) { for (let k = 1; k < 40; k++) { const u = k / 40; if (this.carte!.hauteurSol(j.x + (x - j.x) * u, j.z + (z - j.z) * u) > j.y + (y - j.y) * u + 1.5) return true; } return Math.hypot(x - j.x, z - j.z) > 6000; }
  private chercher(j: JoueurPolice) {
    const q = this.c.voie()?.(j.x, j.z, j.y), r = q?.trace?.r;
    if (q && r?.autoroute) { const sens = Math.sin(j.cap) * q.tx - Math.cos(j.cap) * q.tz > 0 ? 1 : -1; return Math.random() < PART_EMBUSCADE ? embuscadeDevant(this.carte!, r.id, q.s ?? 0, sens, Math.random) : null; }
    return posteDevant(this.carte!, j.x, j.z, j.cap, r?.id, Math.random);
  }
  pas(dt: number, j: JoueurPolice, o: { moto: boolean; radars: boolean; police: boolean; boitier: boolean; accidents: readonly { x: number; z: number }[]; mobiles: readonly { x: number; z: number }[] }) {
    if (!this.carte) return; this.j = j;
    if (o.radars !== Boolean(this.decor)) { if (o.radars) this.poserRadars(); else this.retirerRadars(); }
    if (!Number.isNaN(this.ax) && Math.hypot(j.x - this.ax, j.z - this.az) < 12) for (const r of this.radars) if (franchit(r, this.ax, this.az, j.x, j.z, j.y)) {
      const k = j.vitesse * 3.6, l = this.c.limite(r); if (this.eclair <= 0 && !(r.face && o.moto) && k * (k > 100 ? 0.95 : 1) - (k > 100 ? 0 : 5) >= l + 1) { this.eclair = 0.35; this.lueur!.position.set(r.px, r.py + (r.modele === "cabine" ? 1.6 : 3.3), r.pz); this.c.flasher(k, l); }
    }
    this.ax = j.x; this.az = j.z; this.eclair -= dt;
    const p = this.patrouille;
    if (!o.police) { if (p.visible) { p.annuler(); this.agent = null; } this.barrages.vider(); }
    else p.pas(dt, j, (q) => this.c.limite(q), () => this.chercher(j), this.monde, (a, x, z, y) => this.cache(a, x, z, y));
    const cache = (x: number, z: number, y: number) => Math.hypot(x - j.x, z - j.z) > 420 || this.cache(j, x, z, y), pris = (x: number, z: number) => !this.c.usagers().some((u) => Math.hypot(u.x - x, u.z - z) < 25);
    if (o.police) {
      const tirs = this.barrages.pas(dt, p.enFuite ? p.duree : 0, j, this.ficheBarrage, () => placesBarrage(this.carte!, this.c.voie(), j, pris), cache);
      // Sur autoroute, le barrage aussi est tenu par la gendarmerie.
      for (const b of this.barrages.liste) if (b.gendarmes === undefined) { b.gendarmes = Boolean(this.carte.routes.find((r) => r.id === b.place.route)?.autoroute); for (const a of b.autos) a.corps.nom = nomDe(this.ficheDe(b)); }
      for (const t of tirs) this.c.tir(t);
    }
    this.animerAgent(dt, j);
    for (const e of p.evenements.splice(0)) this.c.evenement(e);
    this.temps += dt; this.zones = []; if (o.boitier) this.guetter(j, o.accidents, o.mobiles);
    this.montrer();
  }
  /** Le boîtier annonce une zone, sans dire où est l'appareil : c'est ce que la loi permet. */
  private guetter(j: JoueurPolice, accidents: readonly { x: number; z: number }[], mobiles: readonly { x: number; z: number }[]) {
    const s = Math.sin(j.cap), c = Math.cos(j.cap), devant = (x: number, z: number, loin: number) => { const dx = x - j.x, dz = z - j.z, a = dx * s - dz * c; return a > 0 && a < loin && Math.abs(dx * c + dz * s) < 0.35 * a + 30; };
    const dire = (cle: string, x: number, z: number, loin: number, texte: string) => { if (Math.hypot(x - j.x, z - j.z) > 1800) { this.prevenus.delete(cle); return; } if (!this.prevenus.has(cle) && devant(x, z, loin)) { this.prevenus.add(cle); this.c.prevenir(texte); } };
    for (const [i, r] of this.radars.entries()) if (r.tx * s - r.tz * c > 0.3) dire(`r${i}`, r.x, r.z, r.limite > 100 ? 1000 : r.limite > 60 ? 600 : 300, "Zone de danger : contrôle de vitesse possible");
    const p = this.patrouille; if (p.etat === "poste") { const m = p.mesureurs; dire("police", m?.px ?? p.x, m?.pz ?? p.z, m ? 1000 : 500, "Zone de danger : contrôle de vitesse possible"); } else this.prevenus.delete("police");
    // Voiture-radar : une zone qui glisse avec elle, d'où qu'elle vienne.
    for (const m of mobiles) {
      const q = zoneRadar(m, this.temps), d = Math.hypot(q.x - j.x, q.z - j.z); if (d < 2500) this.zones.push(q);
      if (d > q.r * 1.4) this.dedans.delete(m); else if (d < q.r && !this.dedans.has(m)) { this.dedans.add(m); this.c.prevenir("Zone de danger mobile sur 1 km : voiture-radar possible"); }
    }
    const a = accidents.find((q) => devant(q.x, q.z, 350)); if (a) dire(`a${Math.round(a.x / 60)},${Math.round(a.z / 60)}`, a.x, a.z, 350, "Danger : véhicule accidenté devant");
  }
  private animerAgent(dt: number, j: JoueurPolice) {
    const p = this.patrouille;
    if (p.etat === "poursuite" || !p.visible) { this.agent = null; return; }
    if (p.etat === "controle" && !this.agent) {
      const e = { s: Math.sin(p.cap), c: Math.cos(p.cap) }, f = { s: Math.sin(j.cap), c: Math.cos(j.cap) }, { demiLargeur: l, demiLongueur: L } = j.gabarit;
      const pt = (x: number, z: number, q: { s: number; c: number }, a: number, d: number): [number, number] => [x + q.s * a + q.c * d, z - q.c * a + q.s * d];
      // Garée derrière le joueur, ou rabattue devant lui : l'agent longe les voitures du côté conducteur.
      const m = emprise(p.fiche!), bord = -m.dl - 0.55, derriere = (p.x - j.x) * f.s - (p.z - j.z) * f.c < 0, bout = derriere ? 1 : -1;
      this.chemin = [pt(p.x, p.z, e, 0.3, bord), pt(p.x, p.z, e, bout * (m.dL + 0.3), bord), pt(j.x, j.z, f, -bout * (L + 0.4), -l - 0.7), pt(j.x, j.z, f, -0.55, -l - 0.62)]; this.retour = false; const [x, z] = this.chemin[0];
      this.agent = { actif: true, t: 0, s: 0, lat: 0, voie: 0, sens: 1, allure: 1.9, vit: 0, x, y: this.c.sol(x, z), z, cap: p.cap, phase: 0, pose: "marche", fuite: 0, tenue: tenue(p.service), k: 1, numero: -7, evite: 0, veille: 0, droit: 1, ...humeur(Math.random) };
    }
    const g = this.agent; if (!g) return;
    if (p.etat === "repart" && !this.retour) { this.retour = true; this.chemin.reverse(); g.k = 1; g.pose = "marche"; }
    g.tic += dt; const but = this.chemin[g.k];
    if (!but) { g.vit = 0; if (this.retour) { this.agent = null; return; } let e = j.cap + Math.PI / 2 - g.cap; e = Math.atan2(Math.sin(e), Math.cos(e)); g.cap += e * Math.min(1, 6 * dt); g.pose = "discute"; if (Math.abs(e) < 0.3) p.arriver(); return; }
    const dx = but[0] - g.x, dz = but[1] - g.z, d = Math.hypot(dx, dz), v = Math.min(g.allure, g.vit + 3 * dt); if (d < 0.12) { g.k++; return; }
    let e = Math.atan2(dx, -dz) - g.cap; e = Math.atan2(Math.sin(e), Math.cos(e)); g.cap += e * Math.min(1, 8 * dt); g.vit = v; g.phase += (v * dt * Math.PI) / 0.72; const q = Math.min(d, v * dt); g.x += (dx / d) * q; g.z += (dz / d) * q; g.y = this.c.sol(g.x, g.z);
  }
  /** Chaque voiture n'est construite qu'à son premier contrôle, dans le second fil : `null` en attendant, elle est encore loin. */
  private batir(f: FichePolice, simple = false): ModeleService | null { let m = this.modeles.get(f.id); if (!m) { if (!prete(estMoto(f) ? { genre: "moto", id: f.id, teinte: 0 } : { genre: "expo", id: f.id }, 50)) return null; m = creerModele(f, simple); this.modeles.set(f.id, m); this.scene.add(m.racine); } return m; }
  private ficheDe(b: Barrage | undefined): FicheVoiture { return b?.gendarmes ? enGendarmerie(this.ficheBarrage) : this.ficheBarrage; }
  private montrer() { this.montrerPatrouille(); this.montrerBarrages(); }
  /** Quatre modèles au plus, pour les voitures les plus proches ; les autres barrages sont hors de vue. */
  private montrerBarrages() {
    const ranger = (a: AutoBarrage, m: ModeleService) => { m.racine.visible = false; this.reserve.push({ id: m.racine.name, m }); this.enTravers.delete(a); };
    const j = this.j, l = this.barrages.autos; if (!l.length || !j) { for (const [a, m] of this.enTravers) ranger(a, m); return; }
    const pres = l.filter((a) => Math.hypot(a.corps.x - j.x, a.corps.z - j.z) < 900).sort((a, b) => Math.hypot(a.corps.x - j.x, a.corps.z - j.z) - Math.hypot(b.corps.x - j.x, b.corps.z - j.z)).slice(0, 4);
    for (const [a, m] of this.enTravers) if (!pres.includes(a)) ranger(a, m);
    for (const a of pres) {
      let m = this.enTravers.get(a); if (!m) {
        const f = this.ficheDe(this.barrages.liste.find((b) => b.autos.includes(a))), k = this.reserve.findIndex((r) => r.id === f.id); m = k < 0 ? undefined : this.reserve.splice(k, 1)[0].m; if (!m) { if (!prete({ genre: "expo", id: f.id }, 50)) return; m = creerModele(f); m.racine.name = f.id; this.scene.add(m.racine); }
        m.reparer(); this.enTravers.set(a, m); m.racine.visible = true; const o = a.corps; o.y = m.garer(o.x, o.z, o.cap, (x, z) => this.c.sol(x, z)); return; // une construction par image
      }
      const o = a.corps; if (o.libre > 0) o.y = m.garer(o.x, o.z, o.cap, (x, z) => this.c.sol(x, z));
    }
  }
  private montrerPatrouille() {
    const p = this.patrouille, m = p.mesureurs; if (!p.visible || !p.fiche) { for (const q of this.modeles.values()) q.racine.visible = false; if (this.mesureur) this.mesureur.appareil.visible = false; this.voiture = this.boite = this.boiteMesure = null; this.suivie = null; return; }
    const cle = p.fiche.id; if (this.suivie !== p.poste || this.voiture !== this.modeles.get(cle)) { this.suivie = p.poste; for (const q of this.modeles.values()) q.racine.visible = false; this.boite = this.boiteMesure = null; this.voiture = this.batir(p.fiche); this.voiture?.reparer(); }
    const q = this.voiture, { dl, dL } = emprise(p.fiche); if (q instanceof ModeleMotoPolice) q.aPied = this.agent !== null; if (q) { q.racine.visible = true; if (p.auto) q.suivre(p.auto); else q.garer(p.x, p.z, p.cap, (x, z) => this.c.sol(x, z)); }
    if (p.auto) this.boite = null; else this.boite ??= { forme: "boite", x: p.x, z: p.z, cap: p.cap, dl, dL, nom: nomDe(p.fiche), pose: this.c.sol(p.x, p.z) };
    if (!m) { if (this.mesureur) this.mesureur.auto.racine.visible = this.mesureur.appareil.visible = false; this.boiteMesure = null; return; }
    if (this.boiteMesure) return;
    if (!this.mesureur) { const auto = this.batir(banalisee(), true); if (!auto) return; this.mesureur = { auto, appareil: creerCinemometre() }; this.scene.add(this.mesureur.appareil); }
    const { auto, appareil } = this.mesureur, cap = Math.atan2(m.tx, -m.tz), ax = m.px - m.tx * 3.6, az = m.pz - m.tz * 3.6; auto.racine.visible = appareil.visible = true;
    const h = auto.garer(m.px, m.pz, cap, (x, z) => this.c.sol(x, z)); appareil.position.set(ax, this.c.sol(ax, az), az); appareil.rotation.y = -cap; this.boiteMesure = { forme: "boite", x: m.px, z: m.pz, cap, dl: auto.dl, dL: auto.dL, nom: "une voiture arrêtée", pose: h };
  }
  image(t: number, nuit: number) {
    this.voiture?.image(this.patrouille.gyro, t, nuit); for (const m of this.enTravers.values()) m.image(true, t, nuit);
    if (this.lueur) this.lueur.visible = this.eclair > 0.15;
  }
}
