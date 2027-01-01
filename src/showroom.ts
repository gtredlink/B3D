// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Sous-menu de choix du véhicule : genre, pays, catégories, recherche, tri et fiches comparables. */
import { cheminMiniature } from "./charte.ts";
import { type Annonce, montantOffre } from "./revente.ts";
import { modelesDe } from "./concessions.ts";
import { elementLogo } from "./logos.ts";
import { MARQUES, MARQUES_PRETEES, marqueDe } from "./marques.ts";
import { compterFiltres, correspond, DRAPEAUX, filtrer, paysDe, simple, type Genre } from "./pays.ts";
import { prixVehicule } from "./valeur.ts";
import { anneesDe, auCatalogue, ETATS, offresDe, type Offre } from "./marche.ts";
import { boitesDe, caisseDe, cleFamille, motorisations, parGeneration, regrouper, versionDe } from "./familles.ts";
import { paletteUsine, type ChoixUsine, type Teinte } from "./teintesUsine.ts";
import { fiabiliteDe, motFiabilite } from "./fiabilite.ts";
import { Favoris } from "./favoris.ts";
import { nomElement } from "./devis.ts";
import { bilanCarnet, elecsDe } from "./pannes.ts";
import type { Carnet } from "./usure.ts";
import type { CapaciteEmport } from "./livraisons.ts";
import type { FicheMoto } from "./motos.ts";
import type { FicheVoiture } from "./voitures.ts";

type Tri = "categorie" | "marque" | "prix" | "puissance" | "masse" | "ratio" | "emport";

export interface OccasionOfferte {
  id: string; prix: number; carnet: Carnet;
  /** Texte du vendeur, à la place du bilan honnête. */
  texte?: readonly string[]; bosses?: number;
  /** Vendeur douteux : ce que l'on sent à l'essai, gratuit, et ce que dit le contrôle payant. */
  essai?: readonly string[]; controle?: { prix: number; constat: readonly string[] };
}
export interface OptionsShowroom {
  motos: readonly FicheMoto[];
  voitures: readonly FicheVoiture[];
  genre: Genre;
  genreActif: () => Genre;
  actif: () => string;
  /** Compteur d'un véhicule déjà conduit ou possédé. */
  kilometrage?: (genre: Genre, id: string) => number;
  choisir: (genre: Genre, id: string) => void;
  /** Véhicule prêté : ni achat ni revente, on le prend et on le rend. */
  prete?: (f: FicheMoto | FicheVoiture) => boolean;
  emport: (genre: Genre, id: string) => CapaciteEmport;
  /** `roule` : un véhicule vient d'être pris, on part avec. */
  fermer: (roule: boolean) => void;
  /** Bac à sable : pose la teinte et les jantes choisies avant de prendre le volant. */
  peindre?: (genre: Genre, id: string, choix: ChoixUsine) => void;
  /** Campagne : argent en poche et véhicules achetés. Absent en bac à sable, où tout est débloqué. */
  achat?: { credits: () => number; possede: (genre: Genre, id: string) => boolean; acheter: (genre: Genre, id: string, occasion?: OccasionOfferte, prix?: number, usine?: ChoixUsine) => boolean; premier: () => boolean; /** Véhicules à soi et places chez soi. */ places?: () => { pris: number; total: number }; /** Garage plein : le véhicule conduit, repris en échange. */ echange?: () => { nom: string; prix: number } | null; payer?: (prix: number) => boolean;
    /** Revente depuis « Mes véhicules » ; `null` pour le dernier, qu'on garde. */
    revente?: (genre: Genre, id: string) => { reprise: number; estime: number; annonce?: Annonce; vendre: (prix: number) => void; annoncer: (oui: boolean) => void } | null };
  /** En concession : seulement les modèles de ces marques, et l'occasion du moment. */
  /** Premier achat : petites annonces d'occasion, moins chères que le neuf. */
  annonces?: (genre: Genre) => readonly OccasionOfferte[];
  chez?: { nom: string; marques: readonly string[]; couleur: number; occasion?: OccasionOfferte | null;
    /** Vendeur d'occasions : ces véhicules-là et rien d'autre. */
    lot?: readonly OccasionOfferte[] };
}

/** Année de mise en circulation, en tête du kilométrage. */
const duMillesime = (c: Carnet) => (c.annee ? `${Math.floor(c.annee)}, ` : "");
/** Annonce d'une occasion : ce que l'acheteur voit avant de payer. */
export function annonce(genre: Genre, f: FicheMoto | FicheVoiture, c: Carnet): string {
  const e = Boolean((f as FicheVoiture).electrique), h = e || Boolean((f as FicheVoiture).hybride), { fatigues, refaits } = bilanCarnet(c, genre, elecsDe(genre, f.id));
  const noms = (l: typeof fatigues) => l.map((k) => nomElement(k, e, h).toLowerCase()).join(", ").replace("abs", "ABS");
  return [`Occasion, ${duMillesime(c)}${c.km.toLocaleString("fr-FR")} km`, fatigues.length ? `À prévoir : ${noms(fatigues)}` : "Révisée, pièces entamées mais bonnes", ...(refaits.length ? [`Refait récemment : ${noms(refaits)}`] : [])].join(" • ");
}
const $ = (id: string) => document.getElementById(id)!;
const puissance = (f: FicheMoto | FicheVoiture) => f.couple.reduce((m, [t, n]) => Math.max(m, (n * t) / 7023.5), 0);
const hex = (c: number) => `#${c.toString(16).padStart(6, "0")}`;

let options: OptionsShowroom | null = null;
let genre: Genre = "voiture", categorie = "", marque = "", pays = "", branche = false, vue: "tous" | "favoris" | "miens" | "portee" | "occasions" = "tous", aConfirmer = "", ouverte = "", quand = 0;
/** Filtre déroulé sous le bandeau : un seul à la fois, aucun à l'ouverture. */
let deroule: "" | "type" | "pays" | "marque" = "";
const favoris = new Favoris((() => { try { return localStorage; } catch { return null; } })());
/** Version et teintes retenues tant que le menu reste ouvert, par famille et par véhicule. */
const versions = new Map<string, string>(), teintes = new Map<string, ChoixUsine>();
/** Tri gardé d'une visite à l'autre. */
const CLE_TRI = "b3d.showroom.tri";

