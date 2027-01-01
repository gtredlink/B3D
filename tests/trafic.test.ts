// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import { KLAXON_COINCE } from "../src/trafic.ts";
import { coteDe } from "../src/marche.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { chocs } from "../src/chocs.ts";
import { construireCarteMonde, genererMonde } from "../src/carte/mondeProcedural.ts";
import { contactBoites, corpsDe } from "../src/physique/collisions.ts";
import { Moto } from "../src/physique/moto.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { ROADSTER } from "../src/motos.ts";
import { COUPE } from "../src/voitures.ts";
import { capPiste, lireSol, PISTE } from "../src/piste.ts";
import { Trafic, TraficReseau, TYPES } from "../src/trafic.ts";
import { VOITURES } from "../src/voitures.ts";
import { prixVehicule } from "../src/valeur.ts";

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

test("trafic : roues avant braquées selon le virage décrit, caisse sans glissade au droit de l'essieu arrière", async () => {
  const { construireCarteMonde, genererMonde } = await import("../src/carte/mondeProcedural.ts");
  const P = { graine: 137, id: "cretes", nom: "Essai" }, carte = construireCarteMonde(genererMonde(P.graine, P.id, P.nom)), t = new TraficReseau(carte.routes, carte.noeuds), v = new Moto(ROADSTER), n = carte.noeuds![4];
  v.placer(n.x + 3, n.z + 3, 0, carte.lireSol); t.regler(40, v.x, v.z);
  let max = 0, sens = 0, accords = 0, glisse = 0, mesures = 0; const avant = t.usagers.map((o) => ({ x: o.x, z: o.z, cap: o.cap }));
  for (let i = 0; i < 60 * 60; i++) {
    t.pas(1 / 60, v, () => {});
    t.usagers.forEach((o, k) => {
      const a = avant[k], b = o.braquage ?? 0, dc = Math.atan2(Math.sin(o.cap - a.cap), Math.cos(o.cap - a.cap)), d = Math.hypot(o.x - a.x, o.z - a.z);
      if (o.libre === 0 && o.vit > 2 && d < 1 && d > 0.02) {
        max = Math.max(max, Math.abs(b)); if (Math.abs(b) > 0.12) { sens++; if (b * dc >= -1e-4) accords++; }
        // Vitesse de travers de l'essieu arrière.
        const e = o.dL * 0.6, rx = o.x - Math.sin(o.cap) * e - (a.x - Math.sin(a.cap) * e), rz = o.z + Math.cos(o.cap) * e - (a.z + Math.cos(a.cap) * e);
        glisse += Math.abs(rx * Math.cos(o.cap) + rz * Math.sin(o.cap)) / d; mesures++;
      }
      a.x = o.x; a.z = o.z; a.cap = o.cap;
    });
  }
  assert.ok(max > 0.2 && max < 0.63, `braquage maximal ${max}`); assert.ok(sens > 100 && accords / sens > 0.9, `${accords}/${sens}`);
  assert.ok(glisse / mesures < 0.02, `glissade moyenne ${(100 * glisse / mesures).toFixed(1)} %`);
});

