// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Régulateur de vitesse, simple et adaptatif : équipement des fiches, tenue d'allure, coupures, suivi, et rien vu à tort. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { creerLecteurVoie } from "../src/carte/voies.ts";
import type { PointRoute, TronconRoute } from "../src/carte/types.ts";
import { MOTOS } from "../src/motos.ts";
import { NIVEAUX } from "../src/physique/aides.ts";
import { Moto } from "../src/physique/moto.ts";
import { AppuiLong, ECARTS, EQUIPEMENT, equipementDe, FREIN_MAX, Regulateur, vehiculeDevant } from "../src/physique/regulateur.ts";
import { COMMANDES_NEUTRES, type Commandes, type Vehicule } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { TYPES, type Usager } from "../src/trafic.ts";
import { VOITURES, voitureParId } from "../src/voitures.ts";

const plan = (pente = 0, mu = 1) => (_x: number, z: number) => ({ hauteur: -z * pente, mu, roulement: 0.012 });
const creer = (g: string, id: string): Vehicule => g === "voiture" ? new Voiture(voitureParId(id)) : new Moto(MOTOS.find((m) => m.id === id)!);
const DT = 1 / 60;
interface Banc { v: Vehicule; r: Regulateur; c: Commandes; pas(cmd?: Partial<Commandes>, usagers?: Usager[]): void }
function banc(g: string, id: string, kmh: number, sol = plan()): Banc {
  const v = creer(g, id), r = new Regulateur(equipementDe(v.genre, id));
  v.placer(0, 0, 0, sol, kmh / 3.6);
  const b: Banc = { v, r, c: COMMANDES_NEUTRES, pas(cmd = {}, usagers = []) { b.c = r.conduire({ ...COMMANDES_NEUTRES, ...cmd }, v, DT, usagers); for (let k = 0; k < 16; k++) v.pas(b.c, sol); } };
  for (let i = 0; i < 40; i++) b.pas({ gaz: 0.2 });
  return b;
}
const usager = (x: number, z: number, cap: number, vit: number, plus: Partial<Usager> = {}) => ({ type: 0, x, z, cap, vit, vx: Math.sin(cap) * vit, vz: -Math.cos(cap) * vit, dl: 0.9, dL: 2.2, m: 1400, libre: 0, ...plus }) as Usager;

test("régulateur : fiches existantes, équipement d'époque, rien sur les anciennes ni les petites motos", () => {
  for (const [g, l] of [["voiture", VOITURES], ["moto", MOTOS]] as const) {
    const ids = new Set(l.map((f) => f.id));
    for (const [id, e] of Object.entries(EQUIPEMENT[g])) {
      assert.ok(ids.has(id), `${g} ${id} : fiche inconnue`);
      assert.ok(e.annee >= 1988, `${id} : trop ancienne`);
      if (e.regulateur === "adaptatif") assert.ok(e.annee >= (g === "moto" ? 2020 : 1998), `${id} : adaptatif avant l'heure`);
      assert.ok(e.min >= 30 && e.coupure < e.min && e.max > 100, id);
      assert.equal(Boolean(e.arret), e.coupure === 0, `${id} : l'arrêt complet va avec une coupure à 0`);
      if (g === "moto") assert.ok(!e.arret, `${id} : une moto ne s'arrête pas seule`);
    }
    for (const f of l) {
      const e = equipementDe(g, f.id); assert.ok(["aucun", "simple", "adaptatif"].includes(e.regulateur));
      if (f.categorie === "Classique" || f.categorie === "125") assert.equal(e.regulateur, "aucun", f.id);
      if (g === "voiture" && (f as { hybride?: unknown }).hybride) assert.equal(e.regulateur, e.annee < 2012 ? "simple" : "adaptatif", f.id);
    }
  }
});

for (const [g, id] of [["voiture", "luciole"], ["voiture", "mistral"], ["voiture", "berline_l6"], ["voiture", "shizuku"], ["voiture", "electrique"], ["voiture", "colosse"], ["voiture", "baroudeur"], ["moto", "busard"], ["moto", "gerfaut"], ["moto", "hibou"], ["moto", "electrique"]])
  for (const pente of [0, 0.05]) test(`régulateur : ${g} ${id} tient l'allure, pente ${pente * 100} %`, () => {
    const b = banc(g, id, 90, plan(pente)); b.r.basculer(b.v, 0.2);
    let ecart = 0, coup = 0, u = b.v.u;
    for (let i = 0; i < 1500; i++) { b.pas(); if (i > 600) { ecart = Math.max(ecart, Math.abs(b.v.u * 3.6 - b.r.consigne)); coup = Math.max(coup, Math.abs(b.v.u - u) / DT); } u = b.v.u; }
    assert.ok(b.r.actif, b.r.avis); assert.ok(ecart < 2, `écart ${ecart.toFixed(1)} km/h`); assert.ok(coup < 1.2, `à-coup ${coup.toFixed(1)} m/s²`);
  });

