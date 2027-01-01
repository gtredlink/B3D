// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Autoroutes : chaussées séparées continues, bandes d'arrêt d'urgence, et un échangeur à la place de chaque carrefour.
 *
 * Tout se fait à la fin de la génération, sur des tracés déjà posés : l'autoroute se soulève au-dessus du nœud, qui
 * reste au sol le giratoire de la voirie secondaire, et quatre bretelles à sens unique relient les deux niveaux.
 * Rien d'autre ne bouge : ni carrefour, ni équipement, ni bâtiment.
 *
 * Repère d'un échangeur : `u` mètres le long de l'autoroute (négatif avant le nœud), `v` mètres à droite de l'axe.
 */
import { RAYON_BOSSE, RAYON_BOSSE_BRETELLE, arrondirProfil, deversAutoroute, zonesDeVitesse } from "./courbes.ts";
import type { NoeudMonde, PointRoute, TronconRoute } from "./types.ts";

export const DEMI_TERRE_PLEIN = 1.5;
const VOIE = 3.5;
/** Bord droit de la voie lente, puis bord de la bande d'arrêt d'urgence, depuis l'axe (m). */
export const RIVE_AUTOROUTE = DEMI_TERRE_PLEIN + 2 * VOIE;
export const LARGEUR_BAU = 2.2;
export const LARGEUR_AUTOROUTE = 2 * (RIVE_AUTOROUTE + LARGEUR_BAU);
export const LARGEUR_BRETELLE = 5.6;
/** Hauteur du tablier au-dessus du giratoire, demi-longueur du pont, et distance où l'autoroute a retrouvé son niveau. */
const HAUTEUR = 6.8, DEMI_PONT = 60, PIED = 262;
/** Partie du pont qui reste plate, au-dessus du milieu du giratoire. */
const PLATEAU_PONT = 14;
/** Musoir (la bretelle quitte la voie de décélération), nœud de pleine voie, début du biseau. */
const MUSOIR = 330, NOEUD = 400, PLEINE = 470, BISEAU = 545;
/** Surlargeur d'une voie de décélération ou d'insertion : elle mord sur la bande d'arrêt d'urgence. */
export const SURLARGEUR = VOIE - LARGEUR_BAU + 0.7;
/** Angle d'arrivée des bretelles sur le giratoire, et écart mini des autres bras avec l'axe de l'autoroute. */
/** Pentes visées : rampe de l'autoroute, bretelle. */
const PENTE_RAMPE = 0.078, PENTE_BRETELLE = 0.068;
const ANGLE_BRETELLE = 0.58, ANGLE_BRAS = 0.88;
/** Dernière section avant un giratoire : ce n'est plus l'autoroute. */
const FIN = 230;

const lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const tourner = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const long = (r: TronconRoute) => r.points[r.points.length - 1].s;

/** Une chaussée à deux fois deux voies appartient-elle au réseau autoroutier ? */
const prefixe = (id: string) => (id === "grand-viaduc" ? "a1" : id.split("-")[0]);

/** Recalcule tangentes, courbures et abscisses après un changement de tracé. */
export function reglerTrace(p: PointRoute[]) {
  p[0].s = 0;
  for (let i = 1; i < p.length; i++) p[i].s = p[i - 1].s + Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z);
  p.forEach((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; q.tx = (b.x - a.x) / l; q.tz = (b.z - a.z) / l; });
  p.forEach((q, i) => { const a = p[Math.max(0, i - 3)], b = p[Math.min(p.length - 1, i + 3)]; q.courbure = (a.tx * b.tz - a.tz * b.tx) / Math.max(2, b.s - a.s); });
}

/** Répartit la pente entre les points fixes, jusqu'à passer sous `max` partout. */
function adoucir(p: readonly { s: number }[], y: number[], fixe: (i: number) => boolean, max: number) {
  const raide = () => y.some((v, i) => i > 0 && Math.abs(v - y[i - 1]) / (p[i].s - p[i - 1].s) > max && !(fixe(i) && fixe(i - 1)));
  for (let k = 0; k < 250 && raide(); k++) for (let t = 0; t < 12; t++) for (let i = 1; i < y.length - 1; i++) if (!fixe(i)) y[i] += ((y[i - 1] + y[i + 1]) / 2 - y[i]) * 0.95;
}

