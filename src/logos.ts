// B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
// SPDX-FileCopyrightText: 2026-2027 gtredlink
// SPDX-License-Identifier: GPL-3.0-only
// Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
/**
 * Emblèmes des marques inventées (`marques.ts`), en tracés vectoriels dans un carré de 100. Une seule source pour les menus (SVG), les enseignes
 * des concessions et la carte (canvas). Chaque dessin illustre le nom de la marque ; aucun ne doit rappeler l'emblème d'un vrai constructeur :
 * pas d'anneaux, d'étoile à trois branches, de cheval, de lion, de taureau, d'ailes, de diapason, de chevrons, de losange creux ni de croix.
 */
type Couche = [trace: string, couleur: string, trait?: number];
const N = (n: number) => +n.toFixed(1);
/** Étoile ou fleur : `f(angle, k)` posé `n` fois autour de (cx, cy). */
const autour = (n: number, f: (c: (r: number, a?: number) => string) => string, cx = 50, cy = 50, a0 = 0) => Array.from({ length: n }, (_, k) => f((r, a = 0) => { const t = a0 + (k * 2 * Math.PI) / n + a; return `${N(cx + r * Math.sin(t))} ${N(cy - r * Math.cos(t))}`; })).join("");
const cercle = (r: number, cx = 50, cy = 50) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const poly = (n: number, r: number, a0 = 0) => `${autour(n, (p) => `L${p(r)}`, 50, 50, a0).replace("L", "M")}Z`;
const CARRE = "M22 6H78Q94 6 94 22V78Q94 94 78 94H22Q6 94 6 78V22Q6 6 22 6Z", ECU = "M10 10Q50 2 90 10V48Q90 80 50 97Q10 80 10 48Z", ARCHE = "M8 95V48A42 42 0 0 1 92 48V95Z", GOUTTE = "M50 3C66 27 88 42 88 63A38 35 0 0 1 12 63C12 42 34 27 50 3Z", LARGE = "M24 16H76L97 50L76 84H24L3 50Z", ROND = cercle(46);

