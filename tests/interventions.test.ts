// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { construireCarteMonde, genererMonde, MONDES_PRETS } from "../src/carte/mondeProcedural.ts";
import { ecartCap, Incendie, Lance, LITRES_FOYER, NOYE, RAYON_JET } from "../src/incendie.ts";
import { ABORD, construire, DeroulementSecours, DUREE_BALISAGE, type GenreIntervention, type Intervention, malusRetard, MOTIFS_SECOURS, MOTIFS_TRANSPORT, type Niveau, proposer, RAYON_BORNE, RAYON_SCENE, sitesDe, tirage } from "../src/interventions.ts";
import { Guide } from "../src/itineraire.ts";
import { equipementDe } from "../src/livrees.ts";
import { usagersUrgence, usagersVoulus } from "../src/qualite.ts";
import { voitureParId } from "../src/voitures.ts";

const P = MONDES_PRETS[0], donnees = genererMonde(P.graine, P.id, P.nom), carte = construireCarteMonde(donnees), sites = sitesDe(carte, donnees.batiments), guide = new Guide(carte.routes);
const mesurer = (a: { x: number; z: number }, b: { x: number; z: number }) => guide.tracer(a.x, a.z, b.x, b.z);
const arret = (x = 0, z = 0, gyro = true) => ({ x, z, vitesse: 0, acceleration: 0, gyro, portee: 38 });
/** Une mission de chaque genre et de chaque niveau, à plusieurs endroits répartis sur la carte. */
function* echantillon(parGenre: number): Generator<Intervention> {
  for (const genre of ["accident", "vehicule", "urbain", "foret"] as const) for (const niveau of [1, 2, 3] as Niveau[]) {
    const l = genre === "urbain" ? sites.urbain : genre === "foret" ? sites.foret : sites.accident;
    for (let k = 0; k < parGenre; k++) { const m = construire(genre, niveau, l[Math.floor(((k + 0.5) * l.length) / parGenre)], carte, tirage(`${genre}${niveau}${k}`), "essai"); if (m) yield m; }
  }
}
const lesMissions = [...echantillon(8)];

test("interventions : la carte offre des lieux de chaque sorte, loin des ponts, des circuits et de l'eau", () => {
  assert.ok(sites.accident.length > 100 && sites.urbain.length > 100 && sites.foret.length > 20, `${sites.accident.length} / ${sites.urbain.length} / ${sites.foret.length}`);
  for (const s of [...sites.accident, ...sites.urbain, ...sites.foret]) {
    const r = carte.routes.find((q) => q.id === s.route)!; assert.equal(r.niveau, 0); assert.ok(!r.id.startsWith("circuit")); assert.ok(!carte.estDansEau?.(s.x, s.z), `${s.nom} dans l'eau`);
  }
  assert.ok(sites.foret.every((s) => s.surface === "gravier" || s.surface === "terre"), "un feu de végétation se rejoint par une piste");
  assert.ok(lesMissions.length > 80, `${lesMissions.length} missions sur 96`);
});

test("interventions : propositions déterministes, une de chaque sorte, toutes avec un trajet et une rémunération voisine des livraisons", () => {
  for (const [i, depuis] of [carte.depart(), ...carte.departs.slice(0, 4)].entries()) {
    const a = proposer(carte, sites, `g${i}`, depuis, mesurer), b = proposer(carte, sites, `g${i}`, depuis, mesurer); assert.deepEqual(a, b);
    const n = (g: GenreIntervention) => a.filter((m) => m.genre === g).length; assert.equal(n("ambulance"), 3); for (const g of ["accident", "vehicule", "urbain", "foret"] as const) assert.equal(n(g), 1, `${g} depuis ${i}`);
    for (const m of a) {
      const t = mesurer(depuis, m.lieu); assert.ok(t !== null, `${m.titre} : pas de trajet`); assert.ok(m.gain >= 250 && m.gain * 1.7 <= 6500, `${m.titre} : ${m.gain} €`); assert.ok(m.tempsCible > 30);
      assert.equal(m.vehicule, m.genre === "ambulance" ? "ambulance" : m.genre === "foret" ? "ccf" : "fpt");
      if (m.arrivee) { assert.equal((m.arrivee as { genre?: string }).genre, "hopital");  }
      // Conduit sans dépasser les limitations, route dégagée, un trajet demande au plus 2,15 fois la durée du guidage (`banc-delais.mts`).
      const seul = t!.duree! + (m.arrivee ? mesurer(m.lieu, m.arrivee)!.duree! : 0); assert.ok(m.tempsCible >= seul * (m.urgence ? 1.9 : 2.5), `${m.titre} : délai intenable, ${m.tempsCible} s pour ${seul}`); assert.ok(m.tempsCible < seul * 3 + 90, `${m.titre} : délai sans enjeu`);
      if (m.genre !== "ambulance") assert.ok(m.urgence);
    }
  }
  assert.notDeepEqual(proposer(carte, sites, "a", carte.depart(), mesurer).map((m) => m.lieu.x), proposer(carte, sites, "b", carte.depart(), mesurer).map((m) => m.lieu.x));
});

