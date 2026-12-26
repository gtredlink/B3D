/** Sous-menu de choix du véhicule : genre, catégories, recherche, tri et fiches comparables. */
import { prixVehicule } from "./valeur.ts";
import type { CapaciteEmport } from "./livraisons.ts";
import type { FicheMoto } from "./motos.ts";
import type { FicheVoiture } from "./voitures.ts";

type Genre = "moto" | "voiture";
type Tri = "categorie" | "puissance" | "masse" | "ratio" | "emport";

export interface OptionsShowroom {
  motos: readonly FicheMoto[];
  voitures: readonly FicheVoiture[];
  genre: Genre;
  genreActif: () => Genre;
  actif: () => string;
  choisir: (genre: Genre, id: string) => void;
  emport: (genre: Genre, id: string) => CapaciteEmport;
  fermer: () => void;
}

const $ = (id: string) => document.getElementById(id)!;
const puissance = (f: FicheMoto | FicheVoiture) => f.couple.reduce((m, [t, n]) => Math.max(m, (n * t) / 7023.5), 0);
const simple = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const hex = (c: number) => `#${c.toString(16).padStart(6, "0")}`;

let options: OptionsShowroom | null = null;
let genre: Genre = "voiture", categorie = "", branche = false;

export const showroomOuvert = () => options !== null;

/** Ouvre le sous-menu ; `null` le ferme. */
export function ouvrirShowroom(o: OptionsShowroom | null) {
  const precedent = options;
  options = o;
  $("showroom").hidden = !o;
  if (!o) { precedent?.fermer(); return; }
  if (!branche) {
    branche = true;
    $("sr-recherche").oninput = rendre;
    $("sr-tri").onchange = rendre;
    $("fermer-showroom").onclick = () => ouvrirShowroom(null);
  }
  genre = o.genre; categorie = "";
  ($("sr-recherche") as HTMLInputElement).value = "";
  rendre();
  document.querySelector<HTMLElement>("#sr-liste [aria-pressed=true]")?.scrollIntoView({ block: "center" });
}

function bouton(texte: string, actif: boolean, f: () => void) {
  const b = document.createElement("button");
  b.type = "button"; b.textContent = texte; b.setAttribute("aria-pressed", String(actif));
  b.onclick = () => { f(); rendre(); };
  return b;
}

function jauge(nom: string, valeur: string, part: number) {
  const l = document.createElement("span"), n = document.createElement("span"), v = document.createElement("strong"), j = document.createElement("i");
  l.className = "sr-jauge"; n.textContent = nom; v.textContent = valeur;
  j.style.setProperty("--part", `${Math.round(Math.max(0.03, Math.min(1, part)) * 100)}%`);
  l.append(n, v, j);
  return l;
}

function rendre() {
  if (!options) return;
  const o = options;
  const tous: readonly (FicheMoto | FicheVoiture)[] = genre === "moto" ? o.motos : o.voitures;
  const cherche = simple(($("sr-recherche") as HTMLInputElement).value.trim()), tri = ($("sr-tri") as HTMLSelectElement).value as Tri;
  // Rien dans cette famille mais un résultat dans l'autre : on y passe, plutôt que d'afficher une liste vide.
  const trouve = (f: FicheMoto | FicheVoiture) => simple(`${f.nom} ${f.categorie} ${f.architecture} ${f.description}`).includes(cherche);
  if (cherche && !tous.some(trouve) && (genre === "moto" ? o.voitures : o.motos).some(trouve)) { genre = genre === "moto" ? "voiture" : "moto"; categorie = ""; rendre(); return; }
  $("sr-genres").replaceChildren(
    bouton(`Voitures (${o.voitures.length})`, genre === "voiture", () => { genre = "voiture"; categorie = ""; }),
    bouton(`Motos (${o.motos.length})`, genre === "moto", () => { genre = "moto"; categorie = ""; }),
  );
  const comptes = new Map<string, number>();
  for (const f of tous) comptes.set(f.categorie, (comptes.get(f.categorie) ?? 0) + 1);
  $("sr-categories").replaceChildren(
    bouton("Toutes", !categorie, () => { categorie = ""; }),
    ...[...comptes].map(([c, n]) => bouton(`${c} (${n})`, c === categorie, () => { categorie = c; })),
  );

  const ordre = [...comptes.keys()], emport = (f: FicheMoto | FicheVoiture) => o.emport(genre, f.id);
  const liste = tous
    .filter((f) => (!categorie || f.categorie === categorie) && (!cherche || trouve(f)))
    .sort((a, b) => tri === "puissance" ? puissance(b) - puissance(a)
      : tri === "masse" ? a.masse - b.masse
      : tri === "ratio" ? a.masse / puissance(a) - b.masse / puissance(b)
      : tri === "emport" ? emport(b).poidsMaxKg - emport(a).poidsMaxKg
      : ordre.indexOf(a.categorie) - ordre.indexOf(b.categorie));

  const maxCh = genre === "moto" ? 235 : 1000, ref = genre === "moto" ? 1 : 1.6;
  $("sr-liste").replaceChildren(...liste.map((f) => {
    const ch = puissance(f), cap = emport(f), b = document.createElement("button");
    b.type = "button"; b.className = "sr-carte";
    b.setAttribute("aria-pressed", String(genre === o.genreActif() && f.id === o.actif()));
    b.style.setProperty("--teinte", hex(f.visuel.couleur));
    const tete = document.createElement("span"), nom = document.createElement("strong"), cat = document.createElement("em");
    tete.className = "sr-tete"; nom.textContent = f.nom; cat.textContent = f.categorie; tete.append(nom, cat);
    const arch = document.createElement("span"); arch.className = "sr-arch"; arch.textContent = f.architecture;
    const texte = document.createElement("span"); texte.className = "sr-texte"; texte.textContent = f.description;
    b.append(tete, arch, texte,
      jauge("Puissance", `${Math.round(ch)} ch`, Math.sqrt(ch / maxCh)),
      jauge("Poids/puissance", `${(f.masse / ch).toFixed(1).replace(".", ",")} kg/ch`, ref / (f.masse / ch) * 1.2),
      jauge("Emport", `${cap.tailleMax}, ${cap.poidsMaxKg} kg${genre === "voiture" && cap.passagers ? `, ${cap.passagers} pass.` : ""}`, Math.sqrt(cap.poidsMaxKg / (genre === "moto" ? 60 : 1300))),
    );
    const prix = document.createElement("span"); prix.className = "sr-prix"; prix.textContent = `Valeur ${prixVehicule(f).toLocaleString("fr-FR")} $`;
    b.append(prix);
    b.onclick = () => { o.choisir(genre, f.id); rendre(); };
    return b;
  }));
  if (!liste.length) {
    const p = document.createElement("p"); p.className = "liv-vide"; p.textContent = "Aucun véhicule ne correspond.";
    $("sr-liste").replaceChildren(p);
  }
}
