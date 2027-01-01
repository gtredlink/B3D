// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import { PREMIERE, SuiviMaj, type EtatMaj } from "../src/majBureau.ts";
interface Maj { version: string; etat: EtatMaj; erreur?: string; choisir(): string; demarree(): void; chercher(): Promise<EtatMaj> }
const { MiseAJour, deplier } = createRequire(import.meta.url)("../bureau/miseajour.cjs") as { MiseAJour: new (o: object) => Maj; deplier(t: Buffer, v: string): number };
const coin = () => mkdtempSync(join(tmpdir(), "b3d-maj-"));
function paquet(version: string) { const d = coin(); mkdirSync(join(d, "assets/long".padEnd(90, "g")), { recursive: true }); writeFileSync(join(d, "index.html"), `<p>${version}`); writeFileSync(join(d, "version.json"), JSON.stringify({ version })); writeFileSync(join(d, "assets/long".padEnd(90, "g"), "a-Ab12.js"), "x".repeat(1500)); return execFileSync("tar", ["--format=ustar", "-czf", "-", "-C", d, "."]); }
/** Une version en ligne ; `casse` abîme l'archive. */
function serveur(version: string, bureau = "0.1.83", casse = false) {
  const gz = paquet(version), somme = createHash("sha256").update(gz).digest("hex"), vus: string[] = [];
  return { vus, prendre: async (url: string) => { vus.push(url); if (url.endsWith("B3D-version.json")) return Buffer.from(JSON.stringify({ version, bureau })); if (url.endsWith("SHA256SUMS.txt")) return Buffer.from(`${"0".repeat(64)}  B3D-autre\n${somme}  B3D-jeu.tar.gz\n`); return casse ? gz.subarray(0, gz.length - 9) : gz; } };
}
const neuf = (dossier: string, prendre: unknown, version = "0.1.83") => new MiseAJour({ dossier, livree: "/livre", version, prendre, source: "https://x/releases" });

test("mise à jour du jeu installé : reçue en jouant, servie au lancement suivant, gardée si elle démarre", async () => {
  const d = coin(), s = serveur("0.1.90"), a = neuf(d, s.prendre); assert.equal(a.choisir(), "/livre");
  assert.deepEqual(await a.chercher(), { genre: "prete", version: "0.1.90" }); assert.ok(s.vus[2].includes("/download/v0.1.90/"));
  const b = neuf(d, s.prendre), j = b.choisir(); assert.equal(readFileSync(join(j, "index.html"), "utf8"), "<p>0.1.90"); assert.equal(b.version, "0.1.90"); b.demarree(); assert.equal((await b.chercher()).genre, "", "déjà à jour");
  assert.equal(neuf(d, s.prendre).choisir(), j); const c = neuf(d, s.prendre, "0.1.91"); c.demarree(); assert.equal(c.choisir(), "/livre", "l'application livre plus récent"); assert.deepEqual(readdirSync(d), ["etat.json"], "l'ancienne est effacée");
});
test("mise à jour du jeu installé : une version qui ne démarre pas est écartée et ne revient pas", async () => {
  const d = coin(), s = serveur("0.1.90"); await neuf(d, s.prendre).chercher(); assert.notEqual(neuf(d, s.prendre).choisir(), "/livre");
  assert.notEqual(neuf(d, s.prendre).choisir(), "/livre", "fermé trop vite une fois : pas encore écartée"); const b = neuf(d, s.prendre); assert.equal(b.choisir(), "/livre", "deux démarrages sans tourner"); assert.equal((await b.chercher()).genre, ""); const n = serveur("0.1.92"); assert.equal((await neuf(d, n.prendre).chercher()).genre, "prete", "la suivante a sa chance");
});
test("mise à jour du jeu installé : fichier abîmé, hors ligne ou application trop ancienne, rien n'est remplacé", async () => {
  const d = coin(), a = neuf(d, serveur("0.1.90", "0.1.83", true).prendre); assert.equal((await a.chercher()).genre, ""); assert.match(a.erreur!, /incomplet/); assert.equal(neuf(d, null).choisir(), "/livre");
  const h = neuf(d, async () => { throw new Error("hors ligne"); }); assert.equal((await h.chercher()).genre, ""); assert.deepEqual(await neuf(d, serveur("0.2.0", "0.2.0").prendre).chercher(), { genre: "application", version: "0.2.0" }); assert.ok(!existsSync(join(d, "0.2.0")));
});
test("mise à jour du jeu installé : une archive qui sort de son dossier ou porte un lien est refusée", () => {
  const entete = (nom: string, type = "0") => { const b = Buffer.alloc(1024); b.write(nom, 0); b.write("00000000000", 124); b.write(type, 156); b.fill(32, 148, 156); let s = 0; for (let i = 0; i < 512; i++) s += b[i]; b.write(s.toString(8).padStart(6, "0") + "\0 ", 148); return b; };
  for (const t of [entete("../dehors"), entete("/etc/dehors"), entete("a\\..\\b"), entete("lien", "2")]) assert.throws(() => deplier(t, coin())); assert.equal(deplier(entete("bon.txt"), coin()), 1);
  const abime = entete("bon.txt"); abime[3] ^= 1; assert.throws(() => deplier(abime, coin())); assert.ok(gzipSync(abime).length > 0);
});
test("mise à jour du jeu installé : annoncée une fois, sans rien demander aux anciennes applications", async () => {
  const dits: EtatMaj[] = [], e: EtatMaj = { genre: "prete", version: "0.2.0" }, s = new SuiviMaj({ chercher: async () => e }, (x) => dits.push(x)); s.avancer(PREMIERE - 1); assert.equal(dits.length, 0); s.avancer(2); await new Promise((r) => setTimeout(r)); await s.chercher(); assert.equal(dits.length, 1);
  assert.equal((await new SuiviMaj({}, () => assert.fail()).chercher()).genre, "");
});
