// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Ce que la région ajoute à l'image : ponts de la piste, murs et talus des routes qui passent dessous. Et le montage de la zone. */
import * as THREE from "three";
import type { Carte } from "../types.ts";
import { Faces } from "../renduCircuit.ts";
import { DecorProcedural } from "../renduMonde.ts";
import { ouvrirService, ZoneGlissante } from "../explo/zoneGlissante.ts";
import { origineDe } from "../explo/carteGlissante.ts";
import type { PlaceRegion, RegistreLieux } from "../explo/registreLieux.ts";
import { deplier, type ApercuRegion } from "./apercu.ts";
import { lireDossier, livree, serviceRegion, type Lire } from "./paquet.ts";
import { DEMI_PASSAGE } from "./types.ts";
import { ANCRE } from "./pose.ts";
import { type Bord, CarteRegion, NOM_REGION, type Ouvrage, Region } from "./region.ts";

type P = readonly [number, number, number];
const BETON = 0xa9a79f, SOUS_FACE = 0x77756f, CHAPERON = 0xc4c1b8;

/** Un pont de la piste vu de la route : deux murs, la sous-face, les bandeaux et leurs garde-corps, puis l'herbe du remblai jusqu'au terrain. */
function dessinerOuvrage(R: Region, o: Ouvrage, f: Faces) {
  const C = R.circuit, sol = (x: number, z: number) => C.hauteurSol(x, z), rives: [Bord, Bord][] = [];
  for (const cote of [-1, 1]) {
    const debut: { a?: Bord; b?: Bord } = {}; let vu: Bord | null = null, fin: Bord | null = null;
    R.longer(o, cote, 0.5, (a, b) => {
      if (!a.tablier && b.tablier) debut.a = b; if (a.tablier && !b.tablier) debut.b = a; if (Math.max(a.haut - a.route, b.haut - b.route) < 0.2) return; vu ??= a; fin = b;
      const p = (q: Bord, y: number, r = 0): P => [q.x + q.nx * r, y, q.z + q.nz * r]; f.quad(p(a, a.route - 0.7), p(b, b.route - 0.7), p(a, Math.max(a.haut, a.route - 0.6)), p(b, Math.max(b.haut, b.route - 0.6)), BETON);
      if (!a.tablier && !b.tablier) { f.quad(p(a, a.haut + 0.12), p(b, b.haut + 0.12), p(a, a.haut + 0.12, 0.5), p(b, b.haut + 0.12, 0.5), CHAPERON); f.quad(p(a, a.haut - 0.1), p(b, b.haut - 0.1), p(a, a.haut + 0.12), p(b, b.haut + 0.12), CHAPERON); f.quad(p(a, a.haut - 0.4, 0.5), p(b, b.haut - 0.4, 0.5), p(a, a.haut + 0.12, 0.5), p(b, b.haut + 0.12, 0.5), CHAPERON); }
    });
    if (debut.a && debut.b) rives.push([debut.a, debut.b]);
    for (const q of [vu, fin] as (Bord | null)[]) if (q && !q.tablier) { const p = (r: number, y: number): P => [q.x + q.nx * r, y, q.z + q.nz * r]; f.quad(p(0, q.route - 0.7), p(0.5, q.route - 0.7), p(0, q.haut + 0.12), p(0.5, q.haut + 0.12), BETON); } // about du mur
    // L'herbe, du mur au terrain : le maillage de la tuile est abaissé tout le long de la tranchée.
    const larg = [0.3, 1.5, 3.5, 6, 9, 12, 15], lignes = larg.map((u) => { const l: Bord[] = []; R.longer(o, cote, 2, (a, b) => { if (!l.length) l.push(a); l.push(b); }, o.demi + u); return l; });
    for (let k = 0; k + 1 < lignes.length; k++) for (let i = 0; i + 1 < lignes[k].length; i++) {
      const q = [lignes[k][i], lignes[k][i + 1], lignes[k + 1][i], lignes[k + 1][i + 1]]; if (q.some((v) => C.bordRoute!(v.x, v.z) < 0.1)) continue;
      const y = (v: Bord, u: number) => R.solTranchee(v.x, v.z, v.route, u + DEMI_PASSAGE) - (u >= 15 ? 0.6 : u >= 12 ? 0.12 : 0.03), c = R.donnees.reel!.couleurSol(q[0].x, q[0].z); f.quad([q[0].x, y(q[0], larg[k]), q[0].z], [q[1].x, y(q[1], larg[k]), q[1].z], [q[2].x, y(q[2], larg[k + 1]), q[2].z], [q[3].x, y(q[3], larg[k + 1]), q[3].z], c);
    }
  }
  if (rives.length < 2) return; const [[ga, gb], [da, db]] = rives, n = 10, m = (a: Bord, b: Bord, t: number, dy: number): P => { const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; return [x, sol(x, z) + dy, z]; };
  for (let k = 0; k < n; k++) f.quad(m(ga, gb, k / n, -0.95), m(da, db, k / n, -0.95), m(ga, gb, (k + 1) / n, -0.95), m(da, db, (k + 1) / n, -0.95), SOUS_FACE);
  for (const [a, b] of [[ga, da], [gb, db]]) { for (const [y0, y1, c] of [[-1, 0.1, CHAPERON], [0.1, 1, 0x8d939b]] as const) for (let k = 0; k < 6; k++) f.quad(m(a, b, k / 6, y0), m(a, b, (k + 1) / 6, y0), m(a, b, k / 6, y1), m(a, b, (k + 1) / 6, y1), c); }
}

export async function ouvrirRegion(dossier: string, circuit: string, registre: RegistreLieux, mouille: () => boolean, tailleCache?: number, /** Où commencer ; `null` : au parking. */ place: PlaceRegion | null = registre.placeRegion, lire: Lire = async (c) => { const r = await fetch(c); if (!r.ok) throw new Error(`${r.status} ${c}`); return c.endsWith(".bin") ? r.arrayBuffer() : r.json(); }): Promise<{ zone: ZoneGlissante; x: number; z: number; cap: number }> {
  const d = await lireDossier(dossier, circuit, lire), o = origineDe(ANCRE.e, ANCRE.n), R = new Region(d, o, mouille), carte = new CarteRegion(R, o, d.index.lieux), dep = carte.depart(); carte.lireApercu = async () => deplier((await lire(`${dossier}/apercu.json`)) as ApercuRegion, d.index.rect, o);
  const groupe = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.02, side: THREE.DoubleSide });
  for (const q of R.ouvrages) { const f = new Faces(); dessinerOuvrage(R, q, f); const m = f.maillage(mat); if (m) { m.castShadow = true; groupe.add(m); } }
  const terrain = (t: Carte): Carte => ({ ...t, hauteurTerrainRendu: (x, z, maille) => R.terrain(t, x, z, maille) });
  const dedans = (x: number, z: number) => livree(d.index, `${Math.floor((o.e + x) / 1000)}_${Math.floor((o.n - z) / 1000)}`), reprise = place && (dedans(place.x, place.z) || navigator.onLine !== false) ? place : undefined, la = reprise ?? dep; // hors de la région, la suite vient du réseau
  const zone = new ZoneGlissante(NOM_REGION, o, la.x, la.z, registre, mouille, serviceRegion(d, dossier, lire, ouvrirService, (t, cle) => R.nommer(t, cle)), tailleCache, { carte, dedans, reprise, retoucher: (t) => R.retoucher(t), terrain, sol: (t) => R.sol(t), decor: new DecorProcedural(R.donnees, R.circuit), ouvrages: groupe });
  return { zone, x: la.x, z: la.z, cap: la.cap };
}
