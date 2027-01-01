// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { CopieDisque, RYTHME_COPIE, type Pont } from "../src/copieDisque.ts";
import { exporterPartie, lirePartie, type Stockage } from "../src/sauvegarde.ts";
const { Dossier } = createRequire(import.meta.url)("../bureau/sauvegarde.cjs") as { Dossier: new (c: string) => { fichier: string; ecrire(t: unknown): string } };
const stock = (o: Record<string, string>) => ({ get length() { return Object.keys(o).length; }, key: (i: number) => Object.keys(o)[i], getItem: (k: string) => o[k] ?? null, setItem: (k: string, v: string) => { o[k] = v; }, removeItem: (k: string) => { delete o[k]; } }) as Stockage;
const neuf = () => join(mkdtempSync(join(tmpdir(), "b3d-copie-")), "B3D");

test("copie sur le disque : relue par le jeu, la partie d'avant mise à l'abri, dix jours gardés, rien d'étranger", () => {
  const c = neuf(), a = exporterPartie(stock({ "b3d.garage.v1": '{"credits":1}' })), b = exporterPartie(stock({ "b3d.garage.v1": '{"credits":2}' })), d = new Dossier(c);
  assert.equal(d.ecrire(a), ""); assert.ok(lirePartie(readFileSync(d.fichier, "utf8")).ok);
  for (const x of ["", "{}", 3, '{"format":"autre","donnees":{}}', "x".repeat(6e6)]) assert.notEqual(d.ecrire(x), ""); assert.equal(readFileSync(d.fichier, "utf8"), a);
  utimesSync(d.fichier, new Date("2026-05-04"), new Date("2026-05-04")); for (let j = 10; j < 25; j++) writeFileSync(join(c, `b3d-partie-2026-03-${j}.json`), a); writeFileSync(join(c, "photo.json"), "à moi");
  const e = new Dossier(c); assert.equal(e.ecrire(b), ""); assert.equal(e.ecrire(b), ""); assert.equal(readFileSync(join(c, "b3d-partie-2026-05-04.json"), "utf8"), a); assert.equal(readFileSync(e.fichier, "utf8"), b);
  const l = readdirSync(c); assert.equal(l.filter((n) => /-\d{4}-/.test(n)).length, 10); assert.ok(l.includes("photo.json")); assert.ok(!l.some((n) => n.endsWith(".neuf")));
});
test("copie sur le disque : une par minute au plus, seulement si la partie a changé, erreur montrée puis réessayée", async () => {
  const o: Record<string, string> = { "b3d.garage.v1": "{}" }, ecrits: string[] = []; let rend = ""; const p: Pont = { chemin: async () => "", ecrire: async (t) => { ecrits.push(t); return rend; }, ecrireVite: (t) => { ecrits.push(t); return rend; }, ouvrir: async () => {} };
  let n = 0; const c = new CopieDisque(p, () => exporterPartie(stock(o), "1", new Date(++n * 1e6)), () => {}), minute = async () => { for (let i = 0; i < RYTHME_COPIE; i++) c.avancer(1); await Promise.resolve(); await Promise.resolve(); };
  await minute(); assert.equal(ecrits.length, 1); await minute(); assert.equal(ecrits.length, 1); o["b3d.garage.v1"] = '{"credits":5}'; rend = "ENOSPC"; await minute(); assert.equal(c.erreur, "ENOSPC"); rend = ""; c.fermer(); assert.equal(c.erreur, ""); assert.equal(ecrits.length, 3); c.fermer(); assert.equal(ecrits.length, 3);
});
