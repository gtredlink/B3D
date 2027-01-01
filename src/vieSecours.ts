// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Secours à l'écran : véhicule prêté, gyrophares et deux-tons, missions, lance et citerne. Un seul point de branchement pour `main.ts`,
 * qui prête ses services (véhicule, argent, messages) par `HoteSecours`.
 */
import * as THREE from "three";
import type { BatimentMonde, Carte } from "./carte/types.ts";
import type { Obstacle } from "./chocs.ts";
import { ecartCap, Lance, REMPLISSAGE } from "./incendie.ts";
import { chiffrer, DeroulementSecours, DUREE_BALISAGE, type Intervention, NOMS_GENRES, NOMS_NIVEAUX, proposer, RAYON_BORNE, type Sites, sitesDe } from "./interventions.ts";
import { Guide } from "./itineraire.ts";
import type { MissionLivraison } from "./livraisons.ts";
import { gabaritEpave, ModeleIntervention } from "./modeleIntervention.ts";
import type { Commandes, Vehicule } from "./physique/vehicule.ts";
import type { Trafic, TraficReseau } from "./trafic.ts";
import type { TraficCircuit } from "./traficCircuit.ts";
import { convient, equipementDe } from "./livrees.ts";
import { type FicheVoiture, VOITURES } from "./voitures.ts";
import type { Secours } from "./voituresSecours.ts";

export interface Retour { x: number; y: number; z: number; cap: number }
export interface HoteSecours {
  dire(texte: string, duree: number): void;
  /** Verse la somme (réglée par la difficulté) et rend le montant réellement reçu, puis son texte « +120 € ». */
  /** Mission menée au bout. */ compter?(): void;
  gagner(somme: number): number; plus(somme: number): string; montant(somme: number): string;
  loin(x: number, z: number): { metres: number; texte: string };
  possede(id: string): boolean;
  /** Met la personne au volant : le sien si elle l'a, sinon un prêt. Faux si c'est impossible pour l'instant. */
  prendre(m: Intervention): boolean;
  /** Rend le véhicule prêté ; `ou` : on se retrouve là où l'on avait pris la mission. */
  rendre(ou?: Retour): void;
  /** Poursuite en cours : l'hôpital attend. */ traque?(): boolean;
  prete(): boolean;
  trafic(): Trafic | TraficReseau | TraficCircuit;
}
const nomDe = (id: string) => VOITURES.find((f) => f.id === id)!.nom;
/** Équipement de secours du véhicule conduit, ou null. */
export const secoursDe = (v: Vehicule): Secours | null => (v.genre === "voiture" ? equipementDe(v.fiche as FicheVoiture) : null);

export class VieSecours {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  /** Deux-tons : ils ne vont jamais sans les gyrophares. */
  sirene = false; gyro = false; /** Où la circulation est retenue, ou null. */ private barrage: { x: number; z: number } | null = null; encours: DeroulementSecours | null = null; offres: Intervention[] = [];
  readonly lance = new Lance(); private eaux = new Map<string, number>(); private immobile = 0; private rappel = 0;
  private carte: Carte | null = null; private sites: Sites | null = null; private guide: Guide | null = null; private batiments: readonly BatimentMonde[] = [];
  private modele = new ModeleIntervention(); private hote: HoteSecours; private obstacles: Obstacle[] = []; private tirages = 0; private buse = new THREE.Vector3(); private vue = 0; /** Vue relevée pendant l'arrosage, 0 à 1. */ hausse = 0; private brut: Commandes | null = null;
  private retour: Retour | null = null; private casse = 0;
  private hud: HTMLElement | null = null; private champs: Record<"titre" | "eau" | "jauge" | "detail", HTMLElement> | null = null; private prochainHud = 0; private remplit = false;
  constructor(scene: THREE.Object3D, hote: HoteSecours) { scene.add(this.modele.racine); this.hote = hote; }

