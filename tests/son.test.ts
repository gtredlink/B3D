// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { Enchainement } from "../src/audio/enchainement.ts";
import { CODE_WORKLET, presence, profilPourVehicule, SyntheMoteur } from "../src/audio/moteurDsp.ts";
import { filtreHabitacle, isolation } from "../src/audio/habitacle.ts";
import { voixDe, siffleTurbo, souffleTurbo, voixTurbo } from "../src/audio/voix.ts";
import { MOTOS } from "../src/motos.ts";
import { VOITURES } from "../src/voitures.ts";

const SR = 48000;

function generer(id: string, typeSon: typeof MOTOS[number]["typeSon"], genre: "moto" | "voiture", rpm: number, charge: number, rupteur: number, vitesse = 20, decel = 0, n = 4800) {
  const s = new SyntheMoteur(SR, profilPourVehicule(id, typeSon, genre, [...MOTOS, ...VOITURES].find((f) => f.id === id && f.typeSon === typeSon)));
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) buf[i] = s.echantillon(rpm, charge, rupteur, vitesse, decel);
  return buf;
}

function rms(buf: Float32Array): number {
  let acc = 0;
  for (let i = 0; i < buf.length; i++) acc += buf[i] * buf[i];
  return Math.sqrt(acc / buf.length);
}

function moyenne(buf: Float32Array): number {
  let acc = 0;
  for (let i = 0; i < buf.length; i++) acc += buf[i];
  return acc / buf.length;
}

function passagesZero(buf: Float32Array): number {
  let z = 0;
  for (let i = 1; i < buf.length; i++) if ((buf[i - 1] < 0) !== (buf[i] < 0)) z++;
  return z;
}

/** Énergie spectrale dans une bande [fMin, fMax] Hz via DFT directe sur fenêtre de Hann. */
function energieBande(buf: Float32Array, sr: number, fMin: number, fMax: number, pasHz = 5): number {
  const N = buf.length;
  let energie = 0;
  for (let f = fMin; f <= fMax; f += pasHz) {
    let re = 0, im = 0;
    const w = (2 * Math.PI * f) / sr;
    for (let n = 0; n < N; n++) {
      const win = 0.5 * (1 - Math.cos((2 * Math.PI * n) / (N - 1)));
      const x = buf[n] * win;
      re += x * Math.cos(w * n);
      im -= x * Math.sin(w * n);
    }
    energie += (re * re + im * im) / (N * N);
  }
  return energie;
}

test("DSP moteur : tous les véhicules produisent un signal fini, borné et sans offset DC", () => {
  const tous = [
    ...MOTOS.map((m) => ({ f: m, genre: "moto" as const })),
    ...VOITURES.map((v) => ({ f: v, genre: "voiture" as const })),
  ];
  for (const { f, genre } of tous) {
    for (const [rpm, ch, vit, dec] of [
      [0, 0, 0, 0],
      [f.ralenti, 0.05, 0, 0],
      [f.rupteur * 0.55, 0.9, 25, 0],
      [f.rupteur, 1, 50, 0],
      [f.rupteur * 0.65, 0, 30, 1.0],
    ]) {
      const buf = generer(f.id, f.typeSon, genre, rpm, ch, f.rupteur, vit, dec, 6000);
      for (let i = 0; i < buf.length; i++) {
        assert.ok(Number.isFinite(buf[i]) && Math.abs(buf[i]) <= 1.05, `${f.nom} hors bornes : ${buf[i]}`);
      }
      const dc = Math.abs(moyenne(buf));
      assert.ok(dc < 0.02, `${f.nom} offset DC trop élevé à ${rpm} tr/min : ${dc.toFixed(4)}`);
    }
  }
});

test("DSP Mono 500 : ralenti rond et grave (50-150 Hz >> >1200 Hz) avec vraies pulsations « poum poum »", () => {
  const s = new SyntheMoteur(SR, profilPourVehicule("mono500", "mono", "moto"));
  for (let i = 0; i < 8000; i++) s.echantillon(980, 0.12, 6400, 0, 0);
  const buf = new Float32Array(24000);
  for (let i = 0; i < buf.length; i++) buf[i] = s.echantillon(980, 0.12, 6400, 0, 0);

  const eBas = energieBande(buf, SR, 50, 150, 4);
  const eHaut = energieBande(buf, SR, 1200, 4000, 40);
  assert.ok(eBas > eHaut * 4, `mono500 pas assez grave : eBas=${eBas.toExponential(2)} vs eHaut=${eHaut.toExponential(2)}`);

  const trame = 800;
  let minRms = Infinity, maxRms = 0;
  for (let i = 0; i + trame <= buf.length; i += trame) {
    const val = rms(buf.subarray(i, i + trame));
    if (val < minRms) minRms = val;
    if (val > maxRms) maxRms = val;
  }
  assert.ok(maxRms > minRms * 4, `modulation faible sur Mono 500 : max=${maxRms.toFixed(3)} vs min=${minRms.toFixed(3)}`);
});

test("DSP moteur : caractères acoustiques distincts (500 vs 125, Scrambler 900 270°, V-Twin 315°, Flat-6, V8, V10, électrique, rupteur)", () => {
  const p500 = profilPourVehicule("mono500", "mono", "moto");
  const p125 = profilPourVehicule("mono125", "mono", "moto");
  assert.ok(p500.bodyHz < p125.bodyHz && p500.freqPot < p125.freqPot && p500.decay < p125.decay);
  const b500 = generer("mono500", "mono", "moto", 3500, 0.8, 6400, 18, 0, 12000);
  const b125 = generer("mono125", "mono", "moto", 6500, 0.8, 9800, 18, 0, 12000);
  assert.ok(passagesZero(b500) < passagesZero(b125), `z500=${passagesZero(b500)} vs z125=${passagesZero(b125)}`);

  // Scrambler 900 : twin 270° plus profond et plus riche en pétarades que le roadster 750
  const pScram = profilPourVehicule("trail", "twin", "moto");
  const pRoad = profilPourVehicule("roadster", "twin", "moto");
  assert.deepEqual(pScram.angles, [0, 270]);
  assert.ok(pScram.freqPot < pRoad.freqPot && pScram.bodyDb > pRoad.bodyDb && pScram.pop > pRoad.pop);

  assert.deepEqual(profilPourVehicule("custom", "vtwin", "moto").angles, [0, 315]);
  assert.deepEqual(profilPourVehicule("roadster", "twin", "moto").angles, [0, 270]);
  assert.equal(profilPourVehicule("sportive", "i4", "moto").angles.length, 4);
  assert.deepEqual(profilPourVehicule("panigale_v4", "v4", "moto").angles, [0, 90, 290, 380]);
  assert.deepEqual(profilPourVehicule("r1_cp4", "cp4", "moto").angles, [0, 270, 450, 540]);
  const b600 = generer("supersport600", "i4", "moto", 15600, 1, 16200, 55, 0, 12000);
  const b1000 = generer("sportive", "i4", "moto", 13600, 1, 14500, 55, 0, 12000);
  assert.ok(passagesZero(b600) > passagesZero(b1000), `z600=${passagesZero(b600)} vs z1000=${passagesZero(b1000)}`);
  assert.equal(profilPourVehicule("gt3rs", "flat6", "voiture").angles.length, 6);
  assert.ok(profilPourVehicule("gt3rs", "flat6", "voiture").cutoffMax > profilPourVehicule("berline_l6", "l6", "voiture").cutoffMax);
  assert.equal(profilPourVehicule("muscle", "v8", "voiture").angles.length, 8);
  assert.equal(profilPourVehicule("supercar", "v10", "voiture").angles.length, 10);

  const eStop = generer("electrique", "elec", "moto", 0, 0, 13000, 0, 0, 1000);
  const eRoll = generer("electrique", "elec", "moto", 5000, 0.8, 13000, 25, 0, 4800);
  assert.equal(rms(eStop), 0);
  assert.ok(rms(eRoll) > 0.04);

  const bMid = generer("sportive", "i4", "moto", 13000, 1, 14500, 60, 0, 16000);
  const bRup = generer("sportive", "i4", "moto", 14500, 1, 14500, 60, 0, 16000);
  assert.ok(rms(bRup) < rms(bMid) * 0.9, `rupteur rms=${rms(bRup).toFixed(3)} vs mid=${rms(bMid).toFixed(3)}`);
});

