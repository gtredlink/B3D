/** Circulation : piste d'essai (Trafic) et vraies cartes (TraficReseau). */
import type { TronconRoute } from "./carte/types.ts";
import { contactBoites, heurter, type Contact2D, type Corps } from "./physique/collisions.ts";

export type CallbackChocUsagers = (a: Usager, b: Usager, c: Contact2D, vn: number) => void;
import { G, borne } from "./physique/maths.ts";
import type { Vehicule } from "./physique/vehicule.ts";
import { LONGUEUR, PISTE, projeter, surPiste } from "./piste.ts";

export interface Gabarit { nom: string; L: number; l: number; h: number; m: number; vmax: number; accel: number }
export const TYPES: Gabarit[] = [
  { nom: "une citadine", L: 3.8, l: 1.7, h: 1.5, m: 1080, vmax: 23, accel: 1.6 },
  { nom: "une berline", L: 4.6, l: 1.82, h: 1.45, m: 1480, vmax: 25, accel: 1.9 },
  { nom: "un utilitaire", L: 5.2, l: 1.98, h: 2.3, m: 2100, vmax: 22, accel: 1.2 },
  { nom: "un camion", L: 7.6, l: 2.35, h: 3.1, m: 8500, vmax: 19, accel: 0.7 },
];
const VOIE = 2.25;

export interface Usager extends Corps {
  type: number; teinte: number;
  sens: 1 | -1; s: number; d: number; vit: number;
  freine: boolean; klaxon: number; bloque: number; deport: boolean;
  /** Secondes depuis un accident ; 0 = roule normalement. */
  libre: number;
  tour: number;
  biais: number; // rad, nez tourné pendant un écart
}

const modulo = (x: number) => ((x % LONGUEUR) + LONGUEUR) % LONGUEUR;
/** Distance vers l'avant, dans le sens de marche. */
const devant = (de: number, a: number, sens: number) => modulo((a - de) * sens);
/** Vitesse de virage confortable, avec anticipation du freinage. Une table par sens. */
const VITESSES = ([1, -1] as const).map((sens) => {
  const n = PISTE.length, v = PISTE.map((p) => Math.sqrt(2.6 / Math.max(1e-4, Math.abs(p.courbure)))), pas = PISTE[1].s;
  for (let t = 0; t < 2 * n; t++) { const i = sens > 0 ? 2 * n - 1 - t : t, a = (i + n) % n, b = (((i + sens) % n) + n) % n; v[a] = Math.min(v[a], Math.sqrt(v[b] ** 2 + 2 * 1.4 * pas)); }
  return v;
});

export class Trafic {
  usagers: Usager[] = [];
  private graine = 11;
  private alea() { this.graine = (this.graine * 16807) % 2147483647; return this.graine / 2147483647; }

  regler(nombre: number, sJoueur: number) {
    this.usagers = [];
    for (let i = 0; i < nombre; i++) {
      const t = this.alea(), type = t < 0.42 ? 0 : t < 0.76 ? 1 : t < 0.92 ? 2 : 3, g = TYPES[type], sens = i % 2 ? -1 : 1;
      const o: Usager = { type, teinte: Math.floor(this.alea() * 6), sens, s: 0, d: VOIE, vit: 0, freine: false, klaxon: 0, bloque: 0, deport: false, libre: 0, tour: 0, biais: 0,
        x: 0, z: 0, cap: 0, vx: 0, vz: 0, w: 0, m: g.m, I: (g.m * (g.L ** 2 + g.l ** 2)) / 12, dl: g.l / 2, dL: g.L / 2 };
      this.usagers.push(o); this.poser(o, modulo(sJoueur + 90 + ((i + this.alea() * 0.4) / nombre) * (LONGUEUR - 180)), sJoueur);
    }
  }

