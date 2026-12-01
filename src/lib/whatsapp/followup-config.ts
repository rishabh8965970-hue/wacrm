export const MIN_FOLLOWUP_DELAY_MINUTES = 15;
export const MAX_FOLLOWUP_DELAY_MINUTES = 1380; // 23 hours (safe inside 24h Meta window)
export const DEFAULT_FOLLOWUP_DELAY_MINUTES = 180; // 3 hours
export const WINDOW_SAFETY_MINUTES = 23 * 60 + 45; // 23h 45m buffer before 24h expiry
export const REPLY_COOLDOWN_MINUTES = 30; // Wait at least 30m after last agent/AI reply

export const DEFAULT_FOLLOWUP_MESSAGE =
  'Namaste {{name}}! Kya aapko apni enquiry (eseva.pro) ke baare me aage process karwana hai? Hamari team abhi aapki madad ke liye available hai.';

export const FOLLOWUP_DELAY_PRESETS = [
  { minutes: 15, label: '15 minutes (Quick test)' },
  { minutes: 60, label: '1 hour' },
  { minutes: 120, label: '2 hours' },
  { minutes: 180, label: '3 hours (Recommended)' },
  { minutes: 360, label: '6 hours' },
  { minutes: 720, label: '12 hours' },
  { minutes: 1200, label: '20 hours' },
] as const;

export interface FollowupSettings {
  followup_enabled: boolean;
  followup_delay_minutes: number;
  followup_message: string;
  followup_ad_only: boolean;
}

export function parseFollowupDelayMinutes(raw: unknown): number | null {
  const n = Math.floor(Number(raw));
  if (!Number.isFinite(n) || n < MIN_FOLLOWUP_DELAY_MINUTES || n > MAX_FOLLOWUP_DELAY_MINUTES) {
    return null;
  }
  return n;
}
