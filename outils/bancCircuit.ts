// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Banc des circuits, tout autour du tour : sol dessiné contre sol roulant (trous, véhicule enfoncé ou flottant),
 * matière dessinée contre matière sous les roues (enrobé, herbe, gravier), glissières qui barrent la piste, arbres trop près.
 * `node outils/bancCircuit.ts [reel-eifel|reel-vermandois|reel-tardenois] [pas le long du tour, m]`.
 */
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { reculRails } from "../src/carte/circuit.ts";
import { construireCarteMonde } from "../src/carte/mondeProcedural.ts";
import { MONDES_REELS, telechargerCarteReelle } from "../src/carte/mondeReel.ts";
import type { Carte, DonneesMonde } from "../src/carte/types.ts";
import { pageFictive } from "./solVisible.ts";

export type Matiere = "dur" | "gravier" | "herbe";
export interface Defaut { type: "trou" | "enfonce" | "flotte" | "matiere" | "rail" | "arbre"; s: number; d: number; x: number; z: number; v: number; info: string }

type Tri = { p: number[]; m: Matiere };
const CASE = 4;
const lin = (h: number) => new THREE.Color(h);
const DURS = [0xc8352c, 0xf1efe8, 0x53575e, 0x565a60, 0x4f86a8, 0xf4f3ee, 0x15171b, 0xe9e8e2, 0x8b8e92, 0xa39d92, 0xd9d8d2].map(lin), GRAVIERS = [0xb3a27f, 0xdccdab, 0xd2cfc4].map(lin);
const matiereCouleur = (r: number, g: number, b: number): Matiere => {
  const pres = (c: THREE.Color, tol = 0.02) => Math.abs(c.r - r) + Math.abs(c.g - g) + Math.abs(c.b - b) < tol;
  return DURS.some((c) => pres(c)) ? "dur" : GRAVIERS.some((c) => pres(c, 0.09)) ? "gravier" : "herbe";
};

export async function ouvrirCircuit(id: string): Promise<{ donnees: DonneesMonde; carte: Carte }> {
  const donnees = await telechargerCarteReelle(MONDES_REELS.find((m) => m.id === id)!.id.replace("reel-", "public/cartes/"), async (f) => JSON.parse(readFileSync(f, "utf8")));
  return { donnees, carte: construireCarteMonde(donnees) };
}

