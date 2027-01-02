// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Lignes d'échappement des motos : montage, retour à la ligne de série, devis, voix et sorties dessinées. */
import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { type FicheSonore, profilPourVehicule } from "../src/audio/moteurDsp.ts";
import { LIGNES, LIGNES_POUR, monterLigne } from "../src/echappements.ts";
import { appliquerPreparationMoto, GestionnaireGarage, lirePreparation } from "../src/garage.ts";
import { ModeleMoto } from "../src/modeleMoto.ts";
import { Forge, type P3 } from "../src/motoFormes.ts";
import { MOTOS } from "../src/motos.ts";
import { silencieuxLigne } from "../src/motoSilencieux.ts";
import { accepterProjet, apercu, choixDe, choixOrigine, lignesProjet, nomLigne } from "../src/projetAtelier.ts";

const stock = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
const moto = (id: string) => MOTOS.find((m) => m.id === id)!, o = { fiche: null, tarifPneus: 1, teinte: () => "" };
const pointe = (f: { couple: readonly (readonly [number, number])[] }) => Math.max(...f.couple.map(([t, n]) => (t * n) / 7023.5));

test("échappement : la Mésange 2018 sort tout en noir avec sa ligne, et retrouve sa ligne de série exacte", () => {
  const f = moto("mesange_mt18"), s = monterLigne(f, "serie");
  assert.equal(f.echappement, "skarabec");
  for (const c of [f.visuel.couleur, f.visuel.accent, f.visuel.jantes]) assert.ok(Math.max((c >> 16) & 255, (c >> 8) & 255, c & 255) < 40, "noire de partout");
  assert.equal(s.echappement, undefined); assert.equal(s.masse, 182); assert.ok(Math.abs(pointe(s) - 74.8) < 0.3);
  assert.deepEqual(monterLigne(s, "skarabec").couple, f.couple); assert.equal(monterLigne(s, "skarabec").masse, f.masse);
});

test("échappement : petits effets, et aucune ligne inconnue ne casse une sauvegarde", () => {
  for (const [id, l] of Object.entries(LIGNES)) { assert.ok(l.masse <= 0 && l.masse >= -6, id); assert.ok(l.gain >= 0 && l.gain <= 0.03, id); }
  for (const [id, l] of Object.entries(LIGNES_POUR)) { const f = moto(id); assert.ok(f && !f.electrique && l.length, id); }
  const p = lirePreparation({ pieces: {}, echappement: "futur", echappementsAchetes: ["futur"] }), f = moto("mesange_mt18");
  assert.equal(p.echappement as string, "futur", "gardée pour la version qui la connaît"); assert.equal(appliquerPreparationMoto(f, p).echappement, "skarabec");
});

test("échappement : payée une fois au devis, puis démontée et remontée sans frais", () => {
  const [id, l] = Object.entries(LIGNES_POUR).flatMap(([id, l]) => l.filter((x) => x !== moto(id).echappement).map((x) => [id, x] as const))[0] ?? ["mesange_mt18", "skarabec"] as const;
  const g = new GestionnaireGarage(stock()); g.nouvellePartie(9000); const avant = g.credits, livree = moto(id).echappement === l;
  const poser = (x: typeof l | "serie" | null) => { const c = choixDe(g.preparation("moto", id)); c.echappement = x; const d = lignesProjet(g, "moto", id, c, o), p = d.reduce((s, q) => s + q.prix, 0); assert.ok(accepterProjet(g, d).ok); return p; };
  assert.equal(poser(l) > 0, !livree); const reste = g.credits; if (!livree) assert.ok(reste < avant);
  assert.equal(poser("serie"), 0); assert.equal(appliquerPreparationMoto(moto(id), g.preparation("moto", id)).echappement, undefined);
  assert.equal(poser(l), 0); assert.equal(g.credits, reste);
  const c = choixOrigine(choixDe(g.preparation("moto", id))); assert.equal(apercu(g.preparation("moto", id), c).echappement, undefined);
  assert.ok(!g.reglerEchappement("mono125", "skarabec").ok); assert.match(nomLigne("mesange_mt18", null), /Skarabec/); assert.equal(nomLigne("mono125", null), "Ligne de série");
});

test("échappement : voix d'origine plus pleine et plus présente, sans souffle ni éclat de plus, flammes au bout des tubes", () => {
  for (const id of Object.keys(LIGNES_POUR)) {
    const s = monterLigne(moto(id), "serie"), f = monterLigne(s, LIGNES_POUR[id][0]), voix = (x: typeof f) => profilPourVehicule(x.id, x.typeSon, "moto", x as unknown as FicheSonore), a = voix(s), b = voix(f);
    assert.ok(b.gain > a.gain && b.bodyDb > a.bodyDb && b.freqPot < a.freqPot, id); assert.ok(b.souffle <= a.souffle && (b.metal ?? 0) === (a.metal ?? 0) && (b.grain ?? 0) === (a.grain ?? 0), id);
    for (const l of LIGNES_POUR[id]) { const m = new ModeleMoto(monterLigne(s, l)); m.dispose(); }
  }
});

test("échappement : chaque forme tient à la place du silencieux de série, sorties au bout, sans point perdu", () => {
  const a: P3 = [0.1, 0.22, 0.17], b: P3 = [0.17, 0.33, 0.48], axe = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), l = axe.length(), u = axe.clone().normalize();
  for (const [id, sorties] of [["skarabec", 2], ["frecciani", 1], ["kazemura", 1], ["corsanera", 2]] as const) {
    const F = new Forge(); silencieuxLigne(F, id, a, b, 0.045, 0.06); assert.equal(F.bouches.length, sorties, id);
    for (const q of F.bouches) assert.ok(new THREE.Vector3(q.x, q.y, q.z).distanceTo(new THREE.Vector3(...b)) < 0.065, `${id} : sortie loin du bout`);
    const P = F.geometrie().getAttribute("position"), v = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).sub(new THREE.Vector3(...a)); const t = v.dot(u), r = v.addScaledVector(u, -t).length(); assert.ok(t > -0.06 && t < l + 0.04 && r < 0.13, `${id} : point à ${t.toFixed(2)} m, ${r.toFixed(2)} m de l'axe`); }
    assert.ok(F.triangles < 4000, `${id} : ${F.triangles} triangles`);
  }
  assert.deepEqual(Object.keys(LIGNES).sort(), ["corsanera", "frecciani", "kazemura", "skarabec"]);
});
