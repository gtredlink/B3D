// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Usine à carrosseries : bâtir un véhicule prend de 100 à 700 ms, dix fois trop pour une image. Les géométries sont donc fabriquées dans un
 * second fil (`usineOuvrier.ts`) et reviennent par transfert, sans copie. Sans second fil (tests, navigateur ancien), tout est bâti sur place.
 */
import * as THREE from "three";
import { charte } from "./charte.ts";
import { deposerMoto, fabriquerMoto, motoPrete } from "./modeleMotoUsager.ts";
import { deposerSilhouette, silhouetteGaree, silhouettePrete } from "./modeleGares.ts";
import type { VehiculeGare } from "./gares.ts";
import { autoPrete, deposerAuto, fabriquerAuto } from "./modeleVoiture.ts";

/** `silhouette` : véhicule vu de loin ; `auto` : circulation et véhicules garés ; `expo` et `motoExpo` : un modèle d'exposition, à usage unique. */
export type Commande = { genre: "auto"; type: number; teinte: number } | { genre: "expo"; id: string } | { genre: "moto"; id: string; teinte: number } | { genre: "motoExpo"; id: string } | { genre: "silhouette"; v: VehiculeGare };
export const cleCommande = (c: Commande) => (c.genre === "auto" ? `auto:${c.type}:${c.teinte}` : c.genre === "moto" ? `moto:${c.id}:${c.teinte}` : c.genre === "silhouette" ? `silhouette:${c.v.fiche}:${c.v.type}:${c.v.teinte}:${c.v.sorte}` : `${c.genre}:${c.id}`);

// ===== Emballage : objets simples, tableaux, dictionnaires, matrices et géométries =====
type Colis = unknown;
/** Rend `o` transmissible d'un fil à l'autre ; les tampons à transférer sont ajoutés à `tampons`. */
export function emballer(o: unknown, tampons: Set<ArrayBuffer>, vus = new Map<unknown, number>()): Colis {
  if (o === null || typeof o !== "object") return typeof o === "function" ? undefined : o;
  if (ArrayBuffer.isView(o)) { tampons.add(o.buffer as ArrayBuffer); return o; }
  const deja = vus.get(o); if (deja !== undefined) return { $: "vu", n: deja };
  const n = vus.size; vus.set(o, n);
  if (o instanceof THREE.BufferGeometry) {
    if (!o.boundingSphere) o.computeBoundingSphere(); const s = o.boundingSphere!, at = (a: THREE.BufferAttribute) => emballer({ a: a.array, k: a.itemSize, z: a.normalized }, tampons, vus);
    const attributs: Record<string, Colis> = {}, attr = (nom: string, a: THREE.BufferAttribute) => { const d = vus.get(a); if (d !== undefined) attributs[nom] = { $: "vu", n: d }; else { const m = vus.size; vus.set(a, m); attributs[nom] = { $: "attr", n: m, v: { a: a.array, k: a.itemSize, z: a.normalized } }; tampons.add(a.array.buffer as ArrayBuffer); } };
    for (const [nom, a] of Object.entries(o.attributes)) attr(nom, a as THREE.BufferAttribute);
    return { $: "geo", n, attributs, index: o.index && at(o.index), groupes: o.groups, sphere: [s.center.x, s.center.y, s.center.z, s.radius], donnees: { ...o.userData } };
  }
  if (o instanceof THREE.Matrix4) return { $: "mat", n, e: [...o.elements] };
  if (o instanceof THREE.Vector3) return { $: "vec", n, e: o.toArray() };
  if (o instanceof Map) return { $: "map", n, l: [...o].map(([k, v]) => [k, emballer(v, tampons, vus)]) };
  if (o instanceof Set) return { $: "set", n, l: [...o] };
  if (Array.isArray(o)) return { $: "liste", n, l: o.map((v) => emballer(v, tampons, vus)) };
  return { $: "objet", n, v: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, emballer(v, tampons, vus)])) };
}
export function deballer(c: Colis, faits = new Map<number, unknown>()): unknown {
  if (c === null || typeof c !== "object" || ArrayBuffer.isView(c)) return c;
  const q = c as { $: string; n: number; v: Record<string, Colis>; l: Colis[]; e: number[] }, garder = <T>(o: T) => { faits.set(q.n, o); return o; };
  switch (q.$) {
    case "vu": return faits.get(q.n);
    case "attr": { const v = q.v as unknown as { a: THREE.TypedArray; k: number; z: boolean }; return garder(new THREE.BufferAttribute(v.a, v.k, v.z)); }
    case "geo": {
      const s = c as unknown as { attributs: Record<string, Colis>; index: Colis; groupes: { start: number; count: number; materialIndex?: number }[]; sphere: [number, number, number, number]; donnees: Record<string, unknown> }, g = garder(new THREE.BufferGeometry());
      for (const [nom, a] of Object.entries(s.attributs)) g.setAttribute(nom, deballer(a, faits) as THREE.BufferAttribute);
      const ix = deballer(s.index, faits) as { a: THREE.TypedArray; k: number } | null; if (ix) g.setIndex(new THREE.BufferAttribute(ix.a, ix.k));
      for (const p of s.groupes) g.addGroup(p.start, p.count, p.materialIndex); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(s.sphere[0], s.sphere[1], s.sphere[2]), s.sphere[3]); Object.assign(g.userData, s.donnees); return g;
    }
    case "mat": return garder(new THREE.Matrix4().fromArray(q.e));
    case "vec": return garder(new THREE.Vector3().fromArray(q.e));
    case "map": { const m = garder(new Map()); for (const [k, v] of q.l as [unknown, Colis][]) m.set(k, deballer(v, faits)); return m; }
    case "set": return garder(new Set(q.l));
    case "liste": { const l = garder([] as unknown[]); for (const v of q.l) l.push(deballer(v, faits)); return l; }
    default: { const o = garder({} as Record<string, unknown>); for (const [k, v] of Object.entries(q.v)) o[k] = deballer(v, faits); return o; }
  }
}