/** Morceau [i0, i1] d'un tronçon, abscisses remises à zéro ; `retourne` : parcouru dans l'autre sens. */
export function morceau(r: TronconRoute, i0: number, i1: number, noeudDepart: number, noeudArrivee: number, id: string, plus: Partial<TronconRoute> = {}, retourne = false): TronconRoute {
  const tab = (t: ArrayLike<number> | undefined, genre: typeof Float32Array | typeof Uint8Array) => { if (!t) return undefined; const l = genre.from(Array.prototype.slice.call(t, i0, i1 + 1) as number[]); return retourne ? l.reverse() : l; };
  const s0 = r.points[i0].s, s1 = r.points[i1].s;
  let points = r.points.slice(i0, i1 + 1).map((p) => ({ ...p, s: p.s - s0 }));
  if (retourne) points = points.reverse().map((p) => ({ ...p, s: s1 - s0 - p.s, tx: -p.tx, tz: -p.tz, courbure: -p.courbure, devers: -p.devers }));
  const D = tab(r.surLargeurD, Float32Array), G = tab(r.surLargeurG, Float32Array), S = tab(r.surLargeurStabilisee, Uint8Array);
  const q: TronconRoute = { ...r, id, points, noeudDepart, noeudArrivee, ...plus };
  for (const [cle, t] of [["surLargeurD", retourne ? G : D], ["surLargeurG", retourne ? D : G], ["surLargeurStabilisee", S]] as const) if (t) q[cle] = t; else delete q[cle];
  return q;
}

/** Bras d'un nœud, vu du nœud : `i(d)` rend l'indice du point à `d` mètres. */
interface Bras { r: TronconRoute; arrive: boolean; cap: number }
function brasDe(routes: readonly TronconRoute[], n: NoeudMonde): Bras[] {
  const out: Bras[] = [];
  for (const r of routes) for (const arrive of [true, false]) if ((arrive ? r.noeudArrivee : r.noeudDepart) === n.id) {
    const L = long(r), p = r.points.reduce((m, q) => (Math.abs((arrive ? L - q.s : q.s) - 45) < Math.abs((arrive ? L - m.s : m.s) - 45) ? q : m));
    out.push({ r, arrive, cap: Math.atan2(p.x - n.x, n.z - p.z) });
  }
  return out;
}
const indiceA = (b: Bras, d: number) => { const L = long(b.r), p = b.r.points; let k = 0; for (let i = 1; i < p.length; i++) if (Math.abs((b.arrive ? L - p[i].s : p[i].s) - d) < Math.abs((b.arrive ? L - p[k].s : p[k].s) - d)) k = i; return k; };

/** Élargit toutes les 2×2 voies : terre-plein continu, bande d'arrêt d'urgence, longues voies d'accès aux aires. */
function separerChaussees(routes: readonly TronconRoute[]) {
  for (const r of routes) {
    if (r.voies < 4) continue;
    const gagne = (LARGEUR_AUTOROUTE - r.largeur) / 2, n = r.points.length;
    r.largeur = LARGEUR_AUTOROUTE; r.terrePlein = { demi: DEMI_TERRE_PLEIN, coupures: [] }; r.autoroute = true;
    for (const [cle, sens] of [["surLargeurD", 1], ["surLargeurG", -1]] as const) {
      const t = r[cle]; if (!t) continue;
      const sur = Float32Array.from(t, (v) => Math.max(0, v - gagne)), i0 = sur.findIndex((v) => v > 0), stab = r.surLargeurStabilisee as Uint8Array | undefined;
      if (i0 < 0) { delete r[cle]; continue; }
      let i1 = i0; while (i1 < n - 1 && sur[i1 + 1] > 0) i1++;
      // L'aire se rejoint par une vraie voie de décélération et se quitte par une voie d'insertion, jamais d'un coup de volant
      const avant = sens > 0 ? 130 : 170, apres = sens > 0 ? 170 : 130, sA = r.points[i0].s, sB = r.points[i1].s;
      for (let i = 0; i < n; i++) {
        const s = r.points[i].s, e = SURLARGEUR * Math.min(lisse(sA - avant, sA - avant + 60, s), 1 - lisse(sB + apres - 60, sB + apres, s));
        if (e > sur[i]) { sur[i] = e; if (stab) stab[i] = 0; }
      }
      r[cle] = sur;
    }
  }
}

