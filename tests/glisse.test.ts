/** Glisse sans aucune aide électronique, au niveau Réaliste : elle se provoque, se tient avec des corrections ordinaires, et ne finit en tête-à-queue que si l'on insiste. Mêmes règles pour toutes les propulsions. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { NIVEAUX } from "../src/physique/aides.ts";
import { COMMANDES_NEUTRES } from "../src/physique/vehicule.ts";
import { Voiture } from "../src/physique/voiture.ts";
import { KARTS } from "../src/karts.ts";
import { voitureParId, VOITURES } from "../src/voitures.ts";

const sol = () => ({ hauteur: 0, mu: 1, roulement: 0.015 }), PROPULSIONS = VOITURES.filter((q) => q.transmission === "propulsion" && !q.kart && !q.bus && !q.secours);
/** Rond-point de 18 m. `joueur` : un quart de seconde de retard, rend le stick, contre-braque à moitié si ça va loin, lève à moitié les gaz si ça va trop loin. */
function rond(f: (typeof VOITURES)[number], plein: number, joueur: boolean) {
  const v = new Voiture(f); v.consoFacteur = 0; v.aides = { ...v.aides, ...NIVEAUX.sport.aides, origine: false, antipatinage: false, stabilite: false, boiteAuto: false }; v.tempAv = v.tempAr = 65; v.placer(0, 0, 0, sol, 11);
  let d = 0, gaz = 0.2, max = 0; const vus: number[] = [];
  for (let i = 0; i < 7000; i++) {
    const b = -v.glissade; max = Math.max(max, Math.abs(b)); if (Math.abs(b) > 1.35) return { tete: true, max: 1.57 };
    if (i % 10 === 0) { vus.push(b); const B = vus[Math.max(0, vus.length - 26)]; let s = 0.55, g = i < 1500 ? 0.25 : plein; if (joueur) { if (B > 0.16) s = 0; if (B > 0.35) s = -0.5; if (B > 0.56) g *= 0.5; } d += Math.max(-0.05, Math.min(0.05, s - d)); gaz += Math.max(-0.04, Math.min(0.04, g - gaz)); }
    v.pas({ ...COMMANDES_NEUTRES, gaz, direction: d }, sol, 0.001);
  }
  return { tete: false, max };
}

test("glisse : à mi-gaz dans un rond-point, aucune propulsion courante ne décroche", () => {
  const partis = PROPULSIONS.filter((f) => rond(f, 0.5, false).max > 0.2).map((f) => f.id); assert.ok(partis.length <= PROPULSIONS.length * 0.12, partis.join(", "));
});
test("glisse : aux trois quarts des gaz un joueur ordinaire la tient ; pied au plancher il tient encore la plupart ; celui qui insiste vers l'intérieur part en tête-à-queue", () => {
  const compte = (plein: number) => { const g = PROPULSIONS.map((f) => [f.id, rond(f, plein, true)] as const).filter(([, r]) => r.max > 0.16); return { g: g.length, perdues: g.filter(([, r]) => r.tete).map(([id]) => id) }; };
  const doux = compte(0.75), plein = compte(1), insiste = PROPULSIONS.filter((f) => rond(f, 1, false).tete).length;
  console.log(`# aux trois quarts : ${doux.g} glissent, perdues ${doux.perdues.join(", ")} ; à fond : ${plein.g} glissent, perdues ${plein.perdues.join(", ")} ; en insistant : ${insiste} tête-à-queue`);
  assert.ok(doux.perdues.length <= 5, doux.perdues.join(", ")); assert.ok(plein.g > PROPULSIONS.length * 0.6 && plein.perdues.length <= plein.g * 0.45, plein.perdues.join(", ")); assert.ok(insiste >= plein.g * 0.6, `${insiste}`);
});

