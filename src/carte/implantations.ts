// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Garages BD supplémentaires et concessions, posés une fois tout le reste du monde en place : rien d'existant ne bouge.
 * Aucun identifiant de route ici : villes, axes et nombres se déduisent du monde, donc une carte plus grande se remplit d'elle-même.
 */
import type { IdEnseigne } from "../enseignes.ts";
import { type Concession, PARCELLE, type Vendeur } from "../concessions.ts";
import type { Garage } from "../garage.ts";
import type { LieuTaxi } from "../lieux.ts";
import { MARCHANDS, type Parc } from "../parcs.ts";
import type { PointRelais } from "../livraisons.ts";
import type { Station } from "../stations.ts";
import type { BatimentMonde, NoeudMonde, TronconRoute } from "./types.ts";

export interface Chantier {
  routes: TronconRoute[];
  /** Routes à garnir, parmi `routes` : le monde se remplit terre par terre, sans que la suivante change la précédente. */
  ici: TronconRoute[];
  noeuds: NoeudMonde[]; stations: Station[]; garages: Garage[]; relais: PointRelais[]; lieux: LieuTaxi[]; batiments: BatimentMonde[];
  arbres: { x: number; z: number; e: number }[];
  /** Petites routes tracées d'avance mais pas encore construites : leurs points, à laisser libres. */
  promises?: readonly { x: number; z: number; demi: number }[];
  /** Points déjà pris par une aire ou une bretelle, par route. */
  occupe: Map<string, Uint8Array>;
  rueUrbaine: (id: string) => boolean;
  relief: (x: number, z: number) => number;
  elargir: (r: TronconRoute, i: number, cote: 1 | -1, demiLong: number, profondeur: number, plat: number, biseau: number, stabilise: boolean) => void;
}
export interface Place { r: TronconRoute; i: number; cote: 1 | -1; x: number; z: number }
export interface Gabarit { plat: number; biseau: number; profondeur: number; /** De la rive au point d'arrêt. */ axe: number; /** Recul du bâtiment, à asseoir sur du dur. */ fond: number; courbure: number; pente: number; rayon: number }

const RAYON_NOEUD = 12;
/** Distances (m) gardées avec le reste du monde, de centre à centre, en plus du rayon de la parcelle. */
export const RECULS = { service: 28, lieu: 82, garage: 26 } as const;
const GABARIT_AD: Gabarit = { plat: 20, biseau: 18, profondeur: 11.4, axe: 8, fond: 18, courbure: 0.008, pente: 0.06, rayon: 20 };
const gabaritDe = (g: "voiture" | "moto"): Gabarit => { const P = PARCELLE[g]; return { plat: P.plat, biseau: P.biseau, profondeur: P.profondeur, axe: P.axe, fond: P.profondeur + 4 - P.axe, courbure: 0.003, pente: 0.03, rayon: Math.hypot(P.plat / 2 + 2, P.profondeur / 2) }; };
/** Un garage BD pour tant de kilomètres de routes. */
export const KM_PAR_AD = 4.6;

/** Part des garages auto laissée au réseau BD : majoritaire, sans être seul partout. */
export const PART_AD = 0.62;
/** Pas de route bitumée à plus de tant de mètres d'un garage BD (à vol d'oiseau). */
const PORTEE_AD = 3200;
const INDEPENDANTS: readonly (readonly [IdEnseigne, string])[] = [["boulon", "Mécanique générale"], ["virage", "Carrosserie"], ["douze", "Dépannage"], ["bielle", "Anciennes et modernes"]];

/**
 * Une fois tout posé, passe des garages BD ajoutés aux indépendants, là où le réseau est le plus serré : aucun bâtiment ne bouge.
 * Chaque indépendant va le plus loin possible de ses confrères de même enseigne.
 */
