// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { centreObstacle } from "../src/chocs.ts";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import type { Carte, DonneesMonde } from "../src/carte/types.ts";
import { FONDS_POSES } from "../src/carte/fondsPoses.ts";
import { accueils } from "../src/accueilGarages.ts";
import { Flaneurs, autosFond, avecFonds, chercherFonds, resumer, dansBoite, fondsDe, obstaclesFond, pointFond, solsFond } from "../src/fondLieux.ts";
import { Guide } from "../src/itineraire.ts";
import { CHARGEURS } from "../src/langues.ts";
import { GENRES, MOTIFS, MOTIF_PISTE, obstaclesLieu, PROFILS } from "../src/lieux.ts";
import { construireFond } from "../src/modeleFonds.ts";
import { silhouetteGaree } from "../src/modeleGares.ts";
import { emportVehicule, GestionnaireLivraisons, RAYON_RELAIS, type MissionSauvee } from "../src/livraisons.ts";

const mondes: { d: DonneesMonde; carte: Carte }[] = MONDES_PRETS.map((p) => { const d = genererMonde(p.graine, p.id, p.nom); return { d, carte: construireCarteMonde(d, () => false) }; });
const azur = mondes[0], auto = emportVehicule("voiture", "berline_l6", 0);
const gestion = (graine: number, m = azur) => { const g = new GestionnaireLivraisons(graine); g.definirRelais(m.d.relais, m.d.lieux); return g; };

test("lieux : assez nombreux, variés, répartis et uniques", () => {
  for (const { d } of mondes) {
    const genres = new Set(d.lieux.map((l) => l.genre));
    assert.ok(d.lieux.length >= (d.id === "azur" ? 20 : 10), `${d.id} : ${d.lieux.length} lieux`);
    assert.ok(genres.size >= (d.id === "azur" ? 18 : 10), `${d.id} : ${genres.size} genres`);
    for (const k of ["id", "nom"] as const) assert.equal(new Set(d.lieux.map((l) => l[k])).size, d.lieux.length, `${d.id} : ${k} en double`);
    const ville = d.lieux.filter((l) => /Port-Azur/.test(l.zone)).length;
    assert.ok(ville >= 4 && ville <= d.lieux.length / 2, `${d.id} : ${ville} lieux en ville`);
  }
});

