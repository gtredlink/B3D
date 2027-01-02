// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
// Écrit une sauvegarde figée avec le code d'une version du jeu, pour tests/sauvegardes.test.ts.
// node outils/figerSauvegarde.ts 0.1.22            avec le code de ce dossier : à lancer à chaque publication
// node outils/figerSauvegarde.ts 0.1.5 <dossier>   avec le code d'une ancienne version (git archive v0.1.5 src | tar x -C <dossier>)
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [version, dossier = "."] = process.argv.slice(2);
if (!/^\d+\.\d+\.\d+$/.test(version ?? "")) throw new Error("Version attendue, par exemple 0.1.22");
// Rang dans la série 0.1 ; les suivantes ont tout ce qu’elle avait.
const mineure = version.startsWith("0.1.") ? Number(version.split(".")[2]) : 999, src = resolve(dossier, "src");
const charger = (f: string): Promise<any> => existsSync(`${src}/${f}.ts`) ? import(pathToFileURL(`${src}/${f}.ts`).href) : Promise.resolve(null);

const cases = new Map<string, string>();
const memoire = { get length() { return cases.size; }, key: (i: number) => [...cases.keys()][i] ?? null, getItem: (k: string) => cases.get(k) ?? null, setItem: (k: string, v: string) => void cases.set(k, String(v)), removeItem: (k: string) => void cases.delete(k) };
Object.defineProperty(globalThis, "localStorage", { value: memoire, configurable: true });
Math.random = (() => { let g = 7; return () => (g = (g * 16807) % 2147483647) / 2147483647; })();
Date.now = () => Date.UTC(2026, 11, 28, 12);

// --- Garage : argent, achats, préparation, peinture, carnet, contrat
const { GestionnaireGarage, CLE_GARAGE } = await charger("garage"), g = new GestionnaireGarage();
g.ajouterCredits(900_000);
// Depuis la 0.1.63, un locataire n'a qu'une place : la partie figée possède un logement.
if (g.acheterVehicule) { g.nouvellePartie(900_000); if (mineure >= 63) g.carriere.maisons.push({ id: "chateau:sauvegarde", paye: 1 }); for (const [genre, id] of [["moto", "roadster"], ["voiture", "coupe"], ["voiture", "gti"]]) g.acheterVehicule(genre, id, 9_000); }
g.acheterPiece("moto", "roadster", "moteur", 2); g.acheterPiece("voiture", "coupe", "freins", 3); g.acheterVisuel("voiture", "coupe", "couleur", 0x1144aa); g.acheterVisuel("voiture", "coupe", "jantes", 0x222222);
if (g.carnet) { Object.assign(g.carnet("moto", "roadster"), { km: 1234.5 }); g.carnet("moto", "roadster").use.pneus = 0.62; g.garderCarnets(); }
if (mineure >= 14) { Object.assign(g.police, { formule: "franchise", prochaine: "franchise", coef: 1.25, temps: 600, metres: 9000, sinistres: 1 }); g.garderPolice(); }
if (mineure >= 43) { Object.assign(g.permis, { points: 7, sage: 900, boitier: true, abonne: true }); g.garderPermis(); }
if (mineure >= 49) { g.courrier.push({ titre: "Excès de vitesse", detail: "A1", montant: 135, points: 2, delit: false, age: 300, lu: false, retire: false, solde: false }); g.garderPermis(); }
if (g.utiliser) { const b = new GestionnaireGarage(memoire, `${CLE_GARAGE}.bac`); b.utiliser(`${CLE_GARAGE}.bac`, true); b.acheterPiece("voiture", "supercar", "turbo", 3); }

// --- Cartes : position sur l'île, et sur celles que le jeu proposait alors
const { genererMonde, MONDES_PRETS, construireCarteMonde } = await charger("carte/mondeProcedural"), { MemoireMondes } = await charger("carte/memoire"), mondes = new MemoireMondes();
const donnees = genererMonde(42, "azur", "Grande Île d'Azur"), carte = construireCarteMonde(donnees), route = carte.routes[4], p = route.points[Math.floor(route.points.length / 2)];
const pos = { x: p.x, z: p.z, ...(mineure >= 21 ? { y: p.y ?? carte.hauteurSol(p.x, p.z) } : {}), cap: 1.2, zone: carte.zoneEn(p.x, p.z) };
for (const m of [...MONDES_PRETS, ...(mineure === 16 ? [{ id: "reel-cambrai", graine: 59400, nom: "Cambrai" }] : [])].reverse()) mondes.enregistrer({ id: m.id, graine: m.graine, nom: m.nom, longueurKm: 100, nbRoutes: 90, nbCarrefours: 50, dernierePos: m.id === "azur" ? pos : { x: 10, z: 20, cap: 0, zone: "Ailleurs" } });