export function equilibrer(garages: readonly Garage[], routes: readonly TronconRoute[]) {
  const D = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z), autos = garages.filter((g) => g.propre !== "moto" && g.propre !== "fracas");
  let ad = autos.filter((g) => g.propre === "ad"); const but = Math.max(Math.ceil(autos.length * PART_AD), Math.floor(garages.length / 2) + 1, 20);
  const bords = routes.filter((r) => r.surface === "bitume").flatMap((r) => r.points.filter((_, i) => i % 10 === 0)).map((p) => ({ p, n: ad.filter((g) => D(g, p) < PORTEE_AD).length }));
  while (ad.length > but) {
    let choix: Garage | null = null, serre = Infinity;
    for (const g of ad) {
      if (!g.id.startsWith("gar-ad-")) continue;
      const d = Math.min(...ad.map((h) => (h === g ? Infinity : D(g, h)))) + 0.5 * Math.max(0, 3000 - Math.min(...autos.map((h) => (h.propre === "ad" ? Infinity : D(g, h)))));
      if (d < serre && bords.every((b) => b.n > 1 || D(g, b.p) >= PORTEE_AD)) { serre = d; choix = g; }
    }
    if (!choix) break;
    const c = choix, loin = (e: IdEnseigne) => Math.min(20000, ...autos.filter((g) => g.propre === e).map((g) => D(g, c))) - 1500 * autos.filter((g) => g.propre === e).length;
    const [e, specialite] = INDEPENDANTS.reduce((a, b) => (loin(b[0]) > loin(a[0]) ? b : a));
    c.propre = e; c.specialite = specialite; ad = ad.filter((g) => g !== c); for (const b of bords) if (D(c, b.p) < PORTEE_AD) b.n--;
  }
}

export const lieuDe = (r: TronconRoute) => { const b = r.nom.replace(/^(Route|Rue|Avenue|Voie|Chemin|Boulevard|Bretelle) (de la |de l'|des |du |de |d')?/i, ""); return (b.charAt(0).toUpperCase() + b.slice(1)).replace(/ *\(.*\)/, ""); };

/** Centres des villes : rues urbaines regroupées de proche en proche, la plus grande d'abord. */
export function villesDe(routes: readonly TronconRoute[], rueUrbaine: (id: string) => boolean): { x: number; z: number; n: number }[] {
  const l: { x: number; z: number; n: number }[] = [];
  for (const r of routes) {
    if (!rueUrbaine(r.id)) continue;
    const p = r.points[r.points.length >> 1], v = l.find((q) => Math.hypot(q.x - p.x, q.z - p.z) < 1500);
    if (v) { v.x += (p.x - v.x) / (v.n + 1); v.z += (p.z - v.z) / (v.n + 1); v.n++; } else l.push({ x: p.x, z: p.z, n: 1 });
  }
  return l.sort((a, b) => b.n - a.n);
}

