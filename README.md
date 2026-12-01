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
| Open data | `/api/products`, `/api/products/:id`, `/api/gtin/:gtin`, `/api/products/schema` |
| Governance | `/rights` copyright & takedown process, `/privacy`, `/terms`, admin console at `/admin` for reports and ownership claims |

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
