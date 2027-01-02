// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { test } from "node:test";
import { chocs, type InfoImpact } from "../src/chocs.ts";
import { corpsDistants, encaisser, releverChocs } from "../src/multi/contact.ts";
import { DRAPEAUX, ecrireEtat, lireEtat, prolonger, TAILLE_ETAT, type EtatVehicule } from "../src/multi/etat.ts";
import { HorlogeCommune } from "../src/multi/horloge.ts";
import { clesDe, lireCode, nouveauCode } from "../src/multi/liaison.ts";
import { lieuPres, placePres } from "../src/multi/pres.ts";
import { ID_REGION } from "../src/carte/region/types.ts";
import { lireSalle, PartieMulti, type Presentation, type Reaction } from "../src/multi/partie.ts";
import { etatDe } from "../src/multi/releve.ts";
import { corpsDe } from "../src/physique/collisions.ts";
import { Moto } from "../src/physique/moto.ts";
import { motoParId } from "../src/motos.ts";
import { COMMANDES_NEUTRES, type Commandes, type Vehicule } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { Reseau } from "./reseau.ts";
import { voitureParId } from "../src/voitures.ts";

const SOL = { hauteur: 0, mu: 1, roulement: 0.012 }, lireSol = () => SOL;
const P = (nom: string, mobile = false): Presentation => ({ nom, genre: "voiture", vehicule: "gti7", couleur: 0xff0000, mobile });
/** Un joueur entier : sa voiture, sa partie, et la boucle du jeu à `ips` images par seconde. */
class Poste {
  v: Vehicule; p: PartieMulti; cmd: Commandes = { ...COMMANDES_NEUTRES }; recus = 0; vus = 0; reste = 0; instant = 0; casses = 0; hotes: (string | null)[] = []; decale: number; r: Reseau; bosses = 0; repares = 0; versions: boolean[] = []; renvois = 0;
  constructor(r: Reseau, id: string, hote: boolean, decale: number, mobile = false, v: Vehicule = new Voiture(voitureParId("gti7")), version = "") {
    this.v = v; this.r = r; this.decale = decale; const l = r.relier(id);
    const re: Reaction = { gabarit: (q) => { const w = q.genre === "moto" ? new Moto(motoParId(q.vehicule)) : new Voiture(voitureParId(q.vehicule)), h = w.gabarit; return { m: w.masse, I: h.inertie, dl: h.demiLargeur, dL: h.demiLongueur, coin: h.coin }; }, salle() {}, version: (ici) => { this.versions.push(ici); }, renvoye: () => { this.renvois++; }, change: (q) => { if (q === "hote") this.hotes.push(this.p.hote); }, choc: (j, c) => { this.recus++; encaisser(this.v, c, j.distant!.corps); }, bosse: () => { this.bosses++; }, repare: () => { this.repares++; }, casse: () => { this.casses++; } };
    this.p = new PartieMulti(l, { ...P(id, mobile), genre: v.genre, vehicule: v.fiche.id }, re, hote ? { monde: "reel-eifel", heure: 12, t: 0, cadence: 0, pluie: false } : null, () => r.t + decale, version); r.entrer(l);
  }
  image(dt: number) {
    const fin = this.p.horloge.maintenant(); this.reste += dt; let n = 0;
    while (this.reste >= 0.001) {
      this.v.pas(this.cmd, lireSol); this.reste -= 0.001; if (++n % 2) continue;
      const t = fin - this.reste * 1000; const mien = corpsDe(this.v); let info: InfoImpact | null = null; chocs(this.v, { usagers: corpsDistants(this.p, t), liberer() {} }, () => [], (i) => { info = i; if (i.vn > 1) this.vus++; }); releverChocs(this.p, t, info, mien);
    }
    this.instant = this.r.t - this.reste * 1000; this.p.tic(etatDe(this.v, this.cmd, fin - this.reste * 1000, 0));
  }
}
function jouer(r: Reseau, l: Poste[], secondes: number, agir?: (t: number) => void) { for (let k = 0; k < secondes * 240; k++) { r.avancer(1000 / 240); agir?.(k / 240); if (k % 21 === 0) for (const p of l) p.p.sonder(); l.forEach((p, i) => { if ((k + i) % 4 === 0) p.image(4 / 240); }); } }
/** Où `a` voit la voiture de `b`, et où elle est vraiment, au même instant. */
const ecart = (a: Poste, b: Poste) => { const d = a.p.joueurs.get(b.p.id)!.distant!; d.avancer(a.p.horloge.maintenant() - (a.r.t - b.instant)); return Math.hypot(d.corps.x - b.v.x, d.corps.z - b.v.z); };
const quantile = (l: number[], q: number) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * q))];