  /** Remet un usager sur la route, dans un espace libre et loin du joueur. */
  private poser(o: Usager, s: number, sJoueur: number) {
    for (let k = 0; k < 80; k++) {
      const q = modulo(s + k * 25), ecart = (a: number) => Math.min(modulo(a - q), modulo(q - a));
      if (ecart(sJoueur) > 80 && this.usagers.every((a) => a === o || a.sens !== o.sens || ecart(a.s) > 22)) { s = q; break; }
    }
    Object.assign(o, { s, d: VOIE, libre: 0, bloque: 0, deport: false, klaxon: 0, w: 0, biais: 0 });
    o.vit = Math.min(TYPES[o.type].vmax, this.limite(o)) * 0.9; this.situer(o);
  }

  private limite(o: Usager) { return VITESSES[o.sens > 0 ? 0 : 1][Math.floor(o.s / PISTE[1].s) % PISTE.length]; }

  private situer(o: Usager) {
    const p = surPiste(o.s, o.d * o.sens);
    o.x = p.x; o.z = p.z; o.cap = (o.sens > 0 ? p.cap : p.cap + Math.PI) + o.biais; o.vx = Math.sin(o.cap) * o.vit; o.vz = -Math.cos(o.cap) * o.vit;
  }

  /** Dégage la route autour d'un point, avant de replacer le joueur. */
  degager(s: number) {
    for (const o of this.usagers) if (Math.min(modulo(o.s - s), modulo(s - o.s)) < 45) this.poser(o, modulo(s + LONGUEUR / 2), s);
  }

  pas(dt: number, j: Vehicule, onChocUsagers?: CallbackChocUsagers) {
    const pj = projeter(j.x, j.z), cj = pj ? surPiste(pj.s, 0).cap : 0, vj = Math.cos(j.cap - cj) * j.u - Math.sin(j.cap - cj) * j.v;
    for (const o of this.usagers) {
      if (o.libre > 0) { this.glisser(o, dt, j, pj?.s ?? 0); continue; }
      const g = TYPES[o.type];
      let ecart = 200, vLead = 40, immobile = false, joueurDevant = false;
      const suivre = (s: number, dRoute: number, demi: number, larg: number, v: number, estJoueur: boolean) => {
        const av = devant(o.s, s, o.sens);
        if (av > 150 || Math.abs(dRoute * o.sens - o.d) > o.dl + larg + 0.3) return;
        const e = av - o.dL - demi;
        if (e < ecart) { ecart = e; vLead = v * o.sens; immobile = Math.abs(v) < 0.8; joueurDevant = estJoueur; }
      };
      if (pj && Math.abs(pj.d) < 7) suivre(pj.s, pj.d, j.gabarit.demiLongueur, j.gabarit.demiLargeur, vj, true);
      for (const a of this.usagers) if (a !== o) suivre(a.s, a.d * a.sens, a.dL, a.dl, a.libre > 0 ? 0 : a.vit * a.sens, false);

      // Suivi à distance de sécurité (modèle du conducteur intelligent), borné par le freinage possible
      const v0 = Math.max(2, Math.min(g.vmax, this.limite(o))), voulu = 3 + Math.max(0, o.vit * 1.4 + (o.vit * (o.vit - vLead)) / (2 * Math.sqrt(g.accel * 2.5)));
      const acc = borne(g.accel * (1 - (o.vit / v0) ** 4 - (voulu / Math.max(0.5, ecart)) ** 2), o.type === 3 ? -5.5 : -7.5, g.accel);
      o.freine = acc < -0.7 || (o.vit < 0.3 && ecart < 8);
      o.vit = Math.max(0, o.vit + acc * dt);

      // Bloqué derrière un obstacle arrêté : coup de klaxon, puis contournement si la voie d'en face est vide
      o.bloque = immobile && ecart < 9 && o.vit < 1 ? o.bloque + dt : Math.max(0, o.bloque - dt * 0.5);
      if (o.klaxon > 0) o.klaxon -= dt;
      if (joueurDevant && o.bloque > 2.5 && o.klaxon <= -4) o.klaxon = 0.7; else if (o.klaxon <= 0) o.klaxon = Math.max(-5, o.klaxon - dt);
      if (!o.deport && o.bloque > 4.5) o.deport = this.voieVide(o, pj, j);
      if (o.deport) {
        const gene = (s: number, d: number) => { const a = devant(o.s, s, o.sens); return (a < 14 || a > LONGUEUR - 9) && d * o.sens > 0; };
        if (!(pj && Math.abs(pj.d) < 7 && gene(pj.s, pj.d)) && !this.usagers.some((a) => a !== o && gene(a.s, a.d * a.sens))) { o.deport = false; o.bloque = 0; }
        // Au pas tant que l'obstacle est encore devant le capot
        else if (ecart < 9) o.vit = ecart > 0.9 ? 0.6 : 0; else o.vit = Math.max(o.vit, 0.6);
      }
      const lat = borne((o.deport ? -1.9 : VOIE) - o.d, -1.3 * dt, 1.3 * dt) * (o.deport ? 1 : Math.min(1, o.vit / 1.5));
      o.d += lat; o.biais += (Math.atan2(lat / dt, Math.max(4, o.vit)) - o.biais) * Math.min(1, 3 * dt);
      o.s = modulo(o.s + o.vit * o.sens * dt); o.tour += (o.vit / 0.32) * dt;
      this.situer(o);
    }
    for (let i = 0; i < this.usagers.length; i++) for (let k = i + 1; k < this.usagers.length; k++) {
      const a = this.usagers[i], b = this.usagers[k];
      if (Math.hypot(a.x - b.x, a.z - b.z) > a.dL + b.dL + a.dl + b.dl + 0.5) continue;
      const c = contactBoites(a, b);
      if (!c) continue;
      const vn = heurter(a, b, c);
      if (vn > 0.4 || a.libre > 0 || b.libre > 0) {
        this.liberer(a); this.liberer(b);
        if (vn > 1.2) onChocUsagers?.(a, b, c, vn);
      } else {
        a.vit = Math.min(a.vit, 0.4);
        b.vit = Math.min(b.vit, 0.4);
      }
    }
  }

