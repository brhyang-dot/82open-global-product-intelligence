import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";

const PILOT_PRODUCT_IDS = [
  "omron-e2e-x2d1-n",
  "fluke-87v-multimeter",
  "makita-dhp486z-drill",
  "skf-6205-2rsh",
  "smc-sy5120-5lzd-01",
  "siemens-logo8-24rce",
  "mitsubishi-fr-e800",
  "keyence-iv3-g500ca",
  "keysight-dsox1204g",
  "rigol-ds1054z",
  "meanwell-lrs-350-24",
  "bosch-gll-3-80-cg",
  "milwaukee-m18-fmtiw2f12",
  "hilti-te-6-a22",
  "noctua-nf-a12x25-pwm",
  "skf-6205-2z",
  "omron-e2e-x3d1-n"
];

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

function getTrustedBaseUrl(req: express.Request): string {
  const configuredAppUrl = process.env.APP_URL;
  if (configuredAppUrl && configuredAppUrl !== "MY_APP_URL") {
    try {
      const parsed = new URL(configuredAppUrl);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return `${parsed.protocol}//${parsed.host}`;
      }
    } catch {
      // Fall back to validated host header below
    }
  }
  const rawHost = (req.get("host") || "").trim();
  const isSafeHost = /^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(rawHost);
  const host = isSafeHost ? rawHost : "portal.82shops.com";
  const protocol = req.secure || req.headers["x-forwarded-proto"] === "https" ? "https" : "http";
  return `${protocol}://${host}`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

// Sliding-window per-IP rate limiter for server-side Gemini endpoints
const AI_RATE_LIMIT_WINDOW_MS = 60_000;
const AI_RATE_LIMIT_MAX_REQUESTS = 25;
const aiRateLimitMap = new Map<string, number[]>();

