// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import { carnetOccasion, LISTE_ORGANES } from "../src/usure.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { construireCarteMonde, genererMonde, LARGEUR_TROTTOIR } from "../src/carte/mondeProcedural.ts";
import { MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { avecFonds, dansBoite, Flaneurs, fondsDe, obstaclesFond } from "../src/fondLieux.ts";
import { enfantsDehors, foulee, type Milieu, milieuDe, Pietons, tirerTenue, type Menace, type Pieton } from "../src/pietons.ts";
import { coutHopital, coutRemorquage, prixRemplacement, horsService, joursHopital, majorationNuit } from "../src/valeur.ts";
import { geometriePiece, ModelePietons, PIECES } from "../src/modelePietons.ts";
import { creerDegats } from "../src/degats.ts";

const P = MONDES_PRETS[0], donnees = genererMonde(P.graine, P.id, P.nom), carte = construireCarteMonde(donnees);
const hasard = (g: number) => () => ((g = (Math.imul(g, 1664525) + 1013904223) >>> 0) / 4294967296);
const ville = () => { const p = new Pietons(carte.routes, carte.hauteurSol, hasard(3), undefined, carte.autour), centre = p.trottoirs.filter((t) => { const q = t.r.points[t.i0]; return Math.hypot(q.x, q.z) < 700; }), t = centre[Math.floor(centre.length / 3)], r = t.r.points[(t.i0 + t.i1) >> 1]; return { p, t, r }; };

test("piétons : la ville se peuple, ils marchent sur les trottoirs sans jamais aller sur la chaussée", () => {
  const { p, r } = ville(); assert.ok(p.trottoirs.length > 20);
  for (let i = 0; i < 60 * 40; i++) {
    p.pas(1 / 60, r.x, r.z, 40, []);
    if (i % 60 === 0) for (const g of p.gens) if (g.actif) {
      assert.ok(g.lat > 0.3 && g.lat < 5.6, `écart ${g.lat}`); assert.ok(carte.bordRoute!(g.x, g.z) > 0.2, "piéton sur la chaussée");
      if (Math.abs(g.lat - LARGEUR_TROTTOIR) > 0.16) assert.ok(Math.abs(g.y - carte.hauteurSol(g.x, g.z, g.y)) < 0.06, `pieds à ${(g.y - carte.hauteurSol(g.x, g.z, g.y)).toFixed(2)} m du sol`);
    }
  }
  assert.ok(p.gens.filter((g) => g.actif).length >= 30); assert.ok(new Set(p.gens.map((g) => g.pose)).size === 3);
  p.pas(1 / 60, 9000, 9000, 40, []); assert.equal(p.gens.filter((g) => g.actif).length, 0, "oubliés au loin");
});

test("piétons : la plupart passent entre les arbres et les façades, quelques-uns devant, et personne ne traverse un tronc ni un mur", () => {
  let facade = 0, devant = 0, n = 0, dedans = 0;
  for (const g0 of [3, 8]) {
    const { t } = ville(), p = new Pietons(carte.routes, carte.hauteurSol, hasard(g0), undefined, carte.autour), r = t.r.points[(t.i0 + t.i1) >> 1];
    for (let i = 0; i < 60 * 40; i++) {
      p.pas(1 / 60, r.x, r.z, 60, []); if (i % 30) continue;
      for (const g of p.gens) if (g.actif) {
        n++; if (g.lat > 2.4) facade++; else if (g.lat < 1.7) devant++;
        for (const o of carte.autour(g.x, g.z)) {
          const d = o.forme === "segment" ? 9 : o.forme === "boite" ? (() => { const c = Math.cos(o.cap), s = Math.sin(o.cap), dx = g.x - o.x, dz = g.z - o.z; return Math.max(Math.abs(dx * c + dz * s) - o.dl, Math.abs(dx * s - dz * c) - o.dL); })() : Math.hypot(g.x - o.x, g.z - o.z) - o.r;
          if (d < 0.1) dedans++;
        }
      }
    }
  }
  assert.ok(facade / n > 0.5 && facade / n < 0.85, `façades ${(facade / n).toFixed(2)}`); assert.ok(devant / n > 0.12, `bordure ${(devant / n).toFixed(2)}`); assert.ok(dedans / n < 0.001, `${dedans} fois dans un obstacle sur ${n}`);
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

test("piétons : personne ne tremble, ni contre un tronc, ni à côté d'une voiture arrêtée", () => {
  for (const garee of [false, true]) {
    const { p, r } = ville(), l = p.trottoirs[0].r.largeur / 2 + 0.9, menaces: Menace[] = garee ? [{ x: r.x - r.tz * l, z: r.z + r.tx * l, vx: 0, vz: 0, cap: Math.atan2(r.tx, -r.tz) + 0.3, dl: 0.9, dL: 2.1 }] : [], vus = new Map<number, { x: number; z: number; vx: number; vz: number; n: number }>();
    for (let i = 0; i < 60 * 30; i++) {
      p.pas(1 / 60, r.x, r.z, 40, menaces);
      for (const g of p.gens) if (g.actif) {
        const a = vus.get(g.numero); if (!a) { vus.set(g.numero, { x: g.x, z: g.z, vx: 0, vz: 0, n: -1 }); continue; }
        const vx = (g.x - a.x) * 60, vz = (g.z - a.z) * 60; if (a.n >= 0 && Math.hypot(vx - a.vx, vz - a.vz) > 0.35) a.n++; if (a.n < 0) a.n = 0; Object.assign(a, { x: g.x, z: g.z, vx, vz });
      }
    }
    const pire = Math.max(...[...vus.values()].map((a) => a.n)); assert.ok(vus.size > 25 && pire <= 6, `${pire} à-coups pour une même personne${garee ? " près d'une voiture" : ""}`);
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
  assert.ok(f > 70 && f < 130); assert.ok(new Set(T.map((t) => [t.jambes, t.coiffure, t.haut, t.bas, t.dessus].join())).size > 150);
  assert.ok(T.every((t) => t.femme || t.jambes === "pantalon" || t.jambes === "short"));
  const { p, r } = ville(); p.pas(1 / 60, r.x, r.z, 60, []); const m = new ModelePietons(80); m.suivre(p.gens, 0);
  let tri = 0; for (const o of m.racine.children as unknown as { count: number; visible: boolean; geometry: { index: { count: number } | null; getAttribute(n: string): { count: number } } }[]) if (o.visible) tri += o.count * (o.geometry.index?.count ?? o.geometry.getAttribute("position").count) / 3;
  assert.ok(m.racine.children.length <= 42 && tri / p.gens.filter((g) => g.actif).length < 5000, `${m.racine.children.length} pièces, ${tri} triangles pour ${p.gens.filter((g) => g.actif).length} passants`); m.dispose();
});

test("piétons : garde-robe d'été, couverte en altitude seulement, variée et répétable", () => {
  const lot = (milieu?: Milieu, n = 600) => { const h = hasard(11); return Array.from({ length: n }, () => tirerTenue(h, { milieu })); }, part = <T,>(L: T[], f: (t: T) => boolean) => L.filter(f).length / L.length;
  const V = lot(); assert.deepEqual(V, lot(), "même suite, mêmes gens");
  assert.ok(part(V, (t) => t.manches !== "longues") > 0.75 && part(V, (t) => t.jambes !== "pantalon") > 0.5 && part(V, (t) => t.pieds === "sandales") > 0.3); assert.ok(V.every((t) => t.couvre !== "bonnet" && t.pieds !== "bottes"));
  const F = lot("froid"); assert.ok(F.every((t) => t.manches === "longues" && t.dessus !== null && t.dessusManches && t.jambes === "pantalon")); assert.ok(part(F, (t) => t.couvre === "bonnet") > 0.4);
  for (const [cle, mini] of [["coiffure", 7], ["couvre", 4], ["jambes", 4], ["manches", 3], ["pieds", 2], ["sac", 4], ["averse", 3], ["peau", 8], ["cheveux", 10], ["haut", 18], ["bas", 18]] as const) assert.ok(new Set(V.map((t) => t[cle])).size >= mini, `${cle} : trop peu de choix`);
  assert.ok(part(V, (t) => t.age === "aine") > 0.1 && part(V, (t) => t.age === "aine") < 0.25 && part(V, (t) => t.canne) < 0.1);
  for (const milieu of ["ville", "plage", "sport", "travail", "ferme", "froid"] as const) for (const age of ["enfant", "adulte", "aine"] as const) {
    const h = hasard(5); for (let i = 0; i < 150; i++) {
      const t = tirerTenue(h, { milieu, age }), ctx = `${milieu} ${age}`; assert.equal(t.age, age, ctx);
      assert.ok(age === "enfant" ? t.taille >= 1.1 && t.taille <= 1.5 : t.taille > 1.48 && t.taille < 1.92, `${ctx} : ${t.taille} m`); assert.ok(t.carrure > 0.9 && t.carrure < 1.12 && t.ventre >= 0 && t.ventre <= 0.9);
      if (age === "enfant") assert.ok(!t.barbe && !t.canne && !t.lunettes && t.milieu !== "travail" && t.manches !== "aucune" && t.ourlet >= 1 && t.coiffure !== "chauve", ctx); if (!t.femme) assert.ok(t.jambes === "pantalon" || t.jambes === "short", ctx);
      assert.ok(!(t.canne && (t.sac === "main" || t.sac === "plage" || t.averse === "parapluie")), `${ctx} : deux choses dans la même main`);
      assert.ok(foulee(t) > 0.55 && foulee(t) < 1.12); for (const c of [t.peau, t.cheveux, t.haut, t.col, t.bas, t.lisere, t.chaussures, t.semelle, t.teinteSac, t.teinteCouvre, t.teinteAverse]) assert.ok(Number.isInteger(c) && c >= 0 && c <= 0xffffff, ctx);
    }
  }
  assert.equal(milieuDe("neige", () => 0.99), "froid"); assert.equal(milieuDe("cote", () => 0), "ville");
});

test("piétons : maillages sains (sommets, normales vers l'extérieur) et corps à l'échelle, sous la pluie aussi", () => {
  for (const nom of PIECES) {
    const g = geometriePiece(nom), P = g.getAttribute("position"), N = g.getAttribute("normal"), Z = g.getAttribute("zone"), I = g.index!; let accord = 0, total = 0;
    for (let i = 0; i < P.count; i++) { assert.ok([P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i)].every(Number.isFinite), `${nom} : sommet ${i} invalide`); assert.ok([0, 1, 2].includes(Z.getX(i)), `${nom} : zone`); }
    for (let i = 0; i < I.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => { const j = I.getX(i + k); return [P.getX(j), P.getY(j), P.getZ(j)]; }), u = b.map((v, k) => v - a[k]), v = c.map((w, k) => w - a[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); if (l < 1e-9) continue;
      const j = I.getX(i); total++; if (n[0] * N.getX(j) + n[1] * N.getY(j) + n[2] * N.getZ(j) > -0.2 * l) accord++;
    }
    assert.ok(accord / total > 0.97, `${nom} : ${total - accord} faces retournées sur ${total}`); g.dispose();
  }
  const h = hasard(9), m = new ModelePietons(4), un = (o: Partial<Pieton>) => ({ actif: true, x: 0, y: 0, z: 0, cap: 0.4, phase: 1, vit: 1.2, s: 1, sens: 1, pose: "marche", tic: 3, decale: 1, vif: 0.5, geste: "aucun", tete: 0.2, ...o }) as Pieton;
  for (const pluie of [false, true]) for (const vit of [0, 1.2, 3.5]) for (const age of ["enfant", "adulte", "aine"] as const) for (let k = 0; k < 12; k++) {
    const tenue = tirerTenue(h, { age }); m.suivre([un({ tenue, vit, phase: k / 2 })], 0, pluie); let bas = 9, haut = -9;
    for (const o of m.racine.children as unknown as { count: number; visible: boolean; instanceMatrix: { array: Float32Array }; geometry: ReturnType<typeof geometriePiece> }[]) if (o.visible && o !== (m as unknown as { pieces: Record<string, unknown> }).pieces.parapluie) for (let i = 0; i < o.count; i++) {
      const M = o.instanceMatrix.array.subarray(i * 16, i * 16 + 16), P = o.geometry.getAttribute("position"); assert.ok(M.every(Number.isFinite));
      for (let j = 0; j < P.count; j++) { const y = M[1] * P.getX(j) + M[5] * P.getY(j) + M[9] * P.getZ(j) + M[13]; bas = Math.min(bas, y); haut = Math.max(haut, y); }
    }
    assert.ok(bas > -0.12 && bas < 0.04, `${age} à ${vit} m/s : pieds à ${bas.toFixed(3)} m`); assert.ok(haut > tenue.taille * (vit > 2 ? 0.85 : 0.93) && haut < tenue.taille * 1.12 + 0.05, `${age} de ${tenue.taille.toFixed(2)} m : sommet à ${haut.toFixed(2)} m`);
  }
  m.dispose();
});

/** Vrai si le véhicule touche la personne (rayon de 25 cm). */
const touche = (m: Menace, x: number, z: number) => { const s = Math.sin(m.cap), c = Math.cos(m.cap), dx = x - m.x, dz = z - m.z; return Math.abs(dx * s - dz * c) < m.dL + 0.25 && Math.abs(dx * c + dz * s) < m.dl + 0.25; };

test("enfants : toujours avec un adulte, jamais hors du trottoir, jamais touchés par un véhicule lancé sur eux", () => {
  const ecoles = donnees.lieux.filter((l) => l.genre === "ecole"); assert.ok(ecoles.length);
  let duos = 0, mains = 0, suivis = 0;
  for (const vitesse of [0, 5, 14, 25, 40]) for (const cote of [-0.7, 0, 0.7]) {
    const p = new Pietons(carte.routes, carte.hauteurSol, hasard(21 + vitesse), carte.lireBiome && ((x, z) => carte.lireBiome!(x, z)), carte.autour); p.heure = 8.25; p.ecoles = ecoles;
    for (let i = 0; i < 240; i++) p.pas(1 / 60, ecoles[0].x, ecoles[0].z, 44, []);
    assert.ok(p.gens.filter((g) => g.actif).length <= 44);
    const petits = () => p.gens.filter((g) => g.actif && g.tenue.age === "enfant"); duos = Math.max(duos, petits().length);
    for (const e of petits()) { assert.ok(e.avec?.actif && e.avec.tenue.age !== "enfant", "enfant seul"); suivis++; if (e.main && e.avec.main === -e.main) mains++; }
    // Le véhicule vise chaque enfant, le long du trottoir, en décalage ou plein axe
    for (const cible of petits().slice(0, 4)) {
      const no = cible.numero, T = p.trottoirs[cible.t], q = T.r.points.reduce((a, b) => (Math.abs(b.s - cible.s) < Math.abs(a.s - cible.s) ? b : a)), sens = vitesse % 2 ? -1 : 1, recul = vitesse ? Math.min(110, vitesse * 2.6 + 6) : 6, dx = q.tx * sens, dz = q.tz * sens;
      const m: Menace = { x: cible.x - dx * recul - dz * cote, z: cible.z - dz * recul + dx * cote, vx: dx * vitesse, vz: dz * vitesse, cap: Math.atan2(dx, -dz), dl: 0.95, dL: 2.3 };
      const dessus = new Set(petits().filter((e) => Math.hypot(e.x - m.x, e.z - m.z) < 5 + vitesse).map((e) => e.numero)); // le véhicule du test apparaît d'un coup : ceux qui en sont à moins d'une seconde ne comptent pas
      for (let i = 0; i < 60 * (vitesse ? Math.min(6, (2 * recul) / vitesse) : 4); i++) {
        m.x += m.vx / 60; m.z += m.vz / 60; p.pas(1 / 60, ecoles[0].x, ecoles[0].z, 44, [m]);
        for (const e of petits()) {
          assert.ok(e.lat >= 0.3 && carte.bordRoute!(e.x, e.z) > 0.15, `enfant sur la chaussée (${e.lat.toFixed(2)} m)`);
          if (e.numero === no || !dessus.has(e.numero)) assert.ok(!touche(m, e.x, e.z), `${vitesse} m/s, décalé de ${cote} m : enfant touché`);
        }
      }
      for (let i = 0; i < 30; i++) p.pas(1 / 60, ecoles[0].x, ecoles[0].z, 44, []);
    }
  }
  assert.ok(duos >= 6, `${duos} enfants à la sortie de l'école`); assert.ok(mains / suivis > 0.4, `main dans la main ${mains}/${suivis}`);
  const nuit = new Pietons(carte.routes, carte.hauteurSol, hasard(4)); nuit.heure = 23; nuit.ecoles = ecoles; for (let i = 0; i < 300; i++) nuit.pas(1 / 60, ecoles[0].x, ecoles[0].z, 44, []); assert.ok(nuit.gens.every((g) => g.tenue.age !== "enfant"), "enfant dehors la nuit");
  assert.ok(enfantsDehors(8.3, true) > enfantsDehors(14.5, true) && enfantsDehors(3) === 0 && enfantsDehors(22, true) === 0);
});

test("cour d'école : les enfants n'en sortent pas et un véhicule qui y fonce ne touche personne", () => {
  const deco = avecFonds(carte, donnees), f = fondsDe(deco).find((q) => q.l.genre === "ecole")!; assert.ok(f.plan);
  const [r] = f.plan!.sols.find(([, m]) => m === "cour")!, murs = obstaclesFond(f), local = (x: number, z: number) => { const s = Math.sin(f.l.cap), c = Math.cos(f.l.cap), dx = x - f.l.x, dz = z - f.l.z; return [c * dx + s * dz - f.x0, (c * dz - s * dx - f.z0) * f.m]; };
  // Graines fixes pour rendre le test reproductible (4 reproduisait l'entrée dans une clôture).
  const random = Math.random;
  try {
    for (const graine of [1, 4, 7]) {
      Math.random = hasard(graine);
      let vus = 0;
      for (const vitesse of [0, 5, 12, 22, 35]) for (let angle = 0; angle < 6; angle++) {
        const F = new Flaneurs(deco, [f]); F.heure = 16.5; for (let i = 0; i < 120 + angle * 40; i++) F.pas(1 / 60, f.cx, f.cz, 1, []);
        const petits = F.gens.filter((g) => g.actif && g.tenue.age === "enfant"); vus = Math.max(vus, petits.length);
        for (const cible of petits) {
          const a = angle * 1.05 + 0.3, dx = Math.sin(a), dz = -Math.cos(a), recul = vitesse * 2.6 + 5, m: Menace = { x: cible.x - dx * recul, z: cible.z - dz * recul, vx: dx * vitesse, vz: dz * vitesse, cap: a, dl: 0.95, dL: 2.3 };
          const dessus = new Set(petits.filter((e) => e !== cible && Math.hypot(e.x - m.x, e.z - m.z) < 5 + vitesse));
          for (let i = 0; i < 60 * (vitesse ? (1.6 * recul) / vitesse : 3); i++) {
            m.x += m.vx / 60; m.z += m.vz / 60; F.pas(1 / 60, f.cx, f.cz, 1, [m]);
            for (const e of petits) {
              const [u, w] = local(e.x, e.z); assert.ok(u > r[0] && u < r[1] && w > r[2] && w < r[3], `graine ${graine} : enfant hors de la cour (${u.toFixed(1)}, ${w.toFixed(1)})`);
              assert.ok(!murs.some((o) => o.forme === "boite" && dansBoite(o, e.x, e.z)), `graine ${graine} : enfant dans un mur`);
              if (!dessus.has(e)) assert.ok(!touche(m, e.x, e.z), `graine ${graine} : ${vitesse} m/s, angle ${a.toFixed(1)} : enfant touché à (${u.toFixed(1)}, ${w.toFixed(1)})`);
            }
          }
          for (let i = 0; i < 45; i++) F.pas(1 / 60, f.cx, f.cz, 1, []);
        }
      }
      assert.ok(vus >= 6, `graine ${graine} : ${vus} enfants dans la cour`);
    }
    const F = new Flaneurs(deco, [f]); F.heure = 23; F.pas(1 / 60, f.cx, f.cz, 1, []); assert.ok(F.gens.every((g) => !g.actif || g.tenue.age !== "enfant"), "cour habitée la nuit");
  } finally {
    Math.random = random;
  }
});

test("dépannage : véhicule cassé reconnu, prix selon la distance, jamais plus que le portefeuille", () => {
  const d = creerDegats(); assert.ok(!horsService(d)); d.moteurCasse = true; assert.ok(horsService(d));
  const c = (m: number, a: "aucune" | "franchise" = "aucune", s = 5000) => coutRemorquage(m, a, s, "difficile");
  assert.ok(c(500) >= 120 && c(2500) <= 280 && c(8000) > c(1000) + 15); assert.equal(majorationNuit(23), 1.5); assert.equal(majorationNuit(12), 1); assert.ok(c(8000, "franchise") < c(8000) * 0.6); assert.equal(c(8000, "aucune", 40), 40);
});

test("accident grave : occasion abordable, neuf bien plus cher, carnet d'occasion réparable, hôpital borné", () => {
  const r = (s: "occasion" | "neuf", a: "franchise" | "aucune" = "franchise") => prixRemplacement(20_000, s, "difficile", a);
  assert.ok(r("occasion") > 500 && r("neuf") > 3 * r("occasion") && r("neuf") < 20_000 && r("neuf", "aucune") > r("neuf"));
  for (const g of ["voiture", "moto"] as const) for (const h of [0, 0.5, 0.999]) {
    const c = carnetOccasion(g, () => h); assert.ok(c.km > 5000);
    for (const k of LISTE_ORGANES) assert.ok(c.use[k] >= 0.2 && c.use[k] < 0.8, `${g} ${k} : ${c.use[k]}`);
  }
  assert.ok(coutHopital(5000, 1000) < 100 && coutHopital(5000, 1000, 10) > 250); assert.ok(joursHopital(19, "voiture") === 2 && joursHopital(30, "voiture") > 5 && joursHopital(90, "moto") === 15); assert.equal(coutHopital(5000, 10), 10);
});

test("occupants de la circulation : en moyenne pas plus lourds qu'un conducteur seul d'avant, et aucun sosie côte à côte", async () => {
  const { Soupe } = await import("../src/autoCoque.ts"), { peauDe, teteTrafic } = await import("../src/autoConducteur.ts");
  let tri = 0; for (let g = 0; g < 200; g++) { const so = new Soupe(); teteTrafic(so, 0, 0, 0, g); tri += so.nt / 200; }
  assert.ok(tri * 1.4 < 1040, `${tri.toFixed(0)} triangles par tête, deux voitures sur cinq à deux`); let memes = 0; for (let g = 0; g < 200; g++) if (peauDe(g) === peauDe((g + 11) * 7919)) memes++;
  assert.ok(memes < 60, `${memes} paires de même teint sur 200`);
});

test("piétons : groupés près du joueur et devant les commerces, sans être plus nombreux", () => {
  const { r } = ville(), immeubles = donnees.batiments.filter((b) => b.style === "immeuble").map((b) => ({ x: b.x, z: b.z, dx: b.largeur / 2, dz: b.profondeur / 2 }));
  const mesure = (avec: boolean) => {
    let n = 0, pres = 0, devant = 0, groupe = 0;
    // Trois foules : une seule ne départage pas toujours les deux réglages.
    for (const graine of [12, 13, 14]) { const p = new Pietons(carte.routes, carte.hauteurSol, hasard(graine), undefined, carte.autour); if (avec) p.commerces = immeubles;
    for (let i = 0; i < 60 * 60; i++) { p.pas(1 / 60, r.x, r.z, 36, []); if (i % 120) continue; const A = p.gens.filter((g) => g.actif); assert.ok(A.length <= 36); n += A.length;
      for (const g of A) { assert.ok(Math.hypot(g.x - r.x, g.z - r.z) < 141); if (Math.hypot(g.x - r.x, g.z - r.z) < 75) pres++; if (immeubles.some((b) => Math.abs(g.x - b.x) < b.dx + 9 && Math.abs(g.z - b.z) < b.dz + 9)) devant++; if (A.filter((o) => Math.hypot(o.x - g.x, o.z - g.z) < 9).length >= 3) groupe++; } } }
    return { pres: pres / n, devant: devant / n, groupe: groupe / n };
  };
  const a = mesure(true), b = mesure(false); console.log(JSON.stringify({ a, b }));
  assert.ok(a.pres > 0.45 && a.groupe > 0.3, `près ${a.pres.toFixed(2)}, en groupe ${a.groupe.toFixed(2)}`); assert.ok(a.devant > b.devant, `devant les commerces ${a.devant.toFixed(2)} contre ${b.devant.toFixed(2)}`);
});
