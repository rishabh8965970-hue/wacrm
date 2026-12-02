import type {
  AccountMember,
  CallPermissionStatus,
  WhatsAppCall,
} from '@/types';

const META_CALLING_API_VERSION = 'v24.0';
const META_CALLING_API_BASE = `https://graph.facebook.com/${META_CALLING_API_VERSION}`;

export type MetaCallAction = 'pre_accept' | 'accept' | 'reject' | 'terminate';

export interface MetaCallingConfigPayload {
  status: 'ENABLED' | 'DISABLED';
  call_icon_visibility?: 'DEFAULT' | 'DISABLE_ALL';
  callback_permission_status?: 'ENABLED' | 'DISABLED';
  call_hours?: {
    status: 'ENABLED' | 'DISABLED';
    timezone_id?: string;
    weekly_operating_hours?: Array<{
      day_of_week: string;
      open_time: string;
      close_time: string;
    }>;
  };
}

export interface MetaCallError extends Error {
  status?: number;
  code?: number;
  subcode?: number;
  fbtrace_id?: string;
}

/**
 * Normalize browser-generated SDP strings so Meta's Calling media
 * parser accepts them without rejecting CRLF or lowercase SHA-256 lines.
 */
export function sanitizeSdpForMeta(sdp: string): string {
  const normalizedCrlf = sdp.replace(/\r?\n/g, '\r\n');
  const withFingerprintCase = normalizedCrlf.replace(
    /^a=fingerprint:sha-256\s+/gim,
    'a=fingerprint:SHA-256 ',
  );
  return withFingerprintCase.endsWith('\r\n')
    ? withFingerprintCase
    : `${withFingerprintCase}\r\n`;
}

async function metaCallingFetch<T = Record<string, unknown>>(
  path: string,
  accessToken: string,
  init: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${META_CALLING_API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const metaErr = (data.error ?? {}) as {
      message?: string;
      code?: number;
      error_subcode?: number;
      fbtrace_id?: string;
    };
    const err = new Error(
      metaErr.message || `Meta Calling API error (${res.status})`,
    ) as MetaCallError;
    err.status = res.status;
    err.code = metaErr.code;
    err.subcode = metaErr.error_subcode;
    err.fbtrace_id = metaErr.fbtrace_id;
    throw err;
  }

  return data as T;
}

export async function getMetaCallingSettings(params: {
  phoneNumberId: string;
  accessToken: string;
}) {
  return metaCallingFetch<{
    calling?: MetaCallingConfigPayload;
  }>(`/${params.phoneNumberId}/settings`, params.accessToken, {
    method: 'GET',
  });
}

export async function updateMetaCallingSettings(params: {
  phoneNumberId: string;
  accessToken: string;
  calling: MetaCallingConfigPayload;
}) {
  return metaCallingFetch<{ success?: boolean }>(
    `/${params.phoneNumberId}/settings`,
    params.accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ calling: params.calling }),
    },
  );
}

export async function getMetaCallPermission(params: {
  phoneNumberId: string;
  accessToken: string;
  userWaId: string;
}): Promise<{
  status: CallPermissionStatus;
  raw: Record<string, unknown>;
}> {
  const qs = new URLSearchParams({ user_wa_id: params.userWaId });
  const raw = await metaCallingFetch<Record<string, unknown>>(
    `/${params.phoneNumberId}/call_permissions?${qs.toString()}`,
    params.accessToken,
    { method: 'GET' },
  );

  // Meta returns { permission: { status: "temporary" | "permanent" | ... }, actions: [...] }
  // or direct { status: "granted" | "pending" | "denied" | "expired" }
  const perm = (raw.permission ?? raw) as { status?: string };
  const rawStatus = (perm.status ?? '').toLowerCase();
  let status: CallPermissionStatus = 'unknown';
  if (
    rawStatus === 'granted' ||
    rawStatus === 'temporary' ||
    rawStatus === 'permanent'
  ) {
    status = 'granted';
  } else if (rawStatus === 'pending') {
    status = 'pending';
  } else if (rawStatus === 'denied' || rawStatus === 'rejected') {
    status = 'denied';
  } else if (rawStatus === 'expired') {
    status = 'expired';
  }

  return { status, raw };
}

export async function sendMetaCallPermissionRequest(params: {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  bodyText: string;
}) {
  return metaCallingFetch<{ messages?: Array<{ id: string }> }>(
    `/${params.phoneNumberId}/messages`,
    params.accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: params.to,
        type: 'interactive',
        interactive: {
          type: 'call_permission_request',
          body: {
            text: params.bodyText,
          },
          action: {
            name: 'call_permission_request',
          },
        },
      }),
    },
  );
}