export const LOGOS: Record<string, readonly Couche[]> = {
  // ----- France
  Rasebitume: [[LARGE, "#1f2329"], ["M8 70H92", "#f2c230", 5], ["M28 58L42 44H60L74 58Z", "#e2402b"], ["M52 44L58 30", "#f0eee6", 4], [cercle(9, 28, 60), "#f0eee6"], [cercle(9, 74, 60), "#f0eee6"]], // kart au ras de la ligne jaune
  Pontvallier: [[CARRE, "#2f4a86"], ["M12 40H88V50H12Z", "#f0e6cf"], ["M16 50H84V78H76A10 12 0 0 0 56 78H44A10 12 0 0 0 24 78H16Z", "#f0e6cf"], ["M14 86Q26 80 38 86T62 86T86 86", "#7fb2e0", 4]], // pont à deux arches
  Rochevert: [[LARGE, "#23603f"], ["M20 72L42 32L54 52L62 42L80 72Z", "#e9efd8"], ["M42 32L54 52L46 58L38 50L31 52Z", "#7cc08c"]], // roche moussue
  Arvenne: [[ROND, "#1d3f73"], ["M16 74L38 36H60L84 74Z", "#e6ebf2"], ["M38 36H60L55 46L49 41L44 49Z", "#e4572e"], ["M49 28Q40 20 50 12", "#e6ebf2", 5]], // volcan
  Baronval: [[GOUTTE, "#1b2d5c"], ["M26 72L22 44L37 56L50 36L63 56L78 44L74 72Z", "#dcc27a"], [cercle(4, 22, 40) + cercle(4, 50, 31) + cercle(4, 78, 40), "#f5ecd0"]], // couronne de baron
  Cévenole: [[poly(8, 48, Math.PI / 8), "#4b6a34"], ["M50 20C60 30 82 40 80 60C78 78 64 82 50 82C36 82 22 78 20 60C18 40 40 30 50 20Z", "#7a4322"], ["M24 68C36 60 64 60 76 68C70 79 60 82 50 82C40 82 30 79 24 68Z", "#e3c79a"], ["M50 22V12M34 48Q38 40 45 36", "#e3c79a", 4]], // châtaigne
  Dumbrava: [[ARCHE, "#31493a"], ["M50 20L66 44H58L74 66H54V84H46V66H26L42 44H34Z", "#dfe8d2"], ["M14 84H86V91H14Z", "#c9a45a"]], // clairière
  // ----- Allemagne
  Varnholt: [[CARRE, "#24506e"], ["M50 12L69 38H60L77 60H57V82H43V60H23L40 38H31Z", "#d8edf4"], ["M50 12L69 38H60L77 60H57V82H50Z", "#9fd3e6"]], // sapin
  Arnfeld: [[LARGE, "#33373d"], ["M50 80V34", "#e0793a", 5], [[0, 1, 2].map((k) => `M50 ${74 - k * 15}Q30 ${70 - k * 15} 29 ${54 - k * 15}Q46 ${56 - k * 15} 50 ${74 - k * 15}ZM50 ${74 - k * 15}Q70 ${70 - k * 15} 71 ${54 - k * 15}Q54 ${56 - k * 15} 50 ${74 - k * 15}Z`).join(""), "#f0b48a"]], // épi
  Brennwald: [[ECU, "#274a43"], ["M52 14C58 34 78 42 74 64A24 24 0 0 1 26 64C25 50 36 46 37 32C44 36 47 42 47 48C54 38 54 26 52 14Z", "#d6c27a"], ["M51 52C56 62 63 64 61 74A11 11 0 0 1 39 74C39 65 48 64 51 52Z", "#274a43"]], // feu de forêt
  Markstein: [[ARCHE, "#23262c"], ["M30 84V46A20 20 0 0 1 70 46V84Z", "#b9c4cf"], ["M40 50H60M40 61H60M40 72H60", "#23262c", 4]], // borne gravée
  Pfalzer: [["M14 6H86V60L50 96L14 60Z", "#6a2f2f"], ["M30 74V30H38V38H46V30H54V38H62V30H70V74L50 88Z", "#ead9b0"], ["M44 74V60A6 6 0 0 1 56 60V74Z", "#6a2f2f"]], // donjon
  Solvang: [[ARCHE, "#8c3b1f"], ["M22 76A28 28 0 0 1 78 76Z", "#ffd27a"], [[-2, -1, 0, 1, 2].map((k) => { const a = k * 0.62, s = Math.sin(a), c = Math.cos(a); return `M${N(50 + 35 * s)} ${N(76 - 35 * c)}L${N(50 + 48 * s)} ${N(76 - 48 * c)}`; }).join(""), "#ffd27a", 5]], // soleil levant
  // ----- Italie, Croatie
  Fioravalle: [[ROND, "#7d1f2d"], [autour(6, (p) => `M50 50Q${p(26, -0.55)} ${p(37)}Q${p(26, 0.55)} 50 50Z`), "#f1d9a7"], [cercle(8), "#7d1f2d"], [cercle(4.5), "#f1d9a7"]], // fleur à six pétales
  Leonazzi: [[poly(6, 47), "#5b6b1f"], ["M26 70C40 66 52 54 74 26C70 48 58 66 40 76Z", "#f2ead2"], ["M24 56C34 52 44 44 58 24C56 40 46 54 32 62Z", "#c9d46a"]], // deux lames de vent
  Arconati: [[ECU, "#5c2136"], ["M34 20Q74 48 34 78", "#efd8b8", 6], ["M34 20V78", "#efd8b8", 2.5], ["M24 49H70", "#e9a13b", 5], ["M66 39L82 49L66 59Z", "#e9a13b"]], // arc et flèche
  Aculeo: [[poly(6, 47, Math.PI / 6), "#c98a12"], ["M50 88L36 44Q50 34 64 44Z", "#241c10"], ["M30 34Q50 20 70 34L66 41Q50 30 34 41Z", "#241c10"], ["M39 56Q50 49 61 56", "#ffd766", 4]], // dard
  Fornace: [[CARRE, "#a83226"], ["M20 80V44A30 30 0 0 1 80 44V80Z", "#f4ead5"], ["M34 80V54A16 16 0 0 1 66 54V80Z", "#f0a830"], ["M14 78H86V86H14Z", "#5c1f19"]], // four à voûte
  Domenara: [[ARCHE, "#8f2338"], ["M22 66A28 30 0 0 1 78 66Z", "#f4efe6"], ["M18 70H82V78H18Z", "#f4efe6"], ["M50 36V20", "#f4efe6", 5], ["M50 40V66M36 44Q32 54 33 66M64 44Q68 54 67 66", "#8f2338", 3]], // dôme
  Adrasto: [["M50 3L90 26V74L50 97L10 74V26Z", "#1f2430"], ["M50 14L64 48L50 62L36 48Z", "#e23b4e"], ["M50 64V88M36 56L50 70L64 56", "#cdd3df", 5]], // fer de lance
  Castelvero: [[CARRE, "#8a1c22"], ["M18 78V42H28V50H38V30H46V38H54V30H62V50H72V42H82V78Z", "#f2e2bd"], ["M44 78V66A6 6 0 0 1 56 66V78Z", "#8a1c22"]], // château
  Estravolta: [[ROND, "#12463d"], ["M50 50C50 44 58 44 58 51C58 60 43 61 41 50C39 36 58 31 67 42C77 56 65 74 48 73C30 71 22 53 31 36", "#7df0b8", 6]], // spirale
  Rovinska: [[GOUTTE, "#12505f"], ["M44 74L47 40H53L56 74Z", "#f3f0e4"], ["M44 32H56V38H44Z", "#f7b733"], ["M60 33L80 27V43ZM40 33L20 27V43Z", "#f7b733"], ["M22 80Q31 74 40 80T58 80T78 80", "#8fd0d8", 4]], // phare
  // ----- Tchéquie, Chine, Corée
  Cierzo: [[ROND, "#2a2e33"], ["M22 38C42 26 56 50 80 34", "#c8894f", 7], ["M20 54C40 42 58 66 82 50", "#c8894f", 7], ["M30 70C44 62 54 74 68 68", "#c8894f", 6]], // trois filets de vent
  Sumavia: [[ROND, "#14503c"], ["M50 16L68 46H58L74 72H26L42 46H32Z", "#e8f1e4"], ["M50 70V86", "#e8f1e4", 6]], // sapin
  Bixiao: [[ARCHE, "#1f5f8f"], ["M16 66Q34 40 50 58T84 40", "#eaf6fb", 6], [cercle(8, 62, 26), "#ffd166"]], // ciel et onde
  Muyun: [[CARRE, "#2d2a4a"], ["M22 66A12 12 0 0 1 32 46A18 18 0 0 1 66 40A14 14 0 0 1 78 66Z", "#f2c9a0"], ["M26 76H74", "#f2c9a0", 4]], // nuage du soir
  Haneul: [[poly(6, 47), "#20384f"], [cercle(20), "#8fd0e8"], ["M18 60Q50 40 82 60", "#f4f8fa", 6]], // horizon
  Karam: [[ECU, "#5a1f2a"], ["M20 40Q35 30 50 40T80 40M20 56Q35 46 50 56T80 56M26 70Q38 63 50 70T74 70", "#f4e3c8", 5]], // rivière
  // ----- Japon
  Tsukimori: [[ROND, "#5a3a6e"], ["M62 16A32 32 0 1 0 82 62A27 27 0 0 1 62 16Z", "#f3c6cf"], ["M62 30L72 48H67L75 62H49L57 48H52Z", "#fbeef0"]], // lune et sapin
  Harukaze: [[CARRE, "#2c7a72"], ["M16 40H54Q66 40 66 30Q66 22 58 22Q51 22 51 29", "#f7f3e6", 6], ["M16 54H74Q86 54 86 65Q86 74 77 74Q69 74 69 66", "#f7f3e6", 6], ["M16 68H48", "#f2a7b5", 6]], // vent de printemps
  Momijima: [[poly(8, 48, Math.PI / 8), "#f3ead9"], ["M50 12L57 30L66 24L65 42L86 38L77 52L84 58L66 64L68 72L50 68L32 72L34 64L16 58L23 52L14 38L35 42L34 24L43 30Z", "#c4472b"], ["M50 60V87", "#c4472b", 5], ["M50 66V28M50 66L72 46M50 66L28 46", "#f3ead9", 2.5]], // feuille d'érable
  Nagihara: [[LARGE, "#3a4f63"], ["M30 50A20 20 0 0 1 70 50Z", "#ffb45e"], ["M18 57H82M28 66H72M38 75H62", "#e8eef3", 4.5]], // mer calme
  Shirogane: [[ECU, "#263b6b"], ["M34 28H66L80 44L50 80L20 44Z", "#e6ebf0"], ["M34 28L42 44L50 80L20 44Z", "#aebccd"], ["M66 28L58 44H42L50 28Z", "#ffffff"]], // gemme d'argent
  Shiranami: [[ROND, "#276a77"], ["M10 66C26 66 30 26 58 26C74 26 80 40 72 48C70 38 58 38 56 48C54 60 70 66 90 62A46 46 0 0 1 12 74Z", "#f4fafa"], ["M20 78Q36 68 52 76T84 72", "#f6d06f", 4]], // vague blanche
  Yukimori: [[ECU, "#2b5b8f"], ["M18 66L42 24L56 46L62 38L82 66Q66 82 50 88Q32 80 18 66Z", "#dff0fa"], ["M42 24L56 46L49 52L42 44L35 52L30 45Z", "#ffffff"], ["M34 62L42 74L50 62L58 74L66 62", "#2b5b8f", 4]], // mont enneigé
  Kazahiro: [[poly(8, 48, Math.PI / 8), "#4d5560"], [autour(4, (p) => `M50 50L${p(36)}Q${p(38, 0.55)} ${p(20, 0.95)}Z`), "#d3e26a"], [cercle(6), "#4d5560"]], // moulin à vent
  // ----- États-Unis
  Fairbrook: [[ARCHE, "#6b4a2b"], ["M18 60Q34 34 50 52T84 44V90H18Z", "#8fae5d"], ["M58 50C34 60 72 68 42 90H62C82 72 50 66 66 50Z", "#dff0f2"], [cercle(8, 70, 27), "#f0d9a8"]], // ruisseau
  Crestmore: [[ECU, "#8a2f1d"], ["M22 34L36 50L50 26L64 50L78 34V56H22Z", "#f3e2c4"], ["M24 62H76Q72 72 50 86Q28 72 24 62Z", "#f3e2c4"]], // cimier
  Dunridge: [[CARRE, "#3b2a4a"], ["M6 66Q34 30 52 52Q70 72 94 50V78Q94 94 78 94H22Q6 94 6 78Z", "#e7a955"], ["M52 52Q42 66 58 94H78Q94 94 94 78V50Q70 72 52 52Z", "#b9762f"], [cercle(8, 72, 28), "#f6e3b5"]], // dune
  Jackridge: [["M14 6H86V60L50 96L14 60Z", "#3c4a2c"], ["M22 58L36 36L46 50L58 26L78 58", "#e9e0c4", 7], ["M34 70H66", "#e08a3a", 6]], // ligne de crête
  Lumikaze: [[ROND, "#20283a"], ["M50 14L58 42L86 50L58 58L50 86L42 58L14 50L42 42Z", "#dfe8f2"], ["M24 76Q50 62 76 76", "#8fb6d9", 4]], // neige et vent
  Vernhac: [["M50 4L94 84H6Z", "#1f3550"], ["M30 76L44 40L52 52L58 44L72 76Z", "#e9edf1"], ["M22 30Q34 20 46 28T70 26", "#e0912b", 5]], // vent d'hiver sur un volcan
  Cuiniao: [[ARCHE, "#0f6f78"], ["M18 64Q40 62 52 44Q62 30 84 30Q76 40 72 50Q64 70 40 72Z", "#e8f7f4"], ["M52 44L28 26L44 56Z", "#f2a33a"]], // martin-pêcheur
  Kongque: [[CARRE, "#123c55"], ["M50 80L50 46M50 80L30 50M50 80L70 50M50 80L18 64M50 80L82 64", "#5fd0b5", 4], [cercle(7, 50, 38), "#f3c64b"], [cercle(6, 28, 44), "#f3c64b"], [cercle(6, 72, 44), "#f3c64b"]], // paon
  Tamarack: [[ROND, "#d9dee2"], ["M50 84V20", "#2c8f6b", 5], ["M50 34L36 24M50 34L64 24M50 50L30 36M50 50L70 36M50 66L28 50M50 66L72 50", "#2c8f6b", 5]], // mélèze
  Hawkridge: [["M50 3L90 26V74L50 97L10 74V26Z", "#2a2523"], ["M30 80C28 52 44 28 74 20C74 48 60 70 36 74Z", "#e08a3a"], ["M28 84L62 36M42 64H56M49 53H63", "#2a2523", 3.5]], // plume
  Zélane: [[CARRE, "#5b3fd1"], ["M26 28H74L42 62H76V74H24L56 40H26Z", "#e9e4ff"], ["M14 50H28M72 50H86", "#9df0d2", 5]], // zéphyr en Z
  Rönnby: [[ROND, "#1c3f5e"], ["M50 80V26M30 46L50 26L70 46", "#f2d24a", 7], ["M30 68Q50 56 70 68", "#e8eef3", 5]], // flèche du nord
  Uttara: [["M50 3L90 26V74L50 97L10 74V26Z", "#2a1f4d"], ["M56 14L32 56H48L42 86L70 42H53Z", "#ffd24a"]], // éclair
  Shanfeng: [[ARCHE, "#1f5b46"], ["M16 70L40 34L52 52L62 40L84 70Z", "#eef4e8"], ["M22 80H78", "#e9b44c", 5]], // montagne
  Veilong: [[CARRE, "#7a1f1f"], ["M24 62C24 34 56 24 70 38C60 34 48 40 50 50C52 62 76 54 76 70C62 86 30 84 24 62Z", "#f4d27a"], [cercle(4, 64, 36), "#f4d27a"]], // serpent d'eau
  Lodestone: [[ROND, "#26292e"], ["M32 74V44A18 18 0 0 1 68 44V74H56V46A6 6 0 0 0 44 46V74Z", "#d96a1e"], ["M32 70H44M56 70H68", "#e9ecef", 5]], // aimant
  Castorel: [[ECU, "#5c3a24"], ["M20 60Q34 44 50 60T80 60", "#f1ead9", 6], ["M24 74Q38 60 50 74T76 74", "#8fd0c4", 5], ["M50 20L60 42H40Z", "#f1ead9"]], // vague et cime
  // ----- France (motos)
  Tournemire: [[ROND, "#17181c"], ["M20 66A32 32 0 0 1 80 66", "#d8b25a", 5], ["M33 66A19 19 0 0 1 67 66", "#d8b25a", 4], ["M50 24L57 74H43Z", "#efe6cf"], ["M28 78H72", "#d8b25a", 5]], // jalon de géomètre et arcs de visée
  // ----- Royaume-Uni, Inde, Suède, Autriche
  Ashdown: [[ECU, "#1d4a34"], ["M50 82V40", "#e9dfc0", 5], ["M50 72Q30 74 30 60Q22 54 30 46Q26 34 38 32Q42 18 50 18Q58 18 62 32Q74 34 70 46Q78 54 70 60Q70 74 50 72Z", "#e9dfc0"], ["M50 86V32M50 60L38 50M50 60L62 50M50 46L42 38M50 46L58 38", "#1d4a34", 3]], // feuille de chêne
  Jevington: [[ROND, "#3d1f2b"], ["M12 62Q26 48 40 62T68 62T92 58V74Q80 82 68 74T40 74T12 74Z", "#d8c9a3"], ["M50 16L55 34L72 30L60 43L68 56H32L40 43L28 30L45 34Z", "#d8c9a3"]], // étoile de mer au-dessus des vagues
  Marlowe: [[GOUTTE, "#7a1f3d"], ["M34 82C34 56 44 34 66 24C68 46 60 62 42 70Z", "#f5e8d8"], ["M34 82L60 36", "#7a1f3d", 3], ["M26 82H60", "#f0b45a", 4.5]], // plume d'écrivain
  Coldbrook: [[LARGE, "#1f5868"], ["M50 22C60 38 68 46 68 58A18 18 0 0 1 32 58C32 46 40 38 50 22Z", "#d9f1f4"], ["M42 60A9 9 0 0 0 51 68", "#1f5868", 4]], // goutte d'eau
  Larkmoor: [[poly(8, 48, Math.PI / 8), "#18422b"], ["M14 68Q34 52 54 62T86 58V78Q50 92 14 78Z", "#2b6b45"], ["M50 76V28M50 56L36 42M50 56L64 42M50 42L40 32M50 42L60 32", "#efd044", 5], [cercle(5, 50, 22), "#efd044"]], // bruyère sur lande
  Montaldi: [[ROND, "#16294a"], [cercle(9, 62, 34), "#e8b04a"], ["M12 72L38 34L52 56L62 44L88 72Z", "#c8ced6"], ["M38 34L45 45L38 50L31 44Z", "#ffffff"], ["M20 80Q50 70 80 80", "#e8b04a", 4]], // deux sommets au soleil couchant
  Thornbury: [[ROND, "#3b4a34"], ["M22 74C34 56 40 40 78 24", "#e7d8ae", 6], ["M38 56L28 44L46 46ZM54 40L50 24L63 34ZM46 48L60 58L42 57ZM62 35L78 42L60 43Z", "#e7d8ae"]], // rameau d'épines
  Redditch: [[CARRE, "#7a2a1c"], ["M78 18L30 78L24 82L28 74Z", "#f3e6c8"], ["M70 26C92 44 60 52 66 66C70 78 84 74 86 82", "#e9b44c", 4]], // aiguille et fil
  Vintersund: [[poly(6, 47), "#1f3f66"], [autour(6, (p) => `M50 50L${p(36)}M${p(24)}L${p(33, 0.32)}M${p(24)}L${p(33, -0.32)}`), "#e8f3fb", 4.5]], // flocon
  Högsund: [[ARCHE, "#1c3f5c"], ["M50 34V82M36 46H64M24 62Q28 82 50 84Q72 82 76 62", "#f4d35e", 6], [cercle(7, 50, 26), "#f4d35e", 5]], // ancre
  Karwendel: [["M14 6H86V60L50 96L14 60Z", "#d9651f"], ["M46 74C30 60 22 40 34 18C34 38 42 50 50 58C58 50 66 38 66 18C78 40 70 60 54 74L50 82Z", "#fff3e2"], ["M31 34L38 32M33 44L41 40M69 34L62 32M67 44L59 40", "#d9651f", 3]], // cornes de bouquetin
};

