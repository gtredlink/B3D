/** Carte réelle de Cambrai : tuiles lisibles, routes raccordées, pentes praticables, réseau connexe, circulation sans accident. */
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { construireCarteMonde } from "../src/carte/mondeProcedural.ts";
import { convertirCarteReelle, telechargerCarteReelle } from "../src/carte/mondeReel.ts";
import type { IndexReel, TuileReelle } from "../src/carte/tuileReelle.ts";
import { Guide } from "../src/itineraire.ts";
import { ROADSTER } from "../src/motos.ts";
import { contactBoites } from "../src/physique/collisions.ts";
import { Moto } from "../src/physique/moto.ts";
import { TraficReseau } from "../src/trafic.ts";

const base = new URL("../public/cartes/cambrai/", import.meta.url), lire = <T,>(f: string) => JSON.parse(readFileSync(new URL(f, base), "utf8")) as T;
const index = lire<IndexReel>("index.json"), tuiles = new Map(index.tuiles.map((k) => [k, lire<TuileReelle>(`${k}.json`)]));
const d = convertirCarteReelle(index, tuiles), carte = construireCarteMonde(d);

test("carte réelle : 25 tuiles de moins de 200 ko, 1,6 Mo en tout, lues par l'URL du jeu", async () => {
  assert.equal(index.tuiles.length, 25); let total = 0;
  for (const k of index.tuiles) { const u = new URL(`${k}.json`, base); assert.ok(existsSync(u)); const n = statSync(u).size; total += n; assert.ok(n < 200_000, `${k} : ${n}`); }
  assert.ok(total < 1_600_000, `${total}`);
  const m = await telechargerCarteReelle("cartes/cambrai", async (c) => lire(c.split("/").at(-1)!)); assert.equal(m.routes.length, d.routes.length);
  await assert.rejects(telechargerCarteReelle("x", async () => { throw new Error("404"); }));
  await assert.rejects(telechargerCarteReelle("x", async () => ({ v: 9 })));
});

test("carte réelle : nombres finis, routes jointives aux nœuds, pentes et cassures praticables", () => {
  const max = { pente: 0, cassure: 0, courbure: 0 };
  for (const r of d.routes) {
    const p = r.points; assert.ok(p.length >= 3, r.id);
    for (const [n, q] of [[r.noeudDepart, p[0]], [r.noeudArrivee, p[p.length - 1]]] as const) { const N = d.noeuds[n!]; assert.ok(Math.hypot(N.x - q.x, N.z - q.z) < 0.02 && Math.abs(N.y - q.y) < 0.02, `${r.id} : marche au nœud ${n}`); }
    for (let i = 0; i < p.length; i++) {
      assert.ok([p[i].x, p[i].y, p[i].z, p[i].tx, p[i].tz, p[i].courbure, p[i].devers, p[i].s].every(Number.isFinite), r.id); max.courbure = Math.max(max.courbure, Math.abs(p[i].courbure));
      if (!i) continue; const ds = p[i].s - p[i - 1].s, pente = (p[i].y - p[i - 1].y) / ds; assert.ok(ds > 0.5 && ds < 6.5, `${r.id} : pas ${ds}`); max.pente = Math.max(max.pente, Math.abs(pente));
      if (i > 1) max.cassure = Math.max(max.cassure, Math.abs(pente - (p[i - 1].y - p[i - 2].y) / (p[i - 1].s - p[i - 2].s)));
    }
  }
  assert.ok(max.pente < 0.14 && max.cassure < 0.13 && max.courbure < 0.12, JSON.stringify(max));
});

test("carte réelle : le sol lu par la physique suit la chaussée, sans marche ni trou", () => {
  let pires = 0, points = 0;
  for (const r of d.routes) for (let i = 2; i < r.points.length - 1; i += 3) {
    const p = r.points[i], q = r.points[i + 1]; let avant = carte.lireSol(p.x, p.z, p.y + 0.3).hauteur; points++;
    for (let k = 1; k <= 8; k++) { const x = p.x + ((q.x - p.x) * k) / 8, z = p.z + ((q.z - p.z) * k) / 8, h = carte.lireSol(x, z, p.y + 0.3).hauteur; if (Math.abs(h - avant) > 0.2) pires++; avant = h; }
  }
  assert.ok(pires / points < 0.001, `${pires} marches de plus de 20 cm pour ${points} points`);
});

