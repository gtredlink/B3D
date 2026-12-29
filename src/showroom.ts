/** Sous-menu de choix du véhicule : genre, pays, catégories, recherche, tri et fiches comparables. */
import { modelesDe } from "./concessions.ts";
import { elementLogo } from "./logos.ts";
import { MARQUES, marqueDe } from "./marques.ts";
import { compterPays, correspond, DRAPEAUX, filtrer, paysDe, simple, type Genre } from "./pays.ts";
import { prixVehicule } from "./valeur.ts";
import { auCatalogue, ETATS, offresDe, type Offre } from "./marche.ts";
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
  emport: (genre: Genre, id: string) => CapaciteEmport;
  fermer: () => void;
  /** Campagne : argent en poche et véhicules achetés. Absent en bac à sable, où tout est débloqué. */
  achat?: { credits: () => number; possede: (genre: Genre, id: string) => boolean; acheter: (genre: Genre, id: string, occasion?: OccasionOfferte) => boolean; premier: () => boolean; payer?: (prix: number) => boolean };
  /** En concession : seulement les modèles de ces marques, et l'occasion du moment. */
  /** Premier achat : petites annonces d'occasion, moins chères que le neuf. */
  annonces?: (genre: Genre) => readonly OccasionOfferte[];
  chez?: { nom: string; marques: readonly string[]; couleur: number; occasion?: OccasionOfferte | null;
    /** Vendeur d'occasions : ces véhicules-là et rien d'autre. */
    lot?: readonly OccasionOfferte[] };
}

/** Annonce d'une occasion : ce que l'acheteur voit avant de payer. */
export function annonce(genre: Genre, f: FicheMoto | FicheVoiture, c: Carnet): string {
  const e = Boolean((f as FicheVoiture).electrique), h = e || Boolean((f as FicheVoiture).hybride), { fatigues, refaits } = bilanCarnet(c, genre, elecsDe(genre, f.id));
  const noms = (l: typeof fatigues) => l.map((k) => nomElement(k, e, h).toLowerCase()).join(", ").replace("abs", "ABS");
  return [`Occasion, ${c.km.toLocaleString("fr-FR")} km`, fatigues.length ? `À prévoir : ${noms(fatigues)}` : "Révisée, pièces entamées mais bonnes", ...(refaits.length ? [`Refait récemment : ${noms(refaits)}`] : [])].join(" • ");
}
const $ = (id: string) => document.getElementById(id)!;
const puissance = (f: FicheMoto | FicheVoiture) => f.couple.reduce((m, [t, n]) => Math.max(m, (n * t) / 7023.5), 0);
const hex = (c: number) => `#${c.toString(16).padStart(6, "0")}`;

let options: OptionsShowroom | null = null;
let genre: Genre = "voiture", categorie = "", marque = "", pays = "", branche = false, vue: "tous" | "favoris" | "miens" | "portee" | "occasions" = "tous", aConfirmer = "", ouverte = "", quand = 0;
const favoris = new Favoris((() => { try { return localStorage; } catch { return null; } })());
/** Tri gardé d'une visite à l'autre. */
const CLE_TRI = "b3d.showroom.tri";

/** Offres d'un modèle au moment de l'ouverture : elles ne changent pas pendant qu'on hésite. */
const offresModele = (g: Genre, f: FicheMoto | FicheVoiture): Offre[] => offresDe(g, f.id, prixVehicule(f), quand);
const des = (g: Genre, f: FicheMoto | FicheVoiture) => Math.min(...offresModele(g, f).map((x) => x.prix));

export const showroomOuvert = () => options !== null;

