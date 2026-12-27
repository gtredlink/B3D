import assert from "node:assert/strict";
import { test } from "node:test";
import { chocs } from "../src/chocs.ts";
import { construireCarteMonde, genererMonde } from "../src/carte/mondeProcedural.ts";
import { contactBoites } from "../src/physique/collisions.ts";
import { Moto } from "../src/physique/moto.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { ROADSTER } from "../src/motos.ts";
import { COUPE } from "../src/voitures.ts";
import { capPiste, lireSol, PISTE } from "../src/piste.ts";
import { Trafic, TraficReseau } from "../src/trafic.ts";

const poser = (m: Moto | Voiture, i: number, d: number, vitesse = 0) => { const p = PISTE[i]; m.placer(p.x - p.tz * d, p.z + p.tx * d, capPiste(i), lireSol, vitesse); };

test("vingt minutes de circulation dense : personne ne se touche, tout le monde avance", () => {
  const t = new Trafic(), j = new Moto(ROADSTER); poser(j, 200, 30); t.regler(24, 400);
  const fait = t.usagers.map(() => 0);
  for (let i = 0; i < 1200 * 50; i++) {
    t.pas(0.02, j); t.usagers.forEach((o, k) => { fait[k] += o.vit * 0.02; });
    if (i % 10 === 0) for (let a = 0; a < 24; a++) for (let b = a + 1; b < 24; b++) assert.equal(contactBoites(t.usagers[a], t.usagers[b]), null, `contact à ${i / 50} s`);
  }
  assert.ok(Math.min(...fait) > 15000, `${Math.min(...fait).toFixed(0)} m`);
});

test("un joueur arrêté sur la voie : ils freinent, puis le contournent sans le toucher", () => {
  const t = new Trafic(), j = new Voiture(COUPE); poser(j, 100, 2.25); t.regler(8, 200);
  let passes = 0; const avant = t.usagers.map((o) => o.s);
  for (let i = 0; i < 780 * 100; i++) {
    t.pas(0.01, j); assert.equal(chocs(j, t, () => []), 0, `choc à ${i / 100} s`);
    t.usagers.forEach((o, k) => { if (o.sens > 0 && avant[k] < 200 && o.s >= 200 && o.s < 260) passes++; avant[k] = o.s; });
  }
  assert.ok(passes >= 7, `${passes} passages`);
});

test("moto contre voiture : la quantité de mouvement est conservée et la moto tombe", () => {
  const t = new Trafic(), j = new Moto(ROADSTER); t.regler(1, 0); const o = t.usagers[0];
  Object.assign(o, { x: 0, z: -5, cap: 0, vx: 0, vz: 0 }); j.placer(0, -5 + o.dL + 1, 0, () => ({ hauteur: 0, mu: 1, roulement: 0 }), 20);
  const p = j.masse * 20; const vn = chocs(j, t, () => []);
  assert.ok(vn > 19); assert.ok(j.chute); assert.ok(Math.abs(j.masse * j.u - o.m * o.vz - p) < 1); assert.ok(o.libre > 0);
});

test("un rail arrête la voiture à toute vitesse, sans être traversé", () => {
  for (const v of [5, 20, 55]) {
    const j = new Voiture(COUPE), t = new Trafic(), plat = () => ({ hauteur: 0, mu: 1, roulement: 0.015 }); j.placer(0, 0, 0, plat, v);
    const mur = Array.from({ length: 40 }, (_, i) => ({ x: -10 + i * 0.5, z: -20, r: 0.35, nom: "le rail" }));
    for (let i = 0; i < 6000; i++) { j.pas(COMMANDES_NEUTRES, plat); if (i % 5 === 0) chocs(j, t, () => mur); }
    assert.ok(j.z > -20, `${v} m/s : z ${j.z}`);
  }
});

