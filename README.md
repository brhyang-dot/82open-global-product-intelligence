# 82SHOPS Open Global Product Intelligence

**portal.82shops.com** — a free, ad-free, public-interest product knowledge network.
Model numbers, GTINs, official manual links and multilingual summaries, readable
without an account.

- 비상업·공익 서비스: 결제·광고·유료 노출 없음
- 회원가입 없이 모든 도감 열람 (로그인은 저장·자료 제출에만 선택적으로 사용)
- 서지 메타데이터·요약: **CC BY-SA 4.0** / 공식 매뉴얼 원문 권리는 각 제조사

---

## What the app does

| Area | Behaviour |
|---|---|
| Catalogue | 23 curated seed dossiers (17 technical + 6 IT/home-appliance) (`src/data/seedProducts.ts`) merged with community records from Firestore, seeded IDs protected from takeover |
| Real paths | `/p/:id`, `/{lang}/p/:id`, `/{lang}/submit`, `/compare`, `/methodology`, `/knowledge`, `/privacy`, `/terms`, `/rights`, `/01/:gtin` (GS1 → 301 to the dossier) |
| Languages | `ko` (default, no prefix) plus `en`, `ja`, `zh`, `es`, `de` under their own prefixes; header selector, dictionary in `src/i18n/translations.ts`, language table in `src/i18n/languages.ts` |
| Translated dossiers | `ja`/`zh`/`es`/`de` dossier text comes from `/api/products/translate`, cached per product + language in Firestore (`translations/{productId}__{lang}`) so the model is called once; every page labels it an unreviewed AI draft and falls back to the original |
| Brand assets | `scripts/brand/build_brand_assets.py` cuts the emblem out of the designer's 1024×1024 plate and writes `favicon.png` (512), `favicon-192.png`, `favicon-48.png`, `favicon.ico` (16–256), `apple-touch-icon.png`, `media/brand-emblem.png`, `og-image.png` (1200×630) and `og-badge.png` |
| Local smoke | `scripts/smoke-local.sh` starts `dist/server.cjs` on a spare port and asserts route/asset/API expectations across all six languages, including the lookup/registration fallbacks; `scripts/check-osint.ts` unit-checks the OSINT desk (draft normalisation, URL safety, token signing/expiry, seed-ID protection) |
| Server-rendered metadata | Every path answers with its own `<title>`, description, canonical, `hreflang`, Open Graph and `schema.org/Product` JSON-LD (`server/seo.ts`) |
| Crawl files | `/sitemap.xml` and `/robots.txt` generated dynamically on the canonical domain; unknown paths return real HTTP 404 |
| AI | `/api/products/extract`, `/ask`, `/translate`, `/lookup`, `/register` with per-IP rate limit, per-IP + global daily caps, response cache, masked errors |
| Voice search | Microphone button beside the instant model search (`src/components/VoiceSearchButton.tsx`): browser `SpeechRecognition` in the interface language (`ko-KR`, `en-US`, `ja-JP`, `zh-CN`, `es-ES`, `de-DE`), fills the box and searches at once; unsupported or refused microphones get an explained message, never a dead button |
| Read-aloud | `Listen to summary / Stop` on every dossier (`src/components/SummaryListenButton.tsx`): `speechSynthesis` reads the name, summary and first specifications in the language on screen, and stops when the page or language changes |
| Missing models | A search with no match offers `[Look this model up with AI]`: `/api/products/lookup` researches official sources with Google Search and returns a preview (manufacturer, model, category, specs, source URLs); `[Add to the catalog]` posts the server-signed preview to `/api/products/register`, which validates it again and writes one `products/{id}` dossier as an **unverified AI draft**. Nothing is stored before that second click, previews expire after 45 minutes, and a readable ID never lands on a reserved seed ID |
| Open data | `/api/products`, `/api/products/:id`, `/api/gtin/:gtin`, `/api/products/schema`, `/api/recalls`, `/api/recalls/:recallId` |
| Recalls | `/recall`, `/recall/{recallId}`, `/recall/brand/{brand}`, `/recall/model/{model}` in all six languages, fed by the ingest pipeline below |
| Direct-buy hazards | `/direct-buy` (ko) and `/en/direct-buy` — “직구 유해물질 · 사기 전 1초 체크 / Cross-Border Safety · 1-Second Check Before You Buy”: a seven-field GEO summary table (플랫폼 · 품목 · 검출 물질 · 기준치 대비 배수 · 발표 기관 · 발표일 · 공식 원문 링크) drawn from EU Safety Gate cross-border alerts and the 소비자24 “해외직구 실태조사 및 점검 결과” board, plus nine fixed hub pages (3 platforms · 5 substances · 1 category — 20 sitemap URLs at most) |
| Governance | `/rights` copyright & takedown process, `/privacy`, `/terms`, admin console at `/admin` for reports and ownership claims |

