import assert from "node:assert/strict";
import { test } from "node:test";
import { Frolements, HauteVitesse } from "../src/frolements.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { creerDegats, raclerDegats } from "../src/degats.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { TraficReseau } from "../src/trafic.ts";
import { CITADINE, GTI, VOITURES } from "../src/voitures.ts";

const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 });
const neuve = (f = GTI, u = 25) => { const v = new Voiture(f); Object.assign(v.aides, NIVEAUX.route.aides); v.placer(0, 0, 0, sol, u); return v; };
const energie = (v: Voiture) => 0.5 * v.masse * (v.vitesse ** 2 + v.vy ** 2) + v.masse * 9.81 * v.y + 0.5 * v.fiche.inertieRoulis * v.roulisV ** 2;

test("tonneau : la caisse tourne, ne s'enfonce pas, perd de l'énergie et finit immobile ou sur ses roues", () => {
  let tours = 0, roues = 0;
  for (const f of [CITADINE, GTI, ...VOITURES.slice(-4)]) for (const lat of [9, 14, 20]) {
    const v = neuve(f);
    v.v = lat; v.subirChoc(-6, lat, 0, 22);
    assert.ok(v.tonneau && v.chute);
    let e = energie(v) * 1.02, fini = -1;
    for (let i = 0; i < 12000; i++) {
      v.pas(COMMANDES_NEUTRES, sol);
      assert.ok(Number.isFinite(v.y) && Number.isFinite(v.roulis) && v.y > 0.15 && v.y < 6, `${f.nom} y ${v.y}`);
      if (v.tonneau && i % 100 === 0) { const n = energie(v); assert.ok(n < e * 1.03, `${f.nom} gagne de l'énergie : ${e.toFixed(0)} → ${n.toFixed(0)}`); e = n; }
      if (!v.tonneau && fini < 0) fini = i;
    }
    tours = Math.max(tours, v.toursTonneau);
    if (fini > 0) { roues++; assert.ok(!v.chute); }
    assert.ok(v.vitesse < 25 && (fini > 0 || v.vitesse < 0.6), `${f.nom} glisse encore à ${v.vitesse.toFixed(1)} m/s`);
    if (process.env.V) console.log(f.nom, lat, "tours", v.toursTonneau, fini > 0 ? `roues à ${(fini / 1000).toFixed(1)} s` : `roulis ${(v.roulis * 57.3).toFixed(0)}°`);
  }
  assert.ok(tours >= 1, "aucun tour complet");
});

test("choc frontal à vive allure : la voiture se soulève mais ne part pas en tonneau", () => {
  const v = neuve(GTI, 30);
  v.u = 4; v.subirChoc(-26, 1, 0, 26);
  let haut = 0; for (let i = 0; i < 3000; i++) { v.pas(COMMANDES_NEUTRES, sol); haut = Math.max(haut, v.y); }
  assert.ok(!v.tonneau && haut > GTI.cgHauteur + 0.05, `${haut}`);
});

test("trafic : une voiture percutée de travers à grande vitesse se retourne et finit posée", () => {
  const points = Array.from({ length: 300 }, (_, i) => ({ x: 0, y: 0, z: -i * 6, tx: 0, tz: -1, s: i * 6, courbure: 0, devers: 0 }));
  const t = new TraficReseau([{ id: "a", nom: "", zone: "", points, largeur: 9, voies: 2, sensUnique: false, vitesseMax: 90, surface: "bitume", niveau: 0, importance: 2 } as never]);
  const j = { x: 60, z: -600, cap: 0, u: 0, v: 0, vitesse: 0, gabarit: { demiLargeur: 0.9, demiLongueur: 2 } } as never;
  t.regler(1, 60, -600); const o = t.usagers[0]; o.type = 0;
  t.liberer(o); o.vx = 16; o.vz = 0;
  let max = 0; for (let i = 0; i < 1000; i++) { t.pas(0.01, j); if (o.vol) max = Math.max(max, Math.abs(o.vol.roulis)); }
  assert.ok(max > 1.4, `roulis ${max}`);
  assert.ok(o.vol && Math.abs(Math.sin(2 * o.vol.roulis)) < 0.1, "elle doit reposer à plat sur une face");
});

test("haute vitesse : rien sous 130 km/h, davantage quand on va plus vite, rien après une chute", () => {
  const rouler = (u: number, s: number, chute = false) => { const h = new HauteVitesse(); let g = 0; for (let i = 0; i < s * 60; i++) g += h.suivre({ u, chute } as never, 1, 1 / 60)?.gain ?? 0; return g + (h.suivre({ u: 10, chute } as never, 1, 1 / 60)?.gain ?? 0); };
  assert.equal(rouler(35, 60), 0);
  assert.ok(rouler(40, 60) > 60 && rouler(70, 60) > 2 * rouler(40, 60));
  assert.equal(rouler(60, 60, true), 0);
  assert.ok(rouler(70, 60) < 600, "la vitesse seule ne doit pas remplacer les livraisons");
  assert.equal(new Frolements().coefficient(0), 1);
});

test("tonneau : chaque tour cogne le toit et les flancs, les dégâts montent avec la violence", () => {
  const degats = (lat: number) => {
    const v = neuve(GTI), d = creerDegats(); v.v = lat; v.subirChoc(-6, lat, 0, 22);
    let toits = 0;
    for (let i = 0; i < 12000; i++) { v.pas(COMMANDES_NEUTRES, sol); for (const r of v.raclages) { toits += Number(r.toit); raclerDegats(d, r.cote, r.toit, r.v); } v.raclages.length = 0; }
    return { d, toits };
  };
  const doux = degats(12), fort = degats(20);
  assert.ok(fort.toits >= 1 && fort.toits < 40, `coups de toit : ${doux.toits}, ${fort.toits}`);
  assert.ok(fort.d.toit > 0.25 && fort.d.toit >= doux.d.toit && fort.d.total > doux.d.total && fort.d.total < 0.95, JSON.stringify([doux.d, fort.d]));
  if (process.env.V) console.log(doux, fort);
});
