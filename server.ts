import express from "express";
import path from "path";
import fs from "fs";
import compression from "compression";
import { createHash } from "crypto";
import { timingSafeEqual } from "crypto";
import { createServer as createViteServer, type ViteDevServer } from "vite";
import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";
import { SEED_PRODUCT_IDS, SEED_PRODUCTS } from "./src/data/seedProducts";
import { LICENCE_SCOPE_EN, LICENCE_SCOPE_KO, LICENCE_URL, SITE_NAME } from "./src/data/siteConfig";
import {
  createCommunityProduct,
  ensureSeedProducts,
  fetchPublicProducts,
  productIdExists,
  resolveCatalog,
  resolveProduct,
  resolveProductByGtin,
  syncSeedImages,
} from "./server/firestore";
import {
  buildRobots,
  buildSitemap,
  injectIntoTemplate,
  isMod10ValidGtin,
  productPageMeta,
  renderNotFoundPage,
  viewPageMeta,
  type PageMeta,
} from "./server/seo";
import {
  CACHE_TTL,
  cacheGet,
  cacheKey,
  cacheSet,
  cacheStats,
  newRequestId,
  publicAiError,
  takeAiQuota,
} from "./server/aiGuard";
import type { AiTranslationLanguage, ProductDossier, UILanguage } from "./src/types";
import {
  AI_TRANSLATION_LANGUAGES,
  LANGUAGE_META,
  UI_LANGUAGES,
  isAiTranslationLanguage,
  isUILanguage,
} from "./src/i18n/languages";
import {
  getStoredTranslation,
  saveTranslation,
  translationCacheStats,
  translationPrompt,
  translationSourceHash,
} from "./server/translations";
import {
  applyEnrichment,
  enrichLookupLinks,
  isGroundingRedirect,
  probeUrl,
} from "./server/linkEnrich";
import {
  LOOKUP_RESPONSE_SCHEMA,
  LOOKUP_SYSTEM_INSTRUCTION,
  buildRecordFromDraft,
  buildResearchPrompt,
  cleanText as cleanOsintText,
  dossierIdFor,
  draftIsRegisterable,
  idSuffix,
  isPublicHttpUrl,
  normalizeLookupDraft,
  signDraftToken,
  verifyDraftToken,
} from "./server/osint";
import { runIngest } from "./server/ingest/run";
import { repairRecallModels } from "./server/ingest/repair";
import { modelTokens } from "./server/ingest/normalize";
import {
  getRecallDocument,
  invalidateRecallCache,
  listAllRecallDocuments,
  probeStore,
  readIngestState,
} from "./server/ingest/store";
import { serviceToken } from "./server/ingest/fsRest";
import { RECALL_SOURCES, type RecallSourceId } from "./server/ingest/types";
import type { IngestSourceArg } from "./server/ingest/run";
import { computeRecallStats } from "./server/recallStats";
import { runRecallCheck } from "./server/recallCheck";
import { checkPageMeta, statsPageMeta } from "./server/recallP1Seo";
import { repairContributorNames } from "./server/ingest/repairContributors";
import {
  RECALL_PAGE_SIZE,
  filterRecallRecords,
  localizedRecall,
  recallFacets,
  recallHubMeta,
  recallIndexMeta,
  recallPageMeta,
  recallSitemapEntries,
  slugKey,
} from "./server/recallSeo";
import { directBuyHubMeta, directBuyIndexMeta } from "./server/directBuySeo";
import {
  DIRECT_BUY_PAGE_SIZE,
  directBuyCounts,
  directBuyFacets,
  directBuyHubMatches,
  directBuyIndexedHubs,
  directBuySitemapEntries,
  filterDirectBuyRows,
  isDirectBuyHubKey,
  loadDirectBuyData,
  orderDirectBuyRows,
  resolveEnglishOnly,
} from "./server/directBuyData";
import { runDirectBuyIngest } from "./server/ingest/runDirectBuy";
import {
  listAllDirectBuyDocuments,
  probeDirectBuyStore,
  readDirectBuyState,
} from "./server/ingest/directBuyStore";

/**
 * Canonical origin for every self-referential URL (sitemap, canonical tags,
 * hreflang, share links, GS1 redirects).
 *
 * `CANONICAL_BASE_URL` wins when set. The AI Studio injected `APP_URL` is
 * deliberately ignored when it points at a *.run.app host, because that is how
 * the whole sitemap previously leaked onto the Cloud Run service URL.
 */
const DEFAULT_ORIGIN = "https://portal.82shops.com";

function normalizeOrigin(raw: string | undefined): string | null {
  if (!raw || raw === "MY_APP_URL" || raw === "MY_CANONICAL_URL") return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    const host = parsed.hostname.toLowerCase();
    if (host.endsWith(".run.app")) return null;
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return null;
  }
}

const CANONICAL_ORIGIN =
  normalizeOrigin(process.env.CANONICAL_BASE_URL) ||
  normalizeOrigin(process.env.PUBLIC_SITE_URL) ||
  DEFAULT_ORIGIN;

/**
 * Origin used for crawl files. It is the canonical public domain in every case
 * except local development, so a robots.txt or sitemap served from a preview
 * host can never advertise that preview host.
 */
function seoBaseUrl(req: express.Request): string {
  const forwardedHost = (req.get("x-forwarded-host") || "").split(",")[0].trim().toLowerCase();
  const host = (forwardedHost || req.get("host") || "").trim().toLowerCase();
  if (host.startsWith("localhost") || host.startsWith("127.0.0.1")) {
    return `http://${host}`;
  }
  return CANONICAL_ORIGIN;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error("GEMINI_API_KEY_NOT_CONFIGURED");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function isSafePublicHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return false;
    }
    if (parsed.username || parsed.password) {
      return false;
    }
    if (parsed.port && parsed.port !== "80" && parsed.port !== "443") {
      return false;
    }
    const hostname = parsed.hostname.toLowerCase();
    const unbracketed = hostname.startsWith("[") && hostname.endsWith("]")
      ? hostname.slice(1, -1)
      : hostname;

    if (
      !unbracketed ||
      unbracketed === "localhost" ||
      unbracketed === "0.0.0.0" ||
      unbracketed === "::" ||
      unbracketed === "::1" ||
      unbracketed.endsWith(".local") ||
      unbracketed.endsWith(".internal") ||
      unbracketed === "metadata.google.internal"
    ) {
      return false;
    }

    // Block IPv6 private, link-local, unique-local, and IPv4-mapped ranges
    if (unbracketed.includes(":")) {
      if (
        unbracketed.startsWith("fe80:") ||
        unbracketed.startsWith("fc") ||
        unbracketed.startsWith("fd") ||
        unbracketed.startsWith("::ffff:")
      ) {
        return false;
      }
      return false;
    }

    // Block private, loopback, CGNAT, link-local, multicast, and reserved IPv4 ranges
    const ipv4Match = unbracketed.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4Match) {
      const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
      if (
        a === 0 ||
        a === 10 ||
        a === 127 ||
        (a === 100 && b >= 64 && b <= 127) ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 0) ||
        (a === 192 && b === 168) ||
        (a === 198 && (b === 18 || b === 19)) ||
        a >= 224
      ) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

// Sliding-window per-IP rate limiter for server-side Gemini endpoints
const AI_RATE_LIMIT_WINDOW_MS = 60_000;
const AI_RATE_LIMIT_MAX_REQUESTS = 25;
const aiRateLimitMap = new Map<string, number[]>();

function clientIpOf(req: express.Request): string {
  return req.ip || req.socket.remoteAddress || "unknown";
}

function aiRateLimiter(req: express.Request, res: express.Response, next: express.NextFunction) {
  const clientIp = clientIpOf(req);
  const now = Date.now();
  const cutoff = now - AI_RATE_LIMIT_WINDOW_MS;

  if (aiRateLimitMap.size > 5000) {
    for (const [key, timestamps] of aiRateLimitMap.entries()) {
      const recent = timestamps.filter((t) => t > cutoff);
      if (recent.length === 0) aiRateLimitMap.delete(key);
      else aiRateLimitMap.set(key, recent);
    }
  }

  const recentHits = (aiRateLimitMap.get(clientIp) || []).filter((t) => t > cutoff);
  if (recentHits.length >= AI_RATE_LIMIT_MAX_REQUESTS) {
    res.setHeader("Retry-After", "60");
    res.status(429).json({
      error: "RATE_LIMITED",
      message:
        "AI 요청이 너무 잦습니다. 1분 후 다시 시도해 주세요. 등록된 사양과 원문 링크는 그대로 열람할 수 있습니다.",
      messageEn:
        "Too many AI requests from this address. Please wait a minute. Dossiers and source links stay fully readable.",
    });
    return;
  }

  recentHits.push(now);
  aiRateLimitMap.set(clientIp, recentHits);
  next();
}

/** Daily per-IP + global cap so an anonymous AI endpoint cannot run up the bill. */
function aiDailyQuota(req: express.Request, res: express.Response, next: express.NextFunction) {
  const quota = takeAiQuota(clientIpOf(req));
  if (!quota.allowed) {
    res.setHeader("Retry-After", "3600");
    res.status(429).json({
      error: quota.scope === "global" ? "AI_GLOBAL_DAILY_LIMIT" : "AI_DAILY_LIMIT",
      message:
        quota.scope === "global"
          ? "오늘 이 서비스의 AI 처리 한도에 도달했습니다. 도감·사양·원문 링크 열람과 QR 공유는 계속 무료로 이용하실 수 있습니다."
          : `AI 기능은 IP당 하루 ${quota.limit}회까지 무료로 제공됩니다. 내일 다시 이용해 주세요.`,
      messageEn:
        quota.scope === "global"
          ? "The public AI processing budget for today is spent. Reading dossiers, specs and source links remains free."
          : `AI features are free up to ${quota.limit} calls per IP per day. Please try again tomorrow.`,
      scope: quota.scope,
    });
    return;
  }
  next();
}

/**
 * Protection for `/internal/*` (the ingest pipeline).
 *
 * Fail closed: with neither `INGEST_SECRET` nor `INGEST_OIDC_EMAILS` set the
 * route answers 503, so a deployment that never configured the pipeline cannot
 * be walked into by a stranger. Two accepted proofs:
 *   - `x-ingest-secret: <INGEST_SECRET>` (constant-time compare), used by an
 *     operator with curl or by Cloud Scheduler targeting a header;
 *   - `Authorization: Bearer <Google OIDC ID token>` whose verified e-mail is in
 *     `INGEST_OIDC_EMAILS`, which is what Cloud Scheduler sends.
 */
