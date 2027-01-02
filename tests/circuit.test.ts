// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import * as THREE from "three";
import { roulerTour } from "../outils/tourCircuit.ts";
import { PORTAIL, SERVICES } from "../src/carte/touriste.ts";
import { balisesFreinage, reculRails } from "../src/carte/circuit.ts";
import { MemoireMondes } from "../src/carte/memoire.ts";
import { construireCarteMonde } from "../src/carte/mondeProcedural.ts";
import { MONDES_REELS, telechargerCarteReelle } from "../src/carte/mondeReel.ts";
import { DecorReel } from "../src/carte/renduReel.ts";
import { projeterCircuit } from "../src/chrono.ts";
import { TraficReseau } from "../src/trafic.ts";
import { Moto } from "../src/physique/moto.ts";
import { MOTOS } from "../src/motos.ts";
import { obstaclesGarage } from "../src/garage.ts";
import { obstaclesStation } from "../src/stations.ts";

const DOSSIER = "public/cartes/eifel", donnees = await telechargerCarteReelle(DOSSIER, async (f) => JSON.parse(readFileSync(f, "utf8"))), carte = construireCarteMonde(donnees), c = donnees.reel!.circuit, P = c.points, n = P.length;
const au = (i: number, d: number) => { const p = P[((i % n) + n) % n]; return [p.x - p.tz * d, p.z + p.tx * d] as const; };

