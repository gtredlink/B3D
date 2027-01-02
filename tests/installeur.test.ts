// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

// Dossier personnel et commandes de remplacement : ni le vrai Steam, ni le réseau, ni systemd ne sont touchés.
const SCRIPT = "bureau/steam/B3D-installer.sh", sauter = process.platform !== "linux" || process.arch !== "x64" || process.getuid?.() === 0;
const b = (...l: (string | number[])[]) => Buffer.concat(l.map((x) => (typeof x === "string" ? Buffer.from(x, "latin1") : Buffer.from(x))));
/** Une liste qui contient déjà un jeu, avec un champ que le script ne connaît pas. */
const AUTRE = b("\0shortcuts\0", "\x000\0", "\x02appid\0", [1, 2, 3, 0x84], "\x01AppName\0Autre\0", "\x01Exe\0\"/opt/autre\"\0", "\x07Mystere\0", [1, 2, 3, 4, 5, 6, 7, 8], "\x00tags\0", "\x010\0favori\0", [8], [8], [8], [8]);
function monde() {
  const d = mkdtempSync(join(tmpdir(), "b3d-inst-")), maison = join(d, "maison"), site = join(d, "site"), faux = join(d, "bin"), config = join(maison, ".local/share/Steam/userdata/123/config"); for (const x of [config, site, faux, join(d, "images")]) mkdirSync(x, { recursive: true });
  for (const [n, c] of [["pgrep", "exit 1"], ["steam", "exit 0"], ["systemctl", `echo "$*" >> "${d}/systemctl.txt"`]]) { writeFileSync(join(faux, n), `#!/bin/sh\n${c}\n`); chmodSync(join(faux, n), 0o755); }
  writeFileSync(join(config, "shortcuts.vdf"), AUTRE);
  for (const n of ["portrait.jpg", "paysage.jpg", "bandeau.jpg", "logo.png"]) cpSync(`bureau/steam/${n}`, join(d, "images", n)); cpSync("bureau/icone.png", join(d, "images/icone.png")); execFileSync("tar", ["-czf", join(site, "B3D-steam.tar.gz"), "-C", d, "images"]); cpSync(SCRIPT, join(site, "B3D-installer.sh"));
  const publier = (jeu: string, faux = false) => { writeFileSync(join(site, "B3D-linux-x64.AppImage"), jeu); writeFileSync(join(site, "SHA256SUMS.txt"), readdirSync(site).filter((n) => n.startsWith("B3D-")).map((n) => `${faux && n.endsWith("AppImage") ? "0".repeat(64) : createHash("sha256").update(readFileSync(join(site, n))).digest("hex")}  ${n}\n`).join("")); };
  const env: NodeJS.ProcessEnv = { HOME: maison, PATH: `${faux}:${process.env.PATH}`, B3D_SITE: `file://${site}` }, lancer = (...o: string[]) => execFileSync("bash", [SCRIPT, ...o], { env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  return { d, config, publier, lancer, liste: () => readFileSync(join(config, "shortcuts.vdf")), jeu: join(maison, ".local/share/B3D/B3D-linux-x64.AppImage"), maison };
}
test("installeur Steam : jeu, raccourci et images posés, autres jeux intacts, relancé sans doublon, puis retiré", { skip: sauter }, () => {
  const m = monde(); m.publier("jeu 1"); m.lancer(); assert.equal(readFileSync(m.jeu, "utf8"), "jeu 1");
  const l = m.liste(), fin = AUTRE.length - 2; assert.ok(l.subarray(0, fin).equals(AUTRE.subarray(0, fin)), "l'autre jeu n'a pas bougé"); assert.ok(l.includes("B3D-linux-x64.AppImage")); assert.ok(l.subarray(-2).equals(Buffer.from([8, 8])));
  const g = readdirSync(join(m.config, "grid")).sort(), id = g[0].replace(/\D.*/, ""); assert.deepEqual(g, [`${id}.jpg`, `${id}_hero.jpg`, `${id}_logo.png`, `${id}p.jpg`].sort()); assert.ok(Number(id) >= 2 ** 31);
  const k = l.indexOf("appid\0", fin); assert.equal(l.readUInt32LE(k + 6), Number(id)); assert.ok(readFileSync(join(m.config, "shortcuts.vdf.avant-b3d")).equals(AUTRE));
  m.lancer(); assert.ok(m.liste().equals(l)); assert.match(readFileSync(join(m.d, "systemctl.txt"), "utf8"), /enable --now b3d-maj.timer/); assert.ok(existsSync(join(m.maison, ".config/systemd/user/b3d-maj.timer")));
  m.lancer("--desinstaller"); assert.ok(m.liste().equals(AUTRE)); assert.equal(readdirSync(join(m.config, "grid")).length, 0); assert.ok(!existsSync(m.jeu));
});
test("installeur Steam : la mise à jour remplace le jeu entier ou pas du tout", { skip: sauter }, () => {
  const m = monde(); m.publier("jeu 1"); m.lancer("--sans-maj"); const l = m.liste(); m.publier("jeu 2"); m.lancer("--maj"); assert.equal(readFileSync(m.jeu, "utf8"), "jeu 2"); assert.ok(m.liste().equals(l));
  m.publier("jeu abîmé", true); assert.match(m.lancer("--maj"), /impossible/); assert.equal(readFileSync(m.jeu, "utf8"), "jeu 2"); assert.ok(!readdirSync(join(m.maison, ".local/share/B3D")).some((n) => n.endsWith("AppImage.neuf")));
});

test("installeur Steam : la mise à jour pose les nouvelles images, sauf celle que le joueur a choisie", { skip: sauter }, () => {
  const m = monde(); m.publier("jeu 1"); m.lancer("--sans-maj"); const g = join(m.config, "grid"), f = (fin: RegExp) => join(g, readdirSync(g).find((n) => fin.test(n))!), mien = f(/p\.jpg$/), fond = f(/_hero\.jpg$/); writeFileSync(mien, "à moi");
  for (const n of ["portrait.jpg", "bandeau.jpg"]) writeFileSync(join(m.d, "images", n), `neuve ${n}`); execFileSync("tar", ["-czf", join(m.d, "site/B3D-steam.tar.gz"), "-C", m.d, "images"]); m.publier("jeu 2"); const l = m.liste(); m.lancer("--maj");
  assert.equal(readFileSync(fond, "utf8"), "neuve bandeau.jpg"); assert.equal(readFileSync(mien, "utf8"), "à moi"); assert.ok(m.liste().equals(l)); assert.ok(!existsSync(join(m.maison, ".local/share/B3D/images.avant")));
});
test("installeur à double-cliquer : il demande l'accord, ne lance que le script officiel, et un refus n'installe rien", { skip: sauter }, () => {
  const t = readFileSync("public/deck/Installer-B3D.desktop", "utf8"), cmd = t.match(/^Exec=bash -c "([^"$`\\%]*)"$/m)?.[1]; assert.ok(cmd, "commande sans caractère à protéger");
  const page = readFileSync("public/deck/index.html", "utf8"); assert.match(page, /href="Installer-B3D\.desktop"/); assert.match(t, /^Terminal=true$/m);
  const essai = (oui: boolean) => {
    const d = mkdtempSync(join(tmpdir(), "b3d-clic-")), j = join(d, "journal"); writeFileSync(j, "");
    for (const [n, c] of [["kdialog", `exit ${oui ? 0 : 1}`], ["curl", `echo "curl $*" >> "${j}"`]]) { writeFileSync(join(d, n), `#!/bin/sh\n${c}\n`); chmodSync(join(d, n), 0o755); }
    // Le script téléchargé est remplacé par un témoin : rien ne s'installe pendant l'essai.
    writeFileSync(join(d, "installe.sh"), `echo installe >> "${j}"\n`); execFileSync("bash", ["-c", cmd.replaceAll("/tmp/B3D-installer.sh", join(d, "installe.sh"))], { env: { HOME: d, PATH: `${d}:${process.env.PATH}` }, input: "\n", stdio: ["pipe", "ignore", "ignore"] }); return readFileSync(j, "utf8");
  };
  assert.equal(essai(false), ""); const l = essai(true).trim().split("\n"); assert.equal(l.length, 2); assert.match(l[0], /https:\/\/github\.com\/gtredlink\/B3D\/releases\/latest\/download\/B3D-installer\.sh$/); assert.equal(l[1], "installe");
});
