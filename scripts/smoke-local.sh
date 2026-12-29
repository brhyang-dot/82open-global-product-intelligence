#!/usr/bin/env bash
# Local production smoke test for portal.82shops.com (6 languages).
# Starts the built server, probes the routes that matter, prints a table.
set -u
PORT="${PORT:-3313}"
cd "$(dirname "$0")/.."

PATH=/workspace/.tools/node-v22.14.0-linux-x64/bin:$PATH PORT="$PORT" NODE_ENV=production node dist/server.cjs > /tmp/portal-smoke.log 2>&1 &
SERVER_PID=$!
trap 'kill $SERVER_PID 2>/dev/null' EXIT

for _ in $(seq 1 40); do
  if curl -s -o /dev/null --max-time 1 "http://localhost:$PORT/api/health"; then break; fi
  sleep 0.5
done

pass=0; fail=0
check() { # code expected path
  local got="$1" want="$2" path="$3" label="${4:-$3}"
  if [ "$got" = "$want" ]; then pass=$((pass+1)); printf '  ok   %-3s %s\n' "$got" "$label";
  else fail=$((fail+1)); printf '  FAIL %-3s (want %s) %s\n' "$got" "$want" "$label"; fi
}
get() { curl -s -o /dev/null -w '%{http_code}' --max-time 10 "http://localhost:$PORT$1"; }

echo "== routes =="
check "$(get /)" 200 "/"
for lang in en ja zh es de ko; do check "$(get /$lang)" 200 "/$lang catalog"; done
for lang in ko en ja zh es de; do
  path="/$lang/p/omron-e2e-x2d1-n"; [ "$lang" = ko ] && path="/p/omron-e2e-x2d1-n"
  check "$(get "$path")" 200 "$path"
done
for view in submit compare methodology knowledge privacy terms rights; do
  check "$(get /es/$view)" 200 "/es/$view"
done
check "$(get /nonexistent-check)" 404 "404 route"
check "$(get /ja/nonexistent)" 404 "404 route (ja)"
check "$(get /01/4547648405829)" 301 "GS1 redirect"
for asset in favicon.ico favicon.png favicon-192.png favicon-48.png apple-touch-icon.png og-image.png og-badge.png media/brand-emblem.png; do
  check "$(get /$asset)" 200 "$asset"
done
check "$(get /sitemap.xml)" 200 "sitemap"
check "$(get /robots.txt)" 200 "robots"
check "$(get /api/health)" 200 "health"
check "$(get /api/products)" 200 "products API"
check "$(get /api/products/omron-e2e-x2d1-n)" 200 "single product API"
check "$(get /api/nope)" 404 "API 404"

echo "== P1 pages (stats hub, product check) =="
for path in /stats /en/stats /ja/stats /check /en/check "/check?q=ZP4620"; do
  check "$(get "$path")" 200 "$path"