test("régulateur : consigne plus haute atteinte sans dépassement, puis dépassement au pied et retour", () => {
  const b = banc("voiture", "berline_l6", 80); b.r.basculer(b.v, 0.2); b.r.consigne = 110;
  let haut = 0; for (let i = 0; i < 1500; i++) { b.pas(); haut = Math.max(haut, b.v.u * 3.6); }
  assert.ok(haut < 112.5 && b.v.u * 3.6 > 108.5, `${haut}`);
  for (let i = 0; i < 240; i++) b.pas({ gaz: 0.8 });
  assert.ok(b.r.actif && b.v.u * 3.6 > 116); for (let i = 0; i < 1800; i++) b.pas();
  assert.ok(Math.abs(b.v.u * 3.6 - 110) < 2 && b.r.actif);
});

test("régulateur simple : ne freine jamais, même en descente", () => {
  const b = banc("voiture", "luciole", 90, plan(-0.09)); b.r.basculer(b.v);
  for (let i = 0; i < 900; i++) { b.pas(); assert.equal(Math.max(b.c.freinAvant, b.c.freinArriere), 0); }
  assert.ok(b.r.actif);
});

test("régulateur : coupures, mémoire et reprise", () => {
  const neuf = (g = "voiture", id = "coupe") => { const b = banc(g, id, 90); b.r.basculer(b.v, 0.2); for (let i = 0; i < 60; i++) b.pas(); assert.ok(b.r.actif); return b; };
  for (const cmd of [{ freinAvant: 0.3 }, { freinArriere: 0.3 }, { embrayage: 1 }]) {
    const b = neuf(), c = b.r.consigne; for (let i = 0; i < 12; i++) b.pas(cmd); assert.equal(b.r.actif, false); assert.equal(b.c.gaz, 0);
    b.pas(); assert.match(b.r.reprendre(b.v), new RegExp(String(c))); assert.ok(b.r.actif);
  }
  let b = neuf(); b.v.u -= 4; b.pas(); assert.equal(b.r.actif, false); assert.match(b.r.avis, /choc/);
  b = neuf(); b.v.rapport = 0; b.pas(); assert.equal(b.r.actif, false);
  b = neuf("moto", "busard"); b.v.tomber("essai"); b.pas(); assert.equal(b.r.actif, false);
  b = neuf(); for (let i = 0; i < 40; i++) { (b.v as unknown as { tcActif: number }).tcActif = 0.8; b.c = b.r.conduire(COMMANDES_NEUTRES, b.v, DT); } assert.match(b.r.avis, /adhérence/);
  b = neuf("moto", "gerfaut"); b.v.roulis = 0.8; b.c = b.r.conduire(COMMANDES_NEUTRES, b.v, DT); assert.match(b.r.avis, /inclinaison/);
});

test("régulateur : seuils, absence, réglages et appui long", () => {
  const lent = banc("voiture", "coupe", 20); assert.match(lent.r.basculer(lent.v), /30/); assert.equal(lent.r.actif, false);
  const sans = banc("voiture", "chamois", 80); assert.match(sans.r.basculer(sans.v), /pas de régulateur/); assert.equal(sans.r.regler(5), "");
  const r = new Regulateur(equipementDe("voiture", "coupe")); assert.equal(r.regler(5), ""); r.consigne = 87;
  r.regler(5); assert.equal(r.consigne, 90); r.regler(5); assert.equal(r.consigne, 95); r.regler(-1); r.regler(-5); assert.equal(r.consigne, 90); r.consigne = 31; r.regler(-5); assert.equal(r.consigne, 30);
  const a = new AppuiLong(); let n = 0; for (const s of [1, 1, 1, 0]) n += a.suivre(s, 0.05); assert.equal(n, 5);
  n = 0; for (let i = 0; i < 25; i++) n += a.suivre(-1, 0.05); n += a.suivre(0, 0.05); assert.ok(n <= -5 && n >= -7, `${n}`);
});