test("voix : le nombre d'allumages suit l'architecture annoncée, et aucun véhicule n'a la voix d'un autre", async () => {
  const { voixDe } = await import("../src/audio/voix.ts");
  const tous = [...MOTOS.map((f) => ({ f, genre: "moto" as const })), ...VOITURES.map((f) => ({ f, genre: "voiture" as const }))];
  const traits = tous.map(({ f, genre }) => {
    const v = voixDe(f.architecture, genre), p = profilPourVehicule(f.id, f.typeSon, genre, f);
    assert.equal(p.angles.length, v.cylindres * (/2 temps/i.test(f.architecture) ? 2 : 1), `${f.nom} (${f.architecture}) : ${p.angles.length} allumages`);
    assert.equal(Boolean(p.electrique), v.type === "elec", f.nom);
    if (/diesel/i.test(f.architecture)) assert.equal(p.pop, 0, `${f.nom} : un diesel ne pétarade pas`);
    if ("turbo" in f && f.turbo) assert.match(f.architecture, /turbo/i, f.nom);
    return { nom: `${genre} ${f.nom}`, famille: "famille" in f ? f.famille?.nom : undefined, cle: `${genre}${p.angles.join()}${Boolean(p.electrique)}`, x: p.electrique ? [p.elecFreq!] : [p.freqDebut, p.freqPot, p.decay, p.barkHz, p.cutoffMax] };
  });
  for (let i = 0; i < traits.length; i++) for (let k = 0; k < i; k++) {
    const a = traits[i], b = traits[k];
    if (a.cle !== b.cle || (a.famille && a.famille === b.famille)) continue; // même moteur, autre boîte ou autre caisse
    if (a.x.length === 1) continue; // deux électriques de puissance voisine sifflent presque pareil, en vrai aussi : leur note suit la puissance
    const ecart = Math.max(...a.x.map((v, n) => Math.abs(Math.log(v / b.x[n]))));
    assert.ok(ecart > 0.025, `${a.nom} et ${b.nom} : même voix (${(ecart * 100).toFixed(1)} %)`);
  }
});

test("bruits de choc : coup franc, énergie grave, aucune note tenue (plus de clochettes)", async () => {
  const { synthetiserImpact } = await import("../src/audio/impact.ts");
  const sr = 24000;
  // Ce que rend un haut-parleur de téléphone (au-dessus de 300 Hz) : tous les styles et forces.
  for (const style of ["choc", "sol", "poteau", "plastique", "eraflure"] as const) for (const force of [0, 1, 2] as const) for (const graine of [1, 2, 3]) {
    const faire = () => synthetiserImpact(sr, force, graine + force * 10, style); let ms = Infinity, x = faire();
    for (let i = 0; i < 3 && ms > 200; i++) { const t0 = performance.now(); x = faire(); ms = Math.min(ms, performance.now() - t0); }
    assert.ok(x.every(Number.isFinite) && ms < 400, `${style} force ${force} : ${ms.toFixed(0)} ms`);
    const energie = (a: number, b: number) => { let e = 0; for (let i = Math.floor(a * sr); i < Math.min(x.length, b * sr); i++) e += x[i] * x[i]; return e; };
    assert.ok(energie(0, 0.14) > energie(0.14, 9), `${style} force ${force} : l'essentiel de l'énergie est dans le coup`);
    const N = 4096, bandes: [number, number][] = [];
    for (let f = 300; f < 11000; f += 12) { let a = 0, b = 0; for (let i = 0; i < N && i < x.length; i++) { const w = (2 * Math.PI * f * i) / sr; a += x[i] * Math.cos(w); b += x[i] * Math.sin(w); } bandes.push([f, a * a + b * b]); }
    const total = bandes.reduce((s, [, e]) => s + e, 0), aigu = bandes.reduce((s, [f, e]) => s + (f > 3500 ? e : 0), 0) / total;
    assert.ok(aigu < 0.03, `${style} force ${force} : ${(aigu * 100).toFixed(1)} % d'aigu`);
    assert.ok(Math.max(...bandes.map(([, e]) => e)) / total < 0.1, `${style} force ${force} : une note domine`);
    assert.ok(energie(0.02, 9) > energie(0, 0.02) * 0.8, `${style} force ${force} : un clic, pas un choc`);
  }
});

test("voix : extraction de cylindrée et calage V-Twin 90° cohérents", async () => {
  const { voixDe } = await import("../src/audio/voix.ts");
  for (const m of MOTOS) {
    const v = voixDe(m.architecture, "moto");
    assert.ok(v.cylindree <= 2500, `${m.id} : cylindrée absurde ${v.cylindree} cm³ (${m.architecture})`);
  }
  assert.equal(voixDe("V4 1 103 cm³ · Desmo", "moto").cylindree, 1103);
  assert.equal(voixDe("Twin CP2 689 cm³", "moto").cylindree, 689);
  assert.equal(voixDe("V4 1 158 cm³", "moto").cylindree, 1158);
  assert.equal(voixDe("Flat-6 1 833 cm³", "moto").cylindree, 1833);
  assert.equal(voixDe("4 cyl 998 compresseur", "moto").cylindree, 998);
  assert.equal(voixDe("4 cyl 998 compresseur", "moto").compresseur, true);
  assert.equal(voixDe("4 cyl 998 compresseur", "moto").suralimente, false);
  assert.equal(voixDe("Twin parallèle 900", "moto").cylindree, 900);
  assert.equal(voixDe("4 cyl Crossplane 998", "moto").cylindree, 998);
  assert.equal(voixDe("V-Twin 90° 1 012 cm³", "moto").type, "ltwin");
});

test("DSP gros monos : les coups restent détachés à allure de route", () => {
  for (const id of ["mono500", "alouette350", "butor500"]) {
    const s = new SyntheMoteur(SR, profilPourVehicule(id, "mono", "moto")), niveaux: number[] = [], trame = 400;
    for (let i = 0; i < 12000; i++) s.echantillon(2500, 0.6, 6400, 15, 0);
    for (let k = 0; k < 100; k++) niveaux.push(rms(Float32Array.from({ length: trame }, () => s.echantillon(2500, 0.6, 6400, 15, 0))));
    niveaux.sort((a, b) => a - b);
    assert.ok(niveaux[90] > niveaux[10] * 3, `${id} : coups fondus (${niveaux[90].toFixed(3)} / ${niveaux[10].toFixed(3)})`);
  }
});

