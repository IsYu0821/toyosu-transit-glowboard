import type { z } from "zod";

const REQUEST_TIMEOUT_MS = 12_000;
const MAX_ATTEMPTS = 3;
const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);

export class UpstreamError extends Error {
  readonly status: number | undefined;

  constructor(message: string, options: { cause?: unknown; status?: number } = {}) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause });
    this.name = "UpstreamError";
    this.status = options.status;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function retryDelayMs(response: Response | null, attempt: number): number {
  const retryAfter = response?.headers.get("retry-after") ?? null;
  if (retryAfter !== null) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, 5000);
    }
  }
  return Math.min(250 * 2 ** attempt, 2000);
}

async function fetchWithRetry(url: string, accept: string, attempt = 1): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url, {
      headers: {
        accept,
        "user-agent": "toyosu-transit-glowboard/1.0",
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    if (attempt >= MAX_ATTEMPTS) {
      throw new UpstreamError("Upstream request could not be completed", { cause: error });
    }
    await sleep(retryDelayMs(null, attempt));
    return fetchWithRetry(url, accept, attempt + 1);
  }

  if (response.ok) {
    return response;
  }

  if (!RETRYABLE_STATUS.has(response.status) || attempt >= MAX_ATTEMPTS) {
    throw new UpstreamError(`Upstream responded with HTTP ${String(response.status)}`, {
      status: response.status,
    });
  }

  await sleep(retryDelayMs(response, attempt));
  return fetchWithRetry(url, accept, attempt + 1);
}

export async function fetchJson<T>(url: string, schema: z.ZodType<T>): Promise<T> {
  const response = await fetchWithRetry(url, "application/json");
  const body: unknown = await response.json();
  return schema.parse(body);
}

export async function fetchBytes(url: string): Promise<Uint8Array> {
  const response = await fetchWithRetry(
    url,
    "application/x-protobuf, application/octet-stream, */*",
  );
  return new Uint8Array(await response.arrayBuffer());
}
