// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Mode bus à l'écran : arrêts et voyageurs, service en cours, horaire, guidage. Un seul point de branchement pour `main.ts`,
 * qui prête ses services (véhicule, argent, messages) par `HoteBus`. Les règles sont dans `lignesBus.ts`.
 */
import type * as THREE from "three";
import type { Carte } from "./carte/types.ts";
import type { Obstacle } from "./chocs.ts";
import { tirage } from "./interventions.ts";
import type { Itineraire } from "./itineraire.ts";
import type { MissionLivraison, PointCourse } from "./livraisons.ts";
import { type Conseil, DeroulementBus, type EtatBus, type Ligne, obstaclesQuai, offresBus, placeBus, preparerLignes, type Quai, recette, ReseauBus, situer, tirerEchanges } from "./lignesBus.ts";
import { DecorArrets, type Desserte } from "./modeleArret.ts";
import { VoyageursArret } from "./passagersBus.ts";
import type { Commandes, Vehicule } from "./physique/vehicule.ts";
import type { Menace, Pieton } from "./pietons.ts";
import { type FicheVoiture, voitureParId } from "./voitures.ts";

export interface HoteBus {
  dire(texte: string, duree: number): void;
  /** Mission menée au bout. */ compter?(): void;
  gagner(somme: number): number; plus(somme: number): string; montant(somme: number): string;
  /** Éloignement par la route, chiffré et écrit. */
  loin(x: number, z: number): { metres: number; texte: string };
  possede(id: string): boolean;
  /** Met la personne au volant de ce bus : le sien, sinon un prêt. Faux si c'est impossible pour l'instant. */
  prendre(id: string): boolean;
  prete(): boolean;
  heure(): number;
}
const CONSEILS: Record<Exclude<Conseil, "">, string> = { autre_sens: "L'arrêt est dans l'autre sens", avancer: "Avancez jusqu'au poteau", reculer: "Reculez jusqu'au poteau", serrer: "Serrez le trottoir", ecarter: "Écartez-vous du quai", redresser: "Redressez le bus" };
const etat = (v: Vehicule, acceleration = 0): EtatBus => ({ x: v.x, z: v.z, cap: v.cap, vitesse: v.vitesse, acceleration, dl: v.gabarit.demiLargeur, dL: v.gabarit.demiLongueur });
const minutes = (s: number) => { const t = Math.round(Math.abs(s)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };
const placesDe = (v: Vehicule) => (v.genre === "voiture" ? (v.fiche as FicheVoiture).bus?.places ?? 0 : 0);
/** Temps de calcul accordé par image à la préparation des lignes, ms. */
const BUDGET = 2;

export class VieBus {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  encours: DeroulementBus | null = null; lignes: Ligne[] = []; dessertes: Desserte[] = []; private hote: HoteBus; private carte: Carte | null = null; private res: ReseauBus | null = null; private calcul: Generator<void, Ligne[]> | null = null;
  private decor = new DecorArrets(); private voyageurs: VoyageursArret | null = null; private obstacles = new Map<string, Obstacle[]>(); private service = 0; private hud: HTMLElement | null = null; private champs: Record<"titre" | "horaire" | "detail", HTMLElement> | null = null; private saut: HTMLButtonElement | null = null; private prochainHud = 0; private dernier: EtatBus | null = null;
  constructor(scene: THREE.Object3D, hote: HoteBus) { scene.add(this.decor.racine); this.hote = hote; }

  installer(carte: Carte | null) {
    this.effacer(); this.carte = carte; this.lignes = []; this.dessertes = []; this.obstacles.clear(); this.decor.installer(null, []); this.voyageurs = null; this.calcul = null; if (!carte || carte.estPiste || !carte.lieux.length) return;
    this.res = new ReseauBus(carte.routes); this.calcul = preparerLignes(carte, this.res); this.voyageurs = new VoyageursArret(carte.hauteurSol);
    const autour = carte.autour.bind(carte), O = this.obstacles;
    // Un quai fait quinze mètres : deux cases de 32 m de rayon suffisent à le couvrir.
    carte.autour = (x, z) => { const l = autour(x, z), o = O.get(`${Math.floor(x / 32)},${Math.floor(z / 32)}`); return o ? [...l, ...o] : l; };
  }
  /** Avance la préparation des lignes ; `tout` : la termine, quand on ouvre le panneau. */
  private preparer(tout: boolean) {
    const g = this.calcul; if (!g) return; const fin = performance.now() + BUDGET;
    do { const r = g.next(); if (!r.done) continue; this.calcul = null; this.lignes = r.value; this.poser(); return; } while (tout || performance.now() < fin);
  }
  private poser() {
    const l = new Map<string, Desserte>(); for (const q of this.lignes) for (const { quai } of q.arrets) { const d = l.get(quai.id) ?? l.set(quai.id, { quai, lignes: [] }).get(quai.id)!; if (!d.lignes.some((k) => k.numero === q.numero)) d.lignes.push({ numero: q.numero, teinte: q.teinte }); }
    this.dessertes = [...l.values()]; this.decor.installer(this.carte, this.dessertes);
    for (const { quai } of this.dessertes) { const o = obstaclesQuai(quai), cx = Math.floor(quai.x / 32), cz = Math.floor(quai.z / 32); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = `${cx + i},${cz + j}`; this.obstacles.set(k, [...(this.obstacles.get(k) ?? []), ...o]); } }
  }
  private effacer() { this.encours = null; if (this.hud) this.hud.hidden = true; }

  offres(v: Vehicule): Ligne[] { this.preparer(true); return offresBus(this.lignes, v, this.hote.heure()); }
  accepter(l: Ligne, v: () => Vehicule): boolean {
    if (this.encours) { this.hote.dire("Un service est déjà en cours", 2); return false; }
    if (!this.hote.prendre(l.vehicule)) return false;
    this.encours = new DeroulementBus(l, tirerEchanges(l, tirage(`${l.id}:${this.service++}:${Math.floor(Date.now() / 6e4)}`), placesDe(v()))); this.voyageurs?.peupler(null, 0, "adulte");
    this.hote.dire(`${l.nom} • Premier arrêt : ${l.arrets[0].quai.nom}`, 4); return true;
  }
  abandonner() { if (!this.encours) return; this.effacer(); this.hote.dire("Service interrompu", 2.4); }
  finService() { if (this.encours) this.effacer(); }
  choc(vn: number) { this.encours?.choc(vn); }
  masse() { return this.encours?.masse ?? 0; }
  sauter() { const e = this.encours; if (!e) return; for (const ev of e.sauter()) if (ev.type === "saute") this.hote.dire(`Arrêt non desservi : ${e.ligne.arrets[ev.i].quai.nom}`, 2.4); }

  /** Portes ouvertes, le bus reste freiné : personne ne tombe, et rien à tenir. */
  commandes(c: Commandes): Commandes { return this.encours?.etape === "quai" ? { ...c, gaz: 0, freinAvant: 0, freinArriere: 0, freinMain: 1, embrayage: 1 } : c; }

  avancer(dt: number, v: Vehicule, acceleration: number) {
    const e = this.encours; if (!e) return; if (!placesDe(v)) { this.effacer(); this.hote.dire("Service interrompu : il faut un bus", 2.6); return; }
    const s = (this.dernier = etat(v, acceleration)), L = e.ligne, h = this.hote;
    for (const ev of e.avancer(dt, s)) {
      if (ev.type === "quai") {
        const q = L.arrets[ev.i].quai;
        this.occuper(q); this.voyageurs?.ouvrir(situer(q, s).w, ev.echange.descendent, e.passager);
        h.dire(`${q.nom}${ev.parfait ? " • Accostage parfait" : ""}${ev.i ? (ev.ponctuel ? " • À l'heure" : " • En retard") : ""}`, 2.4);
      } else if (ev.type === "depart") { this.voyageurs?.fermer(); const recu = h.gagner(ev.gain); if (ev.i < L.arrets.length - 1) h.dire(`${recu ? `${h.plus(ev.gain)} • ` : ""}Prochain arrêt : ${L.arrets[ev.i + 1].quai.nom}`, 3); }
      else if (ev.type === "fini") {
        h.compter?.();
        const suite = h.prete() ? " • Missions : continuer ou rendre le véhicule" : ""; this.effacer();
        h.dire(`Terminus${ev.total ? ` ${h.plus(ev.total)}` : ""} • Confort ${Math.round(ev.confort)} %${suite}`, 5);
      }
    }
  }
  private occuper(q: Quai) { const e = this.encours; if (e) this.voyageurs?.peupler(q, this.voyageurs.quai === q ? this.voyageurs.attente : e.echanges[e.i].montent, e.passager); }

  get gens(): readonly Pieton[] { return this.voyageurs?.gens ?? []; }
  /** Décor et voyageurs autour du joueur. Hors service, une ou deux personnes attendent quand même. */
  image(dt: number, temps: number, v: Vehicule, part: number, menaces: readonly Menace[]) {
    this.preparer(false); this.decor.suivre(v.x, v.z); const w = this.voyageurs, e = this.encours; if (!w) return;
    if (!w.quai || Math.hypot(w.quai.x - v.x, w.quai.z - v.z) > 170) {
      let q: Quai | null = null, d = 150; for (const a of this.dessertes) { const k = Math.hypot(a.quai.x - v.x, a.quai.z - v.z); if (k < d) { d = k; q = a.quai; } }
      if (q !== w.quai) w.peupler(q, q ? Math.round((q.variante + 0.6) * part) : 0, this.scolaire(q) ? "enfant" : "adulte");
    }
    // L'arrêt visé passe avant celui d'à côté.
    if (e && e.etape === "route" && Math.hypot(e.quai.x - v.x, e.quai.z - v.z) < 150 && (w.quai !== e.quai || w.attente < Math.min(8, e.echanges[e.i].montent))) w.peupler(e.quai, e.echanges[e.i].montent, e.passager);
    if (dt > 0) w.pas(Math.min(0.05, dt), menaces); if (temps > this.prochainHud || temps < this.prochainHud - 1) { this.prochainHud = temps + 0.12; this.montrerHud(); }
  }
  private scolaire(q: Quai | null) { const d = q && this.dessertes.find((a) => a.quai === q); return Boolean(d && d.lignes.every((l) => l.numero === "S")); }

  /** Itinéraire de l'étape en cours depuis la position du bus : jamais de demi-tour, tant qu'il suit la ligne. Null : le GPS ordinaire s'en charge. */
  tracer(v: Vehicule): Itineraire | null {
    const e = this.encours, t = e?.ligne.arrets[e.i].trajet; if (!e || !t || !this.res) return null; const p = this.res.points(t); let k = -1, d = 40; p.forEach((a, i) => { const m = Math.hypot(a.x - v.x, a.z - v.z); if (m < d) { d = m; k = i; } }); if (k < 0) return null;
    const c = this.cible(e), points = [...p.slice(k), c]; let longueur = 0; for (let i = 1; i < points.length; i++) longueur += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z); return { points, longueur };
  }
  private cible(e: DeroulementBus): PointCourse { const q = e.quai, d = this.dernier, p = placeBus(q, d?.dl ?? 1.27, d?.dL ?? 6); return { id: q.id, nom: q.nom, zone: q.zone, x: p.x, z: p.z, cap: q.cap, difficulte: 1 }; }
  affichage(): MissionLivraison[] {
    const e = this.encours; if (!e || e.etape === "quai") return []; const c = this.cible(e), l = e.ligne;
    return [{ id: `bus-${l.id}-${e.i}`, titre: l.nom, taille: "S", emplacements: 0, poidsKg: 0, depart: c, arrivee: c, distanceM: Math.round(l.longueur), recompenseBase: recette(l), tempsCible: 0, fragile: false, statut: "en_cours", integrite: e.confort, tempsEcoule: e.chrono, passagers: 0, etiquettes: ["ARRÊT", e.i === l.arrets.length - 1 ? "TERMINUS" : "ARRÊT"] }];
  }

  private montrerHud() {
    const e = this.encours; if (!e) { if (this.hud) this.hud.hidden = true; return; }
    const c = this.champs ?? this.creerHud(), n = e.ligne.arrets.length, ecrire = (el: HTMLElement, t: string) => { if (el.dataset.t !== t) { el.dataset.t = t; el.textContent = t; } }, a = e.avance, conseil = this.dernier ? e.conseil(this.dernier) : ""; this.hud!.hidden = false;
    ecrire(c.titre, `${e.ligne.numero === "S" ? "Scolaire" : `Ligne ${e.ligne.numero}`} • ${e.i + 1}/${n} ${e.quai.nom}`);
    ecrire(c.horaire, a === null ? (e.etape === "quai" ? "À l'heure" : "Rejoignez le premier arrêt") : a >= 0 ? `À l'heure • ${minutes(a)}` : `Retard • ${minutes(a)}`); c.horaire.classList.toggle("tard", a !== null && a < 0);
    ecrire(c.detail, e.etape === "quai" ? `Montée et descente • ${Math.ceil(e.reste)} s` : conseil ? CONSEILS[conseil] : `Voyageurs ${e.bord} • Confort ${Math.round(e.confort)} %`);
    const s = this.saut!, voir = e.etape === "route" && e.i < n - 1; if (s.hidden === voir) s.hidden = !voir;
  }
  private creerHud() {
    const h = document.createElement("div"), el = (n: string, k: string) => { const x = document.createElement(n); x.className = k; h.append(x); return x; }; h.id = "bus-hud"; h.setAttribute("role", "status"); this.hud = h;
    const titre = el("strong", ""), horaire = el("span", "horaire"), detail = el("span", "aide"), s = (this.saut = el("button", "") as HTMLButtonElement); s.type = "button"; s.textContent = "Passer cet arrêt"; s.onclick = () => { this.sauter(); s.blur(); }; document.body.append(h); return (this.champs = { titre, horaire, detail });
  }

  /** Cartes du panneau des missions. */
  panneau(v: () => Vehicule, refaire: () => void, partir: () => void): HTMLElement[] {
    const el = (n: string, classe: string, texte: string) => { const x = document.createElement(n); x.className = classe; x.textContent = texte; return x; }, bouton = (t: string, f: () => void) => { const b = el("button", "", t) as HTMLButtonElement; b.type = "button"; b.onclick = f; return b; };
    const carte = (l: Ligne, active: boolean, ...suite: HTMLElement[]) => {
      const c = el("div", `liv-carte${active ? " active" : ""}`, ""), tete = el("div", "liv-head", ""), badges = el("div", "liv-badges", "");
      const num = el("span", "badge-taille", l.numero); num.style.background = `#${l.teinte.toString(16).padStart(6, "0")}`; num.style.color = l.scolaire ? "#1b1d21" : "#fff"; const arrets = el("span", "badge-info", `${l.arrets.length} arrêts`);
      tete.append(el("strong", "", l.nom), el("span", "liv-gain", this.hote.montant(recette(l)))); badges.append(...(active ? [] : [el("span", "badge-loin", this.hote.loin(l.arrets[0].quai.x, l.arrets[0].quai.z).texte)]), num, arrets, el("span", "badge-info", `Trajet ${(l.longueur / 1000).toFixed(1).replace(".", ",")} km`));
      c.append(tete, badges, el("div", "liv-trajet", l.arrets.map((a) => a.quai.nom).join(" → ")), el("div", "liv-trajet", `${voitureParId(l.vehicule).nom} • ${this.hote.possede(l.vehicule) ? "le vôtre" : "véhicule prêté"}`), ...suite); return c;
    };
    if (this.encours) return [carte(this.encours.ligne, true, bouton("Interrompre le service", () => { this.abandonner(); refaire(); }))];
    const l = this.carte?.estPiste ? [] : this.offres(v()).map((q) => ({ q, d: this.hote.loin(q.arrets[0].quai.x, q.arrets[0].quai.z).metres })).sort((a, b) => a.d - b.d).map(({ q }) => carte(q, false, bouton("Prendre le service", () => { if (this.accepter(q, v)) partir(); })));
    return l.length ? l : [el("p", "liv-vide", "Les bus ne circulent que dans le monde ouvert.")];
  }
}