/** Écarte un bras du giratoire quand il arrive trop près de l'autoroute : ses 170 derniers mètres pivotent. */
function pivoter(b: Bras, n: NoeudMonde, angle: number) {
  const L = long(b.r);
  for (const p of b.r.points) {
    const w = angle * (1 - lisse(40, 190, b.arrive ? L - p.s : p.s)); if (!w) continue;
    const dx = p.x - n.x, dz = p.z - n.z, c = Math.cos(w), s = Math.sin(w); p.x = n.x + dx * c - dz * s; p.z = n.z + dx * s + dz * c;
  }
  reglerTrace(b.r.points); b.cap = tourner(b.cap + angle);
}

/** Une autoroute garde son dévers en passant un nœud : il suit la courbe, sans le palier d'un carrefour à niveau. */
function joindreDevers(a: Bras, b: Bras) {
  const cote = (q: Bras, versNoeud: boolean) => { const L = long(q.r), l = q.r.points.map((p) => ({ p, d: q.arrive ? L - p.s : p.s, s: q.arrive === versNoeud ? 1 : -1 })).filter((e) => e.d < 260); return q.arrive === versNoeud ? l : l.reverse(); };
  const A = cote(a, true), B = cote(b, false), l = [...A, ...B.slice(1)]; let v = l.map((e) => deversAutoroute(e.p.courbure * e.s));
  for (let t = 0; t < 2; t++) { const u = v; v = u.map((_, i) => { let s = 0, n = 0; for (let j = Math.max(0, i - 8); j <= Math.min(u.length - 1, i + 8); j++) { s += u[j]; n++; } return s / n; }); }
  const deja = l.map((e) => e.p.devers * e.s);
  l.forEach((e, i) => { const w = 1 - lisse(90, 170, e.d); e.p.devers = (v[i] * w + deja[i] * (1 - w)) * e.s; });
  B[0].p.devers = v[A.length - 1] * B[0].s;
}

/** Coupe une bretelle d'entrée à la sortie de sa courbe : 70 dans la courbe, 90 pour prendre de la vitesse avant l'insertion. */
const ALLURE_INSERTION = 90, RAYON_INSERTION = 200;
function couperEntree(r: TronconRoute, noeuds: NoeudMonde[]): TronconRoute[] {
  const L = long(r); let i = 0; r.points.forEach((p, k) => { if (p.s < L - 130 && Math.abs(p.courbure) > 1 / RAYON_INSERTION) i = k; });
  while (i < r.points.length - 1 && r.points[i].s < 60) i++;
  const p = r.points[i], id = noeuds.length; noeuds.push({ id, x: p.x, z: p.z, y: p.y, nom: `${r.zone} : fin de courbe`, voie: "passage", rayon: 0 });
  return [morceau(r, 0, i, r.noeudDepart!, id, r.id, { acces: true }), morceau(r, i, r.points.length - 1, id, r.noeudArrivee!, `${r.id}~2`, { limite: ALLURE_INSERTION })];
}