  /** Change de monde. Les véhicules de la scène deviennent des obstacles comme les autres. */
  installer(carte: Carte | null, batiments: readonly BatimentMonde[] = []) {
    this.effacer(); this.carte = carte; this.sites = null; this.guide = null; this.batiments = batiments; this.offres = [];
    if (!carte) return;
    const autour = carte.autour.bind(carte);
    carte.autour = (x, z) => { const l = autour(x, z); return this.obstacles.length && this.encours && Math.hypot(this.encours.m.lieu.x - x, this.encours.m.lieu.z - z) < 160 ? [...l, ...this.obstacles] : l; };
  }
  private effacer() {
    this.encours = null; this.obstacles = []; this.lance.fermer(); this.eteindre(); this.modele.installer(null, () => 0); if (this.hud) this.hud.hidden = true;
    const t = this.hote.trafic(); if ("couper" in t) t.couper(null);
  }

  // --- Citerne
  eau(v: Vehicule): number { const s = secoursDe(v); return s?.eau ? this.eaux.get(v.fiche.id) ?? s.eau : 0; }
  /** Masse (kg) de l'eau à bord. */
  masse(v: Vehicule) { return this.eau(v); }

  // --- Missions
  proposer(v: Vehicule, neuves = false) {
    if (!this.carte || this.carte.estPiste) return (this.offres = []);
    if (this.offres.length && !neuves) return this.offres;
    this.sites ??= sitesDe(this.carte, this.batiments); const g = (this.guide ??= new Guide(this.carte.routes));
    return (this.offres = proposer(this.carte, this.sites, `${Math.floor(Date.now() / 3.6e6)}:${this.tirages++}`, v, (a, b) => g.tracer(a.x, a.z, b.x, b.z)));
  }
  /** Le délai se compte depuis l'endroit où l'on part, pas depuis celui où la liste a été dressée. */
  private delai(m: Intervention, v: { x: number; z: number }) { const g = (this.guide ??= new Guide(this.carte!.routes)); return chiffrer(m, v, (a, b) => g.tracer(a.x, a.z, b.x, b.z)); }
  /** Urgence en cours : radars et police ne comptent plus, et la circulation est plus dense. */
  get urgence() { return this.encours?.m.urgence === true; }
  /** Transport ordinaire en cours : code de la route, radars et permis comme pour tout le monde. */
  get transport() { return this.encours?.m.urgence === false; }
  accepter(m: Intervention, v: Vehicule): boolean {
    if (this.encours) { this.hote.dire("Une intervention est déjà en cours", 2); return false; }
    const retour = { x: v.x, y: v.y, z: v.z, cap: v.cap }; this.delai(m, v);
    if (!this.hote.prendre(m)) return false;
    this.retour = retour; this.casse = 0;
    this.offres = this.offres.filter((o) => o !== m); this.encours = new DeroulementSecours(m); this.liberer(); this.sirene = this.gyro = m.urgence; this.modele.installer(m, this.carte!.hauteurSol);
    this.obstacles = [...m.epaves.map((e): Obstacle => { const g = gabaritEpave(e); return { forme: "boite", x: e.x, z: e.z, cap: e.cap, dl: g.dl, dL: g.dL, nom: g.nom }; }), ...(m.borne ? [{ x: m.borne.x, z: m.borne.z, r: 0.22, nom: "la borne incendie" }] : [])];
    this.hote.dire(`${m.titre} : ${m.lieu.nom} • ${m.urgence ? "Urgence : ni radars ni police" : "Sans urgence : respectez le code de la route"}`, 5); return true;
  }
  /** Véhicule détruit, noyé ou retiré : mission perdue. Un véhicule prêté disparaît, et l'on retrouve le sien où on l'avait laissé. */
  echouer(pourquoi: string) {
    if (!this.encours) return; const prete = this.hote.prete(), ou = this.retour ?? undefined; this.effacer(); this.offres = [];
    if (prete) this.hote.rendre(ou); this.hote.dire(`Mission perdue : ${pourquoi}`, 6);
  }
  /** Véhicule hors d'usage : le temps de voir l'accident, puis la mission est perdue. */
  detruit(dt: number, hors: boolean) { if (!this.encours || !hors) { this.casse = 0; return; } if ((this.casse += dt) > 3) { this.casse = 0; this.echouer("véhicule détruit"); } }
  abandonner() { if (!this.encours) return; this.effacer(); this.offres = []; this.hote.dire("Intervention abandonnée", 2.6); }
  /** Fin de service : plus de mission, et le véhicule prêté est rendu. */
  finService() { if (this.encours) this.effacer(); this.eteindre(); if (this.hote.prete()) this.hote.rendre(); }
  choc(vn: number) { this.encours?.choc(vn); }
  affichage(): MissionLivraison[] { return this.encours?.pourAffichage() ?? []; }

