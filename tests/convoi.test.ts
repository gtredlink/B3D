// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { construireCarteMonde } from "../src/carte/mondeProcedural.ts";
import { telechargerCarteReelle } from "../src/carte/mondeReel.ts";
import { chocs, type InfoImpact } from "../src/chocs.ts";
import { corpsDistants } from "../src/multi/contact.ts";
import { ConvoiPartage, coupPlausible, ecrireConvoi, GENRE_CONVOI, lireConvoi, PILOTES_MAX, type PiloteVu } from "../src/multi/convoi.ts";
import { JOUEURS_MAX, PartieMulti, type Reaction } from "../src/multi/partie.ts";
import { etatDe } from "../src/multi/releve.ts";
import { corpsDe } from "../src/physique/collisions.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { LIMBES, TraficReseau, TYPES, type Usager } from "../src/trafic.ts";
import { genererMonde } from "../src/carte/mondeProcedural.ts";
import { TraficCircuit } from "../src/traficCircuit.ts";
import { voitureParId } from "../src/voitures.ts";
import { Reseau } from "./reseau.ts";

const carte = construireCarteMonde(await telechargerCarteReelle("public/cartes/eifel", async (f) => JSON.parse(readFileSync(f, "utf8"))), () => false), c = carte.circuit!.points, n = c.points.length;
const SALLE = { monde: "reel-eifel", heure: 12, t: 0, cadence: 0, pluie: false, pilotes: "normale", conduite: "realiste" };
/** Un joueur et sa circulation, branchés comme dans le jeu. Sa voiture suit l'axe à vitesse constante ; `libre` : elle roule pour de bon. */
class Poste {
  v = new Voiture(voitureParId("gti7")); t = new TraficCircuit({ points: c, mouille: () => false }); cv = new ConvoiPartage(); p: PartieMulti; r: Reseau; decale: number; s: number; allure: number; libre = false; sol = 0; refaits = 0; fin = 0; recus = 0; octets = 0; chocsPnj = 0; fige = false;
  constructor(r: Reseau, id: string, hote: boolean, s: number, allure = 0, nombre = 13) {
    this.r = r; this.decale = Math.random() * 1e5; this.s = s; this.allure = allure; this.placer(); const l = r.relier(id), rapide = l.rapide; l.rapide = (b, a) => { if (new Uint8Array(b)[0] === GENRE_CONVOI) this.octets += b.byteLength; rapide(b, a); };
    const re: Reaction = { gabarit: () => { const g = this.v.gabarit; return { m: this.v.masse, I: g.inertie, dl: g.demiLargeur, dL: g.demiLongueur, coin: g.coin }; }, salle() {}, change() {}, choc() {}, bosse() {}, repare() {}, casse() {},
      convoi: (b) => { const m = lireConvoi(b); if (m && this.cv.recevoir(m, this.p.horloge.maintenant())) this.refaits++; this.recus++; },
      tolePilote: (_, k, q) => this.cv.noter(k, q, this.p.horloge.maintenant()), tolesPilotes: (l) => this.cv.adopter(l), donnerToles: (id) => this.p.donnerToles(this.cv.toutes(), id),
      chocPilote: (j, q) => { if (this.p.estHote && this.cv.encaisser(q, j.distant!.corps, this.p.horloge.maintenant())) this.chocsPnj++; } };
    this.p = new PartieMulti(l, { nom: id, genre: "voiture", vehicule: "gti7", couleur: 1, mobile: false }, re, hote ? SALLE : null, () => r.t + this.decale); r.entrer(l); if (hote) this.t.regler(nombre, this.v.x, this.v.z);
  }
  private placer() { const q = c.points[Math.round(this.s / c.pas) % n]; this.v.x = q.x - q.tz * 2.5; this.v.z = q.z + q.tx * 2.5; this.v.cap = Math.atan2(q.tx, -q.tz); this.v.u = this.allure; }
  image(dt: number) {
    if (this.fige) return; const avant = this.fin; this.fin = this.p.horloge.maintenant(); this.cv.brancher(this.t); if (!this.p.estHote) this.cv.poser(this.fin, Math.max(0, (this.fin - avant) / 1000));
    const autres = corpsDistants(this.p, this.fin) as unknown as Usager[];
    for (let k = 0, m = Math.round(dt / 0.005); k < m; k++) {
      const reste = (m - 1 - k) * 0.005, t = this.fin - reste * 1000; if (this.libre) for (let q = 0; q < 5; q++) this.v.pas(COMMANDES_NEUTRES, () => ({ hauteur: this.sol, mu: 1, roulement: 0.012 })); else { this.s += this.allure * 0.005; this.placer(); }
      this.t.pas(0.005, this.v, undefined, autres); const mien = corpsDe(this.v); if (!this.p.estHote) this.cv.poser(t, 0, this.v.x, this.v.z, 40);
      let info: InfoImpact | null = null; if (this.libre) chocs(this.v, { usagers: [...this.t.usagers, ...corpsDistants(this.p, t)], liberer: (o) => this.t.liberer(o) }, () => [], (i) => { info = i; });
      if (!this.p.estHote) { const q = this.cv.releverChocs(t, info, mien, this.v.x, this.v.z); if (q) this.p.annoncerChocPilote(q); }
    }
    if (!this.p.estHote && this.cv.manque(this.fin)) this.p.demanderToles();
    if (this.p.estHote) { const b = this.cv.relever(this.fin); if (b) this.p.envoyerConvoi(b); } this.instant = this.r.t; this.p.tic(etatDe(this.v, COMMANDES_NEUTRES, this.fin, 0));
  }
  instant = 0;
}
function jouer(r: Reseau, l: Poste[], secondes: number, voir?: () => void) { for (let k = 0; k < secondes * 50; k++) { for (let q = 0; q < 4; q++) r.avancer(5); if (k % 4 === 0) for (const p of l) if (!p.fige) p.p.sonder(); for (const p of l) p.image(0.02); voir?.(); } }
/** Écarts (m) entre la circulation de l'hôte et celle d'un autre, pour les pilotes à moins de `portee` de lui. */
const ecarts = (h: Poste, a: Poste, portee = 500) => h.t.usagers.flatMap((o, k) => { const q = a.t.usagers[k]; return q && Math.hypot(o.x - a.v.x, o.z - a.v.z) < portee ? [Math.hypot(o.x - q.x, o.z - q.z)] : []; });
const quantile = (l: number[], q: number) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * q))];

