// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Véhicule détruit : arrivée à l'hôpital, compte rendu, puis choix de la course en taxi. Réutilise le panneau du dépannage. */
import { cheminMiniature } from "./charte.ts";
import type { Concession, GenreConcession, Occasion } from "./concessions.ts";
import { coutTaxi, dernierRecours, offresTaxi, recoursOuvert, type OffreTaxi, type Perte } from "./epave.ts";
import type { Garage, GestionnaireGarage } from "./garage.ts";
import { ASSURANCES } from "./valeur.ts";

interface Fiche { id: string; nom: string; marque?: string; architecture: string }
type Ligne = [string, string?];
export interface ContexteEpave {
  store: GestionnaireGarage;
  dire: (t: string, s: number) => void;
  euros: (n: number) => string;
  /** Panneau du dépannage : cartes, et retour éventuel. */
  montrer: (titre: string, info: string, contenu: HTMLElement[], retour?: () => void) => void;
  carte: (titre: string, lignes: Ligne[], prix: string, marque: HTMLElement, choisir: () => void, principal?: boolean) => HTMLElement;
  embleme: (g: Garage) => HTMLElement;
  /** Bonus-malus après l'accident. */
  malus: () => string;
  /** Distance par la route depuis le joueur, m. */
  metres: (l: { x: number; z: number }) => number;
  concessions: () => readonly Concession[];
  occasion: (c: Concession) => Occasion | null;
  fiches: (g: GenreConcession) => readonly Fiche[];
  prix: (f: Fiche) => number;
  /** Garage le plus proche pour ce genre de véhicule. */
  garage: (g: GenreConcession) => Garage | null;
  /** Emmène le joueur à l'hôpital le plus proche ; rend son nom, ou rien s'il reste sur place. */
  hopital: () => string | null;
  /** Ni argent, ni logement, ni véhicule : montre la fin de la partie. */
  fin: () => boolean;
  /** Fenêtre de vente d'un logement, puis retour. */
  vendre: (retour: () => void) => void;
  aller: (c: Concession) => void;
  prendre: (g: GenreConcession, id: string, garage: Garage | null) => void;
  /** Achète le véhicule du dernier recours, déjà fatigué. */
  recours: (g: GenreConcession, id: string, prix: number) => boolean;
}

/** Secondes entre le choc et l'hôpital : le temps de voir les morceaux retomber. */
export const DELAI_HOPITAL = 3;
const VOISINES = 4;
const el = (n: string, t: string, c = "") => { const e = document.createElement(n); e.textContent = t; if (c) e.className = c; return e; };
const km = (m: number) => `${(m / 1000).toFixed(1).replace(".", ",")} km`;