  // --- Feux bleus, deux-tons, barrage
  private eteindre() { this.sirene = this.gyro = false; this.liberer(); const t = this.hote.trafic(); if ("barrer" in t) t.sirene = t.gyro = false; }
  private liberer() { if (!this.barrage) return; this.barrage = null; const t = this.hote.trafic(); if ("barrer" in t) t.barrer(null); }
  /** Un transport ordinaire n'a droit ni aux feux bleus ni aux deux-tons. */
  private refuser() { if (this.transport) this.hote.dire("Transport sans urgence : ni gyrophares ni deux-tons", 2.4); return this.transport; }
  /** Gyrophares seuls : discrets, ils aident à passer sans réveiller le quartier. Les éteindre coupe tout. */
  basculerGyro(v: Vehicule) {
    if (this.refuser()) return;
    if (!secoursDe(v)) { this.hote.dire("Réservé aux véhicules de secours", 1.6); return; }
    if (this.gyro) { this.eteindre(); this.hote.dire("Gyrophares éteints", 1.2); } else { this.gyro = true; this.hote.dire("Gyrophares allumés", 1.2); }
  }
  /** À l'arrêt sur la route, retient la circulation des deux sens, ou de tout le carrefour ; repartir la libère. */
  bloquer(v: Vehicule) {
    if (this.refuser()) return;
    if (!secoursDe(v)) { this.hote.dire("Réservé aux véhicules de secours", 1.6); return; }
    if (this.barrage) { this.liberer(); this.hote.dire("Circulation rétablie", 1.6); return; }
    if (v.vitesse > 0.8) { this.hote.dire("Arrêtez-vous pour bloquer la circulation", 1.8); return; }
    const t = this.hote.trafic(); if (!("barrer" in t) || !t.barrer(v)) { this.hote.dire("Pas de route à bloquer ici", 1.8); return; }
    this.barrage = { x: v.x, z: v.z }; this.gyro = true; this.hote.dire("Circulation bloquée", 1.8);
  }
  get bloque() { return this.barrage !== null; }
  /** Le bouton de barrage ne se montre qu'à l'arrêt, feux allumés, ou pour rétablir. */
  peutBloquer(v: Vehicule) { return this.barrage !== null || Boolean(this.gyro && v.vitesse < 0.8 && secoursDe(v) && this.carte && !this.carte.estPiste); }
  /** Manette, un seul bouton : en roulant éteint → deux-tons → gyrophares seuls ; à l'arrêt éteint → gyrophares → barrage. */
  enchainer(v: Vehicule) {
    if (!secoursDe(v) || this.lance.ouverte || this.aPortee(v)) return this.actionner(v);
    if (this.barrage || (this.gyro && !this.sirene && v.vitesse >= 0.8)) return this.basculerGyro(v);
    if (v.vitesse >= 0.8 || this.sirene) return this.actionner(v);
    if (!this.gyro) this.basculerGyro(v); else { this.bloquer(v); if (!this.barrage) this.eteindre(); }
  }

