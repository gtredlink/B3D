// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Multijoueur (bêta) : tient la partie en cours pour le jeu. `main.ts` lui donne ses accès et l'appelle à chaque image. */
import * as THREE from "three";
import type { FicheMoto } from "../motos.ts";
import type { FicheVoiture } from "../voitures.ts";
import type { Commandes, Vehicule } from "../physique/vehicule.ts";
import type { Usager } from "../trafic.ts";
import { corpsDe, type Corps } from "../physique/collisions.ts";
import { corpsDistants, joueurDe, PERIME, releverChocs } from "./contact.ts";
import { ConvoiPartage, lireConvoi, coupPlausible, type Convoi, type Coup, LOIN_CONVOI } from "./convoi.ts";
import { DRAPEAUX, type EtatVehicule } from "./etat.ts";
import { liaisonDirecte, type Liaison } from "./liaison.ts";
import { JOUEURS_MAX, PartieMulti, type Bosse, type Casse, type ChocRecu, type Joueur, type Presentation, type Salle } from "./partie.ts";
import { etatDe } from "./releve.ts";
import { VueMulti, type AccesVue } from "./vue.ts";

/** Sans personne au bout de ce délai (ms), le code ne mène à aucune partie. */
const ATTENTE = 25_000, PROTECTION = 2500, /** Posé sur la piste près d'un autre : intouchable tant que le frein est serré (ms, au plus), puis le temps de repartir. */ POSE_MAX = 20_000;
export interface AccesMulti {
  scene: THREE.Scene; retirer(o: THREE.Object3D): void; sol(x: number, z: number, y: number): number; dire(texte: string, s?: number): void;
  fiche(genre: "moto" | "voiture", id: string): FicheVoiture | FicheMoto | null; gabarit(genre: "moto" | "voiture", f: FicheVoiture | FicheMoto): { m: number; I: number; dl: number; dL: number; coin?: readonly [number, number] };
  /** Usure, énergie et dégâts, de 0 à 1. */ lent(): { pneus: number; energie: number; degats: number };
  presentation(): Presentation; vehicule(): Vehicule;
  /** Version du jeu, et contrôle qu'elle est la dernière : rend la raison de ne pas entrer, ou une chaîne vide. La page du site se recharge seule. */ version?: string; aJour?(code: string | null): Promise<string>;
  /** Notre jeu est en retard sur celui de l'hôte : rend ce qu'il faut dire au joueur. */ mettreAJour?(code: string): string;
  /** Ouvre la carte de la partie, circulation coupée, heure et météo communes. */ entrer(s: Salle): void; ambiance(s: Salle): void; sortir(): void;
  bosse(j: Joueur, b: Bosse): void; casse(c: Casse): void; rafraichir(): void;
  /** Route ouverte, chargée autour de chacun. */ ouverte(): boolean;
  /** Circulation à partager sur cette carte  ; d'autres véhicules y sont apparus. */ circulation(): Convoi | null; convoiChange(): void;
}
export type Phase = "aucune" | "recherche" | "partie";

export class JeuMulti {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  p: PartieMulti | null = null; code = ""; phase: Phase = "aucune"; vue: VueMulti; panne = ""; readonly convoi = new ConvoiPartage();
  /** Instant commun (ms) de la dernière image : celui de notre position et de celles des autres. */ instant = 0;
  private mien: Corps | null = null; private a: AccesMulti; private depuis = 0; private fin = 0; private protege = 0; private pose = 0; private recus: { j: Joueur; c: ChocRecu }[] = []; private dernier: EtatVehicule | null = null; private essai = 0; private vehicule = ""; private prochain = 0; private metres = 0; private dose = 0; private tole: { j: Joueur; b: Bosse }[] = []; private coup = 0;
  constructor(a: AccesMulti) {
    this.a = a; const v: AccesVue = { scene: a.scene, retirer: (o) => a.retirer(o), sol: (x, z, y) => a.sol(x, z, y), fiche: (j) => (j.p ? a.fiche(j.p.genre, j.p.vehicule) : null) }; this.vue = new VueMulti(v);
    // Onglet caché : plus d'images, mais les autres doivent savoir qu'on est toujours là.
    setInterval(() => this.p?.sonder(), 83);
    setInterval(() => { if (this.p && document.hidden) this.envoyer(null, true); }, 500);
  }
  get actif() { return this.p !== null; }
  /** En partie, carte prête : plus rien n'y met le jeu en pause. */ get enPiste() { return this.p !== null && this.phase === "partie"; }
  get estHote() { return this.p?.estHote ?? false; }
  /** Un pilote vient d'être abîmé ici : sa bosse est gardée et annoncée à tous. */
  abimerPilote(k: number, c: Coup) { this.convoi.noter(k, c, this.p!.horloge.maintenant()); this.p!.annoncerTole(k, c); }
  /** Distance de l'hôte, sur route ouverte ; sur circuit, tout le monde partage la même piste. */
  private loinHote(): number { const h = this.a.ouverte() ? this.p!.joueurs.get(this.p!.hote ?? "")?.distant?.etat : null, v = this.a.vehicule(); return h ? Math.hypot(h.x - v.x, h.z - v.z) : 0; }
  /** Trop loin de l'hôte pour recevoir sa circulation ? */ get seul() { return this.p !== null && !this.estHote && !this.convoi.suit && this.loinHote() > LOIN_CONVOI; }
  /** La partie a-t-elle une circulation commune ? */ get avecPilotes() { const q = this.p?.salle?.pilotes; return q !== undefined && q !== "aucune"; }
  /** Voitures des autres, pour que les pilotes en tiennent compte. */ voisins(): Usager[] { const t = this.fin, l: Usager[] = []; if (this.p) for (const j of this.p.joueurs.values()) if (j.distant && !j.distant.absent(t)) l.push(j.distant.corps as unknown as Usager); return l; }

