import { HAUTEUR_TROTTOIR, LARGEUR_TROTTOIR } from "./carte/mondeProcedural.ts";
import type { TronconRoute } from "./carte/types.ts";
import { arreter, derive, flaner, humeur, tourner, type Humeur } from "./flanerie.ts";

/**
 * Piétons des villes : ils marchent sur les trottoirs autour du joueur, seuls ou à deux, s'arrêtent pour discuter ou lire leur
 * téléphone, et s'écartent toujours à temps d'un véhicule : personne n'est jamais renversé.
 * Position tenue en abscisse le long de la rue (`s`) et écart depuis la bordure (`lat`, vers les façades).
 */
export interface Tenue {
  femme: boolean; taille: number; carrure: number; peau: number; cheveux: number;
  coiffure: "court" | "long" | "chignon" | "casquette" | "chauve";
  haut: number; bas: number; chaussures: number;
  manches: "longues" | "courtes"; jambes: "pantalon" | "short" | "jupe" | "robe";
  sac: "aucun" | "dos" | "main"; teinteSac: number; veste: boolean;
}
export interface Menace { x: number; z: number; vx: number; vz: number; cap: number; dl: number; dL: number }
interface Trottoir { r: TronconRoute; c: number; i0: number; i1: number; s0: number; s1: number }
export interface Pieton extends Humeur {
  actif: boolean; t: number; s: number; lat: number; voie: number; sens: number; allure: number; vit: number;
  x: number; y: number; z: number; cap: number; phase: number; pose: "marche" | "telephone" | "discute" | "hele"; fuite: number; tenue: Tenue; k: number;
  /** Numéro propre, compagnon de marche (et son numéro : les places sont réutilisées), pas de côté en croisant quelqu'un, et droiture du dernier pas. */
  numero: number; avec?: Pieton; avecNo?: number; evite: number; veille: number; droit: number;
}

const LAT_MIN = -0.8, LAT_MAX = 3.7, PRES = 28, LOIN = 150, OUBLI = 185;
const PEAUX = [0xf0c9a8, 0xe3b48f, 0xd09a70, 0xa86f48, 0x7a4c30, 0x553422];
const CHEVEUX = [0x1c1714, 0x33241a, 0x5a3b22, 0x8a5f33, 0xc49a58, 0x8f3f22, 0xa9a7a3];
const HAUTS = [0xf2efe8, 0x23272f, 0x2f4f7d, 0x8c2f2f, 0x4d6b48, 0xd8a33c, 0x7c8790, 0xc96f52, 0x6b4a77, 0x9ec3d6, 0xe3b7bd, 0x3c7f86];
const BAS = [0x2b3a55, 0x1f2229, 0x46566e, 0x8d7f69, 0x5b5f63, 0xc7b999, 0x3f4a3a];
const ROBES = [0xb5423c, 0x2f5f8a, 0xe0b04a, 0x3f7d5f, 0x24262c, 0xd98aa0, 0xece6d8];
const SOULIERS = [0x1b1b1e, 0xe9e7e2, 0x5b3a24, 0x9b2f2f, 0x34435c];

export function tirerTenue(h: () => number): Tenue {
  const de = <T,>(t: readonly T[]) => t[Math.floor(h() * t.length)], femme = h() < 0.5, j = h(), c = h();
  const jambes = femme ? (j < 0.24 ? "robe" : j < 0.42 ? "jupe" : j < 0.54 ? "short" : "pantalon") : j < 0.24 ? "short" : "pantalon";
  const veste = jambes !== "short" && h() < 0.35;
  return {
    femme, jambes, veste, taille: femme ? 1.57 + h() * 0.18 : 1.68 + h() * 0.2, carrure: 0.92 + h() * 0.22, peau: de(PEAUX), cheveux: de(CHEVEUX),
    coiffure: femme ? (c < 0.55 ? "long" : c < 0.78 ? "chignon" : c < 0.92 ? "court" : "casquette") : c < 0.7 ? "court" : c < 0.87 ? "casquette" : "chauve",
    haut: jambes === "robe" ? de(ROBES) : de(HAUTS), bas: jambes === "jupe" ? de(ROBES) : de(BAS), chaussures: de(SOULIERS),
    manches: veste || h() < 0.4 ? "longues" : "courtes", sac: h() < 0.2 ? "dos" : femme && h() < 0.4 ? "main" : "aucun", teinteSac: de(HAUTS),
  };
}

