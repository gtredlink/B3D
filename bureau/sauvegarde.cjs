// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
// Copie de la partie sur le disque : un fichier à jour, et un exemplaire par jour joué (les dix derniers).
const fs = require("node:fs"), path = require("node:path");
const NOM = "b3d-partie.json", JOURS = 10, TAILLE_MAX = 5_000_000, COPIE = /^b3d-partie-\d{4}-\d{2}-\d{2}\.json$/;

class Dossier {
  constructor(chemin) { this.chemin = chemin; this.fichier = path.join(chemin, NOM); this.range = false; }
  /** Une vraie sauvegarde de B3D, et rien d'autre, peut s'écrire ici. */
  valide(texte) {
    if (typeof texte !== "string" || texte.length > TAILLE_MAX) return false;
    try { const f = JSON.parse(texte); return f?.format === "b3d-partie" && Boolean(f.donnees) && typeof f.donnees === "object"; } catch { return false; }
  }
  /** Rend l'erreur, ou une chaîne vide. Écrit à côté puis remplace : une coupure ne laisse jamais un fichier à moitié écrit. */
  ecrire(texte) {
    if (!this.valide(texte)) return "sauvegarde illisible";
    try {
      fs.mkdirSync(this.chemin, { recursive: true });
      // Le fichier des parties précédentes est mis à l'abri une fois par lancement : une partie neuve ne l'écrase pas.
      if (!this.range) { if (fs.existsSync(this.fichier)) fs.copyFileSync(this.fichier, path.join(this.chemin, `b3d-partie-${fs.statSync(this.fichier).mtime.toISOString().slice(0, 10)}.json`)); this.range = true; }
      const neuf = `${this.fichier}.neuf`; fs.writeFileSync(neuf, texte); fs.renameSync(neuf, this.fichier);
      for (const n of fs.readdirSync(this.chemin).filter((x) => COPIE.test(x)).sort().slice(0, -JOURS)) fs.unlinkSync(path.join(this.chemin, n));
      return "";
    } catch (e) { return String(e?.code ?? e); }
  }
}
module.exports = { Dossier };