export async function performMetaCallAction(params: {
  phoneNumberId: string;
  accessToken: string;
  callId: string;
  action: MetaCallAction;
  sdpAnswer?: string;
}) {
  const payload: Record<string, unknown> = {
    messaging_product: 'whatsapp',
    call_id: params.callId,
    action: params.action,
  };

  if (
    (params.action === 'pre_accept' || params.action === 'accept') &&
    params.sdpAnswer
  ) {
    payload.session = {
      sdp_type: 'answer',
      sdp: sanitizeSdpForMeta(params.sdpAnswer),
    };
  }

  return metaCallingFetch<{ success?: boolean }>(
    `/${params.phoneNumberId}/calls`,
    params.accessToken,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}

export async function initiateMetaOutboundCall(params: {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  sdpOffer: string;
}) {
  return metaCallingFetch<{ calls?: Array<{ id: string }> }>(
    `/${params.phoneNumberId}/calls`,
    params.accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: params.to,
        action: 'connect',
        session: {
          sdp_type: 'offer',
          sdp: sanitizeSdpForMeta(params.sdpOffer),
        },
      }),
    },
  );
}

export interface CallAnalyticsSummary {
  totalCalls: number;
  inboundCalls: number;
  outboundCalls: number;
  completedCalls: number;
  missedCalls: number;
  rejectedCalls: number;
  failedCalls: number;
  activeCalls: number;
  answerRatePercent: number;
  totalDurationSeconds: number;
  avgDurationSeconds: number;
  dailySeries: Array<{
    date: string;
    inbound: number;
    outbound: number;
    missed: number;
  }>;
  byAgent: Array<{
    userId: string;
    name: string;
    totalAssigned: number;
    answered: number;
    missed: number;
    totalDurationSeconds: number;
  }>;
}

/**
 * Aggregate call volume, answer rate, daily trend, and per-agent
 * assignment metrics from a fetched list of calls.
 */
export function computeCallAnalytics(
  calls: WhatsAppCall[],
  members: AccountMember[] = [],
): CallAnalyticsSummary {
  const memberNameById = new Map<string, string>(
    members.map((m) => [m.user_id, m.full_name || m.email || 'Agent']),
  );

  let inboundCalls = 0;
  let outboundCalls = 0;
  let completedCalls = 0;
  let missedCalls = 0;
  let rejectedCalls = 0;
  let failedCalls = 0;
  let activeCalls = 0;
  let totalDurationSeconds = 0;

  const byDay = new Map<
    string,
    { inbound: number; outbound: number; missed: number }
  >();
  const byAgentMap = new Map<
    string,
    {
      userId: string;
      name: string;
      totalAssigned: number;
      answered: number;
      missed: number;
      totalDurationSeconds: number;
    }
  >();

  for (const call of calls) {
    if (call.direction === 'inbound') inboundCalls++;
    else outboundCalls++;

    if (call.status === 'completed') completedCalls++;
    else if (call.status === 'missed') missedCalls++;
    else if (call.status === 'rejected') rejectedCalls++;
    else if (call.status === 'failed') failedCalls++;
    else activeCalls++;

    const dur = Math.max(0, Number(call.duration_seconds || 0));
    totalDurationSeconds += dur;

    const dayKey = (call.started_at || call.created_at || '').slice(0, 10);
    if (dayKey) {
      const bucket = byDay.get(dayKey) ?? {
        inbound: 0,
        outbound: 0,
        missed: 0,
      };
      if (call.direction === 'inbound') bucket.inbound++;
      else bucket.outbound++;
      if (call.status === 'missed') bucket.missed++;
      byDay.set(dayKey, bucket);
    }

    const agentId = call.answered_by || call.assigned_agent_id;
    if (agentId) {
      const entry = byAgentMap.get(agentId) ?? {
        userId: agentId,
        name: memberNameById.get(agentId) || 'Agent',
        totalAssigned: 0,
        answered: 0,
        missed: 0,
        totalDurationSeconds: 0,
      };
      entry.totalAssigned++;
      if (call.status === 'completed' || call.status === 'connected') {
        entry.answered++;
      } else if (call.status === 'missed') {
        entry.missed++;
      }
      entry.totalDurationSeconds += dur;
      byAgentMap.set(agentId, entry);
    }
  }

  const finishedCount = completedCalls + missedCalls + rejectedCalls;
  const answerRatePercent =
    finishedCount > 0 ? Math.round((completedCalls / finishedCount) * 100) : 0;
  const avgDurationSeconds =
    completedCalls > 0 ? Math.round(totalDurationSeconds / completedCalls) : 0;

  const dailySeries = Array.from(byDay.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-14)
    .map(([date, counts]) => ({ date, ...counts }));

  const byAgent = Array.from(byAgentMap.values()).sort(
    (a, b) => b.totalAssigned - a.totalAssigned,
  );

  return {
    totalCalls: calls.length,
    inboundCalls,
    outboundCalls,
    completedCalls,
    missedCalls,
    rejectedCalls,
    failedCalls,
    activeCalls,
    answerRatePercent,
    totalDurationSeconds,
    avgDurationSeconds,
    dailySeries,
    byAgent,
  };
        }