test("convoi : lu comme il a été écrit, et tout message douteux est refusé", () => {
  const type = TYPES.findIndex((g) => g.fiche), q: PiloteVu = { type, teinte: 2, x: 1234.5, y: 62.5, z: -4321.25, cap: 1.25, vx: 30.5, vz: -12.25, w: 0.3, ax: -8, az: 2, drapeaux: 5, chocs: 7, bosses: 3 };
  const b = ecrireConvoi(5000.5, [q, q]), m = lireConvoi(b)!; assert.equal(m.t, 5000.5); assert.equal(m.l.length, 2); for (const k of Object.keys(q) as (keyof PiloteVu)[]) assert.ok(Math.abs(m.l[1][k] - q[k]) < 0.04, k);
  assert.equal(lireConvoi(b.slice(0, -1)), null); assert.equal(lireConvoi(new ArrayBuffer(3)), null); assert.equal(lireConvoi(ecrireConvoi(NaN, [q])), null); assert.equal(lireConvoi(ecrireConvoi(1, [{ ...q, type: 60000 }])), null); assert.equal(lireConvoi(ecrireConvoi(1, [{ ...q, x: NaN }])), null); assert.equal(lireConvoi(ecrireConvoi(1, [{ ...q, teinte: 250 }])), null);
  const d = new Uint8Array(b.slice(0)); d[1] = 200; assert.equal(lireConvoi(d.buffer), null); assert.equal(lireConvoi(ecrireConvoi(1, Array(90).fill(q)))!.l.length, PILOTES_MAX);
});
test("circulation commune : trois joueurs voient les mêmes pilotes au même endroit, au wifi comme par internet", () => {
  for (const [retard, max] of [[6, 0.1], [45, 0.3]] as const) {
    const r = new Reseau(retard, 0.3, 0.02), h = new Poste(r, "a", true, 3000, 30), b = new Poste(r, "b", false, 3100, 30), d = new Poste(r, "c", false, 2900, 30), l: number[] = []; jouer(r, [h, b, d], 4); const o0 = h.octets;
    jouer(r, [h, b, d], 14, () => { l.push(...ecarts(h, b), ...ecarts(h, d)); }); assert.ok(l.length > 2000, `${l.length} mesures`); assert.ok(b.t.miroir && d.t.miroir && !h.t.miroir); assert.equal(b.refaits, 1, "modèles posés une seule fois");
    console.log(`# retard ${retard} ms : médiane ${(quantile(l, 0.5) * 100).toFixed(1)} cm, 95 % sous ${(quantile(l, 0.95) * 100).toFixed(1)} cm, ${((h.octets - o0) / 14 / 1024).toFixed(1)} Ko/s par joueur`);
    assert.ok(quantile(l, 0.95) < max, `95 % : ${quantile(l, 0.95).toFixed(2)} m à ${retard} ms`);
  }
});
test("circulation commune : des joueurs dispersés ont chacun du monde autour d'eux", () => {
  const r = new Reseau(8), h = new Poste(r, "a", true, 3000, 30), b = new Poste(r, "b", false, 9500, 30), d = new Poste(r, "c", false, 15500, 30); jouer(r, [h, b, d], 20);
  // Suivi dix secondes : chacun peut se trouver seul un instant, entre deux pilotes qui le rejoignent.
  let vues = 0; const seul = [0, 0, 0]; jouer(r, [h, b, d], 10, () => { vues++; [h, b, d].forEach((p, k) => { if (h.t.usagers.filter((o) => Math.hypot(o.x - p.v.x, o.z - p.v.z) < 900).length < 2) seul[k]++; }); });
  for (const [k, p] of [h, b, d].entries()) assert.ok(seul[k] < vues / 2, `${p.p.id} est seul ${seul[k]} fois sur ${vues}`);
});
test("jeton d'hôte : la circulation continue sans saut chez ceux qui restent, l'ancien hôte la reprend en copie à son retour", () => {
  const r = new Reseau(12), h = new Poste(r, "a", true, 3000, 30), b = new Poste(r, "b", false, 3060, 30), d = new Poste(r, "c", false, 2940, 30); jouer(r, [h, b, d], 5);
  r.coupes.add("a"); h.fige = true; let pire = 0, avant = b.t.usagers.map((o) => ({ x: o.x, z: o.z, v: o.vit }));
  jouer(r, [h, b, d], 8, () => { b.t.usagers.forEach((o, k) => { const a = avant[k], pas = Math.hypot(o.x - a.x, o.z - a.z); if (pas < 200) pire = Math.max(pire, pas - Math.max(a.v, o.vit) / 50); }); avant = b.t.usagers.map((o) => ({ x: o.x, z: o.z, v: o.vit })); });
  const [n1, n2] = b.p.estHote ? [b, d] : [d, b]; assert.ok(n1.p.estHote && !n2.p.estHote, "un seul hôte"); assert.ok(!n1.t.miroir && n2.t.miroir); assert.equal(n1.t.usagers.length, 13); assert.ok(pire < 1.2, `saut de ${pire.toFixed(2)} m`);
  assert.ok(n1.t.usagers.filter((o) => o.vit > 8).length >= 9, "les pilotes roulent toujours"); const l: number[] = []; jouer(r, [h, b, d], 3, () => l.push(...ecarts(n1, n2))); assert.ok(quantile(l, 0.95) < 0.3, `${quantile(l, 0.95)}`);
  r.coupes.delete("a"); h.fige = false; jouer(r, [h, b, d], 6); const hotes = [h, b, d].filter((p) => p.p.estHote); assert.equal(hotes.length, 1); const e: number[] = []; jouer(r, [h, b, d], 3, () => { for (const p of [h, b, d]) if (p !== hotes[0]) e.push(...ecarts(hotes[0], p)); }); assert.ok(quantile(e, 0.95) < 0.3, `au retour : ${quantile(e, 0.95)}`);
});
test("un invité percute un pilote : l'hôte et le troisième joueur voient la même sortie de route", () => {
  const r = new Reseau(15), h = new Poste(r, "a", true, 3000, 25), b = new Poste(r, "b", false, 3200, 25), d = new Poste(r, "c", false, 2800, 25); jouer(r, [h, b, d], 6);
  const k = b.t.usagers.findIndex((o) => !o.libre && o.vit > 15 && o.m > 900), o = b.t.usagers[k], v0 = o.vit, s = Math.sin(o.cap), q = Math.cos(o.cap), e = o.dL + b.v.gabarit.demiLongueur + 1; b.libre = true; b.v.placer(o.x - s * e, o.z + q * e, o.cap, () => ({ hauteur: 0, mu: 1, roulement: 0.012 }), o.vit + 14); const y = o.y ?? 0; b.sol = y; b.v.y = y;
  jouer(r, [h, b, d], 0.6); assert.ok(h.chocsPnj >= 1, "l'hôte a vécu le choc"); assert.ok(h.t.usagers[k].libre > 0 && Math.hypot(h.t.usagers[k].vx, h.t.usagers[k].vz) > v0 * 0.6); jouer(r, [h, b, d], 1.5);
  const ou = h.t.usagers[k]; for (const p of [b, d]) assert.ok(Math.hypot(p.t.usagers[k].x - ou.x, p.t.usagers[k].z - ou.z) < 1.2, `${p.p.id} : ${Math.hypot(p.t.usagers[k].x - ou.x, p.t.usagers[k].z - ou.z).toFixed(2)} m`);
});
test("seul l'hôte dit où sont les pilotes ; dix joueurs tiennent dans une partie", () => {
  assert.equal(JOUEURS_MAX, 10); const r = new Reseau(8), l = Array.from({ length: 10 }, (_, k) => new Poste(r, `j${k}`, k === 0, 2500 + k * 40, 25)); jouer(r, l, 5); for (const p of l) assert.equal(p.p.joueurs.size, 9, p.p.id);
  const faux = ecrireConvoi(l[3].p.horloge.maintenant() + 50, l[0].t.usagers.map((o) => ({ type: o.type, teinte: o.teinte, x: 0, y: 0, z: 0, cap: 0, vx: 0, vz: 0, w: 0, ax: 0, az: 0, drapeaux: 0, chocs: 0 }))); r.postes.get("j3")!.rapide(faux); const e: number[] = []; jouer(r, l, 2, () => { for (const p of l.slice(1)) e.push(...ecarts(l[0], p, 400)); }); assert.ok(quantile(e, 0.95) < 0.15, `${quantile(e, 0.95)}`);
});