function aiRateLimiter(req: express.Request, res: express.Response, next: express.NextFunction) {
  const clientIp = req.ip || req.socket.remoteAddress || "unknown";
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
    res.status(429).json({
      error: "Too many AI requests from this address. Please wait a minute and try again.",
    });
    return;
  }

  recentHits.push(now);
  aiRateLimitMap.set(clientIp, recentHits);
  next();
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  // Baseline security headers (iframe-compatible for preview environments)
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("X-DNS-Prefetch-Control", "off");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    next();
  });

  app.use(express.json({ limit: "6mb" }));

  // 1. Dynamic robots.txt for open search indexing
  app.get("/robots.txt", (req, res) => {
    const baseUrl = getTrustedBaseUrl(req);

    const robots = `# 82SHOPS Open Global Product Intelligence (portal.82shops.com)
User-agent: Googlebot
Allow: /

User-agent: Googlebot-Image
Allow: /

User-agent: Yeti
Allow: /

User-agent: Bingbot
Allow: /

User-agent: Daumoa
Allow: /

User-agent: *
Allow: /
Crawl-delay: 1

Sitemap: ${baseUrl}/sitemap.xml
`;
    res.header("Content-Type", "text/plain; charset=utf-8");
    res.send(robots);
  });

  // 2. Dynamic sitemap.xml with clean canonical product & language URLs
  app.get("/sitemap.xml", (req, res) => {
    const baseUrl = getTrustedBaseUrl(req);
    const today = new Date().toISOString().split("T")[0];

    const staticUrls = [
      { loc: `${baseUrl}/`, lastmod: today, changefreq: "daily", priority: "1.0" },
      { loc: `${baseUrl}/?view=submit`, lastmod: today, changefreq: "weekly", priority: "0.8" },
      { loc: `${baseUrl}/?view=compare`, lastmod: today, changefreq: "weekly", priority: "0.7" },
      { loc: `${baseUrl}/?view=methodology`, lastmod: today, changefreq: "monthly", priority: "0.7" },
      { loc: `${baseUrl}/?view=knowledge`, lastmod: today, changefreq: "monthly", priority: "0.8" }
    ];

    const productUrls = PILOT_PRODUCT_IDS.flatMap((id) => [
      { loc: `${baseUrl}/?product=${id}&lang=ko`, lastmod: today, changefreq: "weekly", priority: "0.9" },
      { loc: `${baseUrl}/?product=${id}&lang=en`, lastmod: today, changefreq: "weekly", priority: "0.9" }
    ]);

    const xmlItems = [...staticUrls, ...productUrls]
      .map(
        (u) => `  <url>
    <loc>${escapeXml(u.loc)}</loc>
    <lastmod>${escapeXml(u.lastmod)}</lastmod>
    <changefreq>${escapeXml(u.changefreq)}</changefreq>
    <priority>${escapeXml(u.priority)}</priority>
  </url>`
      )
      .join("\n");

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${xmlItems}
</urlset>`;

    res.header("Content-Type", "application/xml; charset=utf-8");
    res.send(xml);
  });

  // 3. Health Check
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", platform: "82SHOPS Open Product Intelligence" });
  });

  // 4. Open Public Knowledge API Schema Discovery
  app.get("/api/products/schema", (_req, res) => {
    res.json({
      schemaVersion: "2.0",
      license: "Bibliographic links & summaries open under CC BY-SA 4.0; original manuals remain property of respective manufacturers.",
      pilotProductCount: PILOT_PRODUCT_IDS.length,
      productIds: PILOT_PRODUCT_IDS
    });
  });

  // 5. AI Extraction Endpoint (URL Context / Datasheet Text / PDF -> Structured Draft)
  app.post("/api/products/extract", aiRateLimiter, async (req, res) => {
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
            description: "Exactly one of: industrial_components, electronics_instruments, tools_maintenance, repair_parts"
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
3. Classify category strictly as one of: industrial_components, electronics_instruments, tools_maintenance, repair_parts.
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
      res.json({ draft: parsed });
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg === "GEMINI_API_KEY_NOT_CONFIGURED") {
        res.status(503).json({
          error: "Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable AI extraction.",
        });
        return;
      }
      console.error("AI extract error:", error);
      res.status(502).json({ error: `Extraction failed: ${msg}` });
    }
  });

  // 6. Source-Grounded Product Technical Q&A Endpoint
  app.post("/api/products/ask", aiRateLimiter, async (req, res) => {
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

      const targetLangName = lang === "en" ? "English" : lang === "ja" ? "Japanese" : lang === "vi" ? "Vietnamese" : "Korean";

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
      res.json(parsed);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg === "GEMINI_API_KEY_NOT_CONFIGURED") {
        res.status(503).json({
          error: "Gemini API key is not configured on the server. Check Settings > Secrets.",
        });
        return;
      }
      console.error("AI ask error:", error);
      res.status(502).json({ error: `Q&A request failed: ${msg}` });
    }
  });

  // 7. Transparent Multilingual Translation Draft Endpoint
  app.post("/api/products/translate", aiRateLimiter, async (req, res) => {
    try {
      const { name, summary, specs, targetLanguage } = req.body ?? {};
      const cleanName = typeof name === "string" ? name.trim().slice(0, 300) : "";
      const cleanSummary = typeof summary === "string" ? summary.trim().slice(0, 3000) : "";
      const cleanTarget = typeof targetLanguage === "string" ? targetLanguage.trim() : "";

      if (!cleanName || !cleanSummary || !["ko", "en", "ja", "vi"].includes(cleanTarget)) {
        res.status(400).json({ error: "Valid product name, summary, and supported targetLanguage are required." });
        return;
      }

      const cleanSpecs = Array.isArray(specs)
        ? specs.slice(0, 25).map((s: unknown) => String(s).slice(0, 120))
        : [];

      const ai = getGeminiClient();
      const langNames: Record<string, string> = {
        ko: "Korean",
        en: "English",
        ja: "Japanese",
        vi: "Vietnamese",
      };
      const targetName = langNames[cleanTarget] || "English";

      const translationSchema = {
        type: Type.OBJECT,
        properties: {
          translatedName: { type: Type.STRING },
          translatedSummary: { type: Type.STRING },
          translatedSpecLabels: {
            type: Type.ARRAY,
            items: { type: Type.STRING }
          },
          safetyNotice: { type: Type.STRING }
        },
        required: ["translatedName", "translatedSummary", "translatedSpecLabels", "safetyNotice"]
      };

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Translate into ${targetName}. Keep ALL model numbers, units, and standards unchanged.\n\nName: ${cleanName}\nSummary: ${cleanSummary}\nSpec labels: ${JSON.stringify(cleanSpecs)}`,
        config: {
          systemInstruction:
            "Translate technical product descriptions accurately into the requested language. Preserve all model codes, part numbers, and SI units identically. Include a brief notice stating this is an unreviewed AI translation draft.",
          responseMimeType: "application/json",
          responseSchema: translationSchema,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      res.json({
        ...parsed,
        targetLanguage,
        generatedAt: new Date().toISOString().split("T")[0],
        reviewStatus: "unreviewed_ai_draft",
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg === "GEMINI_API_KEY_NOT_CONFIGURED") {
        res.status(503).json({
          error: "Gemini API key is not configured on the server. Check Settings > Secrets.",
        });
        return;
      }
      console.error("AI translate error:", error);
      res.status(502).json({ error: `Translation failed: ${msg}` });
    }
  });

  // Vite middleware for development vs static dist for production
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`82SHOPS Open Product Intelligence server running on port ${PORT}`);
  });
}

startServer();