test("DSP deux temps : voix reconnue, un allumage par tour, entrée franche dans la plage de puissance, timbre plus aigu qu'un 4 temps", () => {
  assert.equal(voixDe("Mono 2 temps 125 cm³", "moto").type, "mono2t");
  assert.equal(voixDe("Mono 2 temps 125 cm³", "moto").cylindree, 125);
  assert.equal(voixDe("V-twin 90° 2 temps 249 cm³", "moto").type, "vtwin2t");
  assert.equal(voixDe("V-twin 90° 2 temps 249 cm³", "moto").cylindree, 249);
  for (const [type, architecture] of [["mono2t", "Mono 2 temps 125 cm³"], ["vtwin2t", "V-twin 90° 2 temps 249 cm³"]] as const) {
    const rupteur = 11500, profil = profilPourVehicule(`essai_${type}`, type, "moto", { architecture, categorie: "125", rupteur });
    const jouer = (rpm: number, charge: number, decel = 0) => {
      const s = new SyntheMoteur(SR, profil);
      for (let i = 0; i < 6000; i++) s.echantillon(rpm, charge, rupteur, 20, decel);
      return Float32Array.from({ length: 24000 }, () => s.echantillon(rpm, charge, rupteur, 20, decel));
    };
    assert.deepEqual(profil.angles.filter((a) => a >= 360).map((a) => a - 360), profil.angles.filter((a) => a < 360));
    assert.equal(profil.pop, 0);
    const ralenti = jouer(1400, 0.05), creux = jouer(rupteur * 0.5, 1), plein = jouer(rupteur * 0.76, 1), lache = jouer(rupteur * 0.7, 0, 1);
    for (const b of [ralenti, creux, plein, lache]) {
      assert.ok(b.every((x) => Number.isFinite(x) && Math.abs(x) <= 1));
      assert.ok(Math.abs(moyenne(b)) < 0.02);
      assert.ok(rms(b) > 0.04, `${type} : voix trop faible (${rms(b).toFixed(3)})`);
    }
    assert.ok(rms(plein) > rms(creux) * 1.7, `${type} : pas de plage de puissance (${rms(creux).toFixed(2)} → ${rms(plein).toFixed(2)})`);
    const mono = generer("mono125", "mono", "moto", 7000, 1, 9800, 20, 0, 24000);
    // Part de l'énergie au-dessus de 600 Hz : le chant du deux-temps est plus haut que celui d'un quatre-temps de même taille.
    const aigu = (b: Float32Array) => { const x = b.subarray(0, 4800); return energieBande(x, SR, 600, 4000, 8) / energieBande(x, SR, 60, 4000, 8); };
    assert.ok(aigu(plein) > aigu(mono) * 1.3, `${type} : timbre trop proche d'un 4 temps (${aigu(plein).toFixed(2)} contre ${aigu(mono).toFixed(2)})`);
    // Pas de sifflement : l'essentiel reste sous 4 kHz.
    const sub = plein.subarray(0, 4800);
    assert.ok(energieBande(sub, SR, 100, 4000, 40) > energieBande(sub, SR, 4000, 10000, 60) * 8);
  }
});

test("DSP moteur : le processeur audio joue exactement la même chose que la classe testée", () => {
  let Processeur: any;
  new Function("AudioWorkletProcessor", "sampleRate", "registerProcessor", CODE_WORKLET)(class { port = {} as any; }, SR, (nom: string, c: unknown) => { if (nom === "b3d-moteur") Processeur = c; });
  for (const [id, type, rpm] of [["mono500", "mono", 1500], ["essai", "mono2t", 8200], ["essai", "vtwin2t", 1500], ["muscle_v8", "v8", 2500], ["custom", "vtwin", 820]] as const) {
    const profil = profilPourVehicule(id, type, "moto"), s = new SyntheMoteur(SR, profil), w = new Processeur(), out = new Float32Array(9600);
    w.port.onmessage({ data: { type: "profil", profil } });
    w.rpm = w.targetRpm = rpm; w.charge = w.targetCharge = 0.7; w.rupteur = 11000; w.vitesse = w.targetVitesse = 20;
    w.process([], [[out]]);
    for (let i = 0; i < out.length; i++) assert.ok(Math.abs(out[i] - s.echantillon(rpm, 0.7, 11000, 20, 0)) < 1e-3, `${id}/${type} diverge à l'échantillon ${i}`);
  }
  const f = VOITURES.find((v) => v.id === "cantata")!, p = profilPourVehicule("cantata", f.typeSon, "voiture", f);
  const sc = new SyntheMoteur(SR, p), wc = new Processeur(), outC = new Float32Array(9600);
  wc.port.onmessage({ data: { type: "profil", profil: p } });
  wc.rpm = wc.targetRpm = 5500; wc.charge = wc.targetCharge = 0.85; wc.rupteur = f.rupteur; wc.vitesse = wc.targetVitesse = 30;
  wc.process([], [[outC]]);
  for (let i = 0; i < outC.length; i++) assert.ok(Math.abs(outC[i] - sc.echantillon(5500, 0.85, f.rupteur, 30, 0)) < 1e-3, `cantata diverge à l'échantillon ${i}`);
});

test("trois cylindres de grande série : sourds, sans éclat métallique ni râpe de sportive", () => {
  for (const id of ["belvedere", "tarn7_10", "tarn7_10a", "mirabelle", "codru", "luciole", "pastille"]) {
    const f = VOITURES.find((v) => v.id === id)!, p = profilPourVehicule(id, f.typeSon, "voiture", f);
    assert.ok((p.metal ?? 0) <= 0.2 && (p.grain ?? 0) <= 0.2 && p.pop === 0 && p.cutoffMax <= 900 && p.gain <= 0.55, `${id} : voix trop sportive`);
  }
});

test("DSP cantata : V12 à 60°, ordre 6 en tête sous les ordres 9 et 12, ordres 4,5 et 7,5 des collecteurs en simple grain, sans raie étroite forte > 1 500 Hz", () => {
  const f = VOITURES.find((v) => v.id === "cantata")!, p = profilPourVehicule("cantata", f.typeSon, "voiture", f);
  assert.deepEqual(p.angles, Array.from({ length: 12 }, (_, i) => i * 60));
  assert.ok((p.carbus ?? 0) > 0, "admission carburateurs active");
  const sr = 44100;
  const pic = (c: number[], fn: number, q: number, db: number) => { const A = 10 ** (db / 40), w = (2 * Math.PI * fn) / sr, a = Math.sin(w) / (2 * q), k = -2 * Math.cos(w), n = 1 + a / A; c.splice(0, 5, (1 + a * A) / n, k / n, (1 - a * A) / n, k / n, (1 - a / A) / n); };
  const bas = (c: number[], fn: number, qdb: number) => { const w = (2 * Math.PI * fn) / sr, a = Math.sin(w) / (2 * 10 ** (qdb / 20)), k = Math.cos(w), n = 1 + a; c.splice(0, 5, (1 - k) / 2 / n, (1 - k) / n, (1 - k) / 2 / n, (-2 * k) / n, (1 - a) / n); };
  const etagere = (c: number[], fn: number, db: number) => { const A = 10 ** (db / 40), w = (2 * Math.PI * fn) / sr, k = Math.cos(w), a = (Math.sin(w) / 2) * Math.SQRT2, q = 2 * Math.sqrt(A) * a, n = (A + 1) + (A - 1) * k + q; c.splice(0, 5, (A * ((A + 1) - (A - 1) * k + q)) / n, (2 * A * ((A - 1) - (A + 1) * k)) / n, (A * ((A + 1) - (A - 1) * k - q)) / n, (-2 * ((A - 1) + (A + 1) * k)) / n, ((A + 1) + (A - 1) * k - q) / n); };
  const bq = (c: number[]) => { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return (x: number) => { const y = c[0] * x + c[1] * x1 + c[2] * x2 - c[3] * y1 - c[4] * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; };
  const mesurer = (rpm: number) => {
    const s = new SyntheMoteur(sr, p), cb: number[] = [], ck: number[] = [], cl: number[] = [], ca: number[] = [];
    etagere(ca, 120, 4.5); pic(cb, p.bodyHz, 1.6, p.bodyDb); pic(ck, p.barkHz, 1.9, p.barkDb);
    const r = Math.min(1.1, rpm / f.rupteur);
    bas(cl, Math.min(6500, Math.max(280, p.cutoffBase + (p.cutoffMax - p.cutoffBase) * (0.28 * r + 0.72 * (0.45 + 0.55 * r)))), 1.1);
    const fb = bq(cb), fk = bq(ck), fl = bq(cl), fa = bq(ca);
    const sortie = () => fa(Math.tanh(fl(fk(fb(s.echantillon(rpm, 1, f.rupteur, (rpm / f.rupteur) * 30, 0)))) * 1.15)) * 0.6;
    for (let i = 0; i < Math.floor(sr / 3); i++) sortie();
    const N = 8192, x = Float32Array.from({ length: N }, sortie);
    const mag = (fq: number) => { let re = 0, im = 0; const w = (2 * Math.PI * fq) / sr; for (let i = 0; i < N; i++) { const h = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N); re += x[i] * h * Math.cos(w * i); im -= x[i] * h * Math.sin(w * i); } return Math.hypot(re, im) / (N / 4); };
    const o3 = mag((rpm / 60) * 3), o45 = mag((rpm / 60) * 4.5), o75 = mag((rpm / 60) * 7.5), o9 = mag((rpm / 60) * 9), o6 = mag((rpm / 60) * 6), o12 = mag((rpm / 60) * 12);
    let maxH = 0; for (let fq = 1525; fq <= 6000; fq += 35) maxH = Math.max(maxH, mag(fq));
    return { rms: rms(x), o3, o45, o6, o75, o9, o12, maxH };
  };
  const niveaux: number[] = [];
  for (const rpm of [3500, 4500, 5500, 6500, 7500, 7900]) {
    const m = mesurer(rpm);
    niveaux.push(m.rms);
    const haut = m.o6, db = (v: number) => 20 * Math.log10(v / haut);
    assert.ok(m.o6 > m.o9 && db(m.o3) < -4, `cantata ${rpm} tr/min : ordre 6 en tête, ordre 3 en retrait (${db(m.o6).toFixed(1)} et ${db(m.o3).toFixed(1)} dB)`);
    for (const [n, v] of [["4,5", m.o45], ["7,5", m.o75]] as const) assert.ok(db(v) > -26 && db(v) < -7, `cantata ${rpm} tr/min : ordre ${n} à ${db(v).toFixed(1)} dB (au-dessus de −7, on entend un quatre cylindres)`);
    assert.ok(m.o12 > m.o6 * 0.1 && m.o12 < m.o6, `cantata ${rpm} tr/min : ordre 12 à ${(20 * Math.log10(m.o12 / m.o6)).toFixed(1)} dB`);
    if (rpm >= 7500) assert.ok(m.maxH < m.o6 * 0.25, `cantata ${rpm} tr/min : raie > 1 500 Hz trop forte (${(20 * Math.log10(m.maxH / m.o6)).toFixed(1)} dB)`);
  }
  assert.ok(niveaux[4] > niveaux[0] * 1.4, `cantata : la montée doit s'amplifier (${niveaux[0].toFixed(2)} → ${niveaux[4].toFixed(2)})`);
});

