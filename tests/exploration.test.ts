// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
// Exploration réelle : conversion par tuile, zone glissante, cache et registre, sur un petit extrait enregistré. Jamais de réseau.
import { filesSeules } from "../src/carte/largeurs.ts";
import { voieMarquee } from "../src/carte/voies.ts";
import { marquagesDeRoute } from "../src/carte/mondeProcedural.ts";
import { MarquesNettes } from "../src/carte/explo/marquesNettes.ts";
import type { TronconRoute } from "../src/carte/types.ts";
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { CarteGlissante, coinTuile, etapesTuile, nomTuile, origineDe, voisinesDe } from "../src/carte/explo/carteGlissante.ts";
import { CacheTuiles, type Fiche, type Magasin } from "../src/carte/explo/cacheTuiles.ts";
import { convertirTuile } from "../src/carte/explo/convertir.ts";
import { versDegres, versLambert } from "../src/carte/explo/projection.ts";
import { CLE_REGISTRE, MAX_LIEUX, RegistreLieux } from "../src/carte/explo/registreLieux.ts";
import { lecteur, lireCoordonnees, lireLot, type Lot, type Rectangle } from "../src/carte/explo/sourcesReelles.ts";
import type { TuileReelle } from "../src/carte/explo/tuile.ts";
import { regrouper, TuilesEnDirect, type Message } from "../src/carte/explo/tuilesEnDirect.ts";
import { TraficReseau } from "../src/trafic.ts";
import { osmSain } from "../src/carte/explo/assainir.ts";
import { controler, saine } from "../src/carte/explo/controleTuile.ts";
import { routesOsm } from "../src/carte/explo/osm.ts";
import { limiteLegale } from "../src/carte/limites.ts";

const brut = JSON.parse(fs.readFileSync(new URL("./donnees/extrait-ville.json", import.meta.url), "utf8"));
const alt = (x: number, y: number) => 60 + 18 * Math.sin(x / 700) + 12 * Math.cos(y / 520); // relief inventé, mais doux et continu
/** Ce que rendrait le réseau pour un rectangle : seulement les objets qui le touchent, dans un ordre quelconque. */
function lot(r: Rectangle, melange = false): Lot {
  const x0 = r.e * 1000 - 150, y0 = r.n * 1000 - 150, x1 = (r.e + r.le) * 1000 + 150, y1 = (r.n + r.ln) * 1000 + 150, pas = 12.5, nx = Math.round((x1 - x0) / pas), ny = Math.round((y1 - y0) / pas), h = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) h[j * nx + i] = alt(x0 + (i + 0.5) * pas, y1 - (j + 0.5) * pas);
  const plat = (c: any): number[][] => (typeof c[0] === "number" ? [c] : c.flatMap(plat)), pres = (l: any[]) => { const s = l.filter((f) => { const p = plat(f.geometry.coordinates), X = p.map((q) => q[0]), Y = p.map((q) => q[1]); return Math.max(...X) > x0 && Math.min(...X) < x1 && Math.max(...Y) > y0 && Math.min(...Y) < y1; }); return structuredClone(melange ? s.reverse() : s); };
  return { routes: pres(brut.routes), batiments: pres(brut.batiments), eaux: pres(brut.eaux), vegetation: [], habitations: structuredClone(brut.habitations), osm: [], relief: { x0, y1, pas, nx, ny, h } } as unknown as Lot;
}
const tout: Rectangle = { e: 715, n: 7006, le: 4, ln: 3 }, lues = new Map<string, TuileReelle>(), grand = lot(tout);
for (let e = 715; e < 719; e++) for (let n = 7006; n < 7009; n++) lues.set(`${e}_${n}`, convertirTuile(grand, e, n));
const O = origineDe(716_900, 7_007_500), A = "716_7007", B = "717_7007";
const jouer = (cle: string, l: ReadonlyMap<string, TuileReelle> = lues) => { const g = etapesTuile(cle, O, l, () => false); for (;;) { const r = g.next(); if (r.done) return r.value; } };
const carteAvec = (...cles: string[]) => { const c = new CarteGlissante("t", "t", O); for (const k of cles) { const { donnees, carte } = jouer(k); c.ajouter(k, donnees, carte); } return c; };
const reseau = (c: CarteGlissante) => { const cle = new Map(c.noeuds.map((n) => [n.id, n.cle])); return c.routes.map((r) => `${r.id} ${cle.get(r.noeudDepart!)} ${cle.get(r.noeudArrivee!)} ${r.points.length} ${r.points[1].x.toFixed(2)} ${r.points[1].y.toFixed(2)}`).sort(); };