test("dégâts des pilotes : la même tôle chez tous, d'où que vienne le choc, et chez celui qui arrive après", () => {
  const r = new Reseau(20, 0.3, 0.02), h = new Poste(r, "a", true, 3000, 30), b = new Poste(r, "b", false, 3100, 30), d = new Poste(r, "c", false, 2900, 30); jouer(r, [h, b, d], 4);
  const coup = (x: number) => ({ x, z: -1.9, nx: 0, nz: 1, vn: 9 + x }), toler = (p: Poste, k: number, c: ReturnType<typeof coup>) => { p.cv.noter(k, c, p.p.horloge.maintenant()); p.p.annoncerTole(k, c); }, vu = (p: Poste) => JSON.stringify(h.t.usagers.map((_, k) => p.cv.coups(k).map((c) => [c.x, c.z, c.vn])));
  const epave = (k: number) => { const o = h.t.usagers[k]; h.t.liberer(o); o.epave = 60; };
  epave(2); toler(h, 2, coup(0.1)); epave(3); epave(4); toler(h, 3, coup(0.2)); toler(h, 4, coup(0.3)); /* deux pilotes entre eux */ epave(5); toler(b, 5, coup(0.4)); jouer(r, [h, b, d], 0.3);
  assert.equal(vu(b), vu(h)); assert.equal(vu(d), vu(h)); assert.equal(h.cv.coups(5).length, 1); assert.equal(d.cv.coups(2).length, 1, "le choc de l'hôte aussi");
  const e = new Poste(r, "d", false, 3050, 30), l = [h, b, d, e]; jouer(r, l, 5); assert.notEqual(vu(h), "[]"); assert.equal(h.cv.coups(2).length, 1); assert.equal(vu(e), vu(h), "le nouveau venu voit les dégâts d'avant");
  // Une annonce perdue se rattrape, et un pilote reparti au volant a partout un véhicule neuf.
  h.cv.noter(3, coup(0.5), h.p.horloge.maintenant()); jouer(r, l, 4); assert.equal(vu(d), vu(h)); assert.equal(d.cv.coups(3).length, 2);
  const o = h.t.usagers[2]; o.libre = 0; o.epave = undefined; jouer(r, l, 3); for (const p of l) assert.equal(p.cv.coups(2).length, 0);
  // L'hôte s'en va : le suivant garde la même tôle et la donne à son tour.
  const avant = vu(b); h.fige = true; h.p.quitter(); jouer(r, [b, d, e], 3); assert.ok([b, d, e].some((p) => p.p.estHote)); assert.equal(vu(b), vu(d)); assert.equal(vu(b), vu(e)); assert.ok(avant.length > 30);
});

