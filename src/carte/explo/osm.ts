// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * OpenStreetMap -> objets de la forme BD TOPO que lit `convertir.ts` : hors de France, où l'IGN ne fournit rien, et partout pour
 * les voies `highway=raceway`, traitées en chaussées ordinaires. Données reçues non fiables : tout est borné et contrôlé ici.
 */
import { hauteurTypique } from "./architecture.ts";
import { versDegres, versLambert } from "./projection.ts";

export type Point = [number, number, number];
export type Altitude = (e: number, n: number) => number;
export const MAX_ELEMENTS = 120_000, LARGEUR_PISTE = 9;
const nombre = (t: unknown, min: number, max: number, defaut: number) => { const v = typeof t === "number" ? t : parseFloat(String(t ?? "")); return Number.isFinite(v) && v >= min && v <= max ? v : defaut; };
/** Géométrie d'un élément, en Lambert-93 ; les points illisibles sont écartés. */
const trace = (o: any): [number, number][] => (Array.isArray(o?.geometry) ? o.geometry : []).slice(0, 4000).filter((g: any) => Number.isFinite(g?.lat) && Number.isFinite(g?.lon) && Math.abs(g.lat) <= 85 && Math.abs(g.lon) <= 180).map((g: any) => versLambert(g.lon, g.lat));
const CLASSES: Record<string, { imp: number; l: number }> = { motorway: { imp: 1, l: 7.5 }, trunk: { imp: 1, l: 7 }, primary: { imp: 2, l: 6.5 }, secondary: { imp: 3, l: 6 }, tertiary: { imp: 4, l: 5.8 }, unclassified: { imp: 5, l: 5.2 }, residential: { imp: 5, l: 5.5 }, living_street: { imp: 5, l: 4.5 } };
export const ROUTES_OSM = "motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link|raceway";

/** Ce qu'un tablier dépasse de chaque côté de la route en tunnel (m). */
const CULEE = 6;
type Passage = { s0: number; s1: number };
/**
 * Un tunnel court n'est, vu d'en haut, qu'une suite de ponts : chaque voie qui le croise sans nœud commun passe au-dessus. OpenStreetMap ne
 * note que le tube ; sans cela les deux chaussées se couperaient à niveau. Abscisses le long de la voie du dessus.
 */
function surTunnels(voies: readonly any[]): Map<any, Passage[]> {
  const sous = (o: any) => o.tags.tunnel && o.tags.tunnel !== "no", sur = (o: any) => o.tags.bridge && o.tags.bridge !== "no", tubes = voies.filter(sous).map((o) => ({ o, p: trace(o), l: nombre(o.tags.width, 3, 25, 7) })).filter((q) => q.p.length > 1), out = new Map<any, Passage[]>(); if (!tubes.length) return out;
  const boite = (p: readonly [number, number][]) => p.reduce((b, q) => [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])], [Infinity, Infinity, -Infinity, -Infinity]), boites = tubes.map((q) => boite(q.p));
  for (const v of voies) {
    if (sous(v) || sur(v) || !Array.isArray(v.nodes)) continue; const p = trace(v); if (p.length < 2 || p.length !== v.nodes.length) continue; const b = boite(p);
    tubes.forEach((q, n) => {
      const c = boites[n]; if (b[0] > c[2] || c[0] > b[2] || b[1] > c[3] || c[1] > b[3]) return; let s = 0;
      for (let i = 1; i < p.length; i++) {
        const ux = p[i][0] - p[i - 1][0], uy = p[i][1] - p[i - 1][1], lu = Math.hypot(ux, uy);
        for (let j = 1; j < q.p.length; j++) { const wx = q.p[j][0] - q.p[j - 1][0], wy = q.p[j][1] - q.p[j - 1][1], lw = Math.hypot(wx, wy), d = ux * wy - uy * wx, sin = Math.abs(d) / (lu * lw || 1); if (sin < 0.2) continue;
          const ex = q.p[j - 1][0] - p[i - 1][0], ey = q.p[j - 1][1] - p[i - 1][1], t = (ex * wy - ey * wx) / d, u = (ex * uy - ey * ux) / d; if (t < 0 || t >= 1 || u < 0 || u >= 1 || [v.nodes[i - 1], v.nodes[i]].some((k) => q.o.nodes?.includes(k))) continue;
          const m = (q.l / 2 + CULEE) / sin, l = out.get(v); if (l) l.push({ s0: s + lu * t - m, s1: s + lu * t + m }); else out.set(v, [{ s0: s + lu * t - m, s1: s + lu * t + m }]); }
        s += lu;
      }
    });
  }
  return out;
}
/** Points ajoutés aux bouts de chaque tablier (identifiants négatifs) ; `ponts` reçoit l'indice où chacun commence. */
function tablier(pts: [number, number][], ids: readonly number[], l: readonly Passage[], ponts: Set<number>): [[number, number][], number[]] {
  const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const L = S[S.length - 1], unis: Passage[] = [];
  for (const q of [...l].sort((a, b) => a.s0 - b.s0)) { const s0 = q.s0 < 3 ? 0 : q.s0, s1 = q.s1 > L - 3 ? L : q.s1, d = unis[unis.length - 1]; if (d && s0 < d.s1 + 3) d.s1 = Math.max(d.s1, s1); else unis.push({ s0, s1 }); }
  const P: [number, number][] = [], I: number[] = [], bornes = unis.flatMap((q, k) => [[q.s0, k, 0], [q.s1, k, 1]]); let b = 0;
  pts.forEach((p, i) => {
    for (; b < bornes.length && bornes[b][0] < S[i] - 1e-6; b++) { const t = (bornes[b][0] - S[i - 1]) / (S[i] - S[i - 1]), a = pts[i - 1]; if (!bornes[b][2]) ponts.add(P.length); P.push([a[0] + (p[0] - a[0]) * t, a[1] + (p[1] - a[1]) * t]); I.push(-1 - b); }
    for (; b < bornes.length && Math.abs(bornes[b][0] - S[i]) <= 1e-6; b++) if (!bornes[b][2]) ponts.add(P.length); P.push(p); I.push(ids[i]);
  });
  return [P, I];
}