/** Suit un véhicule qui roule selon `allure(t)` ; rend l'écart le plus court et le freinage le plus fort. */
function suivre(g: string, id: string, kmh: number, gap: number, allure: (t: number) => number, duree: number) {
  const b = banc(g, id, kmh); b.r.basculer(b.v, 0.2); b.r.consigne = kmh;
  const o = usager(0, b.v.z - gap - 2.2 - b.v.gabarit.demiLongueur, 0, allure(0)); let court = 1e9, frein = 0, u = b.v.u, a = 0, t = 0;
  const avance = (dur: number) => { for (let i = 0; i < dur / DT; i++, t += DT) { o.vit = allure(t); o.vz = -o.vit; o.z -= o.vit * 0.016; b.pas({}, [o]); court = Math.min(court, b.v.z - o.z - 2.2 - b.v.gabarit.demiLongueur); a += ((u - b.v.u) / 0.016 - a) * DT / 0.25; if (b.v.u > 1) frein = Math.max(frein, a); /* lissé : une rétrogradation secoue 30 ms */ u = b.v.u; } };
  avance(duree); return { b, o, avance, court: () => court, frein: () => frein, gap: () => b.v.z - o.z - 2.2 - b.v.gabarit.demiLongueur };
}
test("adaptatif : prend la distance réglée, la garde, puis réaccélère quand la voie se libère", () => {
  for (const [g, id] of [["voiture", "berline_l6"], ["voiture", "shizuku"], ["voiture", "electrique"], ["moto", "gerfaut"]]) for (const k of [0, 2]) {
    const s = suivre(g, id, 110, 90, () => 22, 0.1); s.b.r.ecart = k; s.avance(45);
    assert.ok(Math.abs(s.b.v.u - 22) < 0.5, `${id} ${s.b.v.u}`); const t = s.gap() / s.b.v.u; assert.ok(Math.abs(t - ECARTS[k].t) < 0.25, `${id} : ${t.toFixed(2)} s`);
    s.o.x = 40; s.avance(14); assert.ok(s.b.v.u * 3.6 > 100, `${id} relance ${s.b.v.u * 3.6}`);
  }
});
test("adaptatif : celui de devant ralentit puis s'arrête, on s'arrête derrière lui sans le toucher, puis on repart", () => {
  for (const id of ["berline_l6", "shizuku", "electrique", "mistral", "taxi_elec", "urus"]) {
    const s = suivre("voiture", id, 90, 50, (t) => Math.max(0, 25 - Math.max(0, t - 5) * 2), 32);
    assert.ok(s.b.r.actif, `${id} ${s.b.r.avis}`); assert.ok(s.b.v.u < 0.1, `${id} ${s.b.v.u}`); assert.ok(s.court() > 1.5 && s.court() < 8, `${id} : ${s.court()} m`);
    assert.ok(s.frein() < FREIN_MAX.voiture + 0.3, `${id} freine à ${s.frein()}`); assert.ok(s.b.v.rapport > 0);
    // Arrêt long : il attend un appui, puis repart.
    s.o.z -= 40; s.avance(3); assert.ok(s.b.v.u < 0.1, id); s.b.r.reprendre(s.b.v); s.avance(6); assert.ok(s.b.v.u > 3, `${id} repart ${s.b.v.u}`);
  }
});
test("adaptatif : freinage trop fort pour lui, il alerte sans se couper ; sans arrêt complet, il rend la main à basse vitesse", () => {
  // Il faut 3,5 à 4 m/s² : il freine à son maximum, prévient, et reste enclenché.
  const s = suivre("voiture", "berline_l6", 110, 58, () => 9.5, 0.4); assert.ok(s.b.r.alerte); assert.match(s.b.r.avis, /Freinez/); assert.ok(s.b.r.actif); s.avance(0.3); assert.ok(s.b.c.freinAvant > 0.1);
  for (const [g, id] of [["voiture", "muscle_v8"], ["moto", "gerfaut"]]) {
    const m = suivre(g, id, 80, 60, (t) => Math.max(3, 22 - t * 0.9), 25); assert.equal(m.b.r.actif, false, id); assert.ok(m.court() > 0.5, `${id} ${m.court()}`);
  }
});

