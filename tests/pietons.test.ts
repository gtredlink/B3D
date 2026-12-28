import { carnetOccasion, LISTE_ORGANES } from "../src/usure.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { construireCarteMonde, genererMonde, LARGEUR_TROTTOIR } from "../src/carte/mondeProcedural.ts";
import { MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { Pietons, tirerTenue, type Menace } from "../src/pietons.ts";
import { coutHopital, coutRemorquage, prixRemplacement, horsService } from "../src/valeur.ts";
import { ModelePietons } from "../src/modelePietons.ts";
import { creerDegats } from "../src/degats.ts";

const P = MONDES_PRETS[0], donnees = genererMonde(P.graine, P.id, P.nom), carte = construireCarteMonde(donnees);
const hasard = (g: number) => () => ((g = (Math.imul(g, 1664525) + 1013904223) >>> 0) / 4294967296);
const ville = () => { const p = new Pietons(carte.routes, carte.hauteurSol, hasard(7)), t = p.trottoirs[Math.floor(p.trottoirs.length / 3)], r = t.r.points[(t.i0 + t.i1) >> 1]; return { p, t, r }; };

test("piétons : la ville se peuple, ils marchent sur les trottoirs sans jamais aller sur la chaussée", () => {
  const { p, r } = ville(); assert.ok(p.trottoirs.length > 20);
  for (let i = 0; i < 60 * 40; i++) {
    p.pas(1 / 60, r.x, r.z, 40, []);
    if (i % 60 === 0) for (const g of p.gens) if (g.actif) {
      assert.ok(g.lat > 0.3 && g.lat < LARGEUR_TROTTOIR, `écart ${g.lat}`); assert.ok(carte.bordRoute!(g.x, g.z) > 0.2, "piéton sur la chaussée");
      assert.ok(Math.abs(g.y - carte.hauteurSol(g.x, g.z, g.y)) < 0.06, `pieds à ${(g.y - carte.hauteurSol(g.x, g.z, g.y)).toFixed(2)} m du sol`);
    }
  }
  assert.ok(p.gens.filter((g) => g.actif).length >= 30); assert.ok(new Set(p.gens.map((g) => g.pose)).size === 3);
  p.pas(1 / 60, 9000, 9000, 40, []); assert.equal(p.gens.filter((g) => g.actif).length, 0, "oubliés au loin");
});

test("piétons : une voiture qui remonte le trottoir ne renverse personne, une voiture garée est contournée", () => {
  for (const vitesse of [6, 14, 25, 0]) {
    const { p, t } = ville(), c = t.c, demi = t.r.largeur / 2 + 1.2; let s = vitesse ? t.s0 : (t.s0 + t.s1) / 2, contacts = 0, vus = 0;
    const lieu = (s: number) => { const q = t.r.points.reduce((a, b) => (Math.abs(b.s - s) < Math.abs(a.s - s) ? b : a)); return { x: q.x + q.tx * (s - q.s) - q.tz * demi * c, z: q.z + q.tz * (s - q.s) + q.tx * demi * c, tx: q.tx, tz: q.tz }; };
    const o = lieu(s); for (let i = 0; i < 600; i++) p.pas(1 / 60, o.x, o.z, 60, []);
    for (let i = 0; i < 60 * (vitesse ? (t.s1 - t.s0) / vitesse : 30); i++) {
      s += vitesse / 60; const q = lieu(s), m: Menace = { x: q.x, z: q.z, vx: q.tx * vitesse, vz: q.tz * vitesse, cap: Math.atan2(q.tx, -q.tz), dl: 0.9, dL: 2.1 };
      p.pas(1 / 60, q.x, q.z, 60, [m]);
      for (const g of p.gens) if (g.actif) { const dx = g.x - q.x, dz = g.z - q.z, l = Math.abs(dx * q.tx + dz * q.tz), w = Math.abs(-dx * q.tz + dz * q.tx); if (l < 12 && w < 3) vus++; if (i > 40 && l < 2.0 && w < 0.85) contacts++; }
    }
    assert.ok(vus > 0, "personne sur le passage"); assert.equal(contacts, 0, `${vitesse} m/s : ${contacts} contacts`);
  }
});

test("piétons : allures vivantes : pauses, regards, pas de côté glissé ni de volte-face instantanée", () => {
  const { p, r } = ville(), av = new Map<object, { x: number; z: number; cap: number; no: number }>(); let n = 0, arret = 0, cote = 0, rot = 0; const tetes: number[] = [];
  for (let i = 0; i < 60 * 60; i++) {
    p.pas(1 / 60, r.x, r.z, 40, []);
    for (const g of p.gens) {
      const a = av.get(g); if (g.actif && g.pose === "marche" && a?.no === g.numero) {
        n++; const dx = g.x - a.x, dz = g.z - a.z, v = Math.hypot(dx, dz) * 60, ecart = (b: number) => Math.abs(Math.atan2(Math.sin(b - g.cap), Math.cos(b - g.cap)));
        if (v < 0.1) arret++; else if (v > 0.35 && ecart(Math.atan2(dx, -dz)) > 0.8) cote++;
        rot = Math.max(rot, ecart(a.cap) * 60); tetes.push(Math.abs(g.tete));
      }
      av.set(g, { x: g.x, z: g.z, cap: g.cap, no: g.numero });
    }
  }
  assert.ok(arret / n > 0.04 && arret / n < 0.4, `à l'arrêt ${(arret / n).toFixed(2)}`); assert.ok(cote / n < 0.01, `de côté ${(cote / n).toFixed(3)}`);
  assert.ok(rot < 4, `rotation ${rot.toFixed(1)} rad/s`); assert.ok(Math.max(...tetes.slice(-5000)) > 0.25 && Math.max(...tetes.slice(-5000)) < 1.1);
});

test("piétons : hommes et femmes, tenues variées, modèle instancié borné", () => {
  const h = hasard(3), T = Array.from({ length: 200 }, () => tirerTenue(h)), f = T.filter((t) => t.femme).length;
  assert.ok(f > 70 && f < 130); assert.ok(new Set(T.map((t) => [t.jambes, t.coiffure, t.haut, t.bas, t.veste].join())).size > 150);
  assert.ok(T.every((t) => t.femme || t.jambes === "pantalon" || t.jambes === "short"));
  const { p, r } = ville(); p.pas(1 / 60, r.x, r.z, 60, []); const m = new ModelePietons(80); m.suivre(p.gens, 0);
  let tri = 0; for (const o of m.racine.children as unknown as { count: number; visible: boolean; geometry: { index: { count: number } | null; getAttribute(n: string): { count: number } } }[]) if (o.visible) tri += o.count * (o.geometry.index?.count ?? o.geometry.getAttribute("position").count) / 3;
  assert.ok(m.racine.children.length <= 24 && tri / p.gens.filter((g) => g.actif).length < 5000, `${m.racine.children.length} pièces, ${tri} triangles`); m.dispose();
});

test("dépannage : véhicule cassé reconnu, prix selon la distance, jamais plus que le portefeuille", () => {
  const d = creerDegats(); assert.ok(!horsService(d)); d.moteurCasse = true; assert.ok(horsService(d));
  const c = (m: number, a: "aucune" | "franchise" | "gratuit" = "aucune", s = 5000) => coutRemorquage(m, a, s, "difficile");
  assert.ok(c(500) >= 80 && c(8000) > c(1000) + 90); assert.equal(c(8000, "gratuit"), 0); assert.ok(c(8000, "franchise") < c(8000) * 0.6); assert.equal(c(8000, "aucune", 40), 40);
});

test("accident grave : occasion abordable, neuf bien plus cher, carnet d'occasion réparable, hôpital borné", () => {
  const r = (s: "occasion" | "neuf", a: "franchise" | "aucune" | "gratuit" = "franchise") => prixRemplacement(20_000, s, "difficile", a);
  assert.ok(r("occasion") > 500 && r("neuf") > 3 * r("occasion") && r("neuf") < 20_000 && r("neuf", "aucune") > r("neuf")); assert.equal(r("neuf", "gratuit"), 0);
  for (const g of ["voiture", "moto"] as const) for (const h of [0, 0.5, 0.999]) {
    const c = carnetOccasion(g, () => h); assert.ok(c.km > 5000);
    for (const k of LISTE_ORGANES) assert.ok(c.use[k] >= 0.2 && c.use[k] < 0.8, `${g} ${k} : ${c.use[k]}`);
  }
  assert.ok(coutHopital(5000, 1000) < 60); assert.equal(coutHopital(5000, 10), 10);
});
