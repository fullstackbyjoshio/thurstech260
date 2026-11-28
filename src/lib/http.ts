/** fetch with timeout + exponential backoff. Safe for the enquiry POST because the server de-duplicates on idempotency_key. */
export async function fetchWithRetry(url: string, init: RequestInit, o: { timeoutMs?: number; retries?: number } = {}) {
  const { timeoutMs = 12000, retries = 3 } = o;
  let last: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...init, signal: ctl.signal });
      clearTimeout(t);
      if (![502, 503, 504].includes(res.status)) return res;
      last = new Error(`HTTP ${res.status}`);
    } catch (e) { clearTimeout(t); last = e; }
    if (attempt < retries) await new Promise((r) => setTimeout(r, 2 ** attempt * 800 + Math.random() * 400));
  }
  throw last;
}
