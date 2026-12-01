import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { runFollowupSweep } from '@/lib/whatsapp/followup';

function isAuthorized(request: Request): boolean | null {
  const expected = process.env.AUTOMATION_CRON_SECRET;
  if (!expected) return null;

  const headerSecret = request.headers.get('x-cron-secret') ?? '';
  const authHeader = request.headers.get('authorization') ?? '';
  const bearer = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const supplied = headerSecret || bearer;

  const suppliedBuf = Buffer.from(supplied);
  const expectedBuf = Buffer.from(expected);
  if (suppliedBuf.length !== expectedBuf.length) return false;
  return timingSafeEqual(suppliedBuf, expectedBuf);
}

export async function GET(request: Request) {
  const auth = isAuthorized(request);
  if (auth === null) {
    return NextResponse.json({ error: 'cron not configured' }, { status: 503 });
  }
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const result = await runFollowupSweep();
  return NextResponse.json(result);
}
