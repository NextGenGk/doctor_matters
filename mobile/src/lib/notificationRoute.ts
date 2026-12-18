import type { Href } from 'expo-router';

/**
 * Maps notification payloads (URLs or data types) to their matching mobile screens.
 */
export function toMobileNotificationHref(
  url?: string | null,
  data?: Record<string, any> | null,
): Href | null {
  // If video call notification with appointment ID. The doctor app uses a
  // single video-call screen that reads `aid` from query params.
  if (data?.type === 'video_call' && data?.aid) {
    return `/video-call?aid=${encodeURIComponent(String(data.aid))}` as Href;
  }

  if (data?.type === 'prescription') {
    return '/(dashboard)/prescriptions' as Href;
  }

  if (data?.type === 'payment' || data?.type === 'wallet' || data?.type === 'payout') {
    return '/(dashboard)/finance' as Href;
  }

  if (!url) {
    return '/(dashboard)' as Href;
  }

  const trimmed = url.trim();
  if (!trimmed) return '/(dashboard)' as Href;

  if (trimmed === '/dashboard' || trimmed === '/dashboard/') {
    return '/(dashboard)' as Href;
  }

  const withoutDashboard = trimmed.startsWith('/dashboard')
    ? trimmed.slice('/dashboard'.length)
    : trimmed;

  const path = withoutDashboard.startsWith('/')
    ? withoutDashboard
    : `/${withoutDashboard}`;

  if (path === '/appointments' || path.startsWith('/appointments/')) {
    return '/(dashboard)' as Href;
  }

  if (path === '/notifications' || path.startsWith('/notifications/')) {
    return '/(dashboard)' as Href;
  }

  const videoCallMatch = path.match(/^\/video-call\/([^/]+)$/);
  if (videoCallMatch) {
    return `/video-call?aid=${encodeURIComponent(decodeURIComponent(videoCallMatch[1]))}` as Href;
  }

  return path as Href;
}