/** Ouvre le sous-menu ; `null` le ferme. */
export function ouvrirShowroom(o: OptionsShowroom | null) {
  // Une partie qui commence n'a pas encore de véhicule : on ne sort pas sans en avoir acheté un.
  if (!o && options?.achat?.premier()) return;
  const precedent = options;
  options = o;
  $("showroom").hidden = !o;
  if (!o) { precedent?.fermer(); return; }
  if (!branche) {
    branche = true;
    $("sr-recherche").oninput = rendre;
    const tri = $("sr-tri") as HTMLSelectElement; let garde = ""; try { garde = localStorage.getItem(CLE_TRI) ?? ""; } catch { /* stockage refusé */ }
    if ([...tri.options].some((q) => q.value === garde)) tri.value = garde;
    tri.onchange = () => { try { localStorage.setItem(CLE_TRI, tri.value); } catch { /* stockage refusé */ } rendre(); };
    $("fermer-showroom").onclick = () => ouvrirShowroom(null);
  }
  favoris.relire(); if (o.chez) vue = "tous"; genre = o.genre; categorie = ""; marque = ""; pays = ""; aConfirmer = ""; ouverte = ""; quand = Date.now(); vue = o.achat?.premier() && !o.chez ? "portee" : "tous";
  ($("sr-recherche") as HTMLInputElement).value = "";
  rendre();
  // En concession, on commence en haut : l'occasion du moment s'y trouve.
  if (o.chez) $("sr-liste").scrollTop = 0; else document.querySelector<HTMLElement>("#sr-liste .sr-carte[aria-pressed=true]")?.scrollIntoView({ block: "center" });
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
  const parPays = compterPays(genre, genre === "moto" ? o.motos : o.voitures);
  if (!parPays.some(([p]) => p === pays)) pays = "";
  $("sr-genres").replaceChildren(
    bouton(`Voitures (${o.voitures.length})`, genre === "voiture", () => { genre = "voiture"; categorie = ""; marque = ""; }),
    bouton(`Motos (${o.motos.length})`, genre === "moto", () => { genre = "moto"; categorie = ""; marque = ""; }),
  );
  const a = o.achat, a_moi = (g: Genre, f: FicheMoto | FicheVoiture) => !a || a.possede(g, f.id), portee = (g: Genre, f: FicheMoto | FicheVoiture) => !a || (!a.possede(g, f.id) && des(g, f) <= a.credits());
  const compter = (test: typeof a_moi) => o.voitures.filter((f) => test("voiture", f)).length + o.motos.filter((f) => test("moto", f)).length;
  $("fermer-showroom").hidden = a?.premier() ?? false;
  $("sr-titre").textContent = a ? `${a.premier() ? "Votre premier véhicule" : "Véhicules"} : ${a.credits().toLocaleString("fr-FR")} € en poche` : "Choisir un véhicule";
  $("sr-filtres").hidden = !!chez;
  // En concession, une seule famille et quelques marques : pas de choix de genre ni de pays, et les catégories seulement si la liste est longue.
  $("sr-genres").hidden = !!chez; $("sr-pays").hidden = !!chez || vue === "favoris"; $("sr-categories").hidden = vue === "favoris" || (!!chez && tous.length < 7); $("sr-marque").hidden = !!chez && chez.marques.length < 2;
  document.querySelector<HTMLElement>(".showroom-boite")!.style.borderTop = chez ? `8px solid ${hex(chez.couleur)}` : "";
  if (chez) $("sr-titre").textContent = a ? `${chez.nom} : ${a.credits().toLocaleString("fr-FR")} € en poche` : chez.nom;
  if (chez) $("sr-titre").prepend(...chez.marques.slice(0, 6).map((m) => elementLogo(m, 34)));
  const annonces = a?.premier() && !chez ? o.annonces?.(genre) ?? [] : []; if (vue === "occasions" && !annonces.length) vue = "tous";
  const aimes = bouton(`★ Favoris (${compter((g, f) => favoris.a(g, f.id))})`, vue === "favoris", () => { vue = "favoris"; if (!tous.some((f) => favoris.a(genre, f.id)) && (genre === "moto" ? o.voitures : o.motos).some((f) => favoris.a(genre === "moto" ? "voiture" : "moto", f.id))) genre = genre === "moto" ? "voiture" : "moto"; categorie = marque = pays = ""; $("sr-liste").scrollTop = 0; });
  if (!a) $("sr-filtres").replaceChildren(bouton("Tout voir", vue === "tous", () => { vue = "tous"; }), aimes);
  else {
    const n = [compter(a_moi), compter(portee)];
    $("sr-filtres").replaceChildren(
      bouton("Tout voir", vue === "tous", () => { vue = "tous"; }), aimes,
      ...(a.premier() ? [] : [bouton(`Mes véhicules (${n[0]})`, vue === "miens", () => { vue = "miens"; })]),
      ...(annonces.length ? [bouton(`Occasions (${annonces.length})`, vue === "occasions", () => { vue = "occasions"; })] : []),
      bouton(`À ma portée (${n[1]})`, vue === "portee", () => { vue = "portee"; }),
    );
  }
  const comptes = new Map<string, number>();
  for (const f of tous) comptes.set(f.categorie, (comptes.get(f.categorie) ?? 0) + 1);
  $("sr-categories").replaceChildren(
    bouton("Toutes", !categorie, () => { categorie = ""; }),
    ...[...comptes].map(([c, n]) => bouton(`${c} (${n})`, c === categorie, () => { categorie = c; })),
  );

  $("sr-pays").replaceChildren(
    bouton("Tous pays", !pays, () => { pays = ""; }),
    ...parPays.map(([p, n]) => {
      const b = bouton(`${p} (${n})`, p === pays, () => { pays = p; marque = ""; });
      b.prepend(drapeau(p));
      return b;
    }),
  );

  // Marques : par ordre alphabétique, avec le nombre de modèles
  const parMarque = MARQUES[genre].map((m) => [m.nom, tous.filter((f) => f.marque === m.nom && (!pays || paysDe(genre, f) === pays)).length] as const).filter(([, n]) => n > 0).sort((p, q) => p[0].localeCompare(q[0], "fr"));
  const choixMarque = $("sr-marque") as HTMLSelectElement;
  choixMarque.replaceChildren(new Option("Toutes les marques", ""), ...parMarque.map(([m, n]) => new Option(`${m} (${n})`, m)));
  choixMarque.value = marque; choixMarque.onchange = () => { marque = choixMarque.value; rendre(); };

  const ordre = [...comptes.keys()], emport = (f: FicheMoto | FicheVoiture) => o.emport(genre, f.id);
  const liste = filtrer(genre, tous, { categorie, marque, pays, cherche })
    .filter((f) => vue === "tous" || vue === "occasions" || (vue === "favoris" ? favoris.a(genre, f.id) : (vue === "miens" ? a_moi : portee)(genre, f)))
    .sort((a, b) => tri === "marque" ? (a.marque ?? "").localeCompare(b.marque ?? "", "fr") || prixVehicule(a) - prixVehicule(b)
      : tri === "puissance" ? puissance(b) - puissance(a)
      : tri === "prix" || vue === "portee" && tri === "categorie" ? (o.achat ? des(genre, a) - des(genre, b) : prixVehicule(a) - prixVehicule(b))
      : tri === "masse" ? a.masse - b.masse
      : tri === "ratio" ? a.masse / puissance(a) - b.masse / puissance(b)
      : tri === "emport" ? emport(b).poidsMaxKg - emport(a).poidsMaxKg
      : ordre.indexOf(a.categorie) - ordre.indexOf(b.categorie));

  const maxCh = genre === "moto" ? 235 : 1000, ref = genre === "moto" ? 1 : 1.6;
  const acheter = (f: FicheMoto | FicheVoiture, occ?: OccasionOfferte) => {
    const premier = a!.premier();
    if (!a!.acheter(genre, f.id, occ)) { rendre(); return; }
    o.choisir(genre, f.id);
    if (premier || chez) { ouvrirShowroom(null); return; }
    vue = "miens"; rendre();
  };
  const carte = (f: FicheMoto | FicheVoiture, occ?: OccasionOfferte): HTMLElement => {
    const ch = puissance(f), cap = emport(f), b = document.createElement("button");
    b.type = "button"; b.className = "sr-carte";
    b.setAttribute("aria-pressed", String(genre === o.genreActif() && f.id === o.actif()));
    b.style.setProperty("--teinte", hex(f.visuel.couleur));
    const tete = document.createElement("span"), nom = document.createElement("strong"), cat = document.createElement("em");
    tete.className = "sr-tete"; nom.textContent = f.nom; cat.textContent = f.categorie; tete.append(...(f.marque ? [elementLogo(f.marque, 26)] : []), nom, cat);
    const arch = document.createElement("span"); arch.className = "sr-arch"; arch.textContent = [marqueDe(genre, f.marque)?.pays, f.architecture, `Fiabilité ${motFiabilite(fiabiliteDe(genre, f.id))}`, auCatalogue(genre, f.id) ? "" : "D'occasion seulement"].filter(Boolean).join(" • ");
    const texte = document.createElement("span"); texte.className = "sr-texte"; texte.textContent = f.description;
    const photo = document.createElement("img");
    photo.className = "sr-photo"; photo.alt = ""; photo.width = 360; photo.height = 200; photo.loading = "lazy"; photo.src = `miniatures/${genre}/${f.id}.webp`; photo.onerror = () => photo.remove();
    if (occ) { b.classList.add("sr-occasion"); cat.textContent = "Occasion"; texte.textContent = occ.texte ? [`Occasion, ${occ.carnet.km.toLocaleString("fr-FR")} km`, ...occ.texte].join(" • ") : annonce(genre, f, occ.carnet); }
    b.append(photo, tete, arch, texte,
      jauge("Puissance", `${Math.round(ch)} ch`, Math.sqrt(ch / maxCh)),
      jauge("Poids/puissance", `${(f.masse / ch).toFixed(1).replace(".", ",")} kg/ch`, ref / (f.masse / ch) * 1.2),
      jauge("Emport", `${cap.tailleMax}, ${cap.poidsMaxKg} kg${genre === "voiture" && cap.passagers ? `, ${cap.passagers} pass.` : ""}`, Math.sqrt(cap.poidsMaxKg / (genre === "moto" ? 60 : 1300))),
    );
    const prix = document.createElement("span"); prix.className = "sr-prix"; const choix = !!a && !occ && !a_moi(genre, f), somme = occ?.prix ?? (choix ? des(genre, f) : prixVehicule(f)), cle = `${genre}:${f.id}${occ ? ":occasion" : ""}`, enPoche = a?.credits() ?? 0;
    const mien = a_moi(genre, f), manque = somme - enPoche, dit = (n: number) => `${n.toLocaleString("fr-FR")} €`;
    prix.textContent = !a ? `Valeur ${dit(somme)}` : mien ? "Dans votre garage" : choix ? `Dès ${dit(somme)}${manque > 0 ? `, il manque ${dit(manque)}` : ""}` : manque > 0 ? `${dit(somme)}, il manque ${dit(manque)}` : aConfirmer === cle ? `Touchez encore pour acheter (${dit(somme)})` : `Acheter ${dit(somme)}`;
    const km = !occ && (mien || !a) ? Math.round(o.kilometrage?.(genre, f.id) ?? 0) : 0; if (km > 0) prix.textContent += ` · ${km.toLocaleString("fr-FR")} km`;
    b.classList.toggle("sr-ferme", !mien && manque > 0); b.classList.toggle("sr-confirme", aConfirmer === cle);
    b.append(prix);
    b.onclick = () => {
      if (choix) { ouverte = ouverte === cle ? "" : cle; aConfirmer = ""; rendre(); if (ouverte) document.querySelector("#sr-liste .sr-etats")?.scrollIntoView({ block: innerHeight < 480 ? "start" : "nearest" }); return; }
      if (a && !mien) {
        if (manque > 0) return;
        if (aConfirmer !== cle) { aConfirmer = cle; rendre(); return; }
        aConfirmer = ""; acheter(f, occ); return;
      } else { o.choisir(genre, f.id); if (chez) { ouvrirShowroom(null); return; } }
      rendre();
    };
    if (choix) b.setAttribute("aria-expanded", String(ouverte === cle));
    if (!choix || ouverte !== cle) return b;
    const bloc = document.createElement("div"), liste = document.createElement("div"); bloc.className = "sr-offre"; liste.className = "sr-etats"; bloc.append(b, liste);
    for (const x of offresModele(genre, f)) {
      const l = document.createElement("button"), k = `${cle}:${x.etat}`, titre = document.createElement("strong"), texte2 = document.createElement("span"), p = document.createElement("em"), il = x.prix - enPoche;
      l.type = "button"; l.dataset.etat = x.etat; l.disabled = il > 0; titre.textContent = ETATS[x.etat].nom;
      texte2.textContent = !x.carnet || x.etat === "restaure" ? ETATS[x.etat].dire : annonce(genre, f, x.carnet).replace("Occasion, ", "");
      p.textContent = aConfirmer === k ? `Touchez encore pour acheter (${dit(x.prix)})` : il > 0 ? `${dit(x.prix)}, il manque ${dit(il)}` : dit(x.prix); l.classList.toggle("sr-confirme", aConfirmer === k);
      l.append(titre, texte2, p);
      l.onclick = () => {
        if (aConfirmer !== k) { aConfirmer = k; rendre(); document.querySelector<HTMLElement>(`#sr-liste [data-etat="${x.etat}"]`)?.focus(); return; }
        aConfirmer = ""; ouverte = ""; acheter(f, x.carnet ? { id: f.id, prix: x.prix, carnet: x.carnet } : undefined);
      };
      liste.append(l);
    }
    return bloc;
  };
  /** Étoile posée sur la fiche : un bouton à part, pour ne pas choisir ni acheter le véhicule en la touchant. */
  const etoilee = (f: FicheMoto | FicheVoiture, fiche: HTMLElement): HTMLElement => {
    const z = document.createElement("div"), e = document.createElement("button"), oui = favoris.a(genre, f.id); z.className = "sr-case"; if (fiche.querySelector(".sr-etats")) z.classList.add("sr-large");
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
  // L'occasion du moment en tête, tant qu'on ne possède pas déjà le modèle.
  const occ = chez?.occasion, fOcc = occ && liste.find((f) => f.id === occ.id && !a_moi(genre, f));
  const offres = annonces.flatMap((x) => { const f = liste.find((q) => q.id === x.id); return f ? [carte(f, x)] : []; });
  const lot = chez?.lot, aVendre = lot ? liste.filter((f) => !a_moi(genre, f)) : [];
  // Premier achat : trois occasions en tête de liste, toutes dans leur onglet.
  const montrees = lot ? aVendre.map((f) => offre(f, lot.find((x) => x.id === f.id)!)) : vue === "occasions" ? offres : [...(occ && fOcc ? [carte(fOcc, occ)] : []), ...offres.slice(0, 3), ...liste.map((f) => etoilee(f, carte(f)))];
  $("sr-liste").replaceChildren(...montrees);
  if (lot && !aVendre.length) { const p = document.createElement("p"); p.className = "liv-vide"; p.textContent = "Tout est vendu : repassez dans une demi-heure."; $("sr-liste").replaceChildren(p); }
  else if (!montrees.length) {
    const p = document.createElement("p"); p.className = "liv-vide"; p.textContent = vue === "favoris" ? "Aucun favori ici : touchez l'étoile d'une fiche pour l'ajouter." : vue === "portee" ? "Rien à ce prix ici : regardez l'autre famille, ou gagnez encore un peu." : "Aucun véhicule ne correspond.";
    const b = document.createElement("button");
    b.type = "button"; b.className = "principal-petit sr-effacer"; b.textContent = "Effacer les filtres"; b.onclick = effacer;
    $("sr-liste").replaceChildren(p, b);
  }
}
