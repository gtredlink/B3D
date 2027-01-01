// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Départ canon : qui l'a, quand il s'arme, ce qu'il gagne, et ce qu'il ne doit pas déranger. */
import assert from "node:assert/strict";
import test from "node:test";
import { motoParId, MOTOS } from "../src/motos.ts";
import { APPUI_CANON, DepartCanon } from "../src/physique/departCanon.ts";
import { departCanonDe } from "../src/physique/equipements.ts";
import { Moto } from "../src/physique/moto.ts";
import { Stationnement } from "../src/physique/stationnement.ts";
import { COMMANDES_NEUTRES, type Commandes, type Sol } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { voitureParId, VOITURES } from "../src/voitures.ts";

const sol = (): Sol => ({ hauteur: 0, mu: 1, roulement: 0.015 });

type Genre = "voiture" | "moto";
function creer(genre: Genre, id: string, adherence = 1.08) {
  const v = genre === "moto" ? new Moto(motoParId(id)) : new Voiture(voitureParId(id));
  v.consoFacteur = 0; v.aides = { ...v.aides, adherence, modeBoite: "sport" }; v.placer(0, 0, 0, sol, 0); return v;
}
type V = ReturnType<typeof creer>;
/** Frein de la touche unique « freiner », à pleine course. */
const DEUX: Commandes = { ...COMMANDES_NEUTRES, gaz: 1, freinAvant: 0.92, freinArriere: 0.35 }, GAZ: Commandes = { ...COMMANDES_NEUTRES, gaz: 1 };
const tenir = (v: V, cmd: Commandes, s: number) => { for (let i = 0; i < s * 1000; i++) v.pas(cmd, sol); };
function cent(v: V) { for (let i = 1; i < 15000; i++) { v.pas(GAZ, sol); assert.ok(!v.chute, v.fiche.id); if (v.u > 100 / 3.6) return i / 1000; } return 99; }
const EQUIPES = ([["voiture", VOITURES], ["moto", MOTOS]] as const).flatMap(([g, l]) => l.filter((f) => departCanonDe(g, f.id)).map((f) => [g, f.id] as const));

test("jamais plus lent qu'un départ gaz à fond, et immobile tant que le frein tient : tout le parc équipé", () => {
  assert.ok(EQUIPES.length >= 60);
  for (const [g, id] of EQUIPES) {
    const normal = cent(creer(g, id)), v = creer(g, id);
    tenir(v, DEUX, 1.5);
    assert.ok(v.canon.arme, `${id} : pas armé`); assert.ok(Math.hypot(v.x, v.z) < 0.05, `${id} : avance frein tenu`);
    const canon = cent(v), gain = normal - canon;
    assert.ok(gain >= -0.005 && gain < 0.45, `${id} : ${normal} s au pied, ${canon} s en départ canon`);
  }
});

test("jamais plus lent non plus avec les pneus du niveau Réaliste", () => {
  for (const [g, id] of EQUIPES.filter((_, i) => i % 5 === 0)) {
    const normal = cent(creer(g, id, 1.296)), v = creer(g, id, 1.296); tenir(v, DEUX, 1.5);
    assert.ok(cent(v) <= normal + 0.005, id);
  }
});

test("jamais plus lent non plus sur sol glissant : l'embrayage se règle sur ce que passe la roue", () => {
  const glissant = (): Sol => ({ hauteur: 0, mu: 0.65, roulement: 0.015 });
  for (const [g, id] of [["voiture", "gt3rs"], ["voiture", "gti7"], ["voiture", "altair"], ["moto", "aspic"], ["moto", "loup1290"]] as const) {
    const [normal, canon] = [false, true].map((arme) => { const v = creer(g, id); if (arme) for (let i = 0; i < 1000; i++) v.pas(DEUX, glissant); let i = 0; while (v.u < 100 / 3.6 && i++ < 15000) v.pas(GAZ, glissant); return i; });
    assert.ok(canon <= normal, `${id} : ${normal} ms au pied, ${canon} ms`);
  }
});

test("pas plus rapide que les relevés de plus de 3 %", () => {
  // 0 à 100 km/h de référence (s), les mêmes que dans performances.test.ts, pneus réels.
  for (const [id, mieux] of [["gti7", 6.4], ["gti7_230", 6.4], ["tarn7_xa", 4.6], ["tarn7_xsw", 4.8]] as const) {
    const v = creer("voiture", id); tenir(v, DEUX, 1.5); const t = cent(v);
    assert.ok(t > mieux * 0.97, `${id} : ${t} s, ${mieux} s en vrai`);
  }
});

