// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
// Mise à jour de l'application : le jeu lui-même (la page, ses cartes, ses sons) se télécharge en arrière-plan depuis les versions GitHub, se contrôle, puis sert au lancement suivant.
// L'enveloppe (Electron) ne change pas : si une version en demande une plus récente, le joueur est prévenu. Une version qui ne démarre pas est écartée, l'ancienne revient.
const fs = require("node:fs"), path = require("node:path"), zlib = require("node:zlib"), { createHash } = require("node:crypto");

const NUMERO = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/, TAILLE_MAX = 400e6;
/** a est-elle plus récente que b ? */
const plusRecente = (a, b) => { const x = a.split(".").map(Number), y = b.split(".").map(Number), i = x.findIndex((n, k) => n !== y[k]); return i >= 0 && x[i] > y[i]; };
const lire = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return null; } };

/** Déplie une archive tar (fichiers et dossiers simples) dans `vers`. Un chemin qui en sort, un lien ou un type inconnu fait tout refuser. */
function deplier(tar, vers) {
  let n = 0, i = 0; const champ = (d, l) => { const b = tar.subarray(i + d, i + d + l), z = b.indexOf(0); return b.toString("utf8", 0, z < 0 ? l : z); };
  while (i + 512 <= tar.length && tar[i]) {
    const tete = tar.subarray(i, i + 512); let somme = 0; for (let k = 0; k < 512; k++) somme += k >= 148 && k < 156 ? 32 : tete[k];
    if (parseInt(champ(148, 8), 8) !== somme) throw new Error("archive abîmée");
    const prefixe = champ(345, 155), nom = (prefixe ? prefixe + "/" : "") + champ(0, 100), taille = parseInt(champ(124, 12), 8) || 0, type = String.fromCharCode(tar[i + 156] || 48), f = path.resolve(vers, nom), rel = path.relative(vers, f);
    if (rel.startsWith("..") || path.isAbsolute(rel) || nom.includes("\\") || i + 512 + taille > tar.length) throw new Error("archive refusée");
    if (type === "5") fs.mkdirSync(f, { recursive: true });
    else if (type === "0" && rel) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, tar.subarray(i + 512, i + 512 + taille)); n++; }
    else throw new Error("archive refusée");
    i += 512 + Math.ceil(taille / 512) * 512;
  }
  return n;
}

class MiseAJour {
  /** `dossier` : où garder les versions reçues ; `livree` : dossier du jeu fourni avec l'application, de numéro `version` ; `prendre(url, max)` rend les octets. */
  constructor({ dossier, livree, version, prendre, source }) {
    this.dossier = dossier; this.livree = livree; this.hote = version; this.prendre = prendre; this.source = source;
    /** Ce que le jeu affiche : rien, « recherche », « prete » (au prochain lancement) ou « application » (à télécharger à la main). */
    this.etat = { genre: "", version: "" }; this.version = version; this.auJour = false;
  }
  get memo() { return path.join(this.dossier, "etat.json"); }
  noter(m) { fs.mkdirSync(this.dossier, { recursive: true }); fs.writeFileSync(this.memo + ".neuf", JSON.stringify(m)); fs.renameSync(this.memo + ".neuf", this.memo); }
  /** Au lancement : le dossier à servir. Une version reçue dont deux démarrages de suite n'aboutissent pas est écartée (un seul : le joueur a pu fermer tout de suite). */
  choisir() {
    try {
      const m = lire(this.memo); if (!m) return this.livree;
      if (m.lancee >= 2) { m.ecartee = m.version; m.version = ""; m.lancee = 0; this.noter(m); }
      const d = path.join(this.dossier, String(m.version)), bonne = NUMERO.test(m.version) && plusRecente(m.version, this.hote) && fs.existsSync(path.join(d, "index.html"));
      for (const n of fs.readdirSync(this.dossier)) if (n !== "etat.json" && !(bonne && n === m.version)) fs.rmSync(path.join(this.dossier, n), { recursive: true, force: true });
      if (!bonne) return this.livree;
      this.noter({ ...m, lancee: (Number(m.lancee) || 0) + 1 }); this.version = m.version; return d;
    } catch { return this.livree; }
  }
  /** La page a démarré : cette version est bonne. */
  demarree() { try { const m = lire(this.memo); if (m?.lancee) this.noter({ ...m, lancee: 0 }); } catch { /* disque refusé : elle sera écartée au prochain lancement */ } }
  /** Cherche, télécharge, contrôle, range. Rien n'est remplacé tant que tout n'est pas là. */
  async chercher() {
    if (this.occupe) return this.etat; this.occupe = true;
    try {
      const v = JSON.parse((await this.prendre(`${this.source}/latest/download/B3D-version.json`, 1e4)).toString("utf8")), n = String(v.version), m = lire(this.memo) ?? {};
      if (!NUMERO.test(n) || !plusRecente(n, this.version) || m.ecartee === n) return this.etat;
      if (!NUMERO.test(v.bureau) || plusRecente(v.bureau, this.hote)) { this.etat = { genre: "application", version: n }; return this.etat; }
      if (m.version === n) { this.etat = { genre: "prete", version: n }; return this.etat; }
      this.etat = { genre: "recherche", version: n }; const base = `${this.source}/download/v${n}`;
      const attendu = /^([0-9a-f]{64}) [ *]B3D-jeu\.tar\.gz$/m.exec((await this.prendre(`${base}/SHA256SUMS.txt`, 1e4)).toString("utf8"))?.[1], gz = await this.prendre(`${base}/B3D-jeu.tar.gz`, TAILLE_MAX);
      if (!attendu || createHash("sha256").update(gz).digest("hex") !== attendu) throw new Error("fichier incomplet");
      const d = path.join(this.dossier, n), t = d + ".neuf"; fs.rmSync(t, { recursive: true, force: true }); fs.mkdirSync(t, { recursive: true });
      deplier(zlib.gunzipSync(gz, { maxOutputLength: TAILLE_MAX }), t);
      if (lire(path.join(t, "version.json"))?.version !== n || !fs.existsSync(path.join(t, "index.html"))) throw new Error("version inattendue");
      fs.rmSync(d, { recursive: true, force: true }); fs.renameSync(t, d); this.noter({ version: n, lancee: 0, ecartee: m.ecartee }); this.etat = { genre: "prete", version: n };
    } catch (e) { this.etat = { genre: "", version: "" }; this.erreur = String(e); } finally { this.occupe = false; }
    return this.etat;
  }
}
module.exports = { MiseAJour, deplier, plusRecente };