test("conversion : une tuile ne dépend ni du rectangle lu ni de l'ordre des objets reçus", () => {
  assert.deepEqual(convertirTuile(lot({ e: 716, n: 7007, le: 1, ln: 1 }, true), 716, 7007), lues.get(A));
  assert.deepEqual(convertirTuile(lot({ e: 716, n: 7006, le: 2, ln: 2 }), 717, 7007), lues.get(B));
});

test("coutures : routes, carrefours et relief se rejoignent exactement au bord des deux tuiles", () => {
  const c = carteAvec(A, B), { x, z: z0 } = coinTuile(O, B), bords = c.noeuds.filter((n) => n.cle!.endsWith("c") && Math.abs(n.x - x) < 90 && n.z > z0 + 90 && n.z < z0 + 910);
  let cousus = 0; for (const n of bords) {
    const l = c.routes.filter((r) => r.noeudDepart === n.id || r.noeudArrivee === n.id); assert.deepEqual([A, B].map((k) => l.some((r) => r.id.includes(k))), [true, true], `couture ${n.cle} orpheline`); cousus++;
    for (const r of l) { const p = r.noeudDepart === n.id ? r.points[0] : r.points[r.points.length - 1]; assert.ok(Math.hypot(p.x - n.x, p.z - n.z) < 0.02 && Math.abs(p.y - n.y) < 0.02, `${r.id} décousu`); }
    for (const d of [-0.05, 0.05]) assert.ok(Math.abs(c.hauteurSol(n.x + d, n.z) - n.y) < 0.35, "marche à la couture");
  }
  assert.ok(cousus >= 3, `${cousus} coutures`);
  for (let z = z0 + 5; z < z0 + 995; z += 7) assert.ok(Math.abs(c.hauteurSol(x - 0.01, z) - c.hauteurSol(x + 0.01, z)) < 0.12, `ressaut du sol à z=${z}`);
});

test("glissement aller-retour : mêmes routes, mêmes carrefours, mêmes numéros ; et l'ordre d'arrivée ne compte pas", () => {
  const c = carteAvec(A), avant = reseau(c), num = new Map(c.noeuds.map((n) => [n.cle, n.id])); const b = jouer(B); c.ajouter(B, b.donnees, b.carte); const deux = reseau(c); assert.ok(deux.length > avant.length);
  c.retirer(A); assert.ok(c.enAttente(coinTuile(O, A).x + 500, coinTuile(O, A).z + 500)); const a = jouer(A); c.ajouter(A, a.donnees, a.carte); assert.deepEqual(reseau(c), deux); c.retirer(B); assert.deepEqual(reseau(c), avant);
  for (const n of c.noeuds) assert.equal(n.id, num.get(n.cle)); assert.deepEqual(reseau(carteAvec(B, A)), deux);
});

test("bâtiments, arbres, garages et stations : au même endroit d'où qu'on arrive", () => {
  const a = jouer(A).donnees, autre = new Map([...lues].reverse()), b = jouer(A, autre).donnees;
  assert.deepEqual(b.batiments, a.batiments); assert.deepEqual(b.arbres, a.arbres); assert.deepEqual([b.stations, b.garages, b.relais], [a.stations, a.garages, a.relais]);
});

test("circulation : les usagers traversent un glissement sans saut, et passent d'une tuile à l'autre", () => {
  const c = carteAvec(A), x = coinTuile(O, B).x - 60, z = coinTuile(O, B).z + 500, t = new TraficReseau(c.routes, c.noeuds); t.regler(14, x, z);
  const joueur = { x, z, y: 60, cap: 0, u: 0, v: 0, vitesse: 0, gabarit: { demiLargeur: 0.9, demiLongueur: 2 } } as never; for (let i = 0; i < 100; i++) t.pas(0.02, joueur, () => {});
  const avant = t.usagers.map((o) => [o.x, o.z, o.vit]), b = jouer(B); c.ajouter(B, b.donnees, b.carte); t.remplacer(c.routes, c.noeuds, x, z); t.pas(0.02, joueur, () => {});
  t.usagers.forEach((o, i) => { if (Math.abs(avant[i][0]) < 1e5) assert.ok(Math.hypot(o.x - avant[i][0], o.z - avant[i][1]) < 1.5, `usager ${i} déplacé`); });
  for (let i = 0; i < 3000; i++) t.pas(0.02, joueur, () => {}); assert.ok(t.usagers.every((o) => Number.isFinite(o.x) && Number.isFinite(o.cap)));
  assert.ok(t.usagers.some((o) => nomTuile(O, o.x, o.z) === B), "personne n'a passé la couture");
});