test("TraficReseau : collision frontale entre deux voitures du trafic sans traversée", () => {
  const d = genererMonde(42, "azur", "Grande Île d'Azur");
  const carte = construireCarteMonde(d, () => false);
  const dep = carte.depart();

  const tr = new TraficReseau(carte.routes);
  tr.regler(2, dep.x, dep.z);
  const [a, b] = tr.usagers;
  // Garde B sur son segment réel (arrêtée) et place le joueur à proximité pour éviter le despawn
  // Deux berlines, quel que soit le tirage des modèles
  for (const o of [a, b]) Object.assign(o, { type: 1, m: 1480, I: 3020, dl: 0.91, dL: 2.3 });
  Object.assign(b, { vx: 0, vz: 0, w: 0, libre: 0, vit: 0 });
  const sx = Math.sin(b.cap), sz = -Math.cos(b.cap);
  const j = new Voiture(COUPE);
  j.placer(b.x + 60, b.z + 60, 0, carte.lireSol, 0);
  // Lance A en glissade frontale à 35 m/s droit dans B selon l'axe de B
  Object.assign(a, { x: b.x + sx * 4.8, z: b.z + sz * 4.8, cap: b.cap + Math.PI, vx: -sx * 35, vz: -sz * 35, w: 0, libre: 0.1 });
  const pInit = (a.m * a.vx + b.m * b.vx) * -sx + (a.m * a.vz + b.m * b.vz) * -sz;

  let maxVn = 0;
  let collisions = 0;
  for (let i = 0; i < 30; i++) {
    tr.pas(0.01, j, (_ua, _ub, _c, vn) => {
      collisions++;
      if (vn > maxVn) maxVn = vn;
    });
  }
  const vB = b.vx * -sx + b.vz * -sz;
  const pFin = (a.m * a.vx + b.m * b.vx) * -sx + (a.m * a.vz + b.m * b.vz) * -sz;
  assert.ok(collisions >= 1, "le choc entre usagers doit déclencher le callback");
  assert.ok(maxVn > 15, `choc violent attendu : vn=${maxVn.toFixed(1)}`);
  assert.ok(a.libre > 0 && b.libre > 0, "les deux voitures passent en libre après l'impact");
  assert.ok(vB > 5, `quantité de mouvement transférée à B : vB=${vB.toFixed(2)}`);
  assert.ok(pInit > 0 && pFin > 0, `conservation du sens de la quantité de mouvement : pInit=${pInit.toFixed(0)} pFin=${pFin.toFixed(0)}`);
  assert.equal(contactBoites(a, b), null, "les deux voitures doivent rester séparées sans se traverser");
});

test("TraficReseau : 2 minutes de circulation sur Grande Île d'Azur sans NaN ni chevauchement fantôme", () => {
  const d = genererMonde(42, "azur", "Grande Île d'Azur");
  const carte = construireCarteMonde(d, () => false);
  const dep = carte.depart();
  const j = new Voiture(COUPE);
  j.placer(dep.x, dep.z, dep.cap, carte.lireSol, 0);

  const tr = new TraficReseau(carte.routes);
  tr.regler(24, dep.x, dep.z);
  let chevauchements = 0;
  for (let i = 0; i < 120 * 20; i++) {
    tr.pas(0.05, j);
    for (const o of tr.usagers) {
      assert.ok(Number.isFinite(o.x) && Number.isFinite(o.z) && Number.isFinite(o.vit));
    }
    if (i % 4 === 0) {
      for (let a = 0; a < tr.usagers.length; a++) {
        for (let b = a + 1; b < tr.usagers.length; b++) {
          const c = contactBoites(tr.usagers[a], tr.usagers[b]);
          if (c && c.prof > 0.35) chevauchements++;
        }
      }
    }
  }
  assert.ok(chevauchements <= 2, `trop de chevauchements profonds persistants : ${chevauchements}`);
});

test("accident : l'épave reste une à deux minutes devant le joueur, puis libère la route", () => {
  const d = genererMonde(42, "azur", "Grande Île d'Azur"), carte = construireCarteMonde(d), tr = new TraficReseau(carte.routes), j = new Voiture(COUPE);
  const p = carte.routes[0].points[40]; j.placer(p.x, p.z, 0, carte.lireSol, 0); tr.regler(12, p.x, p.z);
  const o = tr.usagers.find((u) => Math.hypot(u.x - p.x, u.z - p.z) < 600)!; tr.liberer(o); Object.assign(o, { vx: 0, vz: 0, w: 0 });
  j.placer(o.x + 25, o.z + 25, 0, carte.lireSol, 0);
  const x = o.x, z = o.z; let fin = 0;
  for (let t = 0; t < 170 && !fin; t += 0.05) { tr.pas(0.05, j); if (!o.libre) fin = t; }
  assert.ok(fin >= 58, `partie au bout de ${fin.toFixed(0)} s`); assert.ok(fin <= 155, `encore là après ${fin.toFixed(0)} s`);
  assert.ok(Math.hypot(o.x - x, o.z - z) > 5, "la voiture repart ailleurs");
});
