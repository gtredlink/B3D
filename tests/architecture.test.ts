// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import * as THREE from "three";
import { decorOsm } from "../src/carte/explo/osm.ts";
import { habiller, hauteurTypique, REGIONS, styleRegional, type Habit } from "../src/carte/explo/architecture.ts";
import { dresser, Lot, voisinage, type Detail } from "../src/carte/explo/bati.ts";
import { AJOUT, budget, DecorExplo } from "../src/carte/explo/renduExplo.ts";
import { HAUTE, HAUT_OCCUPE, PLAN, typeBati, type Baie } from "../src/carte/explo/facades.ts";
import { ouvrirPaquet } from "../src/carte/region/paquetsTuiles.ts";
import { partBrique } from "../src/carte/explo/donneesTuile.ts";
import type { BatimentMonde } from "../src/carte/types.ts";

const LIEUX: [string, number, number, number, string][] = [["Lille", 50.63, 3.06, 20, "nord"], ["Rennes", 48.11, -1.68, 40, "bretagne"], ["Strasbourg", 48.58, 7.75, 140, "alsace"], ["Chamonix", 45.92, 6.87, 1035, "alpes"], ["Marseille", 43.3, 5.37, 30, "provence"], ["Adenau", 50.38, 6.93, 300, "rhenanie"], ["Bruges", 51.21, 3.22, 5, "belgique"], ["Turin", 45.07, 7.68, 240, "italienord"], ["Séville", 37.39, -5.98, 10, "andalousie"], ["Manchester", 53.48, -2.24, 40, "iles"]];
const village = (lat: number, lon: number, alt: number, n = 600): Habit[] => Array.from({ length: n }, (_, i) => habiller({ lat, lon, alt, usage: "village", x: 5000 + (i % 25) * 17, z: 900 + Math.floor(i / 25) * 23, genre: 0, brique: partBrique(lat, lon) }));
const part = (l: Habit[], f: (h: Habit) => boolean) => l.filter(f).length / l.length;

test("architecture : déterminisme", () => {
  assert.deepEqual(village(48.58, 7.75, 140), village(48.58, 7.75, 140));
});

test("architecture : le style dominant est celui attendu aux points connus", () => {
  for (const [nom, lat, lon, alt, region] of LIEUX) {
    const l = styleRegional(lat, lon, alt), m = [...l].sort((a, b) => b[1] - a[1])[0];
    assert.equal(m[0], region, `${nom} ${JSON.stringify(l)}`); assert.ok(m[1] > 0.5, `${nom} ${m[1]}`);
  }
  assert.equal(styleRegional(59.3, 18)[0][0], "neutre");
});

test("architecture : traits attendus", () => {
  const de = (n: string) => { const l = LIEUX.find((q) => q[0] === n)!; return village(l[1], l[2], l[3]); };
  assert.ok(part(de("Strasbourg"), (h) => h.colombage !== undefined) > 0.25);
  assert.ok(part(de("Strasbourg"), (h) => h.pente > 1) > 0.8);
  assert.ok(part(de("Marseille"), (h) => h.pente < 0.45) > 0.8);
  assert.ok(part(de("Marseille"), (h) => h.colombage !== undefined) < 0.03);
  assert.ok(part(de("Rennes"), (h) => REGIONS.bretagne.toits.includes(h.toit)) > 0.8);
  assert.ok(part(de("Chamonix"), (h) => h.debord > 0.6 && h.pignon !== undefined) > 0.4);
  assert.ok(part(village(45.9, 6.4, 200), (h) => h.pignon !== undefined) < part(de("Chamonix"), (h) => h.pignon !== undefined));
  assert.ok(part(de("Adenau"), (h) => h.colombage !== undefined) > 0.1);
  assert.ok(part(de("Bruges"), (h) => h.pente > 0.8) > 0.8);
  assert.ok(part(de("Turin"), (h) => h.volets !== undefined) > 0.6);
  assert.ok(part(de("Séville"), (h) => REGIONS.andalousie.murs.includes(h.mur)) > 0.7);
  assert.ok(part(de("Manchester"), (h) => h.cheminees > 0) > 0.85);
  assert.equal(de("Manchester")[0].clocher, "crenele");
});

