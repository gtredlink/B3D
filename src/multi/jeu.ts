/** Multijoueur (bêta) : tient la partie en cours pour le jeu. `main.ts` lui donne ses accès et l'appelle à chaque image. */
import * as THREE from "three";
import type { FicheMoto } from "../motos.ts";
import type { FicheVoiture } from "../voitures.ts";
import type { Commandes, Vehicule } from "../physique/vehicule.ts";
import type { Usager } from "../trafic.ts";
import { corpsDe, type Corps } from "../physique/collisions.ts";
import { corpsDistants, joueurDe, PERIME, releverChocs } from "./contact.ts";
import { DRAPEAUX, type EtatVehicule } from "./etat.ts";
import { liaisonDirecte, type Liaison } from "./liaison.ts";
import { JOUEURS_MAX, PartieMulti, type Bosse, type Casse, type ChocRecu, type Joueur, type Presentation, type Salle } from "./partie.ts";
import { etatDe } from "./releve.ts";
import { VueMulti, type AccesVue } from "./vue.ts";

/** Sans personne au bout de ce délai (ms), le code ne mène à aucune partie. */
const ATTENTE = 25_000, PROTECTION = 2500;
export interface AccesMulti {
  scene: THREE.Scene; retirer(o: THREE.Object3D): void; sol(x: number, z: number, y: number): number; dire(texte: string, s?: number): void;
  fiche(genre: "moto" | "voiture", id: string): FicheVoiture | FicheMoto | null; gabarit(genre: "moto" | "voiture", f: FicheVoiture | FicheMoto): { m: number; I: number; dl: number; dL: number; coin?: readonly [number, number] };
  /** Usure, énergie et dégâts, de 0 à 1. */ lent(): { pneus: number; energie: number; degats: number };
  presentation(): Presentation; vehicule(): Vehicule;
  /** Ouvre la carte de la partie, circulation coupée, heure et météo communes. */ entrer(s: Salle): void; ambiance(s: Salle): void; sortir(): void;
  bosse(j: Joueur, b: Bosse): void; casse(c: Casse): void; rafraichir(): void;
}
export type Phase = "aucune" | "recherche" | "partie";
export class JeuMulti {
  p: PartieMulti | null = null; code = ""; phase: Phase = "aucune"; vue: VueMulti; panne = "";
  /** Instant commun (ms) de la dernière image : celui de notre position et de celles des autres. */ instant = 0;
  private mien: Corps | null = null; private a: AccesMulti; private depuis = 0; private fin = 0; private protege = 0; private recus: { j: Joueur; c: ChocRecu }[] = []; private dernier: EtatVehicule | null = null; private essai = 0; private vehicule = ""; private prochain = 0; private metres = 0; private dose = 0; private tole: { j: Joueur; b: Bosse }[] = []; private coup = 0;
  constructor(a: AccesMulti) {
    this.a = a; const v: AccesVue = { scene: a.scene, retirer: (o) => a.retirer(o), sol: (x, z, y) => a.sol(x, z, y), fiche: (j) => (j.p ? a.fiche(j.p.genre, j.p.vehicule) : null) }; this.vue = new VueMulti(v);
    // Onglet caché : plus d'images, mais les autres doivent savoir qu'on est toujours là.
    setInterval(() => this.p?.sonder(), 83);
    setInterval(() => { if (this.p && document.hidden) this.envoyer(null, true); }, 500);
  }
  get actif() { return this.p !== null; }
  get estHote() { return this.p?.estHote ?? false; }