export function creerVueEpave(x: ContexteEpave) {
  let attente = 0, genre: GenreConcession = "voiture";
  const { store, euros } = x, taxi = () => el("b", "TAXI", "taxi");
  const nom = (g: GenreConcession, id: string) => x.fiches(g).find((f) => f.id === id)?.nom ?? id;
  const photo = (g: GenreConcession, id: string) => { const i = new Image(); i.src = cheminMiniature(g, id); i.alt = ""; return i; };

  function compteRendu(p: Perte, lieu: string | null) {
    const F = ASSURANCES[p.formule], bilan = el("div", "", "dep-bilan");
    const ligne = (n: string, v: string, c = "") => { const l = el("p", "", c); l.append(el("span", n), el("strong", v)); bilan.append(l); };
    ligne("Cote du véhicule", euros(p.valeur));
    const mienne = p.assurance - (p.tiers ?? 0); if (p.tiers) ligne("Assureur de l'autre conducteur", `+${euros(p.tiers)}`, "gain");
    if (F.prime > 0 || mienne) ligne(`Assurance ${F.nom}`, `+${euros(mienne)}`, "gain"); else if (!p.tiers) ligne("Sans assurance", euros(0));
    if (p.aide) ligne("Aide selon la difficulté", `+${euros(p.aide)}`, "gain");
    ligne("Enlèvement de l'épave", p.enlevement ? `−${euros(p.enlevement)}` : "offert");
    if (p.hopital) ligne("Forfait hospitalier", `−${euros(p.hopital)}`);
    if (p.missions) ligne("Missions annulées", String(p.missions));
    if (x.malus()) ligne("Contrat d'assurance", x.malus());
    ligne("Portefeuille", euros(store.credits), "total");
    x.montrer(lieu ? "Hôpital" : "Véhicule détruit", lieu ? `${nom(p.genre, p.id)} est irréparable et quitte votre garage. Vous sortez d'une nuit en observation, ${lieu}.` : `${nom(p.genre, p.id)} est irréparable et quitte votre garage.`, [bilan,
      x.carte("Appeler un taxi", [["Vers une concession ou votre garage"]], "", taxi(), () => { p.lu = true; store.garderPolice(); destinations(); }, true)]);
  }

  const offres = (g: GenreConcession) => offresTaxi({ concessions: x.concessions(), genre: g, credits: store.credits, fiches: x.fiches(g), prix: x.prix, possede: (id) => store.possede(g, id), metres: x.metres, occasion: x.occasion });
  function carteConcession(o: OffreTaxi, g: GenreConcession) {
    const b = el("b", o.c.marques.length > 1 ? "Multi" : o.c.marques[0]), l: Ligne[] = [[`${km(o.metres)}${o.neuf === null ? "" : `, neuf dès ${euros(o.neuf)}`}`]];
    b.style.background = `#${o.c.couleur.toString(16).padStart(6, "0")}`; b.style.color = `#${o.c.accent.toString(16).padStart(6, "0")}`; b.setAttribute("translate", "no");
    if (o.occasion) l.push([`Occasion : ${nom(g, o.occasion.id)}, ${euros(o.occasion.prix)}`, "promo"]);
    return x.carte(o.c.nom, l, euros(o.course), b, () => { if (o.course) store.depenser(o.course); x.aller(o.c); });
  }
  function carteMien(g: GenreConcession, id: string) {
    const lieu = x.garage(g), m = lieu ? x.metres(lieu) : 0, course = lieu ? coutTaxi(m, store.credits) : 0;
    return x.carte(nom(g, id), [[lieu ? `Il vous attend : ${lieu.nom}, ${km(m)}` : "Il vous est amené sur place"]], euros(course), photo(g, id), () => { store.depenser(course); x.prendre(g, id, lieu); }, true);
  }

  /** Menu du taxi : véhicules du garage d'abord, puis occasions et concessions à portée. */
  function destinations() {
    if (x.fin()) return;
    const siens = store.parc, l = offres(genre), autre: GenreConcession = genre === "voiture" ? "moto" : "voiture", occ = l.filter((o) => o.occasion).slice(0, 3), neuves = l.filter((o) => o.neuf !== null && !occ.includes(o)), contenu: HTMLElement[] = [];
    const titre = (t: string) => contenu.push(el("h3", t));
    if (siens.length) {
      titre("Votre garage");
      contenu.push(...(siens.length <= 2 ? siens.map((s) => carteMien(s.genre, s.id)) : [x.carte("Prendre un autre de vos véhicules", [[`${siens.length} véhicules vous attendent`]], "", photo(siens[0].genre, siens[0].id), () => x.montrer("Votre garage", "Quel véhicule prenez-vous ?", siens.map((s) => carteMien(s.genre, s.id)), destinations), true)]));
    }
    // Sans un sou mais propriétaire : le logement paie le prochain véhicule.
    const ruine = !siens.length && store.credits <= 0 && store.carriere.maisons.length > 0;
    if (!siens.length && !l.length && store.carriere.maisons.length) { titre("Votre logement"); contenu.push(x.carte("Vendre un logement", [["De quoi racheter un véhicule"]], "", el("b", "⌂", "taxi"), () => x.vendre(destinations), true)); }
    if (!ruine && recoursOuvert(siens.length, l)) {
      const r = dernierRecours(x.fiches(genre), x.prix, store.credits), lieu = x.garage(genre), course = lieu ? coutTaxi(x.metres(lieu), store.credits - r.prix) : 0;
      titre("Pour repartir");
      contenu.push(x.carte(nom(genre, r.id), [["Vieille occasion très fatiguée, cédée pour ce que vous pouvez donner"], [lieu ? `${lieu.nom}, course comprise` : "Il vous est amené sur place"]], euros(r.prix + course), photo(genre, r.id), () => { if (!x.recours(genre, r.id, r.prix)) return; store.depenser(course); x.prendre(genre, r.id, lieu); }, true));
    }
    if (occ.length) { titre("Occasions du moment"); contenu.push(...occ.map((o) => carteConcession(o, genre))); }
    if (neuves.length) { titre(genre === "moto" ? "Concessions moto" : "Concessions auto"); contenu.push(...neuves.slice(0, VOISINES).map((o) => carteConcession(o, genre))); }
    if (l.length > occ.length + VOISINES) contenu.push(simple(`Toutes les concessions (${l.length})`, () => x.montrer("Toutes les concessions", "De la plus proche à la plus lointaine.", l.map((o) => carteConcession(o, genre)), destinations)));
    contenu.push(simple(genre === "voiture" ? "Plutôt une moto" : "Plutôt une voiture", () => { genre = autre; destinations(); }));
    x.montrer("Où va le taxi ?", `Portefeuille : ${euros(store.credits)}. Le prix à droite est celui de la course.`, contenu);
  }
  const simple = (t: string, f: () => void) => { const b = el("button", t, "dep-simple") as HTMLButtonElement; b.type = "button"; b.onclick = f; return b; };

  /** Affiche l'étape en cours : hôpital, compte rendu ou taxi. */
  function ouvrir() {
    const p = store.perte; if (!p) return false;
    genre = p.genre; attente = 0;
    if (p.lu) destinations(); else { const lieu = x.hopital(); p.arrive = true; store.garderPolice(); compteRendu(p, lieu); }
    return true;
  }
  return {
    ouvrir,
    /** Le véhicule détruit n'est plus là. */
    get absent() { return store.perte?.arrive ?? false; },
    /** Après le choc : le jeu continue un instant, puis l'hôpital. */
    attendre(dt: number) {
      if (attente === 0) x.dire("Véhicule détruit, irréparable", DELAI_HOPITAL);
      attente += dt; if (attente >= DELAI_HOPITAL) ouvrir();
    },
  };
}