test("régime tenu sans danser, turbo en pression", () => {
  const v = creer("voiture", "altair") as Voiture; tenir(v, DEUX, 1.5);
  let bas = 1e9, haut = 0; for (let i = 0; i < 1000; i++) { v.pas(DEUX, sol); bas = Math.min(bas, v.tours); haut = Math.max(haut, v.tours); }
  assert.ok(haut - bas < 60 && bas > 0.5 * v.fiche.rupteur && haut < 0.7 * v.fiche.rupteur, `${bas} à ${haut}`); assert.ok(v.pressionTurbo > 0.9);
});

test("rien pour un modèle qui ne l'a pas, ni hors du mode Sport", () => {
  for (const [g, id] of [["voiture", "citadine"], ["moto", "mono500"]] as const) { const v = creer(g, id); tenir(v, DEUX, 1); assert.ok(!v.canon.tenu && !v.canon.part, id); }
  for (const g of ["voiture", "moto"] as const) for (const mode of ["eco", "route"] as const) {
    const v = creer(g, g === "moto" ? "sportive" : "gt3rs"); v.aides = { ...v.aides, modeBoite: mode }; tenir(v, DEUX, 1); assert.ok(!v.canon.tenu, mode);
  }
});

test("première engagée en manuelle, et antipatinage coupé : il s'arme aussi", () => {
  for (const id of ["gt3rs", "altair"]) {
    const v = creer("voiture", id); v.aides = { ...v.aides, boiteAuto: false, antipatinage: false, modeBoite: "route" }; v.rapport = 1; tenir(v, DEUX, 1);
    assert.ok(v.canon.arme, id); tenir(v, GAZ, 1); assert.ok(v.canon.part && v.u > 7, id);
  }
});

test("armement et désarmement", () => {
  const c = new DepartCanon(), e = { pret: true, gaz: 1, frein: 1, vitesse: 0, rapport: 1 };
  c.suivre(e, APPUI_CANON / 2); assert.ok(c.tenu && !c.arme); c.suivre(e, APPUI_CANON); assert.ok(c.arme);
  c.suivre({ ...e, gaz: 0.5 }, 0.01); assert.ok(!c.tenu, "gaz relâchés");
  c.suivre(e, 1); c.suivre({ ...e, pret: false }, 0.01); assert.ok(!c.tenu, "autre mode");
  c.suivre(e, 1); c.suivre({ ...e, frein: 0 }, 0.01); assert.ok(c.part); c.suivre({ ...e, frein: 0, gaz: 0.4 }, 0.01); assert.ok(!c.part, "gaz relâchés en route");
  c.suivre({ ...e, vitesse: 10 }, 1); assert.ok(!c.tenu, "jamais en roulant");
  const v = creer("voiture", "gt3rs"); tenir(v, DEUX, 1); tenir(v, { ...COMMANDES_NEUTRES, freinAvant: 0.15 }, 0.6); assert.ok(!v.canon.tenu && Math.abs(v.u) < 0.3);
});

test("frein de stationnement : il ne se serre pas pendant le départ, et un véhicule garé peut s'armer", () => {
  for (const [g, id] of [["voiture", "gt3rs"], ["moto", "sportive"]] as const) {
    const v = creer(g, id), s = new Stationnement(), cmd: Commandes = { ...DEUX, freinArriere: 0.9 };
    const jouer = (c: Commandes, d: number) => { for (let i = 0; i < d * 100; i++) { const r = s.suivre(v, { ...c }, 0.01); for (let k = 0; k < 10; k++) v.pas(r, sol); } };
    s.garer(v); jouer(COMMANDES_NEUTRES, 1); assert.ok(v.parking, `${id} : garé`);
    jouer({ ...cmd, gaz: 0 }, 0.1); jouer(cmd, 5); assert.ok(v.canon.arme && !v.parking, `${id} : pas armé une fois garé`);
    jouer(GAZ, 1); assert.ok(v.u > 6, id);
  }
});

test("frein d'abord, gaz ensuite : la marche arrière engagée par le frein laisse place au départ", () => {
  for (const [g, id] of [["voiture", "altair"], ["moto", "sportive"]] as const) {
    const v = creer(g, id); tenir(v, { ...DEUX, gaz: 0 }, 1); tenir(v, DEUX, 2); assert.ok(v.canon.arme, id); tenir(v, GAZ, 1); assert.ok(v.u > 6, id);
  }
});
