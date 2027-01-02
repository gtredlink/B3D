// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import { garagesPour } from "../src/enseignes.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { CLE_MEMOIRE_MONDES, MemoireMondes, type StockageSimple } from "../src/carte/memoire.ts";
import { construireCarteMonde, DEMI_TERRE_PLEIN, genererMonde, HAUTEUR_TROTTOIR, LONGUEUR_COUPURE, LARGEUR_TROTTOIR, marquagesDeRoute, MONDES_PRETS, penteMaxRoute } from "../src/carte/mondeProcedural.ts";
import { RIVE_AUTOROUTE } from "../src/carte/autoroutes.ts";
import { NOEUDS_ILE } from "../src/carte/ileDepartementale.ts";
import { MAILLAGE } from "../src/carte/maillage.ts";
import type { Carte } from "../src/carte/types.ts";
import type { Obstacle } from "../src/chocs.ts";
import { obstaclesGarage } from "../src/garage.ts";
import { Guide } from "../src/itineraire.ts";
import { obstaclesStation } from "../src/stations.ts";
import { ROADSTER } from "../src/motos.ts";
import { Moto } from "../src/physique/moto.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { TraficReseau } from "../src/trafic.ts";
import { COUPE } from "../src/voitures.ts";

(globalThis as { Path2D?: unknown }).Path2D ??= class {}; // absent de Node ; les logos des concessions en dessinent

function stockageMemoire(): StockageSimple {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => { map.set(k, v); },
  };
}