test("interventions : une carte plus petite ou sans hôpital ne propose rien d'impossible", () => {
  const sans = { ...carte, lieux: carte.lieux.filter((l) => l.genre !== "hopital") }; assert.ok(!proposer(sans, sites, "x", carte.depart(), mesurer).some((m) => m.genre === "ambulance"));
  assert.deepEqual(proposer(sans, { accident: [], urbain: [], foret: [] }, "x", carte.depart(), mesurer), []); assert.deepEqual(proposer(carte, sites, "x", carte.depart(), () => null), []);
});

test("interventions : depuis la route, la lance couvre tout le feu, et la borne se rejoint", () => {
  for (const m of lesMissions) {
    const portee = voitureParId(m.vehicule).secours!.portee, nom = `${m.titre} ${m.niveau} (${m.lieu.nom})`;
    // Partout où l'arrivée est acceptée face à la scène, aucun foyer n'est hors d'atteinte depuis le point d'arrêt.
    for (const f of m.feux) assert.ok(Math.hypot(f.x - m.lieu.x, f.z - m.lieu.z) <= Math.min(RAYON_SCENE, portee), `${nom} : foyer à ${Math.hypot(f.x - m.lieu.x, f.z - m.lieu.z).toFixed(0)} m`);
    const b = m.borne!, r = carte.recaler(b.x, b.z); assert.ok(Math.hypot(r.x - b.x, r.z - b.z) < RAYON_BORNE - 1, `${nom} : borne à ${Math.hypot(r.x - b.x, r.z - b.z).toFixed(1)} m de la voie`);
    assert.ok(Math.hypot(b.x - m.lieu.x, b.z - m.lieu.z) < 150 && !carte.estDansEau?.(b.x, b.z)); for (const f of m.feux) assert.ok(!carte.estDansEau?.(f.x, f.z));
  }
});

/** Conduit une extinction comme quelqu'un d'un peu maladroit : vise par à-coups, arrose en continu, refait le plein quand la citerne est vide. */
function eteindre(m: Intervention, precision: number, s = voitureParId(m.vehicule).secours!) {
  const d = new DeroulementSecours(m), l = new Lance(), pos = { x: m.lieu.x - Math.sin(m.lieu.cap) * 14, z: m.lieu.z + Math.cos(m.lieu.cap) * 14 }, h = tirage("bras"), dt = 1 / 60;
  let eau: number = s.eau, t = 0, pleins = 0, verse = 0, gain = 0, absent = 0;
  while (t < 900) {
    t += dt; const evs = d.avancer(dt, { ...arret(pos.x, pos.z), portee: s.portee }); const fin = evs.find((e) => e.type === "fini"); if (fin?.type === "fini") { gain = fin.gain; break; }
    if (d.etape !== "feu") continue;
    if (absent > 0) { if ((absent -= dt) <= 0) eau = s.eau; continue; }
    if (!l.ouverte) l.ouvrir(pos.x, pos.z, m.lieu.cap, d.feu);
    const vif = d.feu.foyers.filter((f) => f.force > 0).sort((a, b) => Math.hypot(a.x - l.impact.x, a.z - l.impact.z) - Math.hypot(b.x - l.impact.x, b.z - l.impact.z))[0];
    const e = vif ? ecartCap(Math.atan2(vif.x - pos.x, -(vif.z - pos.z)), l.cap) : 0, dir = Math.max(-1, Math.min(1, e * 3)) + (h() - 0.5) * 2 * (1 - precision);
    const n = l.suivre(dt, 1, dir, pos, eau, s.debit, s.portee, d.feu, carte.hauteurSol); eau -= n; verse += n; if (eau <= 0) { l.fermer(); absent = 45; pleins++; }
  }
  return { t, pleins, verse, gain, d };
}