done
STATS_HTML=$(curl -s --max-time 15 "http://localhost:$PORT/stats")
echo "  stats h1 count: $(printf '%s' "$STATS_HTML" | grep -c '<h1')"
echo "  stats robots:   $(printf '%s' "$STATS_HTML" | grep -o 'name="robots" content="[^"]*"' | head -1)"
echo "  stats canonical:$(printf '%s' "$STATS_HTML" | grep -o 'rel="canonical" href="[^"]*"' | head -1)"
echo "  stats dataset:  $(printf '%s' "$STATS_HTML" | grep -c '\"@type\":\"Dataset\"')"
echo "  ja/stats robots:$(curl -s --max-time 15 "http://localhost:$PORT/ja/stats" | grep -o 'name="robots" content="[^"]*"' | head -1)"
CHECK_HTML=$(curl -s --max-time 15 "http://localhost:$PORT/check")
echo "  check form:     $(printf '%s' "$CHECK_HTML" | grep -c 'method="get"')"
echo "  check robots:   $(printf '%s' "$CHECK_HTML" | grep -o 'name="robots" content="[^"]*"' | head -1)"
echo "  check result robots: $(curl -s --max-time 15 "http://localhost:$PORT/check?q=ZP4620" | grep -o 'name="robots" content="[^"]*"' | head -1)"
SM_P1=$(curl -s --max-time 15 "http://localhost:$PORT/sitemap.xml")
echo "== direct-buy hub (cross-border safety) =="
for path in /direct-buy /en/direct-buy /direct-buy/platform/temu /direct-buy/substance/cadmium /direct-buy/category/jewelry; do
  check "$(get "$path")" 200 "$path"
done
check "$(get /direct-buy/platform/not-a-hub)" 404 "unknown direct-buy hub -> 404"
check "$(get /ja/direct-buy)" 200 "/ja/direct-buy"
DB_HTML=$(curl -s --max-time 15 "http://localhost:$PORT/direct-buy")
echo "  direct-buy h1:       $(printf '%s' "$DB_HTML" | grep -c '해외직구 유해물질 — 사기 전 1초 체크')"
echo "  direct-buy robots:   $(printf '%s' "$DB_HTML" | grep -o 'name="robots" content="[^"]*"' | head -1)"
echo "  direct-buy canonical:$(printf '%s' "$DB_HTML" | grep -o 'rel="canonical" href="[^"]*"' | head -1)"
echo "  direct-buy jsonld Dataset/ItemList/FAQPage: $(printf '%s' "$DB_HTML" | grep -o '\"@type\":\"\(Dataset\|ItemList\|FAQPage\)\"' | sort -u | tr '\n' ' ')"
echo "  direct-buy vow link: $(printf '%s' "$DB_HTML" | grep -c 'https://vow.ai.kr/ask')"
DB_FILTER_HTML=$(curl -s --max-time 15 "http://localhost:$PORT/direct-buy?platform=temu")
echo "  filtered canonical (want /direct-buy): $(printf '%s' "$DB_FILTER_HTML" | grep -o 'rel="canonical" href="[^"]*"' | head -1)"
echo "  direct-buy sitemap URLs (empty store=0): $(printf '%s' "$SM_P1" | grep -c '/direct-buy')"

echo "  sitemap stats/check URLs: $(printf '%s' "$SM_P1" | grep -c -E '<loc>[^<]*/(stats|check)</loc>')"
echo "  sitemap ja stats (want 0): $(printf '%s' "$SM_P1" | grep -c '/ja/stats')"

echo "== redirect target =="
curl -s -o /dev/null -w '  %{redirect_url}\n' --max-time 10 "http://localhost:$PORT/01/4547648405829"
curl -s -o /dev/null -w '  %{redirect_url}\n' --max-time 10 "http://localhost:$PORT/ja/01/4547648405829"

echo "== meta (ja product) =="
curl -s --max-time 10 "http://localhost:$PORT/ja/p/omron-e2e-x2d1-n" \
  | grep -o '<html lang="[^"]*"\|<title>[^<]*</title>\|rel="canonical" href="[^"]*"\|hreflang="[^"]*"\|property="og:locale" content="[^"]*"' | sed 's/^/  /'

echo "== meta (de catalog) =="
curl -s --max-time 10 "http://localhost:$PORT/de" \
  | grep -o '<html lang="[^"]*"\|<title>[^<]*</title>\|rel="canonical" href="[^"]*"' | sed 's/^/  /'

echo "== sitemap =="
SM=$(curl -s --max-time 15 "http://localhost:$PORT/sitemap.xml")
echo "  <loc> entries: $(printf '%s' "$SM" | grep -c '<loc>')"
echo "  hreflang links: $(printf '%s' "$SM" | grep -c 'xhtml:link')"
echo "  run.app leaks:  $(printf '%s' "$SM" | grep -c 'run.app')"
echo "  languages seen: $(printf '%s' "$SM" | grep -o 'hreflang="[^"]*"' | sort -u | tr '\n' ' ')"

echo "== translation API (no AI key -> safe fallback) =="
curl -s -X POST "http://localhost:$PORT/api/products/translate" \
  -H 'Content-Type: application/json' \
  -d '{"productId":"omron-e2e-x2d1-n","targetLanguage":"ja"}' -w '\n  http=%{http_code}\n' | sed 's/^/  /'
curl -s -X POST "http://localhost:$PORT/api/products/translate" \
  -H 'Content-Type: application/json' \
  -d '{"productId":"omron-e2e-x2d1-n","targetLanguage":"vi"}' -w '\n  http=%{http_code}\n' | sed 's/^/  /'

echo "== missing-model lookup + registration (new endpoints) =="
post() { # path json -> http code
  curl -s -o /tmp/portal-post.json -w '%{http_code}' --max-time 30 -X POST \
    -H 'Content-Type: application/json' -d "$2" "http://localhost:$PORT$1"
}
check "$(post /api/products/lookup '{"query":"a"}')" 400 "lookup rejects a 1-character query"
check "$(post /api/products/lookup '{"query":"Fluke 87V"}')" 503 "lookup without AI key -> explained 503"
check "$(post /api/products/register '{"draftToken":"bogus.token"}')" 503 "register without signing key -> 503"
check "$(post /api/products/register '{}')" 503 "register without a token -> 503"
echo "  lookup body: $(head -c 400 /tmp/portal-post.json)"

echo "== new UI strings in the shipped bundle =="
BUNDLE=$(ls dist/assets/index-*.js | head -1)
for phrase in "요약 듣기" "Search by voice" "朗读摘要" "Zusammenfassung anhören" "Look this model up with AI" "도감에 등록하기"; do
  if grep -q "$phrase" "$BUNDLE"; then pass=$((pass+1)); printf '  ok   bundle has "%s"\n' "$phrase";
  else fail=$((fail+1)); printf '  FAIL bundle missing "%s"\n' "$phrase"; fi
done
for key in speech.micStart tts.listen lookup.cta lookup.register; do
  if grep -q "$key" "$BUNDLE"; then pass=$((pass+1)); printf '  ok   bundle key %s\n' "$key";
  else fail=$((fail+1)); printf '  FAIL bundle key %s\n' "$key"; fi
done

echo "== health =="
curl -s --max-time 10 "http://localhost:$PORT/api/health" | sed 's/^/  /'
echo
echo "PASS=$pass FAIL=$fail"
[ "$fail" -eq 0 ]