/** Déjà à `a` degrés de travers à 60 km/h et l'arrière s'en va encore à 57°/s : le joueur réagit 0,2 s plus tard et rend le stick, gaz lâchés. */
function rattrapee(id: string, niveau: keyof typeof NIVEAUX, a: number) {
  const v = new Voiture(voitureParId(id)), r = (a * Math.PI) / 180; v.aides = { ...v.aides, ...NIVEAUX[niveau].aides, origine: false, antipatinage: false, stabilite: false, boiteAuto: false }; v.tempAv = v.tempAr = 65; v.placer(0, 0, 0, sol, 16.7); v.u = 16.7 * Math.cos(r); v.v = -16.7 * Math.sin(r); v.lacet = 1; let d = 0.4;
  for (let i = 0; i < 4000 && v.u > 0.5; i++) { if (i > 200) d += Math.max(-0.006, Math.min(0.006, 0 - d)); v.pas({ ...COMMANDES_NEUTRES, gaz: i < 200 ? 0.7 : 0, direction: d }, sol, 0.001); if (Math.abs(v.glissade) > 1.6) return false; }
  return Math.abs(v.glissade) < 0.6;
}
test("glisse : le point de non-retour recule avec le niveau de réalisme choisi", () => {
  for (const id of ["brise", "isar343", "muscle_v8", "kitsune", "gt3rs"]) {
    assert.ok(rattrapee(id, "arcade", 60), `${id}, Arcade à 60°`); assert.ok(rattrapee(id, "route", 50), `${id}, Accessible à 50°`); assert.ok(rattrapee(id, "sport", 40), `${id}, Réaliste à 40°`); assert.ok(!rattrapee(id, "simulation", 65), `${id}, Simulation pure à 65° : trop tard`);
  }
});
test("karts : un coup de stick à mi-course ne les met pas en travers, freiner en appui se rattrape", () => {
  for (const f of KARTS) for (const n of ["route", "sport"] as const) for (const [stick, frein, max] of [[0.5, 0, 0.05], [0.7, 0.5, 0.26], [0.7, 1, 0.4]] as const) {
    const v = new Voiture(f); v.aides = { ...v.aides, ...NIVEAUX[n].aides, origine: false, antipatinage: false, stabilite: false }; v.tempAv = v.tempAr = 60; v.placer(0, 0, 0, sol, 12.5); let d = 0, pire = 0;
    for (let i = 0; i < 3000 && v.u > 2; i++) { d = Math.min(stick, d + 0.005); v.pas({ ...COMMANDES_NEUTRES, direction: d, gaz: i < 700 || !frein ? 0.5 : 0, freinAvant: i > 700 ? frein : 0 }, sol, 0.001); pire = Math.max(pire, Math.abs(v.glissade)); }
    assert.ok(pire < max, `${f.id}, ${n}, stick ${stick}, frein ${frein} : ${(pire * 57.3).toFixed(0)}°`);
  }
});
test("inertie : toutes les voitures pivotent comme les mesures publiées, 0,75 à 1,25 m·a·b en lacet", () => {
  const L = VOITURES.filter((f) => f.masse <= 2600 && !f.secours && !f.bus).map((f) => ({ id: f.id, k: f.inertieLacet / ((f.masse + f.pilote) * f.cgArriere * (f.empattement - f.cgArriere)) })).sort((a, b) => a.k - b.k);
  assert.ok(L[0].k > 0.75 && L.at(-1)!.k < 1.25, `${L[0].id} ${L[0].k.toFixed(2)}, ${L.at(-1)!.id} ${L.at(-1)!.k.toFixed(2)}`); const m = L[L.length >> 1].k; assert.ok(m > 0.92 && m < 1.06, `médiane ${m.toFixed(2)}`);
});
test("épingle au pas : la caisse est de travers sans que rien ne glisse, et le volant répond en entier", () => {
  for (const id of ["coupe", "gti7", "muscle_v8", "sirio_v6"]) for (const n of ["route", "sport"] as const) {
    const v = new Voiture(voitureParId(id)); v.aides = { ...v.aides, ...NIVEAUX[n].aides, origine: false }; v.tempAv = v.tempAr = 65; v.placer(0, 0, 0, sol, 5.5);
    for (let i = 0; i < 2000; i++) v.pas({ ...COMMANDES_NEUTRES, direction: 1, gaz: Math.max(0, Math.min(0.5, (5.5 - v.u) * 0.5 + 0.15)) }, sol, 0.001);
    assert.ok(Math.abs(v.glissade) > 0.08 && Math.abs(v.glisseAr) < 0.1, `${id} : caisse ${v.glissade.toFixed(2)}, arrière ${v.glisseAr.toFixed(2)}`); assert.ok(v.braquage > 0.9 * v.butee, `${id}, ${n} : ${v.braquage.toFixed(2)} sur ${v.butee.toFixed(2)}`);
  }
});
test("lever le pied en grande courbe ne fait décrocher personne ; les trains arrière réputés vifs prennent de l'angle sans partir", () => {
  for (const id of ["brise", "gt3rs", "gti7", "muscle_v8", "eclair_sr", "eclair_r2", "monolithe", "heritage", "s16", "griffe19"]) for (const [part, max] of [[0.7, 0.09], [0.85, 0.4]]) {
    const v = new Voiture(voitureParId(id)), u = 25; v.aides = { ...v.aides, ...NIVEAUX.sport.aides, origine: false, antipatinage: false, stabilite: false, boiteAuto: true }; v.tempAv = v.tempAr = 65; v.placer(0, 0, 0, sol, u); let d = 0, pire = 0;
    for (let i = 0; i < 6500; i++) { if (i < 4500) d = Math.max(0, Math.min(1, d + (part * v.fiche.pneuAvant.mu * 9.81 * Math.min(1, i / 1500) - v.lacet * v.u) * 0.00015)); else pire = Math.max(pire, Math.abs(v.glisseAr)); v.pas({ ...COMMANDES_NEUTRES, direction: d, gaz: i < 4500 ? Math.max(0, Math.min(0.8, 0.25 + (u - v.u) * 0.3)) : 0 }, sol, 0.001); }
    assert.ok(pire < max, `${id} à ${part * 100} % : ${(pire * 57.3).toFixed(0)}°`);
  }
});
test("gaz tenus, coup de stick à fond à toute allure : une traction élargit, elle ne part pas en tête-à-queue", () => {
  for (const id of ["gti7", "s16", "minato", "tarn7_10a", "tarn7_20sw", "tribu"]) for (const kmh of [90, 130]) for (const gaz of [0.2, 0.5]) {
    const v = new Voiture(voitureParId(id)); v.aides = { ...v.aides, ...NIVEAUX.sport.aides, origine: false, antipatinage: false, stabilite: false, boiteAuto: true }; v.tempAv = v.tempAr = 40; v.placer(0, 0, 0, sol, kmh / 3.6); let d = 0, pire = 0;
    for (let i = 0; i < 3000; i++) { if (i > 500) d = Math.min(1, d + 0.0067); v.pas({ ...COMMANDES_NEUTRES, direction: d, gaz }, sol, 0.001); pire = Math.max(pire, Math.abs(v.glisseAr)); }
    assert.ok(pire < 0.45, `${id} à ${kmh} km/h, gaz ${gaz} : ${(pire * 57.3).toFixed(0)}°`);
  }
});
test("à l'image, les roues avant suivent le stick en glisse, droites s'il est au milieu ; sans glisse, on voit leur angle réel", () => {
  for (const id of ["brise_rf", "isar343", "gt3rs", "muscle_v8"]) for (const n of ["arcade", "route", "sport", "simulation"] as const) for (const stick of [0, 0.2, 0.5, 0.9]) for (const sens of [1, -1]) {
    const v = new Voiture(voitureParId(id)); v.aides = { ...v.aides, ...NIVEAUX[n].aides, origine: false, antipatinage: false, stabilite: false, boiteAuto: true, embrayageAuto: true }; v.tempAv = v.tempAr = 65; v.placer(0, 0, 0, sol, 16); let oppose = 0, saut = 0, avant = 0;
    for (let i = 0; i < 3500; i++) {
      if (i === 1000) { v.v = -sens * 7; v.lacet = sens * 0.8; } v.pas({ ...COMMANDES_NEUTRES, direction: sens * stick, gaz: 0.5 }, sol, 0.001);
      if (i === 990 && Math.abs(v.glisseAr) < 0.04) assert.ok(Math.abs(v.braquageVu - v.braquage) < 0.01, `${id} ${n} : image fausse sans glisse`); if (i > 1250 && v.u > 5) { oppose = Math.min(oppose, sens * v.braquageVu); if (!stick && Math.abs(v.glisseAr) > 0.12) assert.ok(Math.abs(v.braquageVu) < 0.05, `${id} ${n} : stick au milieu, roues à ${(v.braquageVu * 57.3).toFixed(0)}°`); } if (i > 0) saut = Math.max(saut, Math.abs(v.braquageVu - avant)); avant = v.braquageVu;
    }
    assert.ok(oppose > -0.03, `${id}, ${n}, stick ${stick} : roues à ${(oppose * 57.3).toFixed(0)}° du mauvais côté`); assert.ok(saut < 0.012, `${id} ${n} : l'image saute de ${saut.toFixed(3)} rad`);
  }
});