// --- Missions, découverte, repère, médailles, chronos, récupération
const { GestionnaireLivraisons } = await charger("livraisons"), l = new GestionnaireLivraisons(7); l.definirRelais(carte.relais, carte.lieux);
l.accepter(l.offres[0].id, { emplacements: 99, poidsMaxKg: 9999, tailleMax: "XL" }); if (!l.actives.length) throw new Error("mission refusée");
memoire.setItem("b3d.missions.1", JSON.stringify({ azur: l.exporter() }));
const { Decouverte } = await charger("itineraire"), d = new Decouverte(carte.routes); for (const q of route.points) d.passer(q.x, q.z);
memoire.setItem("b3d.decouverte.1", JSON.stringify({ azur: d.exporter() }));
if (mineure >= 8) memoire.setItem("b3d.repere.1", JSON.stringify({ azur: { x: 100, z: -200, nom: "Mon repère" } }));
const sc = await charger("scenarios"); if (sc) new sc.Medailles(memoire).noter(sc.SCENARIOS[0], { medaille: 2, valeur: 90 });
const ch = await charger("chrono"); if (ch) ch.rangerTour(memoire, { v: 1, circuit: "reel-eifel", vehicule: "moto/roadster", temps: 512_300, secteurs: [100_000, 200_000, 512_300], date: "2026-12-28" });
if (mineure >= 20) { const [{ garderEnergie }, { Voiture }, { voitureParId }] = await Promise.all([charger("panneauEnergie"), charger("physique/voiture"), charger("voitures")]), v = new Voiture(voitureParId("electrique")); v.energie.niveau = v.energie.options.retenue.length - 1; v.energie.pedale = false; garderEnergie(memoire, v); }

// --- Réglages : mêmes champs que `garder()` de main.ts à cette version
const { NIVEAUX } = await charger("physique/aides");
memoire.setItem("b3d.reglages.1", JSON.stringify({
  aides: { ...NIVEAUX.sport.aides, rattrapage: 0.7 }, style: "fluide", circulation: "dense", vehicule: "voiture", conso: "realiste", motoId: "roadster", voitureId: "coupe", volume: 0.4, heure: "cycle", horloge: 14.5, dureeCycle: 60, teteMobile: false, vueVerrouillee: true, assurance: "franchise", difficulte: "difficile",
  ...(mineure >= 5 ? { conduite: "prudents", mode: "carriere", onglet: "partie" } : {}), ...(mineure >= 12 ? { usure: "x10" } : {}), ...(mineure >= 14 ? { cycleLent: true, perso: { gains: 2, casse: 0.5, plafond: 0.2 } } : {}),
  ...(mineure >= 15 ? { averses: false, prochaineAverse: 1500 } : {}), ...(mineure >= 18 ? { carteTournante: true } : {}), ...(mineure >= 20 ? { grip: 1 } : {}), ...(mineure >= 21 ? { karts: { nombre: 8, allure: "melange", conduite: "corrects", livree: 2 } } : {}),
}));
memoire.setItem("b3d.mobile.1", JSON.stringify({ mode: "tactile", orientationMode: "paysage", sensibilite: 28, inverser: true, curseur: true, ...(mineure >= 18 ? { horizonFixe: true } : {}) }));
const touches = { gaz: ["Digit4"], frein: ["ArrowDown", "KeyS"], menu: ["Escape"] }; memoire.setItem("b3d.touches", JSON.stringify(touches));
if (mineure >= 9) memoire.setItem("b3d.stick.1", "1.3");
if (mineure >= 14) memoire.setItem("b3d.langue", "it");

const s = await charger("sauvegarde"), date = new Date(Date.UTC(2026, 11, 28, 12));
// Avant la 0.1.5, pas de fichier : l'état du stockage est rangé dans la même enveloppe.
const texte = !s ? JSON.stringify({ format: "b3d-partie", version: 1, date: date.toISOString(), donnees: Object.fromEntries(cases) }) : mineure >= 22 ? s.exporterPartie(memoire, version, date) : s.exporterPartie(memoire, date);
writeFileSync(new URL(`../tests/sauvegardes/v${version}.json`, import.meta.url), `${texte}\n`);
if (dossier === ".") {
  // Véhicules publiés : la liste ne fait que grandir.
  const f = new URL("../tests/sauvegardes/parc.json", import.meta.url), parc = JSON.parse(readFileSync(f, "utf8")), { MOTOS } = await charger("motos"), { VOITURES } = await charger("voitures");
  const ajouter = (l: string[], fiches: { id: string }[]) => [...new Set([...l, ...fiches.map((x) => x.id)])];
  writeFileSync(f, `${JSON.stringify({ motos: ajouter(parc.motos, MOTOS), voitures: ajouter(parc.voitures, VOITURES) })}\n`);
}
console.log(version, cases.size, "clés,", texte.length, "caractères");
