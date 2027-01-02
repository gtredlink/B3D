// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Conduite autonome supervisée : trajets sur la vraie carte avec la vraie physique, supervision, reprise en main et achat au garage. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { limiteEn } from "../src/carte/limites.ts";
import { construireCarteMonde, genererMonde } from "../src/carte/mondeProcedural.ts";
import { creerLecteurVoie } from "../src/carte/voies.ts";
import { GestionnaireGarage, PRIX_CONDUITE_AUTO } from "../src/garage.ts";
import { ConduiteAuto, ALLURES, MODELES_AUTONOMES, SUPERVISION, type ContexteAuto } from "../src/physique/conduiteAuto.ts";
import { COMMANDES_NEUTRES, PAS, type Commandes } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { TraficReseau, type Usager } from "../src/trafic.ts";
import { VOITURES, voitureParId } from "../src/voitures.ts";

const carte = construireCarteMonde(genererMonde(42, "azur", "A"), () => false);
const voie = creerLecteurVoie(carte.routes);
const lieux = [...carte.lieux, ...carte.relais, ...carte.stations];
const DT = 1 / 60;
const virgule = (x: number) => x.toFixed(1);

/** Une électrique posée à un départ de la carte, avec `nb` usagers autour, en route vers un lieu ou droit devant elle. */
function banc(depart: string, but: string | null, nb = 0, id = "electrique", kmh = 0) {
  const d = carte.departs.find((q) => q.id === depart)!, destination = but === null ? null : lieux.find((q) => q.id === but)!;
  const trafic = new TraficReseau(carte.routes, carte.noeuds), v = new Voiture(voitureParId(id));
  const sol = (x: number, z: number) => carte.lireSol(x, z, v.y);
  v.y = carte.hauteurSol(d.x, d.z); v.placer(d.x, d.z, d.cap, sol, kmh / 3.6);
  trafic.regler(nb, v.x, v.z);
  const auto = new ConduiteAuto(), ctx: ContexteAuto = { trafic, usagers: trafic.usagers, destination, pluie: false, voie };
  const b = {
    v, auto, ctx, trafic, t: 0, cmd: COMMANDES_NEUTRES as Commandes, avis: [] as string[],
    pas(cmd: Partial<Commandes> = {}) {
      b.cmd = auto.conduire({ ...COMMANDES_NEUTRES, ...cmd }, v, DT, ctx);
      for (const a of auto.avis.splice(0)) b.avis.push(a.texte);
      for (let k = 0; k < Math.round(DT / PAS); k++) v.pas(b.cmd, sol);
      trafic.pas(DT, v); b.t += DT;
    },
  };
  return b;
}

/** Largeur ajoutée par une voie de sortie ou d'insertion, à cet endroit. */
const voieEnPlus = (r: (typeof carte.routes)[number], s: number) => { const i = Math.max(0, r.points.findIndex((p) => p.s >= s)); return Math.max(r.surLargeurD?.[i] ?? 0, r.surLargeurG?.[i] ?? 0); };

/** Vrai si les deux carrosseries se chevauchent nettement. */
function touche(v: Voiture, o: Usager) {
  const dx = o.x - v.x, dz = o.z - v.z, ca = Math.abs(Math.cos(o.cap - v.cap)), sa = Math.abs(Math.sin(o.cap - v.cap));
  const long = dx * Math.sin(v.cap) - dz * Math.cos(v.cap), large = dx * Math.cos(v.cap) + dz * Math.sin(v.cap);
  return Math.abs(long) < v.gabarit.demiLongueur + o.dL * ca + o.dl * sa - 0.25 && Math.abs(large) < v.gabarit.demiLargeur + o.dl * ca + o.dL * sa - 0.25;
}