/** Offres d'un modèle au moment de l'ouverture : elles ne changent pas pendant qu'on hésite. */
const offresModele = (g: Genre, f: FicheMoto | FicheVoiture): Offre[] => offresDe(g, f.id, prixVehicule(f), quand);
const des = (g: Genre, f: FicheMoto | FicheVoiture) => Math.min(...offresModele(g, f).map((x) => x.prix));

export const showroomOuvert = () => options !== null;

/** Ouvre le sous-menu ; `null` le ferme, et `roule` dit qu'un véhicule vient d'être pris. */
export function ouvrirShowroom(o: OptionsShowroom | null, roule = false) {
  // Une partie qui commence n'a pas encore de véhicule : on ne sort pas sans en avoir acheté un.
  if (!o && options?.achat?.premier()) return;
  const precedent = options;
  options = o;
  $("showroom").hidden = !o;
  if (!o) { precedent?.fermer(roule); return; }
  if (!branche) {
    branche = true;
    $("sr-recherche").oninput = rendre;
    const tri = $("sr-tri") as HTMLSelectElement; let garde = ""; try { garde = localStorage.getItem(CLE_TRI) ?? ""; } catch { /* stockage refusé */ }
    if ([...tri.options].some((q) => q.value === garde)) tri.value = garde;
    tri.onchange = () => { try { localStorage.setItem(CLE_TRI, tri.value); } catch { /* stockage refusé */ } rendre(); };
    $("fermer-showroom").onclick = () => ouvrirShowroom(null);
  }
  genre = o.genre; categorie = ""; marque = ""; pays = ""; aConfirmer = ""; ouverte = ""; deroule = ""; quand = Date.now(); favoris.relire(); if (o.chez) vue = "tous"; versions.clear(); teintes.clear(); vue = o.achat?.premier() && !o.chez ? "portee" : "tous";
  ($("sr-recherche") as HTMLInputElement).value = "";
  rendre();
  // En concession, on commence en haut : l'occasion du moment s'y trouve.
  // Ailleurs, le véhicule du moment est présélectionné : valider deux fois le reprend tel quel.
  const actuel = document.querySelector<HTMLElement>("#sr-liste .sr-carte[aria-pressed=true]"); if (o.chez) $("sr-liste").scrollTop = 0; else { actuel?.scrollIntoView({ block: "center" }); actuel?.focus({ preventScroll: true }); }
}

function bouton(texte: string, actif: boolean, f: () => void) {
  const b = document.createElement("button");
  b.type = "button"; b.textContent = texte; b.setAttribute("aria-pressed", String(actif));
  b.onclick = () => { f(); rendre(); };
  return b;
}

function drapeau(pays: string) {
  const s = document.createElement("span"); s.className = "sr-drapeau"; s.setAttribute("aria-hidden", "true");
  s.innerHTML = `<svg viewBox="0 0 18 12" width="18" height="12">${DRAPEAUX[pays] ?? ""}</svg>`;
  return s;
}

/** Petit écran : un filtre choisi referme le panneau, la liste reprend sa place. */
const plier = () => { if (innerWidth <= 640 || innerHeight <= 480) deroule = ""; };

/** Remet tous les filtres à zéro, recherche comprise. */
function effacer() {
  categorie = ""; marque = ""; pays = ""; vue = "tous";
  ($("sr-recherche") as HTMLInputElement).value = "";
  rendre();
}

function jauge(nom: string, valeur: string, part: number) {
  const l = document.createElement("span"), n = document.createElement("span"), v = document.createElement("strong"), j = document.createElement("i");
  l.className = "sr-jauge"; n.textContent = nom; v.textContent = valeur;
  j.style.setProperty("--part", `${Math.round(Math.max(0.03, Math.min(1, part)) * 100)}%`);
  l.append(n, v, j);
  return l;
}

function titre(nom: string) {
  const t = document.createElement("strong"); t.className = "sr-titre-choix"; t.textContent = nom;
  return t;
}
function choixBoutons(nom: string, liste: readonly (readonly [string, boolean, () => void])[]) {
  const z = document.createElement("div"); z.className = "sr-choix"; z.setAttribute("role", "group"); z.setAttribute("aria-label", nom);
  for (const [i, [texte, actif, f]] of liste.entries()) {
    const b = bouton(texte, actif, () => { aConfirmer = ""; f(); }); b.dataset.choix = `${nom}:${i}`;
    b.onclick = () => { aConfirmer = ""; f(); rendre(); document.querySelector<HTMLElement>(`#sr-choix [data-choix="${nom}:${i}"]`)?.focus(); };
    z.append(b);
  }
  return [titre(nom), z];
}

