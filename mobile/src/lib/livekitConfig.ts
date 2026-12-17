/**
 * Validates and normalizes the public LiveKit WebSocket endpoint.
 * Production builds must never silently fall back to a development LiveKit host.
 */
export function resolveLiveKitServerUrl(rawValue?: string): string | null {
  if (typeof rawValue !== 'string') return null;
  const trimmed = rawValue.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'wss:') return null;
  if (!parsed.hostname || parsed.hostname.trim().length === 0) return null;
  if (parsed.username || parsed.password) return null;

  const serialized = parsed.toString();
  if (parsed.pathname === '/' && !parsed.search && !parsed.hash) {
    return serialized.replace(/\/+$/, '');
  }
  return serialized;
}
