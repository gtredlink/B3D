// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/** Zéro point : une minute d'auto-école. Le pilote casqué repasse son code devant l'écran, dessiné à plat. */
export type Question = readonly [string, readonly string[], number];
export const QUESTIONS: readonly Question[] = [
  ["En ville, sans panneau, je roule à :", ["30 km/h", "50 km/h", "70 km/h"], 1],
  ["Sous la pluie, sur autoroute, je suis limité à :", ["110 km/h", "120 km/h", "130 km/h"], 0],
  ["À une intersection sans panneau, je laisse passer :", ["la gauche", "la droite", "personne"], 1],
  ["Un gyrophare bleu arrive derrière moi :", ["j'accélère", "je l'ignore", "je me range"], 2],
  ["La distance d'arrêt, sur sol mouillé :", ["augmente", "diminue", "ne change pas"], 0],
  ["Sur route hors agglomération, sans panneau, je roule à :", ["80 km/h", "100 km/h", "110 km/h"], 0],
  ["Par temps sec, sur autoroute, je suis limité à :", ["110 km/h", "120 km/h", "130 km/h"], 2],
  ["Par brouillard, sans voir à 50 m, je roule au plus à :", ["50 km/h", "80 km/h", "90 km/h"], 0],
  ["Dans une zone de rencontre, je roule au plus à :", ["20 km/h", "30 km/h", "50 km/h"], 0],
  ["Pour entrer sur un giratoire, je laisse passer :", ["ceux qui y sont déjà", "ceux de droite", "personne"], 0],
  ["Le feu passe à l'orange, j'ai la place de freiner :", ["j'accélère", "je m'arrête", "je klaxonne"], 1],
  ["Au panneau stop, sans personne en vue :", ["je ralentis", "je passe", "je m'arrête"], 2],
  ["Derrière une voiture, je garde au moins :", ["1 seconde", "2 secondes", "10 mètres"], 1],
  ["Hors agglomération, je double un cycliste à :", ["50 cm", "1 m", "1,50 m"], 2],
  ["Un piéton s'engage sur le passage :", ["je m'arrête", "je klaxonne", "je le contourne"], 0],
  ["Ligne continue à ma gauche, camion lent devant :", ["je double vite", "je reste derrière", "je klaxonne"], 1],
  ["Mon téléphone sonne, je suis arrêté au feu rouge :", ["je décroche", "j'écris vite", "je n'y touche pas"], 2],
  ["Panneau rond bordé de rouge :", ["un danger", "une interdiction", "un conseil"], 1],
  ["Panneau rond à fond bleu :", ["une obligation", "un danger", "une fin de limite"], 0],
  ["Panneau triangulaire bordé de rouge :", ["une interdiction", "une obligation", "un danger"], 2],
  ["Sur un long trajet, je fais une pause :", ["toutes les 5 heures", "toutes les 2 heures", "à l'arrivée"], 1],
  ["La bande d'arrêt d'urgence sert à :", ["une urgence", "téléphoner", "doubler"], 0],
  ["En panne sur autoroute, j'attends :", ["dans la voiture", "derrière la voiture", "derrière la glissière"], 2],
  ["La ceinture est obligatoire :", ["devant seulement", "sur autoroute", "à toutes les places"], 2],
  ["À moto, je dois porter un casque et :", ["un gilet jaune", "des gants", "une écharpe"], 1],
  ["Un pneu de voiture s'use au plus jusqu'à :", ["0,5 mm", "1,6 mm", "4 mm"], 1],
  ["On me double, je :", ["serre à droite", "accélère", "freine fort"], 0],
  ["Les pneus flottent sur l'eau, je :", ["freine fort", "lève le pied", "braque"], 1],
  ["De nuit, je croise une voiture, je passe en :", ["feux de croisement", "feux de route", "feux de position"], 0],
  ["Au passage à niveau, le feu rouge clignote :", ["je passe vite", "je klaxonne", "je m'arrête"], 2],
  ["À vitesse doublée, la distance de freinage est :", ["la même", "doublée", "multipliée par quatre"], 2],
  ["Avant de changer de file, je contrôle aussi :", ["l'angle mort", "la radio", "la jauge"], 0],
  ["Témoin d'un accident, je commence par :", ["protéger", "filmer", "déplacer les blessés"], 0],
  ["Le numéro d'urgence européen est le :", ["100", "112", "999"], 1],
  ["Je sens la fatigue venir :", ["j'ouvre la vitre", "je m'arrête", "j'accélère"], 1],
  ["Une voiture veut s'insérer sur l'autoroute :", ["je lui fais de la place", "j'accélère", "je klaxonne"], 0],
];
/** Questions par examen, et leur durée à l'écran (s). */
export const PAR_EXAMEN = 6;
const paquet: number[] = [];
export interface Examen { questions: Question[]; /** Rangs où le pilote se trompe d'abord. */ hesite: ReadonlySet<number> }
/** Tire un examen. Aucune question ne revient avant que toutes soient passées. */
export function tirerExamen(alea: () => number = Math.random): Examen {
  const pris: number[] = [];
  while (pris.length < PAR_EXAMEN) {
    // Paquet fini : on rebat les cartes, sans celles déjà posées aujourd'hui.
    if (!paquet.length) paquet.push(...QUESTIONS.map((_, i) => i).filter((i) => !pris.includes(i)));
    pris.push(paquet.splice(Math.floor(alea() * paquet.length), 1)[0]);
  }
  const a = Math.floor(alea() * PAR_EXAMEN); return { questions: pris.map((i) => QUESTIONS[i]), hesite: new Set([a, (a + 2 + Math.floor(alea() * 3)) % PAR_EXAMEN]) };
}
const DUREE = 10;
/** @param reste secondes restantes ; `t` temps écoulé, pour l'animation ; `dire` traduit. */
export function dessinerAutoEcole(c: CanvasRenderingContext2D, W: number, H: number, reste: number, { questions, hesite }: Examen, dire: (t: string) => string) {
  const t = 60 - reste, e = Math.min(W / 640, H / 360), P = "system-ui, sans-serif"; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = "#dfe4ea"; c.fillRect(0, 0, W, H); c.setTransform(e, 0, 0, e, (W - 640 * e) / 2, (H - 360 * e) / 2);
  const bloc = (x: number, y: number, l: number, h: number, r: number, f: string) => { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, l, h, r); c.fill(); };
  // Salle : sol, écran et affiches
  bloc(-400, 290, 1440, 400, 0, "#b9a58a"); bloc(214, 22, 404, 214, 8, "#20262f"); bloc(222, 30, 388, 198, 4, "#f7f8fa");
  c.fillStyle = "#c9231e"; c.beginPath(); c.moveTo(64, 34); c.lineTo(96, 90); c.lineTo(32, 90); c.fill(); c.fillStyle = "#f6f4ee"; c.beginPath(); c.moveTo(64, 50); c.lineTo(83, 83); c.lineTo(45, 83); c.fill();
  c.fillStyle = "#c9231e"; c.beginPath(); c.arc(146, 64, 28, 0, 7); c.fill(); c.fillStyle = "#f6f4ee"; c.beginPath(); c.arc(146, 64, 21, 0, 7); c.fill(); c.fillStyle = "#15171c"; c.font = `800 20px ${P}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("50", 146, 65);
  // Question en cours : il réfléchit, hésite, puis répond
  const n = Math.min(questions.length - 1, Math.floor(t / DUREE)), k = t - n * DUREE, [q, choix, bon] = questions[n], faute = hesite.has(n), donne = k > 6.2 ? (faute && k < 7.8 ? (bon + 1) % 3 : bon) : -1;
  c.textAlign = "left"; c.fillStyle = "#5a6577"; c.font = `700 12px ${P}`; c.fillText(`${n + 1} / ${questions.length}`, 236, 46);
  c.fillStyle = "#15171c"; let corps = 16; do c.font = `700 ${corps--}px ${P}`; while (c.measureText(dire(q)).width > 360 && corps > 9); c.fillText(dire(q), 236, 72);
  choix.forEach((x, i) => { const y = 94 + i * 42, pris = i === donne; bloc(236, y, 360, 34, 7, pris ? (i === bon ? "#2f9e57" : "#c9402f") : "#e4e9f0"); c.fillStyle = pris ? "#fff" : "#15171c"; c.font = `700 15px ${P}`; c.fillText(`${"ABC"[i]}   ${dire(x)}`, 250, y + 18); });
  // Pilote de dos trois quarts, casque intégral blanc à écran noir, combinaison blanche
  const hoche = donne >= 0 ? (donne === bon ? Math.abs(Math.sin(k * 7)) * 4 : Math.sin(k * 16) * 3) : Math.sin(t * 1.3) * 1.2, penche = donne < 0 && k > 2.5 ? 0.16 * Math.min(1, (k - 2.5) * 2) : 0, x = 118, y = 170;
  bloc(60, 232, 116, 90, 12, "#6b4a2f"); c.save(); c.translate(x, 250);
  c.fillStyle = "#eceff3"; c.beginPath(); c.moveTo(-42, 62); c.quadraticCurveTo(-50, -16, -20, -30); c.lineTo(22, -30); c.quadraticCurveTo(50, -14, 44, 62); c.fill(); c.fillStyle = "#cfd5dd"; c.fillRect(-3, -28, 5, 90);
  c.restore(); c.save(); c.translate(x + (donne >= 0 && donne !== bon ? hoche : 0), y + 32 + (donne === bon ? hoche : 0)); c.rotate(penche + (donne < 0 ? hoche * 0.01 : 0));
  c.fillStyle = "#f8fafc"; c.beginPath(); c.ellipse(0, -26, 34, 37, 0, 0, 7); c.fill(); c.fillStyle = "#e1e6ec"; c.beginPath(); c.ellipse(-8, -20, 25, 29, 0.2, 1.2, 4.2); c.fill();
  c.fillStyle = "#0c0e12"; c.beginPath(); c.moveTo(2, -42); c.quadraticCurveTo(26, -48, 34, -32); c.quadraticCurveTo(36, -20, 31, -14); c.quadraticCurveTo(12, -12, 3, -18); c.closePath(); c.fill(); c.strokeStyle = "rgba(255,255,255,.45)"; c.lineWidth = 2.5; c.beginPath(); c.moveTo(12, -39); c.quadraticCurveTo(24, -41, 29, -32); c.stroke();
  c.restore();
  // Bras : la main tient le boîtier et appuie au moment de répondre
  const main = k > 5.9 && k < 6.5 ? 5 : 0; c.strokeStyle = "#e3e8ee"; c.lineWidth = 17; c.lineCap = "round"; c.lineJoin = "round"; c.beginPath(); c.moveTo(x + 30, 244); c.lineTo(x + 52, 282); c.lineTo(x + 84, 272 + main); c.stroke();
  bloc(20, 296, 300, 16, 5, "#8b6a48"); bloc(40, 312, 12, 60, 2, "#6f5338"); bloc(288, 312, 12, 60, 2, "#6f5338"); bloc(x + 80, 280, 38, 16, 4, "#2a313c"); for (const i of [0, 1, 2]) bloc(x + 84 + i * 11, 283, 8, 6, 2, i === donne ? "#ffd34d" : "#8d97a5");
  c.fillStyle = "#15171c"; c.beginPath(); c.arc(x + 86, 273 + main, 8, 0, 7); c.fill();
  // Horloge et temps restant
  c.textAlign = "center"; c.fillStyle = "#15171c"; c.font = `800 30px ${P}`; c.fillText(`${Math.ceil(reste)} s`, 470, 268); bloc(370, 286, 200, 8, 4, "#ffffff"); bloc(370, 286, Math.max(8, (200 * t) / 60), 8, 4, "#2f9e57");
}