test("une bosse annoncée par un joueur doit être possible : place sur la tôle, portée et vitesse", () => {
  const o = { x: 0, z: 0, vx: 0, vz: -10, vit: 10, dl: 0.9, dL: 2.2 }, c = { x: 0.3, z: 2.1, nx: 0, nz: -1, vn: 12 }, pres = { x: 1, z: 5, vx: 0, vz: -25 };
  assert.ok(coupPlausible(c, o, pres)); assert.ok(coupPlausible(c, o, null), "l'hôte"); assert.ok(!coupPlausible(c, o, undefined)); assert.ok(!coupPlausible(c, o, { ...pres, z: 90 })); assert.ok(!coupPlausible({ ...c, vn: 80 }, o, pres)); assert.ok(!coupPlausible({ ...c, x: 5 }, o, null)); assert.ok(!coupPlausible({ ...c, nx: 0, nz: 0 }, o, null));
});

test("route ouverte : mêmes usagers chez tous, du monde autour de chacun, et chacun les reprend là où ils sont", () => {
  const m = genererMonde(42, "azur", "Grande Île d'Azur"), h = new TraficReseau(m.routes, m.noeuds), b = new TraficReseau(m.routes, m.noeuds), ch = new ConvoiPartage(), cb = new ConvoiPartage(), r = m.routes.find((q) => q.id.startsWith("a1") && q.points.length > 300) ?? m.routes.find((q) => q.points.length > 300)!;
  const vh = new Voiture(voitureParId("gti7")), vb = new Voiture(voitureParId("gti7")), poser = (v: Voiture, k: number) => { const q = r.points[k]; v.x = q.x; v.z = q.z; v.y = q.y; v.cap = Math.atan2(q.tx, -q.tz); }; poser(vh, 10); let loin = 10; while (loin < r.points.length - 1 && r.points[loin].s - r.points[10].s < 800) loin++; poser(vb, loin);
  ch.brancher(h); cb.brancher(b); h.joueurs = [corpsDe(vb) as Usager]; b.joueurs = [corpsDe(vh) as Usager]; h.regler(23, vh.x, vh.z);
  let t = 1000; const pas = () => { h.pas(0.02, vh); b.pas(0.02, vb); t += 20; const e = ch.relever(t); if (e) cb.recevoir(lireConvoi(e)!, t, 800); cb.poser(t, 0.02); }; for (let k = 0; k < 1500; k++) pas();
  assert.ok(b.miroir && !h.miroir); assert.equal(b.usagers.length, 23); let vus = 0;
  h.usagers.forEach((o, k) => { const q = b.usagers[k]; if (Math.abs(o.x) > LIMBES / 2) assert.ok(q.x > LIMBES / 2); else { vus++; assert.ok(Math.hypot(o.x - q.x, o.z - q.z) < 1, `${k} : ${Math.hypot(o.x - q.x, o.z - q.z)} m`); assert.ok(Math.abs((o.y ?? 0) - (q.y ?? 0)) < 0.5, "altitude"); } });
  assert.ok(vus > 8, `${vus} en route`); for (const v of [vh, vb]) assert.ok(h.usagers.filter((o) => Math.hypot(o.x - v.x, o.z - v.z) < 500).length >= 3, "un joueur est seul");
  // L'hôte s'éloigne : sa circulation n'est plus la nôtre, la nôtre continue sans saut.
  const avant = b.usagers.map((o) => ({ x: o.x, z: o.z })); assert.equal(cb.recevoir(lireConvoi(ch.relever(t + 100)!)!, t + 100, 2000), false); cb.poser(t + 600, 0.02); assert.ok(!b.miroir && !cb.suit);
  let sauts = 0, gardes = 0; b.usagers.forEach((o, k) => { if (Math.abs(avant[k].x) > LIMBES / 2 || Math.abs(o.x) > LIMBES / 2) return; gardes++; if (Math.hypot(o.x - avant[k].x, o.z - avant[k].z) > 3) sauts++; }); assert.ok(gardes >= vus * 0.7, `${gardes} gardés sur ${vus}`); assert.ok(sauts <= gardes * 0.15, `${sauts} sauts sur ${gardes}`);
  for (let k = 0; k < 500; k++) b.pas(0.02, vb); assert.ok(b.usagers.filter((o) => o.vit > 3 && Math.abs(o.x) < LIMBES / 2).length >= 4, "ils roulent");
});
