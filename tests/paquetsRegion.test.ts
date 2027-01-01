// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Paquets de la région de l'Eifel (`public/cartes/eifel-region/`) : tout est là, tout se relit, tout se raccorde. */
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import zlib from "node:zlib";
import { etapesTuile, voisinesDe } from "../src/carte/explo/carteGlissante.ts";
import { VERSION_CONVERSION } from "../src/carte/explo/cacheTuiles.ts";
import { controler, pointsDe } from "../src/carte/explo/controleTuile.ts";
import { NB_RELIEF, type TuileReelle } from "../src/carte/explo/tuile.ts";
import { fichierDe, ouvrirPaquet, type IndexPaquets } from "../src/carte/region/paquetsTuiles.ts";

const DOSSIER = new URL("../public/cartes/eifel-region/", import.meta.url), lire = (f: string) => fs.readFileSync(new URL(f, DOSSIER)), ix = JSON.parse(lire("index.json").toString()) as IndexPaquets, { e0, n0, e1, n1 } = ix.rect;
const T = new Map<string, TuileReelle>(), noms = new Set<string>(); for (let e = e0; e <= e1; e++) for (let n = n0; n <= n1; n++) noms.add(fichierDe(ix, `${e}_${n}`)!);
for (const f of noms) for (const [k, t] of await ouvrirPaquet(new Uint8Array(lire(f)))) T.set(k, t);
const relief = (t: TuileReelle) => { let y = 0; return t.h.map((v) => (y += v)); };

test("paquets : toutes les tuiles du rectangle, aucune autre, et le poids tient la cible", () => {
  assert.equal(T.size, (e1 - e0 + 1) * (n1 - n0 + 1)); for (let e = e0; e <= e1; e++) for (let n = n0; n <= n1; n++) assert.ok(T.has(`${e}_${n}`), `${e}_${n}`);
  const fichiers = fs.readdirSync(DOSSIER).filter((f) => f.endsWith(".bin")), poids = fichiers.map((f) => fs.statSync(new URL(f, DOSSIER)).size); assert.deepEqual(new Set(fichiers), noms);
  assert.ok(poids.reduce((a, b) => a + b, 0) < 60e6); assert.ok(Math.max(...poids) < 5e6);
  assert.equal(fichierDe(ix, `${e0 - 1}_${n0}`), null); assert.equal(fichierDe(ix, `${e0}_${n1 + 1}`), null); assert.equal(fichierDe(ix, `${e1}_${n1}`), `b${Math.floor((e1 - e0) / ix.bloc)}_${Math.floor((n1 - n0) / ix.bloc)}.bin`);
});
test("paquets : préparés avec la conversion du jeu, sinon les routes ne se raccordent plus au direct", () => assert.equal(ix.conversion, VERSION_CONVERSION, "relancer outils/donneesRegion.ts"));