test("placement : aire revêtue au ras de la route, décor hors chaussée, rien ne se chevauche", () => {
  for (const { d, carte } of mondes) for (const l of d.lieux) {
    const ctx = `${d.id} ${l.id}`, s = Math.sin(l.cap), c = Math.cos(l.cap), en = (x: number, z: number) => [l.x + c * x - s * z, l.z + s * x + c * z] as const;
    let r = d.routes[0], p = r.points[0], dist = Infinity;
    for (const q of d.routes) for (const b of q.points) { const e = Math.hypot(b.x - l.x, b.z - l.z); if (e < dist) { dist = e; r = q; p = b; } }
    assert.ok(dist > r.largeur / 2 + 1 && carte.bordRoute!(l.x, l.z) < -1, `${ctx} : pas sur une aire`);
    assert.ok(carte.lireSol(l.x, l.z).mu >= 0.7, `${ctx} : aire trop glissante`);
    assert.ok(d.noeuds.every((n) => Math.hypot(n.x - l.x, n.z - l.z) > (n.rayon ?? 12) + 30), `${ctx} : trop près d'un carrefour`);
    // De plain-pied, de l'axe de la route jusqu'au pied du décor
    const n = Math.ceil((dist + l.bord + 2) / 0.25), ux = (l.x - p.x) / dist, uz = (l.z - p.z) / dist; let avant = NaN;
    for (let k = 0; k <= n; k++) {
      const sol = carte.lireSol(p.x + ux * k * 0.25, p.z + uz * k * 0.25);
      if (k) assert.ok(Math.abs(sol.hauteur - avant) < 0.03, `${ctx} : marche de ${(sol.hauteur - avant).toFixed(3)} m`);
      assert.equal(sol.arete, undefined, `${ctx} : bordure en travers`); avant = sol.hauteur;
    }
    // Voie de l'aire dégagée, et décor entier hors de tout revêtement
    const siens = obstaclesLieu(l);
    assert.equal(siens.length, 2);
    for (const o of siens) {
      assert.ok(o.forme === "boite"); const so = Math.sin(o.cap), co = Math.cos(o.cap);
      for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) {
        const x = o.x + so * o.dL * b + co * o.dl * a, z = o.z - co * o.dL * b + so * o.dl * a;
        assert.ok(carte.bordRoute!(x, z) > 0.3, `${ctx} : ${o.nom} mord la chaussée`);
        assert.ok(carte.hauteurSol(x, z) > 0.5, `${ctx} : ${o.nom} dans l'eau`);
        for (const t of d.batiments) { const st = Math.sin(t.cap), ct = Math.cos(t.cap), dx = x - t.x, dz = z - t.z; assert.ok(Math.abs(dx * ct + dz * st) > t.largeur / 2 || Math.abs(dx * st - dz * ct) > t.profondeur / 2, `${ctx} : ${o.nom} dans un bâtiment`); }
      }
      assert.ok(carte.autour(o.x, o.z).some((q) => q.nom === o.nom), `${ctx} : ${o.nom} sans collision`);
    }
    for (let z = -9; z <= 9; z += 1) for (const x of [-0.9, 0, 0.9]) {
      const [px, pz] = en(x, z);
      for (const o of carte.autour(px, pz)) {
        if (o.forme === "segment") continue;
        if (o.forme === "boite") { const so = Math.sin(o.cap), co = Math.cos(o.cap), dx = px - o.x, dz = pz - o.z; assert.ok(Math.abs(dx * so - dz * co) > o.dL || Math.abs(dx * co + dz * so) > o.dl, `${ctx} : ${o.nom} sur l'aire`); }
        else assert.ok(Math.hypot(o.x - px, o.z - pz) > o.r + 0.2, `${ctx} : ${o.nom} sur l'aire`);
      }
    }
    // Aucun arbre, lampadaire ou autre obstacle planté dans l'abri ou le mobilier
    for (const o of siens) for (const q of carte.autour(o.x, o.z)) { if (q.forme !== undefined || o.forme !== "boite") continue; const e = centreObstacle(q), dx = e.x - o.x, dz = e.z - o.z; assert.ok(Math.abs(dx * Math.sin(o.cap) - dz * Math.cos(o.cap)) > o.dL || Math.abs(dx * Math.cos(o.cap) + dz * Math.sin(o.cap)) > o.dl, `${ctx} : ${q.nom} dans ${o.nom}`); }
    for (const [liste, e] of [[d.stations, 55], [d.garages, 55], [d.relais, 40], [d.lieux.filter((q) => q !== l), 120]] as const)
      for (const q of liste) assert.ok(Math.hypot(q.x - l.x, q.z - l.z) > e, `${ctx} : trop près de ${q.nom}`);
  }
});

const decors = mondes.map(({ d, carte }) => avecFonds(carte, d));
const enLieu = (l: { x: number; z: number; cap: number }, x: number, z: number) => { const s = Math.sin(l.cap), c = Math.cos(l.cap); return { x: l.x + c * x - s * z, z: l.z + s * x + c * z }; };