export class Pietons {
  readonly gens: Pieton[] = [];
  readonly trottoirs: Trottoir[] = [];
  private grille = new Map<string, number[]>();
  private h: () => number; private sol: (x: number, z: number) => number; private attente = 0; private numero = 0;

  constructor(routes: readonly TronconRoute[], sol: (x: number, z: number) => number, hasard: () => number = Math.random) {
    this.h = hasard; this.sol = sol;
    for (const r of routes) for (const c of [-1, 1]) {
      const t = c > 0 ? r.trottoirD : r.trottoirG; if (!t) continue;
      for (let i = 0; i < t.length; i++) {
        if (t[i] < HAUTEUR_TROTTOIR * 0.99) continue;
        const i0 = i; while (i + 1 < t.length && t[i + 1] >= HAUTEUR_TROTTOIR * 0.99) i++;
        if (r.points[i].s - r.points[i0].s < 14) continue;
        const n = this.trottoirs.push({ r, c, i0, i1: i, s0: r.points[i0].s, s1: r.points[i].s }) - 1, cles = new Set<string>();
        for (let k = i0; k <= i; k++) cles.add(this.cle(r.points[k].x, r.points[k].z));
        for (const q of cles) (this.grille.get(q) ?? this.grille.set(q, []).get(q)!).push(n);
      }
    }
  }
  private cle(x: number, z: number) { return Math.floor(x / 100) + "," + Math.floor(z / 100); }

