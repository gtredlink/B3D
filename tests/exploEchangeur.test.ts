// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
// Exploration : tunnels et bretelles, sur un lieu inventé (nationale à deux chaussées sous une colline, puis une sortie et une entrée). Jamais de réseau.
import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { CarteGlissante, etapesTuile, origineDe } from "../src/carte/explo/carteGlissante.ts";
import { convertirTuile } from "../src/carte/explo/convertir.ts";
import type { Lot } from "../src/carte/explo/sourcesReelles.ts";
import { SolTuile } from "../src/carte/explo/solTuile.ts";
import { HAUT_TUBE, Tunnels } from "../src/carte/explo/tunnels.ts";
import { voieLente } from "../src/carte/largeurs.ts";
import type { TuileReelle } from "../src/carte/explo/tuile.ts";
import type { PointRoute, TronconRoute } from "../src/carte/types.ts";
import { testerObstacle } from "../src/chocs.ts";

const E0 = 716_000, N0 = 7_007_000, lis = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Plateau à 60 m, colline de 12 m entre x = 180 et x = 420, creusée par personne : la nationale passe dessous. */
const relief = (e: number) => 60 + 12 * lis(180, 215, e - E0) * (1 - lis(385, 420, e - E0));
let num = 1; const route = (pts: [number, number][], p: Record<string, unknown>, z = 60) => ({ properties: { cleabs: `TRONROUT${String(num++).padStart(12, "0")}`, nature: "Route à 1 chaussée", importance: "4", fictif: false, position_par_rapport_au_sol: "0", etat_de_l_objet: "En service", nombre_de_voies: 2, largeur_de_chaussee: 6, sens_de_circulation: "Double sens", acces_vehicule_leger: "Libre", ...p }, geometry: { type: "LineString", coordinates: pts.map(([x, y]) => [E0 + x, N0 + y, z]) } });
const double = { nature: "Route à 2 chaussées", importance: "2", nombre_de_voies: 2, largeur_de_chaussee: 7, sens_de_circulation: "Sens direct" }, sous = { ...double, position_par_rapport_au_sol: "-1" }, br = { nature: "Bretelle", importance: "3", nombre_de_voies: 1, largeur_de_chaussee: 5, sens_de_circulation: "Sens direct" };
// Vers l'est : chaussée sud (y = 495) ; vers l'ouest : chaussée nord (y = 505). Sortie vers le sud-est à x = 700, entrée vers l'ouest à x = 640.
const routes = [
  route([[-900, 495], [200, 495]], double), route([[200, 495], [400, 495]], sous), route([[400, 495], [700, 495]], double), route([[700, 495], [1900, 495]], double),
  route([[1900, 505], [640, 505]], double), route([[640, 505], [400, 505]], double), route([[400, 505], [200, 505]], sous), route([[200, 505], [-900, 505]], double),
  route([[700, 495], [740, 489], [790, 465], [830, 420], [850, 300]], br), route([[850, 700], [830, 580], [790, 535], [740, 512], [640, 505]], br),
  route([[850, 300], [1000, 250], [1900, 250]], {}), route([[850, 300], [300, 300], [300, 700], [850, 700]], {}, 60), route([[850, 700], [1900, 700]], {}), route([[300, 300], [-900, 300]], {}),
];
for (const f of routes) for (const c of f.geometry.coordinates) if (f.properties.position_par_rapport_au_sol === "0" && f.properties.importance === "4") c[2] = relief(c[0]);
function lot(): Lot {
  const x0 = E0 - 1150, y1 = N0 + 2150, pas = 12.5, n = Math.round(3300 / pas), h = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = relief(x0 + (i + 0.5) * pas);
  return { routes, batiments: [], eaux: [], vegetation: [], habitations: [], communes: [], peages: [], osm: [], relief: { x0, y1, pas, nx: n, ny: n, h } } as unknown as Lot;
}
const L = lot(), lues = new Map<string, TuileReelle>(); for (let e = 715; e < 718; e++) for (let n = 7006; n < 7009; n++) lues.set(`${e}_${n}`, convertirTuile(L, e, n));
const O = origineDe(E0 + 500, N0 + 500), g = etapesTuile("716_7007", O, lues, () => false); let r = g.next(); while (!r.done) r = g.next();
const { donnees, carte } = r.value, G = new CarteGlissante("t", "t", O); G.ajouter("716_7007", donnees, carte); const X = (x: number) => E0 + x - O.e, Z = (y: number) => O.n - N0 - y;
const auto = (x: number, z: number, cap: number) => ({ x, z, cap, dl: 0.95, dL: 2.2, demiLargeur: 0.95, demiLongueur: 2.2, vx: 0, vz: 0, lacet: 0, masse: 1400, inertie: 2200 }) as unknown as Parameters<typeof testerObstacle>[0];
/** Suit une ligne tous les mètres : hauteurs lues sous la voiture, et premier obstacle touché. */
function suivre(l: { x: number; z: number }[], y0: number) { const ys: number[] = []; let y = y0, choc = ""; for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], m = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.z - a.z))); for (let k = 0; k < m; k++) { const x = a.x + ((b.x - a.x) * k) / m, z = a.z + ((b.z - a.z) * k) / m; y = G.lireSol(x, z, y + 0.5).hauteur; ys.push(y); for (const o of G.autour(x, z)) if (!choc && !o.casse && testerObstacle(auto(x, z, Math.atan2(b.x - a.x, a.z - b.z)), o, y)) choc = o.nom; } } return { ys, choc }; }