  /** Touche de secours : la lance devant un feu, à l'arrêt ; sinon les deux-tons, avec les gyrophares. */
  actionner(v: Vehicule) {
    const s = secoursDe(v); if (!s) { this.hote.dire("Réservé aux véhicules de secours", 1.6); return; }
    if (this.refuser()) return;
    if (this.lance.ouverte) { this.lance.fermer(); this.hote.dire("Lance rangée", 1.2); return; }
    if (this.aPortee(v)) { this.lance.ouvrir(v.x, v.z, v.cap, this.encours!.feu); this.hote.dire("Lance en main : accélérez pour arroser, dirigez pour viser", 3); return; }
    this.sirene = !this.sirene; if (this.sirene) this.gyro = true; this.hote.dire(this.sirene ? "Gyrophares et deux-tons" : "Gyrophares seuls", 1.2);
  }
  /** Vrai si le camion est arrêté, l'étape venue, et au moins un foyer vif sous la lance. */
  aPortee(v: Vehicule): boolean {
    const s = secoursDe(v), e = this.encours; return Boolean(s?.eau && e?.etape === "feu" && v.vitesse < 0.8 && e.feu.foyers.some((f) => f.force > 0 && Math.hypot(f.x - v.x, f.z - v.z) < s.portee));
  }
  /** Lance en main, le camion reste freiné : l'accélérateur et la direction servent au jet. */
  commandes(c: Commandes): Commandes { this.brut = c; return this.lance.ouverte ? { ...c, gaz: 0, freinAvant: 0, freinArriere: 0, freinMain: 1, direction: 0, embrayage: 1 } : c; }

  avancer(dt: number, v: Vehicule, acceleration: number) {
    const s = secoursDe(v), e = this.encours, carte = this.carte, trafic = this.hote.trafic();
    if (!s && this.gyro) this.eteindre();
    if ("couper" in trafic) { trafic.sirene = this.sirene; trafic.gyro = this.gyro; }
    if (this.barrage && Math.hypot(v.x - this.barrage.x, v.z - this.barrage.z) > 12) { this.liberer(); this.hote.dire("Circulation rétablie", 1.6); }
    this.immobile = v.vitesse < 0.5 ? this.immobile + dt : 0;
    if (e && !(v.genre === "voiture" && convient(v.fiche as FicheVoiture, e.m))) { this.effacer(); this.hote.dire("Intervention annulée : ce véhicule ne convient pas", 2.6); return; }
    if (s?.eau) this.remplir(dt, v, s);
    if (!e || !s || !carte) return;
    if (this.hote.traque?.()) { e.temps += dt; return; }
    // La route se ferme quand on approche : personne n'attend un secours encore à l'autre bout de l'île.
    if (e.m.coupure && "couper" in trafic && !trafic.coupee && Math.hypot(v.x - e.m.lieu.x, v.z - e.m.lieu.z) < 900) trafic.couper(e.m.coupure, v);
    if (this.lance.ouverte) {
      if (v.vitesse > 1.5) this.lance.fermer();
      else { const eau = this.eau(v), n = this.lance.suivre(dt, this.brut?.gaz ?? 0, this.brut?.direction ?? 0, v, eau, s.debit, s.portee, e.feu, carte.hauteurSol); if (n > 0) { this.eaux.set(v.fiche.id, eau - n); if (eau - n <= 0) this.hote.dire("Citerne vide : rejoignez la borne incendie", 3); } }
    }
    for (const ev of e.avancer(dt, { x: v.x, z: v.z, vitesse: v.vitesse, acceleration, gyro: this.gyro, portee: s.portee })) {
      if (ev.type === "sur_place") this.hote.dire(e.m.genre === "accident" ? this.gyro ? "Restez là, on balise la zone" : "Allumez les gyrophares pour protéger la zone" : "Sur place : prenez la lance", 3);
      else if (ev.type === "balise") { this.modele.baliser(); this.hote.dire("Zone protégée : prenez la lance", 3); }
      else if (ev.type === "charge") this.hote.dire(`Blessé à bord → ${e.m.arrivee!.nom} • ${e.m.raison}`, 3.6);
      else if (ev.type === "eteint") this.lance.fermer();
      else if (ev.type === "fini") {
        this.hote.compter?.();
        const recu = this.hote.gagner(ev.gain), det = recu ? [ev.rapide ? `rapide ${this.hote.plus(ev.rapide)}` : "", ev.soin ? `en douceur ${this.hote.plus(ev.soin)}` : "", ev.retenue ? `retard −${this.hote.montant(ev.retenue)}` : ""].filter(Boolean).join(", ") : "";
        const suite = this.hote.prete() ? " • Missions : continuer ou rendre le véhicule" : ""; this.effacer(); this.offres = [];
        this.hote.dire(`${e.m.genre === "ambulance" ? "Blessé confié à l'hôpital" : "Feu éteint"}${recu ? ` ${this.hote.plus(ev.gain)}` : ""}${det ? ` (${det})` : ""}${suite}`, 5);
      }
    }
    if (e.etape === "balisage" && e.m.genre === "accident" && !this.gyro && (this.rappel -= dt) <= 0) { this.rappel = 8; this.hote.dire("Allumez les gyrophares pour protéger la zone", 2.5); }
  }
  private remplir(dt: number, v: Vehicule, s: Secours) {
    const eau = this.eau(v), b = this.encours?.m.borne, sources = [...(b ? [b] : []), ...(this.carte?.stations ?? [])];
    const ici = eau < s.eau && v.vitesse < 0.8 && !this.lance.ouverte && sources.some((q) => Math.hypot(q.x - v.x, q.z - v.z) < RAYON_BORNE); if (!ici) { this.remplit = false; return; }
    if (!this.remplit) { this.remplit = true; this.hote.dire("Remplissage de la citerne", 1.8); }
    const n = Math.min(s.eau, eau + REMPLISSAGE * dt); this.eaux.set(v.fiche.id, n); if (n >= s.eau) this.hote.dire("Citerne pleine", 1.6);
  }

