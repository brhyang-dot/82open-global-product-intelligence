/**
 * Outbound HTTP for the ingest adapters.
 *
 * Every source is a public government or agency endpoint. Requests carry a real
 * user agent (two of these hosts answer 403 to a bare fetch), a timeout, and at
 * most one retry, because a scheduled run that hammers a regulator's API is the
 * fastest way to lose access for the whole project.
 */

const USER_AGENT =
  'Mozilla/5.0 (compatible; 82SHOPS-RecallIngest/1.0; +https://portal.82shops.com/methodology)';

export interface FetchTextResult {
  ok: boolean;
  status: number;
  body: string;
  contentType: string;
  url: string;
  error?: string;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function fetchText(
  url: string,
  options: { timeoutMs?: number; accept?: string; retries?: number; headers?: Record<string, string> } = {}
): Promise<FetchTextResult> {
  const timeoutMs = options.timeoutMs ?? 45_000;
  const retries = options.retries ?? 1;
  let lastError = '';

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': USER_AGENT,
          Accept: options.accept || '*/*',
          'Accept-Language': 'en',
          ...(options.headers || {}),
        },
        signal: controller.signal,
        redirect: 'follow',
        cache: 'no-store',
      });
      const body = await res.text();
      return {
        ok: res.ok,
        status: res.status,
        body,
        contentType: res.headers.get('content-type') || '',
        url,
      };
    } catch (error) {
      lastError = (error as Error).message;
      if (attempt < retries) await sleep(1_500 * (attempt + 1));
    } finally {
      clearTimeout(timer);
    }
  }
  return { ok: false, status: 0, body: '', contentType: '', url, error: lastError };
}

export async function fetchJson<T>(
  url: string,
  options: { timeoutMs?: number; retries?: number } = {}
): Promise<{ ok: boolean; status: number; json: T | null; error?: string; url: string }> {
  const res = await fetchText(url, {
    timeoutMs: options.timeoutMs ?? 60_000,
    retries: options.retries ?? 1,
    accept: 'application/json',
  });
  if (!res.ok) {
    return { ok: false, status: res.status, json: null, error: res.error || `HTTP ${res.status}`, url };
  }
  try {
    return { ok: true, status: res.status, json: JSON.parse(res.body) as T, url };
  } catch (error) {
    return {
      ok: false,
      status: res.status,
      json: null,
      error: `invalid JSON: ${(error as Error).message}`,
      url,
    };
  }
}