test("tunnel : chaussée continue dessous, colline et rue intactes dessus, parois sans plafond invisible", () => {
  const t = G.routes.filter((q) => q.niveau < 0); assert.equal(t.length, 1); assert.ok(t[0].terrePlein && t[0].voies === 4, "une cloison sépare les deux sens"); assert.ok(donnees.explo!.tunnels!.tetes.length === 2);
  // Dans chaque sens, du plein air au plein air : ni marche, ni mur.
  for (const s of [-1, 1]) { const xs = Array.from({ length: 60 }, (_, i) => 100 + i * 7), l = (s < 0 ? xs : [...xs].reverse()).map((x) => ({ x: X(x), z: Z(500 + s * 6.6) })), { ys, choc } = suivre(l, 60); assert.equal(choc, ""); assert.ok(ys.every((y, i) => !i || Math.abs(y - ys[i - 1]) < 0.12), "marche"); assert.ok(Math.max(...ys) < 62, "la voiture est remontée sur la colline"); }
  // Au-dessus : la rue et l'herbe restent au niveau de la colline.
  assert.ok(Math.abs(carte.hauteurSol(X(300), Z(500)) - 72) < 1.2, `rue à ${carte.hauteurSol(X(300), Z(500))}`); assert.ok(carte.hauteurSol(X(340), Z(500)) > 60 + HAUT_TUBE, "pelouse effondrée dans le tunnel"); assert.equal(suivre([{ x: X(300), z: Z(440) }, { x: X(300), z: Z(560) }], 72).choc, "");
  const d = carte.tunnelEn!(X(300), Z(494), 61)!; assert.ok(d && d.cloison && d.demi > 8); assert.equal(carte.tunnelEn!(X(300), Z(494), 73), null); assert.equal(G.tunnelEn!(X(600), Z(494), 61), null);
  // La paroi arrête, à la bonne hauteur seulement.
  const mur = (y: number) => G.autour(X(340), Z(500 - d.demi)).some((o) => testerObstacle(auto(X(340), Z(500 - d.demi), 1.57), o, y)); assert.ok(mur(60.2)); assert.ok(!mur(72), "mur invisible sur la pelouse");
});