test("interventions : tout incendie s'éteint, même maladroitement, et l'eau perdue se recharge", () => {
  let max = 0; for (const m of lesMissions) for (const p of [1, 0.4]) {
    const r = eteindre(m, p); max = Math.max(max, r.t); assert.ok(r.d.feu.eteint && r.gain >= m.gain, `${m.titre} ${m.niveau} (${m.lieu.nom}) : ${r.d.feu.actifs} foyers après ${r.t.toFixed(0)} s, ${r.pleins} pleins`);
    assert.ok(r.t < 300 && r.pleins <= 2, `${m.titre} ${m.niveau} : ${r.t.toFixed(0)} s, ${r.pleins} pleins`);
  }
  assert.ok(max > 20, "trop facile");
  // Voiture légère aux couleurs des pompiers : petite citerne, donc réservée aux feux simples, qu'elle éteint toujours.
  const f = voitureParId("4x4"), leger = equipementDe({ ...f, visuel: { ...f.visuel, service: "pompier" } })!;
  for (const m of lesMissions) if (m.niveau === 1) for (const p of [1, 0.4]) { const r = eteindre(m, p, leger); assert.ok(r.d.feu.eteint && r.pleins <= 4, `${m.titre} en véhicule léger : ${r.t.toFixed(0)} s, ${r.pleins} pleins`); assert.ok(m.feux.every((q) => Math.hypot(q.x - m.lieu.x, q.z - m.lieu.z) <= leger.portee), `${m.titre} : hors de portée`); }
});

test("incendie : le feu recule sous l'eau, reprend s'il est délaissé, et ne déborde jamais de ses foyers", () => {
  const f = new Incendie([{ x: 0, y: 0, z: 0, taille: 2 }, { x: 6, y: 0, z: 0, taille: 2 }]);
  assert.equal(Math.round(f.arroser(0.5, 0, 0, LITRES_FOYER / 2)), LITRES_FOYER / 2); assert.ok(Math.abs(f.foyers[0].force - 0.5) < 1e-9 && f.foyers[1].force === 1);
  for (let i = 0; i < 40; i++) f.avancer(0.5); assert.ok(f.foyers[0].force > 0.7, "il n'a pas repris");
  f.arroser(0, 0, 0, 1e4); assert.equal(f.foyers[0].force, 0); f.avancer(NOYE - 1); assert.equal(f.actifs, 1, "un foyer noyé reste éteint"); f.avancer(2); assert.equal(f.actifs, 2, "le voisin en plein feu le rallume");
  assert.equal(f.arroser(0, 0, RAYON_JET + 1, 500), 0, "à côté, l'eau est perdue"); f.arroser(0, 0, 0, 1e4); f.arroser(6, 0, 0, 1e4); f.avancer(500); assert.ok(f.eteint && f.foyers.length === 2, "éteint partout, il ne repart plus");
});

test("lance : elle vise d'elle-même le foyer le plus proche, vide la citerne à son débit et se tait à sec", () => {
  const f = new Incendie([{ x: 20, y: 0, z: -5, taille: 2 }, { x: -30, y: 0, z: 0, taille: 2 }]), l = new Lance(); l.ouvrir(0, 0, 0, f); assert.ok(Math.abs(ecartCap(l.cap, Math.atan2(20, 5))) < 1e-6);
  let eau = 100; for (let i = 0; i < 600; i++) eau -= l.suivre(1 / 60, 1, 0, { x: 0, z: 0 }, eau, 1500, 38, f, () => 0); assert.ok(Math.abs(eau) < 1e-9 && l.jet < 0.05, `${eau} L`); assert.ok(f.foyers[0].force < 0.35 && f.foyers[1].force === 1);
});

test("interventions : accident, il faut s'arrêter à bonne distance, gyrophares allumés, avant d'éteindre", () => {
  const m = lesMissions.find((q) => q.genre === "accident")!, ici = (long: number) => ({ x: m.lieu.x - Math.sin(m.lieu.cap) * long, z: m.lieu.z + Math.cos(m.lieu.cap) * long }), d = new DeroulementSecours(m), p = ici(20);
  d.avancer(1, arret(ici(2).x, ici(2).z)); assert.equal(d.etape, "route", "trop près"); d.avancer(1, { ...arret(p.x, p.z), vitesse: 5 }); assert.equal(d.etape, "route", "encore en mouvement");
  assert.equal(d.avancer(0.1, arret(p.x, p.z, false))[0].type, "sur_place"); for (let i = 0; i < 100; i++) d.avancer(0.1, arret(p.x, p.z, false)); assert.equal(d.etape, "balisage", "sans gyrophares, rien n'est protégé");
  let t = 0; while (d.etape === "balisage" && t < 10) { t += 0.1; d.avancer(0.1, arret(p.x, p.z)); } assert.equal(d.etape, "feu"); assert.ok(Math.abs(t - DUREE_BALISAGE) < 0.25);
  assert.ok(m.epaves.length >= 2 && m.coupure!.marge > ABORD.max, "la circulation attend derrière le camion"); assert.equal(d.pourAffichage().length, 0);
});