/** Coupe les autoroutes là où une courbe abaisse la limite : le premier morceau garde l'identifiant. */
function poserLimites(routes: TronconRoute[], noeuds: NoeudMonde[]) {
  for (const [r, zones] of zonesDeVitesse(routes)) {
    const L = r.points.length, a = { ...r }, bornes = zones.map((z) => (z.s1 >= long(r) ? L - 1 : a.points.findIndex((p) => p.s >= z.s1))); let i0 = 0, n0 = r.noeudDepart!;
    zones.forEach((z, k) => {
      const i1 = bornes[k], fin = k === zones.length - 1, n1 = fin ? a.noeudArrivee! : noeuds.length, p = a.points[i1];
      if (!fin) noeuds.push({ id: n1, x: p.x, z: p.z, y: p.y, nom: `${a.nom} : ${z.limite} puis ${zones[k + 1].limite} km/h`, voie: "passage", rayon: 0 });
      const q = zones.length === 1 ? a : morceau(a, i0, i1, n0, n1, k ? `${a.id}~${k + 1}` : a.id); if (z.limite < 130) q.limite = z.limite;
      if (k) routes.push(q); else { for (const cle of ["surLargeurD", "surLargeurG", "surLargeurStabilisee"] as const) if (!q[cle]) delete r[cle]; Object.assign(r, q); }
      i0 = i1; n0 = n1;
    });
  }
}

export interface Echangeur { noeud: number; numero: string; bretelles: string[] }

/**
 * Construit l'échangeur du nœud `n` : l'autoroute formée des bras `a` puis `b` passe dessus, le giratoire reste dessous.
 * Rend les tronçons à ajouter ; `a.r` et `b.r` sont raccourcis sur place et gardent leur identifiant.
 */