test("état : lu comme il a été écrit, et tout message douteux est refusé", () => {
  const e: EtatVehicule = { t: 123456.789, x: 1234.5, y: 87.25, z: -9876.5, cap: 1.5, tangage: 0.02, roulis: -0.03, vx: 40.5, vz: -12.25, w: 0.5, ax: 3, az: -8, braquage: -0.35, regime: 6200, gaz: 0.8, tour: 12.5, drapeaux: DRAPEAUX.frein | DRAPEAUX.phares };
  const l = lireEtat(ecrireEtat(e))!; assert.equal(ecrireEtat(e).byteLength, TAILLE_ETAT); assert.equal(l.t, e.t); assert.equal(l.drapeaux, 3); for (const k of ["x", "y", "z", "cap", "vx", "w", "az", "braquage", "regime", "gaz"] as const) assert.ok(Math.abs(l[k] - e[k]) < 0.003, k);
  assert.equal(lireEtat(new ArrayBuffer(12)), null); assert.equal(lireEtat(ecrireEtat({ ...e, x: NaN })), null); assert.equal(lireEtat(ecrireEtat({ ...e, x: 1e9 })), null); assert.equal(lireEtat(ecrireEtat({ ...e, vx: 900 })), null);
});
test("prolongation : un freinage s'arrête à l'arrêt, un silence immobilise la voiture", () => {
  const e = { ...lireEtat(ecrireEtat({ t: 0, x: 0, y: 0, z: 0, cap: 0, tangage: 0, roulis: 0, vx: 0, vz: -2, w: 0, ax: 0, az: 10, braquage: 0, regime: 0, gaz: 0, tour: 0, drapeaux: 0 }))! };
  const p = prolonger(e, 0.28); assert.ok(Math.hypot(p.vx, p.vz) < 0.3 && p.z > -0.35 && p.z <= 0, `${p.z}`);
  const q = prolonger({ ...e, vz: -40, az: 0 }, 10); assert.ok(Math.abs(q.vz) < 2 && q.z > -30, `${q.z} ${q.vz}`);
});
test("horloge commune : à moins de 5 ms malgré la gigue et un trajet parfois dissymétrique", () => {
  for (const [aller, retour] of [[3, 4], [20, 22], [60, 66]]) { let t = 0; const h = new HorlogeCommune(() => t + 5000); for (let i = 0; i < 40; i++) { const envoi = t + 5000, a = aller * (1 + Math.random() * 0.3), b = retour * (1 + Math.random() * 0.3); t += a; const lu = t; t += b; h.repondre(envoi, lu); t += 100; } assert.ok(Math.abs(h.maintenant() - t) < 5, `${(h.maintenant() - t).toFixed(1)} ms à ${aller} ms`); }
});
test("code de partie : sans caractère ambigu, relu avec ou sans tiret", () => {
  const c = nouveauCode(); assert.match(c, /^[A-HJKMNP-Z2-9]{8}$/); assert.equal(lireCode(` ${c.slice(0, 4).toLowerCase()}-${c.slice(4)}`), c); for (const m of ["", "ABC", "ABCD-EF0H", "ABCDEFGHJ"]) assert.equal(lireCode(m), null);
});
/** Slaloms, gaz et freinages d'urgence : la conduite la plus brusque qu'un joueur puisse avoir. */
const brusque = (p: Poste, t: number, ph: number) => { const q = (t + ph) % 6, u = p.v.vitesse; p.cmd = { ...COMMANDES_NEUTRES, gaz: q < 4 && u < 38 ? 1 : 0, freinAvant: q > 4.6 && q < 5.6 ? 1 : 0, freinArriere: q > 4.6 && q < 5.6 ? 1 : 0, direction: q < 4 ? Math.sin(t * 2.2 + ph) * Math.min(0.5, 9 / Math.max(8, u)) : 0 }; };
for (const [retard, roule, urgence] of [[4, 0.1, 0.12], [30, 0.12, 0.25], [80, 0.35, 0.8]] as const) test(`position des autres à ${retard} ms : conduite brusque, freinages d'urgence compris`, () => {
  const r = new Reseau(retard), a = new Poste(r, "aa", true, 1000), b = new Poste(r, "bb", false, 777777); b.v.placer(60, 0, 0, lireSol, 20); a.v.placer(0, 0, 0, lireSol, 20); jouer(r, [a, b], 3);
  const l: number[] = []; let pire = 0; jouer(r, [a, b], 12, (t) => { brusque(a, t, 0); brusque(b, t, 2.5); if (t > 0.5) { const e = ecart(a, b); l.push(e, ecart(b, a)); pire = Math.max(pire, e); } });
  assert.ok(quantile(l, 0.95) < roule, `95 % : ${(quantile(l, 0.95) * 100).toFixed(1)} cm`); assert.ok(pire < urgence, `pire : ${(pire * 100).toFixed(1)} cm`);
});
/** Lance `a` contre `b` : écart latéral, vitesses, angle. */
function percuter(retard: number, ua: number, ub: number, lat: number, angle = 0) {
  const r = new Reseau(retard), a = new Poste(r, "aa", true, 0), b = new Poste(r, "bb", false, 5e5); a.v.placer(0, 0, 0, lireSol, 0); b.v.placer(40, -60, 0, lireSol, 0); jouer(r, [a, b], 2.5);
  const loin = 5 + (ua - ub * Math.cos(angle)) * 0.35; b.v.placer(lat - Math.sin(angle) * ub * 0.35 * (angle ? 1 : 0), -loin, angle, lireSol, ub); a.v.placer(0, 0, 0, lireSol, ua); a.cmd.gaz = b.cmd.gaz = 0.2; const va = a.v.vitesse, vb = b.v.vitesse; jouer(r, [a, b], 0.8); a.cmd.gaz = b.cmd.gaz = 0; jouer(r, [a, b], 1.2);
  return { a, b, ecart: Math.max(ecart(a, b), ecart(b, a)), senti: [a, b].map((p) => p.vus + p.recus > 0), va, vb };
}
for (const retard of [4, 30, 80]) test(`chocs entre joueurs à ${retard} ms : sentis par les deux, et chacun voit l'autre au bon endroit deux secondes après`, () => {
  for (const [nom, ...c] of [["par l'arrière", 28, 18, 0.3], ["par l'arrière, violent", 38, 10, 0.2], ["décalé", 30, 20, 1.2], ["en travers", 20, 14, 0.4, 0.7]] as [string, number, number, number, number?][]) {
    const { senti, ecart: e, b } = percuter(retard, ...(c as [number, number, number, number?])); assert.deepEqual(senti, [true, true], `${nom} : ${senti}`); assert.ok(e < 0.3, `${nom} : ${(e * 100).toFixed(0)} cm`); assert.ok(Number.isFinite(b.v.x));
  }
});
test("un choc n'est compté qu'une fois : la voiture percutée ne part pas deux fois trop vite", () => {
  for (const retard of [4, 30, 80]) { const { a, b } = percuter(retard, 30, 10, 0.1), q = a.v.vitesse + b.v.vitesse; assert.ok(b.v.vitesse > 13 && b.v.vitesse < 26 && q < 41, `à ${retard} ms : ${a.v.vitesse.toFixed(1)} et ${b.v.vitesse.toFixed(1)} m/s`); }
});
test("une moto à l'arrêt percutée par une voiture : les deux le sentent, la moto est renversée ou poussée", () => {
  const r = new Reseau(20), a = new Poste(r, "aa", true, 0), b = new Poste(r, "bb", false, 5e5, false, new Moto(motoParId("r1_cp4"))); b.v.placer(0, -30, 0, lireSol, 0); a.v.placer(0, 0, 0, lireSol, 0); jouer(r, [a, b], 2.5); a.v.placer(0, 0, 0, lireSol, 20); jouer(r, [a, b], 2);
  assert.ok(a.vus + a.recus > 0 && b.vus + b.recus > 0, `${a.vus} ${a.recus} ${b.vus} ${b.recus}`); assert.ok(b.v.z < -32 || b.v.chute, `${b.v.z}`);
});
test("liaison coupée : chacun continue chez soi, sans choc ni saut, et retrouve sa place au retour", () => {
  const r = new Reseau(20), a = new Poste(r, "aa", true, 0), b = new Poste(r, "bb", false, 3e5); a.v.placer(0, 0, 0, lireSol, 15); b.v.placer(12, 0, 0, lireSol, 15); a.cmd.gaz = b.cmd.gaz = 0.4; jouer(r, [a, b], 3); b.p.annoncerTour(81.5, true); jouer(r, [a, b], 0.2);
  r.coupes.add("bb"); a.p["l"].depart("bb"); b.p["l"].depart("aa"); const z = b.v.z; jouer(r, [a, b], 5); assert.ok(b.v.z < z - 40, "il roule toujours"); assert.equal(a.p.joueurs.size, 1); assert.equal(corpsDistants(a.p, a.p.horloge.maintenant()).length, 0);
  r.coupes.clear(); a.p["l"].arrivee("bb"); b.p["l"].arrivee("aa"); jouer(r, [a, b], 3); assert.equal(a.p.joueurs.get("bb")!.meilleur, 81.5); assert.ok(ecart(a, b) < 0.15, `${ecart(a, b)}`); assert.equal(a.p.hote, b.p.hote); assert.equal(corpsDistants(a.p, a.p.horloge.maintenant()).length, 1);
  b.p.quitter(); jouer(r, [a], 0.2); assert.equal(a.p.joueurs.size, 0, "un vrai départ libère la place");
});
test("synchro lente : pneus et dégâts arrivent, et une bosse manquante est rattrapée sans être doublée", () => {
  const r = new Reseau(20), a = new Poste(r, "aa", true, 0), b = new Poste(r, "bb", false, 3e5), lent = { pneus: 0.7, energie: 0.5, degats: 0.2 }; a.v.placer(0, 0, 0, lireSol); b.v.placer(12, 0, 0, lireSol); jouer(r, [a, b], 2);
  const l = b.p["l"], vrai = l.fiable; l.fiable = () => {}; b.p.annoncerBosse({ x: 0, z: 2, nx: 0, nz: -1, force: 0.2, vn: 8 }); l.fiable = vrai; b.p.annoncerBosse({ x: 0.5, z: 2, nx: 0, nz: -1, force: 0.1, vn: 6 });
  for (let k = 0; k < 5; k++) { b.p.tic(null, lent); jouer(r, [a, b], 1.05); } const j = a.p.joueurs.get("bb")!; assert.equal(j.fiche?.pneus, 0.7); assert.equal(j.bosses.length, 2); assert.equal(a.repares, 1); assert.equal(a.bosses, 3, "la tôle refaite, puis les deux bosses");
});
test("hôte en pause ou coupé : le jeton passe à un seul joueur, l'heure commune ne saute pas", () => {
  for (const coupe of [false, true]) {
    const r = new Reseau(20), a = new Poste(r, "aa", true, 0), b = new Poste(r, "bb", false, 3e5, true), c = new Poste(r, "cc", false, 9e5), l = [a, b, c]; l.forEach((p, i) => p.v.placer(i * 20, 0, 0, lireSol, 10)); jouer(r, l, 3); assert.deepEqual(l.map((p) => p.p.hote), ["aa", "aa", "aa"]);
    const avant = c.p.horloge.maintenant() - r.t; if (coupe) r.coupes.add("aa"); else a.p.absenter(true); jouer(r, l, 3);
    assert.deepEqual([b.p.hote, c.p.hote], ["cc", "cc"], "l'ordinateur avant le téléphone"); assert.ok(Math.abs(c.p.horloge.maintenant() - r.t - avant) < 8); assert.ok(Math.abs(b.p.horloge.maintenant() - c.p.horloge.maintenant()) < 6); assert.equal(c.hotes.at(-1), "cc");
    if (coupe) r.coupes.clear(); else a.p.absenter(false); jouer(r, l, 3); assert.deepEqual(l.map((p) => p.p.hote), ["cc", "cc", "cc"], "de retour, l'ancien hôte suit le nouveau");
  }
});
test("l'hôte emmène la partie ailleurs : figé par le chargement il perd le jeton, arrivé il le reprend", () => {
  const r = new Reseau(20), a = new Poste(r, "zz", true, 0), b = new Poste(r, "bb", false, 3e5), c = new Poste(r, "cc", false, 9e5), l = [a, b, c]; l.forEach((p, i) => p.v.placer(i * 20, 0, 0, lireSol, 0)); jouer(r, l, 3);
  a.p.reglerSalle({ ...a.p.salle!, monde: "reel-vermandois" }); a.p.absenter(true); jouer(r, l, 3); assert.deepEqual(l.map((p) => p.p.salle!.monde), Array(3).fill("reel-vermandois")); assert.equal(a.p.estHote, false);
  a.p.reprendre(); assert.equal(a.p.estHote, false, "pas avant d'être revenu"); a.p.absenter(false); jouer(r, l, 1.5); a.p.reprendre(); jouer(r, l, 3); assert.deepEqual(l.map((p) => p.p.hote), ["zz", "zz", "zz"]);
});
test("un joueur absent ne se percute pas ; ce qui est cassé l'est pour tous, même pour un nouveau venu", () => {
  const r = new Reseau(20), a = new Poste(r, "aa", true, 0), b = new Poste(r, "bb", false, 3e5); a.v.placer(0, 0, 0, lireSol); b.v.placer(0, -40, 0, lireSol); jouer(r, [a, b], 2.5); b.p.absenter(true); jouer(r, [a, b], 0.3); assert.equal(corpsDistants(a.p, a.p.horloge.maintenant()).length, 0); b.p.absenter(false); jouer(r, [a, b], 0.3); assert.equal(corpsDistants(a.p, a.p.horloge.maintenant()).length, 1);
  b.p.annoncerCasse({ x: 10, z: 20, vx: 3, vz: 0, vitesse: 12 }); b.p.annoncerBosse({ x: 0.5, z: -2, nx: 0, nz: 1, force: 0.3, vn: 9 }); jouer(r, [a, b], 0.3); assert.equal(a.casses, 1); assert.equal(a.bosses, 1);
  const c = new Poste(r, "cc", false, 1); jouer(r, [a, b, c], 2); assert.equal(c.casses, 1); assert.equal(c.bosses, 1); assert.equal(c.p.joueurs.size, 2); assert.equal(c.p.salle?.monde, "reel-eifel");
});
test("messages malveillants : ignorés sans rien casser", () => {
  const r = new Reseau(1), a = new Poste(r, "aa", true, 0), l = r.relier("zz"); r.entrer(l); r.avancer(5);
  for (const m of [null, 3, [], { g: "moi" }, { g: "moi", p: { vehicule: "<img>" } }, { g: "salle", n: 1e9, s: { monde: "azur" } }, { g: "choc", vn: 1e99, lui: 3 }, { g: "casse", c: { x: "a" } }, { g: "hote", n: 1e9, h: "inconnu" }, { g: "moi", p: { vehicule: "gti7", nom: "<b>Zoé</b>\u202e tropppppppppp long", genre: "voiture" } }]) l.fiable(m);
  l.rapide(new ArrayBuffer(3)); l.rapide(new ArrayBuffer(0)); for (let i = 0; i < 9; i++) r.avancer(5); assert.equal(a.p.hote, "aa"); assert.match(a.p.joueurs.get("zz")!.p!.nom, /^[\p{L} b]{1,15}$/u);
});

