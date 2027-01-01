// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { avecCampagne, campagneDe } from "../src/campagne.ts";
import { limiteEn, limiteLegale } from "../src/carte/limites.ts";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { libreDeSolide, TERRE_BATTUE } from "../src/chemins.ts";
import { avecFonds, mondeDe, obstaclesFond } from "../src/fondLieux.ts";
import { avecFourgons } from "../src/fourgonsAd.ts";
import { TRAITS } from "../src/habitations.ts";
import { construireChemin, construireMaison } from "../src/modeleHabitations.ts";
import { TraficReseau } from "../src/trafic.ts";

const [azur, essai] = [MONDES_PRETS[0], { graine: 7, id: "essai", nom: "Île d'essai" }].map((p) => { const d = genererMonde(p.graine, p.id, p.nom), avant = avecFonds(avecFourgons(construireCarteMonde(d), d), d); let mouille = false; const carte = avecCampagne(avant, d, () => mouille), C = campagneDe(carte)!; return { d, avant, carte, C, H: C.habitations, pluie: (o: boolean) => { mouille = o; } }; });
const mondes = [azur, essai], coins = (q: (typeof azur.H.maisons)[number], e = 0) => { const p = q.fond.plan!; return [0, 0.25, 0.5, 0.75, 1].flatMap((i) => [0, 0.25, 0.5, 0.75, 1].map((j) => mondeDe(q.fond.l, q.fond.x0 - e + (p.P + 2 * e) * i, p.w0 - e + (p.w1 - p.w0 + 2 * e) * j))); };

test("habitations : maisons seules, hameaux de 4 à 12 maisons, lotissements ; le tracé rangé d'avance sert encore", () => {
  const { H } = azur; assert.ok(H.reseau.rejoue, "île modifiée : relancer node outils/poserFonds.ts");
  assert.ok(H.maisons.filter((m) => m.acces === "chemin").length >= 60 && H.fermes.length >= 10 && H.liens >= 5, `${H.maisons.length} maisons, ${H.fermes.length} fermes en retrait, ${H.liens} liaisons`);
  const vieux = H.hameaux.filter((h) => !h.neuf); assert.ok(vieux.length >= 10 && H.hameaux.length - vieux.length >= 1); for (const h of H.hameaux) assert.ok(h.maisons.length >= 4 && h.maisons.length <= 12, `${h.nom} : ${h.maisons.length}`);
  assert.equal(new Set(H.hameaux.map((h) => h.nom)).size, H.hameaux.length); assert.ok(new Set(H.maisons.map((m) => m.sorte)).size >= 5);
});

test("aucune habitation isolée sans accès", () => {
  for (const { d, avant, H, C } of mondes) {
    // L'île d'essai, jamais proposée en jeu, a une maison perchée qu'aucune pente roulable n'atteint
    const perdues = H.anciennes.filter((a) => !a.chemin && avant.bordRoute!(a.x, a.z) >= 16); if (d.id === "essai") { assert.ok(perdues.length <= 1); } else for (const a of H.anciennes) assert.ok(a.chemin || avant.bordRoute!(a.x, a.z) < 16, `${d.id} : maison d'origine sans chemin en ${a.x | 0}, ${a.z | 0}`);
    // Bout du chemin sur la chaussée ou sur un autre chemin, départ à l'entrée du terrain
    for (const c of H.reseau.chemins) { const z = c.pts[c.pts.length - 1]; if (c.vers === "route") assert.ok(avant.bordRoute!(z.x, z.z) < 0.6, `${d.id} : le chemin s'arrête à ${avant.bordRoute!(z.x, z.z)} m de la route`); else assert.ok(H.reseau.chemins.some((q) => q !== c && q.pts.some((p) => Math.hypot(p.x - z.x, p.z - z.z) < 3)), `${d.id} : chemin sans issue`); }
    const depart = (x: number, z: number) => H.reseau.chemins.some((c) => Math.hypot(c.pts[0].x - x, c.pts[0].z - z) < 0.5);
    for (const m of H.maisons) { const e = mondeDe(m.fond.l, 0, m.fond.m * m.fond.plan!.acces); if (m.acces === "chemin") assert.ok(depart(e.x, e.z), `${d.id} : ${m.sorte} sans chemin`); else if (m.acces === "route") assert.ok(avant.bordRoute!(e.x, e.z) < 0.6); else assert.ok(H.reseau.pres(e.x, e.z)!.hors < 0.6, "maison loin de l'impasse"); }
    for (const f of C.fermes) assert.ok(f.fond.large > 0 ? avant.bordRoute!(f.fond.l.x, f.fond.l.z) < 0.6 : depart(f.fond.l.x, f.fond.l.z), `${d.id} : ferme sans accès`);
  }
});