test("fonds : un décor derrière chaque arrêt, posé au sol, hors des routes et de tout le reste, solide", () => {
  mondes.forEach(({ d, carte }, i) => {
    const deco = decors[i], fonds = fondsDe(deco);
    assert.equal(deco.lieux, carte.lieux); assert.equal(deco.routes, carte.routes);
    assert.deepEqual(fonds.map((f) => f.l.id), [...d.lieux, ...d.relais].map((l) => l.id), `${d.id} : lieu sans décor`);
    assert.deepEqual(fondsDe(avecFonds(carte, d)).map((f) => [f.l.id, f.x0, f.z0, f.m, f.zA]), fonds.map((f) => [f.l.id, f.x0, f.z0, f.m, f.zA]), "placement non déterministe");
    for (const f of fonds) {
      const ctx = `${d.id} ${f.l.id}`, obs = obstaclesFond(f);
      assert.ok(f.plan || f.l.genre === "marche" || f.l.genre === "musee", `${ctx} : façade seule`);
      if (f.plan) assert.ok(obs.some((o) => o.nom !== "une clôture") && autosFond(f).length >= 2 && f.plan.gens.length >= 3, `${ctx} : décor vide`);
      // Revêtement : rien sur la chaussée, au-dessus du terrain rendu, sans marche ni eau
      for (const { r } of solsFond(f)) for (let x = r[0] + 0.5; x < r[1]; x += 1.5) for (let z = r[2] + 0.5; z < r[3]; z += 1.5) {
        const p = enLieu(f.l, x, z), h = deco.hauteurSol(p.x, p.z), brut = carte.hauteurSol(p.x, p.z);
        if (x > f.x0) assert.ok(carte.bordRoute!(p.x, p.z) > 0, `${ctx} : sur la route`);
        assert.ok(h >= brut - 1e-6 && h < brut + 1.2 && h > 0.4, `${ctx} : sol à ${h.toFixed(2)} pour ${brut.toFixed(2)}`);
        const q = enLieu(f.l, x + 0.25, z); if (x + 0.7 < r[1]) assert.ok(Math.abs(deco.hauteurSol(q.x, q.z) - h) < 0.12, `${ctx} : marche dans le revêtement`);
      }
      for (const o of obs) {
        assert.ok(o.forme === "boite"); const s = Math.sin(o.cap), c = Math.cos(o.cap), ici = deco.autour(o.x, o.z);
        assert.ok(ici.some((q) => q.nom === o.nom && centreObstacle(q).x === o.x), `${ctx} : ${o.nom} sans collision`);
        for (let a = -1; a <= 1; a += 0.25) for (let b = -1; b <= 1; b += 0.25) {
          const x = o.x + s * o.dL * b + c * o.dl * a, z = o.z - c * o.dL * b + s * o.dl * a;
          assert.ok(carte.bordRoute!(x, z) > 0.3, `${ctx} : ${o.nom} mord la chaussée`);
          for (const t of d.batiments) { if (Math.abs(t.x - x) > 60 || Math.abs(t.z - z) > 60) continue; const st = Math.sin(t.cap), ct = Math.cos(t.cap), dx = x - t.x, dz = z - t.z; assert.ok(Math.abs(dx * ct + dz * st) > t.largeur / 2 || Math.abs(dx * st - dz * ct) > t.profondeur / 2, `${ctx} : ${o.nom} dans un immeuble`); }
          for (const [liste, e] of [[d.stations, 16], [d.garages, 16], [d.relais, 8]] as const) for (const q of liste) if (q.id !== f.l.id) assert.ok(Math.hypot(q.x - x, q.z - z) > e, `${ctx} : ${o.nom} contre ${q.nom}`);
        }
        for (const q of deco.autour(o.x, o.z)) if (q.forme === undefined) assert.ok(!dansBoite(o, q.x, q.z), `${ctx} : ${q.nom} dans ${o.nom}`);
        for (const q of obs) if (q !== o && q.forme === "boite" && /voiture|camion|étal/.test(o.nom)) assert.ok(!dansBoite(q, o.x, o.z, 0.8), `${ctx} : ${o.nom} dans ${q.nom}`);
      }
      // Les promeneurs ne traversent aucun mur, et la voie d'accès est libre
      for (const g of (f.plan?.gens ?? []).filter((q) => q.pose !== "attable")) g.pts.forEach(([u, w], k) => { const [u2, w2] = g.pts[k + 1] ?? [u, w]; for (let t = 0; t <= 1; t += 0.05) { const p = pointFond(f, u + (u2 - u) * t, w + (w2 - w) * t); for (const o of obs) assert.ok(o.forme !== "boite" || !dansBoite(o, p.x, p.z, 0.15), `${ctx} : un passant dans ${o.nom} (${u}, ${w})`); } });
      if (f.large) for (let x = f.xRoute + 0.5; x < f.x0 + 2; x += 0.5) { const p = enLieu(f.l, x, f.zA); for (const o of deco.autour(p.x, p.z)) if (o.forme === "boite") assert.ok(!dansBoite(o, p.x, p.z, 1), `${ctx} : ${o.nom} dans la voie d'accès`); else if (o.forme === undefined) assert.ok(Math.hypot(o.x - p.x, o.z - p.z) > o.r + 1, `${ctx} : ${o.nom} dans la voie d'accès`); }
    }
  });
});