/** Nuancier d'usine : « d'origine » puis les teintes, et les jantes de même. Replié pour un véhicule sans déclinaison. */
function nuancier(g: Genre, f: FicheMoto | FicheVoiture, ouvert: boolean) {
  const d = document.createElement("details"), s = document.createElement("summary"), p = paletteUsine(g, f.id), c = teintes.get(f.id) ?? { couleur: null, jantes: null };
  d.className = "sr-couleurs"; d.open = deplie.get(f.id) ?? ouvert; s.textContent = "Couleur et jantes"; d.append(s);
  d.ontoggle = () => { deplie.set(f.id, d.open); };
  const rangee = (champ: "couleur" | "jantes", nom: string, origine: number, l: readonly Teinte[]) => {
    const z = document.createElement("div"); z.className = "sr-pastilles"; z.setAttribute("role", "group"); z.setAttribute("aria-label", nom);
    for (const x of [{ nom: "D'origine", hex: origine, choix: null as number | null }, ...l.map((y) => ({ ...y, choix: y.hex as number | null }))]) {
      const b = document.createElement("button"); b.type = "button"; b.dataset.teinte = `${champ}:${x.choix}`; b.title = x.nom; b.setAttribute("aria-label", `${nom} : ${x.nom}`);
      b.setAttribute("aria-pressed", String(c[champ] === x.choix)); b.style.setProperty("--pastille", hex(x.hex)); b.classList.toggle("sr-origine", x.choix === null);
      b.onclick = () => { teintes.set(f.id, { ...c, [champ]: x.choix }); rendre(); document.querySelector<HTMLElement>(`#sr-choix [data-teinte="${champ}:${x.choix}"]`)?.focus(); };
      z.append(b);
    }
    const t = document.createElement("span"); t.textContent = `${nom} : ${l.find((y) => y.hex === c[champ])?.nom ?? "d'origine"}`; t.className = "sr-nom-teinte";
    d.append(t, z);
  };
  rangee("couleur", "Couleur", f.visuel.couleur, p.couleurs);
  const jantes = (f.visuel as { jantes?: number }).jantes; if (jantes !== undefined) rangee("jantes", "Jantes", jantes, p.jantes);
  return d;
}
/** Nuanciers ouverts ou fermés à la main. */
const deplie = new Map<string, boolean>();

/** Ce qui distingue une version d'une autre, avant de payer. */
function chiffres(f: FicheMoto | FicheVoiture, prix: string) {
  const v = f as FicheVoiture, x = f.famille!, l = document.createElement("dl"); l.className = "sr-chiffres";
  const ligne = (nom: string, valeur: string) => { const t = document.createElement("dt"), d = document.createElement("dd"); t.textContent = nom; d.textContent = valeur; l.append(t, d); };
  ligne("Puissance", `${Math.round(puissance(f))} ch`);
  if (x.zeroCent) ligne("0 à 100 km/h", `${x.zeroCent.toLocaleString("fr-FR")} s`);
  if (x.conso) ligne("Consommation", `${x.conso.toLocaleString("fr-FR")} ${v.electrique ? "kWh" : "L"}/100 km`);
  if (x.boite) ligne("Boîte", x.boite);
  if (v.transmission) ligne("Transmission", { traction: "Traction", propulsion: "Propulsion", integrale: "Intégrale" }[v.transmission]);
  ligne("Prix", prix);
  return l;
}

/** Essais et contrôles déjà faits sur les annonces du moment. */
const verifies = new Set<string>();