test("salle et clé : mêmes pour un même code, sans rapport visible entre elles ni avec le code", async () => {
  const a = await clesDe("ABCDEFGH"), b = await clesDe("ABCDEFGH"), c = await clesDe("ABCDEFGJ"); assert.deepEqual(a, b); assert.notEqual(a.salle, c.salle); assert.notEqual(a.cle, c.cle);
  assert.match(a.salle, /^[0-9a-f]{32}$/); assert.match(a.cle, /^[0-9a-f]{64}$/); assert.ok(!a.cle.includes(a.salle));
});

/** Un tricheur relié à `a`, présenté et présent à `x`. */
function tricheur(x = 0) {
  const r = new Reseau(1), a = new Poste(r, "aa", true, 0), l = r.relier("zz"); r.entrer(l); a.v.placer(0, 0, 0, lireSol, 0); jouer(r, [a], 0.2);
  const poser = () => l.rapide(ecrireEtat({ t: a.p.horloge.maintenant(), x, y: 0, z: 0, cap: 0, tangage: 0, roulis: 0, vx: 0, vz: 0, w: 0, ax: 0, az: 0, braquage: 0, regime: 0, gaz: 0, tour: 0, drapeaux: 0 }));
  l.fiable({ g: "moi", p: { vehicule: "gti7", nom: "Z", genre: "voiture" } }); jouer(r, [a], 0.1); poser(); jouer(r, [a], 0.1); return { r, a, l, poser };
}
test("choc inventé : refusé s'il n'a pas pu avoir lieu, admis s'il est vraisemblable", () => {
  const { r, a, l } = tricheur(3), t = () => a.p.horloge.maintenant(), m = (x: number, vx = 0) => ({ x, z: 0, cap: 0, vx, vz: 0, w: 0 }), envoyer = (o: object) => { const n = a.recus; l.fiable({ g: "choc", px: 1.5, pz: 0, nx: -1, nz: 0, vn: 10, t: t(), lui: m(3, -10), moi: m(0), ...o }); jouer(r, [a], 0.4); return a.recus - n; };
  for (const [nom, o] of Object.entries({ "vitesse sans rapport": { vn: 80 }, "loin de nous": { px: 500, lui: m(501, -10), moi: m(499) }, "loin de lui": { lui: m(60, -10) }, "nous à 150 m/s": { moi: m(0, 150), vn: 90 }, "normale nulle": { nx: 0 }, "dans l'avenir": { t: t() + 1e6 } })) assert.equal(envoyer(o), 0, nom);
  assert.equal(envoyer({}), 1);
});
test("inondation de messages : le jeu n'en traite qu'une part, et le dernier véhicule annoncé finit par s'afficher", () => {
  const { r, a, l } = tricheur(); for (let i = 0; i < 3000; i++) l.fiable({ g: "casse", c: { x: i, z: 0, vx: 0, vz: 0, vitesse: 5 } }); jouer(r, [a], 0.2); assert.ok(a.casses < 200, `${a.casses}`);
  jouer(r, [a], 4); for (let i = 0; i < 60; i++) l.fiable({ g: "moi", p: { vehicule: "gti7", nom: "Z", genre: "voiture", couleur: i } }); jouer(r, [a], 12); assert.equal(a.p.joueurs.get("zz")!.p!.couleur, 59);
});
test("jeton d'hôte : personne ne le confisque avec un numéro énorme ; un joueur ignoré ne revient pas", () => {
  const { r, a, l } = tricheur(); for (const g of [{ g: "hote", n: 1e9, h: "zz" }, { g: "salle", n: 1e9, s: { monde: "reel-eifel", heure: 1, t: 0, cadence: 0, pluie: true } }]) { l.fiable(g); jouer(r, [a], 0.1); } assert.equal(a.p.hote, "aa");
  a.p.exclure("zz"); l.fiable({ g: "moi", p: { vehicule: "gti7", nom: "Z", genre: "voiture" } }); jouer(r, [a], 0.2); assert.equal(a.p.joueurs.size, 0);
});