## Recall ingest pipeline (`server/ingest/`)

A keyless collector that pulls published product recalls from eight public
sources — consumer products, vehicles and food/medical — normalizes them into one
`RecallRecord`, writes them to Firestore and renders them as six-language pages.
Every record is also assigned one of nine cross-source product groups
(`src/data/recallGroups.ts`: automotive & mobility, appliances & electronics,
home & living, building & construction, children & baby, food, drugs & cosmetics,
industrial & tools, sports, leisure & fashion, other) used by the `/recall`
filter chips and the `/stats` hub. Group labels are translated in all six
interface languages (`ko·en·ja·zh·es·de`).

**Building & Construction (`construction` / `건축자재·설비`)** is the axis this
site specialises in. A record lands there when the authority publishes it as a
construction product (EU Safety Gate and UK OPSS `construction-products`, EU
`Lifts`, Canada `Building materials and supplies`, guardrails), when the notice
names a building system (boilers, furnaces, water heaters, heat pumps, ceiling
and ventilation fans, range hoods; smoke/CO/fire alarms and sprinklers;
electrical panels, load centres, circuit breakers, GFCI outlets, floor boxes;
insulation, cladding, façade membrane, cavity barriers, gypsum/drywall, plywood,
roofing, skylights, fire doors/doorsets, window-opening devices and hinges,
guardrails and handrails; plumbing, rainwater harvesting, sump pumps; lifts,
ladders, scaffolding, drywall lifts), even when a broad filing category says
"Household items" or "Appliances". Keywords name the building forms only
(insulation material, not "insufficient insulation"; vinyl siding, not a brew
company), and a ladder that comes with a bunk bed or a pool, or a pool heat pump,
is skipped (`skipIf`). The same rule set backs the bilingual search tags
`building-materials`, `electrical-panel`, `fire-safety`, `sprinkler`,
`insulation`, `cladding`, `gypsum-board`, `boiler`, `plumbing`.

| Source | Adapter | Request | Notes |
|---|---|---|---|
| EU Safety Gate | `adapters/euSafetyGate.ts` | weekly XML export, `dateFrom`/`dateTo` (max 1 month) | the only source with model number + GTIN + photos together |
| US CPSC | `adapters/cpsc.ts` | `RestWebServices/Recall?format=json&RecallDateStart&RecallDateEnd` | `Products[].Model` is empty on all records, so the model comes from the prose (`modelFromText: true`, ~23% recovered) |
| US NHTSA | `adapters/nhtsa.ts` | `api.nhtsa.gov/recalls?max=100&offset=N` (newest first; V vehicles, T tires, E equipment, C child seats) | API has no date filter and caps `max` at 100, so pages stop at the window edge |
| Canada 보건부 | `adapters/canadaRecalls.ts` | `HCRSAMOpenData.json` (open.canada.ca, ~34,500 records, one 16 MB request) | filters on `Last updated` (the dataset has no original publication date), skips `Archived=1` |
| UK OPSS | `adapters/ukOpss.ts` | `api/search.json?filter_content_store_document_type=product_safety_alert_report_recall` + one `api/content{link}` per notice in the window | structured metadata + HTML body (hazard, corrective action, product table) |
| Korea 제품안전정보센터 | `adapters/safetykorea.ts` | the board's own POST filter (`selectedOption=6` + 공표일 range), 1 page | robots.txt allows `/`; one request per run |
| Korea 국토교통부 자동차리콜센터 | `adapters/carKorea.ts` | POST `/ri/stat/list.do` (신문공고일자 filter, 5 rows/page) + POST `/ri/stat/detail.do` per row | detail view is POST-only (GET 405), so the citation is the register and the recall id sits in provenance |
| openFDA | `adapters/openfda.ts` | `api.fda.gov/device/recall.json` + `food/enforcement.json`, 100 newest each | `api.open.fda.gov` stopped resolving (NXDOMAIN) — the live host is `api.fda.gov`; keyless 1,000 calls/day, two calls per run |