  private voieVide(o: Usager, pj: ReturnType<typeof projeter>, j: Vehicule) {
    const libre = (s: number, d: number) => { const a = devant(o.s, s, o.sens); return d * o.sens > 0 || (a > 75 && a < LONGUEUR - 12); };
    return !(pj && Math.abs(pj.d) < 7 && !libre(pj.s, pj.d) && j.vitesse > 1) && this.usagers.every((a) => a === o || libre(a.s, a.d * a.sens));
  }

  liberer(o: Usager) { if (!o.libre) o.libre = 1e-3; }

  /** Après un choc : la voiture glisse, tourne, s'arrête, puis disparaît quand personne ne la regarde. */
  private glisser(o: Usager, dt: number, j: Vehicule, sJ: number) {
    o.libre += dt; o.freine = true; o.klaxon = 0;
    const v = Math.hypot(o.vx, o.vz), f = Math.min(v, 0.62 * G * dt);
    if (v > 1e-6) { o.vx -= (o.vx / v) * f; o.vz -= (o.vz / v) * f; }
    o.w -= borne(o.w, -4 * dt, 4 * dt); o.x += o.vx * dt; o.z += o.vz * dt; o.cap += o.w * dt;
    const p = projeter(o.x, o.z); if (p) { o.s = p.s; o.d = p.d * o.sens; }
    const loin = Math.hypot(o.x - j.x, o.z - j.z);
    if ((o.libre > 8 && loin > 130) || o.libre > 25) this.poser(o, modulo(sJ + LONGUEUR / 2), sJ);
  }
}

interface EtatReseau {
  route: number;
  seg: number;
  t: number; // 0..1 sur le segment
}

interface SortieNoeud {
  route: number;
  sens: 1 | -1;
}