test("fonds : les places rangées d'avance sont celles que la recherche trouverait (sinon : node outils/poserFonds.ts)", () => {
  for (const m of MONDES_PRETS) { const d = genererMonde(m.graine, m.id, m.nom); assert.deepEqual(JSON.parse(JSON.stringify(resumer(chercherFonds(construireCarteMonde(d), d), d))), JSON.parse(JSON.stringify(FONDS_POSES[m.id])), m.id); }
});

test("fonds : moins de 15 000 triangles par lieu, voitures comprises, aucun volume en l'air", () => {
  const { min, max, abs } = Math;
  decors.forEach((c, i) => { for (const f of fondsDe(c)) {
    const g = construireFond(f, c), ctx = `${mondes[i].d.id} ${f.l.id}`, l = mondes[i].d.lieux.find((q) => q.id === f.l.id); let n = 0, bas = Infinity, haut = -Infinity;
    g.traverse((o) => { const p = (o as unknown as { geometry?: { getAttribute(k: string): { count: number; array: ArrayLike<number> } } }).geometry?.getAttribute("position"); if (!p) return; n += p.count / 3; for (let k = 1; k < p.array.length; k += 3) { bas = min(bas, p.array[k]); haut = max(haut, p.array[k]); } });
    for (const a of autosFond(f)) n += (silhouetteGaree(a).getAttribute("position").count) / 3;
    assert.ok(n > 500 && n < (l?.anse ? 16000 : 15000), `${ctx} : ${n} triangles`); assert.ok(Number.isFinite(bas + haut) && haut < 40 && abs(bas) < 8 + (l?.anse?.sol ?? 0), `${ctx} : de ${bas} à ${haut} m`);
  } });
});

test("chaque lieu de la grande carte se rejoint par la route, et l'île d'origine garde les siens", () => {
  const { d, carte } = azur, g = new Guide(carte.routes), dep = carte.departs[0];
  for (const l of d.lieux) assert.ok(g.tracer(dep.x, dep.z, l.x, l.z), `${l.nom} injoignable`);
  assert.equal(carte.lieux, d.lieux);
  assert.deepEqual(genererMonde(42, "azur", "A").lieux, d.lieux, "placement non déterministe");
  const petite = genererMonde(42, "azur", "A", { etendue: false }).lieux;
  assert.deepEqual(d.lieux.slice(0, petite.length), petite);
});

test("courses : la raison va avec le départ et l'arrivée, un client seul est toujours proposé", () => {
  const vus = new Set<string>(), profils = new Set<string>();
  for (const m of mondes) for (let graine = 1; graine <= 120; graine++) {
    const g = gestion(graine, m);
    for (let k = 0; k < 4; k++, g.taxis.shift(), g.abandonner("")) {
      if (k) { g.rafraichirOffres(); }
      assert.equal(g.taxis.length, 3); assert.ok(g.taxis.some((t) => t.passagers === 1), "aucun client seul");
      assert.equal(new Set(g.taxis.map((t) => t.raison)).size, 3, "deux fois la même histoire");
      for (const t of g.taxis) {
        const motif = MOTIFS.find((q) => q.raison === t.raison)!;
        assert.ok(motif && t.depart !== t.arrivee, t.raison);
        assert.ok(motif.de.includes(t.depart.genre!) && motif.vers.includes(t.arrivee.genre!), `${t.raison} : ${t.depart.nom} → ${t.arrivee.nom}`);
        assert.ok(motif.clients.some(([nom, n]) => nom === t.titre && n === t.passagers), `${t.titre} (${t.passagers})`);
        assert.equal(t.profil, motif.profil); vus.add(t.raison!); if (t.profil) profils.add(t.profil);
        assert.ok(t.distanceM >= 220 && t.distanceM < 13000 && t.recompenseBase >= 120 && t.recompenseBase <= 3400 && t.tempsCible > 20, `${t.raison} : ${t.distanceM} m, ${t.recompenseBase} €, ${t.tempsCible} s`);
      }
      for (const o of g.offres) assert.ok(o.depart.id.startsWith("rel-") && o.arrivee.id.startsWith("rel-") && !o.raison, "un colis ne passe que par les relais");
    }
  }
  assert.equal(profils.size, Object.keys(PROFILS).length);
  assert.deepEqual(MOTIFS.filter((m) => !vus.has(m.raison)).map((m) => m.raison), [], "raisons jamais proposées");
});