const memoire = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
test("registre : retour après purge du cache, par un autre bord, et carte officielle modifiée", () => {
  const s = memoire(), r1 = new RegistreLieux(s as never), t = lues.get(A)!; assert.ok(t.services.length > 0, "aucun service dans l'extrait"); assert.equal(r1.appliquer(A, t), t); const poses = jouer(A).donnees, lieux = (d: typeof poses) => [...d.stations, ...d.garages, ...d.relais].map((l) => [l.id, l.nom, l.x, l.z]);
  // Des jours plus tard : rien en cache, tuile reconvertie depuis un autre rectangle, registre relu.
  const r2 = new RegistreLieux(s as never), neuve = convertirTuile(lot({ e: 716, n: 7007, le: 2, ln: 1 }, true), 716, 7007), l2 = new Map(lues).set(A, r2.appliquer(A, neuve)), revus = lieux(jouer(A, l2).donnees); lieux(poses).forEach((l, i) => { assert.deepEqual(revus[i].slice(0, 2), l.slice(0, 2)); assert.ok(Math.hypot(Number(revus[i][2]) - Number(l[2]), Number(revus[i][3]) - Number(l[3])) < 0.2); });
  // La conversion propose maintenant d'autres emplacements et d'autres noms : les lieux connus l'emportent.
  const autre: TuileReelle = { ...neuve, services: neuve.services.map(([g, id, i, c, n, x]) => [g, id, Math.max(3, i - 6), c, `${n} (nouveau)`, x] as never) }, garde = r2.appliquer(A, autre), l3 = lieux(jouer(A, new Map(lues).set(A, garde)).donnees); lieux(poses).forEach((l, i) => { assert.equal(l3[i][1], l[1]); assert.ok(Math.hypot(Number(l3[i][2]) - Number(l[2]), Number(l3[i][3]) - Number(l[3])) < 6, `${l[1]} déplacé`); });
  assert.ok(CLE_REGISTRE.startsWith("b3d.")); JSON.parse(s.getItem(CLE_REGISTRE)!); // compris dans la sauvegarde en fichier
});

test("registre : borné, et les lieux visités partent en dernier", () => {
  const s = memoire(), r = new RegistreLieux(s as never), t = lues.get(A)!; r.appliquer(A, t); const [, , lat, lon] = r.dans(A)[0]; assert.ok(r.visiter(lon, lat)); for (let i = 0; i < 400; i++) r.appliquer(`${300 + i}_6800`, t); assert.ok(r.taille <= MAX_LIEUX && r.taille > MAX_LIEUX / 2); assert.ok(r.dans(A).length > 0, "le lieu visité a été oublié"); assert.ok(s.getItem(CLE_REGISTRE)!.length < 100_000);
});

class MagasinMemoire implements Magasin {
  f = new Map<string, Fiche>(); t = new Map<string, string>();
  async fiches() { return [...this.f.values()].map((x) => ({ ...x })); } async lire(k: string) { return this.t.get(k); } async ecrire(f: Fiche, x?: string) { this.f.set(f.cle, { ...f }); if (x !== undefined) this.t.set(f.cle, x); } async effacer(l: string[]) { for (const k of l) { this.f.delete(k); this.t.delete(k); } }
}
test("cache : borné en taille, la tuile la moins récemment vue part la première", async () => {
  let h = 1e12; const m = new MagasinMemoire(), t = lues.get(A)!, un = JSON.stringify(t).length, c = new CacheTuiles(m, un * 3.5, () => h);
  for (const k of ["a", "b", "c"]) { h += 1e6; await c.ecrire(k, t); } h += 1e6; assert.ok(await c.lire("a")); h += 1e6; await c.ecrire("d", t); assert.deepEqual([...m.t.keys()].sort(), ["a", "c", "d"]); assert.ok((await c.taille()) <= un * 3.5);
  assert.deepEqual((await new CacheTuiles(m, un * 3.5, () => h).lire("d"))!.t, t); m.t.set("d", "{abîmé"); assert.equal(await c.lire("d"), null); assert.equal(m.t.has("d"), false);
});

test("lecture en direct : requêtes groupées, cache d'abord, reprise après une panne", async () => {
  assert.deepEqual(regrouper(voisinesDe(A)), { e: 715, n: 7006, le: 3, ln: 3 }); const recus: Message[] = [], cache = new CacheTuiles(new MagasinMemoire()); let appels = 0, panne = true;
  const lire = async (url: string) => { appels++; if (panne) throw new Error("hors ligne"); if (url.includes("wms-r")) { const u = new URL(url), n = Number(u.searchParams.get("WIDTH")) * Number(u.searchParams.get("HEIGHT")); return new Float32Array(n).fill(50).buffer; } return new TextEncoder().encode(JSON.stringify({ features: url.includes("troncon_de_route") ? brut.routes : [], elements: [] })).buffer as ArrayBuffer; };
  const s = new TuilesEnDirect(lire, cache, (m) => recus.push(m), async (ms) => { if (ms > 1000) panne = false; await new Promise((r) => setImmediate(r)); }); s.demander(voisinesDe(A)); for (let i = 0; i < 3000 && recus.filter((m) => m.genre === "tuile").length < 9; i++) await new Promise((r) => setTimeout(r, 2));
  assert.ok(recus.some((m) => m.genre === "etat" && m.etat === "panne")); assert.equal(recus.filter((m) => m.genre === "tuile" && m.source === "reseau").length, 9); await new Promise((r) => setTimeout(r, 30)); const n = appels; assert.ok(n < 20, `${n} requêtes`);
  const deux: Message[] = [], s2 = new TuilesEnDirect(lire, cache, (m) => deux.push(m), async () => {}); s2.demander(voisinesDe(A)); for (let i = 0; i < 1000 && deux.length < 9; i++) await new Promise((r) => setTimeout(r, 2)); assert.ok(deux.every((m) => m.genre === "tuile" && m.source === "cache")); assert.equal(appels, n);
});

