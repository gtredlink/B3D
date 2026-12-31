import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import { poserPolitique } from "./outils/csp.ts";

export default defineConfig({
  base: "./",
  plugins: [{ name: "politique-de-contenu", apply: "build", transformIndexHtml: poserPolitique }],
  // Numéro de version affiché dans le menu : celui de l'application de bureau, publiée en même temps que le site.
  define: { __VERSION__: JSON.stringify(JSON.parse(readFileSync(new URL("./bureau/package.json", import.meta.url), "utf8")).version) },
  build: {
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: "three", test: /node_modules[\\/]three/ }],
        },
      },
    },
  },
});