test("route bloquée par une épave : la file se forme, puis ils la contournent chacun leur tour sans se toucher", () => {
  const carte = construireCarteMonde(genererMonde(7, "blocage", "essai"), () => false);
  const routes = carte.routes.filter((r) => r.niveau === 0 && r.voies === 2 && !r.sensUnique && r.surface === "bitume" && r.points[r.points.length - 1].s > 900).slice(2, 5);
  let passes = 0; const accidents: string[] = [];
  for (const [k, r] of routes.entries()) {
    // Une citadine, un fourgon, un bus : l'épave longue se contourne aussi.
    const type = [0, 11, 2][k], gabarit = { type, dL: TYPES[type].L / 2, dl: TYPES[type].l / 2 }; let ici = 0;
    const p = r.points[r.points.length >> 1], w = { x: p.x - p.tz * 2, z: p.z + p.tx * 2, cap: Math.atan2(p.tx, -p.tz) }, t = new TraficReseau(carte.routes, carte.noeuds), v = new Moto(ROADSTER);
    v.placer(w.x + 38, w.z + 38, 0, carte.lireSol); t.regler(40, w.x, w.z); const e = t.usagers[0], devant = new Set<unknown>();
    // Personne d'autre à proximité quand l'épave apparaît.
    for (const o of t.usagers) if (o !== e && Math.hypot(o.x - w.x, o.z - w.z) < 60) t.degager(o.x, o.z);
    for (let i = 0; i < 90 * 50; i++) {
      Object.assign(e, { x: w.x, z: w.z, cap: w.cap, vx: 0, vz: 0, w: 0, vit: 0, libre: 3, epave: 99, ...gabarit });
      t.pas(0.02, v, (a, b) => accidents.push(`${r.id} à ${(i * 0.02).toFixed(1)} s (${t.usagers.indexOf(a)}, ${t.usagers.indexOf(b)})`));
      if (i % 25 === 0) for (const o of t.usagers) {
        if (o === e || o.libre || Math.hypot(o.x - w.x, o.z - w.z) > 60) continue;
        const av = (w.x - o.x) * Math.sin(o.cap) - (w.z - o.z) * Math.cos(o.cap);
        if (av > 8 && Math.cos(o.cap - w.cap) > 0.5) devant.add(o); else if (av < -8 && devant.delete(o)) { passes++; ici++; }
      }
    }
    if (k) assert.ok(ici >= 2, `${TYPES[type].nom} : ${ici} contournements`);
  }
  assert.ok(passes >= 12, `${passes} contournements en trois fois 90 s`);
  assert.deepEqual(accidents, []);
});

test("circulation : hybrides courantes, et surtout parmi les taxis", () => {
  const hyb = new Set(VOITURES.filter((v) => v.hybride).map((v) => v.id)), somme = (l: typeof TYPES) => l.reduce((s, g) => s + g.part, 0);
  const tout = somme(TYPES), h = TYPES.filter((g) => g.fiche && hyb.has(g.fiche)), taxis = TYPES.filter((g) => g.taxi);
  assert.ok(somme(h) / tout > 0.1 && somme(h) / tout < 0.2, `hybrides ${(100 * somme(h) / tout).toFixed(1)} %`);
  assert.ok(somme(taxis) / tout > 0.02 && somme(taxis) / tout < 0.06, `taxis ${(100 * somme(taxis) / tout).toFixed(1)} %`);
  assert.ok(somme(taxis.filter((g) => h.includes(g))) / somme(taxis) >= 0.75, "trois taxis sur quatre sont hybrides");
  for (const id of ["kotori", "minato", "hayama", "kazoku"]) assert.ok(h.some((g) => g.fiche === id), id);
});

test("on croise surtout des modèles courants : les exclusifs restent très rares", () => {
  const S = TYPES.reduce((s, g) => s + g.part, 0), part = (f: (p: number) => boolean) => TYPES.reduce((s, g) => { const v = g.fiche && !g.deux && VOITURES.find((q) => q.id === g.fiche); return s + (v && f(coteDe("voiture", v.id)?.neuf ?? coteDe("voiture", v.id)?.moyen ?? prixVehicule(v)) ? g.part : 0); }, 0) / S;
  assert.ok(part((p) => p > 90e3) < 0.012, `${(100 * part((p) => p > 90e3)).toFixed(2)} % de plus de 90 000 €`); assert.ok(part((p) => p < 45e3) > 0.72, `${(100 * part((p) => p < 45e3)).toFixed(0)} % de courantes`);
});