/** Faces à peu près horizontales de tout le décor proche de la piste, rangées par cases de 4 m. */
export async function solCircuit(donnees: DonneesMonde, carte: Carte) {
  pageFictive();
  const { DecorProcedural, TAILLE_CHUNK } = await import("../src/carte/renduMonde.ts"), decor = new DecorProcedural(donnees, carte);
  const q = decor as unknown as { creerChunk(cx: number, cz: number): Generator<unknown, { groupe: THREE.Group }>; matTerrain: THREE.Material; matTalus: THREE.Material; circuit: { groupe: THREE.Group } };
  const P = donnees.reel!.circuit.points, cases = new Map<number, Tri[]>(), cle = (u: number, v: number) => (u + 8192) * 16384 + v + 8192;
  const utiles = new Set<number>();
  for (const p of P) for (let u = Math.floor((p.x - 24) / CASE); u <= Math.floor((p.x + 24) / CASE); u++) for (let v = Math.floor((p.z - 24) / CASE); v <= Math.floor((p.z + 24) / CASE); v++) utiles.add(cle(u, v));
  const ranger = (g: THREE.Object3D, terrain: boolean) => g.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh || (o as THREE.InstancedMesh).isInstancedMesh) return;
    const mat = m.material as THREE.MeshStandardMaterial; if (mat.transparent || (terrain && mat !== q.matTerrain && mat !== q.matTalus)) return;
    const pos = m.geometry.getAttribute("position").array, col = m.geometry.getAttribute("color")?.array, ix = m.geometry.getIndex()?.array, n = ix ? ix.length : pos.length / 3;
    for (let i = 0; i < n; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => (ix ? ix[i + k] : i + k));
      const t = [pos[a * 3], pos[a * 3 + 1], pos[a * 3 + 2], pos[b * 3], pos[b * 3 + 1], pos[b * 3 + 2], pos[c * 3], pos[c * 3 + 1], pos[c * 3 + 2]];
      const ux = t[3] - t[0], uy = t[4] - t[1], uz = t[5] - t[2], vx = t[6] - t[0], vy = t[7] - t[1], vz = t[8] - t[2], ny = uz * vx - ux * vz, l = Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx);
      if (!(Math.abs(ny) > 0.6 * l)) continue;
      const matiere: Matiere = terrain ? "herbe" : mat.map ? "dur" : col ? matiereCouleur(col[a * 3], col[a * 3 + 1], col[a * 3 + 2]) : "dur";
      const tri = { p: t, m: matiere };
      for (let u = Math.floor(Math.min(t[0], t[3], t[6]) / CASE); u <= Math.floor(Math.max(t[0], t[3], t[6]) / CASE); u++) for (let v = Math.floor(Math.min(t[2], t[5], t[8]) / CASE); v <= Math.floor(Math.max(t[2], t[5], t[8]) / CASE); v++) {
        const k = cle(u, v); if (!utiles.has(k)) continue; const liste = cases.get(k); if (liste) liste.push(tri); else cases.set(k, [tri]);
      }
    }
  });
  ranger(q.circuit.groupe, false);
  const faits = new Set<string>();
  for (const p of P) for (const dx of [-24, 24]) for (const dz of [-24, 24]) {
    const u = Math.floor((p.x + dx) / TAILLE_CHUNK), v = Math.floor((p.z + dz) / TAILLE_CHUNK); if (faits.has(`${u},${v}`)) continue; faits.add(`${u},${v}`);
    const g = q.creerChunk(u, v); let e = g.next(); while (!e.done) e = g.next(); ranger(e.value.groupe, true);
  }
  /** Surface dessinée la plus haute à la verticale d'un point, sous `plafond`. À hauteur égale, ce qui est posé sur l'herbe l'emporte. */
  return (x: number, z: number, plafond: number): { y: number; m: Matiere } | null => {
    let y = -Infinity, m: Matiere = "herbe";
    for (const { p: t, m: mt } of cases.get(cle(Math.floor(x / CASE), Math.floor(z / CASE))) ?? []) {
      const D = (t[3] - t[0]) * (t[8] - t[2]) - (t[6] - t[0]) * (t[5] - t[2]); if (Math.abs(D) < 1e-9) continue;
      const u = ((x - t[0]) * (t[8] - t[2]) - (t[6] - t[0]) * (z - t[2])) / D, v = ((t[3] - t[0]) * (z - t[2]) - (x - t[0]) * (t[5] - t[2])) / D;
      if (u < -1e-5 || v < -1e-5 || u + v > 1 + 1e-5) continue;
      const h = t[1] + u * (t[4] - t[1]) + v * (t[7] - t[1]);
      if (h < plafond && h > y) { y = h; m = mt; }
    }
    return y > -Infinity ? { y, m } : null;
  };
}

