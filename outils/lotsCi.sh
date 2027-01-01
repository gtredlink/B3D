#!/bin/bash
# B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
# SPDX-FileCopyrightText: 2026-2027 gtredlink
# SPDX-License-Identifier: GPL-3.0-only
# Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
# Une part de la suite : bash outils/lotsCi.sh part total. `tests/lots.txt` : un lot par ligne, `fichier[|motif]`, du plus long au plus court.
# Un échec ressort en annotation, lisible sans ouvrir le journal.
set -uo pipefail
if [ "$1" = --lot ]; then
  f=${2%%|*}; m=; [[ $2 == *"|"* ]] && m=${2#*|}; j=$(mktemp)
  if timeout 1500 node --import ./tests/graine.ts --test ${m:+--test-name-pattern="$m"} "$f" > "$j" 2>&1; then echo "ok  $2"; exit 0; fi
  echo "ÉCHEC  $2"; tail -60 "$j"; grep -E "^ *(not ok|✖)|rror:" "$j" | sort -u | head -4 | cut -c1-250 | sed "s#^#::error::${f} #"; exit 1
fi
awk -v p="$1" -v n="$2" '{ k = (NR - 1) % (2 * n); if (k >= n) k = 2 * n - 1 - k; if (k == p) print }' tests/lots.txt | xargs -d '\n' -P "${JOBS:-3}" -n1 bash "$0" --lot