test("accident : un avertisseur coincé finit par se taire, trente secondes au plus", () => {
  const carte = construireCarteMonde(genererMonde(7, "blocage", "essai"), () => false), durees: number[] = [];
  for (let k = 0; k < 12; k++) {
    const t = new TraficReseau(carte.routes) as unknown as TraficReseau & { alea(): number }, j = { x: 0, z: 0, cap: 0, vitesse: 0, u: 0, v: 0, y: 0, gabarit: { demiLargeur: 0.9, demiLongueur: 2.1 }, genre: "voiture" } as unknown as Voiture;
    t.regler(1, 0, 0); for (let n = 0; n < k; n++) t.alea();
    const o = t.usagers[0]; Object.assign(o, { x: 20, z: 20, vx: 0, vz: 0, vit: 0, libre: 0, klaxon: 0.35 }); t.liberer(o); o.epave = 200;
    let d = 0; while (o.klaxon > 0 && d < 60) { t.pas(0.05, j); d += 0.05; } durees.push(d);
  }
  assert.ok(Math.max(...durees) <= KLAXON_COINCE + 0.1, durees.join(" ")); assert.ok(durees.some((d) => d < 1) && durees.some((d) => d > 3), durees.join(" "));
});

test("joueur reposé sur la route : personne ne disparaît, seuls les plus proches se décalent, et nul ne lui rentre dedans", () => {
  const carte = construireCarteMonde(genererMonde(7, "blocage", "essai"), () => false);
  const routes = carte.routes.filter((r) => r.niveau === 0 && r.voies === 2 && !r.sensUnique && r.surface === "bitume" && r.points[r.points.length - 1].s > 900).slice(2, 6); let pres = 0, partis = 0, chocs = 0;
  for (const r of routes) {
    const p = r.points[r.points.length >> 1], v = new Moto(ROADSTER), t = new TraficReseau(carte.routes, carte.noeuds); v.placer(p.x + 30, p.z + 30, 0, carte.lireSol); t.regler(40, p.x, p.z);
    for (let i = 0; i < 400; i++) t.pas(0.02, v);
    const e = t.usagers.filter((o) => !o.libre).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0], x = e.x + Math.cos(e.cap) * 0.4, z = e.z + Math.sin(e.cap) * 0.4, cap = e.cap;
    const avant = t.usagers.map((o) => [o.x, o.z, Math.hypot(o.x - x, o.z - z)]); v.placer(x, z, cap, carte.lireSol); t.fairePlace(x, z, cap);
    t.usagers.forEach((o, i) => { if (avant[i][2] > 60) return; pres++; if (Math.hypot(o.x - avant[i][0], o.z - avant[i][1]) > 30) partis++; });
    for (const o of t.usagers) assert.ok(!contactBoites(corpsDe(v), o), r.id);
    for (let i = 0; i < 300; i++) { t.pas(0.02, v); for (const o of t.usagers) if (!o.libre && contactBoites(corpsDe(v), o)) chocs++; }
  }
  assert.ok(pres >= 4, String(pres)); assert.equal(partis, 0); assert.equal(chocs, 0);
});

test("piste d'essai : joueur reposé, la circulation garde sa route et l'évite", () => {
  const t = new Trafic(), v = new Moto(ROADSTER); v.placer(PISTE[0].x, PISTE[0].z, 0, lireSol); t.regler(30, 0); for (let i = 0; i < 100; i++) t.pas(0.02, v);
  for (const e of t.usagers.slice(0, 6)) {
    if (e.libre) continue; const { x, z, cap } = e, avant = t.usagers.map((o) => [o.x, o.z]); v.placer(x, z, cap, lireSol); t.fairePlace(x, z, cap);
    t.usagers.forEach((o, i) => assert.ok(Math.hypot(o.x - avant[i][0], o.z - avant[i][1]) < 30)); let chocs = 0;
    for (let i = 0; i < 300; i++) { t.pas(0.02, v); for (const o of t.usagers) if (!o.libre && contactBoites(corpsDe(v), o)) chocs++; } assert.equal(chocs, 0);
  }
});
