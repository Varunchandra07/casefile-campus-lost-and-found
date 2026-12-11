type ErrorBody = {
  detail?: unknown;
  error?: { message?: unknown };
};

function isErrorBody(payload: unknown): payload is ErrorBody {
  return typeof payload === "object" && payload !== null;
}

export function parseApiError(payload: unknown, fallback: string): string {
  if (!isErrorBody(payload)) return fallback;
  if (typeof payload.error?.message === "string") return payload.error.message;
  if (typeof payload.detail === "string") return payload.detail;
  return fallback;
}

export async function readApiError(
  response: Response,
  fallback: string,
  invalidBodyFallback = fallback,
): Promise<string> {
  try {
    return parseApiError(await response.json(), fallback);
  } catch {
    return invalidBodyFallback;
  }
}