Search tags: `src/data/recallTags.ts` derives the tag set of every record on
render — brand, product and model names, model years (vehicle notices), recall
and campaign numbers, product group, published category, hazard words and a
bilingual defect-keyword lexicon (fire/화재, battery/배터리, brake/제동장치, …, plus
the five cross-border chemicals lead/납, nickel/니켈, formaldehyde/폼알데하이드,
PFAS, chromium/크로뮴). The same tags feed the chips on `/recall/{id}`,
`<meta name="keywords">`, `NewsArticle.keywords`, the SSR tag list, the `/recall`
search box (`q=`) and the `keyword=` filter chips. The EU Safety Gate
`product.onlineTraders` values are normalised into cross-border platform tags
(Amazon, AliExpress, eBay, Shein, Temu, Wish … — `src/data/directBuy.ts`) and
shown as platform chips in the same tag row.

**Korean detail pages** — `/recall/{recallId}` is `index, follow` and in
`sitemap.xml` only when the alert has a Korean body: a Korean registry source
(`kr_safetykorea`, `kr_car`, `sourceLanguage: 'ko'`) or a stored
`translations.ko` (`recallHasKoreanBody` in `server/recallSeo.ts`). A
foreign-registry alert with no Korean translation would only repeat its English
text under the Korean URL, so that page stays readable (HTTP 200) but is
`noindex, follow`, its canonical is `/en/recall/{recallId}`, its hreflang graph
lists only `en` + x-default (same on the English page), and the sitemap lists
the alert once, in English. Brand/model hubs are unchanged (≥ 3 alerts, ko/en).

Pipeline: fetch → normalize (`normalize.ts`, Mod-10 GTIN check, model hygiene) →
match to the catalogue (`match.ts`) → upsert `recalls/{recallId}` (`store.ts`) →
patch `products/{id}.recalls[]` → warm ja/zh/es/de translations (`translate.ts`,
20 new records/day cap in `ingest_state/translation_budget`).

**Join accuracy** — GTIN identical `matched 0.95` · model + brand `matched 0.90` ·
model only `probable 0.80` (shown on the product page with a *verify* label) ·
brand only `unmatched 0.50` · otherwise the source index page only.

```bash
npm run test:ingest                              # assertions on trimmed real fixtures
npm run ingest:dry -- all 7 3 1                  # live fetch + normalize, writes nothing
npm run ingest:dry -- eu_safety_gate 7 3 1       # one source (source days limit sample)
npm run ingest:dry -- construction 30 5 0        # building & construction sweep, counts only
npx tsx scripts/ingest-dry-run.ts directbuy 1 3 1 # 소비자24 direct-buy board (pages limit sample)
```

### Cross-border shopping hazards (`directbuy` / `/direct-buy`)

A second, separate ingest: Korea’s 소비자24 “해외직구 실태조사 및 점검 결과” board
(`www.consumer.go.kr/user/bbs/consumer/461/1078`, server-rendered HTML — list
page + one detail page per post; the detail page’s table has 구분 · 기관명 ·
품목(제품) · 제품사진 · 제품정보 · 안전성조사 결과 · 유통 플랫폼). One table row =
one `direct_buy/{id}` document (`c24-{bbsId}-{hash8}`, idempotent content-hash
upsert). The board post number (번호) is the cursor: only posts newer than
`ingest_state/directbuy.cursor` are read (`pages=N` scans N list pages, 10 posts
each; `all=1` ignores the cursor). Each run also reads the Seoul economy newsroom
RSS (`news.seoul.go.kr/economy/feed`) and records any new product-safety
inspection notice in the report and state.