test("lecture : reprises espacées, et rien d'autre que la demande dans les en-têtes", async () => {
  const pauses: number[] = []; let k = 0, vu: RequestInit | undefined; const lire = lecteur(3, (async (_u: string, o: RequestInit) => { vu = o; return ++k < 3 ? new Response("", { status: 429, headers: { "retry-after": "5" } }) : new Response("ok"); }) as unknown as typeof fetch, async (ms) => void pauses.push(ms));
  assert.equal(new TextDecoder().decode(await lire("https://exemple.test/")), "ok"); assert.deepEqual(pauses, [5000, 5000]); assert.equal(vu!.referrerPolicy, "no-referrer"); assert.equal(vu!.credentials, "omit");
});

test("coordonnées : aller-retour Lambert-93 au centimètre, saisie avec virgule ou point", () => {
  for (const [lon, lat] of [[3.2345, 50.1756], [6.1294, 45.8992], [-4.4861, 48.3904], [9.45, 42.7]]) { const [e, n] = versLambert(lon, lat), [a, b] = versDegres(e, n); assert.ok(Math.abs(a - lon) < 1e-7 && Math.abs(b - lat) < 1e-7); }
  assert.deepEqual(lireCoordonnees("45,9 6,12"), { lat: 45.9, lon: 6.12 }); assert.deepEqual(lireCoordonnees("45.9, 6.12"), { lat: 45.9, lon: 6.12 }); assert.equal(lireCoordonnees("Annecy"), null); assert.equal(lireCoordonnees("12 6"), null);
});

test("données aberrantes : segment immense, NaN et hors zone ; la conversion finit vite et garde les routes", () => {
  const sain = lot({ e: 716, n: 7007, le: 1, ln: 1 }), sale = structuredClone(sain) as Lot, modele = sale.routes[0] as any;
  const route = (c: number[][], id: string) => ({ properties: { ...modele.properties, cleabs: id }, geometry: { coordinates: c } });
  sale.routes.push(route([[716_100, 7_007_100, 0], [1e12, 7_007_100, 0]], "X1"), route([[NaN, 7_007_100, 0], [716_200, 7_007_100, 0]], "X2"), route([[9e5, 6e6, 0], [9e5 + 10, 6e6, 0]], "X3"), { properties: {} } as never);
  sale.batiments.push({ properties: { etat_de_l_objet: "En service" }, geometry: { coordinates: [[[[716_000, 7_007_000], [1e12, 7_007_000], [716_000, 1e12], [716_000, 7_007_000]]]] } } as never);
  sale.eaux.push({ properties: {}, geometry: { coordinates: [[[[-1e15, -1e15], [1e15, -1e15], [1e15, 1e15], [-1e15, -1e15]]]] } } as never);
  const [lon, lat] = versDegres(716_500, 7_007_500);
  sale.osm = [{ type: "way", tags: { highway: "primary", maxspeed: "70" }, geometry: [{ lat: -80, lon: -170 }, { lat, lon }, { lat: NaN, lon }, { lat: 80, lon: 170 }] }, { type: "node", tags: { highway: "stop" }, lat: Infinity, lon }, { type: "way", tags: {}, geometry: "x" }];
  const t0 = performance.now(), t = convertirTuile(sale, 716, 7007);
  assert.ok(performance.now() - t0 < 3000); assert.ok(saine(t)); assert.equal(t.routes.length, convertirTuile(sain, 716, 7007).routes.length);
});

test("voies OpenStreetMap : un long segment qui traverse la tuile est coupé à sa fenêtre, pas jeté", () => {
  const [a, b] = versDegres(700_000, 7_007_500), [c, d] = versDegres(740_000, 7_007_500);
  const l = osmSain([{ type: "way", tags: {}, geometry: [{ lat: b, lon: a }, { lat: d, lon: c }] }], 716_000, 7_007_000, 1000);
  assert.equal(l.length, 1); const x = l[0].geometry.map((g: { lat: number; lon: number }) => versLambert(g.lon, g.lat)[0]);
  assert.ok(x[0] > 715_700 && x[0] < 715_900 && x[1] > 717_100 && x[1] < 717_300, String(x));
});

