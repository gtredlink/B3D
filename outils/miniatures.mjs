// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
// Miniatures des fiches de véhicule : public/miniatures/<moto|voiture>/<id>.webp. Le serveur (npm run dev) doit tourner.
// npm run miniatures              les manquantes      npm run miniatures -- tout | id1,voiture/id2      PORT=5191 pour un autre serveur
// À relancer pour chaque véhicule ajouté ou redessiné.
import { spawn } from "node:child_process"; import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os"; import { join } from "node:path";
const D = new URL("../public/miniatures/", import.meta.url).pathname, qui = process.argv[2] ?? "", port = process.env.PORT ?? 5180; for (const g of ["moto", "voiture"]) mkdirSync(D + g, { recursive: true });
const prof = mkdtempSync(join(tmpdir(), "b3d-mini-"));
const ch = spawn("google-chrome", ["--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + prof, "--no-first-run", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "about:blank"]);
let s; for (const g of ["SIGTERM", "SIGINT"]) process.on(g, () => { ch.kill(); process.exit(1); });
try {
  const ws = await new Promise((r, j) => { let b = ""; ch.stderr.on("data", (d) => { b += d; const m = b.match(/ws:\/\/\S+/); if (m) r(m[0]); }); setTimeout(() => j(new Error(b)), 20000); });
  const tab = (await (await fetch(`http://127.0.0.1:${new URL(ws).port}/json`)).json()).find((t) => t.type === "page");
  s = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r) => { s.onopen = r; }); let n = 0; const at = new Map();
  s.onmessage = (e) => { const m = JSON.parse(e.data); at.get(m.id)?.(m); at.delete(m.id); };
  const env = (method, params = {}) => new Promise((r) => { at.set(++n, r); s.send(JSON.stringify({ id: n, method, params })); });
  const dire = async (expression) => { const r = (await env("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result; if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
  // Une page du serveur sans le jeu : n'importe quel fichier texte donne la bonne origine.
  await env("Page.enable"); await env("Page.navigate", { url: `http://localhost:${port}/tsconfig.json` }); for (let k = 0; k < 40; k++) { await new Promise((r) => setTimeout(r, 250)); if (await dire("location.port && document.readyState === 'complete' ? 1 : 0").catch(() => 0)) break; }
  // CHARTE=ad : fourgons à l'autre enseigne, rangés dans leur dossier.
  const ad = process.env.CHARTE === "ad"; if (ad) await dire(`import("/src/charte.ts").then((m) => m.definirCharte("ad"))`);
  const ids = await dire(`(async () => {
    const js = await (await fetch("/src/vignette.ts")).text(), THREE = await import(/from "([^"]*\\/three\\.js[^"]*)"/.exec(js)[1]);
    const { photographier } = await import("/src/vignette.ts"), { MOTOS } = await import("/src/motos.ts"), { VOITURES: AUTOS } = await import("/src/voitures.ts"), VOITURES = [...AUTOS, ...(await import("/src/karts.ts")).KARTS], { Moto } = await import("/src/physique/moto.ts"), { Voiture } = await import("/src/physique/voiture.ts");
    const { ModeleMoto } = await import("/src/modeleMoto.ts"), { ModeleVoiture } = await import("/src/modeleVoiture.ts"), { ModeleKart } = await import("/src/modeleKart.ts"), toile = document.createElement("canvas"), c = document.createElement("canvas"); toile.width = 360; toile.height = 200;
    const gl = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true }); gl.setPixelRatio(1); gl.setSize(360, 200, false); gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.04;
    window.photo = (cle) => {
      const [genre, id] = cle.split("/"), f = genre === "moto" && MOTOS.find((m) => m.id === id), v = f ? new Moto(f) : new Voiture(VOITURES.find((a) => a.id === id)); v.y = v.fiche.cgHauteur;
      const m = f ? new ModeleMoto(f) : v.fiche.kart ? new ModeleKart(v) : new ModeleVoiture(v); m.suivre(v, false, false);
      photographier(gl, m.racine, { x: 0, z: 0, ySol: 0, cap: 0, demiLongueur: v.gabarit.demiLongueur, demiLargeur: v.gabarit.demiLargeur, hauteur: f ? 1.4 : v.fiche.visuel.hauteur }, toile, m.occupants);
      return toile.toDataURL("image/webp", 0.82).split(",")[1];
    };
    return [...MOTOS.map((f) => "moto/" + f.id), ...VOITURES.map((f) => "voiture/" + f.id)];
  })()`);
  const liste = qui === "tout" ? ids : qui ? qui.split(",").flatMap((q) => ids.filter((i) => i === q || i.endsWith("/" + q))) : ids.filter((i) => !existsSync(D + i + ".webp")); let octets = 0;
  for (const id of liste) { const b = Buffer.from(await dire(`photo(${JSON.stringify(id)})`), "base64"); octets += b.length; writeFileSync(D + (ad ? id.replace("/", "/ad/") : id) + ".webp", b); }
  console.log(`${liste.length} miniatures, ${Math.round(octets / 1024)} Ko`);
} finally { s?.close(); ch.once("exit", () => rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })); ch.kill(); }
