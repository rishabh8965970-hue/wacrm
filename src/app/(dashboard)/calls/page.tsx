'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { format } from 'date-fns';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CheckCircle2,
  Clock,
  Loader2,
  MessageSquare,
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneMissed,
  PhoneOff,
  PhoneOutgoing,
  RefreshCw,
  Search,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useCallManager } from '@/components/calls/call-manager-provider';
import { createClient } from '@/lib/supabase/client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { CallAnalyticsSummary } from '@/lib/whatsapp/calling';
import type { AccountMember, WhatsAppCall } from '@/types';
import { cn } from '@/lib/utils';

type FilterTab = 'all' | 'inbound' | 'outbound' | 'completed' | 'missed' | 'rejected';

const STATUS_BADGE: Record<
  WhatsAppCall['status'],
  { label: string; className: string }
> = {
  ringing: {
    label: 'Ringing',
    className: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  },
  pre_accepted: {
    label: 'Connecting',
    className: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
  },
  connected: {
    label: 'Live',
    className: 'border-[#25D366]/50 bg-[#25D366]/15 text-[#25D366]',
  },
  completed: {
    label: 'Completed',
    className: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
  missed: {
    label: 'Missed',
    className: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  },
  rejected: {
    label: 'Declined',
    className: 'border-zinc-500/40 bg-zinc-500/15 text-zinc-300',
  },
  failed: {
    label: 'Failed',
    className: 'border-destructive/40 bg-destructive/15 text-destructive',
  },
};

function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

export default function CallsPage() {
  const { accountId, canEditSettings } = useAuth();
  const {
    incomingCall,
    activeCall,
    acceptIncomingCall,
    rejectIncomingCall,
    hangupActiveCall,
    startOutboundCall,
  } = useCallManager();
  const [supabase] = useState(() => createClient());

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [calls, setCalls] = useState<WhatsAppCall[]>([]);
  const [members, setMembers] = useState<AccountMember[]>([]);
  const [analytics, setAnalytics] = useState<CallAnalyticsSummary | null>(null);

  const [callingEnabled, setCallingEnabled] = useState(false);
  const [callbackEnabled, setCallbackEnabled] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [metaSettingsError, setMetaSettingsError] = useState<string | null>(null);

  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');

  const loadData = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    else setRefreshing(true);

    try {
      const [callsRes, settingsRes] = await Promise.all([
        fetch('/api/whatsapp/calls?days=30'),
        fetch('/api/whatsapp/calling-settings'),
      ]);

      if (callsRes.ok) {
        const data = (await callsRes.json()) as {
          calls: WhatsAppCall[];
          members: AccountMember[];
          analytics: CallAnalyticsSummary;
        };
        setCalls(data.calls ?? []);
        setMembers(data.members ?? []);
        setAnalytics(data.analytics ?? null);
      }

      if (settingsRes.ok) {
        const sData = (await settingsRes.json()) as {
          callingEnabled: boolean;
          callbackPermissionEnabled: boolean;
          metaError?: string | null;
        };
        setCallingEnabled(Boolean(sData.callingEnabled));
        setCallbackEnabled(sData.callbackPermissionEnabled !== false);
        setMetaSettingsError(sData.metaError ?? null);
      }
    } catch (err) {
      console.error('[calls/page] load failed:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  // Live updates when webhook inserts/updates call rows
  useEffect(() => {
    if (!accountId) return;
    const channel = supabase
      .channel(`calls_page:${accountId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'whatsapp_calls',
          filter: `account_id=eq.${accountId}`,
        },
        () => {
          void loadData(true);
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [accountId, supabase, loadData]);

  const handleToggleCalling = async (nextEnabled: boolean) => {
    setSavingSettings(true);
    try {
      const res = await fetch('/api/whatsapp/calling-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled: nextEnabled,
          callbackPermissionEnabled: callbackEnabled,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        code?: number;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Could not update Meta calling setting');
      }
      setCallingEnabled(nextEnabled);
      toast.success(
        nextEnabled
          ? 'WhatsApp Calling enabled on Meta Cloud API'
          : 'WhatsApp Calling disabled',
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAssignAgent = async (callId: string, value: string) => {
    const assignedAgentId = value === 'unassigned' ? null : value;
    try {
      const res = await fetch(`/api/whatsapp/calls/${callId}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'assign',
          assignedAgentId,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        call?: WhatsAppCall;
        error?: string;
      };
      if (!res.ok || !data.call) {
        throw new Error(data.error || 'Failed to assign call');
      }
      setCalls((prev) =>
        prev.map((c) => (c.id === callId ? { ...c, ...data.call } : c)),
      );
      toast.success('Call agent assignment updated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Assignment failed');
    }
  };

  const handleSaveNotes = async (callId: string) => {
    try {
      const res = await fetch(`/api/whatsapp/calls/${callId}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'notes',
          notes: notesDraft,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        call?: WhatsAppCall;
        error?: string;
      };
      if (!res.ok || !data.call) {
        throw new Error(data.error || 'Failed to save notes');
      }
      setCalls((prev) =>
        prev.map((c) => (c.id === callId ? { ...c, ...data.call } : c)),
      );
      setEditingNotesId(null);
      toast.success('Call note saved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed');
    }
  };

  const filteredCalls = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return calls.filter((c) => {
      if (filterTab === 'inbound' && c.direction !== 'inbound') return false;
      if (filterTab === 'outbound' && c.direction !== 'outbound') return false;
      if (
        (filterTab === 'completed' ||
          filterTab === 'missed' ||
          filterTab === 'rejected') &&
        c.status !== filterTab
      ) {
        return false;
      }

      if (!q) return true;
      const haystack = [
        c.contact?.name,
        c.from_number,
        c.to_number,
        c.notes,
        c.wacid,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [calls, filterTab, searchQuery]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            WhatsApp Calling
          </h1>
          <p className="text-sm text-muted-foreground">
            Incoming WebRTC call management, agent call assignment, and call analytics
            (Inbound calls ₹0 Free · Outbound ₹0.3885/min).
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={refreshing}
          onClick={() => void loadData(true)}
        >
          <RefreshCw
            className={cn('mr-2 h-4 w-4', refreshing && 'animate-spin')}
          />
          Refresh
        </Button>
      </div>

      {/* Meta Calling API Controls Card */}
      <Card>
        <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#25D366]/15 text-[#25D366]">
              <PhoneCall className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <Label htmlFor="wa-calling-switch" className="text-base font-semibold">
                  Meta Business Calling API
                </Label>
                <Badge
                  variant="outline"
                  className={
                    callingEnabled
                      ? 'border-[#25D366]/50 bg-[#25D366]/15 text-[#25D366]'
                      : 'border-border text-muted-foreground'
                  }
                >
                  {callingEnabled ? 'Enabled' : 'Disabled'}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Allow customers to voice-call your WhatsApp Business number directly in
                ChatStack Inbox via WebRTC, and let agents call permitted customers back.
              </p>
              {metaSettingsError && (
                <p className="mt-1 text-xs text-amber-400">
                  Meta status note: {metaSettingsError}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 self-end sm:self-center">
            <span className="text-xs text-muted-foreground">
              {savingSettings ? 'Updating Meta...' : callingEnabled ? 'Active' : 'Off'}
            </span>
            <Switch
              id="wa-calling-switch"
              checked={callingEnabled}
              disabled={savingSettings || !canEditSettings}
              onCheckedChange={(checked) => void handleToggleCalling(checked)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Live Ringing / Active Banner */}
      {(incomingCall || activeCall) && (
        <Card className="border-[#25D366]/50 bg-[#25D366]/5">
          <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <PhoneIncoming className="h-5 w-5 animate-pulse text-[#25D366]" />
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {activeCall
                    ? `Active Call: ${activeCall.contact?.name || activeCall.from_number}`
                    : `Incoming Call: ${incomingCall?.contact?.name || incomingCall?.from_number}`}
                </p>
                <p className="text-xs text-muted-foreground">
                  {activeCall
                    ? `Status: ${activeCall.status}`
                    : 'Customer is ringing your WhatsApp number right now'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {incomingCall && !activeCall && (
                <>
                  <Button
                    size="sm"
                    onClick={() => void acceptIncomingCall(incomingCall)}
                    className="bg-[#25D366] text-[#0b141a] hover:bg-[#1ebe5d]"
                  >
                    <Phone className="mr-1.5 h-4 w-4" />
                    Accept Call
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => void rejectIncomingCall(incomingCall)}
                  >
                    <PhoneOff className="mr-1.5 h-4 w-4" />
                    Decline
                  </Button>
                </>
              )}
              {activeCall && (
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => void hangupActiveCall()}
                >
                  <PhoneOff className="mr-1.5 h-4 w-4" />
                  End Call
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Analytics KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Total Calls (30d)
            </CardTitle>
            <PhoneCall className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics?.totalCalls ?? 0}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              {analytics?.inboundCalls ?? 0} Inbound (₹0) ·{' '}
              {analytics?.outboundCalls ?? 0} Outbound
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Answer Rate
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-[#25D366]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {analytics?.answerRatePercent ?? 0}%
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {analytics?.completedCalls ?? 0} answered calls
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Missed Calls
            </CardTitle>
            <PhoneMissed className="h-4 w-4 text-rose-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics?.missedCalls ?? 0}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              {analytics?.rejectedCalls ?? 0} declined · {analytics?.failedCalls ?? 0}{' '}
              failed
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Avg Talk Time
            </CardTitle>
            <Clock className="h-4 w-4 text-sky-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatDuration(analytics?.avgDurationSeconds ?? 0)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Total talk time:{' '}
              {formatDuration(analytics?.totalDurationSeconds ?? 0)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts & Agent Leaderboard */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Daily Call Volume</CardTitle>
            <CardDescription>
              Inbound (Free ₹0) vs Outbound vs Missed calls across the last 14 days
            </CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {analytics && analytics.dailySeries.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.dailySeries}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                  <XAxis dataKey="date" fontSize={11} tickLine={false} />
                  <YAxis allowDecimals={false} fontSize={11} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="inbound" name="Inbound" fill="#25D366" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="outbound" name="Outbound" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="missed" name="Missed" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full flex-col items-center justify-center text-center text-sm text-muted-foreground">
                <PhoneCall className="mb-2 h-8 w-8 opacity-40" />
                <p>No call traffic recorded yet.</p>
                <p className="text-xs">
                  Enable Voice Calls above and receive or place your first WhatsApp call.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserCheck className="h-4 w-4 text-primary" />
              Agent Call Assignment
            </CardTitle>
            <CardDescription>
              Answered & missed calls grouped by assigned team member
            </CardDescription>
          </CardHeader>
          <CardContent>
            {analytics && analytics.byAgent.length > 0 ? (
              <div className="flex flex-col gap-3">
                {analytics.byAgent.map((agent) => (
                  <div
                    key={agent.userId}
                    className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">{agent.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {agent.answered} answered · {agent.missed} missed
                      </p>
                    </div>
                    <Badge variant="secondary">
                      {formatDuration(agent.totalDurationSeconds)}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center text-xs text-muted-foreground">
                <Sparkles className="mb-2 h-6 w-6 opacity-40" />
                Assign incoming or missed calls in the log below to track agent call
                handling.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Call Management Log Table */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Incoming & Outbound Call Queue</CardTitle>
            <CardDescription>
              Assign callbacks to teammates, inspect call status, or jump directly to
              the WhatsApp thread.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-56">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search caller or notes..."
                className="h-8 pl-8 text-xs"
              />
            </div>
            {(
              ['all', 'inbound', 'outbound', 'completed', 'missed', 'rejected'] as FilterTab[]
            ).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilterTab(tab)}
                className={cn(
                  'rounded-full px-2.5 py-1 text-xs font-medium capitalize transition-colors',
                  filterTab === tab
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:text-foreground',
                )}
              >
                {tab}
              </button>
            ))}
          </div>
        </CardHeader>

        <CardContent>
          {filteredCalls.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <PhoneCall className="mb-3 h-9 w-9 text-muted-foreground/40" />
              <p className="text-sm font-medium text-foreground">
                No WhatsApp calls match this view
              </p>
              <p className="mt-1 max-w-md text-xs text-muted-foreground">
                Incoming calls from customers (`₹0`) and outbound WebRTC calls will
                appear here automatically with assignment controls and notes.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Contact / Number</TableHead>
                    <TableHead>Direction</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Assigned Agent</TableHead>
                    <TableHead>Duration</TableHead>
                    <TableHead>Notes</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCalls.map((call) => {
                    const badge = STATUS_BADGE[call.status] ?? STATUS_BADGE.completed;
                    const customerNumber =
                      call.direction === 'inbound'
                        ? call.from_number
                        : call.to_number;
                    const displayName = call.contact?.name || customerNumber;
                    return (
                      <TableRow key={call.id}>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-medium text-foreground">
                              {displayName}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {customerNumber} ·{' '}
                              {format(new Date(call.started_at), 'dd MMM, hh:mm a')}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="inline-flex items-center gap-1.5 text-xs">
                            {call.direction === 'inbound' ? (
                              <>
                                <PhoneIncoming className="h-3.5 w-3.5 text-[#25D366]" />
                                Inbound
                              </>
                            ) : (
                              <>
                                <PhoneOutgoing className="h-3.5 w-3.5 text-sky-400" />
                                Outbound
                              </>
                            )}
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={badge.className}>
                            {badge.label}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Select
                            value={call.assigned_agent_id || 'unassigned'}
                            onValueChange={(v) =>
                              void handleAssignAgent(call.id, v ?? 'unassigned')
                            }
                          >
                            <SelectTrigger className="h-8 w-40 text-xs">
                              <SelectValue placeholder="Unassigned" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="unassigned">Unassigned</SelectItem>
                              {members.map((m) => (
                                <SelectItem key={m.user_id} value={m.user_id}>
                                  {m.full_name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {formatDuration(call.duration_seconds)}
                        </TableCell>
                        <TableCell className="max-w-xs">
                          {editingNotesId === call.id ? (
                            <div className="flex items-center gap-1.5">
                              <Input
                                value={notesDraft}
                                onChange={(e) => setNotesDraft(e.target.value)}
                                className="h-7 text-xs"
                                placeholder="Call outcome..."
                              />
                              <Button
                                size="sm"
                                className="h-7 px-2 text-xs"
                                onClick={() => void handleSaveNotes(call.id)}
                              >
                                Save
                              </Button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNotesId(call.id);
                                setNotesDraft(call.notes || '');
                              }}
                              className="truncate text-left text-xs text-muted-foreground hover:text-foreground"
                            >
                              {call.notes || '+ Add note'}
                            </button>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {customerNumber && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-xs"
                                onClick={() =>
                                  void startOutboundCall({
                                    contactId: call.contact_id ?? undefined,
                                    conversationId: call.conversation_id ?? undefined,
                                    to: customerNumber,
                                    contactName: displayName,
                                  })
                                }
                              >
                                <Phone className="mr-1 h-3 w-3 text-[#25D366]" />
                                Call
                              </Button>
                            )}
                            {call.conversation_id && (
                              <Link
                                href={`/inbox?c=${call.conversation_id}`}
                                className="inline-flex h-7 items-center gap-1 rounded-md border border-border px-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                              >
                                <MessageSquare className="h-3 w-3" />
                                Chat
                              </Link>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
                                }