test("cache relu : une tuile aux valeurs aberrantes est effacée", async () => {
  const m = new MagasinMemoire(), c = new CacheTuiles(m), t = structuredClone(lues.get(A)!); t.eaux.push([0, -1e12, 0, 1e12, 0, 0, 1e12]);
  await c.ecrire("x", t); assert.equal(await c.lire("x"), null); assert.equal(m.t.has("x"), false);
});

/** Petit quartier inventé, au format d'OpenStreetMap : la voie de tout le relevé hors de France. */
function quartier() {
  const X = 716_000, Y = 7_007_000, geo = (x: number, y: number) => { const [lon, lat] = versDegres(X + x, Y + y); return { lat, lon }; };
  const ids = new Map<string, number>(), id = (x: number, y: number) => ids.get(`${x},${y}`) ?? (ids.set(`${x},${y}`, ids.size + 1), ids.size);
  let w = 100; const voie = (tags: object, ...p: [number, number][]) => ({ type: "way", id: w++, tags, nodes: p.map(([x, y]) => id(x, y)), geometry: p.map(([x, y]) => geo(x, y)) });
  const rond: [number, number][] = Array.from({ length: 12 }, (_, i) => [Math.round(700 + 18 * Math.cos((i * Math.PI) / 6)), Math.round(500 + 18 * Math.sin((i * Math.PI) / 6))]);
  const h = (x: number): [number, number] => [x, 500];
  const elements = [
    voie({ highway: "primary", maxspeed: "70" }, h(-100), h(300)), voie({ highway: "primary" }, h(300), h(682)),
    voie({ highway: "secondary" }, [300, 200], [300, 500]), voie({ highway: "secondary" }, [300, 500], [300, 800]),
    voie({ highway: "primary", junction: "roundabout" }, ...rond, rond[0]),
    voie({ highway: "primary" }, h(718), h(950)), voie({ highway: "living_street", maxspeed: "20" }, [700, 250], rond[9]), voie({ highway: "secondary" }, rond[3], [700, 800]),
    voie({ highway: "residential", oneway: "yes" }, [300, 200], [100, 350], [300, 500]),
    voie({ highway: "trunk", bridge: "yes", layer: "1" }, [450, 300], [450, 700]),
    voie({ highway: "raceway", oneway: "yes" }, [300, 200], [400, 100], [600, 150]),
    { type: "node", id: 9999, tags: { highway: "traffic_signals" }, ...geo(300, 500) },
  ];
  return { elements, X, Y };
}

test("carrefour à feux, giratoire, pont sans carrefour, sens unique, limites et voie de vitesse sans trafic", () => {
  const { elements } = quartier(), approx = lot({ e: 715, n: 7006, le: 3, ln: 3 });
  const l = { ...approx, batiments: [], eaux: [], habitations: [], routes: routesOsm(elements, () => 50), osm: elements, approx: true } as unknown as Lot;
  const tuiles = new Map([A, ...voisinesDe(A)].map((k) => [k, controler(convertirTuile(l, ...(k.split("_").map(Number) as [number, number]))).tuile])), g = etapesTuile(A, O, tuiles, () => false); let r = g.next(); while (!r.done) r = g.next();
  const { donnees } = r.value, c = new CarteGlissante("t", "t", O); c.ajouter(A, donnees, r.value.carte);
  assert.equal(c.noeuds.filter((n) => n.feux).length, 1, "un carrefour à feux"); assert.equal(c.noeuds.filter((n) => n.giratoire).length, 1, "un giratoire");
  const ponts = c.routes.filter((q) => q.niveau > 0); assert.equal(ponts.length, 1); const libre = Math.min(...ponts[0].points.flatMap((p) => c.routes.filter((q) => q !== ponts[0] && !q.niveau).flatMap((q) => q.points.filter((u) => Math.hypot(u.x - p.x, u.z - p.z) < 3).map((u) => p.y - u.y)))); assert.ok(libre > 4 && libre < 40, `le pont passe au-dessus (${libre.toFixed(1)} m)`);
  for (const n of c.noeuds) assert.ok(!(Math.abs(n.x - (716_450 - O.e)) < 30 && Math.abs(n.z - (O.n - 7_007_500)) < 30), "aucun carrefour sous le pont");
  assert.ok(c.routes.some((q) => q.sensUnique && !q.id.startsWith("circuit") && q.importance >= 4), "rue à sens unique");
  assert.ok(c.routes.some((q) => q.affichee === 70 && limiteLegale(q) === 70)); assert.ok(c.routes.every((q) => [30, 50, 70, 80, 90, 100, 110, 130].includes(q.affichee!)), "une limitation sans panneau"); const piste = c.routes.filter((q) => q.id.startsWith("circuit-")); assert.ok(piste.length && piste.every((q) => limiteLegale(q) === null && q.sensUnique));
});