test("carte réelle : réseau d'un seul tenant pour l'essentiel, itinéraire d'un bout à l'autre", () => {
  const pere = d.noeuds.map((_, i) => i), tete = (i: number): number => (pere[i] === i ? i : (pere[i] = tete(pere[i]))), L = (r: (typeof d.routes)[number]) => r.points[r.points.length - 1].s;
  for (const r of d.routes) pere[tete(r.noeudDepart!)] = tete(r.noeudArrivee!);
  const par = new Map<number, number>(); for (const r of d.routes) { const t = tete(r.noeudDepart!); par.set(t, (par.get(t) ?? 0) + L(r)); }
  assert.ok(Math.max(...par.values()) / d.longueurTotale > 0.93, `${Math.max(...par.values())} sur ${d.longueurTotale}`);
  const [a, b] = [d.departs.find((q) => q.nom === "Entrée ouest")!, d.departs.find((q) => q.nom === "Boulevard est")!], it = new Guide(d.routes).tracer(a.x, a.z, b.x, b.z);
  assert.ok(it && it.longueur > Math.hypot(a.x - b.x, a.z - b.z) && it.longueur < 9000, `${it?.longueur}`);
});

test("carte réelle : aucun bâtiment sur une chaussée, services au bord d'une route", () => {
  let touche = 0;
  for (const r of d.routes) if (r.niveau === 0) for (const p of r.points) for (const c of [-1, 0, 1]) if (d.reel!.dansBatiment(p.x - p.tz * c * (r.largeur / 2 - 0.2), p.z + p.tx * c * (r.largeur / 2 - 0.2), 0)) touche++;
  assert.equal(touche, 0, `${touche} points de chaussée sous un bâtiment`);
  for (const s of [...d.stations, ...d.garages, ...d.relais]) { assert.ok(!d.reel!.dansBatiment(s.x, s.z, 1), s.nom); assert.ok(d.routes.some((r) => r.points.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < 25)), s.nom); }
  assert.ok(d.stations.length >= 4 && d.garages.length >= 4 && d.relais.length >= 8);
});

test("carte réelle : un sous-ensemble de tuiles se convertit seul, avec les mêmes identifiants", () => {
  const k = index.tuiles[12], une = convertirCarteReelle(index, new Map([[k, tuiles.get(k)!]])), ids = new Set(d.routes.map((r) => r.id));
  assert.ok(une.routes.length > 20 && une.routes.every((r) => ids.has(r.id.split("#")[0])));
  // Un nœud n'est décrit que par une tuile
  const vus = new Set<string>(); for (const t of tuiles.values()) for (const n of t.noeuds) { assert.ok(!vus.has(n[0]), n[0]); vus.add(n[0]); }
});

test("carte réelle : 23 usagers pendant 60 s, sans accident ni blocage général", () => {
  for (const nom of ["Centre-ville", "Porte de Paris"]) {
    const dep = d.departs.find((q) => q.nom === nom)!, j = new Moto(ROADSTER), t = new TraficReseau(carte.routes, carte.noeuds); j.placer(dep.x, dep.z, dep.cap, carte.lireSol, 0); t.regler(23, dep.x, dep.z);
    const fait = t.usagers.map(() => 0); let contacts = 0;
    for (let i = 0; i < 60 * 50; i++) {
      t.pas(0.02, j); t.usagers.forEach((o, k) => { fait[k] += o.vit * 0.02; assert.ok(Number.isFinite(o.x + o.z + o.cap), "NaN"); });
      if (i % 10 === 0) for (let a = 0; a < t.usagers.length; a++) for (let b = a + 1; b < t.usagers.length; b++) if (Math.abs(t.usagers[a].x - t.usagers[b].x) < 15 && Math.abs((t.usagers[a].y ?? 0) - (t.usagers[b].y ?? 0)) < 2.5 && contactBoites(t.usagers[a], t.usagers[b])) contacts++;
    }
    const roulent = fait.filter((m) => m > 100).length; assert.equal(contacts, 0, `${nom} : ${contacts} contacts`); assert.ok(t.usagers.every((o) => o.libre <= 0), `${nom} : accident`); assert.ok(roulent >= 15, `${nom} : ${roulent} usagers sur 23 ont roulé plus de 100 m`);
  }
});
