import assert from "node:assert/strict";
import { test } from "node:test";
import { profilPourVehicule, SyntheMoteur } from "../src/audio/moteurDsp.ts";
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
  for (let i = 0; i < 8000; i++) s.echantillon(1150, 0.12, 7400, 0, 0);
  const buf = new Float32Array(24000);
  for (let i = 0; i < buf.length; i++) buf[i] = s.echantillon(1150, 0.12, 7400, 0, 0);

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
  assert.ok(maxRms > minRms * 1.8, `modulation faible sur Mono 500 : max=${maxRms.toFixed(3)} vs min=${minRms.toFixed(3)}`);
});

test("DSP moteur : caractères acoustiques distincts (500 vs 125, Scrambler 900 270°, V-Twin 315°, Flat-6, V8, V10, électrique, rupteur)", () => {
  const p500 = profilPourVehicule("mono500", "mono", "moto");
  const p125 = profilPourVehicule("mono125", "mono", "moto");
  assert.ok(p500.bodyHz < p125.bodyHz && p500.freqPot < p125.freqPot && p500.decay < p125.decay);
  const b500 = generer("mono500", "mono", "moto", 3500, 0.8, 7400, 18, 0, 12000);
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
    assert.equal(p.angles.length, v.cylindres, `${f.nom} (${f.architecture}) : ${p.angles.length} allumages`);
    assert.equal(Boolean(p.electrique), v.type === "elec", f.nom);
    if (/diesel/i.test(f.architecture)) assert.equal(p.pop, 0, `${f.nom} : un diesel ne pétarade pas`);
    if ("turbo" in f && f.turbo) assert.match(f.architecture, /turbo/i, f.nom);
    return { nom: `${genre} ${f.nom}`, cle: `${genre}${p.angles.join()}${Boolean(p.electrique)}`, x: p.electrique ? [p.elecFreq!] : [p.freqDebut, p.freqPot, p.decay, p.barkHz, p.cutoffMax] };
  });
  for (let i = 0; i < traits.length; i++) for (let k = 0; k < i; k++) {
    const a = traits[i], b = traits[k];
    if (a.cle !== b.cle) continue;
    const ecart = Math.max(...a.x.map((v, n) => Math.abs(Math.log(v / b.x[n]))));
    assert.ok(ecart > 0.025, `${a.nom} et ${b.nom} : même voix (${(ecart * 100).toFixed(1)} %)`);
  }
});

test("bruits de choc : coup franc, énergie grave, aucune note tenue (plus de clochettes)", async () => {
  const { synthetiserImpact } = await import("../src/audio/impact.ts");
  const sr = 24000;
  // Ce que rend un haut-parleur de téléphone (au-dessus de 300 Hz) : tous les styles et forces.
  for (const style of ["choc", "sol", "poteau"] as const) for (const force of [0, 1, 2] as const) for (const graine of [1, 2, 3]) {
    const t0 = performance.now(), x = synthetiserImpact(sr, force, graine + force * 10, style), ms = performance.now() - t0;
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