test("quatre joueurs en peloton, puis carambolage : chacun voit les trois autres au bon endroit, et tous restent d'accord", () => {
  const r = new Reseau(12), l = ["aa", "bb", "cc", "dd"].map((id, i) => new Poste(r, id, i === 0, [0, 5e5, 9e4, 7e6][i], i === 3)); l.forEach((p, i) => p.v.placer((i % 2) * 5, Math.floor(i / 2) * 14, 0, lireSol, 0)); jouer(r, l, 3); for (const p of l) assert.equal(p.p.joueurs.size, 3);
  const paires = () => l.flatMap((a) => l.filter((b) => b !== a).map((b) => ecart(a, b))), e: number[] = []; l.forEach((p, i) => p.v.placer((i % 2) * 5, Math.floor(i / 2) * 14, 0, lireSol, 22));
  jouer(r, l, 8, (t) => { l.forEach((p, i) => { p.cmd = { ...COMMANDES_NEUTRES, gaz: 0.35, direction: Math.sin(t * 1.5) * 0.04, freinAvant: (t + i * 0.1) % 4 > 3.6 ? 0.5 : 0 }; }); if (t > 0.5) e.push(...paires()); });
  assert.ok(quantile(e, 0.95) < 0.12, `95 % : ${(quantile(e, 0.95) * 100).toFixed(1)} cm`);
  // Le premier est arrêté, les trois autres lui arrivent dessus à la file.
  l.forEach((p, i) => { p.v.placer(i * 0.25, i * 13, 0, lireSol, i ? 20 : 0); p.cmd = { ...COMMANDES_NEUTRES }; p.vus = p.recus = 0; }); jouer(r, l, 3.5);
  for (const p of l) assert.ok(p.vus + p.recus > 0, `${p.p.id} n'a rien senti`); assert.ok(Math.max(...paires()) < 0.3, `${paires().map((q) => (q * 100).toFixed(0))} cm`);
  // L'hôte s'en va : un seul successeur, le même pour tous.
  l[0].p.quitter(); const reste = l.slice(1); jouer(r, reste, 3); assert.equal(new Set(reste.map((p) => p.p.hote)).size, 1); assert.notEqual(reste[0].p.hote, "aa"); for (const p of reste) assert.equal(p.p.joueurs.size, 2);
});