function echangeur(routes: TronconRoute[], noeuds: NoeudMonde[], n: NoeudMonde, a: Bras, b: Bras, numero: string): Echangeur {
  const nom = n.nom.replace(/\s*\(A\d\)\s*/, "").replace(/^Échangeur (de |des |du |d')?/, "").trim(), zone = n.nom, cle = `e${n.id}`;
  const cotes = [{ br: a, s: -1 }, { br: b, s: 1 }], k = Math.min(1, ...cotes.map(({ br }) => (long(br.r) - 4) / BISEAU));
  // Les cotes en long se resserrent ensemble si un pont est tout proche
  const [musoir, noeud, pleine, biseau] = [Math.max(PIED + 30, MUSOIR * k), NOEUD * k, PLEINE * k, BISEAU * k];
  const nouveau = (x: number, z: number, y: number, titre: string, voie: NoeudMonde["voie"]) => { const id = noeuds.length; noeuds.push({ id, x, z, y, nom: titre, voie, rayon: 0 }); return id; };
  const bretelles: string[] = [], ajouts: TronconRoute[] = [], bouts: { culee: number; bras: Bras; iPont: number; s: number }[] = [];
  for (const { br, s } of cotes) {
    const r = br.r, L = long(r), d = (p: PointRoute) => (br.arrive ? L - p.s : p.s), y0 = r.points.map((p) => p.y);
    // L'autoroute se soulève au-dessus du nœud ; là où le terrain plonge, la rampe s'allonge pour rester sous 7,8 %
    const lever = (pied: number) => y0.map((y, i) => y + HAUTEUR * (1 - lisse(DEMI_PONT, pied, d(r.points[i])))), pente = (y: number[]) => y.reduce((m, v, i) => (i && d(r.points[i]) < 560 ? Math.max(m, Math.abs(v - y[i - 1]) / (r.points[i].s - r.points[i - 1].s)) : m), 0);
    let leve = lever(PIED); for (const pied of [330, 400, 470, 540]) if (pente(leve) > PENTE_RAMPE && pied < L - 12) { const l = lever(pied); if (pente(l) < pente(leve)) leve = l; }
    adoucir(r.points, leve, (i) => d(r.points[i]) <= DEMI_PONT || d(r.points[i]) >= Math.min(600, L - 6), PENTE_RAMPE);
    // Entrée et sortie du pont s'arrondissent : à 130 km/h, la voiture ne doit pas s'alléger au sommet
    arrondirProfil(r.points.map((p) => p.s), leve, (i) => d(r.points[i]) <= PLATEAU_PONT || d(r.points[i]) >= Math.min(700, L - 6), RAYON_BOSSE, PENTE_RAMPE);
    // Voies de décélération (vers le nœud) et d'insertion (depuis le nœud), de part et d'autre
    for (const cle2 of ["surLargeurD", "surLargeurG"] as const) {
      const sur = Float32Array.from(r[cle2] ?? new Float32Array(r.points.length));
      r.points.forEach((p, i) => { sur[i] = Math.max(sur[i], SURLARGEUR * Math.min(1 - lisse(pleine, biseau, d(p)), lisse(musoir - 45, musoir - 5, d(p)))); });
      r[cle2] = sur;
    }
    r.surLargeurStabilisee ??= new Uint8Array(r.points.length);
    // Bretelles : leur profil en long est celui de l'ancienne chaussée, qui menait déjà au giratoire
    for (const sortie of [true, false]) {
      const cote = (s < 0) === sortie ? 1 : -1; // à droite dans le sens de l'axe pour qui sort avant le nœud
      const pts: (PointRoute & { libre?: boolean })[] = [], sgn = cote * (br.arrive ? (s < 0 ? 1 : -1) : s < 0 ? -1 : 1);
      const im = indiceA(br, musoir), ordre = br.arrive ? 1 : -1;
      const lat = (u: number) => RIVE_AUTOROUTE + VOIE / 2 + 23.5 * (1 - lisse(150, musoir, u));
      let q: PointRoute | null = null;
      for (let i = im; i >= 0 && i < r.points.length && d(r.points[i]) >= 78; i += ordre) {
        const p = r.points[i], v = lat(d(p)) * sgn, contre = 1 - lisse(6, 12, Math.abs(v) - RIVE_AUTOROUTE - VOIE / 2), f = Math.max(contre, lisse(170, PIED, d(p))); // même plan que l'autoroute tant qu'elle la touche
        q = { x: p.x - p.tz * v, z: p.z + p.tx * v, y: y0[i] + (leve[i] - y0[i]) * Math.max(contre, lisse(110, PIED, d(p))) + p.devers * v * f, tx: 0, tz: 0, courbure: 0, devers: p.devers * ordre * f, s: 0 }; pts.push(d(p) >= PIED || contre > 0.9 ? q : { ...q, libre: true });
      }
      // Dernière courbe : de la parallèle à l'autoroute au rayon du giratoire
      const fin = pts[pts.length - 1], av = pts[pts.length - 2], lt = Math.hypot(fin.x - av.x, fin.z - av.z) || 1, axe = Math.atan2(r.points[indiceA(br, 70)].x - n.x, n.z - r.points[indiceA(br, 70)].z);
      const ang = axe + Math.sign(tourner(Math.atan2(fin.x - n.x, n.z - fin.z) - axe)) * ANGLE_BRETELLE, R = 30, qx = n.x + Math.sin(ang) * R, qz = n.z - Math.cos(ang) * R;
      const c1x = fin.x + ((fin.x - av.x) / lt) * 22, c1z = fin.z + ((fin.z - av.z) / lt) * 22, c2x = n.x + Math.sin(ang) * (R + 20), c2z = n.z - Math.cos(ang) * (R + 20), yFin = fin.y;
      for (let i = 1; i <= 11; i++) { const t = i / 11, w = 1 - t; pts.push({ x: w ** 3 * fin.x + 3 * w * w * t * c1x + 3 * w * t * t * c2x + t ** 3 * qx, z: w ** 3 * fin.z + 3 * w * w * t * c1z + 3 * w * t * t * c2z + t ** 3 * qz, y: yFin + (n.y - yFin) * lisse(0, 0.8, t), tx: 0, tz: 0, courbure: 0, devers: 0, s: 0, libre: true }); }
      for (let i = 1; i <= 6; i++) { const t = i / 6; pts.push({ x: qx + (n.x - qx) * t, z: qz + (n.z - qz) * t, y: n.y, tx: 0, tz: 0, courbure: 0, devers: 0, s: 0, libre: true }); }
      if (!sortie) { pts.reverse(); for (const p of pts) p.devers = -p.devers; }
      reglerTrace(pts);
      // Tant que la bretelle touche encore l'autoroute, elle en garde l'altitude ; sur le plateau du giratoire, elle est plate
      const colle = pts.filter((p) => !p.libre).length, loin = (i: number) => (sortie ? i : pts.length - 1 - i) < colle || Math.hypot(pts[i].x - n.x, pts[i].z - n.z) < 36;
      const h = pts.map((p) => p.y); adoucir(pts, h, loin, PENTE_BRETELLE); for (const R of [RAYON_BOSSE_BRETELLE, 250]) { const essai = [...h], fait = arrondirProfil(pts.map((p) => p.s), essai, loin, R, R > 250 ? PENTE_BRETELLE : PENTE_RAMPE); if (fait || R === 250) { essai.forEach((v, i) => { h[i] = v; }); break; } } pts.forEach((p, i) => { p.y = h[i]; delete p.libre; });
      const id = `${cle}-${sortie ? "sortie" : "entree"}-${s < 0 ? "a" : "b"}`;
      bretelles.push(id);
      ajouts.push({ id, nom: sortie ? `Sortie ${numero} ${nom}` : `Entrée ${prefixe(r.id).toUpperCase()} ${nom}`, zone, points: pts, largeur: LARGEUR_BRETELLE, voies: 1, sensUnique: true, vitesseMax: sortie ? 70 : 90, surface: "bitume", niveau: 0, importance: 2, noeudDepart: sortie ? -1 - s : n.id, noeudArrivee: sortie ? n.id : -1 - s, bretelle: sortie ? "sortie" : "entree" });
    }
    r.points.forEach((p, i) => { p.y = leve[i]; });
  }
  for (const { br, s } of cotes) {
    const r = br.r, fin = r.points.length - 1, iN = indiceA(br, noeud), iP = indiceA(br, DEMI_PONT), pN = r.points[iN], pP = r.points[iP];
    const nv = nouveau(pN.x, pN.z, pN.y, `${zone} : sortie et entrée ${s < 0 ? "amont" : "aval"}`, "divergence"), cu = nouveau(pP.x, pP.z, pP.y, `Culée du pont : ${nom}`, "passage");
    for (const t of ajouts) { if (t.noeudDepart === -1 - s) t.noeudDepart = nv; if (t.noeudArrivee === -1 - s) t.noeudArrivee = nv; }
    // Rampe entre le nœud de pleine voie et la culée, dans le sens d'origine du tronçon
    ajouts.push(morceau(r, Math.min(iN, iP), Math.max(iN, iP), br.arrive ? nv : cu, br.arrive ? cu : nv, `${cle}-rampe-${s < 0 ? "a" : "b"}`, { zone }));
    bouts.push({ culee: cu, bras: br, iPont: iP, s });
    const garde = br.arrive ? morceau(r, 0, iN, r.noeudDepart!, nv, r.id) : morceau(r, iN, fin, nv, r.noeudArrivee!, r.id);
    // Demi-pont dans le sens de l'axe, à recoller avec l'autre
    const demi = br.arrive ? morceau(r, iP, fin, cu, n.id, "", {}, s > 0) : morceau(r, 0, iP, n.id, cu, "", {}, s < 0);
    (bouts[bouts.length - 1] as { demi?: TronconRoute }).demi = demi;
    (br as { garde?: TronconRoute }).garde = garde;
  }
  const [da, db] = bouts.map((q) => (q as unknown as { demi: TronconRoute }).demi), points = [...da.points.map((p) => ({ ...p })), ...db.points.slice(1).map((p) => ({ ...p }))];
  reglerTrace(points);
  ajouts.push({ ...da, id: `${cle}-pont`, nom: `Pont : ${nom}`, zone, points, niveau: 1, noeudDepart: bouts[0].culee, noeudArrivee: bouts[1].culee, surLargeurD: undefined, surLargeurG: undefined, surLargeurStabilisee: undefined });
  for (const { br } of cotes) { const i = routes.indexOf(br.r), g = (br as unknown as { garde: TronconRoute }).garde; for (const cle2 of ["surLargeurD", "surLargeurG", "surLargeurStabilisee"] as const) if (!g[cle2]) delete routes[i][cle2]; Object.assign(routes[i], g); }
  routes.push(...ajouts.flatMap((t) => (t.bretelle === "entree" ? couperEntree(t, noeuds) : [t])));
  n.nom = `Giratoire — ${nom}`;
  return { noeud: n.id, numero, bretelles };
}

/** `aires` : aménage les aires une fois les échangeurs faits, avant que les limites ne découpent les tronçons. */
export function amenagerAutoroutes(routes: TronconRoute[], noeuds: NoeudMonde[], aires?: () => void): Echangeur[] {
  separerChaussees(routes);
  const out: Echangeur[] = [], n0 = noeuds.length; let numero = 0;
  for (let k = 0; k < n0; k++) {
    const n = noeuds[k], bras = brasDe(routes, n), grands = bras.filter((b) => b.r.voies >= 4); if (!grands.length) continue;
    const autres = bras.filter((b) => b.r.voies < 4);
    if (grands.length === 2 && !autres.length) { joindreDevers(grands[0], grands[1]); n.voie = "passage"; n.rayon = 0; delete n.giratoire; continue; }
    // L'axe qui passe dessus : deux bras de la même autoroute, sinon les plus alignés
    let a = grands[0], b = grands[1], mieux = Infinity;
    for (const p of grands) for (const q of grands) if (p !== q && (p.arrive || !q.arrive)) { const e = Math.abs(Math.cos((p.cap - q.cap) / 2)) + (prefixe(p.r.id) === prefixe(q.r.id) ? 0 : 1) + (p.arrive && !q.arrive ? 0 : 0.01); if (e < mieux) { mieux = e; a = p; b = q; } }
    for (const f of grands) if (f !== a && f !== b) finirAutoroute(routes, noeuds, f, n);
    joindreDevers(a, b);
    for (const x of brasDe(routes, n)) {
      if (x.r === a.r || x.r === b.r) continue;
      for (const m of [a, b]) { const e = tourner(x.cap - m.cap); if (Math.abs(e) < ANGLE_BRAS) pivoter(x, n, Math.sign(e) * (ANGLE_BRAS - Math.abs(e))); }
    }
    out.push(echangeur(routes, noeuds, n, a, b, String(++numero)));
  }
  aires?.();
  poserLimites(routes, noeuds);
  return out;
}

/** Une autoroute qui s'achève sur un giratoire : ses derniers mètres sont une voie express, annoncée « fin d'autoroute ». */
function finirAutoroute(routes: TronconRoute[], noeuds: NoeudMonde[], b: Bras, n: NoeudMonde) {
  const r = b.r, nom = `Fin de l'autoroute ${prefixe(r.id).toUpperCase()}`;
  if (long(r) < FIN + 90) { r.autoroute = false; r.nom = nom; return; }
  const i = indiceA(b, FIN), p = r.points[i], id = noeuds.length;
  noeuds.push({ id, x: p.x, z: p.z, y: p.y, nom, voie: "passage", rayon: 0 });
  const bout = b.arrive ? morceau(r, i, r.points.length - 1, id, n.id, `${r.id}~fin`, { autoroute: false, nom }) : morceau(r, 0, i, n.id, id, `${r.id}~fin`, { autoroute: false, nom });
  const garde = b.arrive ? morceau(r, 0, i, r.noeudDepart!, id, r.id) : morceau(r, i, r.points.length - 1, id, r.noeudArrivee!, r.id);
  for (const cle of ["surLargeurD", "surLargeurG", "surLargeurStabilisee"] as const) if (!garde[cle]) delete r[cle];
  Object.assign(r, garde); routes.push(bout);
}
