// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Contrôle de toute la signalisation de la grande carte : panneaux et marquages, tels que les voit un conducteur.
 *   node outils/signalisation.ts [famille] [--tout]
 * `controler` sert aussi à tests/signalisation.test.ts.
 */
import { avecCampagne, campagneDe } from "../src/campagne.ts";
import { brasA } from "../src/carte/carrefours.ts";
import { auNoeud, limiteEn, limiteLegale, remonterAutoroute } from "../src/carte/limites.ts";
import { construireCarteMonde, genererMonde, marquagesDeRoute, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { brasCedants, creerMasque, distancesRoutieres, gabaritPanneau, nomTechnique, type PanneauPose } from "../src/carte/signalisation.ts";
import type { Carte, DonneesMonde, TronconRoute } from "../src/carte/types.ts";
import { avecFonds } from "../src/fondLieux.ts";
import { avecFourgons } from "../src/fourgonsAd.ts";

export function mondeDuJeu() {
  const m = MONDES_PRETS[0], d = genererMonde(m.graine, m.id, m.nom);
  return { d, carte: avecCampagne(avecFonds(avecFourgons(construireCarteMonde(d), d), d), d) };
}

export interface Defaut { famille: string; message: string; x: number; z: number; i?: number }
interface Place { r: TronconRoute; s: number; d: number; sens: 1 | -1; aligne: number; y: number; tx: number; tz: number }

const longueur = (r: TronconRoute) => r.points[r.points.length - 1].s;
const enAgglo = (r: TronconRoute) => Boolean(r.agglo);
/** Point à l'abscisse `s`, prolongé tout droit au-delà des bouts. */
export function surRoute(r: TronconRoute, s: number) {
  const P = r.points, L = longueur(r), q = Math.max(0, Math.min(L, s));
  let a = 0, b = P.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (P[m].s <= q) a = m; else b = m; }
  const u = (q - P[a].s) / Math.max(1e-6, P[b].s - P[a].s), tx = P[a].tx + (P[b].tx - P[a].tx) * u, tz = P[a].tz + (P[b].tz - P[a].tz) * u, n = Math.hypot(tx, tz) || 1;
  return { x: P[a].x + (P[b].x - P[a].x) * u + (tx / n) * (s - q), z: P[a].z + (P[b].z - P[a].z) * u + (tz / n) * (s - q), y: P[a].y + (P[b].y - P[a].y) * u, tx: tx / n, tz: tz / n, courbure: P[a].courbure + (P[b].courbure - P[a].courbure) * u, i: a };
}
/** Place du panneau sur sa route : abscisse, écart à droite du tracé, sens de qui le lit. */
function placer(r: TronconRoute, p: PanneauPose): Place {
  let m = 0, dm = Infinity; r.points.forEach((q, i) => { const e = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (e < dm) { dm = e; m = i; } });
  const q = r.points[m], s = q.s + (p.x - q.x) * q.tx + (p.z - q.z) * q.tz, o = surRoute(r, s), aligne = Math.sin(p.cap) * o.tx - Math.cos(p.cap) * o.tz;
  return { r, s, d: -(p.x - o.x) * o.tz + (p.z - o.z) * o.tx, sens: aligne >= 0 ? 1 : -1, aligne: Math.abs(aligne), y: o.y, tx: o.tx, tz: o.tz };
}