test("architecture : transitions sans saut", () => {
  const ecart = (a: [string, number][], b: [string, number][]) => { const m = new Map(a); for (const [n, w] of b) m.set(n, (m.get(n) ?? 0) - w); return [...m.values()].reduce((s, v) => s + Math.abs(v), 0) / 2; };
  for (let lat = 37; lat < 55; lat += 0.21) for (let lon = -9; lon < 14; lon += 0.23) for (const [dl, dn] of [[0.005, 0], [0, 0.007]]) {
    const e = ecart(styleRegional(lat, lon, 600), styleRegional(lat + dl, lon + dn, 600)); assert.ok(e < 0.08, `${lat} ${lon} ${e}`);
  }
  for (let alt = 0; alt < 1500; alt += 10) assert.ok(ecart(styleRegional(45.9, 6.6, alt), styleRegional(45.9, 6.6, alt + 10)) < 0.1);
});

test("architecture : pas de maisons rouges autour de Senlis", () => {
  const rouge = (c: number) => (c >> 16) - ((c >> 8) & 255) > 55 && ((c >> 16) < 0xd0);
  assert.ok(part(village(49.21, 2.59, 80), (h) => rouge(h.mur)) < 0.15);
});

test("architecture : hauteur typique plausible", () => {
  for (const [, lat, lon] of LIEUX) { const h = hauteurTypique(lat, lon); assert.ok(h > 4 && h < 7, String(h)); }
});

const bati = (lat: number, lon: number, alt: number, pas: number): BatimentMonde[] => Array.from({ length: 160 }, (_, i) => {
  const x = (i % 16) * pas, z = Math.floor(i / 16) * 22, archi = habiller({ lat, lon, alt, usage: "village", x: x + 4000, z, genre: 0, brique: partBrique(lat, lon) });
  return { x, z, cap: 0, largeur: 8, profondeur: 7, hauteur: 5.5, ilot: 0, style: "maison", mur: archi.mur, toit: archi.toit, archi };
});
const ALENTOURS = { sol: () => 100, boutique: () => false, rue: (_x: number, z: number): [number, number] => [0, -8 - (z % 3)] };
const dresserTous = (l: BatimentMonde[], details?: Detail[]) => { const t = { murs: new Lot(), rdc: new Lot(), toits: new Lot() }, e = voisinage(l, ALENTOURS); for (const b of l) dresser(b, t, ALENTOURS, e, details); return t; };

test("bâtiments : emprise et hauteur de mur de la carte, quel que soit le style", () => {
  for (const [nom, lat, lon, alt] of LIEUX) for (const b of bati(lat, lon, alt, 20).slice(0, 40)) {
    for (const cap of [0, 0.7]) {
      const q = { ...b, cap }, t = { murs: new Lot(), rdc: new Lot(), toits: new Lot() }; dresser(q, t, ALENTOURS, () => false);
      const c = Math.cos(cap), s = Math.sin(cap), u: number[] = [], v: number[] = [], y: number[] = [];
      for (let i = 0; i < t.murs.pos.length; i += 3) { const dx = t.murs.pos[i] - q.x, dz = t.murs.pos[i + 2] - q.z; u.push(dx * c + dz * s); v.push(-dx * s + dz * c); y.push(t.murs.pos[i + 1]); }
      assert.ok(Math.abs(Math.max(...u) - Math.min(...u) - q.largeur) < 1e-6 && Math.abs(Math.max(...v) - Math.min(...v) - q.profondeur) < 1e-6, nom);
      assert.ok(y.filter((h) => Math.abs(h - 100 - q.hauteur) < 1e-6).length >= 8 && Math.max(...y) < 105.1 + q.hauteur, `${nom} gouttière`);
    }
  }
});

test("bâtiments : un mur mitoyen ne se dresse pas", () => {
  const [a] = bati(50.63, 3.06, 20, 8), deux = [a, { ...a, x: a.x + 8 }], t = dresserTous(deux);
  // Six murs sur huit, et deux pignons ou plus.
  const murs = t.murs.idx.filter((_, i) => i % 3 === 0).filter((_, i) => [0, 1, 2].every((j) => t.murs.pos[t.murs.idx[i * 3 + j] * 3 + 1] < 105.6)).length; assert.equal(murs, 12);
});