/** Roule jusqu'à l'arrivée en répondant aux rappels d'un appui d'un dixième de seconde, et relève tout ce qui compte. */
function trajet(b: ReturnType<typeof banc>, duree = 320) {
  assert.equal(b.auto.engager(b.v, b.ctx), "");
  const r = { lateral: 0, freinage: 0, exces: 0, horsVoie: "", chocs: 0, rouges: 0, feux: 0, routes: new Set<string>() };
  let u = b.v.u, accel = 0;
  const croisements = () => (b.auto as unknown as { croisements: { s: number; route: number; noeud: number; pleineVoie: boolean }[] }).croisements;
  const devant = () => { const a = b.auto as unknown as { points: { s: number }[]; ici: number }; return a.points[a.ici].s + b.v.gabarit.demiLongueur; };
  let avant = devant();
  while (b.t < duree && b.auto.active && b.auto.etat !== "arrive") {
    b.pas(b.auto.etat === "rappel" ? { direction: 0.3 } : {});
    accel += ((b.v.u - u) / DT - accel) * Math.min(1, DT / 0.2); u = b.v.u;
    r.lateral = Math.max(r.lateral, Math.abs(b.v.u * b.v.lacet));
    if (b.v.u > 1) r.freinage = Math.max(r.freinage, -accel);
    // Feux : on note la couleur à l'instant où le nez passe la ligne.
    if (!b.auto.trace.length) break;
    const ici = devant();
    for (const c of croisements()) if (!c.pleineVoie && avant < c.s && ici >= c.s) {
      const feu = b.trafic.feuPour(c.route, c.noeud);
      if (feu) { r.feux++; if (feu === "rouge") r.rouges++; }
    }
    avant = ici;
    const s = voie(b.v.x, b.v.z, b.v.y);
    if (s?.trace) {
      const route = s.trace.r, L = route.points[route.points.length - 1].s, sens = Math.sin(b.v.cap) * s.tx - Math.cos(b.v.cap) * s.tz >= 0 ? 1 : -1;
      r.routes.add(route.id);
      // Loin des carrefours : la limitation est tenue, et l'on reste à droite de l'axe.
      const limite = s.s! > 40 && s.s! < L - 40 ? limiteEn(route, s.s!, false) : null;
      if (limite) r.exces = Math.max(r.exces, b.v.u * 3.6 - limite);
      if (s.s! > 45 && s.s! < L - 45 && !route.sensUnique && !route.bretelle && Math.abs(Math.sin(b.v.cap) * s.tx - Math.cos(b.v.cap) * s.tz) > 0.97
        && (s.d * sens < 0.2 || Math.abs(s.d) > route.largeur / 2 + voieEnPlus(route, s.s!) - b.v.gabarit.demiLargeur + 0.3)) r.horsVoie = `${route.id} à ${virgule(s.d * sens)} m de l'axe`;
    }
    // Celui qui passe sous le pont n'est pas un choc.
    for (const o of b.trafic.usagers) if (Math.abs((o.y ?? b.v.y) - b.v.y) < 2.5 && Math.abs(o.x - b.v.x) < 14 && Math.abs(o.z - b.v.z) < 14 && touche(b.v, o)) r.chocs++;
  }
  return r;
}

function controler(b: ReturnType<typeof banc>, r: ReturnType<typeof trajet>) {
  assert.equal(b.auto.etat, "arrive", `${b.auto.etat} à ${virgule(b.t)} s : ${b.avis.join(" ; ")}`);
  const but = b.ctx.destination!;
  assert.ok(Math.hypot(b.v.x - but.x, b.v.z - but.z) < 16 && b.v.u < 0.5, "arrêtée au droit de la destination");
  assert.ok(r.lateral < 3, `accélération latérale ${virgule(r.lateral)} m/s²`);
  assert.ok(r.freinage < 3.6, `freinage ${virgule(r.freinage)} m/s²`);
  assert.ok(r.exces <= 5, `${virgule(r.exces)} km/h au-dessus de la limitation`);
  assert.equal(r.horsVoie, "");
  assert.equal(r.chocs, 0, "choc avec un usager");
  assert.equal(r.rouges, 0, "feu rouge grillé");
}

test("conduite autonome : en ville, carrefours et feux, au milieu de la circulation", () => {
  const b = banc("ville", "lieu-medecin", 24), r = trajet(b);
  controler(b, r);
  assert.ok(r.routes.size >= 3 && r.feux >= 1, `${r.routes.size} routes, ${r.feux} feux`);
});