/** Recherche d'emplacements libres et ouverture des parcelles, communes à tout ce qui se pose après coup. */
export function outiller(c: Chantier) {
  const { routes, ici, noeuds, occupe } = c, CASE = 80;
  // Points de toutes les routes, un sur trois (une quinzaine de mètres au plus), rangés par case.
  const grille = new Map<number, { x: number; z: number; r: TronconRoute; demi: number }[]>(), cle = (x: number, z: number) => (Math.floor(x / CASE) + 2048) * 4096 + Math.floor(z / CASE) + 2048;
  for (const r of routes) for (let i = 0; i < r.points.length; i += 3) {
    const p = r.points[i], k = cle(p.x, p.z), q = { x: p.x, z: p.z, r, demi: r.largeur / 2 + Math.max(r.surLargeurD?.[i] ?? 0, r.surLargeurG?.[i] ?? 0) }, l = grille.get(k);
    if (l) l.push(q); else grille.set(k, [q]);
  }
  const autreRoute = (r: TronconRoute, x: number, z: number, d: number) => {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of grille.get(cle(x + a * CASE, z + b * CASE)) ?? []) if (q.r !== r && (q.x - x) ** 2 + (q.z - z) ** 2 < (d + q.demi) ** 2) return true;
    return false;
  };
  const point = (q: { r: TronconRoute; i: number; cote: number }, lo: number, la: number) => { const p = q.r.points[q.i], e = (q.r.largeur / 2 + la) * q.cote; return { x: p.x + p.tx * lo - p.tz * e, z: p.z + p.tz * lo + p.tx * e }; };
  const longueur = (r: TronconRoute) => r.points[r.points.length - 1].s;
  const desservies = ici.filter((r) => r.surface === "bitume" && r.niveau === 0 && r.voies < 4 && !r.sensUnique && !r.id.startsWith("circuit-") && !c.rueUrbaine(r.id) && longueur(r) > 200);

  /** Emplacements où le gabarit tient : alignement droit et presque plat, terre ferme derrière, rien autour. */
  const chercher = (g: Gabarit, pasM: number, reculNoeud: number): Place[] => {
    const out: Place[] = [], MAILLE = 160, pris = new Map<number, { x: number; z: number; r: number }[]>(), cm = (x: number, z: number) => (Math.floor(x / MAILLE) + 2048) * 4096 + Math.floor(z / MAILLE) + 2048;
    // Tout ce qui existe déjà, en disques à éviter rangés par case : aucun ne porte à plus d'une maille.
    const poser = (l: readonly { x: number; z: number }[], rayon: (i: number) => number) => l.forEach((q, i) => { const k = cm(q.x, q.z), e = { x: q.x, z: q.z, r: Math.min(MAILLE, g.rayon + rayon(i)) }, t = pris.get(k); if (t) t.push(e); else pris.set(k, [e]); });
    poser(c.lieux, () => RECULS.lieu); poser(c.stations, () => RECULS.service); poser(c.relais, () => RECULS.service); poser(c.garages, () => RECULS.garage);
    poser(c.batiments, (i) => 6 + Math.hypot(c.batiments[i].largeur, c.batiments[i].profondeur) / 2); poser(noeuds, (i) => (noeuds[i].rayon ?? RAYON_NOEUD) + 4); poser(c.promises ?? [], (i) => 8 + c.promises![i].demi);
    const gene = (x: number, z: number) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const t = pris.get(cm(x + a * MAILLE, z + b * MAILLE)); if (t) for (const e of t) if ((e.x - x) ** 2 + (e.z - z) ** 2 < e.r * e.r) return true; } return false; };
    for (const r of desservies) {
      const pts = r.points, n = pts.length, total = longueur(r), pasR = total / (n - 1), demi = Math.ceil((g.plat / 2 + g.biseau) / pasR), occ = occupe.get(r.id);
      const rA = (noeuds[r.noeudDepart ?? -1]?.rayon ?? RAYON_NOEUD) + reculNoeud, rB = (noeuds[r.noeudArrivee ?? -1]?.rayon ?? RAYON_NOEUD) + reculNoeud, saut = Math.max(1, Math.round(pasM / pasR));
      for (let i = demi + 2; i < n - demi - 2; i += saut) {
        const a = pts[i - demi], b = pts[i + demi], p = pts[i];
        if (a.s < rA || total - b.s < rB || Math.abs(b.y - a.y) > g.pente * (b.s - a.s)) continue;
        let ok = true;
        for (let k = i - demi; ok && k <= i + demi; k++) { const q = pts[k]; ok = !occ?.[k] && Math.abs(q.courbure) < g.courbure && Math.abs(q.devers) < 0.05 && Math.abs(q.y - (a.y + ((b.y - a.y) * (k - i + demi)) / (2 * demi))) < 0.25; }
        if (!ok) continue;
        for (const cote of [1, -1] as const) {
          const q = { r, i, cote }, m = point(q, 0, g.profondeur / 2), fond = g.axe + g.fond;
          if (gene(m.x, m.z) || autreRoute(r, m.x, m.z, g.rayon + 12)) continue;
          if ([[0, fond], [-g.plat / 2, fond], [g.plat / 2, fond], [0, fond + 8]].some(([lo, la]) => { const s = point(q, lo, la), y = c.relief(s.x, s.z); return y < 2 || Math.abs(y - p.y) > 4; })) continue;
          out.push({ ...q, ...point(q, 0, g.axe) });
        }
      }
    }
    return out;
  };
  const batir = (q: Place, g: Gabarit) => {
    const pts = q.r.points, p = pts[q.i], pasR = longueur(q.r) / (pts.length - 1), m = point(q, 0, g.profondeur / 2), rive = q.r.largeur / 2;
    if (!occupe.has(q.r.id)) occupe.set(q.r.id, new Uint8Array(pts.length));
    c.elargir(q.r, q.i, q.cote, Math.ceil((g.plat / 2 + g.biseau) / pasR), g.profondeur, g.plat, g.biseau, false);
    for (let k = c.arbres.length - 1; k >= 0; k--) if (Math.hypot(c.arbres[k].x - m.x, c.arbres[k].z - m.z) < g.rayon + rive + 6) c.arbres.splice(k, 1);
    return { x: q.x, z: q.z, cap: Math.atan2(p.tx, -p.tz) + (q.cote > 0 ? 0 : Math.PI) };
  };

  const noms = new Set(c.garages.map((g) => g.lieu));
  /** Nom de la route ; déjà pris, il est complété par la direction du garage qui le porte vers celui-ci. */
  const nommer = (q: Place) => {
    const base = lieuDe(q.r), autre = c.garages.find((g) => g.lieu === base), dx = q.x - (autre?.x ?? 0), dz = q.z - (autre?.z ?? 0);
    const cotes = Math.abs(dx) > Math.abs(dz) ? [dx > 0 ? "Est" : "Ouest", dz > 0 ? "Sud" : "Nord"] : [dz > 0 ? "Sud" : "Nord", dx > 0 ? "Est" : "Ouest"];
    return [base, ...cotes.filter((s) => !base.endsWith(s)).map((s) => `${base} ${s}`), `${base} Centre`, ...[2, 3, 4, 5, 6, 7, 8, 9].map((n) => `${base} ${n}`)].find((n) => !noms.has(n)) ?? base;
  };
  return { chercher, batir, nommer, noms, point };
}