test("bâtiments : budget de triangles, nus puis ornés", () => {
  for (const [nom, lat, lon, alt] of LIEUX) for (const pas of [8, 20]) {
    const l = bati(lat, lon, alt, pas), details: Detail[] = [], t = dresserTous(l, details), nus = t.murs.triangles + t.toits.triangles, base = l.length * 14;
    assert.ok(nus <= base * 1.2, `${nom} nus ${nus / base}`);
    let reste = budget(l, ALENTOURS.boutique, nus); for (const d of details.sort((p, q) => p.rang - q.rang)) if (d.tris <= reste) { const avant = t.toits.triangles; reste -= d.tris; d.poser(); assert.equal(t.toits.triangles - avant, d.tris, `${nom} coût annoncé`); }
    const total = t.murs.triangles + t.toits.triangles; assert.ok(total <= Math.max(nus, base * AJOUT) + 1, `${nom} ${total / base}`);
  }
});


test("bâtiments : les ornements d'une case se construisent de près seulement, sans maillage de plus, et se rendent de loin", () => {
  const batiments = bati(48.58, 7.75, 140, 20), mat = new THREE.MeshBasicMaterial();
  const d = new DecorExplo({ batiments, routes: [], noeuds: [], arbres: [], hauteurNaturelle: () => 100, explo: { eaux: [], couleurSol: () => [0, 0, 0] } } as never, { facade: mat, rdc: mat, decor: mat, vegetation: mat, bitume: mat, arbre: new THREE.BoxGeometry() });
  for (const _ of d.etapes()); const vus = () => d.groupe.children.filter((o) => o.visible).length, nus = vus();
  d.suivre(2000, 0); assert.equal(d.aOrner(2000, 0, 0, 0), null);
  d.suivre(100, 100); const o = d.aOrner(100, 100, 10, 0)!; assert.ok(o); for (const _ of o.etapes()) assert.equal(vus(), nus);
  assert.equal(vus(), nus); assert.equal(d.groupe.children.length, nus * 2); assert.ok(d.groupe.children.slice(nus).every((o) => o.visible), "ornements montrés aussitôt"); assert.equal(d.aOrner(100, 100, 0, 0), null);
  d.suivre(2000, 0); assert.equal(d.groupe.children.length, nus);
});