  async ouvrir(code: string, salle: Salle | null, relier: (code: string, n: number) => Promise<Liaison> = liaisonDirecte) {
    this.quitter(); const moi = ++this.essai; this.code = code; this.phase = "recherche"; this.panne = ""; this.depuis = performance.now(); this.a.rafraichir();
    try {
      const l = await relier(code, JOUEURS_MAX); if (moi !== this.essai) { l.quitter(); return; }
      this.p = new PartieMulti(l, this.a.presentation(), {
        gabarit: (p) => { const f = this.a.fiche(p.genre, p.vehicule); return f && this.a.gabarit(p.genre, f); },
        salle: (s, premiere) => { if (premiere) { this.phase = "partie"; this.proteger(); this.a.entrer(s); } else this.a.ambiance(s); this.a.rafraichir(); },
        change: (q, j) => this.changer(q, j), choc: (j, c) => { if (this.recus.length < 20) this.recus.push({ j, c }); }, bosse: (j, b) => { if (this.tole.length < 200) this.tole.push({ j, b }); }, repare: (j) => { this.tole = this.tole.filter((q) => q.j !== j); this.vue.reparer(j); }, casse: (c) => this.a.casse(c),
      }, salle);
      if (salle) { this.phase = "partie"; this.proteger(); this.a.entrer(salle); }
    } catch (e) { console.warn("[multi]", e); if (moi === this.essai) { this.phase = "aucune"; this.panne = "Connexion impossible : vérifiez votre accès à internet."; } }
    this.a.rafraichir();
  }
  private changer(q: "arrivee" | "depart" | "hote" | "vehicule" | "tour" | "echec" | "coupure" | "retour", j: Joueur | null) {
    const nom = j?.p?.nom ?? "Un joueur";
    if (q === "echec") { if (this.phase === "recherche") this.panne = "Liaison directe refusée par l'un des deux réseaux. Essayez depuis le même Wi-Fi."; else this.a.dire("Un joueur n'a pas pu se relier à vous", 4); }
    if ((q === "arrivee" || q === "vehicule") && j) this.vue.installer(j);
    if (q === "arrivee") this.a.dire(`${nom} rejoint la partie`, 3); if (q === "depart" && j) { this.vue.oter(j.id); this.a.dire(`${nom} a quitté la partie`, 3); }
    if (q === "coupure") this.a.dire(`Liaison perdue avec ${nom} : sa place est gardée une minute`, 4); if (q === "retour" && j) { this.vue.installer(j); this.a.dire(`${nom} est de retour`, 3); }
    if (q === "tour" && j && j.dernier === j.meilleur) this.a.dire(`${nom} : ${tempsCourt(j.meilleur)}`, 3);
    this.a.rafraichir();
  }
  quitter() { this.essai++; if (!this.p) { this.phase = "aucune"; return; } this.p.quitter(); this.p = null; this.phase = "aucune"; this.vue.vider(); this.recus = []; this.tole = []; this.dernier = null; this.vehicule = ""; this.a.sortir(); this.a.rafraichir(); }
  exclure(id: string) { this.p?.exclure(id); this.a.rafraichir(); }
  /** L'hôte emmène tout le monde ailleurs. */
  changerCircuit(s: Salle) { this.proteger(); this.a.entrer(s); this.a.rafraichir(); }
  /** Posé ailleurs ou de retour : intouchable le temps de repartir, et tant qu'on chevauche quelqu'un. */
  proteger() { this.protege = performance.now() + PROTECTION; }
  get estProtege() { return performance.now() < this.protege; }