test("régulateur : un doigt posé sur la gâchette de frein ou un à-coup bref d'antiblocage ne le coupe pas, un vrai appui si", () => {
  for (const id of ["gti7", "berline_l6", "luciole"]) {
    const b = banc("voiture", id, 90); b.r.basculer(b.v, 0.2);
    for (let i = 0; i < 120; i++) b.pas({ freinAvant: 0.1, freinArriere: 0.03 }); assert.ok(b.r.actif, `${id} : effleuré`);
    for (let i = 0; i < 6; i++) b.pas({ freinAvant: 0.22 }); b.pas(); assert.ok(b.r.actif, `${id} : tapé un dixième de seconde`);
    for (let i = 0; i < 18; i++) { (b.v as unknown as { absActif: number }).absActif = 0.8; b.c = b.r.conduire(COMMANDES_NEUTRES, b.v, DT); } assert.ok(b.r.actif, `${id} : bosse`);
    for (let i = 0; i < 15; i++) b.pas({ freinAvant: 0.22 }); assert.equal(b.r.actif, false, `${id} : appui tenu`);
  }
});

test("adaptatif : distance courte vraiment courte, réaction vive au freinage de celui de devant, et relance sans attendre", () => {
  for (const id of ["berline_l6", "shizuku", "electrique", "gti7"]) {
    // Derrière un usager à 110 km/h, distance courte : une quinzaine de mètres.
    const s = suivre("voiture", id, 115, 45, () => 30.5, 0.1); s.b.r.ecart = 0; s.avance(30); assert.ok(s.gap() > 12 && s.gap() < 21, `${id} : ${s.gap().toFixed(0)} m à 110 km/h`);
    // Il freine à 2 m/s² pendant 4 s : on ralentit autant, sans le toucher ni rendre la main.
    let t = 0, vit = 30.5, reaction = Infinity; for (; t < 9; t += DT) { if (t < 4) vit -= 2 * DT; s.o.vit = vit; s.o.vz = -vit; s.o.z -= vit * DT; s.b.pas({}, [s.o]); if (s.b.v.accelLong < -0.6) reaction = Math.min(reaction, t); }
    assert.ok(s.b.r.actif, id); assert.ok(reaction < 0.9, `${id} : freine après ${reaction.toFixed(2)} s`); assert.ok(s.gap() > 5, `${id} : ${s.gap().toFixed(1)} m`);
  }
});
test("adaptatif : ne règle que sur sa voie, même décalé dans celle-ci, sur une chaussée à terre-plein", () => {
  const r = { ...sinueuse(), voies: 4, largeur: 21.4, terrePlein: { demi: 1.5, coupures: [] } } as unknown as TronconRoute, voie = creerLecteurVoie([r]);
  for (const s of [200, 700, 1300]) for (const [moi, autre, vu] of [[3.25, 6.75, false], [4.2, 5.9, false], [2.5, 4.3, true], [6.75, 3.25, false], [6.2, 7.4, true], [3.25, -3.25, false], [4.8, 5.4, true]] as const) {
    const p = sur(r, s, moi), o = sur(r, s + 24, autre), v = { ...p, y: 0.5, u: 30, gabarit: { demiLongueur: 2.2, demiLargeur: 0.9, inertie: 1 } } as unknown as Vehicule;
    assert.equal(vehiculeDevant(v, [usager(o.x, o.z, o.cap, 25)], voie) !== null, vu, `moi ${moi}, lui ${autre}, s ${s}`);
  }
});

test("adaptatif : les deux-roues sont suivis comme les voitures, où qu'ils roulent dans la voie, par une voiture ou par une moto", () => {
  const large = { ...sinueuse(), voies: 4, largeur: 21.4, terrePlein: { demi: 1.5, coupures: [] } } as unknown as TronconRoute, deux = sinueuse(), motos = TYPES.map((g, i) => [g, i] as const).filter(([g]) => g.deux);
  assert.ok(motos.length > 3);
  for (const [r, centre] of [[deux, 1.85], [large, 3.25], [large, 6.75]] as const) for (const [g, type] of motos) for (const [moi, lui] of [[0, 0], [-1, 1], [1, -1], [0, 1.2]]) for (const e of [16, 40]) {
    const voie = creerLecteurVoie([r]), p = sur(r, 600, centre + moi), o = sur(r, 600 + e, centre + lui), v = { ...p, y: 0.5, u: 25, gabarit: { demiLongueur: 1.05, demiLargeur: 0.4, inertie: 1 } } as unknown as Vehicule;
    assert.ok(vehiculeDevant(v, [usager(o.x, o.z, o.cap, 20, { type, dl: g.l / 2, dL: g.L / 2 })], voie), `${g.nom} à ${e} m, file ${centre}, moi ${moi}, lui ${lui}`);
  }
});

