import assert from "node:assert/strict";
import { test } from "node:test";
import { MemoireMondes, type StockageSimple } from "../src/carte/memoire.ts";
import { construireCarteMonde, empriseVille, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { borne, lisse } from "../src/physique/maths.ts";
import { ROADSTER } from "../src/motos.ts";
import { Moto } from "../src/physique/moto.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { TraficReseau } from "../src/trafic.ts";
import { COUPE } from "../src/voitures.ts";

function stockageMemoire(): StockageSimple {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => { map.set(k, v); },
  };
}

test("monde procédural ~121 km² : Port-Azur, Autodrome, autoroute 2×2, cols, >90 km, >=9 stations (<500 ms)", () => {
  const t0 = performance.now();
  const d1 = genererMonde(42, "azur", "Grande Île d'Azur");
  const dt = performance.now() - t0;
  assert.ok(dt < 500, `génération trop lente : ${dt.toFixed(0)} ms`);

  const d2 = genererMonde(42, "azur", "Grande Île d'Azur");
  assert.equal(d1.routes.length, d2.routes.length);
  assert.equal(d1.longueurTotale, d2.longueurTotale);

  const d3 = genererMonde(137, "cretes", "Archipel des Cimes");
  assert.notEqual(d1.noeuds[0].x, d3.noeuds[0].x, "graines différentes -> mondes différents");

  assert.ok(d1.rayon >= 5000, `rayon trop petit : ${d1.rayon}`);
  assert.ok(d1.longueurTotale > 90_000, `réseau trop court : ${(d1.longueurTotale / 1000).toFixed(1)} km`);
  assert.ok(d1.noeuds.length >= 28, `carrefours insuffisants : ${d1.noeuds.length}`);
  assert.ok(d1.routes.some((r) => r.surface === "bitume" && r.voies >= 4), "une autoroute 2×2 voies doit exister");
  assert.ok(d1.routes.some((r) => r.id.startsWith("circuit-")), "un Autodrome intégré doit exister");
  const immeubles = d1.batiments.filter((b) => b.style === "immeuble");
  assert.ok(immeubles.length >= 16, `la ville doit comporter des immeubles : ${immeubles.length}`);

  const surfaces = new Set(d1.routes.map((r) => r.surface));
  for (const s of ["bitume", "paves", "gravier", "terre"] as const) {
    assert.ok(surfaces.has(s), `surface manquante : ${s}`);
  }
  assert.ok(d1.stations.length >= 9, `au moins 9 stations : ${d1.stations.length}`);
  assert.ok(d1.garages.length >= 5, `au moins 5 garages : ${d1.garages.length}`);
  assert.ok(d1.relais.length >= 10, `au moins 10 points relais : ${d1.relais.length}`);

  let minY = Infinity, maxY = -Infinity;
  for (const r of d1.routes) for (const p of r.points) {
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  assert.ok(maxY - minY > 350, `dénivelé insuffisant : ${(maxY - minY).toFixed(0)} m`);

  const viaduc = d1.routes.find((r) => r.niveau > 0);
  assert.ok(viaduc, "un grand viaduc doit exister");
  const milV = viaduc.points[Math.floor(viaduc.points.length / 2)];
  assert.ok(milV.y > d1.hauteurNaturelle(milV.x, milV.z) + 5, "le viaduc passe au-dessus de la baie");
});

test("monde procédural : continuité stricte de hauteurSol sur les 3 graines prédéfinies", () => {
  for (const preset of MONDES_PRETS) {
    const d = genererMonde(preset.graine, preset.id, preset.nom);
    const carte = construireCarteMonde(d, () => false);
    assert.ok(d.longueurTotale > 90_000, `${preset.nom} trop court : ${(d.longueurTotale / 1000).toFixed(1)} km`);
    let pireSaut = 0;
    let info = "";
    for (const r of d.routes) {
      if (r.niveau !== 0) continue;
      for (let i = 0; i < r.points.length - 1; i++) {
        const a = r.points[i], b = r.points[i + 1];
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        const nb = Math.max(1, Math.ceil(len / 0.5));
        let prev = carte.hauteurSol(a.x, a.z);
        for (let k = 1; k <= nb; k++) {
          const t = k / nb;
          const h = carte.hauteurSol(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t);
          const saut = Math.abs(h - prev);
          if (saut > pireSaut) {
            pireSaut = saut;
            info = `${preset.nom} ${r.id} i=${i} (${saut.toFixed(3)} m)`;
          }
          prev = h;
        }
      }
    }
    assert.ok(pireSaut <= 0.30, `marche détectée sur la chaussée : ${info}`);
  }
});

test("anti-clipping terrain : la grille terrain 10 m creusée (-1,6 m) reste strictement sous 100 % des routes au sol", () => {
  const d = genererMonde(42, "azur", "Grande Île d'Azur");
  const carte = construireCarteMonde(d, () => false);
  const zoneVille = empriseVille(d);

  // Même grille spatiale de segments que DecorProcedural (pad 24 m + altitude y1/y2)
  const grille = new Map<string, { x1: number; z1: number; y1: number; x2: number; z2: number; y2: number; demi: number }[]>();
  for (const r of d.routes) {
    if (r.niveau > 0) continue;
    const demi = r.largeur / 2;
    const pad = demi + 24.0;
    for (let i = 0; i < r.points.length - 1; i++) {
      const a = r.points[i], b = r.points[i + 1];
      const x0 = Math.floor((Math.min(a.x, b.x) - pad) / 40);
      const x1 = Math.floor((Math.max(a.x, b.x) + pad) / 40);
      const z0 = Math.floor((Math.min(a.z, b.z) - pad) / 40);
      const z1 = Math.floor((Math.max(a.z, b.z) + pad) / 40);
      const seg = { x1: a.x, z1: a.z, y1: a.y, x2: b.x, z2: b.z, y2: b.y, demi };
      for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
        const k = `${cx},${cz}`;
        const l = grille.get(k); if (l) l.push(seg); else grille.set(k, [seg]);
      }
    }
  }

  const routeProche = (x: number, z: number) => {
    const l = grille.get(`${Math.floor(x / 40)},${Math.floor(z / 40)}`);
    if (!l) return { dBord: Infinity, yRoute: 0 };
    let best = Infinity;
    let yBest = 0;
    for (const s of l) {
      const dx = s.x2 - s.x1, dz = s.z2 - s.z1, l2 = dx * dx + dz * dz || 1;
      const t = borne(((x - s.x1) * dx + (z - s.z1) * dz) / l2, 0, 1);
      const dist = Math.hypot(x - (s.x1 + dx * t), z - (s.z1 + dz * t)) - s.demi;
      if (dist < best) {
        best = dist;
        yBest = s.y1 + (s.y2 - s.y1) * t;
      }
    }
    return { dBord: best, yRoute: yBest };
  };

  const cacheV = new Map<string, number>();
  const vertexY = (ix: number, iz: number) => {
    const k = `${ix},${iz}`;
    const c = cacheV.get(k);
    if (c !== undefined) return c;
    const x = ix * 10, z = iz * 10;
    const y = carte.hauteurSol(x, z);
    const { dBord, yRoute } = routeProche(x, z);
    let yFinal = y;
    if (dBord < 24.0) {
      const k = 1 - lisse(15.0, 24.0, dBord);
      const yCreux = Math.min(y - 1.8, yRoute - 1.8);
      yFinal = y + (yCreux - y) * k;
    }
    if (x >= zoneVille.xMin + 2 && x <= zoneVille.xMax - 2 && z >= zoneVille.zMin + 2 && z <= zoneVille.zMax - 2) {
      yFinal = Math.min(yFinal, y - 0.65);
    }
    cacheV.set(k, yFinal);
    return yFinal;
  };

  // Interpolation barycentrique du maillage terrain 10 m en chaque point de route au sol
  let pireDepassement = -Infinity;
  let info = "";
  for (const r of d.routes) {
    if (r.niveau !== 0) continue;
    for (let i = 0; i < r.points.length; i += 2) {
      const p = r.points[i];
      const fx = p.x / 10, fz = p.z / 10;
      const ix = Math.floor(fx), iz = Math.floor(fz);
      const tx = fx - ix, tz = fz - iz;
      const y00 = vertexY(ix, iz);
      const y10 = vertexY(ix + 1, iz);
      const y01 = vertexY(ix, iz + 1);
      const y11 = vertexY(ix + 1, iz + 1);
      const meshY = (tx + tz <= 1)
        ? y00 + tx * (y10 - y00) + tz * (y01 - y00)
        : y11 + (1 - tx) * (y01 - y11) + (1 - tz) * (y10 - y11);
      const diff = meshY - (p.y + 0.018);
      if (diff > pireDepassement) {
        pireDepassement = diff;
        info = `${r.id} i=${i} mesh=${meshY.toFixed(3)} route=${(p.y + 0.018).toFixed(3)} diff=${diff.toFixed(3)}`;
      }
    }
  }
  assert.ok(pireDepassement < -0.02, `terrain traverse la route : ${info}`);
});

