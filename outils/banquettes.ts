// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Banquette arrière, voiture par voiture : mesurée sur les triangles réels de l'habitacle et de la caisse, pas sur les cotes du dessin.
 *   node outils/banquettes.ts [id…]     (sans identifiant : tout le parc, tableau complet)
 * Règles : elle va d'une garniture à l'autre (ou d'une coquille de roue à l'autre), ne traverse ni la tôle, ni le vitrage, ni les coquilles,
 * et laisse une assise, une garde au toit et une place aux jambes plausibles. Partagé avec `outils/vehicules.ts` et les tests.
 */
import * as THREE from "three";
import { assembler, geometries } from "../src/autoCaisse.ts";
import { habitacle } from "../src/autoHabitacle.ts";
import { type FicheVoiture, VOITURES } from "../src/voitures.ts";

export interface MesureBanquette {
  /** Largeurs hors tout, m. */
  assise: number; dossier: number;
  /** Plus grand jour entre le bord et la garniture ou la coquille voisine ; plus grand écart entre le haut du dossier et la tôle, m. */
  jour: number; tole: number; ou: string;
  /** Plus grande sortie hors de la caisse ou du vitrage, plus grande entrée dans une coquille de roue, dans une garniture de côté, m. */
  hors: number; roue: number; perce: number;
  /** Dessus de l'assise au plancher, toit au-dessus de l'assise, dossier au dos du siège avant, m. */
  hauteur: number; toit: number; jambes: number;
}
/** Nombre de places retenu par le jeu quand la fiche ne le dit pas. */
export const placesDe = (f: FicheVoiture) => (f.passagers !== undefined ? f.passagers + 1 : ["supercar", "gt3rs", "cabriolet"].includes(f.visuel.carrosserie) ? 2 : 5);

