export function statusOf(err: unknown): number | undefined {
  return (err as { status?: number }).status;
}

// 429 (rate limit) aur 503 (busy) par hi dobara koshish, baaki errors turant bahar
export async function withRetry<T>(
  fn: () => Promise<T>,
  attempts = 3,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      const status = statusOf(err);
      const retryable = status === 429 || status === 503;
      if (!retryable || attempt >= attempts) {
        throw err;
      }
      const waitMs = 1000 * 2 ** (attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }
}