/** Circulation fluide sur les routes d'un monde ouvert avec chaînage aux carrefours et ralentissement en virage. */
export class TraficReseau {
  usagers: Usager[] = [];
  private etats: EtatReseau[] = [];
  private routes: readonly TronconRoute[];
  private adjacence = new Map<number, SortieNoeud[]>();
  private graine = 29;
  private alea() { this.graine = (this.graine * 16807) % 2147483647; return this.graine / 2147483647; }

  constructor(routes: readonly TronconRoute[]) {
    this.routes = routes.filter((r) => r.points.length >= 3 && r.largeur >= 4.5 && r.surface !== "terre");
    this.routes.forEach((r, idx) => {
      if (r.noeudDepart !== undefined) {
        const l = this.adjacence.get(r.noeudDepart);
        if (l) l.push({ route: idx, sens: 1 });
        else this.adjacence.set(r.noeudDepart, [{ route: idx, sens: 1 }]);
      }
      if (r.noeudArrivee !== undefined && !r.sensUnique) {
        const l = this.adjacence.get(r.noeudArrivee);
        if (l) l.push({ route: idx, sens: -1 });
        else this.adjacence.set(r.noeudArrivee, [{ route: idx, sens: -1 }]);
      }
    });
  }

  regler(nombre: number, xJ: number, zJ: number) {
    this.usagers = [];
    this.etats = [];
    if (!this.routes.length) return;
    for (let i = 0; i < nombre; i++) {
      const t = this.alea(), type = t < 0.45 ? 0 : t < 0.8 ? 1 : t < 0.94 ? 2 : 3, g = TYPES[type];
      const o: Usager = {
        type, teinte: Math.floor(this.alea() * 6), sens: i % 2 ? -1 : 1, s: 0, d: 1.4, vit: 0,
        freine: false, klaxon: 0, bloque: 0, deport: false, libre: 0, tour: 0, biais: 0,
        x: 0, z: 0, cap: 0, vx: 0, vz: 0, w: 0, m: g.m, I: (g.m * (g.L ** 2 + g.l ** 2)) / 12, dl: g.l / 2, dL: g.L / 2,
      };
      const st: EtatReseau = { route: 0, seg: 0, t: 0 };
      this.usagers.push(o);
      this.etats.push(st);
      this.repositionner(i, xJ, zJ);
    }
  }

  private repositionner(i: number, xJ: number, zJ: number) {
    if (!this.routes.length) return;
    const o = this.usagers[i], st = this.etats[i];
    // Collecte d'abord les segments proches [110, 620] m pour garder un trafic vivant même sur 100+ km
    const proches: { ri: number; si: number }[] = [];
    const larges: { ri: number; si: number }[] = [];
    for (let ri = 0; ri < this.routes.length; ri++) {
      const pts = this.routes[ri].points;
      for (let si = 0; si < pts.length - 1; si += 4) {
        const p = pts[si];
        const d = Math.hypot(p.x - xJ, p.z - zJ);
        if (d >= 110 && d <= 620) proches.push({ ri, si });
        else if (d >= 65 && d <= 1400) larges.push({ ri, si });
      }
    }
    let ri = 0, si = 0;
    if (proches.length > 0) {
      const c = proches[Math.floor(this.alea() * proches.length)];
      ri = c.ri; si = c.si;
    } else if (larges.length > 0) {
      const c = larges[Math.floor(this.alea() * larges.length)];
      ri = c.ri; si = c.si;
    } else {
      ri = Math.floor(this.alea() * this.routes.length);
      si = Math.floor(this.alea() * (this.routes[ri].points.length - 1));
    }
    const r = this.routes[ri];
    st.route = ri; st.seg = si; st.t = 0;
    o.sens = r.sensUnique ? 1 : this.alea() < 0.5 ? 1 : -1;
    o.d = r.sensUnique ? 0 : Math.min(2.2, r.largeur * 0.24);
    o.vit = Math.min(TYPES[o.type].vmax, r.vitesseMax / 3.6) * 0.72;
    o.libre = 0; o.bloque = 0; o.w = 0;
    // Évite de faire apparaître un véhicule sur un autre usager (< 22 m)
    const librePosition = () => this.usagers.every((a, k) => k === i || Math.hypot(a.x - o.x, a.z - o.z) >= 22);
    this.placerSurSegment(o, st);
    if (!librePosition()) {
      const pool = proches.length > 0 ? proches : larges;
      for (let essai = 0; essai < 25 && pool.length > 0; essai++) {
        const c = pool[Math.floor(this.alea() * pool.length)];
        st.route = c.ri; st.seg = c.si; st.t = 0;
        const rr = this.routes[c.ri];
        o.sens = rr.sensUnique ? 1 : this.alea() < 0.5 ? 1 : -1;
        o.d = rr.sensUnique ? 0 : Math.min(2.2, rr.largeur * 0.24);
        this.placerSurSegment(o, st);
        if (librePosition()) break;
      }
    }
  }