test("circuit : longueur, dénivelé et pentes de la vraie boucle", () => {
  const long = n * c.pas, y = P.map((p) => p.y), pentes = P.map((_, i) => (y[(i + 5) % n] - y[(i - 5 + n) % n]) / (10 * c.pas));
  assert.ok(Math.abs(long - 20800) < 100, `${long} m`); assert.ok(Math.max(...y) - Math.min(...y) > 285 && Math.max(...y) - Math.min(...y) < 305);
  assert.ok(Math.max(...pentes) > 0.14 && Math.max(...pentes) < 0.18, `montée ${Math.max(...pentes)}`); assert.ok(Math.min(...pentes) < -0.12 && Math.min(...pentes) > -0.16, `descente ${Math.min(...pentes)}`);
  assert.ok(Math.hypot(P[0].x - P[n - 1].x, P[0].z - P[n - 1].z) < c.pas * 1.05, "boucle fermée");
});
test("circuit : revêtement lisse, sans marche ni bosse, d'un bord à l'autre", () => {
  for (const lat of [-2.5, 0, 2.5]) {
    const ruptures: number[] = []; let h0 = NaN, h1 = NaN, ou = 0, pire = 0;
    for (let k = 0; k < n * 8; k++) { const i = k >> 3, f = (k % 8) / 8, a = P[i], b = P[(i + 1) % n], tx = a.tx + (b.tx - a.tx) * f, tz = a.tz + (b.tz - a.tz) * f, h = carte.hauteurSol(a.x + (b.x - a.x) * f - tz * lat, a.z + (b.z - a.z) * f + tx * lat, a.y), r = Math.abs(h - 2 * h1 + h0); if (k > 1) { ruptures.push(r); if (r > pire) { pire = r; ou = k / 4; } } h0 = h1; h1 = h; }
    ruptures.sort((a, b) => a - b); assert.ok(pire < 0.003, `${(pire * 1000).toFixed(1)} mm à ${ou} m, ligne ${lat}`); assert.ok(ruptures[Math.floor(ruptures.length * 0.99)] < 0.0006);
  }
});
test("circuit : le terrain dessiné ne perce jamais la chaussée ni les accotements", () => { const R = [reculRails(c, -1), reculRails(c, 1)]; for (let i = 0; i < n; i += 3) for (const q of [-1.4, -1, -0.5, 0, 0.5, 1, 1.4]) { const d = Math.abs(q) > 1 ? Math.sign(q) * (c.demi[i] + Math.min(1.5, R[q > 0 ? 1 : 0][i])) : q * c.demi[i], [x, z] = au(i, d); assert.ok(carte.hauteurTerrainRendu!(x, z) < carte.hauteurSol(x, z, P[i].y) - 0.02, `${i * c.pas} m, ${d.toFixed(1)}`); } });
test("circuit : rien sur la piste ni devant les glissières", () => {
  const G = carte.decor!.glissieres; assert.ok(G.length > 10000); assert.equal(G.filter((s) => s.deb).length, 1 + donnees.reel!.trace.acces!.length, "seules l'entrée des touristes et les voies d'accès ouvrent les glissières");
  for (const s of G) assert.ok(projeterCircuit(c, s.x1, s.z1).bord > 2, `glissière sur la piste ${s.x1} ${s.z1}`);
  const cases = new Set<string>(); P.forEach((p, i) => { for (const d of [-c.demi[i] - 1.5, -c.demi[i] / 2, 0, c.demi[i] / 2, c.demi[i] + 1.5]) { const [x, z] = au(i, d); cases.add(`${Math.round(x / 2)},${Math.round(z / 2)}`); } });
  assert.ok(donnees.arbres!.length > 5000); for (const a of donnees.arbres!) assert.ok(!cases.has(`${Math.round(a.x / 2)},${Math.round(a.z / 2)}`), `arbre sur la piste ${a.x} ${a.z}`);
  for (const b of donnees.batiments) assert.ok(projeterCircuit(c, b.x, b.z).bord > 3, `bâtiment ${b.x} ${b.z}`);
});
test("circuit : virages en cuvette relevés d'environ 30 %, même à cheval sur deux portions", () => {
  const t = JSON.parse(readFileSync(`${DOSSIER}/circuit.json`, "utf8")); assert.equal(t.cuvettes.length, 2);
  for (const q of t.cuvettes) { const i = q.i0 + q.pente.indexOf(Math.max(...q.pente)), h = (d: number) => carte.hauteurSol(...au(i, d * q.cote), P[i].y), pente = (h(q.d0 + 0.2) - h(q.d1 - 0.2)) / (q.d1 - q.d0 - 0.4); assert.ok(pente > 0.22 && pente < 0.4, `pente ${pente} au point ${i}`); }
});
test("circuit : repères de freinage, départ, station et garage", () => { assert.ok(balisesFreinage(c).length >= 30); assert.equal(carte.departs.length > 0, true); assert.equal(carte.stations.length, 1); assert.equal(carte.garages.length, 1); assert.ok(carte.circuit && carte.circuit.secteurs.length === 3); assert.match(carte.mention ?? "", /OpenStreetMap.*GeoBasis-DE \/ LVermGeoRP.*dl-de\/by-2-0/); });
test("circuit : on sort de l'atelier du parking tout droit, sur vingt-cinq mètres, et la station garde du champ ; l'atelier est loin du portail et du péage", () => {
  const a = donnees.reel!.touriste!, { garage: g, station: q } = a.services(), O = [...a.obstacles, ...obstaclesGarage(carte.garages[0]), ...obstaclesStation(carte.stations[0])];
  const libre = ([x, z, cap]: number[], lo: number, la: number) => { const X = x + Math.sin(cap) * lo + Math.cos(cap) * la, Z = z - Math.cos(cap) * lo + Math.sin(cap) * la; assert.ok(a.dedans(X, Z), `hors du parking à ${lo} m`);
    for (const o of O) { if (o.forme !== "boite") { const q = o as { x: number; z: number; x1?: number; z1: number; x2: number; z2: number; r?: number }, dx = q.x2 - q.x1!, dz = q.z2 - q.z1, k = q.x1 === undefined ? 0 : Math.max(0, Math.min(1, ((X - q.x1) * dx + (Z - q.z1) * dz) / (dx * dx + dz * dz)));
      assert.ok((q.x1 === undefined ? Math.hypot(X - q.x, Z - q.z) : Math.hypot(X - q.x1 - dx * k, Z - q.z1 - dz * k)) > (q.r ?? 0.15), `${o.nom} à ${lo} m`); continue; }
      const u = (X - o.x) * Math.cos(o.cap) + (Z - o.z) * Math.sin(o.cap), w = (X - o.x) * Math.sin(o.cap) - (Z - o.z) * Math.cos(o.cap); assert.ok(Math.abs(u) > o.dl || Math.abs(w) > o.dL, `${o.nom} à ${lo} m`); } };
  for (const la of [-1.4, 0, 1.4]) { for (let lo = -12; lo <= 31; lo += 0.5) libre(g, lo, la); for (let lo = -12; lo <= 16; lo += 0.5) libre(q, lo, la); }
  assert.ok(SERVICES.garage.s < PORTAIL.s0 - 40, "l'atelier laisse libre le passage du portail vers le péage");
});
test("circuit : bâtiments hors dégagements, orientés et posés sur le relief", () => {
  const R = [reculRails(c, -1), reculRails(c, 1)], touriste = donnees.reel!.touriste!;
  assert.ok(donnees.batiments.length > 400);
  for (const b of donnees.batiments) {
    assert.ok(b.hauteur > 0 && b.largeur >= b.profondeur - 0.15, `dimensions ${b.largeur}x${b.profondeur} h=${b.hauteur}`);
    const co = Math.cos(b.cap), si = Math.sin(b.cap), hl = b.largeur / 2, hp = b.profondeur / 2;
    for (const [u, v] of [[0, 0], [-hl, -hp], [hl, -hp], [hl, hp], [-hl, hp]] as const) {
      const x = b.x + co * u - si * v, z = b.z + si * u + co * v, y = donnees.hauteurNaturelle(x, z), p = projeterCircuit(c, x, z);
      const lat = (x - P[p.i].x) * -P[p.i].tz + (z - P[p.i].z) * P[p.i].tx;
      assert.ok(Number.isFinite(y), `relief invalide en ${x},${z}`);
      assert.ok(p.bord - R[lat > 0 ? 1 : 0][p.i] >= 1.8, `bâtiment trop proche du rail en ${x.toFixed(1)},${z.toFixed(1)}`);
      assert.ok(touriste.bord(x, z) > 0, `bâtiment dans l'aire touriste en ${x.toFixed(1)},${z.toFixed(1)}`);
    }
  }
  // Vérifie que le rendu ancre chaque bâtiment sous le coin le plus bas et garde la toiture au-dessus du coin le plus haut.
  const mat = new THREE.MeshBasicMaterial(), box = new THREE.BoxGeometry(1, 1, 1);
  const decor = new DecorReel(donnees, { facade: mat, vitres: mat, rdc: mat, decor: mat, vegetation: mat, arbre: box, pin: box });
  let minY = Infinity, maxY = -Infinity;
  decor.groupe.traverse((o) => {
    if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh)) {
      const pos = o.geometry.getAttribute("position");
      for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); if (y < minY) minY = y; if (y > maxY) maxY = y; }
    }
  });
  const ys = donnees.batiments.map((b) => donnees.hauteurNaturelle(b.x, b.z));
  assert.ok(minY < Math.min(...ys) && maxY > Math.max(...ys) + 3, `plage Y rendu [${minY.toFixed(1)}, ${maxY.toFixed(1)}]`);
  mat.dispose(); box.dispose();
});
test("circuit : données légères", () => { const poids = readdirSync(DOSSIER).reduce((s, f) => s + statSync(`${DOSSIER}/${f}`).size, 0); assert.ok(poids < 800e3, `${poids} octets`); });
test("circuit : la partie normale ne reprend jamais sur le circuit", () => {
  const m = new Map<string, string>(), s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }, memo = new MemoireMondes(s), { id, nom, graine } = MONDES_REELS[0];
  memo.enregistrer({ id: "azur", nom: "Azur", graine: 1, longueurKm: 1, nbRoutes: 1, nbCarrefours: 1 }); const t = Date.now; try { Date.now = () => t() + 5000; memo.enregistrer({ id, nom, graine, longueurKm: 1, nbRoutes: 1, nbCarrefours: 1 }); } finally { Date.now = t; }
  const relu = new MemoireMondes(s); assert.equal(relu.dernier()!.id, id); assert.equal(relu.dernier(false)!.id, "azur");
});
for (const [genre, id, lat] of [["voiture", "gt3rs", 9], ["moto", "roadster", 6]] as const) test(`circuit : un conducteur simulé boucle un tour valable (${genre} ${id})`, () => {
  const b = roulerTour(carte, genre, id, { lat }); assert.equal(b.chute, ""); const fin = b.evenements.at(-1); assert.ok(fin?.genre === "tour" && fin.tour, JSON.stringify(b.evenements)); assert.equal(fin.tour.secteurs.length, 4); assert.ok(b.bordMax < 0.3, `à ${b.bordMax} m du bord`); assert.ok(b.vMax > 45, `pointe ${b.vMax * 3.6} km/h`);
});
test("circuit : ni circulation vide ni conducteurs imprudents n'arrêtent le jeu, même après plusieurs minutes", () => {
  const t = new TraficReseau(donnees.routes, donnees.noeuds as never); assert.equal(t.usagers.length, 0); t.erreurs = 2;
  const v = new Moto(MOTOS[0]); v.placer(donnees.departs[0].x, donnees.departs[0].z, 0, () => ({ hauteur: 0, mu: 1, roulement: 0.015 }), 0);
  for (let i = 0; i < 18000; i++) t.pas(1 / 60, v, () => {});
});