test("adaptatif : à cheval sur l'axe, celui qu'on accrocherait est vu", () => {
  const r = { ...sinueuse(), largeur: 6 } as TronconRoute, voie = creerLecteurVoie([r]), p = sur(r, 600, -0.06), o = sur(r, 624, 1.44), v = { ...p, y: 0.5, u: 20, gabarit: { demiLongueur: 2.2, demiLargeur: 0.9, inertie: 1 } } as unknown as Vehicule;
  assert.ok(vehiculeDevant(v, [usager(o.x, o.z, o.cap, 15)], voie));
});

test("freinage d'urgence : seulement régulateur adaptatif enclenché, il évite l'arrêté qu'on découvre tard", () => {
  for (const id of ["berline_l6", "gti7", "electrique", "shizuku"]) {
    const s = suivre("voiture", id, 80, 42, () => 0, 5); assert.equal(s.b.r.actif, false); assert.ok(s.b.v.u < 1.5 && s.court() > 0.2, `${id} : ${s.court().toFixed(1)} m, ${(s.b.v.u * 3.6).toFixed(0)} km/h`);
    assert.ok(s.frein() > 6, `${id} : freine à ${s.frein().toFixed(1)}`);
    // Le même obstacle sans régulateur, ou avec un régulateur simple : personne ne freine à la place du conducteur.
    const libre = banc("voiture", id, 80), o = usager(0, libre.v.z - 46, 0, 0); for (let i = 0; i < 60; i++) { libre.pas({}, [o]); assert.equal(libre.c.freinAvant, 0, id); }
  }
});
test("freinage d'urgence : jusqu'au bout même si l'on freine un peu, levé par l'accélérateur ou un coup de volant", () => {
  const lance = () => { const s = suivre("voiture", "gti7", 80, 42, () => 0, 0.05); for (let i = 0; i < 60 && s.b.r.actif; i++) s.b.pas({}, [s.o]); for (let i = 0; i < 15; i++) s.b.pas({}, [s.o]); return s; };
  let s = lance(); s.b.pas({ freinAvant: 0.2 }, [s.o]); const fort = s.b.c.freinAvant; assert.ok(fort > 0.3, `${fort}`);
  s = lance(); for (let i = 0; i < 3; i++) s.b.pas({ gaz: 1 }, [s.o]); assert.equal(s.b.c.freinAvant, 0);
  s = lance(); for (let i = 0; i < 20; i++) s.b.pas({ direction: 1 }, [s.o]); assert.equal(s.b.c.freinAvant, 0);
});

/** Route à deux voies faite de virages enchaînés, avec raccordements. */
function sinueuse(): TronconRoute {
  const points: PointRoute[] = []; let x = 0, z = 0, cap = 0;
  for (let s = 0; s <= 2400; s += 4) { const k = 0.009 * Math.sin(s / 95); points.push({ x, z, y: 0, tx: Math.sin(cap), tz: -Math.cos(cap), courbure: k, devers: 0, s }); x += Math.sin(cap) * 4; z -= Math.cos(cap) * 4; cap += k * 4; }
  return { id: "s", nom: "", zone: "", points, largeur: 7.4, voies: 2, sensUnique: false, vitesseMax: 80, surface: "bitume", niveau: 0, importance: 2 };
}
const sur = (r: TronconRoute, s: number, d: number) => { const p = r.points[Math.round(s / 4)]; return { x: p.x - p.tz * d, z: p.z + p.tx * d, cap: Math.atan2(p.tx, -p.tz) }; };
test("adaptatif : suit sa voie dans les virages, sans voir celui d'en face ni la voie voisine", () => {
  const r = sinueuse(), voie = creerLecteurVoie([r]); let vus = 0, total = 0;
  for (let s = 100; s < 2100; s += 12) {
    const p = sur(r, s, 1.85), v = { ...p, y: 0.5, u: 22, gabarit: { demiLongueur: 2.2, demiLargeur: 0.9, inertie: 1 } } as unknown as Vehicule;
    for (const e of [20, 40, 70, 110]) {
      const f = sur(r, s + e, -1.85), m = sur(r, s + e, 1.85), face = usager(f.x, f.z, f.cap + Math.PI, 22), voisin = usager(f.x, f.z, f.cap, 25), devant = usager(m.x, m.z, m.cap, 20);
      assert.equal(vehiculeDevant(v, [face, voisin], voie), null, `à tort, s ${s}, ${e} m`);
      if (e <= 40) assert.equal(vehiculeDevant(v, [face, usager(f.x, f.z, f.cap + Math.PI, 0)]), null, "sans la carte, jamais celui d'en face");
      total++; if (vehiculeDevant(v, [face, voisin, devant], voie)?.usager === devant) vus++;
    }
  }
  assert.ok(vus / total > 0.85, `vus ${vus}/${total}`);
});