test("conduite autonome : autoroute, entrée par la bretelle et sortie", () => {
  // 13 usagers et non plus 12 : depuis les légères courbures, ce tirage-là met un usager devant elle au bout de la sortie (5 m/s² à 27 km/h) ; à 8, 10, 11, 13 et 14 usagers, 2,2 à 2,8 m/s² avec ou sans courbures
  const b = banc("autoroute", "rel-a1", 13, "plaid"), r = trajet(b);
  controler(b, r);
  const l = [...r.routes].join(" ");
  assert.match(l, /entree/); assert.match(l, /sortie/); assert.match(l, /a1-droite/);
});

test("conduite autonome : sans destination elle suit la route, et la limitation est approchée de près", () => {
  const b = banc("autoroute", null);
  assert.equal(b.auto.engager(b.v, b.ctx), "");
  let vite = 0;
  while (b.t < 60) { b.pas(b.auto.etat === "rappel" ? { direction: -0.3 } : {}); vite = Math.max(vite, b.v.u * 3.6); }
  assert.ok(b.auto.active, b.avis.join(" ; "));
  assert.ok(vite > 120 && vite <= 135, `${virgule(vite)} km/h`);
});

/** Un usager de banc posé sur la trajectoire, `loin` mètres devant, à `lat` mètres à droite de la file ; `suivre` le fait avancer le long d'elle. */
function poser(b: ReturnType<typeof banc>, loin: number, lat = 0, vit = 0, face = false) {
  const a = b.auto as unknown as { points: { x: number; z: number; s: number }[]; ici: number }; let s = a.points[a.ici].s + loin;
  const o = { type: 0, y: b.v.y, vit, dl: 0.9, dL: 2.2, m: 1400, libre: vit ? 0 : 1 } as Usager;
  const suivre = (dt: number) => {
    s += vit * dt * (face ? -1 : 1);
    const i = Math.max(1, a.points.findIndex((p) => p.s > s)), p = a.points[i - 1], q = a.points[i], l = q.s - p.s, tx = (q.x - p.x) / l, tz = (q.z - p.z) / l, k = s - p.s, f = face ? -1 : 1;
    o.x = p.x + tx * k - tz * lat; o.z = p.z + tz * k + tx * lat; o.cap = Math.atan2(tx * f, -tz * f); o.vx = tx * vit * f; o.vz = tz * vit * f; o.y = b.v.y;
  };
  suivre(0); return { o, suivre };
}
const ecartDe = (b: ReturnType<typeof banc>) => (b.auto as unknown as { decale: number }).decale;
/** Fait rouler la scène en surveillant les chocs. */
function rouler(b: ReturnType<typeof banc>, l: ReturnType<typeof poser>[], jusque: () => boolean, duree: number) {
  const fin = b.t + duree; b.ctx.usagers = l.map((q) => q.o);
  while (b.t < fin && !jusque()) { b.pas(b.auto.etat === "rappel" ? { direction: 0.3 } : {}); for (const q of l) { q.suivre(DT); assert.ok(!touche(b.v, q.o), `choc à ${virgule(b.v.u * 3.6)} km/h, t = ${virgule(b.t)}`); } assert.ok(b.auto.active, b.avis.join(" ; ")); }
  return b.t < fin;
}
const devantLui = (b: ReturnType<typeof banc>, o: Usager) => (b.v.x - o.x) * Math.sin(b.v.cap) - (b.v.z - o.z) * Math.cos(b.v.cap);

test("conduite autonome : arrêt derrière deux véhicules qui barrent l'autoroute", () => {
  const b = banc("autoroute", null);
  assert.equal(b.auto.engager(b.v, b.ctx), "");
  while (b.t < 25) b.pas();
  const l = [poser(b, 160), poser(b, 160, -3.5)]; rouler(b, l, () => false, 35);
  const libre = Math.hypot(l[0].o.x - b.v.x, l[0].o.z - b.v.z) - b.v.gabarit.demiLongueur - 2.2;
  assert.ok(b.v.u < 0.3 && libre > 0.5 && libre < 7, `à ${virgule(libre)} m, ${virgule(b.v.u * 3.6)} km/h`);
});

