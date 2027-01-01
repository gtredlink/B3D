// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import { poserPolitique } from "./outils/csp.ts";
import { BANNIERE, ORIGINE } from "./outils/entetes.ts";

const VERSION = JSON.parse(readFileSync(new URL("./bureau/package.json", import.meta.url), "utf8")).version as string;

/** Notre mention en tête de nos fichiers ; une bibliothèque seule garde la sienne. */
const mention = (c: { moduleIds: string[] }) => (c.moduleIds.some((m) => /[\\/]src[\\/]/.test(m) && !m.includes("node_modules")) ? BANNIERE : "");

export default defineConfig({
  worker: { rolldownOptions: { output: { postBanner: BANNIERE } } },
  base: "./",
  plugins: [{ name: "politique-de-contenu", apply: "build", transformIndexHtml: poserPolitique },
    // Lue par le jeu installé avant une partie à plusieurs (`src/miseAJour.ts`) et pour se mettre à jour. `bureau` : plus ancienne application capable de faire tourner ce jeu (`bureau/miseajour.cjs`).
    { name: "version", apply: "build", generateBundle() { this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify({ version: VERSION, bureau: "0.1.83", licence: "GPL-3.0-only", source: ORIGINE }) }); } }],
  // Numéro de version affiché dans le menu : celui de l'application de bureau, publiée en même temps que le site.
  define: { __VERSION__: JSON.stringify(VERSION) },
  build: {
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: {
        postBanner: mention,
        codeSplitting: {
          groups: [{ name: "three", test: /node_modules[\\/]three/ }],
        },
      },
    },
  },
});
