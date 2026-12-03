export function extractApiError(err: unknown, fallback: string): string {
  const payload = (err as { error?: { message?: string; fieldErrors?: Record<string, string> } })?.error;
  if (!payload) return fallback;
  if (payload.fieldErrors && typeof payload.fieldErrors === 'object') {
    const firstMsg = Object.values(payload.fieldErrors).find((v) => typeof v === 'string' && v.trim().length > 0);
    if (firstMsg) return firstMsg;
  }
  return payload.message?.trim() || fallback;
}