export async function mesurerCircuit(donnees: DonneesMonde, carte: Carte, pasS = 2, pasD = 0.5): Promise<Defaut[]> {
  const sol = await solCircuit(donnees, carte), c = donnees.reel!.circuit, P = c.points, n = P.length, R = [reculRails(c, -1), reculRails(c, 1)], out: Defaut[] = [];
  const k = Math.max(1, Math.round(pasS / c.pas));
  for (let i = 0; i < n; i += k) {
    const p = P[i];
    for (const cote of [-1, 1]) for (let a = cote > 0 ? 0 : pasD; a <= c.demi[i] + R[cote > 0 ? 1 : 0][i] - 0.2; a += pasD) {
      // Décalé de quelques centimètres : pile sur une rangée de sommets, l'arrondi des mailles laisse une fente.
      const d = (Math.abs(a - c.demi[i]) < 0.05 ? c.demi[i] + 0.06 : a) * cote, x = p.x - p.tz * d + p.tx * 0.13, z = p.z + p.tx * d + p.tz * 0.13, sr = carte.lireSol(x, z), h = sr.hauteur, note = (type: Defaut["type"], v: number, info: string) => out.push({ type, s: p.s, d, x, z, v, info });
      const vu = sol(x, z, h + 0.6);
      if (!vu) { note("trou", 0, "aucun sol dessiné"); continue; }
      const e = vu.y - h; if (e > 0.09) note("enfonce", e, vu.m); else if (e < -0.14) note("flotte", -e, vu.m);
      const roule: Matiere = sr.profond || sr.roulement === 0.11 ? "gravier" : sr.roulement <= 0.022 ? "dur" : "herbe";
      // Une marge de 40 cm autour d'une limite : les deux maillages ne se coupent pas au même endroit.
      if (vu.m !== roule && [[0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]].every(([dx, dz]) => sol(x + dx, z + dz, h + 0.6)?.m !== roule)) note("matiere", 0, `roule ${roule}, dessiné ${vu.m}`);
    }
  }
  // Glissières : aucune à moins d'un mètre d'une chaussée.
  for (const g of carte.decor?.glissieres ?? []) for (const t of [0, 0.5, 1]) {
    const x = g.x1 + (g.x2 - g.x1) * t, z = g.z1 + (g.z2 - g.z1) * t, b = carte.bordRoute!(x, z);
    if (b < 1) out.push({ type: "rail", s: -1, d: 0, x, z, v: b, info: "glissière au ras de la chaussée" });
  }
  for (const a of donnees.arbres ?? []) { const b = carte.bordRoute!(a.x, a.z); if (b < 2.5) out.push({ type: "arbre", s: -1, d: 0, x: a.x, z: a.z, v: b, info: "arbre près de la chaussée" }); }
  return out;
}

/** Défauts voisins regroupés : type, étendue le long du tour et pire valeur. */
export function grouper(l: readonly Defaut[]) {
  const g: { type: string; info: string; s0: number; s1: number; d0: number; d1: number; nb: number; max: number; x: number; z: number }[] = [];
  for (const q of l) {
    const h = g.find((e) => e.type === q.type && e.info === q.info && Math.sign(e.d0) === Math.sign(q.d || 1e-9) && (q.s < 0 ? Math.hypot(e.x - q.x, e.z - q.z) < 20 : q.s - e.s1 < 15 && q.s >= e.s0));
    if (h) { h.nb++; h.s1 = Math.max(h.s1, q.s); h.d0 = Math.min(h.d0, q.d); h.d1 = Math.max(h.d1, q.d); if (Math.abs(q.v) > Math.abs(h.max)) h.max = q.v; }
    else g.push({ type: q.type, info: q.info, s0: q.s, s1: q.s, d0: q.d || 1e-9, d1: q.d || 1e-9, nb: 1, max: q.v, x: q.x, z: q.z });
  }
  return g.sort((a, b) => b.nb - a.nb);
}

if (process.argv[1]?.endsWith("bancCircuit.ts")) {
  const [id = "reel-vermandois", pas = "2"] = process.argv.slice(2), { donnees, carte } = await ouvrirCircuit(id), l = await mesurerCircuit(donnees, carte, Number(pas));
  const total: Record<string, number> = {}; for (const q of l) total[q.type] = (total[q.type] ?? 0) + 1;
  console.log(id, JSON.stringify(total));
  for (const e of grouper(l).slice(0, 45)) console.log(`${e.type.padEnd(8)} ×${e.nb} s ${e.s0.toFixed(0)}-${e.s1.toFixed(0)} d ${e.d0.toFixed(1)}..${e.d1.toFixed(1)} max ${e.max.toFixed(2)} @${e.x.toFixed(0)},${e.z.toFixed(0)} ${e.info}`);
}
