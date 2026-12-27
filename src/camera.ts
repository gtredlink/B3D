import * as THREE from "three";
import { hauteurSol } from "./piste.ts";
import { borne } from "./physique/maths.ts";
import type { Vehicule } from "./physique/vehicule.ts";

const VUES = { moto: ["poursuite", "proche", "casque", "guidon", "libre", "poursuite lointaine"], voiture: ["poursuite", "proche", "intérieure", "capot", "libre", "poursuite lointaine"] };
const LIBRE = 4, LOIN = 5;
/** Ordre de défilement des vues. La vue libre reste la dernière : verrouillée, elle est sautée. */
const ORDRE = [0, LOIN, 1, 2, 3, LIBRE];

export class Camera {
  cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.12, 7000);
  vue = 0;
  private cap = 0; private y = 0; private recul = 0; private roulis = 0; private neuf = true;
  private secousse = 0; private phaseSec = 0;
  /** Tête du motard : le cou et les bras absorbent les vibrations de la machine. */
  private tete = { oeil: new THREE.Vector3(), y: 0, vy: 0, lacet: 0, tangage: 0, roulis: 0 };
  /** Point suivi à la place du véhicule (motard éjecté). */
  cible: { x: number; y: number; z: number } | null = null;
  private glisse = new THREE.Vector3();
  private suivait = false;

  suivante(genre: Vehicule["genre"]) { this.vue = ORDRE[(ORDRE.indexOf(this.vue) + 1) % (ORDRE.length - (this.verrouillee ? 1 : 0))]; this.recentrer(); return VUES[genre][this.vue]; }
  recaler() { this.neuf = true; }

  /** Regard libre : angles ajoutés à la vue, à la souris, au doigt ou au stick droit. */
  private regard = { a: 0, b: 0, zoom: 1, inactif: 9 };
  stick = 0;
  /** Vues intérieure et casque : la tête se tourne vers la sortie du virage. Sinon le regard reste dans l'axe du véhicule. */
  teteMobile = true;
  /** Vue verrouillée : un doigt qui glisse sur l'écran ne la déplace plus, et la vue libre n'est plus proposée. Le stick droit de la manette reste actif. */
  private verrou = false;
  get verrouillee() { return this.verrou; }
  set verrouillee(v: boolean) { this.verrou = v; if (!v) return; this.tenue = false; if (this.vue === LIBRE) this.vue = 0; this.recentrer(); }
  /** Vrai tant qu'un doigt ou la souris tient la vue. */
  tenue = false;
  tourner(da: number, db: number) {
    if (this.verrou) return;
    const r = this.regard;
    r.a = Math.atan2(Math.sin(r.a + da), Math.cos(r.a + da));
    r.b = borne(r.b + db, this.interieure ? -0.7 : -0.3, this.interieure ? 0.7 : 1.35);
    if (this.interieure) r.a = borne(r.a, -2.6, 2.6);
    r.inactif = 0;
  }
  zoomer(f: number) { if (this.verrou) return; this.regard.zoom = borne(this.regard.zoom * f, 0.55, this.vue === LIBRE ? 6 : 2.5); this.regard.inactif = 0; }
  recentrer() { Object.assign(this.regard, { a: 0, b: 0, zoom: 1, inactif: 9 }); this.neuf = true; }
  secouer(intensite: number) { this.secousse = Math.max(this.secousse, borne(intensite / 16, 0.08, 0.95)); }
  get interieure() { return (this.vue === 2 || this.vue === 3) && !this.cible; }

  suivre(m: Vehicule, caisse: THREE.Object3D, dt: number, lireHauteur: (x: number, z: number) => number = hauteurSol) {
    const auto = m.genre === "voiture";
    const c = this.cam, v = m.vitesse, ratio = innerWidth / Math.max(1, innerHeight);
    if (Math.abs(c.aspect - ratio) > 1e-3) c.aspect = ratio;
    const portrait = ratio < 1;
    const k = (r: number) => (this.neuf ? 1 : 1 - Math.exp(-r * dt));
    const derive = v > 3 ? Math.atan2(m.v, Math.max(3, Math.abs(m.u))) : 0;
    const vise = m.cap + (m.u < -1.5 ? 0 : borne(derive, -0.6, 0.6)) * (m.chute ? 0 : 1) + borne(m.lacet * 0.22, -0.3, 0.3);
    let e = vise - this.cap; e = Math.atan2(Math.sin(e), Math.cos(e));
    const libre = this.vue === LIBRE, r = this.regard;
    r.inactif = this.tenue ? 0 : r.inactif + dt;
    // Hors vue libre, le regard revient seul dans l'axe quand on roule.
    if (!libre && r.inactif > 2.2 && v > 3) { const f = Math.exp(-3 * dt); r.a *= f; r.b *= f; }
    // La vue libre garde son orientation : elle suit le véhicule sans tourner avec lui.
    if (!libre || this.neuf) this.cap += e * k(5.5);
    const angle = this.cap + r.a + this.stick * 2.7;
     this.recul += (borne(m.accelLong, -9, 9) - this.recul) * k(3); this.roulis += (m.roulis - this.roulis) * k(9);
    const sol = m.y - m.fiche.cgHauteur; this.y += (sol - this.y) * k(12);
    const suivait = this.suivait; this.suivait = Boolean(this.cible);
    if (this.cible) {
      // Plan large et calme sur le motard, depuis l'arrière de la trajectoire.
      if (this.neuf || !suivait) this.glisse.set(m.x, m.y, m.z);
      this.glisse.lerp(this.cible as THREE.Vector3, k(7));
      const g = this.glisse, sx = Math.sin(angle), cx = Math.cos(angle), rayon = 5.6 * r.zoom * Math.cos(r.b), x = g.x - sx * rayon, z = g.z + cx * rayon;
      c.position.set(x, Math.max(g.y + 1.7 + 5.6 * r.zoom * Math.sin(r.b), lireHauteur(x, z) + 0.6), z);
      c.up.set(0, 1, 0);
      c.lookAt(g.x, g.y + 0.2, g.z);
      c.fov = portrait ? 78 : 60;
    } else if (!this.interieure) {
      // Vitesse : le champ s'ouvre, la caméra descend vers la route et prend du retard. Plus la vue est lointaine, plus l'effet est appuyé.
      const pres = this.vue === 1, vif = borne(v / 55, 0, 1.3) * (libre ? 0 : 1), large = this.vue === LOIN;
      // Courte focale de près : le nez grossit et le capot s'étire. Dès qu'on tourne autour du véhicule, on recule en serrant le champ, comme une photo.
      const biais = borne((1 - Math.cos(r.a + this.stick * 2.7)) * 1.1 - 0.15, 0, 1), photo = libre ? 1 : biais * biais * (3 - 2 * biais), loin = 1 + 0.64 * photo;
      // Un véhicule haut ou long masquerait la route : la caméra monte et recule d'autant, et regarde par-dessus le toit.
      const haut = auto ? borne(((caisse.userData.hauteur as number | undefined) ?? 1.4) - 1.45, 0, 1.6) : 0, long = auto ? borne(2 * m.gabarit.demiLongueur - 4.6, 0, 3) : 0;
      const d0 = r.zoom * loin * (haut * 1.5 + long * 0.5 + (pres ? 2.8 : large ? 8.2 : 4.5) + (auto ? 1.7 : 0) + (portrait ? 0.95 : 0) + this.recul * (large ? 0.11 : 0.07) + v * 0.008 - vif * (large ? 2.2 : 0.5)), d = d0 * Math.cos(r.b);
      const h = 1 + haut * 1.75 + loin * ((pres ? 0.5 : large ? 2.9 : 1.5) + (auto ? 0.2 : 0) + (portrait ? 0.25 : 0)) - vif * (pres ? 0.1 : large ? 1.3 : 0.5);
      const sx = Math.sin(angle), cx = Math.cos(angle), x = m.x - sx * d, z = m.z + cx * d;
      c.position.set(x, Math.max(this.y + h + d0 * Math.sin(r.b), lireHauteur(x, z) + 0.5), z);
      c.up.set(cx * Math.sin(this.roulis * 0.12), 1, sx * Math.sin(this.roulis * 0.12)).normalize();
      // Au loin de l'axe, on regarde le véhicule lui-même et non la route devant lui.
      const av = 5 * Math.max(0, Math.cos(r.a + this.stick * 2.7)) * Math.max(0, 1 - Math.abs(r.b) * 1.5) * (libre ? 0.2 : 1);
      c.lookAt(m.x + sx * av, this.y + (libre ? 1 : pres ? 1.2 : large ? 2.3 : 1.65) + vif * (large ? 0.6 : 0.3) + haut * 0.9, m.z - cx * av);
      const baseFov = (58 + v * 0.22 + vif * (pres ? 4 : large ? 15 : 9)) * (1 - photo) + 37.5 * photo;
      c.fov = portrait ? borne(baseFov / Math.pow(ratio, 0.45), baseFov, 92) : baseFov;
    } else {
      const casque = this.vue === 2;
      const p = auto
        ? casque && Array.isArray(caisse.userData.oeil) ? new THREE.Vector3(...(caisse.userData.oeil as [number, number, number])) : new THREE.Vector3(...((caisse.userData.capot as [number, number, number] | undefined) ?? [0, 1.12, -0.55]))
        : casque && Array.isArray(caisse.userData.oeil) ? new THREE.Vector3(...(caisse.userData.oeil as [number, number, number])) : new THREE.Vector3(0, casque ? 1.55 : 1.24, casque ? 0.10 : -0.02);
      const h = this.tete;
      let { lacet, tangage, roulis } = m;
      if (!auto) {
        if (this.neuf) h.oeil.copy(p); else h.oeil.lerp(p, k(9));
        p.copy(h.oeil);
        h.lacet += (m.lacet - h.lacet) * k(5); h.tangage += (m.tangage - h.tangage) * k(7); h.roulis += (m.roulis - h.roulis) * k(13);
        lacet = h.lacet; tangage = h.tangage; roulis = h.roulis;
      }
      caisse.localToWorld(p);
      if (!auto) {
        // Hauteur suivie sans retard dans les côtes, mais sans les secousses de suspension.
        if (this.neuf || Math.abs(p.y - h.y) > 0.6) { h.y = p.y; h.vy = 0; }
        else { const w = casque ? 11 : 16; h.y += h.vy * dt; const e = p.y - h.y; h.y += e * (1 - Math.exp(-2 * w * dt)); h.vy += (e * (1 - Math.exp(-w * dt)) ** 2) / Math.max(dt, 1e-3); }
        p.y = borne(h.y, p.y - 0.09, p.y + 0.09);
      }
      c.position.copy(p);
      const garde = auto ? 1 : casque ? 0.45 : 0.85, penche = roulis * garde * Math.cos(r.a);
      c.up.set(0, 1, 0); c.rotation.order = "YXZ";
      c.rotation.set(tangage * (casque ? 0.6 : 1) - (auto ? 0.07 : casque ? 0.32 : 0.11) + r.b, -(m.cap + (this.teteMobile ? borne(lacet * (casque ? (auto ? 0.2 : 0.32) : 0), -0.45, 0.45) : 0)) - this.regard.a - this.stick * 1.8, -penche);
      const baseFov = 68 + v * 0.16;
      c.fov = portrait ? borne(baseFov / Math.pow(ratio, 0.38), baseFov, 96) : baseFov;
    }
    this.neuf = false;
    if (this.secousse > 0.005) {
      // Secousse en ondes rapides plutôt qu'en sauts au hasard, et trois fois plus faible sous le casque.
      const a = this.secousse * 0.12 * (this.vue === 2 && !auto && !this.cible ? 0.35 : 1), t = (this.phaseSec += dt);
      c.position.x += Math.sin(t * 71) * a; c.position.y += Math.sin(t * 89 + 1) * a; c.position.z += Math.sin(t * 63 + 2) * a;
      this.secousse *= Math.exp(-9 * dt);
    } else this.secousse = 0;
    c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
}