  async ouvrir(code: string, salle: Salle | null, relier: (code: string, n: number) => Promise<Liaison> = liaisonDirecte) {
    this.quitter(); const moi = ++this.essai; this.code = code; this.phase = "recherche"; this.panne = ""; this.depuis = performance.now(); this.a.rafraichir();
    try {
      const retard = await this.a.aJour?.(salle ? null : code); if (moi !== this.essai) return;
      if (retard) { this.phase = "aucune"; this.panne = retard; this.a.rafraichir(); return; }
      const l = await relier(code, JOUEURS_MAX); if (moi !== this.essai) { l.quitter(); return; }
      this.p = new PartieMulti(l, this.a.presentation(), {
        gabarit: (p) => { const f = this.a.fiche(p.genre, p.vehicule); return f && this.a.gabarit(p.genre, f); },
        salle: (s, premiere) => { if (premiere) { this.phase = "partie"; this.proteger(); this.a.entrer(s); } else this.a.ambiance(s); this.a.rafraichir(); },
        change: (q, j) => this.changer(q, j), choc: (j, c) => { if (this.recus.length < 20) this.recus.push({ j, c }); }, bosse: (j, b) => { if (this.tole.length < 200) this.tole.push({ j, b }); }, repare: (j) => { this.tole = this.tole.filter((q) => q.j !== j); this.vue.reparer(j); }, casse: (c) => this.a.casse(c),
        renvoye: () => { this.quitter(); this.panne = "L'hôte vous a retiré de la partie."; this.a.dire(this.panne, 5); this.a.rafraichir(); },
        version: (ici, j) => {
          const n = j.p?.nom ?? "Un joueur"; if (!ici && this.estHote) return this.a.dire(`${n} n'a pas la dernière version du jeu : il doit le mettre à jour pour entrer`, 6);
          if (this.estHote) return this.a.dire("Votre jeu n'est pas à jour : rechargez-le pour accueillir ce joueur", 7);
          const c = this.code; this.quitter(); this.panne = ici ? this.a.mettreAJour?.(c) ?? "Votre jeu n'est pas à jour." : "L'hôte n'a pas la dernière version du jeu : il doit le mettre à jour."; this.a.rafraichir();
        },
        convoi: (b) => { const t = this.p!.horloge.maintenant(), m = this.avecPilotes && this.phase === "partie" ? lireConvoi(b) : null; if (m && this.convoi.recevoir(m, t, this.loinHote())) this.a.convoiChange(); },
        chocPilote: (j, c) => { if (this.avecPilotes && this.estHote) this.convoi.encaisser(c, j.distant!.corps, this.p!.horloge.maintenant()); },
        // L'hôte parle pour toute la circulation ; un autre joueur, seulement pour un pilote à sa portée.
        tolePilote: (j, k, c) => { const o = this.avecPilotes && (this.estHote || this.convoi.suit) ? this.a.circulation()?.usagers[k] : undefined, e = j.distant?.etat; if (!o || !coupPlausible(c, o, j.id === this.p!.hote ? null : e ?? undefined)) return; this.convoi.noter(k, c, this.p!.horloge.maintenant()); },
        tolesPilotes: (l) => { if (this.avecPilotes) this.convoi.adopter(l); }, donnerToles: (id) => { if (this.avecPilotes) this.p!.donnerToles(this.convoi.toutes(), id); },
      }, salle, undefined, this.a.version);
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
  quitter() { this.essai++; if (!this.p) { this.phase = "aucune"; return; } this.p.quitter(); this.p = null; this.convoi.brancher(null); this.phase = "aucune"; this.vue.vider(); this.recus = []; this.tole = []; this.dernier = null; this.vehicule = ""; this.a.sortir(); this.a.rafraichir(); }
  /** `tous` : l'hôte le retire de la partie ; sinon on ne le voit plus, chez soi seulement. */
  exclure(id: string, tous = false) { if (tous && this.estHote) this.p!.renvoyer(id); else this.p?.exclure(id); this.a.rafraichir(); }
  /** Posé ailleurs ou de retour : intouchable le temps de repartir, et tant qu'on chevauche quelqu'un. */
  proteger(arret = false) { this.protege = performance.now() + PROTECTION; this.pose = arret ? performance.now() + POSE_MAX : 0; }
  get estProtege() { return performance.now() < this.protege; }

  /** Fin de l'image en cours à l'horloge commune (ms) : les feux y sont accordés. */ get finImage() { return this.fin; }

  // --- Physique
  /** `image` : l'instant que le navigateur donne à l'image. La physique avance d'une image à l'autre sur ces instants-là ; dater avec l'heure de l'exécution, qui flotte de quelques millisecondes, déplacerait la voiture de vingt centimètres à 180 km/h. */
  debut(image: number) { if (!this.p) return; const avant = this.fin; this.fin = this.p.horloge.a(image); this.convoi.brancher(this.a.circulation()); if (!this.estHote) this.convoi.poser(this.fin, Math.max(0, Math.min(0.2, (this.fin - avant) / 1000))); }
  corps(reste: number): Usager[] { const v = this.a.vehicule(); this.mien = corpsDe(v); if (this.p && !this.estHote) this.convoi.poser(this.fin - reste * 1000, 0, v.x, v.z, 40); return this.p && !this.estProtege ? corpsDistants(this.p, this.fin - reste * 1000) : []; }
  releve(reste: number, info: Parameters<typeof releverChocs>[2]) { if (this.p && this.mien) releverChocs(this.p, this.fin - reste * 1000, info, this.mien); if (this.p && !this.estHote) { const v = this.a.vehicule(), q = this.convoi.releverChocs(this.fin - reste * 1000, info, this.mien!, v.x, v.z); if (q) this.p.annoncerChocPilote(q); } }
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
    if (this.pose > performance.now() && this.a.vehicule().parking) this.protege = performance.now() + PROTECTION;
    if (this.estProtege) { const v = this.a.vehicule(); for (const j of p.joueurs.values()) { const c = j.distant?.etat && j.distant.corps; if (c && this.protege - performance.now() < 300 && Math.hypot(c.x - v.x, c.z - v.z) < 6 && !j.distant!.absent(p.horloge.maintenant())) this.protege = performance.now() + 300; } }
    if (performance.now() > this.prochain) { this.prochain = performance.now() + 400; const q = this.a.presentation(), c = JSON.stringify(q); if (c !== this.vehicule) { if (this.vehicule) { p.presenter(q); this.proteger(this.pose > performance.now()); } this.vehicule = c; } this.a.rafraichir(); }
    const t = arrete ? p.horloge.maintenant() : this.fin - reste * 1000, v = this.a.vehicule(); this.instant = t; this.metres += v.u * dt;
    if (!this.estHote && this.convoi.manque(t)) p.demanderToles();
    // Tôle des autres : une bosse seule paraît aussitôt, une liste rattrapée se répartit sur quelques images.
    if (this.tole.length && (this.coup += dt) > 0.12) { this.coup = this.tole.length > 1 ? 0 : 0.12; const { j, b } = this.tole.shift()!; if (p.joueurs.has(j.id)) this.a.bosse(j, b); }
    if (this.estHote && !arrete && this.avecPilotes) { const c = this.a.circulation(); if (c && !c.usagers.length) this.a.ambiance(p.salle!); /* hôte avant d'avoir rien reçu */ const b = this.convoi.relever(this.fin - reste * 1000); if (b) p.envoyerConvoi(b); }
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