test("conduite autonome : sur autoroute, elle double un véhicule lent puis se rabat, et attend si la gauche est prise", () => {
  const b = banc("autoroute", null); assert.equal(b.auto.engager(b.v, b.ctx), "");
  while (b.t < 25) b.pas();
  const lent = poser(b, 130, 0, 22);
  assert.ok(rouler(b, [lent], () => ecartDe(b) < -3, 25), "passe à gauche");
  assert.ok(rouler(b, [lent], () => devantLui(b, lent.o) > 15 && Math.abs(ecartDe(b)) < 0.2, 40), "double et se rabat");
  // Un autre lent, et quelqu'un à sa hauteur dans la file de gauche : on reste derrière.
  const deux = [poser(b, 130, 0, 22), poser(b, 125, -3.5, 22)]; rouler(b, deux, () => false, 15);
  assert.ok(Math.abs(ecartDe(b)) < 0.2 && b.v.u < 25, `écart ${virgule(ecartDe(b))}, ${virgule(b.v.u * 3.6)} km/h`);
});

test("conduite autonome : autoroute chargée, elle double sans choc ni aller-retour entre les files", () => {
  const b = banc("autoroute", null, 45, "arc_perf", 100); assert.equal(b.auto.engager(b.v, b.ctx), "");
  const vise = () => (b.auto as unknown as { ecartVise: number }).ecartVise; let avant = 0, quand = -9, n = 0;
  while (b.t < 75) {
    b.pas(b.auto.etat === "rappel" ? { direction: 0.3 } : {}); assert.ok(b.auto.active, b.avis.join(" ; "));
    if (vise() !== avant) { assert.ok(b.t - quand > 1, `change d'avis en ${virgule(b.t - quand)} s, t = ${virgule(b.t)}`); quand = b.t; avant = vise(); n++; }
    for (const o of b.trafic.usagers) assert.ok(Math.abs((o.y ?? b.v.y) - b.v.y) > 2.5 || !touche(b.v, o), `choc, t = ${virgule(b.t)}`);
  }
  assert.ok(n >= 1 && n <= 8, `${n} changements`);
});

test("conduite autonome : sur une route à double sens, elle contourne un véhicule immobilisé quand personne n'arrive en face", () => {
  const b = banc("corniche-est", null); assert.equal(b.auto.engager(b.v, b.ctx), "");
  while (b.t < 8) b.pas();
  const panne = poser(b, 70), face = poser(b, 270, -4, 11, true);
  // Il arrive en face : on attend. Puis la voie est libre.
  rouler(b, [panne, face], () => devantLui(b, face.o) > 4, 60);
  assert.ok(devantLui(b, panne.o) < 0, "n'a pas doublé face à celui qui arrive");
  assert.ok(rouler(b, [panne], () => devantLui(b, panne.o) > 8 && Math.abs(ecartDe(b)) < 0.3, 40), `contourné : ${virgule(devantLui(b, panne.o))} m, écart ${virgule(ecartDe(b))}, ${b.avis.join(" ; ")}`);
});

