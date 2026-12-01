'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { BellRing, Loader2, RefreshCw, Send } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import {
  DEFAULT_FOLLOWUP_DELAY_MINUTES,
  DEFAULT_FOLLOWUP_MESSAGE,
  FOLLOWUP_DELAY_PRESETS,
  type FollowupSettings,
} from '@/lib/whatsapp/followup-config';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';

interface FollowupLogItem {
  id: string;
  phone: string;
  contact_name: string | null;
  lead_source: string | null;
  message_text: string;
  status: 'sent' | 'failed';
  error_message: string | null;
  created_at: string;
}

export function AutoFollowupCard() {
  const { canEditSettings, profileLoading } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [runningSweep, setRunningSweep] = useState(false);

  const [enabled, setEnabled] = useState(false);
  const [delayMinutes, setDelayMinutes] = useState(DEFAULT_FOLLOWUP_DELAY_MINUTES);
  const [adOnly, setAdOnly] = useState(false);
  const [message, setMessage] = useState(DEFAULT_FOLLOWUP_MESSAGE);
  const [eligibleCount, setEligibleCount] = useState(0);
  const [logs, setLogs] = useState<FollowupLogItem[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/account/followup', { cache: 'no-store' });
      const data = (await res.json().catch(() => null)) as {
        settings?: FollowupSettings;
        eligibleCount?: number;
        logs?: FollowupLogItem[];
        error?: string;
      } | null;
      if (!res.ok || !data?.settings) {
        if (data?.error) toast.error(data.error);
        return;
      }
      setEnabled(data.settings.followup_enabled);
      setDelayMinutes(data.settings.followup_delay_minutes);
      setAdOnly(data.settings.followup_ad_only);
      setMessage(data.settings.followup_message);
      setEligibleCount(data.eligibleCount ?? 0);
      setLogs(data.logs ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSave() {
    if (!message.trim()) {
      toast.error('Please enter a follow-up message.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/account/followup', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          followup_enabled: enabled,
          followup_delay_minutes: delayMinutes,
          followup_message: message.trim(),
          followup_ad_only: adOnly,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(json.error ?? 'Failed to save follow-up settings');
        return;
      }
      toast.success(
        enabled
          ? '24h Auto Follow-Up saved and enabled (checks every 5 min).'
          : '24h Auto Follow-Up settings saved (paused).',
      );
      void load();
    } finally {
      setSaving(false);
    }
  }

  async function handleRunSweepNow() {
    setRunningSweep(true);
    try {
      const res = await fetch('/api/account/followup', { method: 'POST' });
      const json = (await res.json().catch(() => ({}))) as {
        sent?: number;
        failed?: number;
        eligibleFound?: number;
        error?: string;
      };
      if (!res.ok) {
        toast.error(json.error ?? 'Follow-up sweep failed');
        return;
      }
      toast.success(
        `Sweep done: ${json.sent ?? 0} sent, ${json.failed ?? 0} failed (${json.eligibleFound ?? 0} eligible).`,
      );
      void load();
    } finally {
      setRunningSweep(false);
    }
  }

  const disabled = !canEditSettings || profileLoading || loading;

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-foreground">
            <BellRing className="size-4 text-primary" />
            24h Auto Follow-Up Reminder (₹0 Cost)
          </CardTitle>
          <CardDescription className="mt-1 text-muted-foreground">
            Automatically nudge silent customers inside Meta&apos;s free 24-hour customer service
            window before it expires. Never uses paid templates and sends at most once per customer
            reply.
          </CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs">
            {eligibleCount} eligible now
          </Badge>
          <Button type="button" variant="outline" size="sm" onClick={load} disabled={loading}>
            {loading ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
            Refresh
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-muted/20 px-3.5 py-3">
          <div>
            <Label htmlFor="followup-enabled" className="text-sm font-medium text-foreground">
              Enable automatic 24h follow-up
            </Label>
            <p className="text-xs text-muted-foreground">
              Runs automatically every 5 minutes for open chats within 23h 45m of the customer&apos;s
              last message.
            </p>
          </div>
          <Switch
            id="followup-enabled"
            checked={enabled}
            onCheckedChange={setEnabled}
            disabled={disabled}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Wait before sending reminder</Label>
            <Select
              value={String(delayMinutes)}
              onValueChange={(v) => setDelayMinutes(Number(v))}
              disabled={disabled}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FOLLOWUP_DELAY_PRESETS.map((p) => (
                  <SelectItem key={p.minutes} value={String(p.minutes)}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
            <div>
              <Label htmlFor="followup-ad-only" className="text-xs font-medium text-foreground">
                Only Meta Ad leads
              </Label>
              <p className="text-[11px] text-muted-foreground">
                Send only to Click-to-WhatsApp Ad customers
              </p>
            </div>
            <Switch
              id="followup-ad-only"
              checked={adOnly}
              onCheckedChange={setAdOnly}
              disabled={disabled}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="followup-message" className="text-xs text-muted-foreground">
            Follow-up message (<code className="text-[11px]">{'{{name}}'}</code> inserts contact name)
          </Label>
          <Textarea
            id="followup-message"
            rows={3}
            maxLength={1000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            disabled={disabled}
          />
        </div>

        {canEditSettings && (
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" onClick={handleSave} disabled={saving || loading}>
              {saving && <Loader2 className="size-4 animate-spin" />}
              Save Follow-Up Settings
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleRunSweepNow}
              disabled={runningSweep || loading || eligibleCount === 0}
            >
              {runningSweep ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" />
              )}
              Send Due Reminders Now ({eligibleCount})
            </Button>
          </div>
        )}

        <div className="space-y-2">
          <p className="text-xs font-medium text-foreground">Recent 24h Follow-Up Reminders</p>
          {logs.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border py-5 text-center text-xs text-muted-foreground">
              No automatic follow-up reminders sent yet.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-muted/40 text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Customer</th>
                    <th className="px-3 py-2 font-medium">Source</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                    <th className="px-3 py-2 font-medium">Sent</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {logs.map((row) => (
                    <tr key={row.id}>
                      <td className="px-3 py-2">
                        <div className="font-medium text-foreground">
                          {row.contact_name || row.phone}
                        </div>
                        <div className="font-mono text-[11px] text-muted-foreground">
                          {row.phone}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {row.lead_source === 'meta_ad' ? 'Meta Ad' : 'Organic'}
                      </td>
                      <td className="px-3 py-2">
                        <Badge
                          variant={row.status === 'sent' ? 'default' : 'destructive'}
                          className="text-[11px] capitalize"
                        >
                          {row.status}
                        </Badge>
                        {row.error_message && (
                          <div className="mt-0.5 max-w-[240px] truncate text-[11px] text-destructive">
                            {row.error_message}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {new Date(row.created_at).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