test("DSP V-twin 45° : au ralenti, deux coups serrés puis un vide, le premier plus fort (« po-ta-to »)", () => {
  for (const id of ["custom", "coyote", "mammouth", "hibou"]) {
    const f = MOTOS.find((m) => m.id === id)!, s = new SyntheMoteur(SR, profilPourVehicule(id, "vtwin", "moto", f)), etat = s as unknown as { phase: number };
    const coups: number[] = []; let avant = 0;
    for (let i = 0; i < SR * 2; i++) {
      s.echantillon(f.ralenti, 0.1, f.rupteur, 0, 0);
      if (avant < 315 && etat.phase >= 315 || etat.phase < avant) coups.push(i / SR);
      avant = etat.phase;
    }
    const ecarts = coups.slice(2).map((t, i) => t - coups[i + 1]), court = Math.min(...ecarts), long = Math.max(...ecarts);
    assert.ok(long / court > 1.5 && long / court < 2.6, `${id} : vide / coup double = ${(long / court).toFixed(2)}`);
    // Le régime moyen reste celui du moteur : la boiterie ne change pas la cadence.
    const cadence = (coups.length / 2 / 2) * 120;
    assert.ok(Math.abs(cadence / f.ralenti - 1) < 0.09, `${id} : ${cadence.toFixed(0)} tr/min entendus pour ${f.ralenti}`);
  }
});

test("DSP bicylindre à 270° : en pleine charge, aucune note de 4 cylindres (ordre 2) posée sur les deux coups", () => {
  // Deux explosions à 270° s'annulent à l'ordre 2 : toute énergie à cet ordre vient d'une couche ajoutée et s'entend comme un 4 cylindres.
  const sr = 24000, twins = MOTOS.filter((m) => { const p = profilPourVehicule(m.id, m.typeSon, "moto", m); return p.angles.length === 2 && p.angles[1] === 270; });
  assert.ok(twins.length >= 6 && twins.some((m) => m.id === "mesange_mt"));
  for (const f of twins) for (const part of [0.6, 0.8, 0.95]) {
    const s = new SyntheMoteur(sr, profilPourVehicule(f.id, f.typeSon, "moto", f)), rpm = f.rupteur * part, n = sr;
    for (let i = 0; i < sr / 2; i++) s.echantillon(rpm, 1, f.rupteur, 30, 0);
    const x = Array.from({ length: n }, () => s.echantillon(rpm, 1, f.rupteur, 30, 0));
    const niveau = (ordre: number) => { let e = 0; for (const d of [-0.004, 0, 0.004]) { let a = 0, b = 0; const w = ((rpm / 60) * ordre * (1 + d) * 2 * Math.PI) / sr; for (let i = 0; i < n; i++) { const h = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n); a += x[i] * h * Math.cos(w * i); b += x[i] * h * Math.sin(w * i); } e += a * a + b * b; } return Math.sqrt(e); };
    const twin = Math.max(niveau(1), niveau(1.5), niveau(2.5));
    assert.ok(niveau(2) < twin * 0.25, `${f.id} à ${Math.round(rpm)} tr/min : ordre 2 à ${((niveau(2) / twin) * 100).toFixed(0)} %`);
    assert.ok(niveau(4) < twin * 0.6, `${f.id} à ${Math.round(rpm)} tr/min : ordre 4 à ${((niveau(4) / twin) * 100).toFixed(0)} %`);
  }
});

test("DSP gros mono et gros twins : assise vibrante sous 60 Hz, au rythme des explosions ; rien sur un quatre-cylindres de moto", () => {
  const sr = 24000, sousGrave = (id: string, part: number, sans: boolean) => {
    const f = MOTOS.find((m) => m.id === id)!, p = profilPourVehicule(id, f.typeSon, "moto", f), s = new SyntheMoteur(sr, sans ? { ...p, basse: 0 } : p);
    let a = 0, b = 0, e = 0;
    for (let i = 0; i < sr * 2; i++) { const x = s.echantillon(f.rupteur * part, 0.5, f.rupteur, 20, 0); a += (x - a) * 0.0156; b += (a - b) * 0.0156; if (i > sr / 2) e += b * b; }
    return 10 * Math.log10(e);
  };
  for (const id of ["mono500", "mesange_mt", "hibou", "bonneville"]) assert.ok(sousGrave(id, 0.4, false) - sousGrave(id, 0.4, true) > 4, `${id} : pas assez de graves`);
  assert.equal(profilPourVehicule("supersport600", "i4", "moto", MOTOS.find((m) => m.id === "supersport600")).basse, undefined);
});

