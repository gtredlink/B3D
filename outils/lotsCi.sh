#!/bin/bash
# B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
# SPDX-FileCopyrightText: 2026-2027 gtredlink
# SPDX-License-Identifier: GPL-3.0-only
# Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
# Une part de la suite : bash outils/lotsCi.sh part total. `tests/lots.txt` : un lot par ligne, `fichier[|motif]`, du plus long au plus court.
# Un échec ressort en annotation, lisible sans ouvrir le journal ; un lot qui ne lance aucun test est un échec.
set -uo pipefail
# Un vrai test a tourné : sans correspondance, Node compte quand même le fichier lui-même comme réussi.
# Compter, sans `grep -q` : il ferme le tube dès la première ligne, et `pipefail` prenait alors un lot réussi pour un échec.
joue() { [ "$(grep -E "^ *(ok [0-9]+ - |✔ )" "$1" | grep -vcE "(- |✔ )tests/[A-Za-z0-9]+\.test\.ts")" -gt 0 ]; }
if [ "$1" = --lot ]; then
  f=${2%%|*}; m=; [[ $2 == *"|"* ]] && m=${2#*|}; j=$(mktemp); t0=$(date +%s)
  if timeout 1500 node --import ./tests/graine.ts --test ${m:+--test-name-pattern="$m"} "$f" > "$j" 2>&1 && joue "$j"; then echo "ok  $2"; [ -z "${DUREES:-}" ] || echo "$(( $(date +%s) - t0 )) $2" >> "$DUREES"; exit 0; fi
  joue "$j" || echo "::error::$2 : aucun test réussi"; echo "ÉCHEC  $2"; tail -60 "$j"; grep -E "^ *(not ok|✖)|rror:" "$j" | sort -u | head -4 | cut -c1-250 | sed "s#^#::error::${f} #"; exit 1
fi
# Répartition : `tests/lots.txt` du plus long au plus court, chaque part prise en serpentin ; les durées ressortent en annotation pour la tenir à jour (`outils/repartirLots.ts`).
export DUREES=$(mktemp)
awk -v p="$1" -v n="$2" '{ k = (NR - 1) % (2 * n); if (k >= n) k = 2 * n - 1 - k; if (k == p) print }' "${LOTS:-tests/lots.txt}" | xargs -r -d '\n' -P "${JOBS:-4}" -n1 bash "$0" --lot; r=$?
echo "::notice title=durees::$(sort -rn "$DUREES" | sed 's/%/%25/g' | paste -sd '~')"; exit $r
