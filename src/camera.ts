// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import * as THREE from "three";
import { COUCHES } from "./retroviseurs.ts";
import { hauteurSol } from "./piste.ts";
import { borne, lisse } from "./physique/maths.ts";
import type { Carte } from "./carte/types.ts";
import type { Vehicule } from "./physique/vehicule.ts";
import { InertieTete } from "./inertieTete.ts";
import { adoucir, type Cadrage, DUREES, type EtatVue, melanger, oeilDe, type Pose, poseDe } from "./vueArrivee.ts";

/** Décalage de la tête à côté de la bulle, roue avant levée, m. */
const EPAULE = 0.2;
const VUES = { moto: ["poursuite", "proche", "casque", "guidon", "libre", "poursuite lointaine"], voiture: ["poursuite", "proche", "intérieure", "capot", "libre", "poursuite lointaine"] };
const LIBRE = 4, LOIN = 5;
/** Ordre de défilement des vues, la vue libre en dernier. */
const ORDRE = [0, LOIN, 1, 2, 3, LIBRE];

/** Poursuite amortie d'une valeur mobile : ni retard quand elle file à vitesse constante, ni tremblement quand elle hésite. */
function poursuivre(x: number, v: number, cible: number, w: number, dt: number): [number, number] {
  x += v * dt; const e = cible - x, f = 1 - Math.exp(-w * dt); return [x + e * (1 - Math.exp(-2 * w * dt)), v + (e * f * f) / Math.max(dt, 1e-3)];
}

/** Petits éléments compris, que les rétroviseurs laissent de côté. */
function voirTout<C extends THREE.Camera>(c: C): C { for (const k of COUCHES) c.layers.enable(k); return c; }

export class Camera {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  cam = voirTout(new THREE.PerspectiveCamera(60, 16 / 9, 0.12, 7000));
  vue = 0;
  private cap = 0; private y = 0; private recul = 0; private roulis = 0; private neuf = true;
  private secousse = 0; private phaseSec = 0;
  /** Tête du motard : le cou et les bras absorbent les vibrations de la machine. */
  private tete = { oeil: new THREE.Vector3(), y: 0, vy: 0, lacet: 0, lacetFin: 0, tangage: 0, roulis: 0, roulisV: 0, cap: 0, capV: 0, cote: 0, epaule: 0, bord: -1 };
  /** Point suivi à la place du véhicule (motard éjecté). */
  cible: { x: number; y: number; z: number } | null = null;
  private glisse = new THREE.Vector3();
  private suivait = false;

  suivante(genre: Vehicule["genre"]) { const i = ORDRE.indexOf(this.vue) + 1; this.vue = ORDRE[i % ORDRE.length]; this.cadrage = null; this.recentrer(); return VUES[genre][this.vue]; }
  /** Vue libre : la caméra ne suit plus le volant, les petits boutons de conduite s'effacent. */
  get libre() { return this.vue === LIBRE; }
  recaler() { this.neuf = true; this.fondu = null; }

  /** Cadre d'arrivée devant un garage (vueArrivee.ts) : la vue libre tourne autour de ce point, même verrouillée. */
  cadrage: Cadrage | null = null;
  private capRendu: number | null = null;
  lireEtat(): EtatVue { const { a, b, zoom, inactif } = this.regard; return { vue: this.vue, cap: this.cap, a, b, zoom, inactif }; }
  rendreEtat(e: EtatVue) { this.vue = e.vue; Object.assign(this.regard, { a: e.a, b: e.b, zoom: e.zoom, inactif: e.inactif }); this.neuf = true; this.capRendu = e.vue === LIBRE ? e.cap : null; }
  cadrer(c: Cadrage, depart: Pose | null = null, duree = 0) { this.cadrage = c; this.vue = LIBRE; this.recentrer(); this.fondu = null; this.mouvement = depart && duree > 0 ? { depart, t: 0, duree } : null; }
  /** Mouvement d'arrivée en cours, puis fondu de la pose affichée vers la vue suivie. */
  private mouvement: { depart: Pose; t: number; duree: number } | null = null;
  private fondu: { p: THREE.Vector3; q: THREE.Quaternion; fov: number; t: number; duree: number } | null = null;
  get enMouvement() { return this.mouvement !== null; }
  /** Quitte la pose affichée en douceur ; sans effet si la vue suivie est loin (téléportation). */
  fondre(duree: number) { this.mouvement = null; this.fondu = { p: this.cam.position.clone(), q: this.cam.quaternion.clone(), fov: this.cam.fov, t: 0, duree }; }
  /** Le joueur agit : le mouvement d'arrivée s'arrête et le cadrage final se met en place aussitôt. */
  interrompre() { if (this.mouvement) this.fondre(DUREES.abrege); }
  /** Vue affichée, pour en partir. */
  poseActuelle(d: number): Pose { const v = new THREE.Vector3(0, 0, -1).applyQuaternion(this.cam.quaternion), p = this.cam.position; return poseDe([p.x, p.y, p.z], [v.x, v.y, v.z], d, this.cam.fov); }

