// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
// Traduction de l'interface. Le français est la langue source : les dictionnaires (src/langues/*.ts)
// sont indexés par le texte français, et un observateur du DOM traduit ce que le jeu écrit.

import { charte, reseau } from "./charte.ts";

export const LANGUES = ["fr", "en", "es", "it", "de", "pt"] as const;
export type Langue = (typeof LANGUES)[number];
export type ChoixLangue = Langue | "auto";
export type Dictionnaire = Record<string, string>;
export const NOMS_LANGUES: Record<Langue, string> = { fr: "Français", en: "English", es: "Español", it: "Italiano", de: "Deutsch", pt: "Português" };
export const CLE_LANGUE = "b3d.langue";

export const CHARGEURS: Record<Exclude<Langue, "fr">, () => Promise<{ default: Dictionnaire }>> = {
  en: () => import("./langues/en.ts"),
  es: () => import("./langues/es.ts"),
  it: () => import("./langues/it.ts"),
  de: () => import("./langues/de.ts"),
  pt: () => import("./langues/pt.ts"),
};

/** Première langue du navigateur que le jeu connaît ; français sinon. */
export function detecter(preferees: readonly string[]): Langue {
  for (const p of preferees) {
    const c = p.toLowerCase().split(/[-_]/)[0] as Langue;
    if (LANGUES.includes(c)) return c;
  }
  return "fr";
}

// --- Traduction pure
/** Gabarit « … {0} … » compilé. `repere` : son plus long morceau fixe, pour écarter vite les textes sans rapport. */
interface Gabarit { re: RegExp; rangs: number[]; repere: string; poids: number; sortie: string }

let langue: Langue = "fr", dico: Dictionnaire = {}, gabarits: Gabarit[] = [];
const memoire = new Map<string, string>();
const NOMBRE = "([\\d\\s.,:/×+−\\-~∞–]+?)", LIBRE = "([\\s\\S]+?)";
const echapper = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function compiler(cle: string, sortie: string): Gabarit {
  const morceaux = cle.split(/\{(\d)\}/), fixes = morceaux.filter((_, i) => i % 2 === 0), poids = fixes.join("").length;
  // Un trou suivi d'une unité, un comptage (« {0} stations ») ou un gabarit presque sans lettres n'accepte que des nombres.
  const nu = (fixes.join("").match(/\p{L}/gu)?.length ?? 0) < 3 || /^\{0\} \p{L}+$/u.test(cle) || cle === "{0} sur {1}";
  const trou = (suivant: string) => (nu || /^ (€|%|km|kg|ch|m|s)(?!\p{L})/u.test(suivant) ? NOMBRE : LIBRE);
  return {
    re: new RegExp(`^${morceaux.map((m, i) => (i % 2 ? trou(morceaux[i + 1]) : echapper(m))).join("")}$`),
    rangs: morceaux.filter((_, i) => i % 2 === 1).map(Number),
    repere: fixes.reduce((a, b) => (b.length > a.length ? b : a), ""), poids, sortie,
  };
}

export function definirDictionnaire(l: Langue, d: Dictionnaire) {
  langue = l; dico = l === "fr" ? {} : d; memoire.clear();
  gabarits = Object.entries(dico).filter(([c]) => /\{\d\}/.test(c)).map(([c, v]) => compiler(c, v)).sort((a, b) => b.poids - a.poids);
}

const connu = (s: string) => (Object.hasOwn(dico, s) ? dico[s] : undefined);