test("voix : le calage annoncé donne les bons intervalles d'allumage (V4 étroits, bicylindres à 180, 270 et 360°, boxers à collecteurs égaux)", async () => {
  const { voixDe } = await import("../src/audio/voix.ts"), ecarts = (a: readonly number[]) => a.map((x, i) => (i + 1 < a.length ? a[i + 1] : a[0] + 720) - x);
  assert.deepEqual(ecarts(voixDe("V4 65° 1 099 cm³", "moto").angles!), [180, 245, 180, 115]);
  assert.deepEqual(ecarts(voixDe("V4 70° 1 198 cm³", "moto").angles!), [180, 250, 180, 110]);
  assert.deepEqual(ecarts(voixDe("Twin 180° 249 cm³", "moto").angles!), [180, 540]);
  assert.deepEqual(ecarts(voixDe("Twin 360° 650 cm³", "moto").angles!), [360, 360]);
  assert.equal(voixDe("Twin 900 · 270°", "moto").angles, undefined); assert.equal(voixDe("V4 90° 1 103 cm³", "moto").angles, undefined);
  assert.equal(voixDe("V-Twin 52° 742 cm³ · 270°", "moto").type, "ltwin");
  // Ce que joue vraiment chaque véhicule : le calage écrit sur sa fiche
  for (const [genre, liste] of [["moto", MOTOS], ["voiture", VOITURES]] as const) for (const f of liste) {
    const a = voixDe(f.architecture, genre).angles; if (a) assert.deepEqual(profilPourVehicule(f.id, f.typeSon, genre, f).angles, a, f.id);
  }
  for (const id of ["coupe", "onyx"]) { const f = VOITURES.find((v) => v.id === id)!; assert.deepEqual(ecarts(profilPourVehicule(id, f.typeSon, "voiture", f).angles), [180, 180, 180, 180], id); }
});

test("voix : chaque moteur fait entendre autant d'explosions par cycle que sa fiche annonce de cylindres", () => {
  for (const f of VOITURES) { const n = /(\d+) cyl/.exec(f.architecture)?.[1]; if (n && !f.electrique) assert.equal(profilPourVehicule(f.id, f.typeSon, "voiture", f).angles.length, Number(n), `${f.id} (${f.architecture})`); }
});

test("DSP moteur : aucune raie parasite (> 9 dB) au-dessus de 1 500 Hz sur tout le parc, à trois régimes", () => {
  const sr = 24000, N = 2048, win = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1)));
  const bandes = [1260, 1587, 2000, 2520, 3175, 4000, 5040, 6350, 8000];
  class Bq {
    x1 = 0; x2 = 0; y1 = 0; y2 = 0; c = [1, 0, 0, 0, 0];
    pic(f: number, q: number, db: number) { const A = 10 ** (db / 40), w = (2 * Math.PI * f) / sr, a = Math.sin(w) / (2 * q), k = -2 * Math.cos(w), n = 1 + a / A; this.c = [(1 + a * A) / n, k / n, (1 - a * A) / n, k / n, (1 - a / A) / n]; }
    bas(f: number, qdb: number) { const w = (2 * Math.PI * f) / sr, a = Math.sin(w) / (2 * 10 ** (qdb / 20)), k = Math.cos(w), n = 1 + a; this.c = [(1 - k) / 2 / n, (1 - k) / n, (1 - k) / 2 / n, (-2 * k) / n, (1 - a) / n]; }
    etagere(f: number, db: number) { const A = 10 ** (db / 40), w = (2 * Math.PI * f) / sr, k = Math.cos(w), a = (Math.sin(w) / 2) * Math.SQRT2, q = 2 * Math.sqrt(A) * a, n = (A + 1) + (A - 1) * k + q; this.c = [A * ((A + 1) - (A - 1) * k + q) / n, 2 * A * ((A - 1) - (A + 1) * k) / n, A * ((A + 1) - (A - 1) * k - q) / n, -2 * ((A - 1) + (A + 1) * k) / n, ((A + 1) + (A - 1) * k - q) / n]; }
    p(x: number) { const [b0, b1, b2, a1, a2] = this.c, y = b0 * x + b1 * this.x1 + b2 * this.x2 - a1 * this.y1 - a2 * this.y2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y; }
  }
  function fftPow(x: Float32Array) {
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; i++) re[i] = x[i] * win[i];
    for (let i = 1, j = 0; i < N; i++) { let bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; } }
    for (let len = 2; len <= N; len <<= 1) {
      const ang = (-2 * Math.PI) / len, wr0 = Math.cos(ang), wi0 = Math.sin(ang);
      for (let i = 0; i < N; i += len) { let wr = 1, wi = 0; for (let j = 0; j < len / 2; j++) { const u = re[i + j], v = im[i + j], tr = re[i + j + len / 2] * wr - im[i + j + len / 2] * wi, ti = re[i + j + len / 2] * wi + im[i + j + len / 2] * wr; re[i + j] = u + tr; im[i + j] = v + ti; re[i + j + len / 2] = u - tr; im[i + j + len / 2] = v - ti; const nwr = wr * wr0 - wi * wi0; wi = wr * wi0 + wi * wr0; wr = nwr; } }
    }
    const p = new Float64Array(N / 2);
    for (let k = 0; k < N / 2; k++) p[k] = (re[k] * re[k] + im[k] * im[k]) / (N * N);
    return p;
  }
  const tous = [...MOTOS.map((f) => ({ f, genre: "moto" as const })), ...VOITURES.map((f) => ({ f, genre: "voiture" as const }))];
  for (const { f, genre } of tous) {
    const p = profilPourVehicule(f.id, f.typeSon, genre, f);
    if (p.electrique) continue;
    for (const r of [0.45, 0.72, 0.92]) {
      const s = new SyntheMoteur(sr, p), b = new Bq(), k = new Bq(), l = new Bq(), as = new Bq();
      as.etagere(120, 4.5); b.pic(p.bodyHz, 1.6, p.bodyDb); k.pic(p.barkHz, 1.9, p.barkDb);
      l.bas(Math.min(6500, Math.max(280, p.cutoffBase + (p.cutoffMax - p.cutoffBase) * (0.28 * r + 0.72 * (0.45 + 0.55 * r)))), 1.1);
      for (let i = 0; i < 1600; i++) as.p(Math.tanh(l.p(k.p(b.p(s.echantillon(f.rupteur * r, 1, f.rupteur, r * 30, 0)))) * 1.15));
      const x = new Float32Array(N);
      for (let i = 0; i < N; i++) x[i] = as.p(Math.tanh(l.p(k.p(b.p(s.echantillon(f.rupteur * r, 1, f.rupteur, r * 30, 0)))) * 1.15));
      const pow = fftPow(x);
      let tot = 0; for (let i = 2; i < N / 2; i++) tot += pow[i];
      const dbs = bandes.map((fc) => {
        const k1 = Math.max(1, Math.round((fc / 2 ** (1 / 6) * N) / sr)), k2 = Math.min(N / 2 - 1, Math.round((fc * 2 ** (1 / 6) * N) / sr));
        let e = 0; for (let i = k1; i <= k2; i++) e += pow[i];
        return 10 * Math.log10(e / (tot + 1e-18) + 1e-18);
      });
      for (let i = 1; i < bandes.length - 1; i++) {
        if (bandes[i] < 1500 || dbs[i] < -40) continue;
        const saut = dbs[i] - Math.max(dbs[i - 1], dbs[i + 1]);
        assert.ok(saut <= 9, `${f.id} à ${Math.round(r * 100)} % : raie ${saut.toFixed(1)} dB à ${bandes[i]} Hz`);
      }
    }
  }
});