test("chemins : aucun obstacle, ni eau, ni autre route, ni pente impossible ; terre battue sous les roues", () => {
  for (const { d, avant, carte, H, C, pluie } of mondes) {
    for (const m of C.massifs) C.peuplement(m);
    for (const c of H.reseau.chemins) {
      const n = c.pts.length; let yA = 0;
      c.pts.forEach((p, i) => {
        const bord = avant.bordRoute!(p.x, p.z), y = carte.hauteurSol(p.x, p.z), ou = `${d.id} : ${p.x | 0}, ${p.z | 0}`; assert.ok(y > 2.5 && !carte.estDansEau?.(p.x, p.z), `chemin dans l'eau, ${ou}`);
        if (c.matiere === "terre" && c.vers === "route" && i < n - 5) assert.ok(bord > 1.5, `chemin sur la route, ${ou}`);
        if (i) { const L = Math.hypot(p.x - c.pts[i - 1].x, p.z - c.pts[i - 1].z); if (bord > 2) assert.ok(Math.abs(y - yA) < 0.42 * L + 0.12, `marche de ${(y - yA).toFixed(2)} m, ${ou}`); } yA = y;
        // Une moto et une voiture passent partout ; à la porte, on s'arrête devant le mur
        if (Math.hypot(p.x - c.pts[0].x, p.z - c.pts[0].z) > 3.2) assert.ok(libreDeSolide(carte.autour(p.x, p.z), p.x, p.z, 1.25), `obstacle en travers, ${ou} : ${carte.autour(p.x, p.z).map((o) => o.nom).join()}`);
        for (const o of carte.autour(p.x, p.z)) if (o.forme === undefined && (o.nom === "un arbre" || o.nom === "un rocher")) assert.ok(Math.hypot(o.x - p.x, o.z - p.z) > p.e + o.r + 0.3, `${o.nom} sur le chemin, ${ou}`);
      });
      if (c.matiere === "terre") { const p = c.pts[n >> 1]; assert.equal(carte.lireSol(p.x, p.z).mu, TERRE_BATTUE[0]); pluie(true); const s = carte.lireSol(p.x, p.z); assert.ok(s.mu === TERRE_BATTUE[1] && s.gras); pluie(false); }
    }
    for (const r of d.routes.slice(0, 40)) if (r.niveau === 0) for (let i = 0; i < r.points.length; i += 7) { const q = r.points[i]; assert.equal(carte.hauteurSol(q.x, q.z), avant.hauteurSol(q.x, q.z)); }
  }
});

test("terrains des maisons : jamais sur une route, un carrefour, l'eau, une forte pente, un lieu ni un autre terrain", () => {
  for (const { d, avant, carte, C, H } of mondes) {
    const sites = [...H.maisons];
    for (const m of sites) {
      const P = coins(m), ys = P.map((p) => avant.hauteurSol(p.x, p.z)), ou = `${d.id} : ${m.sorte} en ${m.x | 0}, ${m.z | 0}`; assert.ok(Math.min(...ys) > 3 && Math.max(...ys) - Math.min(...ys) < 4.6, `${ou}, dénivelé ${(Math.max(...ys) - Math.min(...ys)).toFixed(1)}`);
      for (const p of P) assert.ok(avant.bordRoute!(p.x, p.z) > 3.4, `${ou}, à ${avant.bordRoute!(p.x, p.z).toFixed(1)} m d'une route`);
      for (const q of [...d.stations, ...d.garages, ...(d.concessions ?? []), ...d.relais, ...d.lieux, ...d.departs]) assert.ok(Math.hypot(q.x - m.x, q.z - m.z) > m.r, `${ou}, sur un lieu`);
      for (const b of d.batiments) assert.ok(Math.hypot(b.x - m.x, b.z - m.z) > Math.min(m.fond.plan!.P, 2 * TRAITS[m.sorte].w) / 2 + Math.min(b.largeur, b.profondeur) / 2, `${ou}, sur un bâtiment`);
      const dedans = (l: typeof m.fond.l, x0: number, x1: number, z0: number, z1: number) => P.some((p) => { const s = Math.sin(l.cap), c = Math.cos(l.cap), u = c * (p.x - l.x) + s * (p.z - l.z), w = c * (p.z - l.z) - s * (p.x - l.x); return u > x0 && u < x1 && w > z0 && w < z1; });
      for (const q of sites) if (q !== m && Math.hypot(q.x - m.x, q.z - m.z) < 60) assert.ok(!dedans(q.fond.l, q.fond.x0, q.fond.x0 + q.fond.plan!.P, q.fond.plan!.w0, q.fond.plan!.w1), `${ou}, chez le voisin`);
      for (const e of C.enclos) if (Math.hypot(e.x - m.x, e.z - m.z) < 80) assert.ok(!dedans(e.l, e.x0, e.x1, e.z0, e.z1), `${ou}, dans un pré`);
    }
    // Murs, clôtures et voitures arrêtent, l'allée reste libre
    for (const m of sites.slice(0, 30)) { const murs = obstaclesFond(m.fond); for (const o of murs.filter((q) => q.nom === "un bâtiment")) if (o.forme === "boite") assert.ok(!libreDeSolide(carte.autour(o.x, o.z), o.x, o.z, 0.1)); for (const u of [-0.5, 0, 0.3]) { const p = mondeDe(m.fond.l, m.fond.x0 + u, m.fond.m * m.fond.plan!.acces); assert.ok(libreDeSolide(carte.autour(p.x, p.z), p.x, p.z, 1.1), "portail fermé"); } }
  }
});