/** Voies, coupées aux nœuds communs comme le sont les tronçons IGN : un pont ne partage aucun nœud avec ce qu'il franchit. */
export function routesOsm(elements: readonly any[], altitude: Altitude): any[] {
  const re = new RegExp(`^(${ROUTES_OSM})$`), voies = elements.filter((o) => o?.type === "way" && re.test(o.tags?.highway) && o.tags.area !== "yes" && !/^(no|private)$/.test(o.tags.highway === "raceway" ? "" : o.tags.access ?? ""));
  const vus = new Map<number, number>();
  for (const v of voies) if (Array.isArray(v.nodes)) v.nodes.forEach((id: number, i: number) => vus.set(id, (vus.get(id) ?? 0) + (i === 0 || i === v.nodes.length - 1 ? 1 : 2)));
  const out: any[] = [], dessus = surTunnels(voies);
  for (const v of voies) {
    const t = v.tags, wid = Number(v.id); let pts = trace(v), ids: number[] = v.nodes; if (pts.length < 2 || !Array.isArray(ids) || ids.length !== pts.length || !Number.isSafeInteger(wid)) continue;
    const piste = t.highway === "raceway", lien = String(t.highway).endsWith("_link"), c = CLASSES[String(t.highway).replace("_link", "")] ?? { imp: 4, l: LARGEUR_PISTE };
    const rond = t.junction === "roundabout" || t.junction === "circular", sens = t.oneway === "-1" ? "Sens inverse" : t.oneway === "yes" || t.oneway === "1" || rond || (t.highway === "motorway" && t.oneway !== "no") || (lien && t.oneway !== "no") ? "Sens direct" : "Double sens";
    const voiesNb = Math.round(nombre(t.lanes, 1, 8, sens === "Double sens" ? 2 : t.highway === "motorway" || t.highway === "trunk" ? 2 : 1));
    const niveau = (t.tunnel && t.tunnel !== "no") || t.covered === "yes" ? -1 : t.bridge && t.bridge !== "no" ? Math.max(1, Math.round(nombre(t.layer, -5, 5, 1))) : 0;
    const largeur = nombre(t.width, 3, 25, piste ? LARGEUR_PISTE : lien ? 4.5 : voiesNb * (sens === "Double sens" ? c.l / 2 : 3.5));
    const nature = rond ? "Rond-point" : t.highway === "motorway" ? "Type autoroutier" : lien ? "Bretelle" : t.highway === "trunk" && sens !== "Double sens" ? "Route à 2 chaussées" : /^(gravel|dirt|ground|unpaved|earth|sand|fine_gravel)$/.test(t.surface ?? "") ? "Route empierrée" : "Route à 1 chaussée";
    const ponts = new Set<number>(); if (dessus.has(v)) [pts, ids] = tablier(pts, ids, dessus.get(v)!, ponts);
    const coupes = [0]; for (let i = 1; i < ids.length - 1; i++) if ((vus.get(ids[i]) ?? 0) > 2 || ids[i] < 0) coupes.push(i); coupes.push(ids.length - 1);
    // Une boucle sans autre voie se referme sur elle-même : deux moitiés.
    if (coupes.length === 2 && ids[0] === ids[ids.length - 1]) coupes.splice(1, 0, ids.length >> 1);
    for (let k = 0; k + 1 < coupes.length && k < 999; k++) {
      const seg = pts.slice(coupes[k], coupes[k + 1] + 1); if (seg.length < 2) continue;
      // Sur un pont ou dans un tunnel, le relief ne dit rien : la chaussée va droit d'une culée à l'autre.
      const etage = ponts.has(coupes[k]) ? 1 : niveau, za = altitude(...seg[0]), zb = altitude(...seg[seg.length - 1]);
      out.push({ geometry: { coordinates: seg.map((q, i) => [q[0], q[1], etage ? za + (zb - za) * (i / (seg.length - 1)) : altitude(...q)]) }, properties: { cleabs: `OSM${wid * 1000 + k}`, nature, importance: String(c.imp), etat_de_l_objet: "En service", acces_vehicule_leger: "Libre", sens_de_circulation: sens, nombre_de_voies: voiesNb, largeur_de_chaussee: largeur, position_par_rapport_au_sol: String(etage), nom_voie_ban_gauche: t.name, cpx_numero: t.ref, piste } });
    }
  }
  return out;
}