test("DSP V6 étroit : ordre 3 dominant, distinct du V6 et du 6 en ligne, sans raie stridente au-dessus de 1 500 Hz", () => {
  const f = VOITURES.find((v) => v.id === "tarn28")!;
  assert.equal(f.typeSon, "v6etroit");
  const p = profilPourVehicule("tarn28", f.typeSon, "voiture", f);
  const pV6 = profilPourVehicule("tarn28", "v6", "voiture", f);
  const pL6 = profilPourVehicule("tarn28", "l6", "voiture", f);
  assert.equal(p.angles.length, 6);
  assert.ok(p.ordresGain[p.ordres.indexOf(3.0)] > p.ordresGain[p.ordres.indexOf(1.5)]);
  assert.ok(p.ordresGain[p.ordres.indexOf(1.5)] > pL6.ordresGain[pL6.ordres.indexOf(1.5)]);
  assert.ok(p.ordresGain[p.ordres.indexOf(3.0)] > pV6.ordresGain[pV6.ordres.indexOf(3.0)]);
  assert.ok(p.cutoffMax <= 2600);
  const s = new SyntheMoteur(SR, p);
  for (let i = 0; i < 8000; i++) s.echantillon(5200, 1, f.rupteur, 30, 0);
  const buf = new Float32Array(24000);
  for (let i = 0; i < buf.length; i++) buf[i] = s.echantillon(5200, 1, f.rupteur, 30, 0);
  const eBas = energieBande(buf, SR, 120, 600, 10);
  const eHaut = energieBande(buf, SR, 1500, 4500, 40);
  assert.ok(eBas > eHaut * 4, `v6etroit trop aigu : eBas=${eBas.toExponential(2)} vs eHaut=${eHaut.toExponential(2)}`);
  const f32 = VOITURES.find((v) => v.id === "tarn32")!;
  assert.equal(f32.typeSon, "v6etroit");
  const p32 = profilPourVehicule("tarn32", f32.typeSon, "voiture", f32);
  assert.ok(p32.bodyHz < p.bodyHz && p32.freqPot < p.freqPot, `tarn32 pas plus grave que tarn28`);
});

test("DSP six en ligne : éclat de la même famille sur isar343 et kitsune_240, sans note de quatre cylindres ni grésillement", () => {
  const SR = 44100, mesure = (id: string, part: number) => {
    const f = VOITURES.find((v) => v.id === id)!, rpm = f.rupteur * part, x = generer(id, f.typeSon, "voiture", rpm, 1, f.rupteur, 25, 0, 24000).subarray(12000), o = (k: number) => energieBande(x, SR, (k * rpm) / 60 - 6, (k * rpm) / 60 + 6, 2);
    return { eclat: energieBande(x, SR, 800, 2200, 3) / energieBande(x, SR, 60, 3000, 3), deux: o(2) / (o(3) + o(6)) };
  };
  for (const part of [0.45, 0.65, 0.88]) { const ref = mesure("isar343", part), k = mesure("kitsune_240", part); if (process.env.VOIR) console.log(part, ref, k); assert.ok(k.eclat > ref.eclat * 0.3, `à ${part} du rupteur : éclat ${k.eclat.toFixed(3)} contre ${ref.eclat.toFixed(3)}`); assert.ok(k.deux < Math.max(0.1, ref.deux * 1.5), `à ${part} : ordre 2 ${k.deux.toFixed(3)} contre ${ref.deux.toFixed(3)}`); }
  // Trop d'aigus fatigue l'oreille : isar343 grésillait à −17,8 dB au-dessus de 1 500 Hz (avis du joueur), kitsune_370 plaît vers −30 dB.
  for (const id of ["isar321", "isar343", "kitsune_240", "kitsune_370", "selkie42"]) for (const part of [0.35, 0.55, 0.75, 0.95]) {
    const f = VOITURES.find((v) => v.id === id)!, x = generer(id, f.typeSon, "voiture", f.rupteur * part, 1, f.rupteur, 25, 0, 24000).subarray(12000);
    const db = 10 * Math.log10(energieBande(x, SR, 1500, 6000, 4) / energieBande(x, SR, 60, 6000, 4)); assert.ok(db < -20, `${id} à ${part} du rupteur : aigus à ${db.toFixed(1)} dB, trop âpre`);
  }
});

test("DSP Larkmoor : V6 compresseur rauques et pleins (fleuret430/alcyon distinctes), petit 1.8 vif et maîtrisé (sylphe)", () => {
  const fEx = VOITURES.find((v) => v.id === "fleuret430")!, fEm = VOITURES.find((v) => v.id === "alcyon")!, fEl = VOITURES.find((v) => v.id === "sylphe")!;
  assert.equal(fEx.typeSon, "v6"); assert.equal(fEm.typeSon, "v6"); assert.equal(fEl.typeSon, "i4");
  const pEx = profilPourVehicule("fleuret430", fEx.typeSon, "voiture", fEx);
  const pEm = profilPourVehicule("alcyon", fEm.typeSon, "voiture", fEm);
  const pEl = profilPourVehicule("sylphe", fEl.typeSon, "voiture", fEl);
  assert.ok(pEx.barkDb > pEm.barkDb && pEx.cutoffMax > pEm.cutoffMax, "fleuret430 plus ouverte qu'alcyon");
  assert.ok(pEx.ordresGain[0] > pEx.ordresGain[1] && pEm.ordresGain[0] > pEm.ordresGain[1], "ordre 1.5 rauque dominant");
  assert.ok(pEl.metal && pEl.metal <= 1.0 && pEl.cutoffMax <= 2800, "sylphe métallique avec mesure");
});

test("DSP Ashdown V8 : bramwell_s et belgrave ont un V8 en croix distinct de sterling et muscle_v8, ordres 4/2 nourris avec 1,5/2,5", () => {
  const get = (id: string) => { const f = VOITURES.find((v) => v.id === id)!; return { f, p: profilPourVehicule(id, f.typeSon, "voiture", f) }; };
  const bs = get("bramwell_s"), bg = get("belgrave"), st = get("sterling"), mv = get("muscle_v8");
  for (const x of [bs, bg]) {
    assert.deepEqual(x.p.angles, [0, 90, 180, 270, 360, 450, 540, 630]);
    for (const o of [1.5, 2.0, 2.5, 4.0]) assert.ok(x.p.ordres.includes(o), `${x.f.id} : ordre ${o} absent`);
    assert.ok(x.p.ordresGain[x.p.ordres.indexOf(4.0)] > x.p.ordresGain[x.p.ordres.indexOf(2.0)]);
    assert.ok(x.p.ordresGain[x.p.ordres.indexOf(2.0)] > x.p.ordresGain[x.p.ordres.indexOf(1.5)]);
    assert.ok(x.p.souffle <= 0.06, `${x.f.id} : trop de souffle (${x.p.souffle})`);
    assert.ok((x.p.cames ?? 0) > 0, `${x.f.id} : grondement de ralenti actif`);
  }
  // Timbres distincts : bramwell_s plus vif/ouvert/claquant que belgrave, distincts de sterling et muscle_v8.
  assert.ok(bs.p.cutoffMax > bg.p.cutoffMax && bs.p.barkHz > bg.p.barkHz && bs.p.pop > bg.p.pop);
  assert.ok(bs.p.cames! > bg.p.cames! && (bs.p.metal ?? 0) > (bg.p.metal ?? 0));
  assert.ok(bs.p.ordres.includes(2.0) && !st.p.ordres.includes(2.0) && !mv.p.ordres.includes(2.0));
  // Vérifie la parité exacte avec le worklet audio temps réel.
  let Processeur: any;
  new Function("AudioWorkletProcessor", "sampleRate", "registerProcessor", CODE_WORKLET)(class { port = {} as any; }, SR, (nom: string, c: unknown) => { if (nom === "b3d-moteur") Processeur = c; });
  for (const x of [bs, bg]) {
    const s = new SyntheMoteur(SR, x.p), w = new Processeur(), out = new Float32Array(4800);
    w.port.onmessage({ data: { type: "profil", profil: x.p } });
    w.rpm = w.targetRpm = 4500; w.charge = w.targetCharge = 0.9; w.rupteur = x.f.rupteur; w.vitesse = w.targetVitesse = 35;
    w.process([], [[out]]);
    for (let i = 0; i < out.length; i++) assert.ok(Math.abs(out[i] - s.echantillon(4500, 0.9, x.f.rupteur, 35, 0)) < 1e-3, `${x.f.id} diverge à ${i}`);
  }
});