test("conduite autonome : le conducteur reprend la main aussitôt", () => {
  const cas: [string, (b: ReturnType<typeof banc>) => void, RegExp][] = [
    ["frein franc", (b) => b.pas({ freinAvant: 0.8 }), /freinage/],
    ["frein à main", (b) => b.pas({ freinMain: 1 }), /freinage/],
    ["frein léger tenu", (b) => { for (let i = 0; i < 15; i++) b.pas({ freinAvant: 0.2 }); }, /freinage/],
    ["coup de volant", (b) => b.pas({ direction: -0.8 }), /volant/],
    ["choc", (b) => { b.v.u -= 4; b.pas(); }, /choc/],
    ["caméra en panne", (b) => { b.v.ennuis = { ...b.v.ennuis, camera: true }; b.pas(); }, /caméra en panne/],
    ["hors de la route", (b) => { const a = b.auto as unknown as { points: { x: number; z: number }[] }; for (const p of a.points) { p.x += 12; p.z += 12; } b.pas(); }, /trajectoire/],
  ];
  for (const [nom, geste, raison] of cas) {
    const b = banc("autoroute", null, 0, "eclair_y", 60);
    assert.equal(b.auto.engager(b.v, b.ctx), "");
    for (let i = 0; i < 60; i++) b.pas();
    geste(b);
    assert.equal(b.auto.active, false, nom);
    assert.match(b.avis.at(-1)!, raison, nom); assert.match(b.avis.at(-1)!, /Reprenez la main/, nom);
    const rendu = { ...COMMANDES_NEUTRES, gaz: 0.4 };
    assert.equal(b.auto.conduire(rendu, b.v, DT, b.ctx), rendu, `${nom} : les commandes du joueur passent telles quelles`);
  }
});

test("conduite autonome : refus hors route, à contresens ou caméra en panne", () => {
  const b = banc("autoroute", null);
  b.v.ennuis = { ...b.v.ennuis, camera: true }; assert.match(b.auto.engager(b.v, b.ctx), /caméra/);
  b.v.ennuis = { ...b.v.ennuis, camera: false };
  const { x, z, cap } = b.v;
  b.v.cap = cap + Math.PI; assert.match(b.auto.engager(b.v, b.ctx), /contresens|route/);
  b.v.cap = cap; b.v.x = x + 300; b.v.z = z + 300; assert.match(b.auto.engager(b.v, b.ctx), /route/);
  assert.equal(b.auto.active, false);
});

test("conduite autonome : cinq allures, de la plus posée à la plus pressée, sans jamais s'éloigner de la limitation", () => {
  const vit: number[] = [];
  for (let k = 0; k < ALLURES.length; k++) {
    const b = banc("autoroute", null, 0, "electrique", 100); b.auto.allure = k; assert.equal(b.auto.engager(b.v, b.ctx), "");
    while (b.t < 24) b.pas(); vit.push(b.v.u * 3.6);
  }
  for (let k = 1; k < vit.length; k++) assert.ok(vit[k] > vit[k - 1] + 0.8, `allures : ${vit.map(virgule).join(" / ")} km/h`);
  assert.ok(vit[4] - vit[2] < 18 && vit[2] - vit[0] < 9, vit.map(virgule).join(" / "));
  const a = new ConduiteAuto(); assert.equal(a.changerAllure(), "Allure vive"); a.changerAllure(1); assert.equal(a.changerAllure(1), "Allure pressée"); assert.equal(a.changerAllure(), "Allure prudente"); assert.equal(a.changerAllure(-1), "Allure prudente");
});