export function implanter(c: Chantier, vendeurs: readonly Vendeur[], km: number): Concession[] {
  const { ici } = c, { chercher, batir, nommer, noms, point } = outiller(c);
  // ----- Garages BD : chaque nouveau au plus loin des autres, donc dans les vides de la carte -----
  const voulus = Math.round(km / KM_PAR_AD) - c.garages.filter((g) => g.propre === "ad").length;
  if (voulus > 0) {
    const deja = c.garages.filter((g) => g.id.startsWith("gar-ad-")).length;
    // `d` : distance au garage BD le plus proche ; `t` : au garage le plus proche, toutes enseignes confondues.
    const l = chercher(GABARIT_AD, 90, 60).map((q) => ({ q, d: Infinity, t: Infinity }));
    const compter = (g: Garage) => { for (const e of l) { const d = Math.hypot(g.x - e.q.x, g.z - e.q.z); if (d < e.t) e.t = d; if (g.propre === "ad" && d < e.d) e.d = d; } };
    c.garages.forEach(compter);
    for (let k = 0; k < voulus; k++) {
      const m = l.reduce<(typeof l)[number] | null>((a, e) => (e.t < 420 || e.d < 700 || (a && Math.min(a.d, a.t * 2) >= Math.min(e.d, e.t * 2)) ? a : e), null);
      if (!m) break;
      const lieu = nommer(m.q);
      noms.add(lieu);
      const g: Garage = { id: `gar-ad-${deja + k}`, nom: "", specialite: "Toutes marques", ...batir(m.q, GABARIT_AD), propre: "ad", lieu };
      c.garages.push(g); compter(g);
    }
  }

  // ----- Concessions : zones d'activités de trois à cinq enseignes aux abords des villes et le long des axes -----
  const G = { voiture: gabaritDe("voiture"), moto: gabaritDe("moto") }, libres = vendeurs.length ? chercher(G.voiture, 22, 30) : [], out: Concession[] = [];
  const villes = villesDe(ici, c.rueUrbaine), ecartVille = (q: Place) => Math.min(6000, ...villes.map((v) => Math.hypot(v.x - q.x, v.z - q.z)));
  /** Deux parcelles se gênent sur la même rive, ou de part et d'autre de deux routes voisines. En vis-à-vis de la même route, non. */
  const genees = (a: Place, b: Place) => { const d = (a.x - b.x) ** 2 + (a.z - b.z) ** 2; return d < (a.r === b.r && a.cote !== b.cote ? 24 : G.voiture.plat + 2 * G.voiture.biseau + 6) ** 2; };
  const prises: Place[] = [], TAILLE = 5, ZONE = 420, zones: Place[] = [], parCase = new Map<number, number[]>(), cz = (x: number, z: number) => (Math.floor(x / ZONE) + 2048) * 4096 + Math.floor(z / ZONE) + 2048;
  libres.forEach((q, i) => { const k = cz(q.x, q.z), t = parCase.get(k); if (t) t.push(i); else parCase.set(k, [i]); });
  const rangs = new Uint32Array(libres.length); // réutilisé : un tableau typé se trie sans comparateur
  const voisines = (q: Place) => {
    let nb = 0; const l: Place[] = [];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const i of parCase.get(cz(q.x + a * ZONE, q.z + b * ZONE)) ?? []) if ((libres[i].x - q.x) ** 2 + (libres[i].z - q.z) ** 2 < ZONE * ZONE) rangs[nb++] = i;
    for (const i of rangs.subarray(0, nb).sort()) { const o = libres[i]; if (prises.some((p) => genees(p, o)) || l.some((p) => genees(p, o))) continue; l.push(o); if (l.length === TAILLE) break; }
    return l;
  };
  const notes = libres.map((q) => ({ q, ville: ecartVille(q), n: voisines(q).length })), reste = [...vendeurs];
  // Voitures et motos alternées, pour que chaque zone ait des deux.
  const file: Vendeur[] = [], autos = reste.filter((v) => v.genre === "voiture").sort((a, b) => b.marques.length - a.marques.length), motos = reste.filter((v) => v.genre === "moto"), part = autos.length / Math.max(1, motos.length);
  // Les réseaux multimarques sont répartis entre les marques au lieu de se suivre.
  const multi = autos.filter((v) => v.marques.length > 1), seules = autos.filter((v) => v.marques.length === 1), ordre = seules.length ? seules.flatMap((v, i) => [v, ...multi.slice(Math.floor((i * multi.length) / seules.length), Math.floor(((i + 1) * multi.length) / seules.length))]) : multi;
  for (let a = 0, m = 0; a < ordre.length || m < motos.length;) if (m < motos.length && (a >= ordre.length || a >= (m + 1) * part - 1)) file.push(motos[m++]); else file.push(ordre[a++]);
  while (file.length) {
    let mieux: Place | null = null, note = -Infinity;
    for (const e of notes) {
      const loin = Math.min(4000, ...zones.map((z) => Math.hypot(z.x - e.q.x, z.z - e.q.z)));
      if (e.n < 2 || loin < 1100) continue;
      // La première zone touche la plus grande ville ; les suivantes s'écartent, en restant près d'une ville.
      const s = zones.length ? loin - e.ville * 0.75 + Math.min(4, e.n) * 350 : Math.min(4, e.n) * 350 - Math.hypot(e.q.x - (villes[0]?.x ?? 0), e.q.z - (villes[0]?.z ?? 0));
      if (s > note) { note = s; mieux = e.q; }
    }
    const l = mieux ? voisines(mieux) : libres.filter((o) => !prises.some((p) => genees(p, o))).slice(0, 1);
    if (!l.length) break;
    if (mieux) zones.push(mieux);
    for (const q of l) {
      const v = file.shift(); if (!v) break;
      const g = G[v.genre], place = { ...q, ...point(q, 0, g.axe) };
      prises.push(q);
      out.push({ ...v, ...batir(place, g), lieu: lieuDe(q.r) });
    }
  }
  return out;
}

