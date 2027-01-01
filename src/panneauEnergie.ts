// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Petits boutons des hybrides et des électriques, à droite de l'écran, au-dessus du compteur ou des pédales : mode de conduite, position B ou
 * niveau de récupération, une pédale, et un schéma discret de l'énergie. Rien pour les autres véhicules. Réglages mémorisés par véhicule.
 */
import { MODES_ENERGIE, SOURCES_ENERGIE, type Energie } from "./physique/energie.ts";
import { t } from "./langues.ts";
import type { Vehicule } from "./physique/vehicule.ts";

export const CLE_ENERGIE = "b3d.energie.1";
type Memoire = Pick<Storage, "getItem" | "setItem"> | null;
const cle = (v: Vehicule) => `${v.genre}:${v.fiche.id}`;
const lire = (m: Memoire): Record<string, unknown> => { try { const l: unknown = JSON.parse(m?.getItem(CLE_ENERGIE) ?? "{}"); return l && typeof l === "object" && !Array.isArray(l) ? l as Record<string, unknown> : {}; } catch { return {}; } };
export function rappelerEnergie(m: Memoire, v: Vehicule) { if (v.energie?.reglable) v.energie.importer(lire(m)[cle(v)]); }
export function garderEnergie(m: Memoire, v: Vehicule) { if (v.energie?.reglable) try { m?.setItem(CLE_ENERGIE, JSON.stringify({ ...lire(m), [cle(v)]: v.energie.exporter() })); } catch { /* stockage refusé : réglage valable pour la partie */ } }

/** Charge affichée d'une hybride : la voiture n'utilise que le milieu de sa batterie, le conducteur voit cette plage de vide à plein. */
export const chargeAffichee = (batterie: number) => Math.max(0, Math.min(1, (batterie - 0.36) / 0.44));

/** Charge montrée au conducteur : la vraie sur une rechargeable, la plage utile sur une hybride simple. */
export const chargeVisible = (v: { batterie: number; fiche: { hybride?: { prise?: unknown } } }) => (v.fiche.hybride?.prise ? v.batterie : chargeAffichee(v.batterie));

/** Sens des échanges, avec un seuil pour ne pas clignoter autour de zéro. */
export function sensFlux(e: Energie): { essence: boolean; batterie: "sort" | "entre" | "" } {
  return { essence: e.flux.essence > 1.5, batterie: e.flux.batterie > 1.5 ? "sort" : e.flux.batterie < -1.5 ? "entre" : "" };
}

/** Qui fait avancer la voiture en ce moment, en un mot. */
export function etatEnergie(e: Energie, tours: number): string {
  const s = sensFlux(e);
  return s.essence ? s.batterie === "sort" ? "LES DEUX" : s.batterie === "entre" ? "CHARGE" : "ESSENCE" : s.batterie === "entre" ? e.options.retenue[e.niveau].entraine && tours > 1200 ? "FREIN MOT." : "RÉCUP." : s.batterie === "sort" ? "ÉLEC." : e.options.sources && tours > 1200 ? "FREIN MOT." : "";
}

const nombre = (x: number, n = 1) => x.toFixed(n).replace(".", ",").replace("-", "−");
/** Consommation électrique du moment (négative quand la batterie se recharge), puis charge et capacité. `kW` : débit lissé de la batterie. */
export function chiffresEnergie(kW: number, vitesse: number, charge: number, capacite: number): [string, string] {
  const v = Math.abs(vitesse) * 3.6, x = Math.abs(kW) < 0.05 ? 0 : kW;
  return [v > 8 ? `${nombre(Math.max(-99, Math.min(99, (x / v) * 100)))} kWh/100` : `${nombre(x)} kW`, `${Math.round(charge * 100)} % · ${nombre(capacite, capacite < 20 ? 1 : 0)} kWh`];
}

export type BoutonEnergie = "boost" | "source" | "mode" | "retenue";
const SCHEMA = `<svg viewBox="0 0 92 22" width="92" height="22" aria-hidden="true"><g class="ess"><path class="lien" d="M20 11h15"/><path class="fleche" d="M27 7.5l4 3.5-4 3.5"/><path class="ico" d="M10 3c3 4 5 6 5 9a5 5 0 0 1-10 0c0-3 2-5 5-9z"/></g><g class="bat"><path class="lien" d="M57 11h11"/><path class="fleche sort" d="M65 7.5l-4 3.5 4 3.5"/><path class="fleche entre" d="M60 7.5l4 3.5-4 3.5"/><rect class="ico" x="71" y="5.5" width="17" height="11" rx="2.5"/><rect class="borne" x="88.5" y="9" width="2" height="4" rx="1"/><rect class="niveau" x="73" y="7.5" width="13" height="7" rx="1"/></g><circle class="roue" cx="46" cy="11" r="7"/><circle class="moyeu" cx="46" cy="11" r="2.2"/></svg>`;

export class PanneauEnergie {
  // © gtredlink, GPL-3.0-only: https://github.com/gtredlink/B3D
  private el: HTMLElement;
  private boutons: Record<BoutonEnergie, HTMLButtonElement>;
  private schema: HTMLElement;
  private etat = "";
  /** Mot sous le schéma, tenu une demi-seconde pour rester lisible. */
  private mot = document.createElement("small");
  private conso = document.createElement("small"); private capacite = document.createElement("small");
  private kW = 0; private relu = 0;
  private motDit = ""; private motDepuis = 0;
  private touches: Record<BoutonEnergie, string> = { boost: "", source: "", mode: "", retenue: "" };