test("motifs : tout genre s'y rend et en repart, et jamais d'arrivée au hasard", () => {
  for (const g of Object.keys(GENRES) as (keyof typeof GENRES)[]) {
    assert.ok(MOTIFS.some((m) => m.vers.includes(g)), `personne ne va : ${g}`);
    if (g !== "pharmacie") assert.ok(MOTIFS.some((m) => m.de.includes(g)), `personne ne part de : ${g}`);
  }
  for (const [mot, genres] of [[/Urgences|hospitalis|Garde de nuit/, ["hopital"]], [/médecin/, ["medecin"]], [/Train/, ["gare"]], [/maison/, ["quartier"]], [/^Table réservée/, ["restaurant"]], [/Départ en randonnée/, ["refuge"]]] as const)
    for (const m of MOTIFS.filter((q) => mot.test(q.raison))) assert.deepEqual([...m.vers], genres, m.raison);
});

test("profils : une même conduite rapporte au pressé la vitesse, au fragile la douceur ; les gains restent comparables", () => {
  const rouler = (profil: keyof typeof PROFILS | undefined, part: number, secousses: number) => {
    const g = gestion(3), m = g.taxis[0]; m.profil = profil; m.eco = undefined; m.passagers = 1; m.recompenseBase = 1000;
    assert.ok(g.accepter(m.id, auto).ok); g.mettreAJour(m.depart.x, m.depart.z, 0, 0.1); if (part > 1) m.tempsEcoule = m.tempsCible * part; for (let i = 0; i < secousses; i++) g.ressentir(9, 0.1);
    m.tempsEcoule = m.tempsCible * part; const [e] = g.mettreAJour(m.arrivee.x, m.arrivee.z, 0, 0.1); assert.equal(e.type, "livree"); return e.type === "livree" ? { ...e, confort: m.integrite } : assert.fail();
  };
  assert.ok(rouler("presse", 0.9, 0).bonusRapide > rouler("touriste", 0.9, 0).bonusRapide);
  assert.ok(rouler("fragile", 1.2, 0).bonusIntact > rouler("presse", 1.2, 0).bonusIntact);
  assert.ok(rouler("fragile", 1.1, 20).confort < rouler(undefined, 1.1, 20).confort && rouler("touriste", 1.1, 20).confort > rouler(undefined, 1.1, 20).confort);
  // Tant que la prime de rapidité est à gagner, une conduite vive ne la rend pas impossible.
  assert.ok(rouler(undefined, 0.9, 100).confort > 80 && rouler("presse", 0.9, 100).confort > 80 && rouler("fragile", 0.9, 100).confort < rouler("presse", 0.9, 100).confort);
  const parfait = Object.keys(PROFILS).map((p) => rouler(p as keyof typeof PROFILS, 0.9, 0).gain), base = rouler(undefined, 0.9, 0).gain;
  for (const x of parfait) assert.ok(x / base > 0.9 && x / base < 1.15, `${x} pour ${base}`);
});