function rendre() {
  if (!options) return;
  const o = options;
  const chez = o.chez, tous: readonly (FicheMoto | FicheVoiture)[] = chez?.lot ? ((genre === "moto" ? o.motos : o.voitures) as readonly (FicheMoto | FicheVoiture)[]).filter((f) => chez.lot!.some((x) => x.id === f.id)) : chez ? modelesDe(chez, (genre === "moto" ? o.motos : o.voitures) as readonly (FicheMoto | FicheVoiture)[]) : genre === "moto" ? o.motos : o.voitures;
  const cherche = simple(($("sr-recherche") as HTMLInputElement).value.trim()), tri = ($("sr-tri") as HTMLSelectElement).value as Tri;
  // Rien dans cette famille mais un résultat dans l'autre : on y passe, plutôt que d'afficher une liste vide.
  const trouve = (f: FicheMoto | FicheVoiture) => correspond(f, cherche);
  if (!chez && cherche && !tous.some(trouve) && (genre === "moto" ? o.voitures : o.motos).some(trouve)) { genre = genre === "moto" ? "voiture" : "moto"; categorie = ""; marque = ""; rendre(); return; }
  // Le pays choisi reste en changeant de genre, s'il y est représenté.
  $("sr-genres").replaceChildren(
    bouton(`Voitures (${regrouper(o.voitures).length})`, genre === "voiture", () => { genre = "voiture"; categorie = ""; marque = ""; }),
    bouton(`Motos (${regrouper(o.motos).length})`, genre === "moto", () => { genre = "moto"; categorie = ""; marque = ""; }),
  );
  const a = o.achat, a_moi = (g: Genre, f: FicheMoto | FicheVoiture) => !a || a.possede(g, f.id), portee = (g: Genre, f: FicheMoto | FicheVoiture) => !a || (!o.prete?.(f) && !a.possede(g, f.id) && des(g, f) <= a.credits());
  const compter = (test: typeof a_moi) => o.voitures.filter((f) => test("voiture", f)).length + o.motos.filter((f) => test("moto", f)).length;
  const P = a?.places?.(), plein = Boolean(P && P.pris >= P.total), echange = plein ? a?.echange?.() ?? null : null, bloque = plein && !echange;
  $("fermer-showroom").hidden = a?.premier() ?? false;
  $("sr-titre").textContent = a ? `${a.premier() ? "Votre premier véhicule" : "Véhicules"} : ${a.credits().toLocaleString("fr-FR")} € en poche${P && !a.premier() ? ` • ${plein ? "Garage plein" : "Garage"} : ${P.pris}/${P.total}` : ""}` : "Choisir un véhicule";
  // En concession, une seule famille et quelques marques : pas de choix de genre ni de pays, et les catégories seulement si la liste est longue.
  $("sr-genres").hidden = !!chez; const sans = { type: !!chez && tous.length < 7, pays: !!chez, marque: !!chez && chez.marques.length < 2 }; if (deroule && sans[deroule]) deroule = "";
  $("sr-plus").hidden = !deroule; $("sr-categories").hidden = deroule !== "type"; $("sr-pays").hidden = deroule !== "pays"; $("sr-marque").hidden = deroule !== "marque";
  document.querySelector<HTMLElement>(".showroom-boite")!.style.borderTop = chez ? `8px solid ${hex(chez.couleur)}` : "";
  if (chez) $("sr-titre").textContent = a ? `${chez.nom} : ${a.credits().toLocaleString("fr-FR")} € en poche` : chez.nom;
  if (chez) $("sr-titre").prepend(...chez.marques.slice(0, 6).map((m) => elementLogo(m, 34)));
  const annonces = a?.premier() && !chez ? o.annonces?.(genre) ?? [] : []; if (vue === "occasions" && !annonces.length) vue = "tous";
  const aimes = bouton(`★ Favoris (${compter((g, f) => favoris.a(g, f.id))})`, vue === "favoris", () => { vue = "favoris"; if (!tous.some((f) => favoris.a(genre, f.id)) && (genre === "moto" ? o.voitures : o.motos).some((f) => favoris.a(genre === "moto" ? "voiture" : "moto", f.id))) genre = genre === "moto" ? "voiture" : "moto"; categorie = marque = pays = ""; $("sr-liste").scrollTop = 0; });
  const voirTout = bouton("Tout voir", vue === "tous" && !categorie && !pays && !marque, () => { vue = "tous"; categorie = marque = pays = ""; });
  /** Type, pays et marque : chacun déroule son détail sous le bandeau, et garde à la place de son nom le choix fait. */
  const volets = (["type", "pays", "marque"] as const).filter((v) => !sans[v]).map((v) => {
    const b = bouton("", false, () => { deroule = deroule === v ? "" : v; }); b.removeAttribute("aria-pressed"); b.className = "sr-deroule"; b.dataset.volet = v;
    b.setAttribute("aria-expanded", String(deroule === v)); b.setAttribute("aria-controls", "sr-plus"); return b;
  });
  if (chez) $("sr-filtres").replaceChildren(...volets);
  else if (!a) $("sr-filtres").replaceChildren(voirTout, aimes, ...volets);
  else {
    const n = [compter(a_moi), regrouper(o.voitures.filter((f) => portee("voiture", f))).length + regrouper(o.motos.filter((f) => portee("moto", f))).length];
    $("sr-filtres").replaceChildren(
      voirTout, aimes, ...volets,
      ...(a.premier() ? [] : [bouton(`Mes véhicules (${n[0]})`, vue === "miens", () => { vue = "miens"; })]),
      ...(annonces.length ? [bouton(`Occasions (${annonces.length})`, vue === "occasions", () => { vue = "occasions"; })] : []),
      bouton(`À ma portée (${n[1]})`, vue === "portee", () => { vue = "portee"; }),
    );
  }
  // Les compteurs suivent la vue : en « Occasions », on compte les annonces, pas les modèles du jeu.
  const dansVue = (f: FicheMoto | FicheVoiture) => vue === "tous" || vue === "occasions" || (vue === "favoris" ? favoris.a(genre, f.id) : (vue === "miens" ? a_moi : portee)(genre, f));
  const proposees = vue === "occasions" ? annonces.flatMap((x) => tous.find((f) => f.id === x.id) ?? []) : tous.filter(dansVue);
  if (pays && !proposees.some((f) => paysDe(genre, f) === pays)) pays = "";
  if (categorie && !proposees.some((f) => f.categorie === categorie)) categorie = "";
  if (marque && !proposees.some((f) => f.marque === marque && (!pays || paysDe(genre, f) === pays))) marque = "";
  // Un choix devenu impossible dans cette vue s'efface aussi du bandeau.
  for (const b of volets) { const [nom, choisi] = { type: ["Type", categorie], pays: ["Pays", pays], marque: ["Marque", marque] }[b.dataset.volet as "type"]; b.textContent = choisi || nom; b.title = choisi ? `${nom} : ${choisi}` : ""; b.classList.toggle("actif", choisi !== ""); }
  // Une famille compte pour un seul modèle.
  const modeles = vue === "miens" || chez?.lot ? proposees : regrouper(proposees).map((g) => g[0]);
  const { categories: comptes, marques: parNom, pays: parPays } = compterFiltres(genre, modeles, { categorie, marque, pays, cherche });
  $("sr-categories").replaceChildren(
    bouton("Toutes", !categorie, () => { categorie = ""; plier(); }),
    ...[...comptes].map(([c, n]) => bouton(`${c} (${n})`, c === categorie, () => { categorie = c; plier(); })),
  );

  $("sr-pays").replaceChildren(
    bouton("Tous pays", !pays, () => { pays = ""; plier(); }),
    ...parPays.map(([p, n]) => {
      const b = bouton(`${p} (${n})`, p === pays, () => { pays = p; marque = ""; plier(); });
      b.prepend(drapeau(p));
      return b;
    }),
  );

  // Marques : par ordre alphabétique, avec le nombre de modèles
  const parMarque = [...MARQUES[genre], ...(genre === "voiture" ? MARQUES_PRETEES : [])].map((m) => [m.nom, parNom.get(m.nom) ?? 0] as const).filter(([, n]) => n > 0).sort((p, q) => p[0].localeCompare(q[0], "fr"));
  $("sr-marque").replaceChildren(
    bouton("Toutes les marques", !marque, () => { marque = ""; plier(); }),
    ...parMarque.map(([m, n]) => { const b = bouton(`${m} (${n})`, m === marque, () => { marque = m; plier(); }); b.prepend(elementLogo(m, 20)); return b; }),
  );

  const ordre = [...new Set(tous.map((f) => f.categorie))], emport = (f: FicheMoto | FicheVoiture) => o.emport(genre, f.id);
  const prixTri = (f: FicheMoto | FicheVoiture) => (o.prete?.(f) ? 0 : o.achat ? des(genre, f) : prixVehicule(f));
  const parPrix = tri === "prix" || vue === "portee" && tri === "categorie";
  /** Valeur d'une version pour le tri demandé : la plus petite d'abord. */
  const cle = (f: FicheMoto | FicheVoiture) => tri === "puissance" ? -puissance(f) : tri === "masse" ? f.masse : tri === "ratio" ? f.masse / puissance(f) : tri === "emport" ? -emport(f).poidsMaxKg : parPrix ? prixTri(f) : 0;
  const retenues = filtrer(genre, tous, { categorie, marque, pays, cherche })
    .filter(dansVue);
  // Dans « Mes véhicules », chaque exemplaire a sa carte ; ailleurs, une par famille.
  const lotSeul = !!chez?.lot || vue === "occasions", separes = vue === "miens" || !!chez?.lot;
  const groupes = separes ? retenues.map((f) => [f]) : regrouper(retenues);
  /** La famille entière, filtres mis à part : le choix propose toutes ses versions. */
  const famille = (f: FicheMoto | FicheVoiture) => (separes || !f.famille ? [f] : regrouper(tous).find((g) => cleFamille(g[0]) === cleFamille(f))!);
  /** Version montrée : celle qu'on a choisie, sinon celle qu'on conduit, sinon la vedette de la famille, sinon la meilleure pour le tri, sinon la moins chère. */
  const montree = (g: readonly (FicheMoto | FicheVoiture)[], l: readonly (FicheMoto | FicheVoiture)[] = g) => {
    const choisie = g.find((f) => f.id === versions.get(cleFamille(f)));
    if (choisie) return choisie;
    const meilleure = [...l].sort((p, q) => cle(p) - cle(q) || prixTri(p) - prixTri(q))[0];
    return (tri === "categorie" || tri === "marque" ? l.find((f) => genre === o.genreActif() && f.id === o.actif()) ?? l.find((f) => f.famille?.vedette) : undefined) ?? meilleure;
  };
  /** Marque puis modèle, les nombres dans l'ordre : les générations d'un modèle se suivent. */
  const parNomDe = (p: FicheMoto | FicheVoiture, q: FicheMoto | FicheVoiture) => p.nom.localeCompare(q.nom, "fr", { numeric: true });
  const range = groupes.map((l) => ({ l, tete: montree(l), valeur: Math.min(...l.map(cle)) }))
    .sort((a, b) => tri === "marque" ? (a.tete.marque ?? "").localeCompare(b.tete.marque ?? "", "fr") || parNomDe(a.tete, b.tete)
      : tri !== "categorie" || parPrix ? a.valeur - b.valeur
      : ordre.indexOf(a.tete.categorie) - ordre.indexOf(b.tete.categorie) || parNomDe(a.tete, b.tete));
  const liste = range.flatMap((x) => x.l);

  // Sur grand écran et téléphone couché, le volet n'est jamais vide : le véhicule du moment, sinon le premier de la liste.
  const cleDe = (x: (typeof range)[number]) => { const g = famille(x.l[0]), f = montree(g, x.l); return `${genre}:${g.length > 1 ? cleFamille(f) : f.id}`; }, cles = lotSeul ? [] : range.map(cleDe);
  if (ouverte && !cles.includes(ouverte)) ouverte = "";
  if (!ouverte && innerWidth > 640 && cles.length) ouverte = cles[Math.max(0, range.findIndex((x) => genre === o.genreActif() && famille(x.l[0]).some((f) => f.id === o.actif())))];

  const maxCh = genre === "moto" ? 235 : 1000, ref = genre === "moto" ? 1 : 1.6;
  const acheter = (f: FicheMoto | FicheVoiture, occ?: OccasionOfferte, prix?: number, usine?: ChoixUsine) => {
    if (!a!.acheter(genre, f.id, occ, prix, usine)) { rendre(); return; }
    o.choisir(genre, f.id); ouvrirShowroom(null, true);
  };
  /** Ce que montre le volet : rempli par la carte du véhicule choisi. */
  let volet: { fiche: HTMLElement; pied: HTMLElement; teinte: string; f: FicheMoto | FicheVoiture } | null = null;
  const carte = (f: FicheMoto | FicheVoiture, occ?: OccasionOfferte, groupe: readonly (FicheMoto | FicheVoiture)[] = [f]): HTMLElement => {
    // La carte d'une famille porte son nom commun ; le choix détaille la version.
    const plusieurs = groupe.length > 1;
    const ch = puissance(f), cap = emport(f), b = document.createElement("button");
    b.type = "button"; b.className = "sr-carte";
    b.setAttribute("aria-pressed", String(genre === o.genreActif() && groupe.some((x) => x.id === o.actif())));
    b.style.setProperty("--teinte", hex(f.visuel.couleur));
    const tete = document.createElement("span"), nom = document.createElement("strong"), cat = document.createElement("em");
    tete.className = "sr-tete"; nom.textContent = plusieurs ? `${f.marque ?? ""} ${f.famille!.nom}`.trim() : f.nom; cat.textContent = f.categorie; tete.append(...(f.marque ? [elementLogo(f.marque, 26)] : []), nom, cat);
    const arch = document.createElement("span"); arch.className = "sr-arch"; arch.textContent = o.prete?.(f) ? f.architecture : [marqueDe(genre, f.marque)?.pays, f.architecture, anneesDe(genre, f.id), `Fiabilité ${motFiabilite(fiabiliteDe(genre, f.id))}`, auCatalogue(genre, f.id) ? "" : "D'occasion seulement"].filter(Boolean).join(" • ");
    const texte = document.createElement("span"); texte.className = "sr-texte"; texte.textContent = f.description;
    if (plusieurs) { const sport = motorisations(groupe.filter((x) => x.famille?.sport)); texte.prepend(parGeneration(groupe) ? `${groupe.length} générations. ` : `${groupe.length} versions, ${motorisations(groupe).length} moteurs${sport.length ? `, dont ${sport.join(" et ")}` : ""}. `, ""); }
    const photo = document.createElement("img");
    photo.className = "sr-photo"; photo.alt = ""; photo.width = 360; photo.height = 200; photo.loading = "lazy"; photo.src = cheminMiniature(genre, f.id); photo.onerror = () => photo.remove();
    if (occ) { b.classList.add("sr-occasion"); cat.textContent = "Occasion"; texte.textContent = occ.texte ? [`Occasion, ${duMillesime(occ.carnet)}${occ.carnet.km.toLocaleString("fr-FR")} km`, ...occ.texte].join(" • ") : annonce(genre, f, occ.carnet); }
    const jauges = document.createElement("span"); jauges.className = "sr-jauges"; jauges.append(
      jauge("Puissance", `${Math.round(ch)} ch`, Math.sqrt(ch / maxCh)),
      jauge("Poids/puissance", `${(f.masse / ch).toFixed(1).replace(".", ",")} kg/ch`, ref / (f.masse / ch) * 1.2),
      jauge("Emport", `${cap.tailleMax}, ${cap.poidsMaxKg} kg${genre === "voiture" && cap.passagers ? `, ${cap.passagers} pass.` : ""}`, Math.sqrt(cap.poidsMaxKg / (genre === "moto" ? 60 : 1300))),
    );
    let tete2 = tete;
    if (occ) { cat.remove(); texte.prepend(`${Math.round(ch)} ch, ${f.masse.toLocaleString("fr-FR")} kg. `); b.append(photo, tete, texte); }
    else {
      // Dans la liste, l'essentiel seulement : le reste est dans le volet du véhicule choisi.
      const court = document.createElement("span"); court.className = "sr-texte"; court.textContent = [f.categorie, ...(plusieurs ? [] : [`${Math.round(ch)} ch`, `${f.masse.toLocaleString("fr-FR")} kg`])].join(" • "); b.append(photo, tete, court); tete2 = tete.cloneNode(true) as HTMLElement; cat.remove();
    }
    const prix = document.createElement("span"); prix.className = "sr-prix"; const prete = !!o.prete?.(f), mien = prete || a_moi(genre, f), vendu = !!a && !occ && !mien || plusieurs, choix = !occ;
    const somme = occ?.prix ?? (plusieurs ? Math.min(...groupe.map(prixTri)) : vendu ? des(genre, f) : prixVehicule(f)), cle = `${genre}:${plusieurs ? cleFamille(f) : f.id}${occ ? ":occasion" : ""}`, enPoche = (a?.credits() ?? 0) + (echange?.prix ?? 0);
    const manque = somme - enPoche, dit = (n: number) => `${n.toLocaleString("fr-FR")} €`;
    prix.textContent = plusieurs ? `${groupe.length} versions · à partir de ${dit(somme)}${a && groupe.some((x) => a_moi(genre, x)) ? " · dans votre garage" : ""}` : !a ? `Valeur ${dit(somme)}` : mien ? "Dans votre garage" : vendu ? `Dès ${dit(somme)}${manque > 0 ? `, il manque ${dit(manque)}` : ""}` : bloque ? `${dit(somme)}, garage plein` : manque > 0 ? `${dit(somme)}, il manque ${dit(manque)}` : echange ? `${aConfirmer === cle ? "Touchez encore : " : ""}${dit(somme)}, ${echange.nom} repris ${dit(echange.prix)}` : aConfirmer === cle ? `Touchez encore pour acheter (${dit(somme)})` : `Acheter ${dit(somme)}`;
    const km = !occ && (mien || !a) ? Math.round(o.kilometrage?.(genre, f.id) ?? 0) : 0; if (km > 0) prix.textContent += ` · ${km.toLocaleString("fr-FR")} km`;
    if (prete) prix.textContent = "Prêté gratuitement, partout";
    b.classList.toggle("sr-ferme", !prete && !groupe.some((x) => a_moi(genre, x)) && manque > 0); b.classList.toggle("sr-confirme", aConfirmer === cle);
    b.append(prix);
    b.onclick = () => {
      if (choix) { ouverte = cle; aConfirmer = ""; rendre(); const v = $("sr-choix"); (v.querySelector<HTMLElement>(".sr-volant") ?? v.querySelector<HTMLElement>(".sr-etats button:not(:disabled)") ?? v.querySelector<HTMLElement>(".sr-pied button, .sr-choix button, summary"))?.focus({ preventScroll: true }); return; }
      // Une occasion exposée : on touche deux fois pour l'acheter.
      if (manque > 0 || bloque) return;
      if (aConfirmer !== cle) { aConfirmer = cle; rendre(); return; }
      aConfirmer = ""; acheter(f, occ);
    };
    if (choix) b.setAttribute("aria-expanded", String(ouverte === cle));
    if (!choix || ouverte !== cle) return b;
    const fiche = document.createElement("div"), pied = document.createElement("div"), vitrine = document.createElement("div"), noms = document.createElement("div"), vue2 = photo.cloneNode() as HTMLImageElement, ligne = prix.cloneNode(true) as HTMLElement;
    fiche.className = "sr-volet-corps"; pied.className = "sr-pied"; vitrine.className = "sr-vitrine"; vue2.loading = "eager"; vue2.onerror = () => vue2.remove(); tete2.querySelector("strong")!.textContent = f.nom; noms.className = "sr-noms"; noms.append(tete2, arch, ligne); vitrine.append(vue2, noms); fiche.append(vitrine);
    const retour = document.createElement("button"); retour.type = "button"; retour.className = "sr-fermer"; retour.textContent = "Retour"; retour.onclick = () => { ouverte = ""; rendre(); }; pied.append(retour);
    volet = { fiche, pied, teinte: hex(f.visuel.couleur), f };
    const usine = teintes.get(f.id) ?? { couleur: null, jantes: null };
    let infos: HTMLElement | null = null;
    if (plusieurs) {
      const x = f.famille!, k = cleFamille(f), prendre = (v: FicheMoto | FicheVoiture) => () => { versions.set(k, v.id); };
      fiche.append(...choixBoutons(parGeneration(groupe) ? "Génération" : "Moteur", motorisations(groupe).map((m) => [m, m === x.version, prendre(versionDe(groupe, m, x.boite, caisseDe(f)))] as const)));
      const ici = boitesDe(groupe, x.version), caisses = [...new Set(ici.map(caisseDe))];
      if (caisses.length > 1) fiche.append(...choixBoutons("Carrosserie", caisses.map((c) => [c, c === caisseDe(f), prendre(versionDe(groupe, x.version, x.boite, c))] as const)));
      const boites = ici.filter((v) => caisseDe(v) === caisseDe(f));
      if (boites.length > 1) fiche.append(...choixBoutons("Boîte", boites.map((v) => [v.famille!.boite!, v.id === f.id, prendre(v)] as const)));
      infos = (chiffres(f, a_moi(genre, f) && a ? "Dans votre garage" : a ? `Dès ${dit(des(genre, f))}` : dit(prixVehicule(f))));
    }
    // Déjà à soi, ou bac à sable : rien à payer, on prend le volant.
    if (!a || mien) {
      if (!a && !prete) fiche.append(nuancier(genre, f, plusieurs && innerHeight > 700));
      fiche.append(...(infos ? [infos] : []), texte, jauges);
      const l = document.createElement("button"); l.type = "button"; l.className = "principal-petit sr-volant"; l.textContent = genre === "moto" ? "Prendre le guidon" : "Prendre le volant";
      l.onclick = () => { if (!prete) o.peindre?.(genre, f.id, usine); o.choisir(genre, f.id); ouvrirShowroom(null, true); };
      pied.append(l);
      return b;
    }
    const offres = offresModele(genre, f), sorti = offres.some((x) => x.etat === "neuf" || x.etat === "restaure");
    const etats = document.createElement("div"); etats.className = "sr-etats"; fiche.append(etats);
    const voir = document.createElement("button"); voir.type = "button"; voir.className = "principal-petit sr-volant"; voir.textContent = `Offres dès ${dit(des(genre, f))}`; pied.append(voir);
    voir.onclick = () => { etats.scrollIntoView({ block: "start" }); etats.querySelector<HTMLElement>("button:not(:disabled)")?.focus({ preventScroll: true }); };
    if (sorti) fiche.append(nuancier(genre, f, false));
    fiche.append(...(infos ? [infos] : []), texte, jauges);
    for (const x of offres) {
      const l = document.createElement("button"), k = `${cle}:${x.etat}`, titre = document.createElement("strong"), texte2 = document.createElement("span"), p = document.createElement("em"), il = x.prix - enPoche;
      const repeint = x.etat === "neuf" || x.etat === "restaure";
      l.type = "button"; l.dataset.etat = x.etat; l.disabled = il > 0 || bloque; titre.textContent = ETATS[x.etat].nom;
      texte2.textContent = !x.carnet || x.etat === "restaure" ? ETATS[x.etat].dire : annonce(genre, f, x.carnet).replace("Occasion, ", "");
      p.textContent = bloque ? `${dit(x.prix)}, garage plein` : echange && il <= 0 ? `${aConfirmer === k ? "Touchez encore : " : ""}${dit(x.prix)}, ${echange.nom} repris ${dit(echange.prix)}` : aConfirmer === k ? `Touchez encore pour acheter (${dit(x.prix)})` : il > 0 ? `${dit(x.prix)}, il manque ${dit(il)}` : dit(x.prix); l.classList.toggle("sr-confirme", aConfirmer === k);
      l.append(titre, texte2, p);
      l.onclick = () => {
        if (aConfirmer !== k) { aConfirmer = k; rendre(); document.querySelector<HTMLElement>(`#sr-choix [data-etat="${x.etat}"]`)?.focus(); return; }
        aConfirmer = ""; ouverte = "";
        acheter(f, x.carnet ? { id: f.id, prix: x.prix, carnet: x.carnet } : undefined, x.prix, repeint ? usine : undefined);
      };
      etats.append(l);
    }
    return b;
  };
  /** Étoile posée sur la fiche : un bouton à part, pour ne pas choisir ni acheter le véhicule en la touchant. */
  const etoilee = (f: FicheMoto | FicheVoiture, fiche: HTMLElement): HTMLElement => {
    const z = document.createElement("div"), e = document.createElement("button"), oui = favoris.a(genre, f.id); z.className = "sr-case";
    e.type = "button"; e.className = "sr-etoile"; e.textContent = oui ? "★" : "☆"; e.dataset.favori = f.id; e.setAttribute("aria-pressed", String(oui)); e.setAttribute("aria-label", oui ? "Retirer des favoris" : "Ajouter aux favoris"); e.title = oui ? "Retirer des favoris" : "Ajouter aux favoris";
    e.onclick = () => { const l = $("sr-liste"), haut = l.scrollTop; favoris.basculer(genre, f.id); rendre(); l.scrollTop = haut; document.querySelector<HTMLElement>(`#sr-liste [data-favori="${f.id}"]`)?.focus({ preventScroll: true }); };
    z.append(fiche, e); return z;
  };
  /** Chez un vendeur douteux : sous l'annonce, l'essai et le contrôle avant achat. */
  const offre = (f: FicheMoto | FicheVoiture, occ: OccasionOfferte): HTMLElement => {
    const c = carte(f, occ); if (!occ.controle) return c;
    const cle = `${genre}:${f.id}:${occ.prix}`, ctl = occ.controle, bloc = document.createElement("div"), actions = document.createElement("div");
    bloc.className = "sr-offre"; actions.className = "sr-verifs";
    const action = (nom: string, id: string, faire: () => void) => {
      const b = document.createElement("button"); b.type = "button"; b.textContent = nom; b.dataset.verif = `${id}:${cle}`;
      b.onclick = () => { faire(); rendre(); document.querySelector<HTMLElement>(`#sr-liste [data-verif="${id}:${cle}"]`)?.focus(); };
      actions.append(b); return b;
    };
    const rapport = (titre: string, lignes: readonly string[]) => {
      const z = document.createElement("div"), t = document.createElement("strong"); z.className = "sr-rapport"; t.textContent = titre; z.append(t);
      for (const l of lignes) { const p = document.createElement("p"); p.textContent = l; z.append(p); }
      return z;
    };
    action("Essayer", "essai", () => { verifies.add(`essai:${cle}`); }).setAttribute("aria-pressed", String(verifies.has(`essai:${cle}`)));
    const fait = verifies.has(`controle:${cle}`), b = action(fait ? "Contrôle fait" : `Contrôle : ${ctl.prix.toLocaleString("fr-FR")} €`, "controle", () => { if (!verifies.has(`controle:${cle}`) && a?.payer?.(ctl.prix)) verifies.add(`controle:${cle}`); });
    b.disabled = !fait && (a?.credits() ?? 0) < ctl.prix;
    bloc.append(c, actions);
    if (verifies.has(`essai:${cle}`)) bloc.append(rapport("À l'essai", occ.essai ?? []));
    if (fait) bloc.append(rapport("Au contrôle", ctl.constat));
    return bloc;
  };
  /** Mes véhicules : dans le volet, la reprise tout de suite ou l'annonce à un particulier. */
  const aRevendre = (f: FicheMoto | FicheVoiture, fiche: HTMLElement): void => {
    const dit = (n: number) => `${n.toLocaleString("fr-FR")} €`;
    const r = vue === "miens" && !chez ? a?.revente?.(genre, f.id) : null; if (!r) return;
    const bloc = document.createElement("div"), actions = document.createElement("div"); bloc.className = "sr-offre"; actions.className = "sr-verifs"; bloc.append(actions); fiche.children[0].after(bloc);
    const action = (nom: string, id: string, faire: () => void, confirmer = false) => {
      const b = document.createElement("button"), k = `${id}:${genre}:${f.id}`; b.type = "button"; b.dataset.verif = k; b.textContent = confirmer && aConfirmer === k ? `Touchez encore : ${nom}` : nom; b.classList.toggle("sr-confirme", confirmer && aConfirmer === k);
      b.onclick = () => { if (confirmer && aConfirmer !== k) aConfirmer = k; else { aConfirmer = ""; faire(); } rendre(); document.querySelector<HTMLElement>(`#sr-choix [data-verif="${k}"]`)?.focus(); };
      actions.append(b);
    };
    const an = r.annonce, offre = an?.offre === undefined ? 0 : montantOffre(r.estime, an.offre, r.reprise), utile = r.estime > r.reprise * 1.03;
    if (offre) { action(`Accepter ${dit(offre)}`, "accepter", () => r.vendre(offre), true); action("Refuser", "refuser", () => r.annoncer(true)); }
    else if (an) action("Retirer l'annonce", "retirer", () => r.annoncer(false));
    else if (utile) action(`Annonce : environ ${dit(r.estime)}`, "annonce", () => r.annoncer(true));
    action(`Reprise : ${dit(r.reprise)}`, "reprise", () => r.vendre(r.reprise), true);
    const p = document.createElement("p"); p.className = "sr-vente"; p.textContent = offre ? "Un particulier vous fait une offre." : an ? "En vente : une offre viendra pendant que vous roulez." : !utile ? "" : "Reprise : payée tout de suite. Annonce : mieux payée, il faut attendre une offre."; bloc.append(p);
  };
  // L'occasion du moment en tête, tant qu'on ne possède pas déjà le modèle.
  const occ = chez?.occasion, fOcc = occ && liste.find((f) => f.id === occ.id && !a_moi(genre, f));
  const offres = annonces.flatMap((x) => { const f = liste.find((q) => q.id === x.id); return f ? [carte(f, x)] : []; });
  const lot = chez?.lot, aVendre = lot ? liste.filter((f) => !a_moi(genre, f)) : [];
  // Premier achat : trois occasions en tête de liste, toutes dans leur onglet.
  const montrees = lot ? aVendre.map((f) => offre(f, lot.find((x) => x.id === f.id)!)) : vue === "occasions" ? offres : [...(occ && fOcc ? [carte(fOcc, occ)] : []), ...offres.slice(0, 3),
    ...range.map(({ l }) => { const g = famille(l[0]); const f = montree(g, l); return etoilee(f, carte(f, undefined, g)); })];
  const zl = $("sr-liste"), quoi = [genre, vue, categorie, pays, marque, cherche, tri].join("|"), haut = zl.dataset.quoi === quoi ? zl.scrollTop : 0; zl.dataset.quoi = quoi; zl.replaceChildren(...montrees); zl.scrollTop = haut;
  const v = $("sr-choix"), choisi = volet as { fiche: HTMLElement; pied: HTMLElement; teinte: string; f: FicheMoto | FicheVoiture } | null, h2 = v.dataset.cle === ouverte ? v.querySelector(".sr-volet-corps")?.scrollTop ?? 0 : 0;
  v.hidden = !choisi; v.dataset.cle = ouverte;
  if (choisi) { aRevendre(choisi.f, choisi.fiche); v.style.setProperty("--teinte", choisi.teinte); v.replaceChildren(choisi.fiche, ...(choisi.pied.children.length > 1 || innerWidth <= 640 ? [choisi.pied] : [])); choisi.fiche.scrollTop = h2; } else v.replaceChildren();
  if (lot && !aVendre.length) { const p = document.createElement("p"); p.className = "liv-vide"; p.textContent = "Tout est vendu : repassez dans une demi-heure."; $("sr-liste").replaceChildren(p); }
  else if (!montrees.length) {
    const p = document.createElement("p"); p.className = "liv-vide"; p.textContent = vue === "favoris" ? "Aucun favori ici : touchez l'étoile d'une fiche pour l'ajouter." : vue === "portee" ? "Rien à ce prix ici : regardez l'autre famille, ou gagnez encore un peu." : "Aucun véhicule ne correspond.";
    const b = document.createElement("button");
    b.type = "button"; b.className = "principal-petit sr-effacer"; b.textContent = "Effacer les filtres"; b.onclick = effacer;
    $("sr-liste").replaceChildren(p, b);
  }
}