/** Mesure la banquette d'une voiture ; null si elle n'en a pas. */
export function mesurerBanquette(f: FicheVoiture): MesureBanquette | null {
  const v = f.visuel, ca = assembler({ id: f.id, carrosserie: v.carrosserie, signature: v.signature, L: f.longueur, l: f.largeur, h: v.hauteur, emp: f.empattement, r: f.rayonRoue, electrique: f.electrique }, v.couleur, 1, { bandes: v.bandes, aileron: v.aileron, taxi: v.taxi });
  if (ca.secours) return null;
  const h = habitacle(ca, { places: placesDe(f), sport: false, ancien: v.carrosserie === "classique", electrique: Boolean(f.electrique), ecossais: false, meplat: false, fin: 1 }), b = h.banquette;
  if (!b) return null;
  const { carene, c, t } = ca, tmp = new THREE.Vector3(), borne = (a: readonly number[], k: number) => { let lo = Infinity, hi = -Infinity; for (let i = k; i < a.length; i += 3) { lo = Math.min(lo, a[i]); hi = Math.max(hi, a[i]); } return [lo, hi]; };
  // Tout ce qui n'est pas la banquette : tôle, coquilles et habitacle.
  const siens = new Set<string>(), cle = (x: number, y: number, z: number) => `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`;
  for (const a of [b.assise, b.dossier]) for (let i = 0; i < a.length; i += 3) siens.add(cle(a[i], a[i + 1], a[i + 2]));
  const autres: THREE.Mesh[] = [], mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), coque = geometries(ca.so);
  for (const g of [coque.opaque, coque.verre, h.fixe]) if (g) autres.push(new THREE.Mesh(g, mat));
  const pos = h.fixe.getAttribute("position"), estSien = (q: THREE.Intersection) => q.object === autres[autres.length - 1] && Boolean(q.face) && [q.face!.a, q.face!.b, q.face!.c].every((i) => siens.has(cle(pos.getX(i), pos.getY(i), pos.getZ(i))));
  const rc = new THREE.Raycaster();
  let hors = -Infinity, roue = 0, jour = 0, tole = 0, perce = 0, ou = "";
  for (const a of [b.assise, b.dossier]) for (let t0 = 0; t0 < a.length; t0 += 9) for (const [u, w] of [[0, 0], [1, 0], [0, 1], [0.5, 0], [0, 0.5], [0.5, 0.5]]) {
    const p = (k: number) => a[t0 + k] * (1 - u - w) + a[t0 + 3 + k] * u + a[t0 + 6 + k] * w, x = Math.abs(p(0)), y = p(1), z = p(2);
    hors = Math.max(hors, x - (y <= carene.haut(z) ? carene.flanc(z, Math.max(y, t.garde + 0.1)) : carene.vitre(z, y)), y - carene.surDessus(z, Math.min(x, carene.demi(z) - 0.01), tmp).y);
    const d = Math.hypot(z - c.zEssAr, y - f.rayonRoue); if (x > ca.coquilleAr! && d < c.arche - 0.022) roue = Math.max(roue, Math.min(x - ca.coquilleAr!, c.arche - 0.022 - d));
  }
  // Jour latéral : on part du bord de chaque tranche, vers la portière.
  const sonde = (a: readonly number[], y: number, z: number, haut: boolean | null) => {
    // Le bord de la coquille est en marche d'escalier : on ne juge pas à moins de 9 cm de lui.
    if (Math.abs(Math.hypot(z - c.zEssAr, y - f.rayonRoue) - c.arche) < 0.09) return;
    rc.set(tmp.set(0, y, z), new THREE.Vector3(1, 0, 0)); rc.far = 1.5;
    const T = rc.intersectObject(autres[autres.length - 1], false).filter(estSien), bord = T.length ? T[T.length - 1].distance : 0; if (!bord) return;
    // Garniture percée : une autre surface juste en deçà du bord.
    rc.set(new THREE.Vector3(bord - 0.04, y, z), new THREE.Vector3(1, 0, 0)); rc.far = 0.04; const w = rc.intersectObjects(autres, false).find((i) => !estSien(i)); if (w) perce = Math.max(perce, 0.04 - w.distance); rc.far = 1.5;
    rc.set(new THREE.Vector3(bord + 0.0005, y, z), new THREE.Vector3(1, 0, 0)); const q = rc.intersectObjects(autres, false).find((i) => !estSien(i));
    const vitre = y > carene.haut(z) - 0.06, j = vitre ? Math.max(0, carene.vitre(z, y) - bord - 0.12) : q ? q.distance : 9; if (j > jour) { jour = j; ou = `${haut === null ? "assise" : "dossier"} y ${y.toFixed(2)} z ${z.toFixed(2)}`; }
    if (haut) tole = Math.max(tole, Math.min(carene.flanc(z, Math.min(y, carene.haut(z))), carene.vitre(z, y)) - bord);
  };
  const [ay0, ay1] = borne(b.assise, 1), [az0, az1] = borne(b.assise, 2), [dy0, dy1] = borne(b.dossier, 1), [dz0, dz1] = borne(b.dossier, 2);
  for (const k of [0.15, 0.4, 0.65, 0.85]) sonde(b.assise, (ay0 + ay1) / 2, az0 + (az1 - az0) * k, null);
  for (const k of [0.15, 0.35, 0.55, 0.75, 0.88]) sonde(b.dossier, dy0 + (dy1 - dy0) * k, dz0 + 0.065 + (dz1 - dz0 - 0.13) * k, k === 0.75);
  const za = (az0 + az1) / 2;
  return { assise: 2 * borne(b.assise, 0)[1], dossier: 2 * borne(b.dossier, 0)[1], jour, tole, ou, hors, roue, perce, hauteur: ay1 - t.garde - 0.09, toit: carene.surDessus(za, 0.3, tmp).y - ay1, jambes: dz0 - b.dosAvant };
}
/** Défauts en clair d'une banquette mesurée. */
export function anomaliesBanquette(f: FicheVoiture, m = mesurerBanquette(f)): string[] {
  const out: string[] = [], cm = (x: number) => `${(x * 100).toFixed(1)} cm`;
  if (!m) return out;
  if (m.hors > -0.02) out.push(`banquette : ${m.hors > 0 ? "traverse la caisse de" : "à moins de 2 cm de la tôle,"} ${cm(Math.abs(m.hors))}`);
  if (m.roue > 0.002) out.push(`banquette : entre de ${cm(m.roue)} dans un passage de roue`);
  if (m.perce > 0.008) out.push(`banquette : perce la garniture de ${cm(m.perce)}`);
  if (m.jour > 0.05) out.push(`banquette : ${m.jour > 1 ? "aucune garniture" : `${cm(m.jour)} de vide`} entre le bord et le côté (${m.ou})`);
  if (m.tole > 0.19) out.push(`banquette : haut du dossier à ${cm(m.tole)} de la tôle`);
  if (m.hauteur < 0.14 || m.hauteur > 0.62) out.push(`banquette : assise à ${cm(m.hauteur)} du plancher`);
  if (m.toit < 0.74) out.push(`banquette : ${cm(m.toit)} entre l'assise et le toit`);
  if (m.jambes < 0.33) out.push(`banquette : ${cm(m.jambes)} pour les jambes`);
  return out;
}
if (process.argv[1]?.endsWith("banquettes.ts")) {
  const ids = process.argv.slice(2), n = (x: number) => (x * 100).toFixed(0).padStart(4);
  console.log("cm".padEnd(16), "assise dossier  jour  tôle  hors  roue  haut. toit  jambes");
  for (const f of VOITURES.filter((q) => (ids.length ? ids.includes(q.id) : placesDe(q) > 2))) { const m = mesurerBanquette(f); console.log(f.id.padEnd(16), m ? [m.assise, m.dossier, m.jour, m.tole, m.hors, m.roue, m.hauteur, m.toit, m.jambes].map(n).join("  ") : "sans banquette", ...anomaliesBanquette(f, m).map((a) => `\n    ✖ ${a}`)); }
}
