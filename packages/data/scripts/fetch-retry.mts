/**
 * fetch() for the data scripts. Maven Central rate-limits busy CI runners (HTTP 429),
 * so this retries rate limits, server errors and network failures, waiting as long as
 * Retry-After asks or backing off 2, 4, 8, 16 and 32 seconds. Any other response,
 * a 404 included, is returned at once for the caller to handle.
 */
const ATTEMPTS = 6;

const retryable = (status: number) => status === 429 || status >= 500;

function delay(attempt: number, retryAfter: string | null): number {
  const seconds = Number(retryAfter);
  if (retryAfter && Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds, 120) * 1000;
  return 2 ** attempt * 1000;
}

export async function fetchRetry(url: string, init: RequestInit = {}, userAgent = 'androidboss-data'): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    let res: Response | undefined;
    try {
      res = await fetch(url, { ...init, headers: { 'user-agent': userAgent, ...init.headers } });
    } catch (err) {
      if (attempt >= ATTEMPTS) throw new Error(`${url}: ${(err as Error).message}`);
    }
    if (res && (res.ok || !retryable(res.status) || attempt >= ATTEMPTS)) return res;
    await res?.body?.cancel();
    await new Promise((r) => setTimeout(r, delay(attempt, res?.headers.get('retry-after') ?? null)));
  }
}