test("hors de France : sans route IGN, relief mondial et OpenStreetMap ; rien n'est demandé aux couches de l'IGN ensuite", async () => {
  const { elements } = quartier(), vus: string[] = [], texte = (o: object) => new TextEncoder().encode(JSON.stringify(o)).buffer as ArrayBuffer;
  const lire = async (url: string) => { vus.push(url); if (url.includes("data.geopf.fr/wfs")) return texte({ features: [] }); if (url.includes("overpass")) return texte({ elements }); return new ArrayBuffer(1); };
  const decoder = async () => { const data = new Uint8ClampedArray(256 * 256 * 4); for (let i = 0; i < data.length; i += 4) { data[i] = 128; data[i + 1] = 100; } return { data, width: 256, height: 256 }; };
  const l = await lireLot(lire, { e: 716, n: 7007, le: 1, ln: 1 }, lire, decoder);
  assert.ok(l.approx); assert.ok(Math.abs(l.relief.h[100] - 100) < 0.1); assert.ok(l.routes.length >= 10); assert.equal(vus.filter((u) => u.includes("wfs")).length, 1); assert.ok(!vus.some((u) => u.includes("wms-r")));
});

test("autoroute au-dessus d'une départementale : pas de carrefour, la grande route reste lisse et la petite passe dessous sans marche", () => {
  const w = quartier(), geo = (x: number, y: number) => { const [lon, lat] = versDegres(w.X + x, w.Y + y); return { lat, lon }; }, voie = (id: number, tags: object, ...p: [number, number][]) => ({ type: "way", id, tags, nodes: p.map((_, i) => id * 10 + i), geometry: p.map(([x, y]) => geo(x, y)) });
  const elements = [voie(901, { highway: "motorway", oneway: "yes", maxspeed: "130" }, [-100, 400], [1100, 640]), voie(902, { highway: "secondary" }, [480, -100], [520, 1100])];
  const l = { ...lot({ e: 715, n: 7006, le: 3, ln: 3 }), batiments: [], eaux: [], habitations: [], routes: routesOsm(elements, (x: number, y: number) => 50 + (x + y) * 0), osm: elements, approx: true } as unknown as Lot;
  const tuiles = new Map([A, ...voisinesDe(A)].map((k) => [k, controler(convertirTuile(l, ...(k.split("_").map(Number) as [number, number]))).tuile])), g = etapesTuile(A, O, tuiles, () => false); let r = g.next(); while (!r.done) r = g.next();
  const c = new CarteGlissante("t", "t", O); c.ajouter(A, r.value.donnees, r.value.carte);
  const hautes = c.routes.filter((q) => q.sensUnique), basses = c.routes.filter((q) => !q.sensUnique), P = hautes.flatMap((q) => q.points), Q = basses.flatMap((q) => q.points); assert.ok(P.length && Q.length);
  let ecart = Infinity, d = Infinity; for (const p of P) for (const q of Q) { const e = Math.hypot(p.x - q.x, p.z - q.z); if (e < d) { d = e; ecart = p.y - q.y; } }
  assert.ok(ecart > 4, `la départementale passe dessous (${ecart.toFixed(1)} m)`);
  for (const [nom, l, max] of [["autoroute", hautes, 0.06], ["départementale", basses, 0.14]] as const) for (const q of l) for (let i = 1; i < q.points.length; i++) { const a = q.points[i - 1], b = q.points[i], p = Math.abs(b.y - a.y) / Math.max(0.5, Math.hypot(b.x - a.x, b.z - a.z)); assert.ok(p < max, `${nom} : pente ${(p * 100).toFixed(0)} %`); }
});