test("DSP Montaldi : tirreno_s (V8 4.7 atmo en croix, grave puis chantant) et sirio_v6 (V6 3.0 biturbo 120°), souffle bas et parité worklet", () => {
  const get = (id: string) => { const f = VOITURES.find((v) => v.id === id)!; return { f, p: profilPourVehicule(id, f.typeSon, "voiture", f) }; };
  const ts = get("tirreno_s"), sv = get("sirio_v6");
  assert.deepEqual(ts.p.angles, [0, 90, 180, 270, 360, 450, 540, 630]);
  assert.ok(ts.p.ordres.includes(4.0) && ts.p.ordres.includes(6.0) && ts.p.cutoffMax >= 3100 && ts.p.souffle <= 0.055);
  assert.deepEqual(sv.p.angles, [0, 120, 240, 360, 480, 600]);
  assert.ok(sv.p.ordres.includes(1.5) && sv.p.ordres.includes(3.0) && sv.p.souffle <= 0.055);
  let Processeur: any;
  new Function("AudioWorkletProcessor", "sampleRate", "registerProcessor", CODE_WORKLET)(class { port = {} as any; }, SR, (nom: string, c: unknown) => { if (nom === "b3d-moteur") Processeur = c; });
  for (const x of [ts, sv]) {
    const s = new SyntheMoteur(SR, x.p), w = new Processeur(), out = new Float32Array(4800);
    w.port.onmessage({ data: { type: "profil", profil: x.p } });
    w.rpm = w.targetRpm = 5000; w.charge = w.targetCharge = 0.9; w.rupteur = x.f.rupteur; w.vitesse = w.targetVitesse = 35;
    w.process([], [[out]]);
    for (let i = 0; i < out.length; i++) assert.ok(Math.abs(out[i] - s.echantillon(5000, 0.9, x.f.rupteur, 35, 0)) < 1e-3, `${x.f.id} diverge à ${i}`);
  }
});

test("DSP Karwendel : V-twins 75° (285°/435°) loup1290 et gipfel990, mono renard390, souffle bas et parité worklet", async () => {
  const { voixDe } = await import("../src/audio/voix.ts");
  assert.deepEqual(voixDe("V-Twin 75° 1 301 cm³", "moto").angles, [0, 285]);
  assert.deepEqual(voixDe("V-Twin 75° 999 cm³", "moto").angles, [0, 285]);
  const get = (id: string) => { const f = MOTOS.find((m) => m.id === id)!; return { f, p: profilPourVehicule(id, f.typeSon, "moto", f) }; };
  const l = get("loup1290"), g = get("gipfel990"), r = get("renard390");
  for (const x of [l, g]) {
    assert.deepEqual(x.p.angles, [0, 285]);
    assert.ok(x.p.souffle <= 0.06 && x.p.cutoffMax <= 2500, `${x.f.id} hors bornes souffle/cutoff`);
  }
  assert.deepEqual(r.p.angles, [0]);
  assert.ok(r.p.souffle <= 0.06 && r.p.cutoffMax <= 2500, "renard390 hors bornes souffle/cutoff");
  assert.ok(l.p.bodyHz < g.p.bodyHz && g.p.bodyHz < r.p.bodyHz, "fondamentales étagées par cylindrée");
  assert.ok(l.p.pop > g.p.pop && g.p.pop > r.p.pop, "caractère distinct entre les trois Karwendel");
  let Processeur: any;
  new Function("AudioWorkletProcessor", "sampleRate", "registerProcessor", CODE_WORKLET)(class { port = {} as any; }, SR, (nom: string, c: unknown) => { if (nom === "b3d-moteur") Processeur = c; });
  for (const x of [l, g, r]) {
    const s = new SyntheMoteur(SR, x.p), w = new Processeur(), out = new Float32Array(4800);
    w.port.onmessage({ data: { type: "profil", profil: x.p } });
    w.rpm = w.targetRpm = 5500; w.charge = w.targetCharge = 0.9; w.rupteur = x.f.rupteur; w.vitesse = w.targetVitesse = 30;
    w.process([], [[out]]);
    for (let i = 0; i < out.length; i++) assert.ok(Math.abs(out[i] - s.echantillon(5500, 0.9, x.f.rupteur, 30, 0)) < 1e-3, `${x.f.id} diverge à ${i}`);
  }
});

test("V-twin 72° : allumages à 288° et 432°, plus rond et plus grave que les V à 75° et à 90°", async () => {
  const { voixDe } = await import("../src/audio/voix.ts"); assert.deepEqual(voixDe("V-Twin 72° 996 cm³", "moto").angles, [0, 288]);
  const de = (id: string) => { const f = MOTOS.find((m) => m.id === id)!; return profilPourVehicule(id, f.typeSon, "moto", f); }, gros = de("gipfel990");
  for (const f of MOTOS.filter((m) => m.famille?.nom === "Burle 1000")) { const p = de(f.id); assert.deepEqual(p.angles, [0, 288], f.id); assert.ok(p.bodyHz < gros.bodyHz && p.cutoffMax < gros.cutoffMax && p.souffle < gros.souffle && p.grain! < gros.grain!, f.id); }
});

test("turbo : il s'entend sur tout moteur qui en a un, jamais sur un atmosphérique, et plus fort sur une grosse sportive", () => {
  const force = (id: string) => voixTurbo(VOITURES.find((f) => f.id === id)!);
  for (const f of [...VOITURES, ...MOTOS]) {
    assert.equal(Boolean(f.turbo), /turbo/i.test(f.architecture), `${f.id} : « ${f.architecture} » et la fiche se contredisent`);
    const s = voixTurbo(f); assert.ok(f.turbo ? s > 1 && s <= 4 : s === 0, `${f.id} : ${s}`);
    if (f.turbo && !f.turbo.voix) assert.ok(s < 2, `${f.id} : le refoulement des gros turbos anciens se demande dans la fiche`);
  }
  // Un souffle d'air continu sur une compacte s'entend comme un aspirateur (avis du joueur sur gti7).
  for (const f of VOITURES) if (f.turbo && voixTurbo(f) < 1.6) assert.ok(souffleTurbo(voixTurbo(f)) < 0.01, `${f.id} : souffle d'aspirateur`);
  assert.ok(souffleTurbo(force("quaranta")) > 0.4 && siffleTurbo(force("gti7")) < 0.4 * siffleTurbo(force("endurance")));
  assert.ok(force("endurance") > 1.8 && force("endurance") > force("gti7") && force("gti7") > force("citadine"));
});