test("mémoire des mondes : enregistrement, déduplication, position, historique précédent/suivant et persistance", () => {
  const store = stockageMemoire();
  const mem = new MemoireMondes(store);
  mem.enregistrer({ id: "azur", graine: 42, nom: "Grande Île d'Azur", longueurKm: 102.4, nbRoutes: 54, nbCarrefours: 31 });
  mem.sauverPosition("azur", { x: 120, z: 1200, cap: 0.5, zone: "Centre-Ville (Port-Azur)" });
  mem.enregistrer({ id: "ile-999", graine: 999, nom: "Île #999", longueurKm: 101.8, nbRoutes: 54, nbCarrefours: 31 });

  mem.enregistrer({ id: "ile-999", graine: 999, nom: "Île #999", longueurKm: 102.0, nbRoutes: 54, nbCarrefours: 31 });
  assert.equal(mem.liste().length, 2);

  assert.equal(mem.peutPrecedent(), true);
  const back = mem.precedent();
  assert.equal(back?.id, "azur");
  assert.equal(back?.dernierePos?.zone, "Centre-Ville (Port-Azur)");
  assert.equal(mem.peutSuivant(), true);
  assert.equal(mem.suivant()?.id, "ile-999");

  const mem2 = new MemoireMondes(store);
  assert.equal(mem2.dernier()?.id, "ile-999");
  assert.equal(mem2.parGraine(42)?.dernierePos?.x, 120);

  mem2.basculerFavori("azur");
  assert.equal(mem2.liste()[0].id, "azur");
  mem2.supprimer("ile-999");
  assert.equal(mem2.liste().length, 1);
});

