#!/bin/bash
# B3D, a motorcycle and car driving game. Original source: https://github.com/gtredlink/B3D
# SPDX-FileCopyrightText: 2026-2027 gtredlink
# SPDX-License-Identifier: GPL-3.0-only
# Any distributed derivative work, even partial or AI-generated, must stay under GPL v3, keep this notice and provide its source code.
# Ce commit a-t-il déjà passé toute la suite sur develop ? Répond vert=oui ou vert=non, pour ne pas refaire les mêmes tests sur main.
# Le moindre doute (pas de réponse, suite en cours ou en échec) vaut « non » : les tests sont alors faits ici.
set -uo pipefail
n=$(curl -sf --max-time 20 ${GH_TOKEN:+-H "Authorization: Bearer $GH_TOKEN"} "https://api.github.com/repos/$GITHUB_REPOSITORY/actions/workflows/suite.yml/runs?head_sha=$GITHUB_SHA&status=success&per_page=1" | node -e 'let s="";process.stdin.on("data",(d)=>s+=d).on("end",()=>{try{console.log(JSON.parse(s).total_count)}catch{console.log(0)}})')
[ "${n:-0}" -gt 0 ] 2>/dev/null && v=oui || v=non
echo "vert=$v"; [ -z "${GITHUB_OUTPUT:-}" ] || echo "vert=$v" >> "$GITHUB_OUTPUT"