  /** Repère de la rue à l'abscisse du piéton. */
  private repere(p: Pieton) {
    const { r, c, i0, i1 } = this.trottoirs[p.t], P = r.points;
    while (p.k < i1 - 1 && P[p.k + 1].s < p.s) p.k++;
    while (p.k > i0 && P[p.k].s > p.s) p.k--;
    const a = P[p.k], b = P[p.k + 1], f = Math.min(1, Math.max(0, (p.s - a.s) / Math.max(0.01, b.s - a.s)));
    let tx = a.tx + (b.tx - a.tx) * f, tz = a.tz + (b.tz - a.tz) * f; const n = Math.hypot(tx, tz); tx /= n; tz /= n;
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f, tx, tz, nx: -tz * c, nz: tx * c, demi: r.largeur / 2 };
  }
  private poser(p: Pieton) {
    const q = this.repere(p), l = q.demi + p.lat;
    p.x = q.x + q.nx * l; p.z = q.z + q.nz * l;
    p.y = p.lat > 0.1 && p.lat < LARGEUR_TROTTOIR - 0.1 ? q.y + HAUTEUR_TROTTOIR : this.sol(p.x, p.z);
    return q;
  }

  private naitre(x: number, z: number, effectif: number, dMin: number) {
    const cx = Math.floor(x / 100), cz = Math.floor(z / 100), proches = new Set<number>();
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const n of this.grille.get(cx + i + "," + (cz + j)) ?? []) proches.add(n);
    if (!proches.size) return;
    const t = [...proches][Math.floor(this.h() * proches.size)], T = this.trottoirs[t], s = T.s0 + 1.5 + this.h() * (T.s1 - T.s0 - 3);
    const libre = () => { let p = this.gens.find((g) => !g.actif); if (!p && this.gens.length < effectif) this.gens.push((p = {} as Pieton)); return p; };
    const creer = (o: Partial<Pieton>) => {
      const p = libre(); if (!p) return;
      Object.assign(p, { actif: true, t, s, lat: 0.65 + this.h() * 1.05, sens: this.h() < 0.5 ? 1 : -1, allure: 1.05 + this.h() * 0.55, phase: this.h() * 6.28, pose: "marche", fuite: 0, tenue: tirerTenue(this.h), k: T.i0, numero: ++this.numero, avec: undefined, avecNo: 0, evite: 0, veille: this.h() * 0.4, droit: 1 }, humeur(this.h), o);
      p.voie = p.lat; p.vit = p.pose === "marche" ? p.allure : 0;
      const q = this.poser(p), d = Math.hypot(p.x - x, p.z - z);
      if (d < dMin || d > LOIN || this.gens.some((g) => g !== p && g.actif && g.t === t && Math.abs(g.s - p.s) < 0.6 && Math.abs(g.lat - p.lat) < 0.5)) { p.actif = false; return; }
      p.cap = Math.atan2(q.tx * p.sens, -q.tz * p.sens); return p;
    };
    const sorte = this.h();
    if (sorte < 0.14) { if (creer({ pose: "discute", sens: 1, lat: 0.95, s: s - 0.42 })) creer({ pose: "discute", sens: -1, lat: 0.95, s: s + 0.42 }); }
    else if (sorte < 0.24) creer({ pose: "telephone", lat: 2.25 });
    else if (sorte < 0.42) { const a = creer({ lat: 0.62 }); if (a) creer({ lat: 1.28, sens: a.sens, allure: a.allure, avec: a, avecNo: a.numero }); }
    else creer({});
  }

  /** @param effectif nombre visé autour du joueur. */
  pas(dt: number, x: number, z: number, effectif: number, menaces: readonly Menace[]) {
    let actifs = 0;
    for (const p of this.gens) {
      if (!p.actif) continue;
      if (Math.hypot(p.x - x, p.z - z) > OUBLI) { p.actif = false; continue; }
      actifs++; this.avancer(p, dt, menaces);
    }
    // Rue vide (arrivée en ville par la carte) : peuplée d'un coup ; ensuite les nouveaux arrivent de loin.
    if ((this.attente -= dt) > 0) return;
    this.attente = 0.15;
    const vide = actifs === 0;
    for (let i = 0; i < (vide ? effectif * 2 : 2) && this.gens.reduce((n, g) => n + +g.actif, 0) < effectif; i++) this.naitre(x, z, effectif, vide ? 6 : PRES + 30);
  }

  /** Quelqu'un arrive en face ou traîne devant : léger pas de côté, puis retour à sa ligne. */
  private croiser(p: Pieton, dt: number) {
    if ((p.veille -= dt) > 0) return; p.veille = 0.35; let vise = 0;
    for (const g of this.gens) {
      if (g === p || !g.actif || g.t !== p.t || g.avec === p) continue;
      const d = (g.s - p.s) * p.sens, e = p.lat - g.lat; if (d < 0.2 || d > 4 || Math.abs(e) > 0.75) continue;
      vise = (Math.abs(e) > 0.08 ? Math.sign(e) : p.sens) * 0.6; break;
    }
    p.evite += (vise - p.evite) * (vise ? 0.6 : 0.25);
  }

  private avancer(p: Pieton, dt: number, menaces: readonly Menace[]) {
    const T = this.trottoirs[p.t], q = this.repere(p);
    const marche = p.pose === "marche", chef = p.avec?.actif && p.avec.numero === p.avecNo && p.avec.t === p.t && marche ? p.avec : null;
    if (flaner(p, dt, this.h, marche) && !chef && this.h() < 0.16) p.sens = -p.sens;
    // À deux, on règle son pas sur l'autre : mêmes départs, mêmes arrêts, demi-tours ensemble.
    if (chef) { p.sens = chef.sens; p.pause = chef.pause; p.elan = chef.elan; if (p.pause > 0 && p.geste !== "telephone") p.vise = 0.9 * p.sens * T.c; }
    else if (marche) this.croiser(p, dt);
    const voie = marche ? Math.max(0.45, Math.min(2.2, p.voie + (chef ? derive(chef, 0.2) : derive(p, 0.34)) + p.evite)) : p.voie;
    let vs = marche ? p.sens * p.allure * p.elan * p.droit : 0, vl = Math.max(-0.45, Math.min(0.45, (voie - p.lat) * 0.9)) * (marche ? Math.min(1, p.elan) : 1), urgent = false;
    if (chef) vs += Math.max(-0.8, Math.min(0.8, (chef.s + derive(p, 0.14) - p.s) * 1.1));
    if (p.pose !== "marche" && Math.abs(p.voie - p.lat) < 0.05) vl = 0;
    for (const m of menaces) {
      const dx = p.x - m.x, dz = p.z - m.z; if (dx * dx + dz * dz > 2500) continue;
      const v = Math.hypot(m.vx, m.vz), roule = v > 1.2;
      // Axe de la trajectoire (ou du véhicule arrêté), écart du piéton à cet axe.
      const ax = roule ? m.vx / v : Math.sin(m.cap), az = roule ? m.vz / v : -Math.cos(m.cap), long = dx * ax + dz * az, trav = dx * -az + dz * ax;
      const biais = Math.abs(ax * Math.sin(m.cap) - az * Math.cos(m.cap)), cote = Math.sqrt(Math.max(0, 1 - biais * biais));
      const large = m.dl * biais + m.dL * cote, longueur = m.dL * biais + m.dl * cote, marge = large + (roule ? 0.65 : 0.6);
      if (Math.abs(trav) >= marge || long < -longueur - 0.5 || long > longueur + (roule ? 1 + v * 1.9 : 2.2)) continue;
      // Deux côtés possibles : le plus proche qui reste dans l'emprise.
      let mieux: { ds: number; dl: number; d: number } | null = null;
      for (const w of [-1, 1]) {
        const e = w * marge * 1.05 - trav, ex = -az * e, ez = ax * e, ds = ex * q.tx + ez * q.tz, dl = ex * q.nx + ez * q.nz;
        if (p.lat + dl < LAT_MIN || p.lat + dl > LAT_MAX || p.s + ds < T.s0 || p.s + ds > T.s1) continue;
        if (!mieux || Math.abs(e) < mieux.d) mieux = { ds, dl, d: Math.abs(e) };
      }
      if (!mieux) mieux = { ds: (long >= 0 ? 1 : -1) * (ax * q.tx + az * q.tz) * 3, dl: 0, d: 3 };
      const delai = roule ? Math.max(0.05, (long - longueur) / v - 0.25) : 0.7, f = Math.max(roule ? 1.6 : 0.8, Math.min(7, mieux.d / delai)) / Math.max(0.01, mieux.d), borne = Math.min(f, 1 / dt);
      // Devant un véhicule arrêté, on se décale d'abord et on n'avance qu'ensuite : sinon on frôle le pare-chocs en biais.
      vs = mieux.ds * borne + (roule ? 0 : vs * Math.min(1, Math.max(0, (Math.abs(long) - longueur - 0.5) / 1.5))); vl = mieux.dl * borne; urgent ||= roule; break;
    }
    if (urgent) { p.fuite = 0.6; if (p.pose !== "marche") p.pose = "marche"; } else p.fuite = Math.max(0, p.fuite - dt);
    p.s += vs * dt; p.lat += vl * dt;
    // Bout du trottoir : on s'y arrête un instant avant de rebrousser chemin.
    const bout = p.s < T.s0 + 0.8 ? 1 : p.s > T.s1 - 0.8 ? -1 : 0;
    if (bout) { p.s = Math.max(T.s0, Math.min(T.s1, p.s)); if (p.sens !== bout) { p.sens = bout; if (!urgent && marche && !chef) { arreter(p, 0.8 + this.h() * 3); p.elan = 0; } } }
    const v = Math.hypot(vs, vl); p.vit += (v - p.vit) * Math.min(1, dt * 8);
    p.phase = (p.phase + (p.vit * dt * 6.283) / (0.9 + 0.35 * p.vit)) % 6.2832;
    // Arrêté, on garde le cap, sauf devant une vitrine ; en repartant, on se tourne avant d'avancer.
    const vitrine = p.pause > 0 && p.geste === "vitrine", fixe = p.pause > 0 && !vitrine && v < 0.3; p.droit = 1;
    if (!fixe) {
      const vise = vitrine && v < 0.5 ? Math.atan2(q.nx, -q.nz) : p.pose === "marche" ? (v > 0.5 ? Math.atan2(vs * q.tx + vl * q.nx, -(vs * q.tz + vl * q.nz)) : Math.atan2(q.tx * p.sens, -q.tz * p.sens)) : p.pose === "discute" ? Math.atan2(q.tx * p.sens, -q.tz * p.sens) : Math.atan2(-q.nx, q.nz);
      p.droit = tourner(p, vise, dt, urgent); if (urgent) p.droit = 1;
    }
    this.poser(p);
  }
}
