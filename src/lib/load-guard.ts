export type LoadErrorKind = "network" | "server";

export class TimeoutError extends Error {}

/** Fail a request that hangs, so a slow network still reaches the error screen. */
export function withTimeout<T>(work: PromiseLike<T>, ms = 12_000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new TimeoutError("Request timed out")), ms);
    Promise.resolve(work)
      .then(resolve, reject)
      .finally(() => clearTimeout(timer));
  });
}

export function errorKind(error: unknown): LoadErrorKind {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return "network";
  if (error instanceof TimeoutError) return "network";
  const message = String((error as { message?: unknown } | null)?.message ?? error);
  return /failed to fetch|load failed|networkerror|timed out|abort/i.test(message)
    ? "network"
    : "server";
}