// 145 carrefours et 164 petits ; les 18 échangeurs ajoutent 75 points de pleine voie, culées et fins d'autoroute.
test("monde procédural : Port-Azur, Autodrome, autoroute 2×2, cols, >90 km, >=9 stations (temps borné)", () => {
  const d1 = genererMonde(42, "azur", "Grande Île d'Azur");
  // Meilleur temps de trois générations à chaud, huit au plus si la machine est chargée : la première paie la compilation, et la suite tourne en parallèle d'autres fichiers
  let dt = Infinity;
  let d2 = d1;
  // Cœurs saturés par d'autres travaux : le temps processeur lui-même double (619 ms au calme, 1174 mesurées à 47 de charge).
  // Processeur bridé (portable chaud, sur batterie) : tout ralentit ensemble. On compare alors à un calcul étalon mesuré au même moment, rapport 2,1 à 2,6 au mieux (avant comme après les terres lointaines).
  const etalon = () => { const t = process.cpuUsage(), m = new Map<number, number>(); let x = 1; for (let i = 0; i < 1_500_000; i++) { x = (x * 16807) % 2147483647; const k = x % 65536; m.set(k, (m.get(k) ?? 0) + Math.hypot(x, i)); } const c = process.cpuUsage(t); return (c.user + c.system) / 1000; };
  // Carte passée à 458 km de routes : le rapport vaut 3 à 4 (il touchait l'ancienne borne de 4, d'où des échecs au hasard). À 7, un doublement du temps se voit encore.
  const borne = Math.max(2000, 7 * Math.min(etalon(), etalon(), etalon()));
  for (let k = 0; k < 3 || (k < 12 && dt >= borne); k++) {
    const t0 = process.cpuUsage(); // processeur consommé : insensible à la charge de la machine
    d2 = genererMonde(42, "azur", "Grande Île d'Azur");
    const c = process.cpuUsage(t0);
    dt = Math.min(dt, (c.user + c.system) / 1000);
  }
  // Borne relevée de 500 à 1000 ms avec les terres lointaines : deux fois plus de terres et de routes pour 1,4 fois le temps
  // (meilleurs temps avant / après, mesures alternées sur machine calme : 438 et 619 ms), et de quoi absorber une machine chargée.
  if (process.env.VOIR) console.log(`génération ${dt.toFixed(0)} ms, borne ${borne.toFixed(0)}`);
  assert.ok(dt < borne, `génération trop lente : ${dt.toFixed(0)} ms, borne ${borne.toFixed(0)}`);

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

test("monde procédural : continuité stricte de hauteurSol sur la grande carte", () => {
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
        let prev = carte.hauteurSol(a.x, a.z, a.y + 0.5); // sous un pont, on lit la route et non le tablier
        for (let k = 1; k <= nb; k++) {
          const t = k / nb;
          const h = carte.hauteurSol(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, a.y + 0.5);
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

/** Hauteur du terrain RENDU en (x, z) : triangles réels d'un chunk (grille 10 m, diagonale de PlaneGeometry). */
function terrainRendu(carte: Carte) {
  const cache = new Map<number, number>();
  const sommet = (ix: number, iz: number) => {
    const k = (ix + 2048) * 4096 + (iz + 2048);
    let y = cache.get(k);
    if (y === undefined) { y = carte.hauteurTerrainRendu!(ix * 10, iz * 10); cache.set(k, y); }
    return y;
  };
  return (x: number, z: number) => {
    const ix = Math.floor(x / 10), iz = Math.floor(z / 10), fx = x / 10 - ix, fz = z / 10 - iz;
    const a = sommet(ix, iz), b = sommet(ix + 1, iz), c = sommet(ix, iz + 1), e = sommet(ix + 1, iz + 1);
    return fx + fz <= 1 ? a + fx * (b - a) + fz * (c - a) : e + (1 - fx) * (c - e) + (1 - fz) * (b - e);
  };
}

function horizonRendu(carte: Carte, t: "ys" | "loin" = "ys") {
  const g = carte.grilleHorizon!(), pas = g.taille / (g.n - 1);
  return (x: number, z: number) => {
    const lx = (x + g.taille / 2) / pas, lz = (z + g.taille / 2) / pas, ix = Math.floor(lx), iz = Math.floor(lz), fx = lx - ix, fz = lz - iz;
    const v = (i: number, j: number) => g[t][j * g.n + i];
    const a = v(ix, iz), b = v(ix + 1, iz), c = v(ix, iz + 1), e = v(ix + 1, iz + 1);
    return fx + fz <= 1 ? a + fx * (b - a) + fz * (c - a) : e + (1 - fx) * (c - e) + (1 - fz) * (b - e);
  };
}

const mondesPrets = () => MONDES_PRETS.map((p) => {
  const d = genererMonde(p.graine, p.id, p.nom);
  return { nom: p.nom, d, carte: construireCarteMonde(d, () => false) };
});

test("routes : pente plafonnée par type de voie, déblais et remblais modérés, aucun lacet qui se recoupe", () => {
  for (const { nom, d } of mondesPrets()) {
    for (const r of d.routes) {
      const max = penteMaxRoute(r) + 0.006;
      const p = r.points;
      for (let i = 1; i < p.length; i++) {
        const pente = Math.abs(p[i].y - p[i - 1].y) / (p[i].s - p[i - 1].s);
        assert.ok(pente <= max, `${nom} ${r.id} s=${p[i].s.toFixed(0)} : pente ${(pente * 100).toFixed(1)} % > ${(max * 100).toFixed(1)} %`);
        if (r.niveau === 0) {
          const ecart = Math.abs(p[i].y - d.hauteurNaturelle(p[i].x, p[i].z));
          assert.ok(ecart <= 12, `${nom} ${r.id} s=${p[i].s.toFixed(0)} : ${ecart.toFixed(1)} m de déblai/remblai`);
        }
      }
      // Deux points éloignés de plus de 80 m le long du tracé ne sont jamais à moins d'une largeur + 6 m
      const cell = 40, grille = new Map<string, number[]>();
      p.forEach((q, i) => { const k = `${Math.floor(q.x / cell)},${Math.floor(q.z / cell)}`; const l = grille.get(k); if (l) l.push(i); else grille.set(k, [i]); });
      p.forEach((q) => {
        const cx = Math.floor(q.x / cell), cz = Math.floor(q.z / cell);
        for (let a = cx - 1; a <= cx + 1; a++) for (let b = cz - 1; b <= cz + 1; b++) for (const j of grille.get(`${a},${b}`) ?? []) {
          if (p[j].s - q.s < 80) continue;
          assert.ok(Math.hypot(p[j].x - q.x, p[j].z - q.z) > r.largeur + 6, `${nom} ${r.id} se recoupe vers s=${q.s.toFixed(0)}`);
        }
      });
    }
  }
});

test("carrefours : plateau commun plat (tracé, physique), bras écartés d'au moins 30°, giratoires cohérents", () => {
  for (const { nom, d, carte } of mondesPrets()) {
    assert.equal(d.noeuds.length, d.id === "azur" ? 145 + MAILLAGE.noeuds.length + 115 + 15 /* bord de mer : 12 à Port-Mimosa, la Pointe des Pins, 2 sur la côte sauvage */ + 30 /* huit aires : quatre nœuds de pleine voie chacune, deux changements de limite en moins */ + NOEUDS_ILE.length : 31);
    if (d.id === "azur") assert.equal(d.noeuds.filter((n) => !n.voie).length, 312 + NOEUDS_ILE.length, "carrefours");
    assert.ok(d.noeuds.filter((n) => n.giratoire).length >= 12, `${nom} : giratoires attendus`);
    for (const nd of d.noeuds) {
      if (nd.voie) continue; // pleine voie d'autoroute : ni plateau ni priorité, voir autoroutes.test.ts
      const rayon = nd.rayon ?? 0;
      assert.ok(rayon >= 9, `${nom} N${nd.id} : rayon de plateau ${rayon}`);
      const bras = d.routes.filter((r) => r.noeudDepart === nd.id || r.noeudArrivee === nd.id);
      const caps: { id: string; cap: number }[] = [];
      for (const r of bras) {
        const dep = r.noeudDepart === nd.id, total = r.points[r.points.length - 1].s;
        const bout = dep ? r.points[0] : r.points[r.points.length - 1];
        assert.ok(Math.hypot(bout.x - nd.x, bout.z - nd.z) < 0.01 && Math.abs(bout.y - nd.y) < 0.01, `${nom} N${nd.id} ${r.id} : bout décalé`);
        let sortie = bout;
        for (const p of r.points) {
          const s = dep ? p.s : total - p.s;
          if (s <= Math.min(rayon, total * 0.3) - 0.5) assert.ok(Math.abs(p.y - nd.y) < 0.012, `${nom} N${nd.id} ${r.id} : palier non plat (${(p.y - nd.y).toFixed(3)} m à ${s.toFixed(0)} m)`);
          if (Math.abs(s - (rayon + 25)) < Math.abs((dep ? sortie.s : total - sortie.s) - (rayon + 25))) sortie = p;
          // Physique = ruban sur toute la largeur de chaque bras, palier et raccord compris
          if (s < rayon + 70 && r.niveau === 0 && (!nd.giratoire || Math.hypot(p.x - nd.x, p.z - nd.z) > nd.giratoire.rIlot + 0.3)) {
            for (const f of [-1, 0, 1]) {
              const dl = f * (r.largeur / 2 - 0.4);
              const e = Math.abs(carte.hauteurSol(p.x - p.tz * dl, p.z + p.tx * dl, p.y + 0.5) - (p.y + p.devers * dl));
              assert.ok(e < 0.15, `${nom} N${nd.id} ${r.id} à ${s.toFixed(0)} m : physique à ${e.toFixed(2)} m du ruban`);
            }
          }
        }
        caps.push({ id: r.id, cap: Math.atan2(sortie.x - nd.x, sortie.z - nd.z) * 180 / Math.PI });
      }
      // Plateau physique : partout à l'altitude du nœud (hors couronne et massif du giratoire)
      for (let k = 0; k < 16; k++) for (const fr of [0.45, 0.8, 0.98]) {
        const a = (k / 16) * Math.PI * 2, rr = rayon * fr;
        if (nd.giratoire && rr <= nd.giratoire.rIlot + 0.3) continue;
        const h = carte.hauteurSol(nd.x + Math.cos(a) * rr, nd.z + Math.sin(a) * rr, nd.y + 0.5);
        assert.ok(Math.abs(h - nd.y) < 0.02 || bras.some((r) => r.niveau > 0), `${nom} N${nd.id} : plateau à ${(h - nd.y).toFixed(2)} m`);
      }
      if (bras.length >= 3) {
        caps.sort((u, v) => u.cap - v.cap);
        for (let i = 0; i < caps.length; i++) {
          const u = caps[i], v = caps[(i + 1) % caps.length], ecart = (v.cap - u.cap + 360) % 360;
          // Au giratoire d'un échangeur, une bretelle étroite à sens unique peut serrer sa voisine
          assert.ok(ecart >= (d.echangeurs?.some((e) => e.noeud === nd.id) ? 18 : 30), `${nom} N${nd.id} : ${u.id} et ${v.id} à ${ecart.toFixed(0)}° l'un de l'autre`);
        }
      }
      if (nd.giratoire) {
        assert.ok(nd.giratoire.rIlot >= 6 && nd.giratoire.rExt - nd.giratoire.rIlot >= 7 && nd.giratoire.rExt + 5 <= rayon, `${nom} N${nd.id} : giratoire incohérent`);
        const sol = carte.lireSol(nd.x + nd.giratoire.rIlot + 0.3, nd.z, nd.y + 0.5);
        assert.ok(sol.arete && Math.abs(sol.arete.d - 0.3) < 0.02 && sol.arete.h === HAUTEUR_TROTTOIR, `${nom} N${nd.id} : arête de couronne absente`);
        assert.ok(Math.abs(carte.hauteurSol(nd.x + nd.giratoire.rIlot - 0.4, nd.z, nd.y + 0.5) - (nd.y + HAUTEUR_TROTTOIR)) < 0.01, "couronne du giratoire surélevée");
        const bosse = carte.hauteurSol(nd.x, nd.z, nd.y + 0.5) - nd.y;
        assert.ok(bosse > 0.6 && bosse < 1.6 && !carte.autour(nd.x, nd.z).some((o) => o.nom === "le massif du giratoire"), `dôme franchissable : ${bosse.toFixed(2)} m`);
      }
    }
  }
});

test("rendu : aucune chaussée ni bretelle sous le terrain (triangles 10 m) ni sous l'horizon lointain", () => {
  for (const { nom, d, carte } of mondesPrets()) {
    const terrain = terrainRendu(carte), horizon = horizonRendu(carte);
    for (const r of d.routes) {
      const demi = r.largeur / 2;
      for (let i = 0; i < r.points.length - 1; i++) {
        const a = r.points[i], b = r.points[i + 1];
        for (const t of [0, 0.5]) {
          const x0 = a.x + (b.x - a.x) * t, z0 = a.z + (b.z - a.z) * t, y0 = a.y + (b.y - a.y) * t, dev = a.devers + (b.devers - a.devers) * t;
          const gD = demi + (r.surLargeurD ? Math.max(r.surLargeurD[i], r.surLargeurD[i + 1]) : 0);
          const gG = demi + (r.surLargeurG ? Math.max(r.surLargeurG[i], r.surLargeurG[i + 1]) : 0);
          for (const dl of [-gG, -demi, -demi / 2, 0, demi / 2, demi, gD]) {
            const x = x0 - a.tz * dl, z = z0 + a.tx * dl, ruban = y0 + dev * dl;
            assert.ok(horizon(x, z) < ruban - 5, `${nom} ${r.id} s=${a.s.toFixed(0)} : horizon à ${(horizon(x, z) - ruban).toFixed(1)} m du ruban`);
            if (r.niveau > 0) continue;
            const e = terrain(x, z) - ruban;
            assert.ok(e < -0.04, `${nom} ${r.id} s=${a.s.toFixed(0)} lat=${dl.toFixed(1)} : terrain rendu à ${e.toFixed(2)} m du ruban`);
          }
        }
      }
    }
  }
});

test("accès : chaque station, garage et relais est sur une bretelle revêtue, de plain-pied, sans obstacle sur la voie ni sur la chaussée", () => {
  for (const { nom, d, carte } of mondesPrets()) {
    const routeDe = (x: number, z: number) => {
      let best = d.routes[0], bi = 0, bd = Infinity;
      for (const r of d.routes) r.points.forEach((p, i) => { const dd = (p.x - x) ** 2 + (p.z - z) ** 2; if (dd < bd) { bd = dd; best = r; bi = i; } });
      return { r: best, p: best.points[bi], dist: Math.sqrt(bd) };
    };
    const services = [
      ...d.stations.map((s) => ({ e: s, type: "station", voie: 1.3, obs: obstaclesStation(s) })),
      ...d.garages.map((g) => ({ e: g, type: "garage", voie: 1.6, obs: obstaclesGarage(g) })),
      ...d.relais.map((r) => ({ e: r, type: "relais", voie: 1.2, obs: [] as Obstacle[] })),
    ];
    for (const { e, type, voie, obs } of services) {
      const { r, p, dist } = routeDe(e.x, e.z);
      const ctx = `${nom} ${type} ${e.id} (${r.id})`;
      assert.ok(carte.bordRoute!(e.x, e.z) < -0.5, `${ctx} : centre hors du revêtement`);
      assert.ok(dist > (r.autoroute ? RIVE_AUTOROUTE - 0.5 : r.largeur / 2) + 2.5, `${ctx} : centre sur la chaussée`);
      assert.ok(carte.lireSol(e.x, e.z).mu >= (type === "relais" ? 0.7 : 0.99), `${ctx} : adhérence d'aire`);
      // De plain-pied : du bord de chaussée au centre, pas de marche (2 cm par 25 cm) ni d'arête
      const cote = ((e.x - p.x) * -p.tz + (e.z - p.z) * p.tx) > 0 ? 1 : -1;
      let prev = NaN;
      for (let la = 0; la <= dist + 1; la += 0.25) {
        const sol = carte.lireSol(p.x - p.tz * la * cote, p.z + p.tx * la * cote);
        if (!Number.isNaN(prev)) assert.ok(Math.abs(sol.hauteur - prev) < 0.02, `${ctx} : marche de ${(sol.hauteur - prev).toFixed(3)} m à ${la.toFixed(2)} m de l'axe`);
        assert.equal(sol.arete, undefined, `${ctx} : arête en travers de l'accès`);
        prev = sol.hauteur;
      }
      // La chaussée garde son profil devant l'aire (plus de déformation par l'aire)
      for (const dl of [-r.largeur / 2 + 0.4, 0, r.largeur / 2 - 0.4]) {
        const h = carte.hauteurSol(p.x - p.tz * dl, p.z + p.tx * dl);
        assert.ok(Math.abs(h - (p.y + p.devers * dl)) < 0.03, `${ctx} : chaussée déformée devant l'aire`);
      }
      // Voie d'accès longitudinale dégagée sur 16 m de part et d'autre du centre, et aucun obstacle de l'aire sur la chaussée
      const sin = Math.sin(e.cap), cos = Math.cos(e.cap);
      const dansBoite = (o: Obstacle, x: number, z: number) => {
        if (o.forme !== "boite") return false;
        const s = Math.sin(o.cap), c = Math.cos(o.cap), dx = x - o.x, dz = z - o.z;
        return Math.abs(dx * s - dz * c) <= o.dL && Math.abs(dx * c + dz * s) <= o.dl;
      };
      for (let lo = -16; lo <= 16; lo += 0.5) for (const la of [-voie, 0, voie]) {
        const x = e.x + sin * lo + cos * la, z = e.z - cos * lo + sin * la;
        assert.ok(carte.bordRoute!(x, z) < 0.05 || Math.abs(lo) > (type === "relais" ? 5 : 9), `${ctx} : la voie d'accès quitte le revêtement (lo=${lo})`);
        for (const o of carte.autour(x, z)) assert.ok(!dansBoite(o, x, z), `${ctx} : ${o.nom} sur la voie d'accès`);
      }
      for (const o of obs) {
        if (o.forme !== "boite") continue;
        for (const [ol, oL] of [[-o.dl, -o.dL], [o.dl, -o.dL], [-o.dl, o.dL], [o.dl, o.dL]]) {
          const s = Math.sin(o.cap), c = Math.cos(o.cap), x = o.x + s * oL + c * ol, z = o.z - c * oL + s * ol;
          const q = routeDe(x, z);
          // Sur autoroute, la bande d'arrêt d'urgence passe au ras des îlots : on compte depuis la ligne de rive
          assert.ok(q.dist > (q.r.autoroute ? RIVE_AUTOROUTE : q.r.largeur / 2) + 1.5, `${ctx} : ${o.nom} à ${(q.dist - q.r.largeur / 2).toFixed(1)} m de la chaussée`);
        }
      }
    }
  }
});

test("bordures : hauteur physique du trottoir = hauteur rendue, arête franche au bord, aucune arête en travers d'une chaussée", () => {
  const { d, carte } = mondesPrets()[0];
  let trottoirs = 0;
  for (const r of d.routes) {
    const demi = r.largeur / 2, total = r.points[r.points.length - 1].s;
    const rA = (d.noeuds[r.noeudDepart ?? 0].rayon ?? 0) + 1, rB = (d.noeuds[r.noeudArrivee ?? 0].rayon ?? 0) + 1;
    for (let i = 2; i < r.points.length - 2; i += 2) {
      const p = r.points[i];
      if (p.s < rA || total - p.s < rB) continue;
      // Sur la chaussée, à plus de 0,7 m des rives : jamais d'arête
      for (const dl of [-(demi - 0.75), 0, demi - 0.75]) {
        assert.equal(carte.lireSol(p.x - p.tz * dl, p.z + p.tx * dl).arete, undefined, `${r.id} s=${p.s.toFixed(0)} : arête sur la chaussée`);
      }
      for (const c of [-1, 1]) {
        const h = (c > 0 ? r.trottoirD : r.trottoirG)?.[i] ?? 0; // hauteur affichée par DecorProcedural
        if (h <= 0) continue;
        trottoirs++;
        const en = (dl: number) => carte.lireSol(p.x - p.tz * dl * c, p.z + p.tx * dl * c);
        assert.ok(Math.abs(en(demi + LARGEUR_TROTTOIR / 2).hauteur - (p.y + h)) < 0.02, `${r.id} s=${p.s.toFixed(0)} : trottoir physique ≠ rendu`);
        assert.ok(Math.abs(en(demi - 0.3).hauteur - p.y) < 0.02, "chaussée au pied de la bordure");
        if (h < 0.05) continue;
        const bas = en(demi - 0.3).arete, haut = en(demi + 0.3).arete;
        assert.ok(bas && Math.abs(bas.d - 0.3) < 0.03 && Math.abs(bas.h - h) < 0.01, `${r.id} s=${p.s.toFixed(0)} : arête côté chaussée`);
        assert.ok(haut && Math.abs(haut.d + 0.3) < 0.03, "arête côté trottoir");
        // La normale pointe vers le trottoir
        assert.ok(bas.nx * -p.tz * c + bas.nz * p.tx * c > 0.99, "normale d'arête");
      }
    }
  }
  assert.ok(trottoirs > 400, `trottoirs trouvés : ${trottoirs}`);
  assert.ok(Math.abs(HAUTEUR_TROTTOIR - 0.13) < 0.02, "bordure de 12 à 14 cm");
});

test("décor solide : chaque plante affichée a son obstacle au même endroit, aucun obstacle ne mord une chaussée", () => {
  const { d, carte } = mondesPrets()[0];
  // Semis : mêmes cellules que le rendu (48 m), sur une bande forêt + montagne + plaine
  let plantes = 0, rochers = 0;
  for (let ix = 20; ix < 80; ix++) for (let iz = -60; iz < 20; iz++) {
    const p = carte.plante!(ix, iz);
    if (!p) continue;
    plantes++;
    if (p.genre === "roc") rochers++;
    assert.equal(carte.plante!(ix, iz), p, "semis stable et mis en cache");
    const o = carte.autour(p.x, p.z).find((q) => q.forme === undefined && Math.hypot(q.x - p.x, q.z - p.z) < 0.05);
    assert.ok(o && Math.abs(o.r - p.r) < 1e-9 && o.nom === (p.genre === "roc" ? "un rocher" : "un arbre"), `plante sans obstacle en (${p.x.toFixed(0)}, ${p.z.toFixed(0)})`);
    assert.ok(carte.bordRoute!(p.x, p.z) > p.r + 1, "plante trop près d'une chaussée");
    assert.ok(Math.abs(p.y - (carte.hauteurSol(p.x, p.z) - 0.25)) < 1e-6, "pied de la plante au sol");
  }
  assert.ok(plantes > 800 && rochers > 20, `plantes ${plantes}, rochers ${rochers}`);

  // Obstacles rencontrés le long de tout le réseau : jamais sur un revêtement (hors équipements d'aire et massif de giratoire)
  const surAire = new Set(["la pompe à essence", "le pilier de la station", "le totem de la station", "l'atelier du garage", "le pilier du garage", "les caisses du relais", "la concession", "le podium de la concession", "la haie de la concession", "le massif du giratoire", "un mât de fanions", "le hangar de la concession", "une occasion à vendre", "le parapet du viaduc", "une pile du viaduc", "le séparateur central"]);
  const vus = new Set<Obstacle>();
  for (const r of d.routes) for (let i = 0; i < r.points.length; i += 2) {
    const q = r.points[i], dm = r.largeur / 2;
    for (const o of [...carte.autour(q.x, q.z), ...carte.autour(q.x - q.tz * dm, q.z + q.tx * dm), ...carte.autour(q.x + q.tz * dm, q.z - q.tx * dm)]) {
      if (vus.has(o) || surAire.has(o.nom)) continue;
      vus.add(o);
      const pts: [number, number, number][] = o.forme === "segment" ? [[o.x1, o.z1, o.r], [o.x2, o.z2, o.r], [(o.x1 + o.x2) / 2, (o.z1 + o.z2) / 2, o.r]]
        : o.forme === "boite" ? [[o.x, o.z, 0], ...([[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => {
          const s = Math.sin(o.cap), c = Math.cos(o.cap);
          return [o.x + s * o.dL * b + c * o.dl * a, o.z - c * o.dL * b + s * o.dl * a, 0] as [number, number, number];
        }))]
          : [[o.x, o.z, o.r]];
      for (const [x, z, rr] of pts) assert.ok(carte.bordRoute!(x, z) > rr - 0.02, `${o.nom} mord un revêtement en (${x.toFixed(0)}, ${z.toFixed(0)}) : ${carte.bordRoute!(x, z).toFixed(2)} m`);
    }
  }
  const noms = new Set([...vus].map((o) => o.nom));
  for (const attendu of ["une borne", "un lampadaire", "le rail de sécurité", "un arbre", "un immeuble", "un pilier de la galerie"]) assert.ok(noms.has(attendu), `aucun obstacle « ${attendu} »`);
  assert.ok(d.batiments.some((b) => b.style === "refuge"), "le refuge du col existe");
  const ad = d.garages.filter((g) => g.propre === "ad"), motos = d.garages.filter((g) => g.propre === "moto");
  assert.ok(ad.length > d.garages.length / 2 && ad.every((g) => g.nom.startsWith("Garage BD")), "le réseau BD est majoritaire");
  assert.ok(motos.length >= 6 && garagesPour(d.garages, "moto").every((g) => g.propre === "moto"), "les motos ont leurs concessions");
  assert.ok(garagesPour(d.garages, "voiture").every((g) => g.propre !== "moto"), "pas de voiture en concession moto");
});

test("marquages et panneaux : modulations françaises, rien dans les carrefours, chaque panneau a son obstacle hors chaussée", () => {
  const { d, carte } = mondesPrets()[0];
  for (const r of d.routes) {
    const bandes = marquagesDeRoute(r, d.noeuds), demi = r.largeur / 2, total = r.points[r.points.length - 1].s;
    const rA = d.noeuds[r.noeudDepart ?? 0].rayon ?? 0, rB = d.noeuds[r.noeudArrivee ?? 0].rayon ?? 0;
    if (r.surface !== "bitume") { assert.equal(bandes.length, 0, `${r.id} : pas de peinture sur ${r.surface}`); continue; }
    if (r.largeur < 6.4 && !r.bretelle) { assert.equal(bandes.length, 0, `${r.id} : petite route de campagne, sans marquage`); continue; }
    assert.ok(bandes.length > 0, `${r.id} : aucun marquage`);
    for (const m of bandes) {
      assert.ok(m.s0 >= rA + 1 && m.s1 <= total - rB - 1 && m.s1 > m.s0, `${r.id} : peinture dans un carrefour (s=${m.s0.toFixed(0)})`);
      const oblique = m.lat1 !== undefined, sur = (m.lat > 0 ? r.surLargeurD : r.surLargeurG)?.[Math.round((m.s0 / total) * (r.points.length - 1))] ?? 0;
      assert.ok(Math.max(Math.abs(m.lat), Math.abs(m.lat1 ?? m.lat)) + (oblique ? 0.2 : m.larg / 2) <= demi + sur + 0.35 && (oblique || (m.larg >= 0.09 && m.larg <= 0.38)), `${r.id} : bande hors chaussée ou de largeur anormale`);
    }
  }
  // Route à deux voies : axe T1 (3 m tous les 13 m) en ligne droite, rives T2 (3 m tous les 6,5 m), ligne continue à l'approche
  const r = d.routes.find((q) => q.id === "vallee-nord")!, bandes = marquagesDeRoute(r, d.noeuds);
  const axe = bandes.filter((m) => m.lat === 0).sort((a, b) => a.s0 - b.s0), rive = bandes.filter((m) => m.lat > 0).sort((a, b) => a.s0 - b.s0);
  assert.ok(axe[0].s1 - axe[0].s0 > 30, "ligne continue avant le carrefour");
  let t1 = 0;
  for (let i = 1; i < axe.length; i++) if (Math.abs(axe[i].s0 - axe[i - 1].s0 - 13) < 1e-6 && Math.abs(axe[i].s1 - axe[i].s0 - 3) < 1e-6) t1++;
  assert.ok(t1 > 20, `tirets T1 trouvés : ${t1}`);
  assert.ok(Math.abs(rive[1].s0 - rive[0].s0 - 6.5) < 1e-6 && Math.abs(rive[0].s1 - rive[0].s0 - 3) < 1e-6, "rive T2");
  // Voies d'accès : séparation large à la place de la rive, flèches de rabattement tournées vers l'autoroute, et rien de la bretelle dans la voie lente
  for (const q of d.routes.filter((q) => q.bretelle && !q.acces && d.noeuds[(q.bretelle === "sortie" ? q.noeudDepart : q.noeudArrivee) ?? 0].voie)) {
    const L = q.points[q.points.length - 1].s, nez = (m: { s0: number; s1: number }) => (q.bretelle === "sortie" ? m.s0 < 20 : m.s1 > L - 20);
    assert.ok(marquagesDeRoute(q, d.noeuds).every((m) => m.lat > 0 || !nez(m)), `${q.id} : ligne dans la voie lente`);
  }
  for (const q of d.routes.filter((q) => q.autoroute && q.surLargeurD?.some((v) => v > 1.9))) {
    const l = marquagesDeRoute(q, d.noeuds).filter((m) => m.lat > 8 && !m.lat1), T2 = l.filter((m) => Math.abs(m.larg - 0.375) < 1e-6), T4 = l.filter((m) => m.s1 - m.s0 > 38.9 && m.larg < 0.3 && Math.abs(m.lat - 8.5) < 0.01);
    assert.ok(T2.length > 3, `${q.id} : voie d'accès sans séparation`); assert.ok(T2.every((a) => T4.every((b) => a.s1 <= b.s0 + 0.01 || a.s0 >= b.s1 - 0.01)), `${q.id} : rive et séparation superposées`);
  }
  // 2×2 voies : T4 de 39 m tous les 52 m
  const a1 = d.routes.filter((q) => q.id.split("~")[0] === "a1-droite").flatMap((q) => marquagesDeRoute(q, d.noeuds)).filter((m) => Math.abs(m.s1 - m.s0 - 39) < 1e-6);
  assert.ok(a1.length > 50, "tirets T4 sur l'A1");

  const pan = carte.decor!.panneaux;
  assert.ok(pan.filter((p) => p.type === "B14").length > 40 && pan.some((p) => p.type === "AB25") && pan.some((p) => p.type === "AB3a") && pan.filter((p) => p.type === "D").length > 40, `panneaux : ${pan.length}`);
  for (const p of pan) {
    assert.ok(carte.bordRoute!(p.x, p.z) > 0.8, `panneau ${p.type} sur un revêtement`);
    // Un mât au pied du panneau ; deux mâts à 1,5 m du centre pour un panneau de direction
    assert.ok(carte.autour(p.x, p.z).some((o) => (o.nom === "un panneau" || o.nom === "une balise") && o.forme === undefined && Math.hypot(o.x - p.x, o.z - p.z) < (p.type === "D" ? 1.6 : 0.01)), "panneau sans obstacle");
    if (p.type === "D") assert.ok(p.lignes!.length >= 1 && p.lignes!.every((l) => l.length > 2) && ["bleu", "vert", "blanc", "agglo", "finAgglo"].includes(p.fond!), "panneau de direction renseigné");
    if (p.type === "B14") assert.ok([50, 70, 80, 90, 110, 130].includes(p.valeur!), "valeur de limitation");
  }
});

test("panneaux annonciateurs : giratoires, carrefours et virages prévenus à temps, du bon côté", () => {
  const { d, carte } = mondesPrets()[0], pan = carte.decor!.panneaux, avance = (p: { cap: number }) => ({ x: Math.sin(p.cap), z: -Math.cos(p.cap) });
  let approches = 0, triangles = 0, schemas = 0;
  for (const r of d.routes) {
    const total = r.points[r.points.length - 1].s; if (r.niveau !== 0 || r.surface !== "bitume" || r.sensUnique || /^(ville|circuit)-/.test(r.id) || total < 420) continue;
    for (const fin of [true, false]) {
      const nd = d.noeuds[(fin ? r.noeudArrivee : r.noeudDepart) ?? -1]; if (!nd?.giratoire) continue; approches++;
      // Panneaux lus en venant par cette route : à droite de la voie, tournés vers qui arrive
      const vus = pan.filter((p) => { const a = avance(p); return r.points.some((q) => { const s = fin ? 1 : -1; return Math.hypot(q.x - p.x, q.z - p.z) < r.largeur / 2 + 7 && q.tx * s * a.x + q.tz * s * a.z > 0.95 && (p.x - q.x) * -q.tz * s + (p.z - q.z) * q.tx * s > 0 && (fin ? total - q.s : q.s) < 300; }); });
      if (vus.some((p) => p.type === "AB25" && Math.hypot(p.x - nd.x, p.z - nd.z) > 60)) triangles++;
      if (vus.some((p) => p.schema?.giratoire)) schemas++;
    }
  }
  assert.ok(triangles / approches > 0.85 && schemas / approches > 0.8, `giratoires annoncés : ${triangles} triangles et ${schemas} schémas pour ${approches} arrivées`);
  for (const p of pan) {
    if (p.schema) assert.ok(p.schema.bras.length >= 1 && p.schema.bras.every((b) => b.nom.length > 2 && Math.abs(b.angle) < 2.9), "bras du schéma");
    if (p.type !== "A1a" && p.type !== "A1b") continue;
    // Une dizaine de secondes de route plus loin, elle tourne bien du côté annoncé
    const a = avance(p); let mieux: { r: (typeof d.routes)[number]; i: number } | null = null, dm = 9;
    for (const r of d.routes) if (!p.route || r.id === p.route) r.points.forEach((q, i) => { const e = Math.hypot(q.x - p.x, q.z - p.z); if (e < dm + r.largeur / 2 - 3.5 && Math.abs(q.tx * a.x + q.tz * a.z) > 0.95) { dm = e; mieux = { r, i }; } });
    const { r, i } = mieux!, s = r.points[i].tx * a.x + r.points[i].tz * a.z > 0 ? 1 : -1, devant = r.points.filter((q) => { const e = (q.s - r.points[i].s) * s; return e > 40 && e < 200; }), sens = s > 0 ? devant : devant.reverse();
    // Le premier virage qui dure : un à-coup de quelques mètres n'en est pas un
    let fort: typeof devant = []; for (const q of sens) { if (Math.abs(q.courbure) > 1 / 110) fort.push(q); else if (fort.length && Math.abs(fort[fort.length - 1].s - fort[0].s) > 6) break; else fort = []; }
    assert.ok(fort.length > 0 && Math.sign(fort[0].courbure * s) === (p.type === "A1a" ? 1 : -1), `${r.id} : virage annoncé du mauvais côté`);
  }
});

test("terre-plein central (option) : 2×2 voies élargies, séparateur continu hors coupures, coupures bitumées franchissables", () => {
  const d = genererMonde(42, "azur", "Grande Île d'Azur", { terrePlein: true, autoroutes: false });
  const carte = construireCarteMonde(d, () => false);
  const base = genererMonde(42, "azur", "Grande Île d'Azur", { autoroutes: false });
  let coupures = 0;
  for (const r of d.routes) {
    const r0 = base.routes.find((q) => q.id === r.id)!;
    if (r.voies < 4) { assert.equal(r.terrePlein, undefined); assert.equal(r.largeur, r0.largeur); continue; }
    const tp = r.terrePlein!, total = r.points[r.points.length - 1].s;
    assert.ok(tp && tp.demi === DEMI_TERRE_PLEIN && Math.abs(r.largeur - r0.largeur - 2.7) < 1e-9, `${r.id} : terre-plein et largeur`);
    if (r.niveau === 0 && total > 1500) assert.ok(tp.coupures.length >= 3 && tp.coupures.length <= 4, `${r.id} : ${tp.coupures.length} coupures`);
    const en = (s: number) => r.points.reduce((m, c) => (Math.abs(c.s - s) < Math.abs(m.s - s) ? c : m));
    for (const c of tp.coupures) {
      coupures++;
      assert.ok(Math.abs(c.s1 - c.s0 - LONGUEUR_COUPURE) < 1e-9 && c.s0 > 300 && c.s1 < total - 300, `${r.id} : coupure mal placée`);
      const p = en((c.s0 + c.s1) / 2);
      assert.equal(carte.lireSol(p.x, p.z).mu, 1, "coupure bitumée");
      assert.ok(!carte.autour(p.x, p.z).some((o) => o.nom === "le séparateur central" && o.forme === "segment"
        && Math.hypot((o.x1 + o.x2) / 2 - p.x, (o.z1 + o.z2) / 2 - p.z) < Math.hypot(o.x2 - o.x1, o.z2 - o.z1) / 2 + 0.5 - 6), "coupure dégagée");
    }
    // En section courante : bande centrale non roulante avec son séparateur, et quatre voies bitumées à ±(demi+1,75) et ±(demi+5,25)
    const p = en(total * 0.37);
    if (r.niveau === 0 && !tp.coupures.some((c) => p.s > c.s0 - 12 && p.s < c.s1 + 12)) {
      assert.ok(carte.lireSol(p.x, p.z).mu < 0.8, `${r.id} : terre-plein roulant`);
      assert.ok(carte.autour(p.x, p.z).some((o) => o.nom === "le séparateur central"), `${r.id} : pas de séparateur`);
      for (const lat of [tp.demi + 1.75, tp.demi + 5.25, -(tp.demi + 1.75), -(tp.demi + 5.25)]) {
        const sol = carte.lireSol(p.x - p.tz * lat, p.z + p.tx * lat);
        assert.ok(sol.mu === 1 && Math.abs(sol.hauteur - (p.y + p.devers * lat)) < 0.03, `${r.id} : voie à ${lat} m`);
      }
    }
    const bandes = marquagesDeRoute(r, d.noeuds);
    assert.ok(bandes.every((m) => Math.abs(m.lat) >= tp.demi), `${r.id} : peinture sur le terre-plein`);
  }
  assert.ok(coupures >= 20, `coupures : ${coupures}`);
});

test("échangeur dénivelé (option) : nœuds de pleine voie, A1 continue sur un pont, bretelles à sens unique, deux niveaux lus selon l'altitude", () => {
  assert.equal(genererMonde(42).noeuds.length, 31, "sans l'option, le monde garde ses 31 carrefours");
  for (const preset of MONDES_PRETS) {
    const d = genererMonde(preset.graine, preset.id, preset.nom, { echangeurs: true, autoroutes: false });
    const carte = construireCarteMonde(d, () => false), terrain = terrainRendu(carte);
    const voies = d.noeuds.filter((n) => n.voie);
    assert.deepEqual(voies.map((n) => n.voie), ["divergence", "insertion", "passage", "passage", "insertion", "divergence"], `${preset.nom} : nœuds de l'échangeur`);
    for (const n of voies) assert.ok(n.rayon === 0 && !n.giratoire, "nœud de pleine voie sans plateau ni giratoire");
    const n13 = d.noeuds[13];
    assert.ok(n13.giratoire && !d.routes.some((r) => r.voies >= 4 && (r.noeudDepart === 13 || r.noeudArrivee === 13)), "N13 : giratoire de la voirie secondaire, l'A1 n'y passe plus");
    const bretelles = d.routes.filter((r) => r.sensUnique);
    assert.equal(bretelles.length, 4);
    for (const r of bretelles) {
      const a = d.noeuds[r.noeudDepart!], b = d.noeuds[r.noeudArrivee!];
      assert.ok((a.voie === "divergence" && b.id === 13) || (a.id === 13 && b.voie === "insertion"), `${r.id} : sortie = divergence → giratoire, entrée = giratoire → insertion`);
      assert.equal(r.voies, 1);
    }
    // Continuité de l'A1 à travers chaque nœud de pleine voie : cap, pente, largeur
    for (const n of voies) {
      const arr = d.routes.find((r) => r.voies >= 4 && r.noeudArrivee === n.id)!, dep = d.routes.find((r) => r.voies >= 4 && r.noeudDepart === n.id)!;
      const pa = arr.points[arr.points.length - 1], pa3 = arr.points[arr.points.length - 4], pb = dep.points[0], pb3 = dep.points[3];
      let cap = Math.abs(Math.atan2(pa.x - pa3.x, pa.z - pa3.z) - Math.atan2(pb3.x - pb.x, pb3.z - pb.z)) * 180 / Math.PI;
      if (cap > 180) cap = 360 - cap;
      assert.ok(cap < 4, `${preset.nom} N${n.id} : cassure de cap ${cap.toFixed(1)}°`);
      assert.ok(Math.abs((pa.y - pa3.y) / (pa.s - pa3.s) - (pb3.y - pb.y) / (pb3.s - pb.s)) < 0.03, `N${n.id} : cassure de pente`);
      assert.equal(arr.largeur, dep.largeur);
    }
    // Pentes (bretelles ≤ 7 %), physique = ruban à 2 cm près (lu à l'altitude de l'usager), terrain rendu sous les chaussées au sol
    for (const r of d.routes) {
      if (!/ech13|pont13/.test(r.id)) continue;
      const p = r.points;
      for (let i = 1; i < p.length; i++) {
        const pente = Math.abs(p[i].y - p[i - 1].y) / (p[i].s - p[i - 1].s);
        assert.ok(pente <= (r.sensUnique ? 0.07 : 0.08) + 0.002, `${r.id} : pente ${(pente * 100).toFixed(1)} %`);
        if (Math.hypot(p[i].x - n13.x, p[i].z - n13.z) < n13.giratoire!.rIlot + 0.4) continue;
        for (const f of [-1, 0, 1]) {
          const dl = f * (r.largeur / 2 - 0.4), x = p[i].x - p[i].tz * dl, z = p[i].z + p[i].tx * dl, ruban = p[i].y + p[i].devers * dl;
          const e = Math.abs(carte.hauteurSol(x, z, ruban + 0.5) - ruban);
          assert.ok(e < (r.sensUnique || r.niveau > 0 ? 0.02 : 0.04), `${preset.nom} ${r.id} s=${p[i].s.toFixed(0)} : physique à ${e.toFixed(3)} m du ruban`);
          if (r.niveau === 0) assert.ok(terrain(x, z) < ruban - 0.04, `${r.id} s=${p[i].s.toFixed(0)} : terrain rendu au-dessus du ruban`);
        }
      }
    }
    // Deux niveaux au droit du giratoire : le tablier pour qui roule dessus (ou sans altitude), le sol pour qui passe dessous
    const pont = d.routes.find((r) => r.id === "a1-pont13")!, pm = pont.points[Math.floor(pont.points.length / 2)];
    assert.ok(pont.niveau > 0 && pm.y - n13.y > 5.5, "tablier à plus de 5,5 m du giratoire");
    assert.ok(Math.abs(carte.hauteurSol(pm.x, pm.z) - pm.y) < 0.05 && Math.abs(carte.hauteurSol(pm.x, pm.z, pm.y + 0.6) - pm.y) < 0.05, "sur le pont");
    const xr = n13.x + n13.giratoire!.rIlot + 3, sousPont = carte.lireSol(xr, n13.z, n13.y + 0.6);
    assert.ok(Math.abs(sousPont.hauteur - n13.y) < 0.03 && sousPont.mu === 1, `anneau du giratoire sous le pont : ${sousPont.hauteur.toFixed(2)} pour ${n13.y.toFixed(2)}`);
    // Les obstacles du sol ne gênent pas le tablier, et les parapets ne gênent pas le sol
    for (const o of carte.autour(pm.x, pm.z)) assert.ok(o.yMin !== undefined || o.yMax !== undefined, `${o.nom} sans plage d'altitude au droit du pont`);
    assert.ok(carte.decor!.zebras.length >= 8 && carte.decor!.panneaux.filter((q) => q.type === "J5").length === 4, "zébras et balises de divergent");
    assert.ok(carte.decor!.panneaux.some((q) => q.type === "D" && q.lignes![0] === "SORTIE"), "panneau de sortie");
  }
});

test("mobilier cassable : chaque borne, panneau et lampadaire porte son énergie de rupture, s'abat en un objet autonome et se relève", async () => {
  // Faux DOM minimal : les textures canvas restent vides, seule la géométrie compte ici
  const ctx = new Proxy({}, { get: (_t, k) => (k === "canvas" ? {} : () => ({ addColorStop() {} })), set: () => true });
  const g = globalThis as { document?: unknown };
  const avant = g.document;
  g.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  try {
    const { DecorProcedural } = await import("../src/carte/renduMonde.ts");
    const d = genererMonde(42, "azur", "Grande Île d'Azur");
    const carte = construireCarteMonde(d, () => false);
    const decor = new DecorProcedural(d, carte);
    const dec = carte.decor!;
    const trouver = (x: number, z: number, famille: string, i: number) => carte.autour(x, z).filter((o) => o.forme === undefined && o.mobilier?.famille === famille && o.mobilier.i === i);
    const attendus: [string, number, number, number, number, number][] = [];
    attendus.push(["borne", 5, dec.bornes[5].x, dec.bornes[5].z, 400, 3]);
    attendus.push(["lampadaire", 3, dec.lampadaires[3].x, dec.lampadaires[3].z, 14000, 120]);
    const iB14 = dec.panneaux.findIndex((p) => p.type === "B14"), iD = dec.panneaux.findIndex((p) => p.type === "D");
    attendus.push(["panneau", iB14, dec.panneaux[iB14].x, dec.panneaux[iB14].z, 6000, 25]);
    attendus.push(["panneau", iD, dec.panneaux[iD].x, dec.panneaux[iD].z, 12000, 60]);
    const mesure = (m: { geometry: { getAttribute(n: string): { array: ArrayLike<number> } } }) => { let s = 0; const a = m.geometry.getAttribute("position").array; for (let k = 0; k < a.length; k++) s += a[k]; return s; };
    type LotTest = { mesh: { geometry: { getAttribute(n: string): { array: ArrayLike<number> } } } };
    const lots = (decor as unknown as { lotsMobilier: Map<string, [LotTest, number]> }).lotsMobilier;
    for (const [famille, i, x, z, energie, masse] of attendus) {
      const obs = trouver(x, z, famille, i);
      assert.equal(obs.length, famille === "panneau" && i === iD ? 2 : 1, `${famille} ${i} : obstacles`);
      const o = obs[0];
      assert.ok(o.forme === undefined && o.casse && o.casse.energie === energie && o.casse.masse === masse && o.casse.hauteur >= 1, `${famille} : énergie de rupture`);
      const lotNom = famille === "panneau" ? `mat:${i}` : `${famille}:${i}`;
      decor.chargerAutour(x, z, 200);
      const lot = lots.get(lotNom)![0], s0 = mesure(lot.mesh);
      const objet = decor.abattre(o);
      assert.ok(objet && objet.children.length >= (famille === "borne" ? 1 : 2), `${famille} : objet autonome complet`);
      assert.ok(Math.abs(objet.position.x - (famille === "panneau" ? dec.panneaux[i].x : x)) < 1e-6, "origine au pied");
      // Géométrie de l'objet autour de son pied : pas plus large qu'un panneau d'autoroute (5,6 m), pas sous le sol, hauteur de l'élément
      let yMax = -Infinity, rMax = 0, yMin = Infinity;
      objet.traverse((c) => {
        const m = c as unknown as { isMesh?: boolean; position: { x: number; y: number; z: number }; geometry: { getAttribute(n: string): { array: ArrayLike<number> } } };
        if (!m.isMesh) return;
        const a = m.geometry.getAttribute("position").array;
        for (let k = 0; k < a.length; k += 3) { yMax = Math.max(yMax, a[k + 1] + m.position.y); yMin = Math.min(yMin, a[k + 1] + m.position.y); rMax = Math.max(rMax, Math.hypot(a[k] + m.position.x, a[k + 2] + m.position.z)); }
      });
      assert.ok(yMin > -0.2 && yMax > 0.8 && yMax < 7 && rMax < 2.9, `${famille} : gabarit de l'objet (y ${yMin.toFixed(2)}…${yMax.toFixed(2)}, r ${rMax.toFixed(2)})`);
      assert.notEqual(mesure(lot.mesh), s0, `${famille} : masqué dans le maillage fusionné`);
      assert.equal(decor.abattre(o), null, "déjà abattu");
      if (famille === "lampadaire") assert.equal(carte.lampadaires![i].eteint, true, "lampadaire abattu éteint");
      decor.relever(o);
      assert.equal(mesure(lot.mesh), s0, `${famille} : remis en place à l'identique`);
      if (famille === "lampadaire") assert.equal(carte.lampadaires![i].eteint, false);
    }
    decor.dispose();
  } finally {
    g.document = avant;
  }
});

test("recaler : toujours une vraie route, dans le sens de circulation, même loin de tout tracé", () => {
  const { d, carte } = mondesPrets()[0];
  for (const [x, z] of [[0, 0], [5200, 5200], [-4800, 300], [1500, -2600], [300, 4900]]) {
    const rec = carte.recaler(x, z);
    // `bordRoute` ne compte que les routes au sol ; au large, la plus proche peut être un pont.
    const surPont = d.routes.some((r) => r.niveau > 0 && r.points.some((p) => Math.hypot(p.x - rec.x, p.z - rec.z) < r.largeur / 2 - 0.5));
    assert.ok(surPont || carte.bordRoute!(rec.x, rec.z) < -0.5, `recalage hors chaussée depuis (${x}, ${z})`);
    assert.ok(!(rec.x === d.departs[0].x && rec.z === d.departs[0].z) || Math.hypot(x - rec.x, z - rec.z) < 2000, "pas de renvoi au centre-ville");
  }
  // Des deux côtés de l'axe, on repart sur la voie de droite de son sens de marche
  const r = d.routes.find((q) => q.id === "vallee-nord")!, p = r.points[Math.floor(r.points.length / 2)];
  for (const c of [-1, 1]) {
    const rec = carte.recaler(p.x - p.tz * 3 * c, p.z + p.tx * 3 * c);
    const droite = (rec.x - p.x) * Math.cos(rec.cap) + (rec.z - p.z) * Math.sin(rec.cap);
    assert.ok(droite > 0.5, `côté ${c} : recalé à gauche de son sens de marche`);
  }
});

test("mémoire des mondes : position reprise, dernière carte retrouvée, anciennes îles oubliées", () => {
  const store = stockageMemoire(), ile = { graine: 42, nom: "Grande Île d'Azur", longueurKm: 157, nbRoutes: 96, nbCarrefours: 59 };
  store.setItem(CLE_MEMOIRE_MONDES, JSON.stringify({ mondes: [{ ...ile, id: "azur", dernierAcces: 1, dernierePos: { x: 120, z: 1200, cap: 0.5, zone: "Centre-Ville" } }, { ...ile, id: "cretes", graine: 137, dernierAcces: 3 }, { ...ile, id: "reel-cambrai", graine: 59122, dernierAcces: 4 }], pile: ["azur", "reel-cambrai"], index: 1 }));
  const mem = new MemoireMondes(store);
  assert.equal(mem.dernier()?.id, "azur"); assert.equal(mem.dernier()?.dernierePos?.x, 120); assert.equal(mem.parId("cretes"), null); assert.equal(mem.parId("reel-cambrai"), null);
  mem.enregistrer({ ...ile, id: "azur", longueurKm: 160 });
  const relu = new MemoireMondes(store);
  assert.equal(relu.parId("azur")?.dernierePos?.x, 120, "position gardée"); assert.equal(relu.parId("azur")?.longueurKm, 160);
  store.setItem(CLE_MEMOIRE_MONDES, "{cassé"); assert.equal(new MemoireMondes(store).dernier(), null);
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

const longueurDe = (r: { points: { s: number }[] }) => r.points[r.points.length - 1].s;

test("terres lointaines : l'ancienne grande carte y est au complet et à l'identique, routes, équipements, bâtiments, sol", () => {
  const a = genererMonde(42, "azur", "A", { etendue: "proche", autoroutes: false, tardifs: false }), b = genererMonde(42, "azur", "A", { maillage: false, autoroutes: false, tardifs: false });
  assert.equal(a.noeuds.length, 59); assert.equal(a.routes.length, 96);
  assert.deepEqual(b.noeuds.slice(0, 59), a.noeuds);
  for (const k of ["stations", "garages", "concessions", "relais", "lieux", "departs"] as const) {
    // L'enseigne d'époque revient aux deux garages les plus isolés de la carte : elle peut changer de mains, et l'enseigne des garages dépend du partage sur la carte entière ; pas le reste.
    const nu = (l: readonly object[]) => l.map((o) => ({ ...o, epoque: undefined, ...(k === "garages" ? { propre: undefined, enseigne: undefined, nom: undefined, specialite: undefined } : {}) })); assert.deepEqual(nu(b[k]!.slice(0, a[k]!.length)), nu(a[k]!), k);
  }
  for (const k of ["batiments", "arbres"] as const) { const l = new Set((b[k] as object[]).map((x) => JSON.stringify(x))); assert.ok((a[k] as object[]).every((x) => l.has(JSON.stringify(x))), k); }
  const ca = construireCarteMonde(a, () => false), cb = construireCarteMonde(b, () => false);
  // Un pont s'ouvre là où une nouvelle route le rejoint : ses murets peuvent changer, lui non.
  const ponts = (l: typeof a.routes) => l.map((r) => ({ ...r, parapetOuvert: undefined })); assert.deepEqual(ponts(b.routes.slice(0, 96)), ponts(a.routes), "routes, aires et trottoirs compris");
  for (const r of a.routes) for (let i = 0; i < r.points.length; i += 2) for (const d of [-r.largeur / 2, 0, r.largeur / 2]) {
    const p = r.points[i], x = p.x - p.tz * d, z = p.z + p.tx * d, e = Math.abs(ca.hauteurSol(x, z, p.y + 1) - cb.hauteurSol(x, z, p.y + 1));
    assert.ok(e < 0.01, `${r.id} s=${p.s.toFixed(0)} : sol à ${e.toFixed(3)} m`);
  }
  for (const q of [...a.stations, ...a.garages, ...a.concessions!, ...a.relais, ...a.lieux]) assert.ok(Math.abs(ca.hauteurSol(q.x, q.z) - cb.hauteurSol(q.x, q.z)) < 0.01, `${q.id} : sol déplacé`);
});

test("taille du monde : plus de 200 km² de terres, plus de 300 km de routes, chaque terre lointaine a ses paysages et son nom", () => {
  const { d, carte } = mondesPrets()[0], PAS = 100, noms = new Map<string, number>(), biomes = new Map<string, Set<string>>();
  const secs = new Map<string, number>();
  let n = 0;
  for (let x = -d.rayon; x < d.rayon; x += PAS) for (let z = -d.rayon; z < d.rayon; z += PAS) {
    const y = d.hauteurNaturelle(x, z); if (y <= 0.5) continue;
    n++;
    const nom = d.nomTerre!(x, z); if (!nom) continue;
    noms.set(nom, (noms.get(nom) ?? 0) + 1);
    if (!biomes.has(nom)) biomes.set(nom, new Set()); const b = d.lireBiome(x, z, y); biomes.get(nom)!.add(b);
    if (b === "cote" || b === "canyon") secs.set(nom, (secs.get(nom) ?? 0) + 1);
  }
  const km2 = (n * PAS * PAS) / 1e6;
  assert.ok(km2 >= 200, `${km2.toFixed(1)} km² de terres`);
  assert.ok(d.longueurTotale >= 300_000, `${(d.longueurTotale / 1000).toFixed(1)} km de routes`);
  assert.deepEqual([...noms.keys()].sort(), ["Bois-Noir", "Courbelande", "Grand Sud", "Landes du Couchant", "Mesas", "Salines"]);
  for (const [nom, c] of noms) assert.ok((c * PAS * PAS) / 1e6 > 9, `${nom} trop petite`);
  assert.ok(biomes.get("Mesas")!.has("canyon") && biomes.get("Bois-Noir")!.has("neige") && biomes.get("Landes du Couchant")!.has("montagne"));
  // Un pays vert : sable et roche ocre par touches seulement, dans chaque terre
  for (const [nom, c] of noms) assert.ok((secs.get(nom) ?? 0) / c < 0.16, `${nom} : ${(100 * (secs.get(nom) ?? 0) / c).toFixed(0)} % de sable ou de roche ocre`);
  // Rien au bord du monde : la mer partout, avec de la marge avant la fin de l'horizon
  for (let t = -d.rayon; t <= d.rayon; t += 50) for (const [x, z] of [[t, d.rayon], [t, -d.rayon], [d.rayon, t], [-d.rayon, t]]) assert.ok(d.hauteurNaturelle(x, z) < -5, `terre au bord du monde en ${x}, ${z}`);
  assert.equal(carte.zoneEn(-9000, 1000), carte.zoneEn(-9000, 1000)); assert.match(carte.zoneEn(1000, 7000), /\S/);
});

test("réseau : tout le monde est joignable par le GPS depuis Port-Azur, et aucune route n'est un cul-de-sac", () => {
  const { d } = mondesPrets()[0], g = new Guide(d.routes), dep = d.departs[0];
  for (const r of d.routes) { const p = r.points[r.points.length >> 1]; assert.ok(g.tracer(dep.x, dep.z, p.x, p.z), `${r.id} injoignable`); }
  for (const nd of d.noeuds) assert.ok(d.routes.filter((r) => r.noeudDepart === nd.id || r.noeudArrivee === nd.id).length >= 2, `${nd.nom} : cul-de-sac`);
  // Chaque terre lointaine garde un accès si l'on ferme une route quelconque : au moins deux entrées partout.
  const joints = (sauf: string) => { const vus = new Set([0]), file = [0]; while (file.length) { const n = file.pop()!; for (const r of d.routes) if (r.id !== sauf && (r.noeudDepart === n || r.noeudArrivee === n)) { const m = r.noeudDepart === n ? r.noeudArrivee! : r.noeudDepart!; if (!vus.has(m)) { vus.add(m); file.push(m); } } } return vus.size; };
  for (const r of d.routes.slice(96)) assert.equal(joints(r.id), d.noeuds.length, `${r.id} : seul accès à une partie du monde`);
});

test("équipements des terres lointaines : stations, garages, relais, arrêts de taxi, concessions et départs dans chacune", () => {
  const { d } = mondesPrets()[0];
  for (const nom of ["Bois-Noir", "Grand Sud", "Landes du Couchant", "Mesas", "Salines"]) for (const k of ["stations", "garages", "relais", "lieux", "departs"] as const) assert.ok((d[k] as { x: number; z: number }[]).some((q) => d.nomTerre!(q.x, q.z) === nom), `${nom} sans ${k}`);
  for (const q of ["ville3-", "ville4-"]) assert.ok(d.routes.filter((r) => r.id.startsWith(q)).length >= 12, q);
});

test("panneaux de direction : chaque secteur affiché tient dans son atlas, un atlas trop petit est refusé, le rendu ne garde que les environs", async () => {
  const ctx = new Proxy({}, { get: (_t, k) => (k === "canvas" ? {} : k === "measureText" ? (t: string) => ({ width: t.length * 12 }) : () => ({ addColorStop() {} })), set: () => true }), g = globalThis as { document?: unknown }, avant = g.document;
  g.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  try {
    const { DecorProcedural, PLACES_DIRECTION, textureDirection } = await import("../src/carte/renduMonde.ts"), { Vector3 } = await import("three"), { d, carte } = mondesPrets()[0];
    assert.throws(() => textureDirection(Array.from({ length: PLACES_DIRECTION + 1 }, () => ({ lignes: ["X"] }))), /atlas/);
    assert.ok(carte.decor!.panneaux.filter((p) => p.type === "D").length > PLACES_DIRECTION, "un seul atlas ne suffirait plus");
    const decor = new DecorProcedural(d, carte);
    type Prive = { lotsMobilier: Map<string, unknown>; secteurs: Map<string, { groupe: { visible: boolean } | null; x0: number; z0: number }> };
    const prive = decor as unknown as Prive, charges = () => [...prive.secteurs.values()].filter((s) => s.groupe);
    // Un tour du monde : partout les panneaux proches sont là, et ce qui est loin est rendu
    for (const id of ["belrive", "salines", "montorage", "mesas", "aiguilles", "centre"]) {
      const q = d.departs.find((p) => p.id === id) ?? d.departs[0];
      decor.suivre(new Vector3(q.x, 0, q.z), 0); // une seule image après la téléportation : le sol sous les roues est déjà construit
      assert.ok(prive.secteurs.get(`${Math.floor(q.x / 1500)},${Math.floor(q.z / 1500)}`)!.groupe, `${id} : pas de route à l'arrivée`);
      decor.chargerAutour(q.x, q.z, 1500);
      carte.decor!.panneaux.forEach((p, i) => { if (Math.hypot(p.x - q.x, p.z - q.z) < 1400) assert.ok(prive.lotsMobilier.has(`mat:${i}`) && prive.lotsMobilier.has(`face:${i}`), `${id} : panneau ${i} absent`); });
      for (const s of charges()) assert.ok(Math.hypot(s.x0 + 750 - q.x, s.z0 + 750 - q.z) < 6000, `${id} : secteur lointain gardé`);
      assert.ok(charges().length < 60, `${charges().length} secteurs sur ${prive.secteurs.size}`);
    }
    // Un lampadaire couché le reste quand son secteur est libéré puis reconstruit
    const l = carte.decor!.lampadaires[3], o = carte.autour(l.x, l.z).find((q) => q.forme === undefined && q.mobilier?.famille === "lampadaire" && q.mobilier.i === 3)!, y = () => { const [lot, k] = prive.lotsMobilier.get("lampadaire:3") as [{ mesh: { geometry: { getAttribute(n: string): { getY(i: number): number } } } }, number]; return lot.mesh.geometry.getAttribute("position").getY(k * 72 + 5); };
    decor.chargerAutour(l.x, l.z, 100); const debout = y(); assert.ok(decor.abattre(o)); assert.ok(y() < debout - 300);
    decor.chargerAutour(-9000, 0, 300); assert.ok(!prive.lotsMobilier.has("lampadaire:3"), "secteur libéré"); decor.chargerAutour(l.x, l.z, 100); assert.ok(y() < debout - 300, "toujours couché"); decor.relever(o); assert.equal(y(), debout);
    decor.dispose();
  } finally { g.document = avant; }
});

test("carte agrandie : l'île d'origine est inchangée (routes, équipements, départs, sol), et tout le neuf est joignable", () => {
  const a = genererMonde(42, "azur", "A", { etendue: false, autoroutes: false, tardifs: false }), b = genererMonde(42, "azur", "A", { maillage: false, autoroutes: false, tardifs: false });
  assert.equal(genererMonde(42).noeuds.length, 31, "les autres mondes gardent leur taille");
  assert.ok(b.rayon > 9000 && b.longueurTotale > 145_000, `${b.rayon} m, ${(b.longueurTotale / 1000).toFixed(1)} km`);
  assert.deepEqual(b.noeuds.slice(0, a.noeuds.length), a.noeuds);
  const ca = construireCarteMonde(a, () => false), cb = construireCarteMonde(b, () => false); // pose aussi les trottoirs
  // Les garages ajoutés à la grande carte élargissent quelques routes d'origine : tracé et largeur se comparent, pas les aires.
  const nu = (l: typeof a.routes) => l.map(({ surLargeurD, surLargeurG, surLargeurStabilisee, trottoirD, trottoirG, ...r }) => r);
  assert.deepEqual(nu(b.routes.slice(0, a.routes.length)), nu(a.routes));
  assert.deepEqual(b.lieux.slice(0, a.lieux.length), a.lieux, "lieux");
  for (const k of ["stations", "relais", "departs"] as const) assert.deepEqual(b[k].slice(0, a[k].length), a[k], k);
  // La petite île convertit deux de ses garages en concessions moto : seuls les emplacements se comparent.
  const place = (g: { id: string; x: number; z: number; cap: number }) => [g.id, g.x, g.z, g.cap];
  // Les garages BD de complément et les concessions remplissent les vides de chaque monde : ils diffèrent d'une taille à l'autre.
  const ajoute = (g: { id: string }) => g.id.startsWith("gar-ad-"), dOrigine = a.garages.filter((g) => !ajoute(g)), neufs = [...a.garages.filter(ajoute), ...b.garages.slice(dOrigine.length)];
  assert.deepEqual(b.garages.slice(0, dOrigine.length).map(place), dOrigine.map(place), "garages");
  const cles = new Set(b.batiments.map((x) => JSON.stringify(x)));
  assert.ok(a.batiments.every((x) => cles.has(JSON.stringify(x))), "un bâtiment d'origine a bougé");

  // Sol au centimètre près, sauf autour des cinq routes qui quittent l'île (terrassement : 210 m + une maille)
  const neuves = b.routes.slice(a.routes.length).flatMap((r) => r.points.filter((_, i) => i % 4 === 0)).filter((p) => Math.hypot(p.x, p.z) < 5900);
  let pire = 0, ou = "";
  for (let x = -5500; x <= 5500; x += 50) for (let z = -5500; z <= 5500; z += 50) {
    if (Math.hypot(x, z) > 5500) continue;
    if (neufs.some((g) => Math.hypot(g.x - x, g.z - z) < 60) || [...a.concessions!, ...b.concessions!].some((g) => Math.hypot(g.x - x, g.z - z) < 90)) continue; // aires et leur raccord
    if (neuves.some((p) => Math.abs(p.x - x) < 270 && Math.abs(p.z - z) < 270)) continue;
    const d = Math.abs(ca.hauteurSol(x, z) - cb.hauteurSol(x, z));
    if (d > pire) { pire = d; ou = `${x},${z}`; }
  }
  assert.ok(pire < 0.01, `sol modifié de ${pire.toFixed(2)} m en ${ou}`);
  // Sur toutes les chaussées d'origine, bords compris
  for (const r of a.routes) for (const p of r.points) for (const d of [-r.largeur / 2, 0, r.largeur / 2]) {
    const x = p.x - p.tz * d, z = p.z + p.tx * d, y = p.y + 1, e = Math.abs(ca.hauteurSol(x, z, y) - cb.hauteurSol(x, z, y));
    assert.ok(e < 0.01, `${r.id} s=${p.s.toFixed(0)} d=${d} : ${e.toFixed(3)} m`);
  }

  const g = new Guide(cb.routes), dep = cb.departs[0];
  for (const c of [...b.stations, ...b.garages, ...b.relais, ...b.departs].filter((c) => Math.hypot(c.x, c.z) > 5400)) {
    const it = g.tracer(dep.x, dep.z, c.x, c.z);
    assert.ok(it, `${c.nom} injoignable`);
    for (let i = 1; i < it.points.length - 1; i++) assert.ok(Math.hypot(it.points[i].x - it.points[i - 1].x, it.points[i].z - it.points[i - 1].z) < 25, `${c.nom} : saut dans le tracé`);
  }
});

test("vue lointaine : les routes au sol restent posées sur le relief dessiné, au lieu de flotter dans le ciel", () => {
  const { d, carte } = mondesPrets()[0], h = horizonRendu(carte, "loin"), l: number[] = [];
  for (const r of d.routes) if (r.niveau === 0) for (const p of r.points) if (Math.abs(p.y - d.hauteurNaturelle(p.x, p.z)) < 13) l.push(p.y - h(p.x, p.z));
  l.sort((a, b) => a - b); const q = (f: number) => l[Math.floor(f * (l.length - 1))]; assert.ok(q(0.5) < 3 && q(0.95) < 6 && q(0.99) < 11, `${q(0.5)} ${q(0.95)} ${q(0.99)}`);
});