test("manette : Vue tenue commande le régulateur, relâchée seule elle ouvre la carte", async () => {
  const g = globalThis as Record<string, unknown>; g.addEventListener = () => {};
  const pad = { id: "essai", mapping: "standard", index: 0, connected: true, timestamp: 1, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ value: 0, pressed: false })) };
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { getGamepads: () => [pad] } });
  const { Entrees } = await import("../src/entrees.ts"), mobile = { actif: false, prendreActions: () => [] };
  const e = new Entrees(mobile as never), poser = (...b: number[]) => { pad.timestamp++; pad.buttons.forEach((x, i) => { x.value = b.includes(i) ? 1 : 0; x.pressed = b.includes(i); }); e.lire(DT, true); return e.appuis(); };
  poser(); assert.deepEqual(poser(8), []); assert.deepEqual(poser(), ["carte"]);
  poser(8); assert.deepEqual(poser(8, 2), ["regul"]); assert.deepEqual(poser(8, 12), []); assert.equal(e.sensRegul, 1); assert.deepEqual(poser(8, 13), []); assert.equal(e.sensRegul, -1);
  assert.deepEqual(poser(8, 14), ["regulReprise"]); assert.deepEqual(poser(8, 15), ["regulEcart"]); assert.deepEqual(poser(), []); assert.deepEqual(poser(12), ["livraisons"]); poser(); assert.deepEqual(poser(14), ["regulReprise"], "croix gauche seule : rappel du régulateur, jamais un changement de véhicule"); assert.equal(e.sensRegul, 0);
});

/** Tour de piste en courbe régulière, relevée vers l'intérieur : le conducteur tient la trajectoire, le régulateur tient l'allure. Rend sa coupure, ou "". */
function enCourbe(g: string, id: string, R: number, kmh: number, devers: number, pluie: boolean, duree: number): string {
  const v = creer(g, id), r = new Regulateur(equipementDe(v.genre, id)), sol = (x: number, z: number) => ({ hauteur: (Math.hypot(x - R, z) - R) * devers, mu: pluie ? 0.65 : 1, roulement: 0.015, eau: pluie });
  const u = Math.min(kmh, r.equipement.max) / 3.6; v.placer(0, 0, 0, sol, u); Object.assign(v.aides, NIVEAUX.route.aides, { boiteAuto: true });
  let cap = v.cap, large = 0; // écart au large, que le conducteur reprend au volant
  for (let i = 0; i < duree / DT; i++) {
    const a = Math.atan2(v.z, v.x - R), av = (v.genre === "moto" ? 4 + v.u * 0.75 : 4 + v.u * 0.45) / R, dx = R + Math.cos(a + av) * R - v.x, dz = Math.sin(a + av) * R - v.z, e0 = Math.atan2(dx, -dz) - v.cap - (v.genre === "moto" ? (Math.sin(v.cap - cap) / DT) * 0.15 : 0);
    const k = (2 * Math.sin(Math.atan2(Math.sin(e0), Math.cos(e0)))) / Math.hypot(dx, dz), direction = Math.max(-1, Math.min(1, (v.genre === "moto" ? (v.u * v.u * k) / 9.5 : ((k * (2.6 + 0.0035 * v.u * v.u)) / 0.5) * (1 + v.u / 28)) + large)); cap = v.cap;
    large = Math.max(0, Math.min(0.4, large + (Math.hypot(v.x - R, v.z) - R) * 0.25 * DT));
    if (i === 150) { r.basculer(v, 0.25); r.consigne = u * 3.6; } // une fois dans la courbe
    const c = r.conduire({ ...COMMANDES_NEUTRES, direction, gaz: i < 150 ? Math.max(0, Math.min(1, 0.2 + (u - v.u) * 0.4)) : 0 }, v, DT); for (let q = 0; q < 16; q++) v.pas(c, sol);
    if (v.chute) return "chute"; if (i > 151 && !r.actif) return r.avis || "coupé"; if (Math.abs(Math.hypot(v.x - R, v.z) - R) > 3) return `écart ${(Math.hypot(v.x - R, v.z) - R).toFixed(1)} m`;
  }
  return "";
}
test("régulateur : à la vitesse affichée, aucune courbe du réseau ne le coupe, sur le sec comme sous la pluie", () => {
  for (const g of ["voiture", "moto"] as const) for (const id of Object.keys(EQUIPEMENT[g])) {
    // Autoroute à 130 (110 sous la pluie) dans son rayon le plus court, puis la courbe d'une bretelle à 70
    for (const [R, sec, eau, devers] of [[600, 130, 110, 0.045], [92, 70, 70, 0]] as const) for (const pluie of [false, true]) assert.equal(enCourbe(g, id, R, pluie ? eau : sec, devers, pluie, 7), "", `${id}, rayon ${R} m, ${pluie ? "pluie" : "sec"}`);
  }
});

