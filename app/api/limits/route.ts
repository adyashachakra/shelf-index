import { USER_MESSAGES } from '@/lib/config';
import { logEvent, safeErrorMessage } from '@/lib/log';
import { auditAvailability } from '@/lib/quota/availability';
import { allowRequest, clientIp } from '@/lib/throttle';

// GET /api/limits : whether an audit could start today, for the counter above the audit form. Read-only.

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET(request: Request): Promise<Response> {
  // Speed bump so page views cannot eat the free Redis command allowance.
  const ip = clientIp(request);
  if (!allowRequest(`limits:${ip}`, 20, 60_000) || !allowRequest('limits:all', 300, 60_000)) {
    return Response.json({ available: false }, { status: 429, headers: NO_STORE });
  }
  try {
    const availability = await auditAvailability(ip);
    if (!availability) return Response.json({ available: false }, { headers: NO_STORE });
    // For the two limits that are not about today's audit count, the visitor sees the start route's own message.
    const message =
      availability.blocked === 'monthly' ? USER_MESSAGES.monthlyLimit : availability.blocked === 'gemini' ? USER_MESSAGES.geminiDaily : null;
    return Response.json({ available: true, ...availability, message }, { headers: NO_STORE });
  } catch (err) {
    logEvent('limits_unavailable', { error: safeErrorMessage(err) });
    return Response.json({ available: false }, { headers: NO_STORE });
  }
}