test("vue intérieure : son un peu étouffé et vent réduit, selon la voiture ; rien ne change dehors", () => {
  const iso = (id: string) => isolation("voiture", VOITURES.find((f) => f.id === id)!); assert.deepEqual(filtreHabitacle(0), { coupure: 18000, aigus: -0, niveau: 1, vent: 1, timbre: 1, caisse: 0 });
  assert.ok(iso("mx") < iso("gt3rs") && iso("gt3rs") < iso("s16") && iso("s16") < iso("berline_l6"), "cabriolet, piste, citadine, berline");
  for (const [g, l] of [["voiture", VOITURES], ["moto", MOTOS]] as const) for (const f of l) { const i = isolation(g, f), q = filtreHabitacle(i); assert.ok(i >= 0 && i <= 1, f.id); assert.ok(q.niveau > 0.62 && q.coupure > 2790 && q.vent >= 0.5 && q.timbre >= 0.4, `${f.id} : étouffé, jamais éteint`); if (g === "moto") assert.ok(i < 0.3, f.id); }
});
test("vue intérieure : une voiture de route est étouffée comme telle, même avec la caisse d'une version de piste, et le timbre suit la vue", () => {
  for (const f of VOITURES) if (f.categorie === "Sportive" && f.visuel?.carrosserie !== "cabriolet" && !/barquette|kart/.test(f.visuel?.carrosserie ?? "")) assert.ok(isolation("voiture", f) >= 0.7, `${f.id} : sonne comme une voiture de course`);
  // La résonance était réglée une seule fois, au choix du véhicule : passer à l'intérieur ne l'étouffait plus.
  const code = readFileSync(new URL("../src/son.ts", import.meta.url), "utf8"), choix = code.slice(code.indexOf("if (cle !== this.vehiculeActif)"), code.indexOf("const p = this.profilActif!;"));
  assert.ok(!choix.includes("filtreBark.gain") && /v\(this\.filtreBark\.gain, p\.barkDb \* filtre\.timbre/.test(code));
});
test("ralenti : un petit trois cylindres s'efface à l'arrêt et retrouve toute sa voix en montant", () => {
  const de = (id: string) => { const f = VOITURES.find((v) => v.id === id)!; return profilPourVehicule(id, f.typeSon, "voiture", f); }, p = de("pastille");
  assert.ok(presence(p, 850, 850) < 0.65 && presence(p, 1700, 850) === 1 && presence(p, 1200, 850) < presence(p, 1500, 850)); assert.equal(presence(de("gti7"), 850, 850), 1);
});
test("ralenti : aucune voiture de tous les jours ne tourne à l'arrêt presque aussi fort qu'en ville", () => {
  const fortes: string[] = [], db = (p: ReturnType<typeof profilPourVehicule>, f: (typeof VOITURES)[number], part: number, charge: number, v: number) => {
    const s = new SyntheMoteur(SR, p), t = (part || f.ralenti / f.rupteur) * f.rupteur, k = 1 - Math.exp((-2 * Math.PI * Math.max(280, p.cutoffBase + (p.cutoffMax - p.cutoffBase) * (t / f.rupteur))) / SR), n = SR / 4; let a = 0, b = 0, e = 0;
    for (let i = -n; i < n; i++) { a += k * (s.echantillon(t, charge, f.rupteur, v, 0) - a); b += k * (a - b); if (i >= 0) e += Math.tanh(b * 1.15) ** 2; } return 10 * Math.log10(e / n) + 20 * Math.log10(presence(p, t, f.ralenti));
  };
  for (const f of VOITURES) {
    const ch = f.couple.reduce((m, [t, nm]) => Math.max(m, (nm * t) / 7023.5), 0);
    if (f.electrique || f.kart || f.hybride || f.bus || f.secours || ch > 160 || !/Citadine|Compacte|Familiale|SUV|Utilitaire|Taxi|Berline/.test(f.categorie) || /sport/i.test(f.categorie)) continue;
    const p = profilPourVehicule(f.id, f.typeSon, "voiture", f), ecart = db(p, f, 0.3, 0.25, 12) - db(p, f, 0, 0, 0); if (ecart < 5) fortes.push(`${f.id} ${ecart.toFixed(1)} dB`);
  }
  assert.deepEqual(fortes, []);
});

test("sinus en table du moteur sonore : le même que le vrai, y compris sur une longue phase", () => {
  const corps = /const TABLE[^]*?const sinus = [^\n]*/.exec(CODE_WORKLET)![0], sinus = new Function(`${corps}; return sinus;`)() as (x: number) => number;
  for (let x = -40; x < 900; x += 0.0137) assert.ok(Math.abs(sinus(x) - Math.sin(x)) < 1e-6, `${x}`);
});

test("monos et bicylindres de moto : la secousse pour siège vibrant ne change rien au-dessus de 90 Hz", () => {
  for (const id of ["mono500", "hayase700", "coyote"]) {
    const f = MOTOS.find((m) => m.id === id)!, p = profilPourVehicule(f.id, f.typeSon, "moto", f as never), mesure = (q: typeof p) => {
      const s = new SyntheMoteur(44100, q), rpm = f.rupteur * 0.45, y = [0, 0, 0, 0]; let haut = 0, bas = 0, g = 0;
      for (let i = 0; i < 44100; i++) { let x = s.echantillon(rpm, 1, f.rupteur, 20, 0); g += (x - g) * 0.0085; for (let k = 0; k < 4; k++) { y[k] += (x - y[k]) * 0.017; x -= y[k]; } if (i > 8000) { haut += x * x; bas += g * g; } }
      return [haut, bas].map((e) => 10 * Math.log10(e)); };
    const [h, b] = mesure(p), [h0, b0] = mesure({ ...p, basse: p.basse! / 1.5 });
    assert.ok(Math.abs(h - h0) < 0.6, `${id} : ${(h - h0).toFixed(2)} dB dans l'audible`); assert.ok(b - b0 > 0.6 && b - b0 < 4, `${id} : ${(b - b0).toFixed(2)} dB dans la selle`);
  }
});

test("régime entendu : aucune marche, quelle que soit la réserve de son du navigateur", () => {
  // Le navigateur calcule le son par paquets de 10 à 130 ms : les messages reçus entre deux paquets arrivent tous ensemble.
  let P: any; const SR = 48000; new Function("AudioWorkletProcessor", "sampleRate", "registerProcessor", CODE_WORKLET)(class { port = { postMessage() {} } as any; }, SR, (n: string, c: unknown) => { if (n === "b3d-moteur") P = c; });
  const regime = (t: number) => 4200 - 2200 * Math.cos(t * 4), pente = (2200 * 4 * 128) / SR;
  for (const ms of [10, 70, 130]) {
    const w = new P(), B = Math.ceil((ms * SR) / 1000 / 128), o = [[new Float32Array(128)]]; w.port.onmessage({ data: { type: "profil", profil: profilPourVehicule("s16", "i4", "voiture") } });
    let t = 0, image = 0, avant = NaN, pire = 0, retard = 0;
    while (t < 3) {
      for (; image <= t; image += 1 / 60) w.port.onmessage({ data: { type: "etat", t: image, rpm: regime(image), charge: 0.8, rupteur: 7000, vitesse: 20, decel: 0 } });
      for (let k = 0; k < B; k++) { w.process([], o); if (t > 1) pire = Math.max(pire, Math.abs(w.rpm - avant)); avant = w.rpm; }
      t += (B * 128) / SR; if (t > 1) retard = Math.max(retard, t - w.ici);
    }
    assert.ok(pire < pente * 1.25, `${ms} ms : marche de ${pire.toFixed(1)} tr/min pour ${pente.toFixed(1)}`); assert.ok(retard < (2 * ms) / 1000 + 0.06, `${ms} ms : en retard de ${retard.toFixed(3)} s`);
  }
});

test("passage à l'embrayage : le régime entendu glisse, les gaz s'effacent et reviennent, puis tout rejoint le moteur", () => {
  for (const [de, a] of [[5300, 2900], [1650, 2030], [6800, 4900]]) {
    const e = new Enchainement(), dt = 1 / 60; for (let i = 0; i < 20; i++) e.suivre(dt, 1, de); e.declencher(de > a);
    let avant = de, pire = 0, creux = 1, saut = 0, c0 = de > a ? 1 : 0;
    for (let i = 0; i < 60; i++) { const vrai = a + (de - a) * Math.exp(-i / 2), r = e.suivre(dt, de > a ? 1 : 0, vrai); pire = Math.max(pire, Math.abs(r.tours - avant)); saut = Math.max(saut, Math.abs(r.charge - c0)); creux = Math.min(creux, r.charge); avant = r.tours; c0 = r.charge; if (i > 40) assert.ok(Math.abs(r.tours - vrai) < 1 && r.charge === (de > a ? 1 : 0), "retour au moteur"); }
    assert.ok(pire < Math.abs(de - a) * 0.14, `${de} → ${a} : marche de ${pire.toFixed(0)} tr/min`); assert.ok(saut < 0.3, `gaz : ${saut.toFixed(2)}`); if (de > a) assert.ok(creux < 0.3);
  }
});