function traduire(s: string, profondeur = 0): string {
  // Sans mot d'au moins deux lettres (chronos, vitesses), rien à traduire.
  if (profondeur > 6 || !/\p{L}{2}|^[A-Za-zÀ-ÿ]/u.test(s) && !s.includes("{")) return s;
  const direct = connu(s);
  if (direct !== undefined) return direct;
  const suite = (x: string) => traduire(x, profondeur + 1);
  // Une description (longue phrase) ne doit jamais être traduite par bribes au gré d'un petit gabarit.
  const prose = s.length > 60 && s.endsWith(".");
  for (const g of gabarits) {
    if (!s.includes(g.repere) || (prose && g.poids < 15)) continue;
    const m = g.re.exec(s);
    // Un trou n'avale jamais la phrase suivante : « … par courrier • Dégâts … par courrier » se coupe d'abord au point.
    if (!m || (!g.repere.includes(" • ") && m.some((x, i) => i > 0 && x.includes(" • ")))) continue;
    const args: string[] = [];
    g.rangs.forEach((rang, i) => { args[rang] = liste(m[i + 1], profondeur + 1); });
    return g.sortie.replace(/\{(\d)\}/g, (_, n) => args[Number(n)] ?? "");
  }
  // « vidange et révision » au milieu d'une phrase
  if (s.length > 3 && /^\p{Ll}/u.test(s)) {
    const majuscule = connu(s[0].toUpperCase() + s.slice(1));
    if (majuscule !== undefined) return langue === "de" ? majuscule : majuscule[0].toLowerCase() + majuscule.slice(1);
  }
  // Phrases assemblées : chaque morceau se traduit seul.
  for (const sep of ["\n", " • ", " · ", " — "]) {
    if (s.includes(sep)) return s.split(sep).map(suite).join(sep);
  }
  if (prose) return s;
  const fleche = /^([↗★] )([\s\S]+)$/.exec(s);
  if (fleche) return fleche[1] + suite(fleche[2]);
  const parenthese = /^([\s\S]+?) \(([^()]*)\)$/.exec(s);
  if (parenthese) return `${suite(parenthese[1])} (${liste(parenthese[2], profondeur + 1)})`;
  for (const sep of [" : ", " ou "]) {
    const i = s.indexOf(sep);
    if (i <= 0) continue;
    const a = s.slice(0, i), b = s.slice(i + sep.length), ta = suite(a), tb = suite(b);
    if (ta === a && tb === b) continue;
    if (sep === " ou ") return `${ta} ${connu("ou") ?? "ou"} ${tb}`;
    return `${ta}: ${tb}`;
  }
  return s;
}

/** Argument d'un gabarit : texte seul, ou énumération séparée par des virgules. */
function liste(s: string, profondeur: number): string {
  const r = traduire(s, profondeur);
  if (r !== s || !s.includes(", ")) return r;
  return s.split(", ").map((x) => (x.endsWith("…") ? `${traduire(x.slice(0, -1), profondeur)}…` : traduire(x, profondeur))).join(", ");
}

/** Texte français → langue active. Ce qui est inconnu (noms propres, descriptions) revient tel quel. */
export function t(texte: string): string {
  if (langue === "fr") return reseau(texte);
  let r = memoire.get(texte);
  if (r !== undefined) return r;
  const [, avant, coeur, apres] = /^(\s*)([\s\S]*?)(\s*)$/.exec(texte)!;
  r = reseau(coeur ? avant + traduire(coeur) + apres : texte);
  // Les textes à nombres changent sans cesse : la mémoire reste bornée.
  if (memoire.size >= 4000) memoire.clear();
  memoire.set(texte, r);
  return r;
}

// --- Page
/** Texte français d'origine et ce qu'on a écrit à sa place. */
interface Trace { o: string; v: string }
const ATTRIBUTS = ["aria-label", "title", "placeholder"];
const IGNORES = "#mesures, script, style, svg, [translate=no]";
const textes = new WeakMap<Text, Trace>(), attributs = new WeakMap<Element, Record<string, Trace>>();