test("sauvegarde : une course reprend avec sa raison ; une ancienne course entre relais se termine", () => {
  const g = gestion(11), t = g.taxis.find((m) => m.profil)!; assert.ok(g.accepter(t.id, auto).ok);
  const g2 = gestion(12); g2.restaurer(JSON.parse(JSON.stringify(g.exporter())));
  assert.deepEqual({ ...g2.actives[0], id: "" }, { ...JSON.parse(JSON.stringify(t)), eco: t.eco, id: "" });
  assert.equal(g2.actives[0].arrivee, t.arrivee);

  const [a, b] = azur.d.relais, ancienne = { id: "taxi-9", titre: "Touriste perdu", taille: "S", emplacements: 0, poidsKg: 75, depart: a.id, arrivee: b.id, distanceM: 900, recompenseBase: 300, tempsCible: 90, fragile: false, statut: "en_cours", integrite: 100, tempsEcoule: 5, passagers: 1 } satisfies MissionSauvee;
  const g3 = gestion(13); g3.restaurer([ancienne, { ...ancienne, arrivee: "lieu-disparu" }, { ...ancienne, profil: "constructor", raison: 4 }]);
  assert.equal(g3.actives.length, 2); assert.ok(g3.actives.every((m) => m.raison === undefined && m.profil === undefined));
  g3.ressentir(9, 0.1); const evs = g3.mettreAJour(b.x, b.z, 0, 0.1); assert.equal(evs.length, 2); assert.ok(evs.every((e) => e.type === "livree" && e.gain > 0));
});

test("piste d'essai : sans lieux, les clients visitent la piste d'un relais à l'autre", () => {
  const g = new GestionnaireLivraisons(4); g.definirRelais(azur.d.relais.slice(0, 3), []);
  assert.equal(g.taxis.length, 3); assert.ok(g.taxis.some((t) => t.passagers === 1) && g.taxis.every((t) => t.raison === MOTIF_PISTE.raison && t.depart !== t.arrivee));
});

test("prise et dépose : s'arrêter sur l'aire suffit, passer sur la route ne prend personne", () => {
  const g = gestion(8), m = g.taxis[0]; assert.ok(RAYON_RELAIS > m.depart.bord! + 1); assert.ok(g.accepter(m.id, auto).ok);
  assert.equal(g.mettreAJour(m.depart.x, m.depart.z, 12, 0.1).length, 0); assert.equal(g.mettreAJour(m.depart.x, m.depart.z, 1, 0.1)[0].type, "prise");
});

test("textes : clients, raisons, genres et profils sont traduits partout", async () => {
  const textes = [...MOTIFS, MOTIF_PISTE].flatMap((m) => [m.raison, ...m.clients.map((c) => c[0])]).concat(Object.values(GENRES).map((g) => g.nom), Object.values(PROFILS).flatMap((p) => [p.nom, `${p.accueil} → {0}`]), ["l'abri du taxi", "le mobilier du lieu", "Urgences", ...decors.flatMap((c) => fondsDe(c).flatMap(obstaclesFond).map((o) => o.nom))]);
  for (const [l, f] of Object.entries(CHARGEURS)) { const d = (await f()).default; assert.deepEqual([...new Set(textes)].filter((t) => !d[t]), [], l); }
});

test("garages : du monde devant l'atelier aux heures d'ouverture, jamais dans un mur, la baie ni sur la route", () => {
  const { carte } = azur, l = accueils(carte); assert.ok(l.length >= carte.garages.length * 0.9, `${l.length} garages sur ${carte.garages.length}`);
  for (const f of l) for (const p of f.plan!.gens) for (const [u, w] of p.pts) { const q = pointFond(f, u, w); assert.ok(Math.abs(u) > 2.5 && carte.bordRoute!(q.x, q.z) > 0.5, f.l.nom); for (const o of carte.autour(q.x, q.z)) if (o.forme === "boite") assert.ok(!dansBoite(o, q.x, q.z, 0.2), `${f.l.nom} : dans ${o.nom}`); }
  const F = new Flaneurs(carte, l), f = l[0]; F.heure = 11; for (let i = 0; i < 300; i++) F.pas(1 / 60, f.cx, f.cz, 1, []); assert.ok(F.gens.some((g) => g.actif));
  F.heure = 23; F.pas(1 / 60, f.cx + 9000, f.cz, 1, []); F.pas(1 / 60, f.cx, f.cz, 1, []); assert.ok(F.gens.every((g) => !g.actif), "atelier fermé");
});