test("contournements : ni débit rendu par un faux départ, ni jeton énorme dès l'entrée, ni heure forgée", () => {
  const { r, a, l } = tricheur(); for (let i = 0; i < 2000; i++) { l.fiable({ g: "casse", c: { x: i, z: 0, vx: 0, vz: 0, vitesse: 5 } }); if (i % 20 === 0) l.fiable({ g: "adieu" }); } jouer(r, [a], 0.3); assert.ok(a.casses < 60, `${a.casses}`); assert.equal(a.p.joueurs.size, 0);
  l.arrivee = () => {}; a.p["l"].arrivee("zz"); l.fiable({ g: "moi", p: { vehicule: "gti7", nom: "Z", genre: "voiture" } }); jouer(r, [a], 0.2); assert.equal(a.p.joueurs.size, 1, "une vraie nouvelle liaison le ramène");
  const q = new Reseau(1), b = new Poste(q, "bb", false, 0), z = q.relier("zz"); q.entrer(z); z.fiable({ g: "hote", n: 9, h: "zz" }); for (const n of [1e6, 1e11]) z.fiable({ g: "salle", n, s: { monde: "reel-eifel", heure: 1, t: 0, cadence: 0, pluie: false } }); jouer(q, [b], 0.2); assert.equal(b.p.hote, null); assert.equal(b.p.salle, null);
  z.fiable({ g: "salle", n: 1, s: { monde: "reel-eifel", heure: 1, t: 0, cadence: 0, pluie: false } }); jouer(q, [b], 0.2); for (const e of [NaN, 12345]) { const m = new ArrayBuffer(17), d = new DataView(m); d.setUint8(0, 3); d.setFloat64(1, e, true); d.setFloat64(9, 777, true); z.rapide(m); } jouer(q, [b], 0.2); assert.equal(b.p.horloge.reglee, false); assert.ok(Number.isFinite(b.p.horloge.maintenant()));
});