  // --- À l'écran
  /** Deux-tons audible : en roulant, puis coupé une fois garé ; les gyrophares, eux, restent allumés. */
  get deuxTons() { return this.sirene && this.immobile < 2.5; }
  /** Où est la personne qui conduit : bouton tactile et décalage du regard vers le jet (rad / 2,7, comme le stick droit). */
  bouton(v: Vehicule): string { return !secoursDe(v) || this.transport ? "" : this.lance.ouverte ? "Ranger" : this.aPortee(v) ? "Lance" : "Sirène"; }
  regard(dt: number, v: Vehicule): number { this.hausse += (Number(this.lance.ouverte) - this.hausse) * Math.min(1, 3 * dt); if (this.hausse < 1e-3) this.hausse = 0; const a = this.lance.ouverte ? ecartCap(this.lance.cap, v.cap) / 2.7 : 0; this.vue += (a - this.vue) * Math.min(1, 4 * dt); if (Math.abs(this.vue) < 1e-3 && !a) this.vue = 0; return this.vue; }

  image(temps: number, v: Vehicule, modele: { gyrophares?: { suivre(actif: boolean, t: number, nuit: number): void } | null; lance?: THREE.Vector3 | null; repereCaisse: THREE.Object3D }, nuit: number) {
    modele.gyrophares?.suivre(this.gyro, temps, nuit);
    if (this.lance.ouverte && modele.lance) { this.buse.copy(modele.lance).setY(modele.lance.y); modele.repereCaisse.localToWorld(this.buse); }
    this.modele.suivre(temps, this.encours && Math.hypot(v.x - this.encours.m.lieu.x, v.z - this.encours.m.lieu.z) < 1200 ? this.encours.feu.foyers : [], this.lance.ouverte ? this.lance : null, this.buse);
    if (temps > this.prochainHud || temps < this.prochainHud - 1) { this.prochainHud = temps + 0.1; this.montrerHud(v); }
  }
  private montrerHud(v: Vehicule) {
    const s = secoursDe(v), e = this.encours, voir = Boolean(s?.eau && (e?.etape === "feu" || e?.etape === "balisage" || this.eau(v) < s.eau));
    if (!voir) { if (this.hud) this.hud.hidden = true; return; }
    const c = this.champs ?? this.creerHud(), eau = this.eau(v), n = e?.feu.actifs ?? 0, texte = (el: HTMLElement, t: string) => { if (el.dataset.t !== t) { el.dataset.t = t; el.textContent = t; } };
    this.hud!.hidden = false; c.jauge.style.width = `${(100 * eau) / s!.eau}%`; texte(c.eau, `Eau : ${Math.round(eau / 50) * 50} L`);
    texte(c.titre, e?.etape === "feu" ? `Foyers : ${n}` : e?.etape === "balisage" ? "Balisage" : "Citerne");
    texte(c.detail, this.remplit ? "Remplissage…" : e?.etape === "balisage" ? (this.gyro ? `Zone protégée dans ${Math.max(1, Math.ceil(DUREE_BALISAGE - e.balisage))} s` : "Allumez les gyrophares") : eau <= 0 ? "Citerne vide : borne incendie ou station"
      : this.lance.ouverte ? "Accélérer : arroser • Diriger : viser" : this.aPortee(v) ? "3 : prendre la lance" : e?.etape === "feu" ? "Arrêtez-vous plus près du feu" : "À remplir : borne incendie ou station");
  }
  private creerHud() {
    const h = document.createElement("div"), el = (n: string, k: string, p: HTMLElement) => { const x = document.createElement(n); x.className = k; p.append(x); return x; };
    h.id = "secours-hud"; h.setAttribute("role", "status"); this.hud = h; const titre = el("strong", "", h), cuve = el("span", "cuve", h), jauge = el("i", "", cuve), eau = el("b", "", cuve), detail = el("span", "aide", h); document.body.append(h);
    return (this.champs = { titre, eau, jauge, detail });
  }