test("adaptatif : la reprise suit la boîte, douce en Éco, vive en Sport, normale en Route et en manuelle", () => {
  for (const id of ["gti7", "berline_l6"]) {
    const gain = (auto: boolean, mode: "eco" | "route" | "sport") => { const b = banc("voiture", id, 70); Object.assign(b.v.aides = { ...b.v.aides }, { boiteAuto: auto, modeBoite: mode }); b.r.basculer(b.v, 0.2); b.r.consigne = 110; for (let i = 0; i < 40; i++) b.pas(); const u = b.v.u; for (let i = 0; i < 150; i++) b.pas(); assert.ok(b.r.actif, b.r.avis); return (b.v.u - u) / 2.4; };
    const e = gain(true, "eco"), r = gain(true, "route"), s = gain(true, "sport"); assert.ok(e < r * 0.8 && s > r * 1.35, `${id} : ${e.toFixed(2)} ${r.toFixed(2)} ${s.toFixed(2)}`);
  }
});

test("adaptatif : sur un échangeur, celui qui passe sous le pont ou dessus n'est jamais pris pour celui de devant", () => {
  const r = sinueuse(), voie = creerLecteurVoie([r]);
  for (let s = 100; s < 2100; s += 40) for (const e of [15, 30, 60, 100]) for (const dy of [-7, 7]) {
    const p = sur(r, s, 1.85), v = { ...p, y: 0.5, u: 30, gabarit: { demiLongueur: 2.2, demiLargeur: 0.9, inertie: 1 } } as unknown as Vehicule, x = p.x + Math.sin(p.cap) * e, z = p.z - Math.cos(p.cap) * e;
    assert.equal(vehiculeDevant(v, [usager(x, z, p.cap + 0.3, 3, { y: 0.5 + dy })], voie), null, `s ${s}, ${e} m, ${dy} m`);
  }
});

test("freinage d'urgence : pas pour celui que l'on dépasse déjà ni pour celui qui sort, mais toujours pour celui qui est en face du capot", () => {
  const r = { ...sinueuse(), voies: 4, largeur: 21.4, terrePlein: { demi: 1.5, coupures: [] } } as unknown as TronconRoute, voie = creerLecteurVoie([r]);
  const essai = (moi: number, angle: number, lui: number, sort: number) => { const p = sur(r, 600, moi), o = sur(r, 624, lui); return vehiculeDevant({ ...p, cap: p.cap + angle, y: 0.5, u: 34, gabarit: { demiLongueur: 2.2, demiLargeur: 0.9, inertie: 1 } } as unknown as Vehicule, [usager(o.x, o.z, o.cap + sort, 20)], voie); };
  assert.equal(essai(6.7, 0, 6.7, 0)?.evite, false); assert.equal(essai(5.2, -0.04, 7.3, 0)?.evite ?? true, true, "dépassement engagé"); assert.equal(essai(6.7, 0, 8.2, 0.08)?.evite ?? true, true, "il sort");
});