test("autoroute à deux chaussées avec une sortie : terre-plein d'un bout à l'autre, pas de carrefour, chaussée lisse à la bretelle", () => {
  const w = quartier(), geo = (x: number, y: number) => { const [lon, lat] = versDegres(w.X + x, w.Y + y); return { lat, lon }; }, voie = (id: number, tags: object, nodes: number[], ...p: [number, number][]) => ({ type: "way", id, tags, nodes, geometry: p.map(([x, y]) => geo(x, y)) });
  const rapide = { highway: "motorway", oneway: "yes", lanes: "2", maxspeed: "130", ref: "A1" };
  const elements = [voie(901, rapide, [1, 2], [-300, 500], [500, 500]), voie(902, rapide, [2, 8], [500, 500], [900, 500]), voie(905, rapide, [8, 3], [900, 500], [1300, 500]), voie(903, rapide, [4, 5], [1300, 514], [-300, 514]),
    voie(904, { highway: "motorway_link", oneway: "yes", lanes: "1" }, [2, 6, 7, 8], [500, 500], [600, 488], [700, 470], [900, 500])];
  const l = { ...lot({ e: 715, n: 7006, le: 3, ln: 3 }), batiments: [], eaux: [], habitations: [], routes: routesOsm(elements, (x: number, y: number) => 50 + 0.02 * (x - w.X) + 0.12 * (y - w.Y - 500)), osm: elements, approx: true } as unknown as Lot;
  const tuiles = new Map([A, ...voisinesDe(A)].map((k) => [k, controler(convertirTuile(l, ...(k.split("_").map(Number) as [number, number]))).tuile])), g = etapesTuile(A, O, tuiles, () => false); let r = g.next(); while (!r.done) r = g.next();
  const { donnees, carte } = r.value, axe = donnees.routes.filter((q) => q.largeur > 15), bretelle = donnees.routes.filter((q) => q.largeur < 8); assert.ok(axe.length && bretelle.length, donnees.routes.map((q) => `${q.id} ${q.largeur}`).join());
  assert.equal(bretelle[0].bretelle, "sortie", `sens unique ${bretelle[0].sensUnique}`);
  assert.ok(axe.every((q) => q.terrePlein && !q.terrePlein.coupures.length), "terre-plein coupé"); assert.ok(!donnees.routes.some((q) => q.sensUnique && q.largeur >= 8), "chaussée restée sans terre-plein");
  const ici = (x: number) => x > w.X + 60 - O.e && x < w.X + 940 - O.e; assert.ok(axe.some((q) => q.points.some((p) => ici(p.x)))); // hors du bord de la tuile
  for (const q of axe) for (const n of [q.noeudDepart, q.noeudArrivee]) if (n !== undefined && ici(donnees.noeuds[n].x)) assert.equal(donnees.noeuds[n].rayon, 0, "carrefour en pleine voie");
  for (const q of axe) for (const p of q.points) if (ici(p.x)) for (const d of [-6, -4, 4, 6]) { const e = carte.hauteurSol(p.x - p.tz * d, p.z + p.tx * d, p.y + 0.5) - p.y; assert.ok(Math.abs(e) < 0.12 + Math.abs(p.devers * d), `bosse de ${e.toFixed(2)} m à ${d} m de l'axe (${p.x.toFixed(0)}, ${p.z.toFixed(0)})`); }
});

test("appareil au repos : la suite du trajet est rangée dans le cache sans être envoyée au jeu", async () => {
  const recus: Message[] = [], cache = new CacheTuiles(new MagasinMemoire()), [e, n] = A.split("_").map(Number), loin = `${e + 2}_${n}`;
  const lire = async (url: string) => { if (url.includes("wms-r")) { const u = new URL(url); return new Float32Array(Number(u.searchParams.get("WIDTH")) * Number(u.searchParams.get("HEIGHT"))).fill(50).buffer; } return new TextEncoder().encode(JSON.stringify({ features: url.includes("troncon_de_route") ? brut.routes : [], elements: [] })).buffer as ArrayBuffer; };
  const s = new TuilesEnDirect(lire, cache, (m) => recus.push(m), async () => { await new Promise((r) => setImmediate(r)); }); s.demander(voisinesDe(A), [], undefined, [loin]);
  for (let i = 0; i < 2000 && !(await cache.lire(loin)); i++) await new Promise((r) => setTimeout(r, 2));
  assert.ok(await cache.lire(loin)); assert.ok(!recus.some((m) => m.genre === "tuile" && m.cle === loin)); assert.equal(recus.filter((m) => m.genre === "tuile").length, 9);
});

const droite = (id: string, z0: number, z1: number, o: Partial<TronconRoute> = {}): TronconRoute => { const n = Math.round(Math.abs(z1 - z0) / 5), v = Math.sign(z1 - z0); return { id, nom: "Autoroute", zone: "", largeur: 21.4, voies: 4, vitesseMax: 130, affichee: 130, surface: "bitume", niveau: 0, importance: 1, points: Array.from({ length: n + 1 }, (_, i) => ({ x: 0, y: 0, z: z0 + v * i * 5, tx: 0, tz: v, courbure: 0, devers: 0, s: i * 5 })), ...o } as TronconRoute; };