  /** Cartes du panneau des missions. `refaire` : redessine le panneau ; `partir` : le ferme et rend la main. */
  panneau(v: Vehicule, refaire: () => void, partir: () => void): HTMLElement[] {
    const el = (n: string, classe: string, texte: string) => { const x = document.createElement(n); x.className = classe; x.textContent = texte; return x; }, bouton = (t: string, f: () => void) => { const b = el("button", "", t) as HTMLButtonElement; b.type = "button"; b.onclick = f; return b; };
    const carte = (m: Intervention, active: boolean, ...suite: HTMLElement[]) => {
      const c = el("div", `liv-carte${active ? " active" : ""}`, ""), tete = el("div", "liv-head", ""), badges = el("div", "liv-badges", ""), r = el("div", "liv-trajet", m.raison); r.style.fontStyle = "italic";
      tete.append(el("strong", "", m.titre), el("span", "liv-gain", this.hote.montant(m.gain))); badges.append(...(active ? [] : [el("span", "badge-loin", this.hote.loin(m.lieu.x, m.lieu.z).texte)]), el("span", "badge-taille taille-L", NOMS_GENRES[m.genre]), el("span", m.niveau === 3 ? "badge-fragile" : "badge-info", NOMS_NIVEAUX[m.niveau]), el("span", m.urgence ? "badge-fragile" : "badge-info", m.urgence ? "Urgence" : "Sans urgence"), el("span", "badge-info", `Délai ${Math.floor(m.tempsCible / 60)}:${String(m.tempsCible % 60).padStart(2, "0")}`), el("span", "badge-info", `Trajet ${(m.distanceM / 1000).toFixed(1).replace(".", ",")} km`));
      c.append(tete, badges, r, el("div", "liv-trajet", m.arrivee ? `${m.lieu.nom} → ${m.arrivee.nom}` : m.lieu.nom), el("div", "liv-trajet", v.genre === "voiture" && convient(v.fiche as FicheVoiture, m) ? `${v.fiche.nom} • le vôtre` : `${nomDe(m.vehicule)} • ${this.hote.possede(m.vehicule) ? "le vôtre" : "véhicule prêté"}`), ...suite); return c;
    };
    if (this.encours) return [carte(this.encours.m, true, bouton("Abandonner", () => { this.abandonner(); refaire(); }))];
    const l = this.proposer(v).map((m) => ({ m: this.delai(m, v), d: this.hote.loin(m.lieu.x, m.lieu.z).metres })).sort((a, b) => a.d - b.d).map(({ m }) => carte(m, false, bouton("Partir en intervention", () => { if (this.accepter(m, v)) partir(); })));
    if (this.hote.prete()) { const c = el("div", "liv-carte active", ""); c.append(el("strong", "", "Véhicule prêté"), bouton("Rendre le véhicule", () => { this.finService(); partir(); })); l.unshift(c); }
    return l.length ? l : [el("p", "liv-vide", "Les secours n'interviennent que dans le monde ouvert.")];
  }
}