/** Balise SVG prête à poser dans un menu ; chaîne vide si la marque n'a pas d'emblème. */
export function svgLogo(marque: string, taille = 28): string {
  const l = LOGOS[marque]; if (!l) return "";
  return `<svg class="logo-marque" viewBox="0 0 100 100" width="${taille}" height="${taille}" aria-hidden="true">${l.map(([d, c, t]) => (t ? `<path d="${d}" fill="none" stroke="${c}" stroke-width="${t}" stroke-linecap="round" stroke-linejoin="round"/>` : `<path d="${d}" fill="${c}"/>`)).join("")}</svg>`;
}
export function elementLogo(marque: string, taille = 28): HTMLElement {
  const s = document.createElement("span"); s.className = "logo-boite"; s.innerHTML = svgLogo(marque, taille); return s;
}

/** Dessine l'emblème dans un carré de côté `taille`, coin haut gauche en (x, y). `lisere` : contour clair, pour le détacher d'un fond proche du sien. */
export function dessinerLogo(ctx: CanvasRenderingContext2D, marque: string, x: number, y: number, taille: number, lisere?: string): boolean {
  const l = LOGOS[marque]; if (!l || typeof Path2D === "undefined") return false; // hors navigateur (tests) : rien à dessiner
  ctx.save(); ctx.translate(x, y); ctx.scale(taille / 100, taille / 100); ctx.lineCap = ctx.lineJoin = "round";
  if (lisere) { ctx.strokeStyle = lisere; ctx.lineWidth = 9; ctx.stroke(new Path2D(l[0][0])); }
  for (const [d, c, t] of l) { const p = new Path2D(d); if (t) { ctx.strokeStyle = c; ctx.lineWidth = t; ctx.stroke(p); } else { ctx.fillStyle = c; ctx.fill(p); } }
  ctx.restore(); return true;
}