export function controler(d: DonneesMonde, carte: Carte): Defaut[] {
  const out: Defaut[] = [], P = carte.decor!.panneaux, routes = d.routes;
  const route = new Map(routes.map((r) => [r.id, r]));
  const noter = (famille: string, message: string, x: number, z: number, i?: number) => { out.push({ famille, message, x: Math.round(x), z: Math.round(z), i }); };
  const titre = (p: PanneauPose) => `${p.type}${p.valeur ?? ""}${p.lignes ? ` « ${p.lignes.join(" / ")} »` : p.schema ? " (schéma)" : ""} [${p.route ?? "?"}]`;
  const places = P.map((p) => { const r = route.get(p.route ?? ""); return r ? placer(r, p) : null; });
  const grille = new Map<string, number[]>(), cle = (x: number, z: number) => `${Math.floor(x / 80)},${Math.floor(z / 80)}`;
  P.forEach((p, i) => { const k = cle(p.x, p.z), l = grille.get(k); if (l) l.push(i); else grille.set(k, [i]); });
  const voisins = (x: number, z: number, R: number) => { const l: number[] = [], n = Math.ceil(R / 80); for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (const i of grille.get(cle(x + a * 80, z + b * 80)) ?? []) if (Math.hypot(P[i].x - x, P[i].z - z) <= R) l.push(i); return l; };
  const face = (p: PanneauPose, q: PanneauPose) => Math.cos(p.cap - q.cap);
  const masque = creerMasque(d.arbres ?? [], d.batiments), campagne = campagneDe(carte);
  // ===== Chaque panneau : place, pied, sens, vue =====
  P.forEach((p, i) => {
    const q = places[i], g = gabaritPanneau(p), dx = Math.cos(p.cap), dz = Math.sin(p.cap), mats = p.type === "D" ? (p.fond === "agglo" || p.fond === "finAgglo" ? [-0.8, 0.8] : [-1.5, 1.5]) : [0];
    if (!q) { noter("sans-route", titre(p), p.x, p.z, i); return; }
    const { r } = q;
    if (p.type !== "J5") {
      if (q.aligne < 0.85) noter("orientation", `${titre(p)} de biais (${q.aligne.toFixed(2)})`, p.x, p.z, i);
      if (p.type === "B1") { if (!r.sensUnique || q.sens > 0) noter("orientation", `${titre(p)} ne s'adresse pas à qui remonte le sens unique`, p.x, p.z, i); }
      else {
        if (r.sensUnique && q.sens < 0) noter("orientation", `${titre(p)} tourne le dos à la circulation`, p.x, p.z, i);
        if (q.d * q.sens <= 0) noter("cote", `${titre(p)} à gauche de qui le lit`, p.x, p.z, i);
      }
    }
    for (const k of [...mats, ...(g.y0 < 2 && p.type !== "J5" ? [-g.l, g.l] : [])]) { const b = carte.bordRoute!(p.x + dx * k, p.z + dz * k); if (r.niveau === 0 && b < 0.2) { noter("chaussee", `${titre(p)} sur le revêtement (${b.toFixed(1)} m)`, p.x, p.z, i); break; } }
    const sol = r.niveau > 0 ? q.y : carte.hauteurSol(p.x, p.z, p.y + 0.5);
    if (Math.abs(p.y - sol) > 0.25) noter("pied", `${titre(p)} à ${(p.y - sol).toFixed(2)} m du sol`, p.x, p.z, i);
    if (r.niveau === 0) for (const k of mats) { const x = p.x + dx * k, z = p.z + dz * k, e = carte.hauteurSol(x, z, p.y + 0.5) - p.y; if (Math.abs(e) > 0.7) noter("pied", `${titre(p)} : mât ${e > 0 ? "enterré" : "en l'air"} de ${Math.abs(e).toFixed(1)} m`, x, z, i); }
    // Ni en travers d'un chemin de terre
    for (const k of mats) { const c = campagne?.habitations.reseau.pres(p.x + dx * k, p.z + dz * k); if (c && c.hors < 0.2) noter("chemin", `${titre(p)} planté dans un chemin`, p.x + dx * k, p.z + dz * k, i); }
    // Mât dans un solide
    for (const k of mats) {
      const x = p.x + dx * k, z = p.z + dz * k;
      for (const o of carte.autour(x, z)) {
        if (o.nom === "un panneau" || o.nom === "une balise" || (o.yMin !== undefined && p.y < o.yMin - 1) || (o.yMax !== undefined && p.y > o.yMax)) continue;
        let dist = Infinity;
        if (o.forme === "segment") { const ux = o.x2 - o.x1, uz = o.z2 - o.z1, t = Math.max(0, Math.min(1, ((x - o.x1) * ux + (z - o.z1) * uz) / (ux * ux + uz * uz || 1))); dist = Math.hypot(x - o.x1 - ux * t, z - o.z1 - uz * t) - o.r; }
        else if (o.forme === "boite") { const s = Math.sin(o.cap), c = Math.cos(o.cap), ax = x - o.x, az = z - o.z; dist = Math.max(Math.abs(ax * c + az * s) - o.dl, Math.abs(ax * s - az * c) - o.dL); }
        else dist = Math.hypot(x - o.x, z - o.z) - o.r;
        if (dist < 0.02) { noter("dans-solide", `${titre(p)} planté dans ${o.nom}`, x, z, i); break; }
      }
    }
    if (p.type === "J5") return;
    if ((d.arbres ?? []).some((a) => { if (Math.abs(a.x - p.x) > 6 || Math.abs(a.z - p.z) > 6) return false; const u = Math.max(-g.l, Math.min(g.l, (a.x - p.x) * dx + (a.z - p.z) * dz)); return Math.hypot(a.x - p.x - dx * u, a.z - p.z - dz * u) < a.e; })) noter("cache", `${titre(p)} dans le feuillage`, p.x, p.z, i);
    // Vu du volant : libre à 40 m (25 m en ville)
    const loin = enAgglo(r) ? 25 : 40, L = longueur(r), se = q.s - q.sens * loin;
    if ((se < 0 || se > L) && (r.points[0].s > se || se > L)) { /* prolongé tout droit */ }
    const e = surRoute(r, se), voie = r.terrePlein ? r.terrePlein.demi + 5.25 : r.sensUnique ? 0 : r.largeur / 4, ex = e.x - e.tz * voie * q.sens, ez = e.z + e.tx * voie * q.sens;
    const ey = carte.hauteurSol(ex, ez, e.y + 1) + 1.2, cy = p.y + (g.y0 + g.y1) / 2, D = Math.hypot(p.x - ex, p.z - ez);
    let cache: string | null = masque(ex, ez, ey, p.x, p.z, cy, p.y);
    for (let t = 2; t < D - 1 && !cache; t += 0.8) {
      const u = t / D, x = ex + (p.x - ex) * u, z = ez + (p.z - ez) * u, h = ey + (cy - ey) * u;
      if (carte.hauteurSol(x, z, h) > h + 0.1) cache = "une bosse";
      // Arbres semés par les forêts, absents de la liste des arbres plantés
      // Maisons et remises de campagne
      for (const o of carte.autour(x, z)) if (o.forme === "boite" && h < p.y + 2.5 + 1 && Math.abs((x - o.x) * Math.cos(o.cap) + (z - o.z) * Math.sin(o.cap)) < o.dl && Math.abs((x - o.x) * Math.sin(o.cap) - (z - o.z) * Math.cos(o.cap)) < o.dL) cache = o.nom;
      for (const o of carte.autour(x, z)) if (o.forme === undefined && o.nom === "un arbre" && Math.hypot(o.x - x, o.z - z) < 0.9 && h > p.y + 1.2) cache = "un arbre";
    }
    for (const j of voisins(p.x, p.z, loin)) {
      if (j === i || cache) continue;
      const o = P[j], go = gabaritPanneau(o), nx = Math.sin(o.cap), nz = -Math.cos(o.cap), den = (p.x - ex) * nx + (p.z - ez) * nz; if (Math.abs(den) < 1e-6) continue;
      const u = ((o.x - ex) * nx + (o.z - ez) * nz) / den; if (u <= 0.05 || u >= 0.985) continue;
      const x = ex + (p.x - ex) * u, z = ez + (p.z - ez) * u, h = ey + (cy - ey) * u;
      if (Math.abs((x - o.x) * Math.cos(o.cap) + (z - o.z) * Math.sin(o.cap)) < go.l && h > o.y + go.y0 && h < o.y + go.y1) cache = `le panneau ${titre(o)}`;
    }
    if (cache) noter("cache", `${titre(p)} caché par ${cache}`, p.x, p.z, i);
    // Entassement, doublons, contradictions
    for (const j of voisins(p.x, p.z, 120)) {
      if (j <= i) continue;
      const o = P[j], e2 = Math.hypot(o.x - p.x, o.z - p.z), qo = places[j]; if (face(p, o) < 0.87 || o.type === "J5") continue;
      if (e2 < 4) noter("entasse", `${titre(p)} et ${titre(o)} à ${e2.toFixed(1)} m`, p.x, p.z, i);
      if (!qo || qo.d * q.d < 0 || (qo.r !== r && e2 > 25)) continue;
      const meme = o.type === p.type && o.valeur === p.valeur && o.fond === p.fond && JSON.stringify(o.lignes) === JSON.stringify(p.lignes) && JSON.stringify(o.schema) === JSON.stringify(p.schema);
      if (meme && p.type !== "B1" && e2 < (p.type === "B14" ? 150 : 90) && qo.r === r) noter("doublon", `${titre(p)} deux fois à ${e2.toFixed(0)} m`, p.x, p.z, i);
      const lim = (t: string) => t === "B14" || t === "B33" || t === "B30" || t === "C207";
      if (lim(p.type) && lim(o.type) && qo.r === r && Math.abs(qo.s - q.s) < 60 && p.valeur !== o.valeur) noter("contradiction", `${titre(p)} et ${titre(o)} à ${e2.toFixed(0)} m`, p.x, p.z, i);
    }
    // Valeur affichée = valeur que lisent les conducteurs et le compteur
    if ((p.type === "B14" || p.type === "B30" || p.type === "B51" || p.type === "C207") && p.valeur !== limiteLegale(r) && ![0, 20, 45].some((d) => limiteEn(r, q.s + d * q.sens, false, q.sens as 1 | -1) === p.valeur)) noter("limite", `${titre(p)} : la route est à ${limiteLegale(r)}`, p.x, p.z, i);
    // Textes
    const noms = [...(p.lignes ?? []), ...(p.schema?.bras.map((b) => b.nom) ?? [])];
    for (const t of noms) if (nomTechnique(t)) { noter("nom-technique", `${titre(p)} : « ${t} »`, p.x, p.z, i); break; }
    if (p.lignes?.some((t) => t.split("  ")[0].length > 24)) noter("texte-long", titre(p), p.x, p.z, i);
  });

  // ===== Limites et agglomérations : aucun changement muet =====
  const bouts = d.noeuds.map(() => [] as TronconRoute[]);
  for (const r of routes) for (const k of [r.noeudDepart, r.noeudArrivee]) if (k !== undefined) bouts[k].push(r);
  const lus = new Map<string, { p: PanneauPose; depuis: number }[]>();
  P.forEach((p, i) => { const q = places[i]; if (!q || p.type === "B1") return; const k = `${q.r.id} ${q.sens}`, l = lus.get(k) ?? []; l.push({ p, depuis: q.sens > 0 ? q.s : longueur(q.r) - q.s }); lus.set(k, l); });
  for (const r of routes) {
    const l = limiteLegale(r); if (l === null || r.piste) continue;
    for (const s of r.sensUnique ? [1] : [1, -1]) {
      const n = s > 0 ? r.noeudDepart : r.noeudArrivee; if (n === undefined) continue;
      const avant = bouts[n].filter((q) => q !== r && (!q.sensUnique || q.noeudArrivee === n) && !(r.bretelle === "sortie" && !q.terrePlein) && !(r.terrePlein && q.bretelle === "sortie") && limiteLegale(q) !== null);
      const vus = lus.get(`${r.id} ${s}`) ?? [], tot = vus.filter((v) => v.depuis < 200), o = surRoute(r, s > 0 ? 20 : longueur(r) - 20);
      if (avant.some((q) => auNoeud(q, n).limite !== auNoeud(r, n).limite) && !tot.some((v) => v.p.type === "B14" || v.p.type === "B33" || v.p.type === "B30" || v.p.type === "B51" || v.p.type === "C207" || v.p.type === "C208" || v.p.fond === "agglo" || v.p.fond === "finAgglo")) noter("limite-muette", `${r.id} (${s}) : ${avant.map((q) => limiteLegale(q))} puis ${l} sans panneau`, o.x, o.z);
      if (r.agglo && avant.some((q) => auNoeud(q, n).agglo !== r.agglo) && longueur(r) > 40 && !vus.some((v) => v.p.fond === "agglo" && v.depuis < 130)) noter("agglo", `${r.id} (${s}) : entrée de ${r.agglo} non signalée`, o.x, o.z);
      if (!r.agglo && avant.length && avant.every((q) => q.agglo) && longueur(r) > 40 && !vus.some((v) => v.p.fond === "finAgglo" && v.depuis < 170)) noter("agglo", `${r.id} (${s}) : sortie de ${avant[0].agglo} non signalée`, o.x, o.z);
    }
    // Abords : la limite baisse au pied de son panneau, à 45 m près, dans le sens de l'arrivée
    for (const a of r.approches ?? []) { const L = longueur(r), s = a.sens ?? (a.s1 === L ? 1 : -1), d = s > 0 ? a.s0 : L - a.s1; if (!(lus.get(`${r.id} ${s}`) ?? []).some((v) => (a.nom ? v.p.fond === "agglo" && v.p.lignes?.[0] === a.nom : v.p.type === "B14" && v.p.valeur === a.limite) && Math.abs(v.depuis - d) < 45)) { const o = surRoute(r, a.s0); noter("abord-muet", `${r.id} (${s}) : ${a.limite}${a.nom ? " " + a.nom : ""} sans panneau à ${d.toFixed(0)} m`, o.x, o.z); } }
    // Sens interdit en haut des bretelles de sortie, des deux côtés
    if (r.bretelle === "sortie") { const n = P.filter((p) => p.type === "B1" && p.route === r.id).length; if (n < 2) { const o = surRoute(r, longueur(r) - 10); noter("sens-interdit", `${r.id} : ${n} sens interdit`, o.x, o.z); } }
  }

  // ===== Carrefours : cédez-le-passage annoncé là où la peinture et la circulation le font céder =====
  for (const nd of d.noeuds) {
    const inc = bouts[nd.id].filter((r) => r.niveau === 0 && !r.id.startsWith("circuit-"));
    const cedants = nd.giratoire ? inc.filter((r) => !r.sensUnique || r.noeudArrivee === nd.id) : brasCedants(nd, bouts[nd.id]);
    for (const r of cedants) {
      if (r.surface !== "bitume" || r.piste || r.id.startsWith("circuit-") || longueur(r) < 40) continue;
      const sens = r.noeudArrivee === nd.id ? 1 : -1, vus = (lus.get(`${r.id} ${sens}`) ?? []).map((v) => ({ p: v.p, a: longueur(r) - v.depuis - (nd.rayon ?? 0) })), b = brasA(nd, r, (nd.rayon ?? 0) + 2);
      if (!vus.some((v) => v.p.type === "AB3a" && v.a < 45)) noter("cedez", `${r.id} → ${nd.nom} : cédez-le-passage sans AB3a`, b.x, b.z);
      // Giratoire : annonce AB25 avant, hors agglomération, quand la route est assez longue pour la porter
      if (nd.giratoire && !r.agglo && !r.bretelle && longueur(r) > 200 && !vus.some((v) => v.p.type === "AB25" && v.a > 45 && v.a < 200)) noter("annonce", `${r.id} → ${nd.nom} : giratoire non annoncé`, b.x, b.z);
    }
  }

  // ===== Virages : annoncés du bon côté, à bonne distance =====
  const serre = (c: number) => Math.abs(c) > 1 / 110;
  P.forEach((p, i) => {
    const q = places[i]; if (!q || (p.type !== "A1a" && p.type !== "A1b")) return;
    let debut = -1;
    for (let e = 10; e < 320; e += 3) {
      const s = q.s + q.sens * e; if (s < 0 || s > longueur(q.r)) break;
      const c = surRoute(q.r, s).courbure;
      if (serre(c)) { if (debut < 0) debut = e; } else debut = -1;
      if (debut < 0 || e - debut < 12) continue;
      if ((c * q.sens > 0) !== (p.type === "A1a")) noter("virage", `${titre(p)} annonce le mauvais côté`, p.x, p.z, i);
      else if (debut < 45 || debut > 200) noter("annonce", `${titre(p)} à ${debut} m du virage`, p.x, p.z, i);
      return;
    }
    noter("virage", `${titre(p)} sans virage devant`, p.x, p.z, i);
  });
  for (const r of routes) {
    const l = limiteLegale(r); if (l === null || l < 70 || r.terrePlein || r.bretelle || r.niveau !== 0 || r.surface !== "bitume" || r.piste || r.id.startsWith("circuit-") || longueur(r) < 320) continue;
    const L = longueur(r), rA = d.noeuds[r.noeudDepart!]?.rayon ?? 0, rB = d.noeuds[r.noeudArrivee!]?.rayon ?? 0;
    for (const sens of [1, -1]) {
      let dernier = -Infinity, debut = -1;
      for (let e = 0; e <= L; e += 3) {
        const c = surRoute(r, sens > 0 ? e : L - e).courbure;
        if (serre(c)) { if (debut < 0) debut = e; continue; }
        if (debut < 0) continue;
        const e0 = debut; debut = -1;
        if (e - e0 < 15 || e0 - (sens > 0 ? rA : rB) < 90 || e0 - dernier < 200) { if (e - e0 >= 15) dernier = Math.max(dernier, e); continue; }
        dernier = e;
        const o = surRoute(r, sens > 0 ? e0 : L - e0);
        if (!(lus.get(`${r.id} ${sens}`) ?? []).some((v) => (v.p.type === "A1a" || v.p.type === "A1b") && v.depuis < e0 && v.depuis > e0 - 260)) noter("virage", `${r.id} (${sens}) : virage à ${e0} m non annoncé (${l} km/h)`, o.x, o.z);
      }
    }
  }

  // ===== Autoroute : début, fin, sorties et distances =====
  for (const r of routes) {
    if (r.bretelle === "entree" && r.acces && !r.aire && !P.some((p) => p.type === "C207" && p.route === r.id)) noter("autoroute", `${r.id} : début d'autoroute non signalé`, r.points[0].x, r.points[0].z);
    if (r.autoroute === false && r.terrePlein) for (const fin of [true, false]) {
      // Fin d'autoroute sur un giratoire : annoncé une première fois entre 250 et 400 m, et la limite descend par paliers de 20
      const nd = d.noeuds[(fin ? r.noeudArrivee : r.noeudDepart) ?? -1]; if (!nd?.giratoire) continue;
      const C = remonterAutoroute(routes, r, fin, 750), vus = P.flatMap((p, i) => { const q = places[i], o = q && C.find((k) => k.r === q.r && (k.fin ? 1 : -1) === q.sens); return o ? [{ p, a: o.a + (o.fin ? o.L - q!.s : q!.s) }] : []; });
      if (!vus.some((v) => v.p.type === "AB25" && v.a > 250 && v.a < 400)) noter("annonce", `${r.id} → ${nd.nom} : fin d'autoroute sans annonce lointaine du giratoire`, nd.x, nd.z);
      let avant = 130; for (const v of vus.filter((v) => v.p.type === "B14").sort((a, b) => b.a - a.a)) { if (avant - v.p.valeur! > 20) noter("palier", `${r.id} : de ${avant} à ${v.p.valeur} d'un coup, à ${v.a.toFixed(0)} m`, v.p.x, v.p.z); avant = v.p.valeur!; }
      if (avant > 50) noter("palier", `${r.id} : ${avant} km/h à l'entrée du giratoire`, nd.x, nd.z);
    }
    if (r.autoroute === false && !P.some((p) => p.type === "C208" && p.route === r.id)) noter("autoroute", `${r.id} : fin d'autoroute non signalée`, r.points[0].x, r.points[0].z);
  }
  for (const e of d.echangeurs ?? []) for (const id of e.bretelles.filter((b) => b.includes("-sortie-"))) {
    const b = route.get(id)!, n = b.noeudDepart!, ann = P.filter((p) => p.lignes?.[0] === `SORTIE ${e.numero}` && p.route && route.get(p.route)!.noeudArrivee !== undefined && [route.get(p.route)!.noeudArrivee, route.get(p.route)!.noeudDepart].includes(n));
    if (!ann.length) noter("autoroute", `sortie ${e.numero} (${id}) non annoncée`, b.points[0].x, b.points[0].z);
  }
  const centre = d.noeuds[4], entrees = new Map<string, number[]>();
  for (const r of routes) if (r.agglo && r.agglo !== "Port-Azur") entrees.set(r.agglo, [...(entrees.get(r.agglo) ?? []), r.noeudDepart!, r.noeudArrivee!]);
  const depuis = distancesRoutieres(routes.filter((r) => !r.aire || !r.bretelle)); // une aire ne mène nulle part
  // Nœuds des aires : la sortie est le but des panneaux « Station-service » ; leur nom ne désigne aucun village
  const versAire = new Set(routes.filter((r) => r.aire && r.bretelle === "sortie").map((r) => r.noeudDepart!)), surAire = new Set(routes.filter((r) => r.aire && r.bretelle).flatMap((r) => [r.noeudDepart!, r.noeudArrivee!]));
  P.forEach((p, i) => {
    const q = places[i]; if (!q || !p.lignes) return;
    for (const t of p.lignes) {
      const m = /^(.*?)\s+([\d,]+) (km|m)$/.exec(t); if (!m) continue;
      const dit = Number(m[2].replace(",", ".")) * (m[3] === "km" ? 1000 : 1), buts = m[1] === "Port-Azur" ? [centre.id] : entrees.get(m[1]) ?? d.noeuds.filter((n) => !surAire.has(n.id) && n.nom.includes(m[1].replace(/^Bd\b/, "Boulevard").replace(/^Av\./, "Avenue"))).map((n) => n.id);
      if (m[1] === "Station-service") { const la = q.sens > 0 ? q.r.noeudArrivee! : q.r.noeudDepart!, l = q.sens > 0 ? longueur(q.r) - q.s : q.s; if (!versAire.has(la) || Math.abs(l - dit) > 60) noter("distance", `${titre(p)} : sortie de l'aire à ${l.toFixed(0)} m`, p.x, p.z, i); continue; }
      if (!buts.length) { noter("distance", `${titre(p)} : « ${m[1]} » introuvable`, p.x, p.z, i); continue; }
      const bout = q.sens > 0 ? q.r.noeudArrivee! : q.r.noeudDepart!, reste = q.sens > 0 ? longueur(q.r) - q.s : q.s;
      const vrai = reste + Math.min(...buts.map((b) => depuis(bout).get(b) ?? Infinity));
      // Première ligne d'un présignal : la distance jusqu'au carrefour annoncé, au bout du tronçon
      if (!p.lignes[0].startsWith("SORTIE") && t === p.lignes[0] && Math.abs(reste - dit) <= 100) continue;
      if (Math.abs(vrai - dit) > Math.max(150, vrai * 0.15)) noter("distance", `${titre(p)} : « ${m[1]} » à ${(vrai / 1000).toFixed(1)} km par la route, affiché ${(dit / 1000).toFixed(1)}`, p.x, p.z, i);
    }
  });

  // ===== Écoles : annoncées dans les deux sens =====
  for (const e of d.lieux.filter((l) => l.genre === "ecole")) {
    const n = P.filter((p) => p.type === "A13a" && Math.hypot(p.x - e.x, p.z - e.z) < 100).length;
    if (n < 2) noter("ecole", `${e.nom} : ${n} panneau d'enfants`, e.x, e.z);
  }

  // ===== Marquage au sol : sur sa chaussée, jamais sous celle d'une autre route =====
  for (const r of routes) {
    for (const m of marquagesDeRoute(r, d.noeuds)) {
      const s = (m.s0 + m.s1) / 2, lat = (m.lat + (m.lat1 ?? m.lat)) / 2, o = surRoute(r, s), x = o.x - o.tz * lat, z = o.z + o.tx * lat, sur = (lat >= 0 ? r.surLargeurD : r.surLargeurG)?.[o.i] ?? 0;
      if (m.s0 < -0.01 || m.s1 > longueur(r) + 0.01 || Math.abs(lat) > r.largeur / 2 + sur + 0.05) noter("marquage", `${r.id} s=${s.toFixed(0)} : peinture hors chaussée (${lat.toFixed(1)} m)`, x, z);
    }
  }
  return out;
}

export function resumer(l: readonly Defaut[]) {
  const n: Record<string, number> = {}; for (const q of l) n[q.famille] = (n[q.famille] ?? 0) + 1; return n;
}

if (process.argv[1]?.endsWith("outils/signalisation.ts")) {
  const { d, carte } = mondeDuJeu(), l = controler(d, carte), choix = process.argv[2], n = process.argv.includes("--tout") ? Infinity : 6, vus: Record<string, number> = {};
  for (const q of l) { if (choix && !choix.startsWith("--") && q.famille !== choix) continue; if ((vus[q.famille] = (vus[q.famille] ?? 0) + 1) <= n) console.log(q.famille.padEnd(14), q.message, `(${q.x}, ${q.z})`); }
  console.log(`${carte.decor!.panneaux.length} panneaux`, resumer(l));
}