/** La ville d'origine de la carte, dont les rues sont tracées en premier : c'est là que commence la partie. */
export function villeDepart(c: Chantier): { x: number; z: number; nom: string } | null {
  const r = c.routes.find((q) => c.rueUrbaine(q.id)), p = r?.points[r.points.length >> 1]; if (!r || !p) return null;
  const v = villesDe(c.routes, c.rueUrbaine).reduce((a, q) => (Math.hypot(q.x - p.x, q.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? q : a));
  return { x: v.x, z: v.z, nom: r.zone.split(" — ")[0] };
}

/** Une adresse de préparation pour tant de kilomètres de routes, entre deux et cinq par carte. */
export const KM_PAR_TUNING = 90;
/**
 * Préparateurs et vendeurs d'occasion, posés une fois routes, petites routes et échangeurs définitifs : rien d'existant ne bouge.
 * Préparateurs : le premier borde la ville de départ, le deuxième le circuit s'il y en a un, les suivants s'écartent au plus des autres.
 * Vendeurs : trois sur une grande carte, deux sur une petite, le premier aux abords de la ville de départ, les autres au loin.
 */
export function implanterTardifs(c: Chantier, concessions: readonly Concession[], km: number): Parc[] {
  const { chercher, batir, nommer, noms, point } = outiller(c), ville = villeDepart(c), d = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
  // Une seule recherche, à la taille de la plus grande parcelle : elle convient à toutes les autres et ne coûte qu'une fois.
  const libres = chercher(gabaritDe("voiture"), 90, 40).filter((q) => q.r.largeur >= 6.4 && concessions.every((o) => d(o, q) > 150)), pris: { x: number; z: number }[] = [];
  const meilleure = (note: (q: Place) => number) => { let m: Place | null = null, n = -Infinity; for (const q of libres) { if (pris.some((p) => d(p, q) < 250)) continue; const v = note(q); if (v > n) { n = v; m = q; } } if (m) pris.push(m); return m; };
  const loin = (q: Place, l: readonly { x: number; z: number }[]) => Math.min(6000, ...l.map((o) => d(o, q)));
  const piste = c.routes.filter((r) => r.id.startsWith("circuit-")).map((r) => r.points[r.points.length >> 1]), centre = piste.length ? { x: piste.reduce((t, p) => t + p.x, 0) / piste.length, z: piste.reduce((t, p) => t + p.z, 0) / piste.length } : null;
  const n = Math.max(2, Math.min(5, Math.round(km / KM_PAR_TUNING))), poses: Place[] = [], out: Parc[] = [];
  for (let k = 0; k < n; k++) {
    const but = k === 0 ? ville : k === 1 ? centre : null, q = meilleure((e) => (loin(e, poses) < 900 ? -Infinity : but ? -d(e, but) : loin(e, poses)));
    if (!q) break;
    // Le nom de la ville ou du circuit peut servir à deux enseignes différentes.
    const lieu = (k === 0 ? ville?.nom : k === 1 && centre ? "Autodrome" : undefined) ?? nommer(q);
    poses.push(q); noms.add(lieu);
    c.garages.push({ id: `gar-tun-${k}`, nom: "", specialite: "Préparation autos et motos", ...batir({ ...q, ...point(q, 0, GABARIT_AD.axe) }, GABARIT_AD), propre: "fracas", lieu });
  }
  for (const m of MARCHANDS.slice(0, km >= 130 ? 3 : 2)) {
    const g = gabaritDe(m.genre), q = meilleure((e) => (loin(e, out) < 900 ? -Infinity : !out.length && ville ? -Math.max(1200, d(e, ville)) : loin(e, out) - 0.3 * loin(e, c.garages)));
    if (q) out.push({ ...m, ...batir({ ...q, ...point(q, 0, g.axe) }, g), lieu: lieuDe(q.r) });
  }
  return out;
}
