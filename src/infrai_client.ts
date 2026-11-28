const INFRAI_BASE_URL = "https://api.infrai.cc/v1";

type Envelope<T> = {
  ok: boolean;
  data?: T;
  error?: { code?: string; message?: string; [key: string]: unknown };
  metadata?: Record<string, unknown>;
};

export class InfraiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: Envelope<unknown>["error"];

  constructor(
    status: number,
    code: string,
    details: Envelope<unknown>["error"]
  ) {
    super(details?.message ?? code);
    this.name = "InfraiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function apiKey(): string {
  const value = process.env.INFRAI_API_KEY;
  if (!value) throw new Error("INFRAI_API_KEY is required");
  return value;
}

function retryDelay(value: string | null, attempt: number): number {
  if (value) {
    const seconds = Number(value);
    if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
    const date = Date.parse(value);
    if (!Number.isNaN(date)) return Math.max(0, date - Date.now());
  }
  return 250 * 2 ** attempt;
}

async function request<T>(path: string, body: unknown, idempotencyKey: string): Promise<T> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const response = await fetch(`${INFRAI_BASE_URL}${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey()}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey
      },
      body: JSON.stringify(body)
    });

    const envelope = JSON.parse(await response.text()) as Envelope<T>;
    if (!envelope.ok) {
      if (response.status === 429 && attempt < 3) {
        await new Promise((resolve) =>
          setTimeout(resolve, retryDelay(response.headers.get("Retry-After"), attempt))
        );
        continue;
      }
      throw new InfraiError(
        response.status,
        envelope.error?.code ?? "REQUEST_REJECTED",
        envelope.error
      );
    }
    if (response.status >= 500) throw new Error(`Infrai transport status ${response.status}`);
    if (envelope.data === undefined) throw new Error("Infrai response is missing data");
    return envelope.data;
  }
  throw new Error("Retry budget exhausted");
}

export const infrai = {
  account: {
    webhooks: {
      register: (body: {
        url: string;
        events: string[];
        description?: string;
        secret?: string;
      }, idempotencyKey: string) =>
        request<{ id: string }>("/account/webhooks/register", body, idempotencyKey)
    }
  },
  queue: {
    push_subscribe: (queue: string, body: { url: string }, idempotencyKey: string) =>
      request<{ queue: string }>(
        `/queue/push_subscribe/${encodeURIComponent(queue)}`,
        body,
        idempotencyKey
      )
  }
};