test("arrivée pendant que le jeton change de main : le nouveau venu finit par recevoir la salle", () => {
  const r = new Reseau(10), a = new Poste(r, "aa", true, 0), b = new Poste(r, "bb", false, 3e5); [a, b].forEach((p, i) => p.v.placer(i * 20, 0, 0, lireSol)); jouer(r, [a, b], 2);
  const c = new Poste(r, "cc", false, 9e5); const recu = c.p["l"].recuFiable; let perdu = true; c.p["l"].recuFiable = (id, o) => { if (perdu && (o as { g: string }).g === "salle") return; recu(id, o); }; c.v.placer(40, 0, 0, lireSol);
  jouer(r, [a, b, c], 1); a.p.absenter(true); jouer(r, [a, b, c], 1); perdu = false; assert.equal(c.p.salle, null); jouer(r, [a, b, c], 5); assert.equal(c.p.salle?.monde, "reel-eifel"); assert.equal(c.p.hote, b.p.hote); assert.ok(c.p.horloge.reglee);
});
test("exclusion par l'hôte : tous cessent de voir le joueur ; venue d'un autre, la demande est ignorée", () => {
  const r = new Reseau(8), a = new Poste(r, "a", true, 0), b = new Poste(r, "b", false, 900), c = new Poste(r, "c", false, 400); let sorti = false; jouer(r, [a, b, c], 1.5); (c.p as unknown as { r: Reaction }).r.renvoye = () => { sorti = true; };
  b.p.renvoyer("c"); r.postes.get("b")!.fiable({ g: "exclu", id: "c" }); jouer(r, [a, b, c], 0.5); assert.ok(a.p.joueurs.has("c") && !sorti, "seul l'hôte peut exclure"); b.p.exclure("zz");
  a.p.renvoyer("c"); jouer(r, [a, b, c], 0.5); assert.ok(sorti && !a.p.joueurs.has("c") && !b.p.joueurs.has("c")); assert.ok(a.p.joueurs.has("b"));
});