  /** Regard libre : angles ajoutés à la vue, à la souris, au doigt ou au stick droit. */
  private regard = { a: 0, b: 0, zoom: 1, inactif: 9 };
  stick = 0;
  /** Vue extérieure relevée, 0 à 1 : par-dessus un camion pendant que la lance arrose. */
  hausse = 0;
  /** Vues intérieure et casque : la tête se tourne vers la sortie du virage. Sinon le regard reste dans l'axe du véhicule. */
  teteMobile = true;
  /** Inclinaison du téléphone compensée par la vue, rad : l'horizon du jeu reste de niveau avec le vrai. 0 : il suit l'écran. */
  devers = 0;
  /** Vue verrouillée : un doigt qui glisse sur l'écran ne la déplace plus, sauf en vue libre, faite pour ça. Le stick droit de la manette reste actif. */
  private verrou = false;
  get verrouillee() { return this.verrou; }
  set verrouillee(v: boolean) { this.verrou = v; if (!v) return; this.tenue = false; if (!this.cadrage && this.vue !== LIBRE) this.recentrer(); }
  private get fixe() { return this.verrou && !this.cadrage && this.vue !== LIBRE; }
  /** Vrai tant qu'un doigt ou la souris tient la vue. */
  tenue = false;
  tourner(da: number, db: number) {
    this.interrompre();
    if (this.fixe) return;
    const r = this.regard;
    r.a = Math.atan2(Math.sin(r.a + da), Math.cos(r.a + da));
    r.b = borne(r.b + db, this.interieure ? -0.7 : -0.3, this.interieure ? 0.7 : 1.35);
    if (this.interieure) r.a = borne(r.a, -2.6, 2.6);
    r.inactif = 0;
  }
  zoomer(f: number) { this.interrompre(); if (this.fixe) return; this.regard.zoom = borne(this.regard.zoom * f, this.cadrage ? 0.35 : 0.55, this.cadrage ? 2 : this.vue === LIBRE ? 6 : 2.5); this.regard.inactif = 0; }
  recentrer() { Object.assign(this.regard, { a: 0, b: 0, zoom: 1, inactif: 9 }); this.neuf = true; }
  /** Choc ressenti par le conducteur : variation de vitesse du véhicule, m/s, x à droite et z vers l'arrière. */
  encaisser(dvx: number, dvz: number, coussin = false) { if (coussin) this.choc.coussin = true; this.choc.lancer(dvx, dvz); }
  private choc = new InertieTete();
  secouer(intensite: number) { this.secousse = Math.max(this.secousse, borne(intensite / 16, 0.08, 0.95)); }
  get interieure() { return (this.vue === 2 || this.vue === 3) && !this.cible; }