  private enchainerNoeud(o: Usager, st: EtatReseau, noeudId: number | undefined, xJ: number, zJ: number): boolean {
    if (noeudId === undefined) return false;
    const sorties = this.adjacence.get(noeudId);
    if (!sorties || sorties.length === 0) return false;
    const candidates = sorties.filter((s) => !(s.route === st.route && s.sens === -o.sens));
    const liste = candidates.length > 0 ? candidates : sorties;
    const choix = liste[Math.floor(this.alea() * liste.length)];
    const r = this.routes[choix.route];
    st.route = choix.route;
    o.sens = choix.sens;
    st.seg = o.sens > 0 ? 0 : r.points.length - 2;
    st.t = o.sens > 0 ? 0 : 1;
    o.d = r.sensUnique ? 0 : Math.min(2.2, r.largeur * 0.24);
    if (Math.hypot(o.x - xJ, o.z - zJ) > 700) return false;
    return true;
  }

  private placerSurSegment(o: Usager, st: EtatReseau) {
    const r = this.routes[st.route], a = r.points[st.seg], b = r.points[st.seg + 1];
    const tx = a.tx + (b.tx - a.tx) * st.t, tz = a.tz + (b.tz - a.tz) * st.t, l = Math.hypot(tx, tz) || 1;
    const ux = tx / l, uz = tz / l;
    o.x = a.x + (b.x - a.x) * st.t - uz * o.d * o.sens;
    o.z = a.z + (b.z - a.z) * st.t + ux * o.d * o.sens;
    o.cap = o.sens > 0 ? Math.atan2(ux, -uz) : Math.atan2(-ux, uz);
    o.vx = Math.sin(o.cap) * o.vit;
    o.vz = -Math.cos(o.cap) * o.vit;
  }

  degager(xJ: number, zJ: number) {
    for (let i = 0; i < this.usagers.length; i++) {
      if (Math.hypot(this.usagers[i].x - xJ, this.usagers[i].z - zJ) < 35) this.repositionner(i, xJ, zJ);
    }
  }

  liberer(o: Usager) { if (!o.libre) o.libre = 1e-3; }