test("monde procédural : moto, voiture et trafic réseau localisé roulent de façon stable", () => {
  const d = genererMonde(42, "azur", "Grande Île d'Azur");
  const carte = construireCarteMonde(d, () => false);
  const dep = carte.depart();

  const m = new Moto(ROADSTER);
  m.placer(dep.x, dep.z, dep.cap, carte.lireSol, 12);
  for (let i = 0; i < 3000; i++) m.pas({ ...COMMANDES_NEUTRES, gaz: 0.35 }, carte.lireSol);
  assert.equal(m.chute, false, `moto tombée : ${m.raisonChute}`);
  assert.ok(Math.hypot(m.x - dep.x, m.z - dep.z) > 25, "la moto a avancé");

  const v = new Voiture(COUPE);
  v.placer(dep.x, dep.z, dep.cap, carte.lireSol, 12);
  for (let i = 0; i < 3000; i++) v.pas({ ...COMMANDES_NEUTRES, gaz: 0.35 }, carte.lireSol);
  assert.equal(v.chute, false, `voiture retournée : ${v.raisonChute}`);
  assert.ok(Math.hypot(v.x - dep.x, v.z - dep.z) > 25, "la voiture a avancé");

  const tr = new TraficReseau(carte.routes);
  tr.regler(18, dep.x, dep.z);
  const proches = tr.usagers.filter((o) => Math.hypot(o.x - dep.x, o.z - dep.z) <= 650);
  assert.ok(proches.length >= 14, `le trafic doit apparaître autour du joueur (${proches.length}/18)`);
  for (let i = 0; i < 400; i++) tr.pas(0.05, v);
  for (const o of tr.usagers) {
    assert.ok(Number.isFinite(o.x) && Number.isFinite(o.z) && Number.isFinite(o.vit));
  }
});