/** Fabrique une commande : dans le second fil, ou sur place. */
export const fabriquer = (c: Commande): unknown => (c.genre === "silhouette" ? silhouetteGaree(c.v).clone() : c.genre === "auto" ? fabriquerAuto(c.type, c.teinte) : c.genre === "expo" ? fabriquerAuto(0, 0, c.id) : fabriquerMoto(c.id, c.genre === "moto" ? c.teinte : 0));
const dejaFaite = (c: Commande) => (c.genre === "silhouette" ? silhouettePrete(c.v) : c.genre === "auto" ? autoPrete(c.type, c.teinte) : c.genre === "expo" ? autoPrete(0, 0, c.id) : motoPrete(c.id, c.genre === "moto" ? c.teinte : 0, c.genre === "motoExpo"));
const deposer = (c: Commande, o: unknown) => (c.genre === "silhouette" ? deposerSilhouette(c.v, o as THREE.BufferGeometry) : c.genre === "auto" ? deposerAuto(o, c.type, c.teinte) : c.genre === "expo" ? deposerAuto(o, 0, 0, c.id) : deposerMoto(o, c.id, c.genre === "moto" ? c.teinte : 0, c.genre === "motoExpo"));

// ===== Guichet =====
/** Envoie une commande au second fil ; `rendre` reçoit le colis, ou null en cas d'échec. */
export type Ouvrier = (c: Commande, rendre: (colis: unknown) => void) => void;
interface Attente { c: Commande; urgence: number; vue: number }
let ouvrier: Ouvrier | null = null, enCours: string | null = null, horloge = 0;
const file = new Map<string, Attente>(), surPlace = new Set<string>(), OUBLI = 600;
/** Une demande qu'on ne renouvelle plus (véhicule dépassé) quitte la file après une dizaine de secondes. */
function servir() {
  if (!ouvrier || enCours) return; let k: string | null = null, a: Attente | null = null;
  for (const [cle, q] of file) { if (q.urgence < 1e8 && horloge - q.vue > OUBLI) file.delete(cle); else if (!a || q.urgence < a.urgence) { a = q; k = cle; } }
  if (!a || !k) return; const cle = k, c = a.c; file.delete(cle); if (dejaFaite(c)) { servir(); return; }
  enCours = cle; ouvrier(c, (colis) => { enCours = null; if (colis === null) surPlace.add(cle); else if (!dejaFaite(c)) deposer(c, deballer(colis)); servir(); });
}
/**
 * Vrai si ce véhicule peut être posé tout de suite sans rien bâtir ; sinon sa fabrication est demandée, la plus petite `urgence` (une distance)
 * d'abord. À redemander à chaque image tant qu'on en a besoin. Sans second fil, toujours vrai : il sera bâti sur place.
 */
export function prete(c: Commande, urgence = 0): boolean {
  if (dejaFaite(c) || !ouvrier) return true; const cle = cleCommande(c); if (surPlace.has(cle)) return true;
  if (enCours !== cle) { const q = file.get(cle); if (q) { q.urgence = Math.min(urgence, q.urgence >= 1e8 ? Infinity : urgence); q.vue = horloge; } else file.set(cle, { c, urgence, vue: horloge }); servir(); }
  return false;
}
/** Commandes d'avance, faites quand rien ne presse. */
export function preparer(l: readonly Commande[]) { if (!ouvrier) return; l.forEach((c, i) => { const k = cleCommande(c); if (!file.has(k) && enCours !== k && !dejaFaite(c)) file.set(k, { c, urgence: 1e8 + i, vue: horloge }); }); servir(); }
/** À appeler une fois par image : compte le temps des demandes oubliées. Rend le numéro de l'image. */
export const battre = () => ++horloge;
export const enAttente = () => file.size + (enCours ? 1 : 0);
export function brancher(o: Ouvrier | null) { ouvrier = o; enCours = null; file.clear(); surPlace.clear(); }

/** Ouvre le second fil. S'il ne démarre pas ou tombe, le jeu bâtit sur place comme avant. */
export function ouvrirUsine() {
  if (ouvrier || typeof Worker === "undefined") return;
  try {
    const w = new Worker(new URL("./usineOuvrier.ts", import.meta.url), { type: "module" }); w.postMessage({ charte: charte() }); let rendre: ((c: unknown) => void) | null = null;
    // Fil tué sans prévenir (mémoire courte d'un téléphone) : sans réponse au bout d'un moment, on bâtit sur place.
    let garde: ReturnType<typeof setTimeout> | undefined; const tomber = () => { clearTimeout(garde); const r = rendre; rendre = null; ouvrier = null; file.clear(); w.terminate(); r?.(null); };
    w.onmessage = (e: MessageEvent<{ colis: unknown }>) => { clearTimeout(garde); const r = rendre; rendre = null; r?.(e.data.colis); };
    w.onerror = w.onmessageerror = tomber;
    brancher((c, r) => { rendre = r; clearTimeout(garde); garde = setTimeout(tomber, 20_000); w.postMessage(c); });
  } catch { ouvrier = null; }
}