  // --- Physique
  /** `image` : l'instant que le navigateur donne à l'image. La physique avance d'une image à l'autre sur ces instants-là ; dater avec l'heure de l'exécution, qui flotte de quelques millisecondes, déplacerait la voiture de vingt centimètres à 180 km/h. */
  debut(image: number) { if (this.p) this.fin = this.p.horloge.a(image); }
  corps(reste: number): Usager[] { this.mien = corpsDe(this.a.vehicule()); return this.p && !this.estProtege ? corpsDistants(this.p, this.fin - reste * 1000) : []; }
  releve(reste: number, info: Parameters<typeof releverChocs>[2]) { if (this.p && this.mien) releverChocs(this.p, this.fin - reste * 1000, info, this.mien); }
  estJoueur(u: Usager | undefined) { return this.p !== null && joueurDe(this.p, u) !== null; }
  /** Chocs annoncés à vivre maintenant. Après un gel, la position se recale tout de suite et les dégâts suivent un par un, sans poussée. */
  chocsRecus(): { j: Joueur; c: ChocRecu; vieux: boolean }[] {
    if (!this.p || !this.recus.length) return []; const t = this.p.horloge.maintenant(), l = this.recus.filter((r) => t - r.c.t <= PERIME).map((r) => ({ ...r, vieux: false })); this.recus = this.recus.filter((r) => t - r.c.t > PERIME);
    if (this.recus.length && t > this.dose) { this.dose = t + 250; l.push({ ...this.recus.shift()!, vieux: true }); } return l;
  }

  // --- Chaque image
  image(dt: number, reste: number, cmd: Commandes, drapeaux: number, arrete: boolean, oeil: THREE.Vector3) {
    if (this.phase === "recherche" && performance.now() - this.depuis > ATTENTE) { const m = this.panne || "Aucune partie trouvée avec ce code. L'hôte doit être en ligne."; this.quitter(); this.panne = m; this.a.rafraichir(); }
    const p = this.p; if (!p || this.phase !== "partie") { p?.tic(null); return; }
    if (this.estProtege) { const v = this.a.vehicule(); for (const j of p.joueurs.values()) { const c = j.distant?.etat && j.distant.corps; if (c && this.protege - performance.now() < 300 && Math.hypot(c.x - v.x, c.z - v.z) < 6 && !j.distant!.absent(p.horloge.maintenant())) this.protege = performance.now() + 300; } }
    if (performance.now() > this.prochain) { this.prochain = performance.now() + 400; const q = this.a.presentation(), c = JSON.stringify(q); if (c !== this.vehicule) { if (this.vehicule) { p.presenter(q); this.proteger(); } this.vehicule = c; } this.a.rafraichir(); }
    const t = arrete ? p.horloge.maintenant() : this.fin - reste * 1000, v = this.a.vehicule(); this.instant = t; this.metres += v.u * dt;
    // Tôle des autres : une bosse seule paraît aussitôt, une liste rattrapée se répartit sur quelques images.
    if (this.tole.length && (this.coup += dt) > 0.12) { this.coup = this.tole.length > 1 ? 0 : 0.12; const { j, b } = this.tole.shift()!; if (p.joueurs.has(j.id)) this.a.bosse(j, b); }
    this.envoyer(arrete ? null : { ...etatDe(v, cmd, t, drapeaux | (this.estProtege ? DRAPEAUX.protege : 0)), tour: this.metres }, arrete); this.vue.suivre(p.joueurs.values(), t, dt, oeil);
  }
  private envoyer(e: EtatVehicule | null, absent: boolean) {
    const p = this.p; if (!p) return; if (absent !== p.estAbsent) { p.absenter(absent); if (!absent) this.proteger(); }
    if (e) this.dernier = e; else if (this.dernier) e = { ...this.dernier, t: p.horloge.maintenant(), vx: 0, vz: 0, w: 0, ax: 0, az: 0 }; p.tic(e, this.a.lent());
  }
  heure(s: Salle): number { return (((s.heure + ((this.p!.horloge.maintenant() - s.t) / 1000) * s.cadence) % 24) + 24) % 24; }
  /** Retard d'un joueur : âge moyen de ses nouvelles, en mots. */
  qualite(j: Joueur): string { const p = this.p; if (!p || !j.distant) return "connexion"; const t = p.horloge.maintenant(), a = j.distant.absent(t); if (j.coupe) return "liaison coupée"; if (a) return j.distant.silence(t) > 1 ? "liaison coupée" : "en pause"; const r = j.distant.retard; return `${Math.max(1, Math.round(r))} ms`; }
}
export const tempsCourt = (t: number) => (t ? `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, "0")}` : "–");