test("conduite autonome : rappel, réponse d'un bref appui, puis alerte et arrêt doux sans réponse", () => {
  const b = banc("autoroute", null, 0, "electrique", 80);
  assert.equal(b.auto.engager(b.v, b.ctx), "");
  while (b.auto.etat !== "rappel" && b.t < 60) b.pas();
  assert.ok(Math.abs(b.t - SUPERVISION.rappel) < 3, `rappel à ${virgule(b.t)} s`);
  assert.match(b.avis.at(-1)!, /Gardez l'attention sur la route/);
  for (let i = 0; i < 6; i++) b.pas({ direction: Math.min(0.34, (i + 1) * 0.057) });
  assert.equal(b.auto.etat, "active");
  const depart = b.t;
  while (b.auto.etat !== "alerte" && b.t < depart + 60) b.pas();
  assert.ok(b.t - depart >= SUPERVISION.rappel + SUPERVISION.reponse - 1);
  let u = b.v.u, accel = 0, fort = 0;
  while (b.auto.etat !== "arrive" && b.t < depart + 140) { b.pas(); accel += ((b.v.u - u) / DT - accel) * Math.min(1, DT / 0.2); u = b.v.u; if (b.v.u > 1) fort = Math.max(fort, -accel); }
  assert.equal(b.auto.etat, "arrive"); assert.ok(b.auto.detresse, "feux de détresse"); assert.ok(b.v.u < 0.3 && fort < 3, `arrêt à ${virgule(fort)} m/s²`);
  b.pas({ gaz: 0.5 }); assert.equal(b.auto.active, false); assert.equal(b.auto.detresse, false);
});

test("conduite autonome : une option payante, sur les seules électriques prévues, sans casser les anciennes sauvegardes", () => {
  const ids = new Set(VOITURES.map((f) => f.id));
  for (const id of MODELES_AUTONOMES) { assert.ok(ids.has(id), id); assert.ok((voitureParId(id) as { electrique?: unknown }).electrique, id); }
  // Toute la gamme, présente et à venir, sauf le premier roadster, trop ancien pour en avoir les caméras.
  const gamme = (voitureParId("plaid") as { marque?: string }).marque; assert.ok(gamme);
  for (const f of VOITURES) if ((f as { marque?: string }).marque === gamme) assert.equal(MODELES_AUTONOMES.has(f.id), f.id !== "eclair_roadster", f.id);
  const coffre = new Map<string, string>(), stock = { getItem: (k: string) => coffre.get(k) ?? null, setItem: (k: string, x: string) => { coffre.set(k, x); } };
  // Partie d'avant l'option : rien n'est acquis, rien n'est ajouté à la préparation relue.
  coffre.set("essai", JSON.stringify({ credits: 9000, preparations: { "voiture:plaid": { pieces: { moteur: 1 } } } }));
  const g = new GestionnaireGarage(stock, "essai");
  assert.equal(g.autonomeAcquise("plaid"), false); assert.ok(!("autonome" in g.preparation("voiture", "plaid")));
  assert.equal(g.acheterAutonome("citadine").ok, false);
  assert.ok(g.acheterAutonome("plaid").ok); assert.equal(g.credits, 9000 - PRIX_CONDUITE_AUTO);
  assert.ok(g.acheterAutonome("plaid").ok); assert.equal(g.credits, 9000 - PRIX_CONDUITE_AUTO, "payée une seule fois");
  assert.equal(g.acheterAutonome("monolithe").ok, false, "pas assez d'argent"); assert.equal(g.autonomeAcquise("monolithe"), false);
  g.reinitialiserVehicule("voiture", "plaid");
  const relu = new GestionnaireGarage(stock, "essai");
  assert.ok(relu.autonomeAcquise("plaid")); assert.equal(relu.preparation("voiture", "plaid").pieces.moteur, 0);
  const bac = new GestionnaireGarage(stock, "essai"); bac.utiliser("essai.bac", true);
  assert.ok(bac.autonomeAcquise("eclair_r2")); assert.equal(bac.autonomeAcquise("citadine"), false);
});

test("circulation : arrêté pile sur la ligne d'un feu, on repart au vert", () => {
  const b = banc("ville", null, 6), T = b.trafic as unknown as { usagers: Usager[]; etats: { route: number; s: number; attente: number; engage: boolean; sommeil: number; quitte: number }[]; routes: unknown[]; noeudFin(r: number, s: number): number; ligne(r: number, s: number): number; choisirSortie(o: Usager, e: unknown): void };
  // Un seul usager, posé à l'arrêt sur la ligne d'un carrefour à feux ; le joueur reste loin derrière.
  const route = T.routes.findIndex((_, r) => { const n = T.noeudFin(r, 1); return n !== undefined && b.trafic.feuPour(r, n) !== null; }), p = b.trafic.placeEn(route, 1, T.ligne(route, 1) - 60, 2);
  b.v.x = p.x + 30; b.v.z = p.z + 30;
  T.usagers.length = 1; T.etats.length = 1;
  const o = T.usagers[0], e = T.etats[0];
  Object.assign(e, { route, s: T.ligne(route, 1), attente: 5, engage: false, sommeil: 0, quitte: -1 }); o.sens = 1; o.vit = 0; o.libre = 0; T.choisirSortie(o, e);
  let parti = false;
  for (let t = 0; t < 80 && !parti; t += DT) { b.trafic.pas(DT, b.v); parti = e.engage; }
  assert.ok(parti, "resté sur la ligne pendant plus d'un cycle de feux");
});

test("circulation : une bête plantée sur la route fait freiner, celle du pré non", () => {
  const essai = (travers: number) => {
    const b = banc("ville", null, 6), T = b.trafic as unknown as { usagers: Usager[]; etats: { route: number; s: number; engage: boolean; sommeil: number; quitte: number }[]; noeudFin(r: number, s: number): number; choisirSortie(o: Usager, e: unknown): void };
    const route = carte.routes.findIndex((r) => r.id === "vallee-nord"), r = b.trafic.indexRoute(carte.routes[route].id);
    T.usagers.length = 1; T.etats.length = 1;
    const o = T.usagers[0], e = T.etats[0], dep = 200, q = b.trafic.placeEn(r, 1, dep + 70, b.trafic.voieDroite(r) + travers);
    b.v.x = q.x + 40; b.v.z = q.z + 40;
    Object.assign(o, b.trafic.placeEn(r, 1, dep, 2)); Object.assign(e, { route: r, s: dep, engage: false, sommeil: 0, quitte: -1 }); o.sens = 1; o.vit = 18; o.libre = 0; T.choisirSortie(o, e);
    b.trafic.betes = [{ x: q.x, z: q.z, cap: q.cap + Math.PI / 2, vit: 0 }];
    let mini = 99, pres = 99;
    for (let t = 0; t < 7; t += DT) { b.trafic.pas(DT, b.v); mini = Math.min(mini, o.vit); pres = Math.min(pres, Math.hypot(o.x - q.x, o.z - q.z) - o.dL); }
    return { mini, pres };
  };
  const devant = essai(0), pre = essai(9);
  assert.ok(devant.mini < 1 && devant.pres > 0.5, JSON.stringify(devant)); assert.ok(pre.mini > 10, JSON.stringify(pre));
});

test("conduite autonome : chaque allure relance nettement plus fort que la précédente, sans brutalité, et un doigt posé répond au rappel", () => {
  const temps: number[] = [], pics: number[] = [];
  for (let k = 0; k < ALLURES.length; k++) {
    const b = banc("autoroute", null, 0, "electrique", 30); b.auto.allure = k; assert.equal(b.auto.engager(b.v, b.ctx), "");
    let u = b.v.u, a = 0, pic = 0; while (b.v.u < 80 / 3.6 && b.t < 40) { b.pas(); a += ((b.v.u - u) / DT - a) * Math.min(1, DT / 0.3); u = b.v.u; pic = Math.max(pic, a); }
    temps.push(b.t); pics.push(pic);
  }
  const dits = `30 à 80 km/h : ${temps.map(virgule).join(" / ")} s, au plus ${pics.map(virgule).join(" / ")} m/s²`; console.log(dits);
  for (let k = 1; k < temps.length; k++) assert.ok(temps[k] < temps[k - 1] * 0.88, dits);
  assert.ok(pics[4] < 4.2 && pics[0] < 1.3, dits);
  const b = banc("autoroute", null, 0, "electrique", 80); b.auto.engager(b.v, b.ctx); while (b.auto.etat !== "rappel" && b.t < 60) b.pas();
  b.auto.touche = true; b.pas(); assert.equal(b.auto.etat, "active");
  // Doigt laissé posé : jamais de rappel. Appui bref au bout du curseur : la conduite reste en marche ; braquage tenu : le conducteur reprend la main.
  const t0 = b.t; while (b.t < t0 + SUPERVISION.rappel + 10) { b.auto.touche = true; b.pas(); assert.equal(b.auto.etat, "active"); }
  for (let i = 0; i < 10; i++) { b.auto.touche = true; b.pas({ direction: 0.9 }); } b.pas(); assert.ok(b.auto.active, "appui bref");
  for (let i = 0; i < 30 && b.auto.active; i++) { b.auto.touche = true; b.pas({ direction: 0.9 }); } assert.equal(b.auto.active, false, "braquage tenu");
});
