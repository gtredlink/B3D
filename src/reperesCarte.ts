// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Repères des lieux sur la grande carte : disposés sans se recouvrir à tous les zooms, filtrables par calque.
 * Priorité : garages BD (toujours entiers), concessions (regroupées tant qu'elles se touchent), puis le reste, réduit à un point quand la place manque.
 */
import type { Station } from "./stations.ts";
import type { Carte } from "./carte/types.ts";
import { enseigneDe, estTuning, meilleureRemise, operationAd } from "./enseignes.ts";
import { dessinerPicto, GENRES, type GenreLieu } from "./lieux.ts";
import { type Borne, dessinerEclair, RESEAUX } from "./recharge.ts";

export type Calque = "ad" | "concessions" | "tuning" | "occasions" | "garages" | "stations" | "bornes" | "relais" | "taxi" | "maisons";
export const CALQUES: Record<Calque, { nom: string; teinte: string }> = {
  ad: { nom: "Garages BD", teinte: "#d9000d" },
  concessions: { nom: "Concessions", teinte: "#6a3fb5" },
  tuning: { nom: "Préparateurs", teinte: "#23212e" },
  occasions: { nom: "Occasions à bas prix", teinte: "#a8641c" },
  garages: { nom: "Autres garages", teinte: "#245ca0" },
  stations: { nom: "Stations", teinte: "#4fbf67" },
  bornes: { nom: "Bornes de recharge", teinte: "#0f8f86" },
  relais: { nom: "Relais colis", teinte: "#27b3c9" },
  taxi: { nom: "Lieux de taxi", teinte: "#c98a1b" },
  maisons: { nom: "Maisons", teinte: "#b8433a" },
};
/** Maisons à montrer, selon la partie ; vide au bac à sable. Rempli par `main.ts`. */
export const maisonsCarte: { liste: () => Cible[] } = { liste: () => [] };
export const calquesVisibles: Record<Calque, boolean> = { ad: true, concessions: true, tuning: true, occasions: true, garages: true, stations: true, bornes: true, relais: true, taxi: true, maisons: true };

export interface Cible { /** Station : carburants vendus. */ station?: Station; x: number; z: number; nom: string; cap?: number; genre?: "voiture" | "moto"; lieu?: GenreLieu; /** Opération en cours dans ce garage BD. */ promo?: boolean; /** Maison du joueur. */ mienne?: boolean; borne?: Borne }
export interface RepereCarte {
  calque: Calque;
  /** Centre affiché et position vraie, en pixels de toile. */
  x: number; y: number; vx: number; vy: number;
  /** Demi-côté. */
  r: number;
  /** Réduit à un point : quelque chose de plus important occupe la place. */
  point: boolean;
  cibles: Cible[];
}
export interface VueReperes { X: (x: number) => number; Y: (z: number) => number; W: number; H: number; zoom: number; dpr: number }

/** Lieux de chaque calque. */
export function ciblesDe(carte: Pick<Carte, "garages" | "stations" | "bornes" | "relais" | "lieux" | "concessions" | "parcs">): Record<Calque, Cible[]> {
  return {
    ad: carte.garages.filter((g) => enseigneDe(g) === "ad").map((g) => { const o = operationAd(Date.now(), g.id), k = o ? 1 - meilleureRemise(o.promo) : 1; return { x: g.x, z: g.z, nom: k < 1 ? `${g.nom} (−${Math.round((1 - k) * 100)} %)` : g.nom, cap: g.cap, genre: "voiture" as const, promo: o !== null }; }),
    concessions: (carte.concessions ?? []).map((c) => ({ x: c.x, z: c.z, nom: c.nom, cap: c.cap, genre: c.genre })),
    tuning: carte.garages.filter(estTuning).map((g) => ({ x: g.x, z: g.z, nom: g.nom, cap: g.cap })),
    occasions: (carte.parcs ?? []).map((c) => ({ x: c.x, z: c.z, nom: c.nom, cap: c.cap, genre: c.genre })),
    garages: carte.garages.filter((g) => enseigneDe(g) !== "ad" && !estTuning(g)).map((g) => ({ x: g.x, z: g.z, nom: g.nom, cap: g.cap, genre: enseigneDe(g) === "moto" ? "moto" as const : "voiture" as const })),
    stations: carte.stations.map((s) => ({ x: s.x, z: s.z, nom: s.nom, cap: s.cap, station: s })), bornes: (carte.bornes ?? []).map((b) => ({ x: b.x, z: b.z, nom: b.nom, cap: b.cap, borne: b })), relais: [...carte.relais],
    taxi: carte.lieux.map((l) => ({ x: l.x, z: l.z, nom: l.nom, cap: l.cap, lieu: l.genre })),
    maisons: maisonsCarte.liste(),
  };
}

/** Écarte les repères mobiles qui se touchent ; les fixes ne bougent pas. */
function ecarter(mobiles: RepereCarte[], fixes: readonly RepereCarte[], marge: number) {
  for (let tour = 0; tour < 240; tour++) {
    let calme = true;
    mobiles.forEach((a, i) => {
      for (const [b, libre] of [...mobiles.slice(i + 1).map((b) => [b, true] as const), ...fixes.map((b) => [b, false] as const)]) {
        let dx = b.x - a.x, dy = b.y - a.y; const min = a.r + b.r + marge, d = Math.hypot(dx, dy);
        if (d >= min - 0.05) continue;
        calme = false;
        if (d < 0.01) { dx = Math.cos(i * 2.4); dy = Math.sin(i * 2.4); } else { dx /= d; dy /= d; }
        const e = min - d, part = libre ? 0.5 : 1;
        a.x -= dx * e * part; a.y -= dy * e * part;
        if (libre) { b.x += dx * e * 0.5; b.y += dy * e * 0.5; }
      }
    });
    if (calme) return;
  }
}

export function disposer(cibles: Record<Calque, Cible[]>, v: VueReperes, visibles: Record<Calque, boolean> = calquesVisibles): RepereCarte[] {
  const u = v.dpr * Math.min(1, Math.max(0.78, Math.min(v.W, v.H) / v.dpr / 620)) * Math.min(1.15, 0.94 + v.zoom * 0.06);
  const poser = (calque: Calque, r: number) => visibles[calque] ? cibles[calque].map((c): RepereCarte => { const x = v.X(c.x), y = v.Y(c.z); return { calque, x, y, vx: x, vy: y, r: r * u, point: false, cibles: [c] }; }) : [];
  // Lieux de même sorte qui se touchent : un seul repère, avec leur nombre. Vue de loin, la carte reste lisible.
  const grouper = (l: RepereCarte[], ecart: number, r: number) => {
    const groupes: RepereCarte[] = [];
    for (const c of l) {
      const g = groupes.find((q) => Math.hypot(q.vx - c.vx, q.vy - c.vy) < ecart * u);
      if (!g) { groupes.push(c); continue; }
      const n = g.cibles.length; g.vx = g.x = (g.vx * n + c.vx) / (n + 1); g.vy = g.y = (g.vy * n + c.vy) / (n + 1); g.r = r * u; g.cibles.push(...c.cibles);
    }
    return groupes;
  };
  // Chez le joueur : toujours visible, plus grand vu de loin, jamais réduit à un point.
  const chezSoi = poser("maisons", Math.min(13, Math.max(9, 14.5 - v.zoom * 1.4))).filter((m) => m.cibles[0].mienne);
  const ad = grouper(poser("ad", 8.5), v.zoom < 2.2 ? 34 : v.zoom < 3.4 ? 19 : 0, 9.5); ecarter(ad, [], 1.5 * u);
  const groupes = grouper(poser("concessions", 8), 19, 9.5);
  const poses = [...chezSoi, ...ad, ...groupes]; ecarter(poses, [], 1.5 * u);
  for (const [calque, r] of [["maisons", 8.4], ["tuning", 7.6], ["occasions", 7.2], ["garages", 6.8], ["stations", 6.2], ["bornes", 6], ["taxi", 6.2], ["relais", 5.6]] as const) for (const m of poser(calque, r)) {
    if (m.cibles[0].mienne) continue;
    if (poses.some((p) => !p.point && Math.hypot(p.x - m.x, p.y - m.y) < p.r + m.r)) { m.point = true; m.r = 2.6 * u; }
    poses.push(m);
  }
  return poses;
}

const AUTO = "M3 15.500l1.200-4.200L6.800 6.500h9l4 4.700 2.700 1V17h-2.300a2.600 2.600 0 0 1-5.100 0H9.300a2.600 2.600 0 0 1-5.100 0H3zM8 8.300L6.600 11H11V8.300zM12.600 8.300V11h4.600l-2.300-2.700z";
const MOTO = "M5.500 11.500a4 4 0 1 0 3.900 5h3.100l3-4.300.8 1.200a4 4 0 1 0 1.900-1.800L15.500 6H12v1.800h2.400l1 1.700H11L8.500 8H4v1.800h3.800l1.500 1zM5.500 13.500a2 2 0 1 1-.01 0zM18.500 13.500a2 2 0 1 1-.01 0z";
const traces = new Map<string, Path2D>();
function silhouette(c: CanvasRenderingContext2D, d: string, x: number, y: number, t: number) {
  if (typeof Path2D === "undefined") return;
  let p = traces.get(d); if (!p) traces.set(d, (p = new Path2D(d)));
  c.save(); c.translate(x - t / 2, y - t / 2); c.scale(t / 24, t / 24); c.fill(p, "evenodd"); c.restore();
}
const arrondi = (c: CanvasRenderingContext2D, x: number, y: number, r: number, coin: number) => { c.beginPath(); c.roundRect(x - r, y - r, 2 * r, 2 * r, coin); };

const POLICE_CARTE = "system-ui, sans-serif";
/** Noms des lieux d'un repère, cinq au plus. */
const nomsDe = (m: RepereCarte) => { const l = m.cibles.map((q) => q.nom); return l.length > 6 ? [...l.slice(0, 5), `+ ${l.length - 5}`] : l; };
/** Dessine les repères, les moins importants d'abord, puis les noms là où il reste de la place. `survol` : repère sous le pointeur. */
export function dessinerReperes(c: CanvasRenderingContext2D, l: readonly RepereCarte[], v: VueReperes, survol: RepereCarte | null = null) {
  const { dpr, zoom } = v, vus = l.filter((m) => m.x > -30 * dpr && m.y > -30 * dpr && m.x < v.W + 30 * dpr && m.y < v.H + 30 * dpr);
  c.save(); c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.setLineDash([]);
  for (const m of [...vus].reverse()) {
    const { x, y, r } = m, k = r / 8, teinte = m.calque === "taxi" ? `#${GENRES[m.cibles[0].lieu!].teinte.toString(16).padStart(6, "0")}` : CALQUES[m.calque].teinte;
    if (m.point) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = teinte; c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 0.8 * dpr; c.stroke(); continue; }
    // Repère déplacé pour rester lisible : un trait le relie à sa vraie position.
    if (Math.hypot(x - m.vx, y - m.vy) > 4 * dpr) { c.beginPath(); c.moveTo(m.vx, m.vy); c.lineTo(x, y); c.strokeStyle = teinte; c.lineWidth = 1.6 * dpr; c.stroke(); c.beginPath(); c.arc(m.vx, m.vy, 2 * dpr, 0, Math.PI * 2); c.fillStyle = teinte; c.fill(); }
    c.fillStyle = teinte; c.strokeStyle = "#fff"; c.lineWidth = 1.5 * k;
    if (m.calque === "ad") {
      arrondi(c, x, y, r, r * 0.35); c.fill(); c.lineWidth = r * 0.17; c.stroke();
      c.fillStyle = "#fff"; c.font = `italic 900 ${r * 1.18}px ${POLICE_CARTE}`; c.fillText("BD", x - r * 0.04, y + r * 0.08);
      // Pastille jaune : un garage du groupe a une opération en cours.
      if (m.cibles.some((q) => q.promo)) { const bx = x - r * 1.02, by = y - r * 0.98; c.beginPath(); c.arc(bx, by, r * 0.66, 0, Math.PI * 2); c.fillStyle = "#ffd21f"; c.fill(); c.lineWidth = r * 0.13; c.stroke(); c.fillStyle = "#1a1c20"; c.font = `800 ${r * 0.9}px ${POLICE_CARTE}`; c.fillText("%", bx, by + r * 0.05); }
      if (m.cibles.length > 1) { const bx = x + r * 1.02, by = y - r * 0.98; c.beginPath(); c.arc(bx, by, r * 0.72, 0, Math.PI * 2); c.fillStyle = "#121620"; c.fill(); c.lineWidth = r * 0.13; c.stroke(); c.fillStyle = "#fff"; c.font = `800 ${r * 0.95}px ${POLICE_CARTE}`; c.fillText(String(m.cibles.length), bx, by + r * 0.05); }
    } else if (m.calque === "concessions") {
      // Hexagone : aucun autre repère n'a cette forme.
      c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(x + Math.cos((i * Math.PI) / 3) * r * 1.14, y + Math.sin((i * Math.PI) / 3) * r * 1.14); c.closePath(); c.fill(); c.lineWidth = r * 0.16; c.stroke(); c.fillStyle = "#fff";
      if (m.cibles.length > 1) { c.font = `800 ${r * 1.25}px ${POLICE_CARTE}`; c.fillText(String(m.cibles.length), x, y + r * 0.07); } else silhouette(c, m.cibles[0].genre === "moto" ? MOTO : AUTO, x, y, r * 1.5);
    } else if (m.calque === "tuning") {
      // Losange : la préparation se repère entre les carrés des garages et les hexagones des concessions.
      const R = r * 1.3; c.beginPath(); c.moveTo(x, y - R); c.lineTo(x + R, y); c.lineTo(x, y + R); c.lineTo(x - R, y); c.closePath(); c.fill(); c.strokeStyle = "#b6ff3a"; c.lineWidth = r * 0.2; c.stroke();
      c.fillStyle = "#b6ff3a"; c.font = `900 ${r * 1.2}px ${POLICE_CARTE}`; c.fillText("T", x, y + r * 0.06);
    } else if (m.calque === "occasions") {
      // Étiquette de prix, coin percé.
      const R = r * 1.12; c.beginPath(); c.moveTo(x - R * 1.15, y); c.lineTo(x - R * 0.45, y - R * 0.85); c.lineTo(x + R, y - R * 0.85); c.lineTo(x + R, y + R * 0.85); c.lineTo(x - R * 0.45, y + R * 0.85); c.closePath(); c.fill(); c.lineWidth = r * 0.17; c.stroke();
      c.fillStyle = "#fff"; c.beginPath(); c.arc(x - R * 0.62, y, r * 0.15, 0, Math.PI * 2); c.fill(); c.font = `800 ${r * 1.2}px ${POLICE_CARTE}`; c.fillText("€", x + r * 0.24, y + r * 0.07);
    } else if (m.calque === "garages") {
      arrondi(c, x, y, r, r * 0.35); c.fill(); c.strokeStyle = m.cibles[0].genre === "moto" ? "#ff9a3c" : "#cfe0f2"; c.lineWidth = r * 0.2; c.stroke();
      c.fillStyle = "#fff"; if (m.cibles[0].genre === "moto") silhouette(c, MOTO, x, y, r * 1.6); else { c.font = `800 ${r * 1.25}px ${POLICE_CARTE}`; c.fillText("G", x, y + r * 0.06); }
    } else if (m.calque === "maisons") {
      // Petite maison ; celle du joueur, plus grande, est dorée sur un disque sombre.
      if (m.cibles[0].mienne) { c.beginPath(); c.arc(x, y - r * 0.05, r * 1.75, 0, Math.PI * 2); c.fillStyle = "#1a2233"; c.fill(); c.strokeStyle = "#ffc93c"; c.lineWidth = r * 0.24; c.stroke(); c.fillStyle = "#ffb400"; c.strokeStyle = "#fff"; }
      c.beginPath(); c.moveTo(x, y - r * 1.25); c.lineTo(x + r * 1.2, y - r * 0.1); c.lineTo(x + r * 0.85, y - r * 0.1); c.lineTo(x + r * 0.85, y + r); c.lineTo(x - r * 0.85, y + r); c.lineTo(x - r * 0.85, y - r * 0.1); c.lineTo(x - r * 1.2, y - r * 0.1); c.closePath(); c.fill(); c.lineWidth = r * 0.17; c.stroke();
      c.fillStyle = "#fff"; c.fillRect(x - r * 0.22, y + r * 0.2, r * 0.44, r * 0.8);
    } else if (m.calque === "bornes") {
      // Éclair blanc ; réseau de constructeur cerclé de sa couleur.
      const R = m.cibles[0].borne!.reseau; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.strokeStyle = R === "marque" ? `#${RESEAUX.marque.couleur.toString(16).padStart(6, "0")}` : "#d6fff6"; c.lineWidth = r * 0.3; c.stroke(); c.fillStyle = "#fff"; dessinerEclair(c, x, y, r / 9.5);
    } else if (m.calque === "taxi") {
      arrondi(c, x, y, r, r * 0.3); c.fill(); c.lineWidth = r * 0.18; c.stroke(); c.fillStyle = "#fff"; dessinerPicto(c, m.cibles[0].lieu!, x, y, r * 1.55);
    } else {
      const relais = m.calque === "relais"; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = relais ? "#143846" : teinte; c.fill(); c.strokeStyle = relais ? "#38d6ff" : "#0e2014"; c.lineWidth = r * 0.28; c.stroke();
      c.fillStyle = relais ? "#38d6ff" : "#0e2014"; c.font = `700 ${r * 1.4}px ${POLICE_CARTE}`; c.fillText(relais ? "R" : "E", x, y + r * 0.08);
    }
  }
  // Noms, une ligne par lieu : concessions dès qu'on agrandit un peu, puis garages, puis le reste.
  const pris: [number, number, number, number][] = vus.filter((m) => !m.point).map((m) => [m.x - m.r, m.y - m.r, m.x + m.r, m.y + m.r]), h = 13.5 * dpr;
  const entiers = vus.filter((m) => !m.point), libre = (a: number, b: number, e: number, f: number, sauf: RepereCarte) => a > 0 && e < v.W && b > 0 && f < v.H && pris.every((q, i) => entiers[i] === sauf || q[0] > e || q[2] < a || q[1] > f || q[3] < b);
  const SEUIL: Record<Calque, number> = { concessions: 2.6, ad: 3.4, tuning: 3, occasions: 3, garages: 4.5, stations: 6, bornes: 6, taxi: 6, relais: 6, maisons: 3 };
  c.font = `600 ${11 * dpr}px ${POLICE_CARTE}`;
  for (const m of vus) {
    if (m === survol || m.point || (zoom < SEUIL[m.calque] && !m.cibles[0].mienne)) continue;
    const noms = nomsDe(m), l2 = Math.max(...noms.map((n) => c.measureText(n).width)) / 2 + 2 * dpr, H = h * noms.length;
    const place = ([[0, m.r + 2 * dpr + H / 2], [0, -m.r - 2 * dpr - H / 2], [m.r + 3 * dpr + l2, 0], [-m.r - 3 * dpr - l2, 0]] as const).map(([dx, dy]) => [m.x + dx, m.y + dy] as const).find(([x, y]) => libre(x - l2, y - H / 2, x + l2, y + H / 2, m));
    if (!place) continue;
    pris.push([place[0] - l2, place[1] - H / 2, place[0] + l2, place[1] + H / 2]);
    noms.forEach((n, i) => { const y = place[1] + (i - (noms.length - 1) / 2) * h; c.lineWidth = 3 * dpr; c.strokeStyle = "rgba(18,22,32,0.88)"; c.strokeText(n, place[0], y); c.fillStyle = "#fff"; c.fillText(n, place[0], y); });
  }
  if (survol) {
    c.font = `600 ${12.5 * dpr}px ${POLICE_CARTE}`;
    const noms = nomsDe(survol), pas = 17 * dpr, l2 = Math.max(...noms.map((n) => c.measureText(n).width)) / 2 + 9 * dpr, H = pas * noms.length + 8 * dpr;
    const x = Math.min(v.W - l2 - 3 * dpr, Math.max(l2 + 3 * dpr, survol.x)), haut = survol.y - survol.r - H - 5 * dpr, y0 = haut > 2 ? haut : survol.y + survol.r + 5 * dpr;
    c.beginPath(); c.roundRect(x - l2, y0, l2 * 2, H, 7 * dpr); c.fillStyle = "rgba(16,21,32,0.95)"; c.fill(); c.strokeStyle = CALQUES[survol.calque].teinte; c.lineWidth = 1.6 * dpr; c.stroke();
    c.fillStyle = "#fff"; noms.forEach((n, i) => c.fillText(n, x, y0 + 4 * dpr + pas * (i + 0.5)));
  }
  c.restore();
}