  constructor(parent: HTMLElement, appui: (b: BoutonEnergie) => void) {
    this.el = document.createElement("div"); this.el.id = "energie"; this.el.hidden = true;
    this.schema = document.createElement("span"); this.schema.className = "energie-flux"; this.schema.innerHTML = SCHEMA; this.schema.append(this.mot, this.conso, this.capacite); this.el.append(this.schema);
    const creer = (b: BoutonEnergie) => {
      const x = document.createElement("button"); x.type = "button"; let traite = false;
      // Au doigt posé, comme le reste des commandes ; le clic sert au clavier et aux téléphones qui n'envoient que lui.
      x.addEventListener("pointerdown", (e) => { e.preventDefault(); traite = true; appui(b); });
      x.addEventListener("click", () => { if (traite) traite = false; else appui(b); });
      this.el.append(x); return x;
    };
    this.boutons = { boost: creer("boost"), source: creer("source"), mode: creer("mode"), retenue: creer("retenue") };
    parent.append(this.el);
  }

  /** Touches du clavier, rappelées dans l'infobulle. */
  nommerTouches(t: Record<BoutonEnergie, string>) { this.touches = t; this.etat = ""; }

  /** À chaque image ; la page n'est touchée que si quelque chose a changé. */
  suivre(v: Vehicule) {
    const e = v.energie;
    if (!e?.reglable) { if (this.etat !== "-") { this.etat = "-"; this.el.hidden = true; } return; }
    const s = sensFlux(e), hybride = Boolean(e.options.modes);
    const charge = hybride ? chargeVisible(v as unknown as Parameters<typeof chargeVisible>[0]) : v.carburant / Math.max(0.1, v.capaciteReservoir), pas = Math.round(charge * 13);
    const dit = hybride ? etatEnergie(e, v.tours) : "", ici = performance.now(); if (dit !== this.motDit && ici - this.motDepuis > 500) { this.motDit = dit; this.motDepuis = ici; this.mot.textContent = t(dit); }
    this.kW += (e.flux.batterie - this.kW) * 0.08;
    if (ici - this.relu > 300) {
      this.relu = ici; const [a, b] = chiffresEnergie(this.kW, v.vitesse, charge, hybride ? (v.fiche as { hybride?: { batterieWh: number } }).hybride!.batterieWh / 1000 : v.capaciteReservoir);
      if (this.conso.textContent !== a) this.conso.textContent = a; if (this.capacite.textContent !== b) this.capacite.textContent = b;
      this.conso.classList.toggle("recharge", this.kW < -0.3);
    }
    const etat = `${v.genre}${v.fiche.id}${e.mode}${e.options.sources ? e.sourceActive : ""}${e.niveau}${e.pedale}${s.essence}${s.batterie}${pas}${Math.ceil(e.boost)}/${Math.ceil(e.attenteBoost)}`;
    if (etat === this.etat) return;
    this.etat = etat; this.el.hidden = false; this.el.className = `${v.genre} ${hybride ? "hybride" : "batterie"}${s.essence ? " essence" : ""}${s.batterie ? ` ${s.batterie}` : ""}`;
    this.schema.querySelector(".niveau")!.setAttribute("width", String(pas));
    const poser = (b: BoutonEnergie, montre: boolean, texte: string, titre: string, allume: boolean) => {
      const x = this.boutons[b]; x.hidden = !montre; if (!montre) return;
      const bulle = this.touches[b] ? `${titre} (${this.touches[b]})` : titre;
      if (x.textContent !== texte) x.textContent = texte;
      x.title = bulle; x.setAttribute("aria-label", titre); x.classList.toggle("allume", allume); x.dataset.etat = b === "boost" ? (e.boost > 0 ? "plein" : e.attenteBoost > 0 ? "attend" : "pret") : b === "mode" ? e.mode : b === "source" ? e.sourceActive : "";
    };
    const r = e.options.retenue[e.niveau];
    const src = SOURCES_ENERGIE[e.sourceActive];
    poser("boost", Boolean(e.options.boost), e.boost > 0 ? `OV ${Math.ceil(e.boost)}` : e.attenteBoost > 0 ? `OV ${Math.ceil(e.attenteBoost)}` : "OV", "Pleine puissance pendant 10 s", e.boost > 0);
    poser("source", Boolean(e.options.sources), src.court, src.nom, e.sourceActive !== "hv");
    poser("mode", hybride, MODES_ENERGIE[e.mode].court, `Mode ${MODES_ENERGIE[e.mode].nom}`, e.mode !== "normal");
    // Des points pleins disent la force d'un coup d'œil ; la conduite à une pédale est le dernier cran.
    const n = e.options.retenue.length, crans = n > 2 ? n - (["R0", "D"].includes(e.options.retenue[0].court) ? 1 : 0) : 0, pleins = crans - (n - 1 - e.niveau);
    poser("retenue", n > 1 || Boolean(e.options.pedale), e.pedale ? "1P" : crans && r.court !== "D" ? `${r.court[0]} ${"●".repeat(pleins)}${"○".repeat(crans - pleins)}` : r.court, e.pedale ? "Conduite à une pédale active" : r.nom, e.pedale || (crans ? pleins > 0 : e.niveau !== e.options.usine));
  }
}