test("sortie et entrée : raccordées par une voie d'accès, sans carrefour, sans rien dans le passage", () => {
  const b = G.routes.filter((q) => q.bretelle); assert.equal(b.length, 2);
  for (const q of b) {
    const sortie = q.bretelle === "sortie", k = (sortie ? q.noeudDepart : q.noeudArrivee)!, nd = G.noeuds.find((n) => n.id === k)!; assert.equal(nd.rayon, 0, "plateau de carrefour au milieu de la voie rapide"); assert.equal(nd.voie, sortie ? "divergence" : "insertion");
    const axe = G.routes.filter((v) => v.terrePlein && v.niveau === 0 && (v.noeudDepart === k || v.noeudArrivee === k)); assert.ok(axe.some((v) => v.voieAcces), "pas de voie d'accès");
    // De la voie de droite à la bretelle (ou l'inverse), en biais sur 60 m.
    const P = sortie ? q.points : [...q.points].reverse(), s = sortie ? -1 : 1, voie = Array.from({ length: 12 }, (_, i) => ({ x: X((sortie ? 700 : 640) + (sortie ? -1 : -1) * (120 - i * 10)), z: Z(500 + s * (6.6 + (3.6 * i) / 11)) })), l = [...voie, ...P.filter((p) => p.s >= 0).map((p) => ({ x: p.x, z: p.z }))]; if (!sortie) l.reverse();
    const { ys, choc } = suivre(l, 60); assert.equal(choc, "", `${q.bretelle} : ${choc}`); assert.ok(ys.every((y, i) => !i || Math.abs(y - ys[i - 1]) < 0.16), `marche dans la ${q.bretelle}`);
  }
  assert.ok(carte.decor.zebras.length > 4, "pas de zébra au nez");
});

test("trois files relevées sur une chaussée trop étroite : la voie de droite tient sur la route, et loin de la paroi du tunnel", () => {
  const M = { ...L, routes: L.routes.map((f) => { const q = f as unknown as { properties: Record<string, unknown> }; return q.properties.nature === "Route à 2 chaussées" ? { ...q, properties: { ...q.properties, nombre_de_voies: 3, largeur_de_chaussee: 8.5 } } : q; }) } as unknown as Lot;
  const T = new Map<string, TuileReelle>(); for (let e = 715; e < 718; e++) for (let n = 7006; n < 7009; n++) T.set(`${e}_${n}`, convertirTuile(M, e, n)); const g = etapesTuile("716_7007", O, T, () => false); let r = g.next(); while (!r.done) r = g.next(); const C = r.value.carte, axes = r.value.donnees.routes.filter((q) => q.terrePlein); assert.ok(axes.some((q) => q.niveau < 0 && q.voies === 6));
  for (const q of axes) assert.ok(voieLente(q) + 1.75 <= q.largeur / 2, `${q.id} : voie de droite jusqu'à ${voieLente(q) + 1.75} m, chaussée jusqu'à ${q.largeur / 2} m`);
  // Un conducteur qui s'écarte d'un mètre du milieu de la voie ne frotte pas la paroi.
  const t = axes.find((q) => q.niveau < 0)!; for (const p of t.points) for (const c of [1, -1]) { const d = c * (voieLente(t) + 1), x = p.x - p.tz * d, z = p.z + p.tx * d; for (const o of C.autour(x, z)) assert.equal(testerObstacle(auto(x, z, Math.atan2(p.tx, -p.tz)), o, p.y + 0.2), null, o.nom); }
});

