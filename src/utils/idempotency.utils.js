/**
 * Generates a unique idempotency key for safe mutation retries.
 * Uses `crypto.randomUUID()` when available with a timestamp/random fallback.
 */
export function makeIdempotencyKey(prefix = "req") {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