  pas(dt: number, j: Vehicule, onChocUsagers?: CallbackChocUsagers) {
    for (let i = 0; i < this.usagers.length; i++) {
      const o = this.usagers[i], st = this.etats[i];
      if (o.libre > 0) {
        o.libre += dt; o.freine = true;
        const v = Math.hypot(o.vx, o.vz), f = Math.min(v, 0.62 * G * dt);
        if (v > 1e-6) { o.vx -= (o.vx / v) * f; o.vz -= (o.vz / v) * f; }
        o.w -= borne(o.w, -4 * dt, 4 * dt); o.x += o.vx * dt; o.z += o.vz * dt; o.cap += o.w * dt;
        if (o.libre > 15 || Math.hypot(o.x - j.x, o.z - j.z) > 220) this.repositionner(i, j.x, j.z);
        continue;
      }
      const r = this.routes[st.route], g = TYPES[o.type];
      const ptA = r.points[st.seg];
      const vVirage = Math.sqrt(3.2 / Math.max(1e-4, Math.abs(ptA.courbure)));
      const v0 = Math.max(3, Math.min(g.vmax, r.vitesseMax / 3.6, vVirage) * 0.88);
      // Ralentit devant le joueur ou un autre véhicule proche (voie + vigilance carrefour)
      const presCarrefour = st.seg <= 2 || st.seg >= r.points.length - 4;
      let freine = false;
      const sx = Math.sin(o.cap), sz = -Math.cos(o.cap);
      const detecter = (x: number, z: number, demi: number, larg: number, idxAutre: number, vitAutre: number) => {
        const dx = x - o.x, dz = z - o.z;
        const av = dx * sx + dz * sz;
        const lat = Math.abs(dx * -sz + dz * sx);
        if (av > 0 && av < 18 + demi + o.dL && lat < o.dl + larg + 0.65) return true;
        if (presCarrefour && av > -1 && av < 20 + demi + o.dL && lat < o.dl + larg + 3.5) {
          // Bris de symétrie pour éviter l'interblocage entre deux voitures arrêtées
          if (o.vit < 0.6 && vitAutre < 0.6 && idxAutre >= 0 && i > idxAutre) return false;
          return true;
        }
        return false;
      };
      if (detecter(j.x, j.z, j.gabarit.demiLongueur, j.gabarit.demiLargeur, -1, j.vitesse)) freine = true;
      if (!freine) {
        for (let k = 0; k < this.usagers.length; k++) {
          if (k === i) continue;
          const a = this.usagers[k];
          if (detecter(a.x, a.z, a.dL, a.dl, k, a.vit)) { freine = true; break; }
        }
      }
      o.freine = freine || o.vit > v0 + 1.5;
      o.vit = borne(o.vit + (freine ? -6.5 : o.vit > v0 ? -3.5 : g.accel) * dt, 0, Math.max(o.vit, v0));
      o.tour += (o.vit / 0.32) * dt;

      const a = r.points[st.seg], b = r.points[st.seg + 1];
      const segLen = Math.max(0.5, Math.hypot(b.x - a.x, b.z - a.z));
      st.t += (o.vit * dt * o.sens) / segLen;
      if (st.t >= 1) {
        st.t -= 1;
        if (st.seg < r.points.length - 2) st.seg++;
        else if (!this.enchainerNoeud(o, st, r.noeudArrivee, j.x, j.z)) this.repositionner(i, j.x, j.z);
      } else if (st.t < 0) {
        st.t += 1;
        if (st.seg > 0) st.seg--;
        else if (!this.enchainerNoeud(o, st, r.noeudDepart, j.x, j.z)) this.repositionner(i, j.x, j.z);
      }
      this.placerSurSegment(o, st);
      if (Math.hypot(o.x - j.x, o.z - j.z) > 650) this.repositionner(i, j.x, j.z);
    }

    // Résolution des collisions entre véhicules du trafic
    for (let i = 0; i < this.usagers.length; i++) {
      for (let k = i + 1; k < this.usagers.length; k++) {
        const a = this.usagers[i], b = this.usagers[k];
        if (Math.hypot(a.x - b.x, a.z - b.z) > a.dL + b.dL + a.dl + b.dl + 0.5) continue;
        const c = contactBoites(a, b);
        if (!c) continue;
        const vn = heurter(a, b, c);
        if (vn > 0.4 || a.libre > 0 || b.libre > 0) {
          this.liberer(a); this.liberer(b);
          if (vn > 1.2) onChocUsagers?.(a, b, c, vn);
        } else {
          a.vit = Math.min(a.vit, 0.4);
          b.vit = Math.min(b.vit, 0.4);
        }
      }
    }
  }
}