The `/direct-buy` hub itself is **derived at render time** (`src/data/directBuy.ts`)
from two places — the 소비자24 rows above AND the existing `recalls` notices
whose `product.onlineTraders` names a marketplace and whose text names a
chemical substance (EU Safety Gate). The table columns: 플랫폼 · 품목 · 검출 물질 ·
기준치 대비 배수 (배수 → `164.2배 수준`; otherwise `원문: 카드뮴 88.325%` /
`원문 수치: up to 81.3% by weight`; no number → `원문 확인`) · 발표 기관 · 발표일 ·
공식 원문 링크. JSON-LD is `Dataset` + `ItemList` + a short `FAQPage`.

**URL budget**: no per-inspection detail pages. Only `/direct-buy` and `/en/direct-buy`
plus the fixed hubs that carry ≥ 3 rows are listed in `sitemap.xml`:
`/direct-buy/platform/{aliexpress,temu,shein}`, `/direct-buy/substance/{cadmium,lead,phthalate,formaldehyde,nickel}`,
`/direct-buy/category/jewelry` — at most 10 suffixes × 2 languages = **20 URLs**.
Every filter query (`?platform=temu&substance=cadmium&page=2`) canonicalises to
`/direct-buy`. Other hub-like keys return 404; a hub below 3 rows renders but is
`noindex, follow` and stays out of the sitemap.

The JSON API `GET /api/direct-buy?platform=&substance=&category=&q=&page=&limit=&lang=`
(or `hubKind=platform&hubKey=temu`) answers the hydrated view with the same
filter, facets and rows. It returns `counts: {all, english, korean}` and
`englishOnly`, and its facets/hubs follow the current language scope.

**Language separation (en, plus the ja/zh/es/de English fallback)** — the Korean
page lists every record. An English-language page lists the English-origin
records (EU Safety Gate) by default (`englishOnly` defaults to true; `?englishOnly=0`
or the “Include Korean agency records” toggle includes the 소비자24 rows). English-origin
rows are ordered first; a Korean agency row is then shown with an English item
name (`반지 → Ring`, `방향제 → Air freshener`; unknown words fall back to the
English product group), a “Korean official record” badge and the original
Korean product name inside a collapsed `<details>` line — and out of the
JSON-LD `ItemList` names. Every UI string on those pages is English; the scope
toggle and count line (`N shown of M · A results in total: E from
English-language sources and K Korean agency records (Consumer24)`) make the
total unambiguous. Query filters (`?englishOnly=0&platform=shein`) still
canonicalise to the clean hub path.

### Building & Construction sweep (`source=construction`)

The daily window only carries the last two weeks, so the construction axis has
its own backfill sweep over the four registries that publish building products.
Every hit is still passed through `recallGroupOf` and only `construction`
records are kept:

| Registry | Sweep request | Lookback |
|---|---|---|
| US CPSC | `ProductName=` for 31 building terms (boiler, furnace, water heater, heat pump, ceiling fan, smoke/CO/fire alarm, sprinkler, electrical panel, circuit breaker, gfci, ladder, window opening …), one paced request each | `RecallDateStart=2000-01-01` (the register goes back to 1977) |
| EU Safety Gate | the weekly XML export walked back 24 consecutive ≤30-day windows | 24 months (measured ~40 building alerts) |
| Health Canada | the same `HCRSAMOpenData.json`, no date filter — all active records are classified | every active building record (active data reaches 2018) |
| UK OPSS | `api/search.json?filter_product_category=construction-products` + one detail call per notice | the whole OPSS construction category (~15 notices) |

CPSC answers a burst with a one-element error record (`RecallID: 0`); the sweep
paces requests (700 ms), retries a failed term once and reports it instead of
aborting. The sweep writes its counters to `ingest_state/{source}_construction`
so the daily window's `ingest_state/{source}` is untouched. Run it once after a
deploy (and occasionally later): `POST /internal/ingest?source=construction`
(or the Cloud Shell one-liner in `cloudbuild.yaml` notes). It is not part of
the 05:00 daily `source=all` run.

Endpoints (Cloud Scheduler → `POST /internal/ingest?source=all`):