function traduireTexte(n: Text) {
  if (n.parentElement?.closest(IGNORES)) return;
  const m = textes.get(n), o = m && n.data === m.v ? m.o : n.data, v = t(o);
  textes.set(n, { o, v });
  if (n.data !== v) n.data = v;
}
function traduireAttribut(e: Element, nom: string) {
  const actuel = e.getAttribute(nom);
  if (actuel === null || e.closest(IGNORES)) return;
  const traces = attributs.get(e) ?? {}, m = traces[nom], o = m && actuel === m.v ? m.o : actuel, v = t(o);
  traces[nom] = { o, v };
  attributs.set(e, traces);
  if (actuel !== v) e.setAttribute(nom, v);
}
function parcourir(n: Node) {
  if (n.nodeType === 3) return traduireTexte(n as Text);
  if (n.nodeType !== 1) return;
  const e = n as Element;
  if (e.matches(IGNORES)) return;
  for (const a of ATTRIBUTS) if (e.hasAttribute(a)) traduireAttribut(e, a);
  for (let c = e.firstChild; c; c = c.nextSibling) parcourir(c);
}

let observateur: MutationObserver | null = null;
/** Ne traite que ce qui a été ajouté ou modifié ; nos propres écritures sont reconnues à leur trace. */
function observer() {
  observateur ??= new MutationObserver((liste) => {
    for (const m of liste) {
      if (m.type === "childList") m.addedNodes.forEach(parcourir);
      else if (m.type === "characterData") traduireTexte(m.target as Text);
      else traduireAttribut(m.target as Element, m.attributeName!);
    }
  });
  observateur.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTS });
}

/** Les textes dessinés (tableau de bord, grande carte) passent aussi par t(). */
function traduireToile(c: CanvasRenderingContext2D) {
  const plein = c.fillText.bind(c), contour = c.strokeText.bind(c), mesure = c.measureText.bind(c);
  c.fillText = (s: string, x: number, y: number, l?: number) => (l === undefined ? plein(t(s), x, y) : plein(t(s), x, y, l));
  c.strokeText = (s: string, x: number, y: number, l?: number) => (l === undefined ? contour(t(s), x, y) : contour(t(s), x, y, l));
  c.measureText = (s: string) => mesure(t(s));
}

let choix: ChoixLangue = "auto";
async function appliquer() {
  const voulue = choix === "auto" ? detecter(navigator.languages ?? [navigator.language]) : choix;
  const d = voulue === "fr" ? {} : await CHARGEURS[voulue]().then((m) => m.default).catch(() => null);
  // Fichier introuvable, ou autre choix fait pendant le chargement.
  if (!d || voulue !== (choix === "auto" ? detecter(navigator.languages ?? [navigator.language]) : choix)) return;
  observateur?.disconnect();
  definirDictionnaire(voulue, d);
  document.documentElement.lang = voulue;
  parcourir(document.body);
  if (voulue !== "fr" || charte() === "ad") observer();
}

function selecteur() {
  const zone = document.getElementById("langues");
  if (!zone) return;
  const boutons = (["auto", ...LANGUES] as ChoixLangue[]).map((c) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = c === "auto" ? "Automatique" : NOMS_LANGUES[c];
    b.setAttribute("aria-pressed", String(c === choix));
    b.onclick = () => {
      choix = c;
      try { localStorage.setItem(CLE_LANGUE, c); } catch { /* stockage refusé */ }
      for (const x of boutons) x.setAttribute("aria-pressed", String(x === b));
      void appliquer();
    };
    return b;
  });
  zone.replaceChildren(...boutons);
}

/** À appeler une fois, après la création du tableau de bord. */
export function initLangues() {
  try {
    const lu = localStorage.getItem(CLE_LANGUE) as ChoixLangue | null;
    if (lu && (lu === "auto" || LANGUES.includes(lu))) choix = lu;
  } catch { /* stockage refusé */ }
  selecteur();
  for (const id of ["hud", "canvas-grande-carte"]) {
    const c = (document.getElementById(id) as HTMLCanvasElement | null)?.getContext("2d");
    if (c) traduireToile(c);
  }
  addEventListener("languagechange", () => { if (choix === "auto") void appliquer(); });
  void appliquer();
}