/** Ouvertures peintes qu'un mur du lot montre vraiment, au moins à moitié : relevées dans le plan de l'image d'après ses coordonnées. */
function ouvertures(t: Lot, v: number, sol: number): number {
  const u0 = t.uv[v * 2] * 8, u1 = t.uv[v * 2 + 2] * 8, v0 = t.uv[v * 2 + 1] * HAUTE, v1 = t.uv[v * 2 + 5] * HAUTE, y0 = t.pos[v * 3 + 1], y1 = t.pos[v * 3 + 7]; let n = 0;
  for (const p of Object.values(PLAN)) if (v1 > p.y && v1 <= p.y + p.etages * 56 + 1) for (let c = Math.round(u0); c < Math.round(u1); c++) p.cases.forEach((l, e) => { for (const b of l[c % 8] as Baie[]) { const m = p.y + e * 56 + b.y + b.h / 2; if (m > v0 && m < v1 && y0 + ((m - v0) / (v1 - v0)) * (y1 - y0) > sol) n++; } });
  return n;
}
test("façades : la pile tient dans l'image, chaque bloc a une entrée et aucune travée d'habitation n'est nue", () => {
  assert.ok(HAUT_OCCUPE <= HAUTE);
  for (const [nom, p] of Object.entries(PLAN)) { assert.ok(p.cases[0].some((c) => c.some((b) => b.genre === "porte" || b.genre === "portail")), nom); for (const l of p.cases) for (const c of l) { if (nom !== "eglise") assert.ok(c.length, nom); for (const b of c) assert.ok(b.x >= 0 && b.x + b.l <= 64 && b.y >= 0, nom); } }
  assert.deepEqual([[0, 6, 6, 2.6], [0, 9, 8, 5.5], [1, 14, 12, 15], [2, 50, 30, 9], [2, 50, 14, 7], [2, 40, 30, 6], [3, 6, 6, 20], [4, 30, 12, 9], [0, 18, 11, 6]].map(([s, l, p, h]) => typeBati(s, l, p, h, s === 2 && l === 40 ? 0.9 : s === 0 && l === 18 ? 0.9 : 0.3)), ["garage", "maison", "immeuble", "hangar", "ecole", "commerce", "tour", "eglise", "grange"]);
});
test("façades : aucun bâtiment des tuiles livrées sans ouverture, sur aucun de ses murs dressés, même en pente", async () => {
  const D = new URL("../public/cartes/eifel-region/", import.meta.url), types = new Map<string, number>(); let nb = 0;
  for (const f of ["b4_5.bin", "b4_4.bin", "b2_2.bin", "b7_8.bin"]) for (const t of (await ouvrirPaquet(new Uint8Array(fs.readFileSync(new URL(f, D))))).values()) {
    const sol = (x: number, z: number) => 300 + x * 0.11 - z * 0.07, l: BatimentMonde[] = [];
    for (let i = 0; i < t.bat.length; i += 7) { const [x, z, cap, L, P, h, s] = t.bat.slice(i, i + 7), taille = [L / 10, P / 10, h / 10] as const, archi = habiller({ lat: 50.38, lon: 6.94, alt: 300, usage: s === 2 ? "activite" : "village", x, z, genre: s, brique: 0.08, taille }); l.push({ x: x / 10, z: z / 10, cap: (cap * Math.PI) / 180, largeur: taille[0], profondeur: taille[1], hauteur: taille[2], ilot: 0, style: s === 1 ? "immeuble" : s === 2 ? "hangar" : s > 2 ? "clocher" : "maison", mur: archi.mur, toit: archi.toit, archi }); }
    for (const b of l) {
      const lots = { murs: new Lot(), rdc: new Lot(), toits: new Lot() }; dresser(b, lots, { sol, boutique: () => false, rue: () => [3, 9] }, () => false); nb++; types.set(b.archi!.type!, (types.get(b.archi!.type!) ?? 0) + 1);
      for (let i = 0; i < lots.toits.pos.length / 3; i++) assert.ok(Math.abs(lots.toits.nor[i * 4 + 1]) > 1, "mur nu dans le lot des toits");
      for (let v = 0; v < 16; v += 4) { const sols = [0, 1].map((k) => sol(lots.murs.pos[(v + k) * 3], lots.murs.pos[(v + k) * 3 + 2])); if (lots.murs.pos[v * 3 + 7] - Math.min(...sols) < 1.5) continue; /* mur d'une halle de 400 m, enterré par la pente d'essai */ assert.ok(ouvertures(lots.murs, v, Math.min(...sols)) > 0, `${b.archi!.type} ${b.largeur} × ${b.profondeur} × ${b.hauteur}, mur ${v / 4}`); }
      assert.ok(b.mur !== 0xffffff && lots.murs.triangles <= 14 + Math.max(0, b.hauteur - 20), `${lots.murs.triangles} triangles de mur`);
    }
  }
  assert.ok(nb > 400, String(nb)); assert.ok(types.size >= 5, [...types].join(" "));
});

test("OpenStreetMap : la hauteur au faîte perd le toit, les niveaux et l'absence sont comblés sans grandir", () => {
  const carre = [[50.6, 3.0], [50.6, 3.0002], [50.6001, 3.0002], [50.6001, 3.0], [50.6, 3.0]].map(([lat, lon]) => ({ lat, lon }));
  const h = (tags: Record<string, string>) => decorOsm([{ type: "way", id: 1, geometry: carre, tags }]).batiments[0].properties.hauteur;
  assert.equal(h({ building: "house", height: "9", "roof:height": "3" }), 6);
  assert.equal(h({ building: "yes", height: "20" }), 20);
  assert.equal(h({ building: "yes", height: "5", "roof:shape": "flat" }), 5);
  assert.equal(h({ building: "house", "building:levels": "2" }), 6);
  assert.ok(h({ building: "house" }) > 4); assert.equal(h({ building: "shed" }), undefined);
});