test("hameaux : 50 entre les plaques, dans les deux sens, et les usagers la respectent", () => {
  const { d, carte, H } = azur;
  for (const h of H.hameaux.filter((q) => !q.neuf)) {
    const r = d.routes.find((q) => q.id === h.route)!, P = carte.decor!.panneaux.filter((p) => p.lignes?.[0] === h.nom); assert.equal(P.filter((p) => p.fond === "agglo").length, 2, h.nom); assert.equal(P.filter((p) => p.fond === "finAgglo").length, 2, h.nom);
    assert.equal(limiteEn(r, (h.s0 + h.s1) / 2), 50); assert.equal(limiteEn(r, h.s0 - 20), limiteLegale(r));
    for (const m of h.maisons) { let s = 0, e = 1e9; for (const p of r.points) { const D = Math.hypot(p.x - m.x, p.z - m.z); if (D < e) { e = D; s = p.s; } } assert.ok(s > h.s0 && s < h.s1, `${h.nom} : maison hors des plaques`); }
    if (limiteLegale(r) !== 80) assert.ok(carte.decor!.panneaux.filter((p) => p.route === r.id && p.type === "B14" && p.valeur === limiteLegale(r)).length >= 2);
  }
  const T = new TraficReseau(carte.routes, carte.noeuds) as unknown as { routes: { r: { id: string; points: { s: number }[] }; allures: Float32Array[] }[] };
  for (const h of H.hameaux.filter((q) => !q.neuf)) { const ro = T.routes.find((q) => q.r.id === h.route)!; for (const a of ro.allures) ro.r.points.forEach((p, i) => { if (p.s > h.s0 && p.s < h.s1) assert.ok(a[i] <= 50 / 3.6 + 1e-3); }); }
});

test("décor : maisons et chemins légers, posés sur le sol", () => {
  const { carte, H } = azur, faits = new Set<string>();
  for (const m of H.maisons) { if (faits.has(m.sorte)) continue; faits.add(m.sorte); const g = construireMaison(m, carte); let n = 0; g.traverse((o) => { const q = (o as { geometry?: { index: { count: number } | null; getAttribute(k: string): { count: number } } }).geometry; if (q) n += (q.index?.count ?? q.getAttribute("position").count) / 3; }); assert.ok(n > 500 && n < 9000, `${m.sorte} : ${n} triangles`); assert.ok(g.children.length <= 3); }
  for (const c of H.reseau.chemins.slice(0, 20)) { const g = construireChemin(c, carte).geometry, p = g.getAttribute("position"); for (let i = 0; i < p.count; i++) assert.ok(Number.isFinite(p.getY(i))); assert.ok(p.count <= c.pts.length * 9);
    // Faces vers le haut : vues de dessous, elles ne se dessineraient pas
    const I = g.index!.array; let haut = 0; for (let i = 0; i < I.length; i += 3) { const [a, b, d] = [I[i], I[i + 1], I[i + 2]]; if ((p.getZ(b) - p.getZ(a)) * (p.getX(d) - p.getX(a)) - (p.getX(b) - p.getX(a)) * (p.getZ(d) - p.getZ(a)) > 0) haut++; } assert.ok(haut > I.length / 3 * 0.97, `${haut} faces sur ${I.length / 3} vers le haut`); }
});