test("ambulance : la douceur et la rapidité paient, la brusquerie et le retard ne font jamais échouer", () => {
  const m = proposer(carte, sites, "amb", carte.depart(), mesurer).find((q) => q.genre === "ambulance")!, h = m.arrivee!;
  const course = (acc: number, duree: number) => { const d = new DeroulementSecours(m); assert.equal(d.pourAffichage()[0].statut, "a_recuperer"); assert.equal(d.avancer(0.1, arret(m.lieu.x, m.lieu.z))[0].type, "charge"); assert.equal(d.pourAffichage()[0].statut, "en_cours");
    for (let t = 0; t < duree; t += 0.1) d.avancer(0.1, { ...arret(9e3, 9e3), vitesse: 15, acceleration: t < 25 ? acc : 1 }); const e = d.avancer(0.1, arret(h.x, h.z))[0]; assert.equal(e.type, "fini"); return e.type === "fini" ? e : null!; };
  const doux = course(2, m.tempsCible * 0.8), brusque = course(9, m.tempsCible * 0.8), lent = course(2, m.tempsCible * 3);
  assert.equal(doux.gain, m.gain + doux.rapide + doux.soin); assert.ok(doux.soin > 0 && brusque.soin === 0 && lent.rapide === 0); assert.ok(brusque.gain >= m.gain); assert.equal(lent.gain, m.gain + lent.soin - lent.retenue); assert.equal(lent.retenue, Math.round(m.gain * 0.6));
  const d = new DeroulementSecours(m); d.avancer(0.1, arret(m.lieu.x, m.lieu.z)); d.choc(8); assert.ok(d.confort < 95);
  for (const q of MOTIFS_SECOURS) assert.ok(carte.lieux.some((l) => q.de.includes(l.genre)), `${q.titre} : aucun lieu`);
});

test("secours : un transport sans urgence et deux urgences médicales, à chaque fois", () => {
  for (let k = 0; k < 12; k++) { const l = proposer(carte, sites, `u${k}`, carte.departs[k % carte.departs.length], mesurer).filter((m) => m.genre === "ambulance"); assert.deepEqual(l.map((m) => m.urgence), [false, true, true]); }
  for (const q of MOTIFS_TRANSPORT) { assert.equal(q.urgence, false); assert.ok(carte.lieux.some((l) => q.de.includes(l.genre)), `${q.titre} : aucun lieu`); }
});

test("secours : le retard se paie par demi-minute entamée, sans jamais tout perdre, et le chronomètre s'arrête sur place", () => {
  assert.equal(malusRetard(300, 300), 0); assert.equal(malusRetard(300.1, 300), 0.1); assert.equal(malusRetard(329, 300), 0.1); assert.equal(malusRetard(331, 300), 0.2); assert.equal(malusRetard(9999, 300), 0.6);
  const m = { ...lesMissions.find((q) => q.genre === "vehicule")!, tempsCible: 60, gain: 1000 }, d = new DeroulementSecours(m), p = { x: m.lieu.x - Math.sin(m.lieu.cap) * 20, z: m.lieu.z + Math.cos(m.lieu.cap) * 20 };
  for (let k = 0; k < 40; k++) d.avancer(1, { ...arret(9e3, 9e3), vitesse: 20 }); assert.equal(d.pourAffichage()[0].tempsEcoule, 40); assert.ok(d.pourAffichage()[0].chrono);
  d.avancer(0.1, arret(p.x, p.z)); const t = d.temps; for (let k = 0; k < 50; k++) d.avancer(1, arret(p.x, p.z)); assert.equal(d.temps, t, "éteindre le feu ne compte pas dans le délai");
});

test("secours : pendant une urgence, la circulation monte toujours, d'un cran ou d'un quart", () => {
  const crans = [0, 10, 23, 28, 60]; for (const max of [5, 20, 40, 60]) crans.forEach((n, i) => { const avant = usagersVoulus(n, max), apres = usagersUrgence(crans, i, max); assert.ok(apres > avant && apres <= Math.round(max * 1.25), `${n} sur ${max} : ${avant} puis ${apres}`); });
});