test("rue trop basse au-dessus d'un tunnel, fourche souterraine : la rue reste libre, aucune paroi en travers, aucun trou dans le coin", () => {
  const ligne = (id: string, niveau: number, l: number, pts: [number, number, number][], a?: number, b?: number) => { let s = 0; const points: PointRoute[] = pts.flatMap(([x, y, z], i) => { if (!i) return [[x, y, z]]; const [X0, Y0, Z0] = pts[i - 1], n = Math.round(Math.hypot(x - X0, z - Z0) / 5); return Array.from({ length: n }, (_, k) => [X0 + ((x - X0) * (k + 1)) / n, Y0 + ((y - Y0) * (k + 1)) / n, Z0 + ((z - Z0) * (k + 1)) / n]); }).map(([x, y, z], i, t) => { const u = t[Math.max(0, i - 1)], v = t[Math.min(t.length - 1, i + 1)], L = Math.hypot(v[0] - u[0], v[2] - u[2]); if (i) s += Math.hypot(x - u[0], z - u[2]); return { x, y, z, tx: (v[0] - u[0]) / L, tz: (v[2] - u[2]) / L, courbure: 0, devers: 0, s }; }); return { id, nom: id, points, largeur: l, voies: 2, niveau, noeudDepart: a, noeudArrivee: b, importance: 3, sensUnique: false, surface: "bitume" } as unknown as TronconRoute; };
  const T = new Tunnels([ligne("t1", -1, 7, [[0, 30, 0], [100, 30, 0]], 1, 2), ligne("t2", -1, 7, [[100, 30, 0], [200, 30, 0]], 2, 3), ligne("t3", -1, 5, [[100, 30, 0], [100, 30, 90]], 2, 4), ligne("rue", 0, 6, [[50, 34, -60], [50, 34, 60]])]), obs = T.obstacles();
  // La rue passe 4 m au-dessus du sol du tunnel : elle n'y tombe pas et n'y heurte rien ; loin d'elle, le tube a toute sa hauteur.
  for (let z = -20; z <= 20; z++) { assert.equal(T.dedans(50, z, 34), null, `la rue tombe dans le tunnel à z = ${z}`); for (const o of obs) assert.equal(testerObstacle(auto(50, z, 0), o, 34), null, `paroi en travers de la rue à z = ${z}`); } assert.ok(T.dedans(50, 0, 30.6)); assert.equal(T.en(150, 0)!.haut, HAUT_TUBE);
  // De t1 vers t3, en tournant au coin : toujours dans le tunnel, sans rien heurter.
  const l = [[60, 1.7], [88, 1.2], [95, 1], [98.5, 2.5], [100, 6], [100, 12], [100, 60]]; for (let i = 1; i < l.length; i++) for (let k = 0; k < 20; k++) { const x = l[i - 1][0] + ((l[i][0] - l[i - 1][0]) * k) / 20, z = l[i - 1][1] + ((l[i][1] - l[i - 1][1]) * k) / 20; assert.ok(T.dedans(x, z, 30.5), `trou en ${x}, ${z}`); for (const o of obs) assert.equal(testerObstacle(auto(x, z, Math.atan2(l[i][0] - l[i - 1][0], l[i - 1][1] - l[i][1])), o, 30.2), null, `paroi en ${x.toFixed(1)}, ${z.toFixed(1)}`); }
  assert.ok(obs.some((o) => testerObstacle(auto(100, -6.3, 0), o, 30.2)), "la salle de la fourche est fermée en face");
});

test("tunnel : le bord des carrés de terrain ne pend pas à travers le plafond, et les panneaux de la route souterraine sont au mur", () => {
  const T = donnees.explo!.tunnels!, groupe = new THREE.Group(), sol = new SolTuile(donnees, carte, null as unknown as THREE.Material, groupe); for (const fin of [true, false]) for (let k = 0; k < 16; k++) for (const _ of sol.carre(k, fin)); let vus = 0;
  // La limite entre deux carrés (x = 250) coupe le tunnel : chaque triangle de terrain y est relevé point par point.
  groupe.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (!g) return; const p = g.getAttribute("position").array, q = g.index!.array; for (let i = 0; i < q.length; i += 3) { const [A, B, C] = [q[i], q[i + 1], q[i + 2]].map((s) => [p[s * 3], p[s * 3 + 1], p[s * 3 + 2]]); for (const [u, v] of [[1 / 3, 1 / 3], [0.1, 0.1], [0.8, 0.1], [0.1, 0.8]]) { const [x, y, z] = [0, 1, 2].map((d) => A[d] * u + B[d] * v + C[d] * (1 - u - v)), t = T.en(x, z, -1); if (!t || t.s < 12 || t.r.points.at(-1)!.s - t.s < 12) continue; vus++; assert.ok(y > t.y + t.haut - 0.01 || y < t.y - 0.1, `terrain à ${(y - t.y).toFixed(2)} m dans le tunnel, en ${x.toFixed(0)}, ${z.toFixed(0)}`); } } });
  assert.ok(vus > 100, `${vus} points`);
  const ids = new Set(T.routes.map((r) => r.id)), dessous = carte.decor!.panneaux.filter((p) => ids.has(p.route!)); for (const p of dessous) { const t = T.en(p.x, p.z, 0.1); assert.ok(t && p.type !== "D" && Math.abs(p.y - t.y) < 0.3 && Math.abs(t.lat) > t.r.largeur / 2 + 0.3, `${p.type} à ${p.y.toFixed(1)} m`); }
  assert.ok(dessous.length, "aucun panneau de limite dans le tunnel");
});
