import assert from "node:assert/strict";
import { test } from "node:test";
import { reperesDe } from "../src/courbeCote.ts";
import { GestionnaireGarage } from "../src/garage.ts";
import { offresDe } from "../src/marche.ts";
import { MOTOS } from "../src/motos.ts";
import { ATTENTE, avancerAnnonce, bornerReprise, lireAnnonce, montantOffre, prixParticulier, publier } from "../src/revente.ts";
import { decote, LISTE_ORGANES } from "../src/usure.ts";
import { prixReprise, prixVehicule } from "../src/valeur.ts";
import { VOITURES } from "../src/voitures.ts";

const appareil = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };

test("revente : acheter puis revendre sans travail ne rapporte jamais, sur tout le parc ; l'annonce paie au moins la reprise", () => {
  let mieux = 0, vus = 0;
  for (const [genre, l] of [["voiture", VOITURES], ["moto", MOTOS]] as const) for (const f of l) { const base = prixVehicule(f);
    for (const t of [0, 5e7, 9e8]) for (const o of offresDe(genre, f.id, base, t)) {
      const c = structuredClone(o.carnet ?? { ...offresDe(genre, f.id, base, t)[0].carnet!, km: 0, plafond: undefined, use: { revision: 0, pneus: 0, freins: 0, suspension: 0, transmission: 0 } }); c.paye = o.prix;
      const reprise = Math.round((prixReprise(base) * decote(c, 1)) / 50) * 50, p = prixParticulier(genre, f.id, base, c, 1, 0, 0, reprise); vus++; if (p > reprise * 1.05) mieux++;
      assert.ok(p <= o.prix, `${f.id} ${o.etat} : acheté ${o.prix}, revendu ${p}`); assert.ok(p >= reprise - 1000 && p >= reprise * 0.95, `${f.id} ${o.etat} : annonce ${p} sous la reprise ${reprise}`);
      assert.ok(bornerReprise(reprise, { ...c, plafond: undefined, paye: 1000 }, base) <= 950, "payé une misère, repris une misère"); assert.ok(montantOffre(p, 0.9, reprise) >= reprise);
      // Entretien payé : on le retrouve en partie, jamais plus que le marché.
      const refait = structuredClone(c); refait.investi = o.prix * 0.1; for (const k of LISTE_ORGANES) refait.use[k] = 0;
      const apres = prixParticulier(genre, f.id, base, refait, 1, 0, 0, reprise); assert.ok(apres >= p); assert.ok(apres <= Math.max(reprise, reperesDe(genre, f.id, base).haut), f.id);
      assert.ok(prixParticulier(genre, f.id, base, c, 1, 0.6, 0, Math.round((prixReprise(base, 0.6) * decote(c, 1)) / 50) * 50) <= p, "abîmé, il vaut moins");
    } }
  assert.ok(mieux > vus * 0.6, `l'annonce doit valoir l'attente : ${mieux} sur ${vus}`);
});

test("annonce : une offre après quelques minutes de conduite, gardée dans la sauvegarde ; le dernier véhicule ne se vend pas", () => {
  const a = publier(() => 0); assert.equal(a.reste, ATTENTE[0]); assert.equal(avancerAnnonce(a, 100, () => 1), false); assert.equal(avancerAnnonce(a, 200, () => 1), true); assert.equal(a.offre, 1); assert.equal(avancerAnnonce(a, 999), false);
  assert.equal(lireAnnonce({ reste: "x" }), null); assert.deepEqual(lireAnnonce({ reste: 1e9, offre: 5 }), { reste: ATTENTE[1] });
  const s = appareil(), g = new GestionnaireGarage(s); g.nouvellePartie(90_000); g.acheterVehicule("voiture", "gti7", 9_000); assert.equal(g.carnet("voiture", "gti7").paye, 9_000);
  g.annoncer("voiture", "gti7", true); assert.equal(g.vendreVehicule("voiture", "gti7", 8_000), false); g.acheterVehicule("moto", "roadster", 4_000);
  assert.deepEqual(g.suivreAnnonces(ATTENTE[1] + 1), [{ genre: "voiture", id: "gti7" }]); assert.deepEqual(g.suivreAnnonces(1e4), []);
  const r = new GestionnaireGarage(s); assert.ok(r.annonce("voiture", "gti7")!.offre! >= 0.9); assert.equal(r.carnet("voiture", "gti7").paye, 9_000);
  g.entretenir("voiture", "gti7", "pneus", 400); assert.equal(g.carnet("voiture", "gti7").investi, 400);
  assert.ok(g.vendreVehicule("voiture", "gti7", 8_000)); assert.equal(g.annonce("voiture", "gti7"), undefined); assert.equal(g.possede("voiture", "gti7"), false);
});
