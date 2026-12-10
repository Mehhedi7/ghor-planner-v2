export async function withFirebaseRetry<T>(
  operation: () => Promise<T>,
  options?: {
    retries?: number;
    delayMs?: number;
    onRetry?: (attempt: number, error: unknown) => void;
  }
): Promise<T> {
  const retries = options?.retries ?? 2;
  const delayMs = options?.delayMs ?? 900;
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt < retries) {
        options?.onRetry?.(attempt + 1, error);
        await new Promise((resolve) =>
          setTimeout(resolve, delayMs * (attempt + 1))
        );
      }
    }
  }

  throw lastError;
}

export function estimateDocSizeBytes(obj: unknown): number {
  try {
    return new Blob([JSON.stringify(obj)]).size;
  } catch {
    return JSON.stringify(obj).length;
  }
}

export const FIRESTORE_SAFE_LIMIT_BYTES = 850_000; // warn before 1 MB Firestore limit