test("paquets : relief continu d'une tuile à l'autre", () => {
  const H = new Map([...T].map(([k, t]) => [k, relief(t)])), N = NB_RELIEF; let pire = 0;
  for (const [k, h] of H) { const [e, n] = k.split("_").map(Number), est = H.get(`${e + 1}_${n}`), sud = H.get(`${e}_${n - 1}`); for (let i = 0; i < N; i++) { if (est) assert.equal(h[i * N + N - 1], est[i * N], `${k}, bord est, ${i}`); if (sud) assert.equal(h[(N - 1) * N + i], sud[i], `${k}, bord sud, ${i}`); } for (let i = 1; i < h.length; i++) if (i % N) pire = Math.max(pire, Math.abs(h[i] - h[i - 1]) / 20); assert.ok(h.every((v) => v > 20 * 20 && v < 900 * 20), k); }
  assert.ok(pire < 40, `marche de ${pire} m en 20 m`);
});
test("paquets : chaque route coupée à une limite se poursuit dans la tuile voisine, au même point et à la même hauteur", () => {
  const bouts = new Map<string, { k: string; x: number; z: number; y: number }[]>(); let bord = 0, coutures = 0, milieux = 0; const decales: string[] = [];
  for (const [k, t] of T) { const [e, n] = k.split("_").map(Number); for (const r of t.routes) { const p = pointsDe(r); for (const [id, q] of [[r[1], p[0]], [r[2], p[p.length - 1]]] as const) if (id.endsWith("c")) { const l = bouts.get(id) ?? []; l.push({ k, x: e * 1000 + q[0], z: (n + 1) * 1000 - q[1], y: q[2] }); bouts.set(id, l); } } }
  for (const [id, l] of bouts) {
    if (new Set(l.map((q) => q.k)).size < 2) { const q = l[0], d = Math.min(q.x - e0 * 1000, (e1 + 1) * 1000 - q.x, q.z - n0 * 1000, (n1 + 1) * 1000 - q.z); assert.ok(d < 130, `${id} sans suite, à ${d.toFixed(0)} m du bord de la région`); bord++; continue; }
    coutures++;
    // Autoroute : deux chaussées séparées d'un côté, un axe unique à terre-plein de l'autre ; l'axe arrive alors au milieu des deux.
    if (l.length === 3) { const seul = l.find((q) => l.filter((o) => o.k === q.k).length === 1), [a, b] = l.filter((q) => q !== seul); if (seul && a.k === b.k && Math.hypot(a.x - b.x, a.z - b.z) < 16 && Math.hypot((a.x + b.x) / 2 - seul.x, (a.z + b.z) / 2 - seul.z) < 1.5 && Math.abs(a.y - seul.y) < 0.03 && Math.abs(b.y - seul.y) < 0.03) { milieux++; continue; } }
    for (const q of l) { const d = Math.hypot(q.x - l[0].x, q.z - l[0].z); assert.ok(d < 3.5 && Math.abs(q.y - l[0].y) < 0.03, id); if (d > 0.03) decales.push(id); }
  }
  // Axe d'autoroute lissé de chaque côté : quelques coupes s'écartent, en direct aussi (même conversion). Le nombre ne doit pas monter.
  assert.ok(milieux <= 2, `${milieux} coutures à deux chaussées`); assert.ok(decales.length <= 4, decales.join(", ")); assert.ok(coutures > T.size && bord > 20, `${coutures} coutures, ${bord} au bord`);
});
test("paquets : le contrôle du jeu n'y trouve presque rien à réparer", () => { const defauts: Record<string, number> = {}; for (const t of T.values()) { const r = controler(t); assert.ok(!r.repli); for (const [d, v] of Object.entries(r.defauts)) defauts[d] = (defauts[d] ?? 0) + v; } assert.ok(Object.values(defauts).reduce((a, b) => a + b, 0) <= 4, JSON.stringify(defauts)); });
test("paquets : ni nom de circuit, ni marque de commerce", () => {
  let gares = 0; for (const [k, t] of T) { for (const n of t.noms) assert.doesNotMatch(n, /schleife|rennstrecke/i, k); for (const s of t.services) { gares++; assert.match(s[4], s[0] === 1 && s[5] !== "ad" ? /./ : /^(Garage BD|Station|Dépôt|Entrepôt|Halle|Comptoir|Relais|Atelier|Coopérative|Messagerie) /, k); } } assert.ok(gares > 200);
});
test("paquets : une tuile se construit comme celles de l'exploration", () => {
  const c = [`${(e0 + e1) >> 1}_${(n0 + n1) >> 1}`, `${e0 + 1}_${n0 + 1}`, `${e1 - 1}_${n1 - 1}`];
  for (const cle of c) { const [e, n] = cle.split("_").map(Number), o = { e: e * 1000, n: n * 1000 }, v = new Map(voisinesDe(cle).concat(cle).map((k) => [k, T.get(k)!])), g = etapesTuile(cle, o, v, () => false); let r = g.next(); while (!r.done) r = g.next(); assert.ok(r.value.donnees.routes.length >= T.get(cle)!.routes.length, cle); }
});
test("paquets : lecture d'une réponse déjà décompressée, et tuile abîmée écartée", async () => {
  const f = fichierDe(ix, `${e0}_${n0}`)!, clair = zlib.gunzipSync(lire(f)), d = JSON.parse(clair.toString()); assert.equal((await ouvrirPaquet(new Uint8Array(clair))).size, Object.keys(d).length);
  d[`${e0}_${n0}`].h = ["x"]; const m = await ouvrirPaquet(new Uint8Array(zlib.gzipSync(JSON.stringify(d)))); assert.equal(m.size, Object.keys(d).length - 1); assert.ok(!m.has(`${e0}_${n0}`));
});