| Route | Purpose |
|---|---|
| `POST /internal/ingest?source=eu_safety_gate\|cpsc\|nhtsa\|canada\|opss\|safetykorea\|car\|fda\|all\|construction` | run the pipeline; `&dryRun=1&days=7&limit=20` for a verification run; `source=construction` runs the Building & Construction sweep |
| `POST /internal/ingest?source=directbuy` | 소비자24 해외직구 실태조사 + Seoul RSS notice check; `&dryRun=1&pages=1&limit=10` for a verification run (`&all=1` ignores the stored cursor) |
| `GET /internal/ingest/status` | per-source `ingest_state`, counts by match state, three newest records, and the `direct_buy` count/state |

Both are protected with `INGEST_SECRET` (`x-ingest-secret` header) or a Google OIDC
ID token whose e-mail is in `INGEST_OIDC_EMAILS`; with neither configured they
answer 503 instead of running. `/robots.txt` disallows `/internal/`.

Firestore collections: `recalls/{recallId}` (idempotent upsert, content-hash
skip), `direct_buy/{id}` (소비자24 inspection rows, same upsert pattern — kept
out of `recalls` so the recall hub/stats/sitemap stay untouched),
`ingest_state/{source}` (including `ingest_state/directbuy`),
`ingest_state/translation_budget`, and three recall fields on `products/{id}`
(`recalls`, `recallCount`, `lastRecallSyncAt`, written with a field mask so
nothing else on the dossier is touched). No `firestore.rules` change is needed —
the browser never reads `recalls` or `direct_buy`.

## Local development

```bash
npm install
npm run dev        # Express + Vite middleware on :3000
npm run lint       # tsc --noEmit
npm run build      # vite build + bundles server.ts to dist/server.cjs
npm start          # production server (serves dist/)

# verification
bash scripts/smoke-local.sh                                  # routes, assets, APIs, bundle strings
GEMINI_API_KEY=local-test-key npx tsx scripts/check-osint.ts  # missing-model desk rules
```

Environment (AI Studio injects these):

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | AI extraction, Q&A, translation drafts, missing-model lookup; the same key (never exposed) derives the HMAC that signs a lookup preview for registration, so no additional secret is needed |
| `CANONICAL_BASE_URL` | Canonical origin override (default `https://portal.82shops.com`). `*.run.app` values are ignored on purpose |
| `AI_DAILY_IP_LIMIT` / `AI_DAILY_GLOBAL_LIMIT` | Daily AI caps (default 30 / 600 per instance) |
| `DISABLE_SEED_BOOTSTRAP` | `true` to skip the first-boot Firestore seed |
| `INGEST_SECRET` | shared secret for `/internal/ingest` (`x-ingest-secret` header). Unset = pipeline disabled |
| `INGEST_OIDC_EMAILS` | comma-separated service-account e-mails whose OIDC token may call `/internal/ingest` (Cloud Scheduler) |

## Data model

`products/{id}` — one dossier (see `firestore.rules` for the exact field allow-list
and validation). Seed records use `contributorId: "seed-curator"`; `firestore.rules`
blocks any browser client from creating, editing or deleting those reserved IDs, and
the client ignores a Firestore document squatting on a seed ID.

`reports/{id}` — public error reports. `claims/{id}` — manufacturer ownership claims
(PII readable only by the claimant and administrators).

Administrators: `sockopower@gmail.com`, `slynderk@gmail.com`, or a document in
`admins/{uid}`.

## Deployment notes

- Cloud Run writes the seed dossiers into `products` on first boot using its
  service-account token, only for documents that do not exist yet.
- Firestore public reads from the server use the web API key against
  `firestore.rules`, so nothing here needs a service-account secret in the repo.
- `firebase-applet-config.json` holds the Firebase **web** API key, which is public
  by design; restrict it by HTTP referrer (`portal.82shops.com`) and API in the
  Google Cloud console.

## Licence

Code: see repository owner. Product metadata, our own summaries and translation
drafts: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
Manufacturer manuals, trademarks and product designs remain with their owners and
are linked, never copied. Corrections and takedown requests:
`sockopower@gmail.com` (see `/rights`).