test("rejoindre un joueur : derrière lui, jamais sur un autre ni sur un obstacle, même étage ; rien si tout est pris", () => {
  const route = (y = 0) => ({ recaler: (x: number, z: number) => ({ x: 2, z, cap: 0, y }), autour: () => [] }), q = { x: 2, y: 0, z: 0, cap: 0 };
  const d = placePres(q, route(), [q], 2.2)!; assert.ok(d.z > 12 && d.z < 16, `derrière : ${d.z}`);
  // Neuf joueurs qui arrivent au même instant, sans se voir : neuf places distinctes.
  const l = Array.from({ length: 9 }, (_, k) => placePres(q, route(), [q], 2.2, k)!); for (const [i, m] of l.entries()) for (const n of l.slice(i + 1)) assert.ok(Math.hypot(m.x - n.x, m.z - n.z) > 5, `l'un sur l'autre : ${m.z} et ${n.z}`);
  const e = placePres(q, route(), [q, { x: 2, z: 14 }], 2.2)!; assert.ok(Math.abs(e.z - 14) >= 7 && e.z > 0);
  assert.equal(placePres(q, route(9), [q], 2.2), null, "tablier au-dessus"); assert.equal(placePres(q, { recaler: () => ({ x: 2, z: 14, cap: 0 }), autour: () => [] }, [q, { x: 2, z: 14 }], 2.2), null);
});