function safeEqual(a: string, b: string): boolean {
  const left = createHash("sha256").update(a).digest();
  const right = createHash("sha256").update(b).digest();
  return left.length === right.length && timingSafeEqual(left, right);
}

async function verifyGoogleIdToken(token: string): Promise<{ email?: string } | null> {
  try {
    const res = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(token)}`,
      { signal: AbortSignal.timeout(5_000) }
    );
    if (!res.ok) return null;
    const body = (await res.json()) as { email?: string; email_verified?: string; exp?: string };
    if (body.email_verified !== "true" || !body.email) return null;
    const exp = Number(body.exp || 0);
    if (!exp || exp * 1000 < Date.now()) return null;
    return { email: body.email };
  } catch {
    return null;
  }
}

async function internalAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const secret = process.env.INGEST_SECRET || "";
  const allowlist = (process.env.INGEST_OIDC_EMAILS || "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);

  if (!secret && allowlist.length === 0) {
    res.status(503).json({
      error: "INGEST_DISABLED",
      message: "수집 파이프라인이 설정되지 않았습니다 (INGEST_SECRET 또는 INGEST_OIDC_EMAILS 필요).",
    });
    return;
  }

  const headerSecret = req.get("x-ingest-secret") || "";
  if (secret && headerSecret && safeEqual(headerSecret, secret)) {
    next();
    return;
  }

  const authorization = req.get("authorization") || "";
  const bearer = authorization.toLowerCase().startsWith("bearer ")
    ? authorization.slice(7).trim()
    : "";
  if (bearer && allowlist.length) {
    const info = await verifyGoogleIdToken(bearer);
    if (info?.email && allowlist.includes(info.email.toLowerCase())) {
      next();
      return;
    }
  }

  res.status(401).json({ error: "UNAUTHORIZED", message: "수집 엔드포인트는 인증이 필요합니다." });
}

const VIEW_PATHS = new Set([
  "submit",
  "compare",
  "methodology",
  "knowledge",
  "privacy",
  "terms",
  "rights",
  "admin",
]);

type MatchedRoute =
  | { kind: "product"; id: string; lang: UILanguage }
  | { kind: "view"; view: string; lang: UILanguage }
  | { kind: "gtin"; gtin: string; lang: UILanguage }
  | { kind: "recallIndex"; lang: UILanguage }
  | { kind: "recallDetail"; id: string; lang: UILanguage }
  | { kind: "recallHub"; hub: "brand" | "model"; key: string; lang: UILanguage }
  | { kind: "directBuyIndex"; lang: UILanguage }
  | { kind: "directBuyHub"; hub: "platform" | "substance" | "category"; key: string; lang: UILanguage }
  | { kind: "stats"; lang: UILanguage }
  | { kind: "check"; lang: UILanguage }
  | null;

function languageOf(pathname: string, search: string): UILanguage {
  const segments = pathname.split("/").filter(Boolean);
  const first = segments[0]?.toLowerCase();
  const fromPath = first && isUILanguage(first) ? (first as UILanguage) : null;
  const param = new URLSearchParams(search || "").get("lang")?.toLowerCase().split("-")[0];
  if (isUILanguage(param)) return param;
  return fromPath || "ko";
}

/** Language prefixes that are stripped from the path: ko, en, ja, zh, es, de. */
function stripLanguage(segments: string[]): string[] {
  const first = segments[0]?.toLowerCase();
  return first && isUILanguage(first) ? segments.slice(1) : segments;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function matchRoute(pathname: string, search: string): MatchedRoute {
  const lang = languageOf(pathname, search);
  const segments = stripLanguage(pathname.split("/").filter(Boolean).map(safeDecode));

  if (segments.length === 0) return { kind: "view", view: "catalog", lang };
  if (segments[0] === "p" && segments[1]) return { kind: "product", id: segments[1], lang };
  if (segments[0] === "01" && segments[1]) return { kind: "gtin", gtin: segments[1], lang };
  if (segments[0] === "recall") {
    if (!segments[1]) return { kind: "recallIndex", lang };
    if ((segments[1] === "brand" || segments[1] === "model") && segments[2]) {
      return { kind: "recallHub", hub: segments[1], key: segments[2], lang };
    }
    return { kind: "recallDetail", id: segments[1], lang };
  }
  // Cross-border shopping hazards: /direct-buy and its fixed hub families.
  if (segments[0] === "direct-buy") {
    if (!segments[1]) return { kind: "directBuyIndex", lang };
    if (
      (segments[1] === "platform" || segments[1] === "substance" || segments[1] === "category") &&
      segments[2] &&
      isDirectBuyHubKey(segments[1], segments[2])
    ) {
      return { kind: "directBuyHub", hub: segments[1], key: segments[2], lang };
    }
    return null;
  }
  // The two P1 pages of the recall family. They are matched before the generic
  // static views so their server renderer (numbers, tool result) is the one that
  // answers, not the generic page copy.
  if (segments.length === 1 && segments[0] === "stats") return { kind: "stats", lang };
  if (segments.length === 1 && segments[0] === "check") return { kind: "check", lang };
  if (segments.length === 1 && VIEW_PATHS.has(segments[0])) {
    return { kind: "view", view: segments[0], lang };
  }
  return null;
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  const isProduction = process.env.NODE_ENV === "production";

  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  // Baseline security headers (iframe-compatible for preview environments)
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("X-DNS-Prefetch-Control", "off");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    next();
  });

  app.use(compression());
  app.use(express.json({ limit: "6mb" }));

  // ---------------------------------------------------------------------------
  // 1. Crawl files — dynamic, always on the canonical domain
  // ---------------------------------------------------------------------------
  app.get("/robots.txt", (_req, res) => {
    res.header("Content-Type", "text/plain; charset=utf-8");
    res.header("Cache-Control", "public, max-age=600");
    res.send(buildRobots(seoBaseUrl(_req)));
  });

  // IndexNow key file. Bing and the other IndexNow engines fetch this address to
  // prove the site's operator asked for the submission; the same key is live on
  // gateway.82shops.com and sockopower.com, and every URL submitted from here
  // carries it. Served by an explicit route (not only the static copy) so the
  // content type and the byte-for-byte key string are guaranteed.
  const INDEXNOW_KEY = (process.env.INDEXNOW_KEY || "c12cfb809ee44140a0da3bc5a912a1da").trim();
  app.get(`/${INDEXNOW_KEY}.txt`, (_req, res) => {
    res.header("Content-Type", "text/plain; charset=utf-8");
    res.header("Cache-Control", "public, max-age=86400");
    res.send(INDEXNOW_KEY);
  });

  app.get("/sitemap.xml", async (req, res) => {
    const catalog = await resolveCatalog();
    // Recall pages are part of the crawl surface only when records exist, so a
    // datastore outage cannot publish thousands of 404 URLs.
    const token = await serviceToken();
    const recalls = token ? (await listAllRecallDocuments(token)).map((row) => row.record) : [];
    // Direct-buy hub: the hub pair + fixed hubs carrying ≥3 rows (≤20 URLs).
    const directBuyRows = token ? (await loadDirectBuyData()).rows : [];
    res.header("Content-Type", "application/xml; charset=utf-8");
    res.header("Cache-Control", "public, max-age=600");
    res.send(
      buildSitemap(catalog, CANONICAL_ORIGIN, {
        baseUrl: seoBaseUrl(req),
        recallEntries: recalls.length ? recallSitemapEntries(recalls) : [],
        directBuyEntries: directBuyRows.length ? directBuySitemapEntries(directBuyRows) : [],
      })
    );
  });

  // Internal AI Studio export documents were published by mistake; answer 410 for
  // any stale copy still present in an older build so the file cannot be served.
  app.get("/assets/aistudio/*", (_req, res) => {
    res.status(410);
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    res.send("Gone: this internal document is not published on this site.");
  });

  // ---------------------------------------------------------------------------
  // 2. Public JSON API (record-level, so the open-data promise is real)
  // ---------------------------------------------------------------------------
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      platform: SITE_NAME,
      canonicalOrigin: CANONICAL_ORIGIN,
      seedDossiers: SEED_PRODUCTS.length,
      languages: UI_LANGUAGES,
      aiLanguages: AI_TRANSLATION_LANGUAGES,
      aiCache: cacheStats(),
      translationCache: translationCacheStats(),
    });
  });

  // ---------------------------------------------------------------------------
  // 2b. Image relay for official manufacturer photos
  // ---------------------------------------------------------------------------
  // A verified official image URL is stored on the dossier, but the reader's
  // browser is not sent to the manufacturer's server: many of them refuse a
  // request that did not come from their own page. This relay fetches the image
  // itself, under the same guard as the lookup (public host, image content type,
  // capped size) and serves it with a long cache lifetime.
  const imageRelayHits = new Map<string, number[]>();
  const IMAGE_RELAY_WINDOW_MS = 60_000;
  const IMAGE_RELAY_MAX = 120;
  const IMAGE_RELAY_MAX_BYTES = 5_000_000;

  app.get("/api/img", async (req, res) => {
    const ip = clientIpOf(req);
    const now = Date.now();
    const recent = (imageRelayHits.get(ip) || []).filter((t) => t > now - IMAGE_RELAY_WINDOW_MS);
    if (recent.length >= IMAGE_RELAY_MAX) {
      res.status(429).type("text/plain").send("Too many image requests.");
      return;
    }
    recent.push(now);
    imageRelayHits.set(ip, recent);
    if (imageRelayHits.size > 4000) imageRelayHits.clear();

    const target = typeof req.query.u === "string" ? req.query.u.trim() : "";
    if (!target || !isSafePublicHttpUrl(target) || !target.startsWith("https://")) {
      res.status(400).type("text/plain").send("A public https image URL is required.");
      return;
    }

    try {
      const upstream = await fetch(target, {
        redirect: "follow",
        signal: AbortSignal.timeout(10_000),
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
          Accept: "image/avif,image/webp,image/png,image/jpeg,*/*",
        },
      });
      const contentType = (upstream.headers.get("content-type") || "").toLowerCase();
      const declaredLength = Number(upstream.headers.get("content-length") || 0);
      if (!upstream.ok || !contentType.startsWith("image/") || contentType.includes("svg")) {
        if (upstream.body) await upstream.body.cancel().catch(() => undefined);
        res.status(502).type("text/plain").send("The source did not answer with an image.");
        return;
      }
      if (declaredLength > IMAGE_RELAY_MAX_BYTES) {
        if (upstream.body) await upstream.body.cancel().catch(() => undefined);
        res.status(502).type("text/plain").send("The source image is too large to relay.");
        return;
      }
      const buffer = Buffer.from(await upstream.arrayBuffer());
      if (buffer.byteLength === 0 || buffer.byteLength > IMAGE_RELAY_MAX_BYTES) {
        res.status(502).type("text/plain").send("The source image is empty or too large.");
        return;
      }
      res.setHeader("Content-Type", contentType);
      res.setHeader("Cache-Control", "public, max-age=86400, stale-while-revalidate=604800");
      res.setHeader("X-Robots-Tag", "noindex");
      res.send(buffer);
    } catch {
      res.status(502).type("text/plain").send("The source image could not be fetched.");
    }
  });

  app.get("/api/products/schema", async (_req, res) => {
    // The catalogue is seeds + community records, so the count and the id list are
    // read from the same place the pages are rendered from (was 23 against 27
    // live dossiers: the four records added later were missing from this answer).
    const catalog = await resolveCatalog();
    res.setHeader("Cache-Control", "public, max-age=600");
    res.json({
      schemaVersion: "2.1",
      license: `Metadata, summaries and translation drafts: CC BY-SA 4.0 (${LICENCE_URL}). Original manuals remain the property of their respective manufacturers and are linked, never copied.`,
      licenseScopeKo: LICENCE_SCOPE_KO,
      licenseScopeEn: LICENCE_SCOPE_EN,
      commercialUse: "No advertising, no checkout, no paid placement; free to read without an account.",
      pilotProductCount: catalog.length,
      productIds: catalog.map((product) => product.id),
      recoveryProductCount: catalog.length,
      recallCount: catalog.reduce((total, product) => total + (product.recalls?.length || 0), 0),
      languages: UI_LANGUAGES,
      aiTranslationLanguages: AI_TRANSLATION_LANGUAGES,
      endpoints: {
        productList: "/api/products",
        product: "/api/products/{id}",
        translate: "/api/products/translate",
        lookup: "/api/products/lookup",
        register: "/api/products/register",
        gtin: "/api/gtin/{gtin}",
        recallList: "/api/recalls",
        recall: "/api/recalls/{recallId}",
        recallPages: "/recall · /recall/{recallId} · /recall/brand/{brand} · /recall/model/{model}",
        recallFilters: "q, source, group, keyword, risk, category, country, year, brand, model, gtin",
        sitemap: "/sitemap.xml",
      },
      generatedAt: new Date().toISOString(),
    });
  });

  // Public, paginated dossier list (seeds first, then community records)
  app.get("/api/products", async (req, res) => {
    const catalog = await resolveCatalog();
    const limitRaw = Number(req.query.limit);
    const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 200) : 200;
    const offset = Math.max(0, Number(req.query.offset) || 0);
    const page = catalog.slice(offset, offset + limit);
    res.setHeader("Cache-Control", "public, max-age=120");
    res.json({
      schemaVersion: "2.1",
      license: "CC BY-SA 4.0 (metadata & summaries); manuals remain with their manufacturers.",
      total: catalog.length,
      offset,
      limit,
      products: page,
    });
  });

  // Single public dossier record
  app.get("/api/products/:id", async (req, res) => {
    const id = req.params.id;
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) {
      res.status(400).json({ error: "INVALID_ID", message: "Product IDs are 1-128 characters of [A-Za-z0-9_-]." });
      return;
    }
    const product = await resolveProduct(id);
    if (!product) {
      res.status(404).json({
        error: "PRODUCT_NOT_FOUND",
        message: "No dossier is published under this identifier.",
        suggest: "/api/products",
      });
      return;
    }
    res.setHeader("Cache-Control", "public, max-age=120");
    res.json({
      schemaVersion: "2.1",
      license: "CC BY-SA 4.0 (metadata & summaries); manuals remain with their manufacturers.",
      product,
    });
  });

  // GTIN lookup (GS1 Digital Link data entry)
  app.get("/api/gtin/:gtin", async (req, res) => {
    const product = await resolveProductByGtin(req.params.gtin);
    if (!product) {
      res.status(404).json({ error: "GTIN_NOT_FOUND", message: "No dossier matches this GTIN." });
      return;
    }
    res.setHeader("Cache-Control", "public, max-age=300");
    res.json({ schemaVersion: "2.1", gtin: req.params.gtin, product });
  });

  // ---------------------------------------------------------------------------
  // 2c. Recall records (public read of the collect-ed safety data)
  // ---------------------------------------------------------------------------
  // Firestore rules keep `recalls` closed to browsers; this route is the only
  // reader, and it answers with the same normalized record the page renders.
  app.get("/api/recalls", async (req, res) => {
    const token = await serviceToken();
    if (!token) {
      res.setHeader("Cache-Control", "no-store");
      res.status(503).json({
        error: "RECALL_STORE_UNAVAILABLE",
        message: "리콜 저장소를 읽을 수 없습니다. 리콜 페이지는 해당 배포에서만 사용할 수 있습니다.",
      });
      return;
    }
    const limitRaw = Number(req.query.limit);
    const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 200) : RECALL_PAGE_SIZE;
    const offset = Math.max(0, Number(req.query.offset) || (Number(req.query.page) - 1) * limit || 0);
    const filter = {
      q: String(req.query.q || ""),
      source: String(req.query.source || ""),
      brand: String(req.query.brand || ""),
      model: String(req.query.model || ""),
      risk: String(req.query.risk || ""),
      category: String(req.query.category || ""),
      group: String(req.query.group || ""),
      keyword: String(req.query.keyword || ""),
      country: String(req.query.country || ""),
      year: String(req.query.year || ""),
      productId: String(req.query.productId || ""),
      gtin: String(req.query.gtin || ""),
    };
    const rows = await listAllRecallDocuments(token);
    const all = rows.map((row) => row.record);
    const records = filterRecallRecords(all, filter);

    res.setHeader("Cache-Control", "public, max-age=120");
    res.json({
      schemaVersion: "1.1",
      license:
        "Recall facts restated from the publishing authority; original text remains with the source. 82OPEN summaries and translations are CC BY-SA 4.0.",
      total: records.length,
      offset,
      limit,
      hasMore: offset + limit < records.length,
      // Global counts: a facet chip says how many records carry that value in the
      // whole collection, so switching filters never shows a moving target.
      facets: recallFacets(all),
      // The unfiltered figure lets the page say "12 of 177" without a second call.
      grandTotal: all.length,
      recalls: records.slice(offset, offset + limit),
      generatedAt: new Date().toISOString(),
    });
  });

  app.get("/api/recalls/:id", async (req, res) => {
    const token = await serviceToken();
    if (!token) {
      res.status(503).json({ error: "RECALL_STORE_UNAVAILABLE", message: "리콜 저장소를 읽을 수 없습니다." });
      return;
    }
    const record = await getRecallDocument(token, req.params.id);
    if (!record) {
      res.status(404).json({
        error: "RECALL_NOT_FOUND",
        message: "No recall is published under this identifier.",
        suggest: "/api/recalls",
      });
      return;
    }
    res.setHeader("Cache-Control", "public, max-age=300");
    res.json({ schemaVersion: "1.0", recall: record });
  });

  // ---------------------------------------------------------------------------
  // 2c-1b. Statistics hub and product check (P1)
  // ---------------------------------------------------------------------------
  // Both answers are computed from the same records the alert pages render, so a
  // number here can always be walked back to the notices it counts.
  async function loadRecallRecords() {
    const token = await serviceToken();
    if (!token) return null;
    return (await listAllRecallDocuments(token)).map((row) => row.record);
  }

  app.get("/api/stats", async (_req, res) => {
    res.setHeader("Cache-Control", "public, max-age=300");
    const records = await loadRecallRecords();
    if (!records) {
      res.status(503).json({ error: "RECALL_STORE_UNAVAILABLE", message: "리콜 저장소를 읽을 수 없습니다." });
      return;
    }
    res.json({
      schemaVersion: "1.0",
      license:
        "Recall facts restated from the publishing authority; original text remains with the source. 82OPEN counts and summaries are CC BY-SA 4.0.",
      stats: computeRecallStats(records),
    });
  });

  app.get("/api/recall-check", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const query = String(req.query.q || "").slice(0, 120).trim();
    if (query.length < 2) {
      res.status(400).json({
        error: "QUERY_TOO_SHORT",
        message: "모델번호·바코드·브랜드·제품명 중 하나를 두 글자 이상 입력해 주세요.",
      });
      return;
    }
    const langParam = String(req.query.lang || "").toLowerCase().split("-")[0];
    const lang = isUILanguage(langParam) ? (langParam as UILanguage) : "ko";
    const records = await loadRecallRecords();
    if (!records) {
      res.status(503).json({ error: "RECALL_STORE_UNAVAILABLE", message: "리콜 저장소를 읽을 수 없습니다." });
      return;
    }
    res.json({
      schemaVersion: "1.0",
      license:
        "Recall facts restated from the publishing authority. This comparison covers the notices 82OPEN has collected, not each authority's whole database.",
      result: runRecallCheck(records, query, lang),
    });
  });

  // ---------------------------------------------------------------------------
  // 2c-1c. Cross-border shopping hazards (`/direct-buy` API)
  // ---------------------------------------------------------------------------
  // Same derivation as the server-rendered hub: recalls with a marketplace in
  // `onlineTraders` plus the 소비자24 inspection rows. Rows are never stored
  // pre-formatted, so the API and the SSR table cannot disagree.
  // Optional `englishOnly=0|1` query flag: English-language pages default to
  // English-origin records only; the Korean page ignores it.
  function requestedEnglishOnly(value: unknown): boolean | undefined {
    const raw = String(value ?? "").trim().toLowerCase();
    if (["1", "true", "yes"].includes(raw)) return true;
    if (["0", "false", "no"].includes(raw)) return false;
    return undefined;
  }

  app.get("/api/direct-buy", async (req, res) => {
    const { rows, generatedAt } = await loadDirectBuyData();
    const langParam = String(req.query.lang || "ko").toLowerCase().split("-")[0];
    const lang = isUILanguage(langParam) ? (langParam as UILanguage) : "ko";
    const hubKindRaw = String(req.query.hubKind || "").trim();
    const hubKind =
      hubKindRaw === "platform" || hubKindRaw === "substance" || hubKindRaw === "category" ? hubKindRaw : null;
    const hubKey = String(req.query.hubKey || "").trim();
    const hubRows = hubKind && hubKey ? directBuyHubMatches(rows, hubKind, hubKey) : rows;
    const englishOnly = resolveEnglishOnly(lang, requestedEnglishOnly(req.query.englishOnly));
    const filter = {
      platform: String(req.query.platform || ""),
      substance: String(req.query.substance || ""),
      category: String(req.query.category || ""),
      q: String(req.query.q || "").slice(0, 120),
      englishOnly: lang === "ko" ? undefined : englishOnly,
    };
    const filtered = filterDirectBuyRows(hubRows, filter);
    const ordered = orderDirectBuyRows(filtered, lang);
    const limitRaw = Number(req.query.limit);
    const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 200) : DIRECT_BUY_PAGE_SIZE;
    const pages = Math.max(1, Math.ceil(ordered.length / limit));
    const pageRaw = Number(req.query.page);
    const page = Math.min(Math.max(Number.isFinite(pageRaw) && pageRaw > 0 ? Math.floor(pageRaw) : 1, 1), pages);
    const offset = (page - 1) * limit;
    // Facets and the hub list follow the current language scope, so the counts a
    // chip shows are the counts the reader gets after clicking it.
    const scopeRows = englishOnly ? rows.filter((row) => row.originalLang === "en") : rows;
    res.setHeader("Cache-Control", "public, max-age=120");
    res.json({
      schemaVersion: "1.0",
      license:
        "Inspection facts restated from the publishing authority; original text remains with the source. 82OPEN derived columns are CC BY-SA 4.0.",
      lang,
      hub: hubKind && hubKey ? { kind: hubKind, key: hubKey } : null,
      total: ordered.length,
      grandTotal: rows.length,
      counts: directBuyCounts(hubRows),
      englishOnly,
      page,
      pages,
      limit,
      offset,
      filter,
      facets: directBuyFacets(scopeRows),
      hubs: directBuyIndexedHubs(scopeRows),
      rows: ordered.slice(offset, offset + limit),
      generatedAt,
    });
  });

  // ---------------------------------------------------------------------------
  // 2c-2. Head tags for a client-side navigation
  // ---------------------------------------------------------------------------
  // Moving between pages inside the app used to leave the previous page's
  // <title> in the tab and in shared links. The browser asks here for exactly the
  // tags the server would have rendered for that path, so both agree.
  app.get("/api/head", async (req, res) => {
    const raw = String(req.query.path || "/");
    const pathname = raw.split("?")[0] || "/";
    const route = matchRoute(pathname, "");
    if (!route) {
      res.status(404).json({ error: "NOT_FOUND" });
      return;
    }
    let meta: PageMeta | null = null;
    if (route.kind === "view") {
      const productCount = route.view === "catalog" ? (await resolveCatalog()).length : undefined;
      meta = viewPageMeta(route.view, route.lang, CANONICAL_ORIGIN, { productCount });
    } else if (route.kind === "product") {
      const product = await resolveProduct(route.id);
      if (product) meta = productPageMeta(product, route.lang, CANONICAL_ORIGIN, null);
    } else if (route.kind === "recallIndex") {
      const token = await serviceToken();
      const all = token ? (await listAllRecallDocuments(token)).map((row) => row.record) : [];
      meta = recallIndexMeta(all, route.lang, CANONICAL_ORIGIN, { facets: recallFacets(all) });
    } else if (route.kind === "recallHub") {
      const token = await serviceToken();
      const all = token ? (await listAllRecallDocuments(token)).map((row) => row.record) : [];
      const key = slugKey(route.key);
      const filtered = all.filter((record) =>
        route.hub === "brand"
          ? slugKey(record.product.brand || "") === key
          : (record.product.models?.length ? record.product.models : modelTokens(record.product.model || "")).some(
              (value) => slugKey(value) === key
            )
      );
      meta = recallHubMeta(route.hub, route.key, filtered, route.lang, CANONICAL_ORIGIN);
    } else if (route.kind === "recallDetail") {
      const token = await serviceToken();
      const record = token ? await getRecallDocument(token, route.id) : null;
      if (record) meta = recallPageMeta(record, route.lang, CANONICAL_ORIGIN);
    } else if (route.kind === "stats") {
      const records = await loadRecallRecords();
      const stats = computeRecallStats(records || []);
      meta = statsPageMeta(stats, route.lang, CANONICAL_ORIGIN);
    } else if (route.kind === "check") {
      const records = await loadRecallRecords();
      const stats = computeRecallStats(records || []);
      meta = checkPageMeta(route.lang, CANONICAL_ORIGIN, null, stats.agencies);
    } else if (route.kind === "directBuyIndex") {
      const { rows } = await loadDirectBuyData();
      meta = directBuyIndexMeta(rows, route.lang, CANONICAL_ORIGIN, {
        facets: directBuyFacets(rows),
      });
    } else if (route.kind === "directBuyHub") {
      const { rows } = await loadDirectBuyData();
      meta = directBuyHubMeta(route.hub, route.key, rows, route.lang, CANONICAL_ORIGIN);
    }
    if (!meta) {
      res.status(404).json({ error: "NOT_FOUND" });
      return;
    }
    res.setHeader("Cache-Control", "public, max-age=60");
    res.json({
      lang: meta.lang,
      title: meta.title,
      description: meta.description,
      canonical: meta.canonical,
      robots: meta.robots,
      ogType: meta.ogType,
      image: meta.image,
    });
  });

  // ---------------------------------------------------------------------------
  // 2d. Internal ingest endpoints (protected; never crawled, never in the sitemap)
  // ---------------------------------------------------------------------------
  app.post("/internal/ingest", internalAuth, async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    // Short aliases accepted alongside the canonical source ids, so a scheduler
    // URL written by hand (`?source=cpsc`) is not rejected.
    const ALIASES: Record<string, RecallSourceId> = {
      cpsc: "us_cpsc",
      us_cpsc: "us_cpsc",
      eu: "eu_safety_gate",
      safetygate: "eu_safety_gate",
      eu_safety_gate: "eu_safety_gate",
      openfda: "openfda",
      fda: "openfda",
      safetykorea: "kr_safetykorea",
      kr_safetykorea: "kr_safetykorea",
      nhtsa: "us_nhtsa",
      us_nhtsa: "us_nhtsa",
      canada: "ca_recalls",
      ca_recalls: "ca_recalls",
      opss: "uk_opss",
      uk: "uk_opss",
      uk_opss: "uk_opss",
      car: "kr_car",
      cargo: "kr_car",
      kr_car: "kr_car",
    };
    const sourceRaw = String(req.query.source || req.body?.source || "all").trim().toLowerCase();
    // Direct-buy ingest: 소비자24 해외직구 실태조사 점검 결과 + 서울시 RSS 감지.
    // Separate from the recall sources (its own `direct_buy` collection).
    if (["directbuy", "direct_buy", "direct-buy", "consumer24", "kr_consumer24"].includes(sourceRaw)) {
      const flag = String(req.query.dryRun ?? req.body?.dryRun ?? "");
      const dryRun = ["1", "true", "yes"].includes(flag.toLowerCase());
      const pagesRaw = Number(req.query.pages ?? req.body?.pages);
      const pages = Number.isFinite(pagesRaw) && pagesRaw > 0 ? Math.floor(pagesRaw) : 1;
      const limitRaw = Number(req.query.limit ?? req.body?.limit);
      const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 500) : undefined;
      const allFlag = ["1", "true", "yes"].includes(String(req.query.all ?? req.body?.all ?? "").toLowerCase());
      try {
        const report = await runDirectBuyIngest({ dryRun, pages, limit, all: allFlag });
        res.status(200).json(report);
      } catch (error) {
        res.status(500).json({ error: "INGEST_FAILED", message: (error as Error).message });
      }
      return;
    }
    // `construction` is the Building & Construction backfill sweep (EU Safety
    // Gate, CPSC, Health Canada, UK OPSS), not a store source of its own.
    const source: IngestSourceArg | undefined =
      sourceRaw === "all"
        ? "all"
        : sourceRaw === "construction" || sourceRaw === "building"
        ? "construction"
        : ALIASES[sourceRaw];
    if (!source) {
      res.status(400).json({
        error: "INVALID_SOURCE",
        message: `source must be one of: all, construction, directbuy, ${RECALL_SOURCES.join(", ")} (aliases: cpsc, eu, fda, safetykorea, nhtsa, canada, opss, car)`,
      });
      return;
    }
    const flag = String(req.query.dryRun ?? req.body?.dryRun ?? "");
    const dryRun = ["1", "true", "yes"].includes(flag.toLowerCase());
    const days = Number(req.query.days ?? req.body?.days) || 7;
    const limitRaw = Number(req.query.limit ?? req.body?.limit);
    const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 200) : undefined;

    try {
      const report = await runIngest({
        source,
        dryRun,
        days,
        limit,
      });
      const failed = !dryRun && !report.sourceTokenPresent;
      res.status(failed ? 503 : 200).json(report);
    } catch (error) {
      res.status(500).json({ error: "INGEST_FAILED", message: (error as Error).message });
    }
  });

  app.get("/internal/ingest/status", internalAuth, async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const probe = await probeStore();
    const token = await serviceToken();
    const sources: Record<string, unknown> = {};
    if (token) {
      for (const source of RECALL_SOURCES) {
        sources[source] = await readIngestState(token, source);
      }
    }
    const rows = token ? await listAllRecallDocuments(token) : [];
    const records = rows.map((row) => row.record);
    // Direct-buy (소비자24) state and row count live in their own collection.
    const directBuyState = token ? await readDirectBuyState(token) : null;
    const directBuyRows = token ? await listAllDirectBuyDocuments(token) : [];
    const directBuyProbe = token ? await probeDirectBuyStore(token) : { status: 0 };
    res.json({
      storage: {
        serviceAccountToken: probe.token,
        recallsCollectionStatus: probe.status,
        directBuyCollectionStatus: directBuyProbe.status,
      },
      sources,
      counts: {
        recalls: records.length,
        matched: records.filter((record) => record.match.state === "matched").length,
        probable: records.filter((record) => record.match.state === "probable").length,
        unmatched: records.filter((record) => record.match.state === "unmatched").length,
        translated: records.filter((record) => Object.keys(record.translations || {}).length > 0).length,
        bySource: RECALL_SOURCES.reduce<Record<string, number>>((acc, source) => {
          acc[source] = records.filter((record) => record.source === source).length;
          return acc;
        }, {}),
      },
      newest: records.slice(0, 3).map((record) => ({
        recallId: record.recallId,
        publishedAt: record.publishedAt,
        title: record.title,
        matchState: record.match.state,
      })),
      directBuy: {
        state: directBuyState,
        count: directBuyRows.length,
        agencies: Array.from(new Set(directBuyRows.map((row) => row.record.agency))).slice(0, 10),
        newest: directBuyRows.slice(0, 3).map((row) => ({
          id: row.id,
          publishedAt: row.record.publishedAt,
          agency: row.record.agency,
          category: row.record.category,
          productInfo: row.record.productInfo,
        })),
      },
      generatedAt: new Date().toISOString(),
    });
  });

  // One-time repair: rebuild the displayed model field on records published before
  // the separator fix. Idempotent; `?dryRun=1` reports without writing.
  app.post("/internal/repair/models", internalAuth, async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const dryRun = ["1", "true", "yes"].includes(
        String(req.query.dryRun ?? req.body?.dryRun ?? "").toLowerCase()
      );
      const catalog = await resolveCatalog();
      const report = await repairRecallModels({ catalog, dryRun });
      if (!dryRun) invalidateRecallCache();
      res.json(report);
    } catch (error) {
      res.status(500).json({ error: "REPAIR_FAILED", message: (error as Error).message });
    }
  });

  // One-time repair: move the contributor name on published documents off the old
  // brand ("82SHOPS AI OSINT (unreviewed)" → "82OPEN AI OSINT (unreviewed)").
  // Idempotent; `?dryRun=1` reports without writing, like the model repair above.
  app.post("/internal/repair/contributors", internalAuth, async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const dryRun = ["1", "true", "yes"].includes(
        String(req.query.dryRun ?? req.body?.dryRun ?? "").toLowerCase()
      );
      const report = await repairContributorNames({ dryRun });
      if (!dryRun && report.changed > 0) invalidateRecallCache();
      res.json(report);
    } catch (error) {
      res.status(500).json({ error: "REPAIR_FAILED", message: (error as Error).message });
    }
  });

  // ---------------------------------------------------------------------------
  // 3. AI extraction endpoint (URL context / datasheet text / PDF -> draft)
  // ---------------------------------------------------------------------------
  app.post("/api/products/extract", aiRateLimiter, aiDailyQuota, async (req, res) => {
    const requestId = newRequestId();
    res.setHeader("Cache-Control", "no-store");
    try {
      const { url, rawText, pdfBase64, pdfMimeType } = req.body ?? {};

      const cleanUrl = typeof url === "string" ? url.trim().slice(0, 500) : "";
      const cleanText = typeof rawText === "string" ? rawText.trim().slice(0, 24000) : "";
      const cleanPdf = typeof pdfBase64 === "string" ? pdfBase64.replace(/\s+/g, "") : "";

      if (!cleanUrl && !cleanText && !cleanPdf) {
        res.status(400).json({ error: "Provide an official product URL, specification text, or PDF datasheet." });
        return;
      }

      if (cleanUrl && !isSafePublicHttpUrl(cleanUrl)) {
        res.status(400).json({ error: "URL must be a valid public http(s) web address." });
        return;
      }

      if (cleanPdf) {
        if (cleanPdf.length > 5_600_000 || !/^[A-Za-z0-9+/=]+$/.test(cleanPdf)) {
          res.status(400).json({ error: "PDF attachment must be valid base64 under 4 MB." });
          return;
        }
        if (pdfMimeType && pdfMimeType !== "application/pdf" && pdfMimeType !== "text/plain") {
          res.status(400).json({ error: "Unsupported document MIME type." });
          return;
        }
      }

      const sourceFingerprint = cleanPdf
        ? createHash("sha256").update(cleanPdf).digest("hex")
        : createHash("sha256").update(`${cleanUrl}\u0000${cleanText}`).digest("hex");
      const extractCacheKey = cacheKey(["extract", cleanUrl, sourceFingerprint]);
      const cachedExtract = cacheGet(extractCacheKey);
      if (cachedExtract) {
        res.setHeader("X-AI-Cache", "hit");
        res.type("json").send(cachedExtract);
        return;
      }

      const ai = getGeminiClient();

      let groundedNotes = cleanText;

      // Step 1: If a URL is provided and no raw text/PDF was supplied, fetch & extract facts via urlContext
      if (cleanUrl && !cleanText && !cleanPdf) {
        const contextPrompt = `Extract factual product intelligence from this official URL: ${cleanUrl}
Return all verifiable facts found on the page:
- Product name, manufacturer, brand, model number, alternate part numbers, GTIN/EAN if shown
- Product category (industrial component, electronic instrument, power tool/maintenance, or repair/replacement part)
- Core technical specifications with exact numeric values and units
- Links to PDF user manuals or datasheets if present
- Source language and any copyright/terms notices
Do NOT invent or extrapolate unstated values.`;

        const urlResponse = await ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: contextPrompt,
          config: {
            tools: [{ urlContext: {} }],
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        groundedNotes = (urlResponse.text ?? "").trim();
        if (!groundedNotes) {
          res.status(422).json({ error: "Could not read readable product specifications from the provided URL. Paste key spec text or upload a PDF datasheet instead." });
          return;
        }
      }

      const extractionSchema = {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING, description: "Official English product name" },
          nameKo: { type: Type.STRING, description: "Natural Korean product name preserving model number" },
          manufacturer: { type: Type.STRING, description: "Manufacturer company name" },
          brand: { type: Type.STRING, description: "Brand name" },
          modelNumber: { type: Type.STRING, description: "Primary model identifier" },
          gtin: { type: Type.STRING, description: "GTIN/EAN/UPC if explicitly stated, otherwise empty string" },
          partNumbers: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "Related or regional part numbers found in source"
          },
          category: {
            type: Type.STRING,
            description: "Exactly one of: industrial_components, electronics_instruments, tools_maintenance, repair_parts, it_digital, home_appliance"
          },
          summaryEn: { type: Type.STRING, description: "Concise neutral technical summary in English (max 400 chars)" },
          summaryKo: { type: Type.STRING, description: "Concise neutral technical summary in Korean (max 400 chars)" },
          sourceLanguage: { type: Type.STRING, description: "One of: en, ko, ja, de, zh" },
          hasSafetyWarning: { type: Type.BOOLEAN, description: "True if electrical ratings, pressure, laser, or safety precautions appear" },
          specs: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                labelEn: { type: Type.STRING },
                labelKo: { type: Type.STRING },
                value: { type: Type.STRING },
                unit: { type: Type.STRING },
                sourceRef: { type: Type.STRING }
              },
              required: ["labelEn", "labelKo", "value", "sourceRef"]
            }
          },
          documents: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                type: { type: Type.STRING, description: "User Manual, Datasheet, Installation Guide, Parts List, or Safety Sheet" },
                language: { type: Type.STRING },
                url: { type: Type.STRING },
                version: { type: Type.STRING }
              },
              required: ["title", "type", "language", "url", "version"]
            }
          },
          extractionCaution: { type: Type.STRING, description: "Note on any missing or unconfirmed details" }
        },
        required: [
          "name",
          "nameKo",
          "manufacturer",
          "brand",
          "modelNumber",
          "category",
          "summaryEn",
          "summaryKo",
          "sourceLanguage",
          "hasSafetyWarning",
          "specs",
          "documents"
        ]
      };

      const systemInstruction = `You are a neutral Open Product Intelligence extractor for 82SHOPS.
Rules:
1. Extract ONLY verifiable facts from the supplied material. Never fabricate model numbers, certifications, or specs.
2. Preserve exact model identifiers, units (mm, VDC, A, Nm, Hz, °C, IP67), and standard symbols.
3. Classify category strictly as one of: industrial_components, electronics_instruments, tools_maintenance, repair_parts, it_digital, home_appliance.
4. Do not reproduce full copyrighted manuals; extract bibliographic metadata, concise summary, and specification table only.`;

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
      if (cleanPdf) {
        parts.push({
          inlineData: {
            mimeType: pdfMimeType === "application/pdf" ? "application/pdf" : "text/plain",
            data: cleanPdf,
          },
        });
      }
      parts.push({
        text: `Source URL: ${cleanUrl || "User-submitted datasheet"}\n\nMaterial to extract:\n${groundedNotes || "Analyze the attached datasheet document."}`,
      });

      const structuredResponse = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: { parts },
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: extractionSchema,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const parsed = JSON.parse((structuredResponse.text ?? "{}").trim());
      const payload = JSON.stringify({ draft: parsed, requestId });
      cacheSet(extractCacheKey, payload, CACHE_TTL.extract);
      res.type("json").send(payload);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg === "GEMINI_API_KEY_NOT_CONFIGURED") {
        res.status(503).json({
          error: "AI_NOT_CONFIGURED",
          message: "이 배포에서는 AI 추출이 아직 설정되지 않았습니다. 공식 URL·사양서 링크는 수동으로 등록할 수 있습니다.",
        });
        return;
      }
      res.status(502).json(publicAiError("extract", error, requestId));
    }
  });

  // ---------------------------------------------------------------------------
  // 4. Source-grounded product Q&A
  // ---------------------------------------------------------------------------
  app.post("/api/products/ask", aiRateLimiter, aiDailyQuota, async (req, res) => {
    const requestId = newRequestId();
    res.setHeader("Cache-Control", "no-store");
    try {
      const { product, question, lang } = req.body ?? {};
      const cleanQuestion = typeof question === "string" ? question.trim().slice(0, 800) : "";

      if (!product || typeof product !== "object" || Array.isArray(product) || !cleanQuestion) {
        res.status(400).json({ error: "Product context and a question are required." });
        return;
      }

      const safeProductContext = {
        name: String(product.name || "").slice(0, 200),
        nameKo: String(product.nameKo || "").slice(0, 200),
        manufacturer: String(product.manufacturer || "").slice(0, 140),
        modelNumber: String(product.modelNumber || "").slice(0, 100),
        partNumbers: Array.isArray(product.partNumbers) ? product.partNumbers.slice(0, 12).map((p: unknown) => String(p).slice(0, 100)) : [],
        summaryEn: String(product.summaryEn || "").slice(0, 3000),
        summaryKo: String(product.summaryKo || "").slice(0, 3000),
        specs: Array.isArray(product.specs) ? product.specs.slice(0, 25) : [],
        documents: Array.isArray(product.documents) ? product.documents.slice(0, 12) : [],
        errorCodes: Array.isArray(product.errorCodes) ? product.errorCodes.slice(0, 20) : [],
        relatedModels: Array.isArray(product.relatedModels) ? product.relatedModels.slice(0, 12).map((m: unknown) => String(m).slice(0, 100)) : [],
        infoStatus: String(product.infoStatus || "").slice(0, 40),
        licenseNote: String(product.licenseNote || "").slice(0, 300)
      };

      const askLang: UILanguage = isUILanguage(lang) ? lang : "ko";
      const askCacheKey = cacheKey([
        "ask",
        String(product.id || ""),
        String(product.modelNumber || ""),
        askLang,
        cleanQuestion.toLowerCase().replace(/\s+/g, " "),
      ]);
      const cachedAsk = cacheGet(askCacheKey);
      if (cachedAsk) {
        res.setHeader("X-AI-Cache", "hit");
        res.type("json").send(cachedAsk);
        return;
      }

      const ai = getGeminiClient();

      const qaSchema = {
        type: Type.OBJECT,
        properties: {
          answer: { type: Type.STRING, description: "Clear answer in the requested language grounded strictly in the provided dossier" },
          citedSources: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                sourceLabel: { type: Type.STRING },
                fieldOrSection: { type: Type.STRING },
                evidenceText: { type: Type.STRING }
              },
              required: ["sourceLabel", "fieldOrSection", "evidenceText"]
            }
          },
          isGroundedInSources: { type: Type.BOOLEAN, description: "True if answer facts come directly from the dossier; false if key facts were missing" },
          safetyWarning: { type: Type.STRING, description: "Optional caution if electrical/mechanical/safety limits apply" }
        },
        required: ["answer", "citedSources", "isGroundedInSources"]
      };

      const targetLangName = LANGUAGE_META[askLang].english;

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Product Dossier JSON:\n${JSON.stringify(safeProductContext)}\n\nUser Question (answer in ${targetLangName}): ${cleanQuestion}`,
        config: {
          systemInstruction: `You are the 82SHOPS Source-Grounded Technical Q&A assistant.
Strict OSINT Rules:
1. Answer ONLY using facts present in the provided Product Dossier JSON.
2. If the dossier does not contain enough information to answer (e.g., wiring pinout not listed, or certification not recorded), explicitly say so and direct the user to the official manual links in 'documents'. Set isGroundedInSources to false if you cannot confirm from the dossier.
3. Every factual claim must appear in citedSources with the exact fieldOrSection and evidenceText.
4. Preserve exact model numbers, part numbers, and engineering units.`,
          responseMimeType: "application/json",
          responseSchema: qaSchema,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      const payload = JSON.stringify(parsed);
      cacheSet(askCacheKey, payload, CACHE_TTL.ask);
      res.type("json").send(payload);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg === "GEMINI_API_KEY_NOT_CONFIGURED") {
        res.status(503).json({
          error: "AI_NOT_CONFIGURED",
          message: "이 배포에서는 AI 질의가 아직 설정되지 않았습니다. 등록된 사양과 원문 링크는 그대로 열람할 수 있습니다.",
        });
        return;
      }
      res.status(502).json(publicAiError("ask", error, requestId));
    }
  });

  // ---------------------------------------------------------------------------
  // 4b. Missing-model OSINT lookup (official sources -> preview, nothing stored)
  // ---------------------------------------------------------------------------
  app.post("/api/products/lookup", aiRateLimiter, aiDailyQuota, async (req, res) => {
    const requestId = newRequestId();
    res.setHeader("Cache-Control", "no-store");
    try {
      const body = req.body ?? {};
      const query = cleanOsintText(body.query, 80);
      const askLang: UILanguage = isUILanguage(body.lang) ? body.lang : "ko";

      if (query.length < 2) {
        res.status(400).json({
          error: "INVALID_QUERY",
          message: "모델번호나 제품명을 두 글자 이상 입력해 주세요.",
          messageEn: "Enter at least two characters of a model number or product name.",
        });
        return;
      }

      const normalizedQuery = query.toLowerCase().replace(/\s+/g, " ");
      const lookupCacheKey = cacheKey(["lookup", normalizedQuery]);
      const cached = cacheGet(lookupCacheKey);
      if (cached) {
        res.setHeader("X-AI-Cache", "hit");
        // The signed registration token is minted per response: a cached draft
        // must never hand out a token that has already expired.
        try {
          const parsedCache = JSON.parse(cached) as { found?: boolean; draft?: unknown };
          if (parsedCache.found && parsedCache.draft) {
            const cachedDraft = normalizeLookupDraft(parsedCache.draft);
            if (cachedDraft) {
              const registerable = draftIsRegisterable(cachedDraft);
              res.type("json").send(
                JSON.stringify({
                  ...parsedCache,
                  draft: cachedDraft,
                  registerable,
                  draftToken: registerable ? signDraftToken(normalizedQuery, cachedDraft) : undefined,
                })
              );
              return;
            }
          }
        } catch {
          /* fall through and send the cached payload as-is */
        }
        res.type("json").send(cached);
        return;
      }

      const ai = getGeminiClient();

      // Step 1: grounded research. Google Search is what turns a bare model
      // identifier into official pages; nothing is structured yet.
      const research = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: buildResearchPrompt(query, LANGUAGE_META[askLang].english),
        config: {
          tools: [{ googleSearch: {} }],
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const notes = (research.text ?? "").trim().slice(0, 24000);
      if (!notes) {
        const payload = JSON.stringify({ found: false, query, reason: "EMPTY_RESEARCH", requestId });
        cacheSet(lookupCacheKey, payload, CACHE_TTL.lookupMiss);
        res.type("json").send(payload);
        return;
      }

      // Grounding metadata carries the pages the model actually opened; passing
      // them to step 2 keeps the structured draft tied to real URLs.
      //
      // Those pages are usually cited through Google's grounding redirect host,
      // which is not a source — it is resolved here to the page it points at, so
      // a fully verified manufacturer URL reaches the structuring step.
      const groundedUrls: string[] = [];
      const redirectUris: string[] = [];
      for (const candidate of (research.candidates ?? []) as Array<{
        groundingMetadata?: { groundingChunks?: Array<{ web?: { uri?: string } }> };
      }>) {
        for (const chunk of candidate.groundingMetadata?.groundingChunks ?? []) {
          const uri = chunk.web?.uri;
          if (!uri) continue;
          if (isPublicHttpUrl(uri)) {
            if (!groundedUrls.includes(uri)) groundedUrls.push(uri);
          } else if (isGroundingRedirect(uri) && redirectUris.length < 10) {
            redirectUris.push(uri);
          }
        }
      }
      const resolvedGrounding = await Promise.all(
        redirectUris.map(async (uri) => {
          const probed = await probeUrl(uri, { maxBytes: 0 });
          return probed && probed.status === 200 && isPublicHttpUrl(probed.finalUrl)
            ? probed.finalUrl
            : null;
        })
      );
      for (const url of resolvedGrounding) {
        if (url && !groundedUrls.includes(url)) groundedUrls.push(url);
      }

      // Step 2: structure the note into a dossier draft.
      const structured = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Visitor search: ${query}\n\nResearch note:\n${notes}\n\nPages opened during research (may be empty):\n${
          groundedUrls.slice(0, 10).join("\n") || "(none reported)"
        }`,
        config: {
          systemInstruction: LOOKUP_SYSTEM_INSTRUCTION,
          responseMimeType: "application/json",
          responseSchema: LOOKUP_RESPONSE_SCHEMA,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      let parsedLookup: Record<string, unknown> = {};
      try {
        parsedLookup = JSON.parse((structured.text ?? "{}").trim()) as Record<string, unknown>;
      } catch {
        parsedLookup = { found: false };
      }

      let draft = parsedLookup.found === false ? null : normalizeLookupDraft(parsedLookup);
      if (!draft) {
        const reasonText =
          cleanOsintText(parsedLookup.reason, 300) ||
          "No official source could be confirmed for this identifier.";
        const payload = JSON.stringify({ found: false, query, reason: reasonText, requestId });
        cacheSet(lookupCacheKey, payload, CACHE_TTL.lookupMiss);
        res.type("json").send(payload);
        return;
      }

      // Step 3: verification. Every URL the draft would publish is fetched
      // here — product detail page, manual/datasheet PDFs and the product image
      // only survive with an HTTP 200 answer of the right content type, and the
      // manufacturer's own page is harvested for the links it prints.
      const candidateDocuments = [
        ...((Array.isArray(parsedLookup.documents) ? parsedLookup.documents : []) as Array<
          Record<string, unknown>
        >).map((entry) => ({
          url: cleanOsintText(entry.url, 500),
          title: cleanOsintText(entry.title, 160),
          type: cleanOsintText(entry.type, 60),
          language: cleanOsintText(entry.language, 30),
        })),
        ...draft.documents.map((doc) => ({
          url: doc.url,
          title: doc.title,
          type: doc.type,
          language: doc.language,
        })),
      ];
      const candidatePageUrls = [
        ...((Array.isArray(parsedLookup.productPageCandidates)
          ? parsedLookup.productPageCandidates
          : []) as unknown[]).map((value) => cleanOsintText(value, 500)),
        cleanOsintText(parsedLookup.officialPageUrl, 500),
        ...draft.sourceUrls,
      ].filter((url) => Boolean(url) && isPublicHttpUrl(url));
      const candidateImageUrls = [
        ...((Array.isArray(parsedLookup.imageCandidates) ? parsedLookup.imageCandidates : []) as unknown[]).map(
          (value) => cleanOsintText(value, 500)
        ),
        cleanOsintText(parsedLookup.imageUrl, 500),
      ].slice(0, 6);

      const claimedHost = (() => {
        for (const url of candidatePageUrls) {
          try {
            return new URL(url).hostname.toLowerCase();
          } catch {
            continue;
          }
        }
        return "";
      })();

      const enrichment = await enrichLookupLinks({
        modelNumber: draft.modelNumber,
        candidatePageUrls,
        candidateDocuments,
        candidateImageUrls,
        groundedUrls,
        manufacturerHost: claimedHost,
        brandSlug: draft.brand || draft.manufacturer,
        budgetMs: 24000,
      });
      draft = applyEnrichment(draft, enrichment);
      console.log(
        `[ai:lookup] request ${requestId} verified ${enrichment.verifiedUrls.length} URL(s), ` +
          `${enrichment.documents.length} document(s), image=${Boolean(enrichment.imageUrl)}, notes=${enrichment.notes.join("|") || "none"}`
      );

      // A preview is shown whenever the model identified the model itself. It
      // may still be unpublished (no manufacturer URL, thin specs); the visitor
      // sees that in the preview instead of getting a bare "not found".
      const registerable = draftIsRegisterable(draft);
      cacheSet(
        lookupCacheKey,
        JSON.stringify({ found: true, query, draft, registerable, requestId }),
        CACHE_TTL.lookup
      );
      res.type("json").send(
        JSON.stringify({
          found: true,
          query,
          draft,
          registerable,
          draftToken: registerable ? signDraftToken(normalizedQuery, draft) : undefined,
          requestId,
        })
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg === "GEMINI_API_KEY_NOT_CONFIGURED") {
        res.status(503).json({
          error: "AI_NOT_CONFIGURED",
          message: "이 배포에서는 AI 조회가 아직 설정되지 않았습니다.",
          messageEn: "AI lookup is not configured on this deployment.",
        });
        return;
      }
      console.error(`[ai:lookup] request ${requestId} failed:`, msg);
      res.status(502).json({
        error: "AI_LOOKUP_FAILED",
        message: "지금은 모델 정보를 찾지 못했습니다. 잠시 후 다시 시도해 주세요.",
        messageEn: "The lookup could not be completed right now. Please try again in a moment.",
        requestId,
      });
    }
  });

  // ---------------------------------------------------------------------------
  // 4c. Register a confirmed preview as a new /p/:id dossier
  // ---------------------------------------------------------------------------
  app.post("/api/products/register", aiRateLimiter, aiDailyQuota, async (req, res) => {
    const requestId = newRequestId();
    res.setHeader("Cache-Control", "no-store");
    try {
      const body = req.body ?? {};
      const lang: UILanguage = isUILanguage(body.lang) ? body.lang : "ko";
      const verified = verifyDraftToken(body.draftToken);

      if (verified.ok === false) {
        if (verified.reason === "unconfigured") {
          res.status(503).json({
            error: "AI_NOT_CONFIGURED",
            message: "이 배포에서는 AI 조회가 아직 설정되지 않았습니다.",
            messageEn: "AI lookup is not configured on this deployment.",
          });
          return;
        }
        res.status(verified.reason === "expired" ? 410 : 400).json({
          error: verified.reason === "expired" ? "DRAFT_EXPIRED" : "INVALID_DRAFT",
          message:
            verified.reason === "expired"
              ? "미리보기 확인 시간이 지났습니다. 다시 검색해 사양을 확인해 주세요."
              : "확인된 미리보기가 아닙니다. 검색 결과에서 다시 시도해 주세요.",
          messageEn:
            verified.reason === "expired"
              ? "This preview has expired. Run the lookup again to review it."
              : "This is not a confirmed preview. Please retry from the search result.",
          requestId,
        });
        return;
      }

      const draft = verified.draft;
      if (!draftIsRegisterable(draft)) {
        res.status(422).json({
          error: "DRAFT_INCOMPLETE",
          message:
            "공식 출처와 핵심 사양이 충분하지 않아 도감에 등록할 수 없습니다. 공식 자료 URL을 직접 등록해 주세요.",
          messageEn:
            "The draft has too little sourced detail to publish. Please import an official source URL instead.",
          requestId,
        });
        return;
      }

      // A readable id when it is free, a suffixed one otherwise. A reserved seed
      // id can never be produced here (dossierIdFor re-suffixes it).
      let id = dossierIdFor(draft);
      const exists = await productIdExists(id);
      if (exists !== false) id = dossierIdFor(draft, idSuffix());

      let created = await createCommunityProduct(id, buildRecordFromDraft(draft, id).fields);
      if (created.ok === false && created.reason === "conflict") {
        id = dossierIdFor(draft, idSuffix());
        created = await createCommunityProduct(id, buildRecordFromDraft(draft, id).fields);
      }

      if (created.ok === false) {
        res.status(created.reason === "unavailable" ? 503 : 502).json({
          error: "REGISTER_FAILED",
          message:
            created.reason === "unavailable"
              ? "지금은 도감에 기록할 수 없습니다. 잠시 후 다시 시도해 주세요."
              : "등록하지 못했습니다. 잠시 후 다시 시도해 주세요.",
          messageEn:
            created.reason === "unavailable"
              ? "The catalog store is not reachable from this deployment right now."
              : "The dossier could not be published. Please try again in a moment.",
          requestId,
        });
        return;
      }

      res.status(201).json({
        ok: true,
        id,
        path: `${LANGUAGE_META[lang].prefix}/p/${encodeURIComponent(id)}`,
        infoStatus: "unverified",
        requestId,
      });
    } catch (error) {
      console.error(
        `[ai:register] request ${requestId} failed:`,
        error instanceof Error ? error.message : error
      );
      res.status(502).json({
        error: "REGISTER_FAILED",
        message: "등록하지 못했습니다. 잠시 후 다시 시도해 주세요.",
        messageEn: "The dossier could not be published. Please try again in a moment.",
        requestId,
      });
    }
  });

  // ---------------------------------------------------------------------------
  // 5. Transparent multilingual translation draft
  // ---------------------------------------------------------------------------
  app.post("/api/products/translate", aiRateLimiter, async (req, res) => {
    const requestId = newRequestId();
    res.setHeader("Cache-Control", "no-store");
    try {
      const { productId, targetLanguage, name, summary, specs } = req.body ?? {};
      const cleanTarget = typeof targetLanguage === "string" ? targetLanguage.trim().toLowerCase() : "";

      if (!isAiTranslationLanguage(cleanTarget)) {
        res.status(400).json({
          error: "UNSUPPORTED_LANGUAGE",
          message: `Translated dossier text is served in: ${AI_TRANSLATION_LANGUAGES.join(", ")}. Korean and English are stored in the dossier itself.`,
        });
        return;
      }
      const target = cleanTarget as AiTranslationLanguage;

      // Preferred form: the server resolves the dossier itself, so the cache key
      // and the translated text always describe the same published record.
      const rawId = typeof productId === "string" ? productId.trim().slice(0, 128) : "";
      const product =
        rawId && /^[A-Za-z0-9_-]{1,128}$/.test(rawId) ? await resolveProduct(rawId) : null;

      if (rawId && !product) {
        res.status(404).json({ error: "PRODUCT_NOT_FOUND", message: "No dossier is published under this identifier." });
        return;
      }

      const cleanName = product ? product.name : typeof name === "string" ? name.trim().slice(0, 300) : "";
      const cleanSummary = product
        ? product.summaryEn
        : typeof summary === "string"
        ? summary.trim().slice(0, 3000)
        : "";
      const cleanSpecs = product
        ? product.specs.slice(0, 25).map((spec) => spec.labelEn)
        : Array.isArray(specs)
        ? specs.slice(0, 25).map((spec: unknown) => String(spec).slice(0, 120))
        : [];

      if (!cleanName || !cleanSummary) {
        res.status(400).json({ error: "Valid product name, summary, and supported targetLanguage are required." });
        return;
      }

      const sourceHash = product
        ? translationSourceHash(product)
        : cacheKey(["translate-source", cleanName, cleanSummary, cleanSpecs.join("|")]);

      // 1. Persistent cache: memory, then Firestore. A hit costs no quota.
      if (product) {
        const stored = await getStoredTranslation(product.id, target, sourceHash);
        if (stored) {
          res.setHeader("X-AI-Cache", stored.from);
          res.type("json").send(JSON.stringify(stored.draft));
          return;
        }
      }

      const translateCacheKey = cacheKey(["translate", rawId, target, sourceHash]);
      const cachedTranslation = cacheGet(translateCacheKey);
      if (cachedTranslation) {
        res.setHeader("X-AI-Cache", "memory");
        res.type("json").send(cachedTranslation);
        return;
      }

      // 2. Model call — only now does this request consume AI budget.
      const quota = takeAiQuota(clientIpOf(req));
      if (!quota.allowed) {
        res.setHeader("Retry-After", "3600");
        res.status(429).json({
          error: quota.scope === "global" ? "AI_GLOBAL_DAILY_LIMIT" : "AI_DAILY_LIMIT",
          message:
            quota.scope === "global"
              ? "오늘 이 서비스의 AI 처리 한도에 도달했습니다. 한국어·영어 도감과 원문 링크는 계속 열람할 수 있습니다."
              : `AI 번역은 IP당 하루 ${quota.limit}회까지 제공됩니다. 한국어·영어 도감은 그대로 열람할 수 있습니다.`,
          messageEn:
            quota.scope === "global"
              ? "The public AI budget for today is spent. Korean and English dossiers remain readable."
              : `AI translation is free up to ${quota.limit} calls per IP per day. Korean and English dossiers remain readable.`,
          scope: quota.scope,
          fallback: "original",
        });
        return;
      }

      const ai = getGeminiClient();

      const translationSchema = {
        type: Type.OBJECT,
        properties: {
          translatedName: { type: Type.STRING },
          translatedSummary: { type: Type.STRING },
          translatedSpecLabels: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          safetyNotice: { type: Type.STRING },
        },
        required: ["translatedName", "translatedSummary", "translatedSpecLabels", "safetyNotice"],
      };

      const prompt = product
        ? translationPrompt(product, target)
        : `Translate into ${LANGUAGE_META[target].english}. Keep ALL model numbers, units, and standards unchanged.\n\nName: ${cleanName}\nSummary: ${cleanSummary}\nSpec labels: ${JSON.stringify(cleanSpecs)}`;

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          systemInstruction:
            "You translate technical product documentation for a public product reference site. Preserve all model codes, part numbers and SI units identically. Never invent specifications. The translation is an unreviewed draft and is labelled as such by the site.",
          responseMimeType: "application/json",
          responseSchema: translationSchema,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      const draft = {
        ...parsed,
        targetLanguage: target,
        productId: product?.id,
        sourceHash,
        generatedAt: new Date().toISOString().split("T")[0],
        reviewStatus: "unreviewed_ai_draft" as const,
      };

      // 3. Persist so the next visitor in this language is served from storage.
      if (product) {
        const labelCount = cleanSpecs.length;
        if (Array.isArray(draft.translatedSpecLabels) && draft.translatedSpecLabels.length !== labelCount) {
          draft.translatedSpecLabels = cleanSpecs.map(
            (_: string, index: number) => draft.translatedSpecLabels?.[index] || ""
          );
        }
        await saveTranslation(product.id, target, draft);
      }

      const payload = JSON.stringify(draft);
      cacheSet(translateCacheKey, payload, CACHE_TTL.translate);
      res.setHeader("X-AI-Cache", "miss");
      res.type("json").send(payload);
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      if (errMsg === "GEMINI_API_KEY_NOT_CONFIGURED") {
        res.status(503).json({
          error: "AI_NOT_CONFIGURED",
          message: "이 배포에서는 AI 번역이 아직 설정되지 않았습니다. 한국어·영어 도감은 그대로 열람할 수 있습니다.",
          fallback: "original",
        });
        return;
      }
      res.status(502).json({ ...publicAiError("translate", error, requestId), fallback: "original" });
    }
  });

  // Unknown API routes must be JSON 404s, never the HTML shell
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API_NOT_FOUND", message: "Unknown API endpoint.", docs: "/api/products/schema" });
  });

  // ---------------------------------------------------------------------------
  // 6. HTML rendering — one shell, per-route metadata injected server-side
  // ---------------------------------------------------------------------------
  let vite: ViteDevServer | null = null;
  let shellCache: string | null = null;
  const distPath = path.join(process.cwd(), "dist");

  async function loadShell(req: express.Request): Promise<string> {
    if (!isProduction) {
      const raw = fs.readFileSync(path.join(process.cwd(), "index.html"), "utf8");
      if (!vite) return raw;
      try {
        return await vite.transformIndexHtml(req.originalUrl, raw);
      } catch (error) {
        console.warn("[dev] transformIndexHtml failed, serving raw shell:", (error as Error).message);
        return raw;
      }
    }
    if (!shellCache) {
      shellCache = fs.readFileSync(path.join(distPath, "index.html"), "utf8");
    }
    return shellCache;
  }

  async function sendHtml(req: express.Request, res: express.Response, meta: PageMeta, status = 200) {
    try {
      const shell = await loadShell(req);
      const html = injectIntoTemplate(shell, meta, CANONICAL_ORIGIN);
      res.status(status);
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
      res.send(html);
    } catch (error) {
      console.error("[html] render failed:", (error as Error).message);
      res.status(500).type("text").send("Render error");
    }
  }

  // Vite middleware for development vs static dist for production.
  // These are registered before the HTML router so real asset requests
  // (/assets/*.js, /media/*.jpg, /src/*) are never mistaken for app routes.
  if (!isProduction) {
    vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "custom",
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      express.static(distPath, {
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith(".html")) {
            res.setHeader("Cache-Control", "no-cache");
          } else if (/[/\\]assets[/\\]/.test(filePath)) {
            // Vite emits content-hashed file names: safe to cache immutably
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          } else {
            res.setHeader("Cache-Control", "public, max-age=604800");
          }
        },
      })
    );
  }

  app.use(async (req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    if (req.path.startsWith("/api/")) return next();

    const queryIndex = req.url.indexOf("?");
    const search = queryIndex >= 0 ? req.url.slice(queryIndex) : "";
    const route = matchRoute(req.path, search);

    if (!route) {
      res.status(404);
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      res.send(renderNotFoundPage(languageOf(req.path, search), CANONICAL_ORIGIN));
      return;
    }

    if (route.kind === "gtin") {
      const product = await resolveProductByGtin(route.gtin);
      if (!product) {
        res.status(404);
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.send(renderNotFoundPage(route.lang, CANONICAL_ORIGIN));
        return;
      }
      res.redirect(
        301,
        `${CANONICAL_ORIGIN}${LANGUAGE_META[route.lang].prefix}/p/${encodeURIComponent(product.id)}`
      );
      return;
    }

    if (route.kind === "recallIndex") {
      const token = await serviceToken();
      const all = token ? (await listAllRecallDocuments(token)).map((row) => row.record) : [];
      const filter = {
        q: String(req.query.q || ""),
        source: String(req.query.source || ""),
        risk: String(req.query.risk || ""),
        category: String(req.query.category || ""),
        group: String(req.query.group || ""),
        keyword: String(req.query.keyword || ""),
        country: String(req.query.country || ""),
        year: String(req.query.year || ""),
      };
      const filtered = filterRecallRecords(all, filter);
      await sendHtml(
        req,
        res,
        recallIndexMeta(filtered, route.lang, CANONICAL_ORIGIN, {
          page: Number(req.query.page) || 1,
          perPage: RECALL_PAGE_SIZE,
          filter,
          facets: recallFacets(all),
        })
      );
      return;
    }

    if (route.kind === "stats") {
      const token = await serviceToken();
      const records = token ? (await listAllRecallDocuments(token)).map((row) => row.record) : [];
      await sendHtml(req, res, statsPageMeta(computeRecallStats(records), route.lang, CANONICAL_ORIGIN));
      return;
    }

    if (route.kind === "directBuyIndex") {
      const { rows } = await loadDirectBuyData();
      const filter = {
        platform: String(req.query.platform || ""),
        substance: String(req.query.substance || ""),
        category: String(req.query.category || ""),
        q: String(req.query.q || "").slice(0, 120),
        englishOnly: requestedEnglishOnly(req.query.englishOnly),
      };
      await sendHtml(
        req,
        res,
        directBuyIndexMeta(rows, route.lang, CANONICAL_ORIGIN, {
          page: Number(req.query.page) || 1,
          perPage: DIRECT_BUY_PAGE_SIZE,
          filter,
          facets: directBuyFacets(rows),
        })
      );
      return;
    }

    if (route.kind === "directBuyHub") {
      const { rows } = await loadDirectBuyData();
      await sendHtml(
        req,
        res,
        directBuyHubMeta(route.hub, route.key, rows, route.lang, CANONICAL_ORIGIN, {
          englishOnly: requestedEnglishOnly(req.query.englishOnly),
        })
      );
      return;
    }

    if (route.kind === "check") {
      const token = await serviceToken();
      const records = token ? (await listAllRecallDocuments(token)).map((row) => row.record) : [];
      const query = String(req.query.q || "").slice(0, 120).trim();
      // A result page is rendered for a reader without JavaScript, and answered
      // from the same matcher the API uses. It stays noindex: a thousand query
      // strings are not a thousand pages.
      const result = query.length >= 2 ? runRecallCheck(records, query, route.lang) : null;
      const agencies = computeRecallStats(records).agencies;
      await sendHtml(req, res, checkPageMeta(route.lang, CANONICAL_ORIGIN, result, agencies));
      return;
    }

    if (route.kind === "recallHub") {
      const token = await serviceToken();
      const all = token ? (await listAllRecallDocuments(token)).map((row) => row.record) : [];
      const key = slugKey(route.key);
      const filtered = all.filter((record) =>
        route.hub === "brand"
          ? slugKey(record.product.brand || "") === key
          : (record.product.models?.length ? record.product.models : modelTokens(record.product.model || "")).some(
              (token) => slugKey(token) === key
            )
      );
      await sendHtml(
        req,
        res,
        recallHubMeta(route.hub, route.key, filtered, route.lang, CANONICAL_ORIGIN)
      );
      return;
    }

    if (route.kind === "recallDetail") {
      const token = await serviceToken();
      const record = token ? await getRecallDocument(token, route.id) : null;
      if (!record) {
        res.status(404);
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.setHeader("Cache-Control", "no-store");
        res.send(renderNotFoundPage(route.lang, CANONICAL_ORIGIN));
        return;
      }
      // Related alerts come from every stored record, matched on the brand or on
      // any shared model number — no extra composite index, and a crawler gets
      // real internal links on each alert page.
      const others = token
        ? (await listAllRecallDocuments(token))
            .map((row) => row.record)
            .filter((item) => {
              if (item.recallId === record.recallId) return false;
              if (
                record.product.brand &&
                slugKey(item.product.brand || "") === slugKey(record.product.brand)
              ) {
                return true;
              }
              const mine = new Set(
                (record.product.models?.length ? record.product.models : modelTokens(record.product.model || "")).map(
                  (value) => slugKey(value)
                )
              );
              return (item.product.models?.length ? item.product.models : modelTokens(item.product.model || "")).some(
                (value) => mine.has(slugKey(value))
              );
            })
        : [];
      await sendHtml(req, res, recallPageMeta(record, route.lang, CANONICAL_ORIGIN, others));
      return;
    }

    if (route.kind === "product") {
      const product: ProductDossier | null = await resolveProduct(route.id);
      if (!product) {
        res.status(404);
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.setHeader("Cache-Control", "no-store");
        res.send(renderNotFoundPage(route.lang, CANONICAL_ORIGIN));
        return;
      }
      // ja/zh/es/de pages carry the stored AI draft in their meta when one
      // exists, so a crawler indexes the same text a reader sees. No model call
      // ever happens while rendering HTML.
      let localized: { name: string; summary: string } | null = null;
      if (isAiTranslationLanguage(route.lang)) {
        const stored = await getStoredTranslation(
          product.id,
          route.lang,
          translationSourceHash(product)
        );
        if (stored) {
          localized = {
            name: stored.draft.translatedName,
            summary: stored.draft.translatedSummary,
          };
        }
      }
      await sendHtml(
        req,
        res,
        productPageMeta(product, route.lang, CANONICAL_ORIGIN, localized, {
          recalls: (product.recalls || []).map((entry) => ({
            recallId: entry.recallId,
            headline: entry.headline,
            publishedAt: entry.publishedAt,
            matchState: entry.matchState,
            sourceUrl: entry.sourceUrl,
            riskLevel: entry.riskLevel,
          })),
        })
      );
      return;
    }

    // Static views
    const productCount = route.view === "catalog" ? (await resolveCatalog()).length : undefined;
    await sendHtml(req, res, viewPageMeta(route.view, route.lang, CANONICAL_ORIGIN, { productCount }));
  });

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`82SHOPS Open Product Intelligence server running on port ${PORT} (canonical: ${CANONICAL_ORIGIN})`);
    if (isProduction) {
      void ensureSeedProducts()
        .then(() => syncSeedImages())
        .catch((error) => {
          console.warn("[seed] bootstrap skipped:", (error as Error).message);
        });
      void fetchPublicProducts(true).catch(() => undefined);
    }
  });
}

startServer();