test("autoroute au bord de la zone chargée : personne ne fait demi-tour, et la suite est prise dès qu'elle arrive", () => {
  const noeuds = [0, 1, 2].map((id) => ({ id, x: 0, z: -1000 * id, rayon: 0, voie: "passage", bras: id === 1 ? 2 : 1 })), a = droite("a", 0, -1000, { terrePlein: { demi: 1.35, coupures: [] }, noeudDepart: 0, noeudArrivee: 1 }), b = droite("b", -1000, -2000, { terrePlein: { demi: 1.35, coupures: [] }, noeudDepart: 1, noeudArrivee: 2 });
  const t = new TraficReseau([a], noeuds), j = { x: 30, z: -700, y: 0, cap: 0, vitesse: 0, u: 0, v: 0, lacet: 0, masse: 1400, gabarit: { demiLargeur: 0.9, demiLongueur: 2.1, inertie: 2200 } } as unknown as Parameters<typeof t.pas>[1]; t.regler(14, 0, -700);
  let suite = 0; const avant = new Map<number, { x: number; z: number; cap: number }>();
  for (let k = 0; k < 90 * 30; k++) {
    if (k === 45 * 30) t.remplacer([a, b], noeuds, 0, -700); t.pas(1 / 30, j, () => 0);
    t.usagers.forEach((u, i) => { const p = avant.get(i); if (p && Math.abs(u.x) < 100 && Math.hypot(u.x - p.x, u.z - p.z) < 3) /* au-delà : un autre usager, réapparu */ assert.ok(Math.cos(u.cap - p.cap) > 0.8, "demi-tour sur l'autoroute"); if (u.z < -1010 && u.z > -2000 && Math.abs(u.x) < 20) suite++; avant.set(i, { x: u.x, z: u.z, cap: u.cap }); });
  }
  assert.ok(suite > 0, "personne n'a pris la suite");
});

test("chaussée d'autoroute seule : files marquées, tenues par le maintien de voie et par les usagers", () => {
  const r = droite("s", 0, -600, { sensUnique: true, voies: 3, largeur: 11.5 }), f = filesSeules(r)!; assert.equal(f.centres.length, 3); assert.ok(f.centres[0] > 0);
  for (const c of f.centres) assert.ok(Math.abs(voieMarquee(r, c + 0.4)!.centre - c) < 1e-9);
  assert.equal(marquagesDeRoute(r, []).filter((m) => m.larg === 0.15 && Math.abs(m.lat) < 3).length > 10, true); assert.equal(filesSeules({ ...r, bretelle: "sortie" }), null); assert.equal(filesSeules({ ...r, importance: 4 }), null);
});

test("chaussées qui se recouvrent : seule la plus importante garde ses lignes", () => {
  const a = droite("a", 0, -600, { terrePlein: { demi: 1.35, coupures: [] } }), b = droite("b", 0, -600, { sensUnique: true, voies: 1, largeur: 4.5, importance: 2 }); b.points.forEach((p, i) => { p.x = Math.max(6, 2 + i * 0.25); });
  const n = new MarquesNettes([a, b]), sa = n.nettoyer(a, marquagesDeRoute(a, [])), sb = n.nettoyer(b, marquagesDeRoute(b, [])); assert.deepEqual(sa, marquagesDeRoute(a, []));
  for (const m of sb) for (const s of [m.s0 + 0.5, m.s1 - 0.5]) { const p = b.points[Math.round(s / 5)]; assert.ok(Math.abs(p.x - p.tz * m.lat) > 10.7 - 1.2, `trait à ${p.x.toFixed(1)}`); } assert.ok(sb.length > 0);
});

test("péage : l'autoroute continue sur l'esplanade que le relevé ne dessine pas", () => {
  const l = lot({ e: 716, n: 7007, le: 1, ln: 1 }), base = { importance: "1", etat_de_l_objet: "En service", acces_vehicule_leger: "A péage", sens_de_circulation: "Sens direct", position_par_rapport_au_sol: "0", cpx_numero: "A1", nature: "Type autoroutier" };
  const f = (n: number, a: number, b: number, p: object) => ({ type: "Feature", properties: { ...base, cleabs: `T${n}`, ...p }, geometry: { type: "LineString", coordinates: [[a, 7_007_500, 50], [(a + b) / 2, 7_007_500, 50], [b, 7_007_500, 50]] } });
  const plein = { fictif: false, nombre_de_voies: 3, largeur_de_chaussee: 13.5 }, vide = { fictif: true, nombre_de_voies: 0, largeur_de_chaussee: 0 };
  const t = convertirTuile({ ...l, routes: [f(1, 716_000, 716_300, plein), f(2, 716_300, 716_600, vide), f(3, 716_600, 717_100, plein)] } as unknown as Lot, 716, 7007);
  const R = jouer(A, new Map([...lues, [A, t]])).donnees.routes.filter((r) => r.importance === 1 && !r.voisine); assert.ok(R.length >= 1); for (const r of R) { assert.equal(r.voies, 3); assert.ok(r.largeur >= 13); }
  assert.ok(R.reduce((s, r) => s + r.points[r.points.length - 1].s, 0) > 950, "trou dans l'autoroute");
});