  suivre(m: Vehicule, caisse: THREE.Object3D, dt: number, lireHauteur: (x: number, z: number) => number = hauteurSol, tunnelEn?: Carte["tunnelEn"]) {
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
    if (this.capRendu !== null) { this.cap = this.capRendu; this.capRendu = null; }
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
    } else if (this.cadrage && libre) {
      const k = this.cadrage, a = k.a + r.a + this.stick * 2.7, b = borne(k.b + r.b, 0, 1.35);
      // Écran tourné depuis l'arrivée : on recule pour garder toute la largeur de l'enseigne.
      const fov = portrait ? 64 : 42, large = (q: number, f: number) => q * Math.tan((f * Math.PI) / 360);
      let d = k.rayon * r.zoom * Math.max(1, large(k.ratio, k.fov) / large(ratio, fov), Math.tan((k.fov * Math.PI) / 360) / Math.tan((fov * Math.PI) / 360));
      const ou = () => oeilDe({ x: k.x, y: k.y, z: k.z, a, b, d, fov });
      while (d > 4 && k.dedans(...ou())) d -= 0.5;
      if (Math.abs(this.stick) > 0.1) this.interrompre();
      let p: Pose = { x: k.x, y: k.y, z: k.z, a, b, d, fov }; const n = this.mouvement;
      if (n) { n.t += dt; p = melanger(n.depart, p, n.t / n.duree); if (n.t >= n.duree) this.mouvement = null; }
      const [x, y, z] = oeilDe(p); c.position.set(x, Math.max(y, lireHauteur(x, z) + 0.4), z); c.up.set(0, 1, 0); c.lookAt(p.x, p.y, p.z); c.fov = p.fov;
    } else if (!this.interieure) {
      // Vitesse : le champ s'ouvre, la caméra descend vers la route et prend du retard. Plus la vue est lointaine, plus l'effet est appuyé.
      const pres = this.vue === 1, vif = borne(v / 55, 0, 1.3) * (libre ? 0 : 1), large = this.vue === LOIN;
      // Courte focale de près : le nez grossit et le capot s'étire. Dès qu'on tourne autour du véhicule, on recule en serrant le champ, comme une photo.
      const biais = borne((1 - Math.cos(r.a + this.stick * 2.7)) * 1.1 - 0.15, 0, 1), photo = libre ? 1 : biais * biais * (3 - 2 * biais), loin = 1 + 0.64 * photo;
      // Un véhicule haut ou long masquerait la route : la caméra monte et recule d'autant, et regarde par-dessus le toit.
      const haut = auto ? borne(((caisse.userData.hauteur as number | undefined) ?? 1.4) - 1.45, 0, 1.6) : 0, long = auto ? borne(2 * m.gabarit.demiLongueur - 4.6, 0, 3) : 0;
      // Kart : bien plus court qu'une voiture, la vue se rapproche et s'abaisse d'autant.
      const petit = auto && m.gabarit.demiLongueur < 1.3 ? 1 : 0;
      const d0 = r.zoom * loin * (haut * 1.5 + long * 0.5 + (pres ? 2.8 : large ? 8.2 : 4.5) + (auto ? 1.7 - 1.5 * petit : 0) + (portrait ? 0.95 : 0) + this.recul * (large ? 0.11 : 0.07) + v * 0.008 - vif * (large ? 2.2 : 0.5)), d = d0 * Math.cos(r.b);
      const h = 1 + this.hausse * 3.6 + haut * 1.75 + loin * ((pres ? 0.5 : large ? 2.9 : 1.5) + (auto ? 0.2 - 0.3 * petit : 0) + (portrait ? 0.25 : 0)) - vif * (pres ? 0.1 : large ? 1.3 : 0.5);
      const sx = Math.sin(angle), cx = Math.cos(angle), x = m.x - sx * d, z = m.z + cx * d;
      c.position.set(x, Math.max(this.y + h + d0 * Math.sin(r.b), lireHauteur(x, z) + 0.5), z);
      c.up.set(cx * Math.sin(this.roulis * 0.12), 1, sx * Math.sin(this.roulis * 0.12)).normalize();
      // Au loin de l'axe, on regarde le véhicule lui-même et non la route devant lui.
      const av = 5 * Math.max(0, Math.cos(r.a + this.stick * 2.7)) * Math.max(0, 1 - Math.abs(r.b) * 1.5) * (libre ? 0.2 : 1);
      c.lookAt(m.x + sx * av, this.y + (libre ? 1 : pres ? 1.2 : large ? 2.3 : 1.65) - 0.5 * petit + vif * (large ? 0.6 : 0.3) + haut * 0.9, m.z - cx * av);
      const baseFov = (58 + v * 0.22 + vif * (pres ? 4 : large ? 15 : 9)) * (1 - photo) + 37.5 * photo;
      c.fov = portrait ? borne(baseFov / Math.pow(ratio, 0.45), baseFov, 92) : baseFov;
    } else {
      const casque = this.vue === 2;
      const p = auto
        ? casque && Array.isArray(caisse.userData.oeil) ? new THREE.Vector3(...(caisse.userData.oeil as [number, number, number])) : new THREE.Vector3(...((caisse.userData.capot as [number, number, number] | undefined) ?? [0, 1.12, -0.55]))
        : casque && Array.isArray(caisse.userData.oeil) ? new THREE.Vector3(...(caisse.userData.oeil as [number, number, number])) : casque ? new THREE.Vector3(0, 1.55, 0.10) : new THREE.Vector3(...((caisse.userData.guidon as [number, number, number] | undefined) ?? [0, 1.24, -0.02]));
      const h = this.tete;
      let { lacet, tangage, roulis, cap } = m;
      if (!auto) {
        if (this.neuf) h.oeil.copy(p); else h.oeil.lerp(p, k(9));
        p.copy(h.oeil);
        // Le cou suit le cap et l'angle sans retard dans une courbe tenue, mais ne rend pas les petites corrections de la machine.
        const w = casque ? 5 : 12; h.lacetFin += (m.lacet - h.lacetFin) * k(casque ? 4.5 : 7); h.lacet += (h.lacetFin - h.lacet) * k(5); h.tangage += (m.tangage - h.tangage) * k(casque ? 5 : 7);
        const e = Math.atan2(Math.sin(m.cap - h.cap), Math.cos(m.cap - h.cap));
        if (this.neuf || Math.abs(e) > 0.6) { h.cap = m.cap; h.capV = 0; h.roulis = m.roulis; h.roulisV = 0; }
        else { [h.cap, h.capV] = poursuivre(h.cap, h.capV, h.cap + e, w, dt); [h.roulis, h.roulisV] = poursuivre(h.roulis, h.roulisV, m.roulis, w, dt); }
        lacet = h.lacet; tangage = h.tangage; roulis = h.roulis; cap = h.cap;
      }
      // Choc : la tête file vers l'obstacle, puis la ceinture la ramène. Un pilote de moto se retient au guidon.
      const tete = this.choc, garde2 = auto ? 1 : 0.5; if (this.neuf) tete.raz(); else tete.avancer(dt);
      const chocX = casque ? tete.x * garde2 : 0, chocZ = casque ? tete.z * garde2 : 0; p.x += chocX; p.z += chocZ; p.y -= Math.abs(chocZ) * 0.25;
      caisse.localToWorld(p);
      if (!auto) {
        // Hauteur suivie sans retard dans les côtes, mais sans les secousses de suspension.
        if (this.neuf || Math.abs(p.y - h.y) > 0.6) { h.y = p.y; h.vy = 0; }
        else { const w = casque ? 11 : 16; h.y += h.vy * dt; const e = p.y - h.y; h.y += e * (1 - Math.exp(-2 * w * dt)); h.vy += (e * (1 - Math.exp(-w * dt)) ** 2) / Math.max(dt, 1e-3); }
        p.y = borne(h.y, p.y - 0.09, p.y + 0.09);
        // Écart latéral de la tête : les bras amortissent le balancement, sans que le guidon quitte sa place à l'écran.
        const co = Math.cos(m.cap), si = Math.sin(m.cap), cote = (p.x - m.x) * co + (p.z - m.z) * si;
        h.cote = this.neuf ? cote : borne(h.cote + (cote - h.cote) * k(casque ? 9 : 14), cote - 0.07, cote + 0.07); p.x += (h.cote - cote) * co; p.z += (h.cote - cote) * si;
      }
      // Roue avant levée, la bulle et les compteurs montent devant les yeux : sous le casque, le pilote décale l'épaule et regarde la route à côté.
      let epaule = 0;
      if (!auto) {
        const leve = casque ? lisse(0.13, 0.36, m.tangage - m.penteLong) : 0;
        if (h.epaule < 0.05) h.bord = m.roulis > 0.05 ? 1 : -1;
        h.epaule += (leve - h.epaule) * (this.neuf ? 1 : k(leve > h.epaule ? 4.5 : 3)); epaule = h.epaule * h.bord;
        p.x += Math.cos(m.cap) * epaule * EPAULE; p.z += Math.sin(m.cap) * epaule * EPAULE; p.y -= Math.abs(epaule) * 0.03;
      }
      c.position.copy(p);
      const garde = auto ? 1 : casque ? 0.45 : 0.85, penche = roulis * garde * Math.cos(r.a);
      c.up.set(0, 1, 0); c.rotation.order = "YXZ";
      c.rotation.set(tangage * (casque ? 0.6 : 1) - (auto ? (casque && m.gabarit.demiLongueur < 1.3 ? 0.24 : 0.07) : casque ? 0.32 : 0.11) + r.b, -(cap + (this.teteMobile ? borne(lacet * (casque ? (auto ? 0.2 : 0.32) : 0), -0.45, 0.45) : 0)) - this.regard.a - this.stick * 1.8, -penche - epaule * 0.07);
      if (chocX || chocZ) { c.rotateX(chocZ * 0.9); c.rotateZ(-chocX * 1.1); } // le menton plonge, la tête penche vers le choc
      const baseFov = 68 + v * 0.16;
      c.fov = portrait ? borne(baseFov / Math.pow(ratio, 0.38), baseFov, 96) : baseFov;
    }
    this.neuf = false;
    if (this.fondu) {
      const f = this.fondu; f.t += dt; const u = adoucir(f.t / f.duree);
      if (u >= 1 || f.p.distanceTo(c.position) > 45) this.fondu = null;
      else { const q = c.quaternion.clone(); c.position.lerpVectors(f.p, c.position.clone(), u); c.position.y = Math.max(c.position.y, lireHauteur(c.position.x, c.position.z) + 0.4); c.quaternion.slerpQuaternions(f.q, q, u); c.fov = f.fov + (c.fov - f.fov) * u; }
    }
    // En tunnel, la vue de dehors reste entre les parois et sous la dalle.
    if (tunnelEn && !this.interieure && tunnelEn(m.x, m.z, m.y + 0.5)) { const t = tunnelEn(c.position.x, c.position.z, m.y + 1, 14); if (t) { c.position.y = Math.min(c.position.y, t.y + t.haut - 0.5); const d = t.demi - 0.5, l = t.cloison ? (t.lat < 0 ? borne(t.lat, -d, -0.8) : borne(t.lat, 0.8, d)) : borne(t.lat, -d, d); c.position.x -= t.tz * (l - t.lat); c.position.z += t.tx * (l - t.lat); } }
    if (this.secousse > 0.005) {
      // Secousse en ondes rapides plutôt qu'en sauts au hasard, et quatre à cinq fois plus faible sous le casque.
      const a = this.secousse * 0.12 * (this.vue === 2 && !this.cible ? (auto ? 0.5 : 0.22) : 1), t = (this.phaseSec += dt);
      c.position.x += Math.sin(t * 71) * a; c.position.y += Math.sin(t * 89 + 1) * a; c.position.z += Math.sin(t * 63 + 2) * a;
      this.secousse *= Math.exp(-9 * dt);
    } else this.secousse = 0;
    if (this.devers && !libre) c.rotateZ(-this.devers);
    // Plan proche aussi loin que la vue le permet : hors de l'habitacle, la profondeur est alors cinq à sept fois plus fine et rien ne scintille au loin
    c.near = this.interieure ? 0.12 : borne(Math.hypot(c.position.x - m.x, c.position.y - m.y, c.position.z - m.z) * 0.2, 0.12, 0.8);
    c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
}