test("rejoindre un joueur garé aux stands : on se pose aux stands, pas sur la piste ; en piste, près de lui", () => {
  const route = { recaler: (_x: number, z: number) => ({ x: 0, z, cap: 0 }) }, departs = [{ id: "stands", x: 40, z: 10 }, { id: "loin", x: 900, z: 0 }];
  assert.equal(lieuPres({ x: 38, y: 0, z: 0 }, route, departs)?.id, "stands"); assert.equal(lieuPres({ x: 2, y: 0, z: 0 }, route, departs), null); assert.equal(lieuPres({ x: 38, y: 0, z: 800 }, route, departs), null);
});

test("versions : même version, on entre ; invité en retard ou hôte en retard, la partie ne s'ouvre pas et chacun sait qui doit se mettre à jour", () => {
  const essai = (h: string, i: string) => { const r = new Reseau(1), a = new Poste(r, "aa", true, 0, false, undefined, h), b = new Poste(r, "bb", false, 40, false, undefined, i); jouer(r, [a, b], 1.5); return { a, b }; };
  const ok = essai("0.1.81", "0.1.81"); assert.ok(ok.b.p.salle); assert.equal(ok.a.p.joueurs.size, 1); assert.equal(ok.a.versions.length + ok.b.versions.length, 0);
  const vieux = essai("0.1.81", "0.1.80"); assert.equal(vieux.b.p.salle, null); assert.equal(vieux.a.p.joueurs.size, 0); assert.deepEqual(vieux.a.versions, [false]); assert.ok(vieux.b.versions.every((x) => x));
  const neuf = essai("0.1.81", "0.1.100"); assert.equal(neuf.b.p.salle, null); assert.deepEqual(neuf.a.versions, [true]); assert.ok(neuf.b.versions.every((x) => !x));
});
test("la région de l'Eifel se partage comme un circuit, et un monde inventé est refusé", () => {
  const s = { monde: ID_REGION, heure: 12, t: 0, cadence: 0, pluie: false }; assert.equal(lireSalle(s)?.monde, ID_REGION); assert.equal(lireSalle({ ...s, monde: "reel-vesle" })?.monde, "reel-vesle"); assert.equal(lireSalle({ ...s, monde: "reel-../x" }), null);
});

test("cartes ouvertes à plusieurs : l'île, les circuits et les lieux réels ; aucune autre", () => {
  const s = { heure: 12, t: 0, cadence: 0, pluie: false };
  for (const monde of ["azur", "reel-eifel", "reel-eifel-region"]) assert.equal(lireSalle({ ...s, monde })?.monde, monde);
  for (const monde of ["archipel", "piste", "azur2", "../azur", ""]) assert.equal(lireSalle({ ...s, monde }), null, monde);
});