/**
 * Hauteur des murs (gouttière), comme celle de l'IGN. `height` d'OpenStreetMap va jusqu'au faîte : le toit annoncé (`roof:height`),
 * sinon estimé, en est retiré. Rien de noté sur une habitation : la hauteur courante de la région.
 */
function hauteurMur(t: any, geometry: { coordinates: [number, number][][][] }): number | undefined {
  const faite = nombre(t.height, 2, 120, 0), toit = nombre(t["roof:height"], 0.3, 30, 0);
  if (faite) return Math.max(2, faite - (toit || (t["roof:shape"] === "flat" || faite > 12 || /^(industrial|warehouse|retail|commercial|supermarket)$/.test(t.building) ? 0 : Math.min(2.5, faite * 0.3))));
  const etages = nombre(t["building:levels"], 1, 40, 0);
  if (etages) return etages * 3;
  if (!/^(house|detached|semidetached_house|terrace|residential|apartments|farm)$/.test(t.building)) return undefined;
  const [lon, lat] = versDegres(...geometry.coordinates[0][0][0]); return hauteurTypique(lat, lon);
}

/** Bâtiments, eaux, végétation et lieux habités. Seules les voies fermées sont lues (les grands ensembles en relations manquent). */
export function decorOsm(elements: readonly any[]): { batiments: any[]; eaux: any[]; vegetation: any[]; habitations: any[] } {
  const batiments: any[] = [], eaux: any[] = [], vegetation: any[] = [], habitations: any[] = [];
  for (const o of elements) {
    const t = o?.tags; if (!t) continue;
    if (o.type === "node") { if (t.place && Number.isFinite(o.lat) && Number.isFinite(o.lon)) { const [e, n] = versLambert(o.lon, o.lat), bourg = /^(city|town|village)$/.test(t.place); habitations.push({ geometry: { coordinates: [[[[e - 1, n - 1], [e + 1, n - 1], [e, n + 1], [e - 1, n - 1]]]] }, properties: { cleabs: `OSM${o.id}`, nature: bourg ? "Lieu-dit habité" : "Quartier", toponyme: t.name, importance: bourg ? "1" : "3" } }); } continue; }
    const r = trace(o); if (r.length < 4 || Math.hypot(r[0][0] - r[r.length - 1][0], r[0][1] - r[r.length - 1][1]) > 1) continue;
    const id = `OSM${o.id}`, geometry = { coordinates: [[r]] };
    if (t.building) batiments.push({ geometry, properties: { cleabs: id, etat_de_l_objet: "En service", hauteur: hauteurMur(t, geometry), usage_1: /^(industrial|warehouse|retail|commercial|supermarket)$/.test(t.building) ? "Industriel" : "", nature: t.building === "church" || t.building === "chapel" ? "Église" : "" } });
    else if (t.natural === "water") eaux.push({ geometry, properties: { cleabs: id, persistance: t.intermittent === "yes" ? "Intermittent" : "Permanent", position_par_rapport_au_sol: "0" } });
    else if (t.natural === "wood" || t.landuse === "forest" || t.natural === "scrub") vegetation.push({ geometry, properties: { cleabs: id, nature: t.natural === "scrub" ? "Lande" : "Bois" } });
  }
  return { batiments, eaux, vegetation, habitations };
}