test("freinage d'urgence : aide au freinage quand le pied ne suffit pas, détresse allumée, arrêt tenu et annoncé", () => {
  for (const id of ["berline_l6", "gti7", "electrique"]) {
    // Le conducteur appuie un peu dès l'alerte : la voiture complète et s'arrête avant l'obstacle.
    const s = suivre("voiture", id, 90, 70, () => 0, 0.05); let aide = false, t = 0;
    for (; t < 8 && s.b.v.u > 0.3; t += DT) { s.b.pas(s.b.r.alerte || aide || s.b.r.assiste ? { freinAvant: 0.32, freinArriere: 0.32 } : {}, [s.o]); aide ||= s.b.r.assiste; }
    assert.ok(s.gap() > 0.2, `${id} : ${s.gap().toFixed(1)} m`);
    const u = suivre("voiture", id, 80, 42, () => 0, 0.05); let feux = false, dit = "", tenu = 0;
    for (t = 0; t < 7; t += DT) { u.b.pas({}, [u.o]); feux ||= u.b.r.detresse; if (u.b.r.avis) { dit = u.b.r.avis; u.b.r.avis = ""; } if (u.b.v.u < 0.3 && u.b.c.freinAvant > 0.02) tenu += DT; }
    assert.ok(feux && /reprenez la main/.test(dit) && tenu > 1.2, `${id} : ${feux}, « ${dit} », tenu ${tenu.toFixed(1)} s`);
    u.b.pas({ gaz: 0.6 }, []); assert.equal(u.b.r.detresse, false, "éteints en repartant");
  }
});
test("freinage d'urgence : une fausse image d'un instant ne fait pas piler, et le relâchement est progressif", () => {
  const b = banc("voiture", "berline_l6", 110); b.r.basculer(b.v, 0.2); for (let i = 0; i < 60; i++) b.pas();
  for (let i = 0; i < 4; i++) b.pas({}, [usager(0, b.v.z - 34, 0, 0)]); assert.equal(b.r.enUrgence, false); for (let i = 0; i < 90; i++) b.pas(); assert.ok(b.r.actif, "régulateur toujours là");
  // Celui de devant pile puis repart : le frein se relâche en plusieurs images, pas d'un coup.
  const s = suivre("voiture", "berline_l6", 90, 26, (t) => (t < 1.6 ? Math.max(4, 25 - 14 * t) : 14), 0.05); let avant = 0, saut = 0;
  for (let t = 0.05; t < 6; t += DT) { s.o.vit = t < 1.6 ? Math.max(4, 25 - 14 * t) : 14; s.o.vz = -s.o.vit; s.o.z -= s.o.vit * DT; s.b.pas({}, [s.o]); saut = Math.max(saut, avant - s.b.c.freinAvant); avant = s.b.c.freinAvant; }
  assert.ok(s.gap() > 0.2 && saut < 0.12, `${s.gap().toFixed(1)} m, frein lâché de ${saut.toFixed(2)} en une image`);
});

test("régulateur : le rappel reprend ou garde l'allure, puis prend la limitation, et ne coupe jamais", () => {
  const { v, r } = banc("voiture", "coupe", 100); r.basculer(v); r.consigne = 100; r.couper(); r.limite = 80;
  assert.match(r.appuyer(v, 0), /100/, "coupé : la vitesse en mémoire"); assert.ok(r.actif);
  assert.match(r.appuyer(v, 0), /80/, "enclenché : la limitation"); assert.ok(r.actif); assert.equal(r.consigne, 80);
  r.limite = 90; assert.match(r.appuyer(v, 0), /90/, "la route a changé"); r.appuyer(v, 0); assert.ok(r.actif, "jamais coupé par ce bouton"); assert.equal(r.consigne, 90);
  r.limite = null; assert.match(r.appuyer(v, 0), /inconnue/); assert.ok(r.actif); assert.equal(r.consigne, 90);
  const neuf = banc("voiture", "coupe", 100); neuf.r.limite = 110; { const dit = neuf.r.appuyer(neuf.v, 0); assert.match(dit, /Régulateur : (99|100|101) km/, `rien en mémoire : ${dit}`); }; assert.ok(neuf.r.actif); assert.match(neuf.r.appuyer(neuf.v, 0), /110/);
  const zone = banc("moto", "triple", 60); zone.r.limite = 30; zone.r.appuyer(zone.v, 0); assert.match(zone.r.appuyer(zone.v, 0), /à partir de 40/);
});
