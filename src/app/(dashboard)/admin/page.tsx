'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import {
  Ban,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Crown,
  IndianRupee,
  Loader2,
  MessageSquare,
  PhoneCall,
  RefreshCw,
  Search,
  ShieldAlert,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type {
  BillingPlanId,
  BillingStatus,
  EffectiveSubscription,
} from '@/lib/billing/plans';
import { cn } from '@/lib/utils';

interface AdminSummary {
  totalWorkspaces: number;
  totalUsers: number;
  activePaid: number;
  activeTrials: number;
  expiredCount: number;
  suspendedCount: number;
  connectedWhatsAppCount: number;
  totalRevenuePaise: number;
  estimatedMrrPaise: number;
}

interface AdminTenant {
  accountId: string;
  workspaceName: string;
  ownerUserId: string;
  ownerName: string;
  ownerEmail: string;
  isSuperAdminOwner: boolean;
  isSuspended: boolean;
  suspendedReason: string | null;
  memberCount: number;
  contactCount: number;
  conversationCount: number;
  callCount: number;
  whatsappConnected: boolean;
  displayPhoneNumber: string | null;
  callingEnabled: boolean;
  effective: EffectiveSubscription;
  createdAt: string;
}

interface AdminPayment {
  id: string;
  account_id: string;
  workspaceName: string;
  ownerEmail: string;
  plan_id: string;
  amount_paise: number;
  currency: string;
  status: string;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  created_at: string;
}

type TenantFilter = 'all' | 'paid' | 'trial' | 'expired' | 'suspended';

function formatInr(paise: number): string {
  const rupees = Math.round(paise / 100);
  return `₹${rupees.toLocaleString('en-IN')}`;
}

export default function SuperAdminPage() {
  const { profile, profileLoading, accountId: myAccountId } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [tenants, setTenants] = useState<AdminTenant[]>([]);
  const [payments, setPayments] = useState<AdminPayment[]>([]);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<TenantFilter>('all');

  // Manage Tenant Dialog State
  const [editingTenant, setEditingTenant] = useState<AdminTenant | null>(null);
  const [planDraft, setPlanDraft] = useState<BillingPlanId>('growth');
  const [statusDraft, setStatusDraft] = useState<BillingStatus>('active');
  const [extendDaysDraft, setExtendDaysDraft] = useState<string>('0');
  const [suspendedDraft, setSuspendedDraft] = useState(false);
  const [reasonDraft, setReasonDraft] = useState('');
  const [savingTenant, setSavingTenant] = useState(false);

  const loadOverview = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    else setRefreshing(true);
    setError(null);

    try {
      const res = await fetch('/api/admin/overview');
      const data = (await res.json().catch(() => ({}))) as {
        summary?: AdminSummary;
        tenants?: AdminTenant[];
        payments?: AdminPayment[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || `Failed to load admin overview (${res.status})`);
      }
      setSummary(data.summary ?? null);
      setTenants(data.tenants ?? []);
      setPayments(data.payments ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (profileLoading) return;
    if (!profile?.is_super_admin) {
      setLoading(false);
      return;
    }
    void loadOverview(false);
  }, [profileLoading, profile?.is_super_admin, loadOverview]);

  const openManageDialog = (t: AdminTenant) => {
    setEditingTenant(t);
    setPlanDraft(t.effective.planId);
    setStatusDraft(t.effective.status);
    setExtendDaysDraft('0');
    setSuspendedDraft(t.isSuspended);
    setReasonDraft(t.suspendedReason || '');
  };

  const handleSaveTenant = async () => {
    if (!editingTenant) return;
    setSavingTenant(true);
    try {
      const res = await fetch(`/api/admin/tenants/${editingTenant.accountId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: planDraft,
          status: statusDraft,
          extendDays: Number.parseInt(extendDaysDraft || '0', 10) || 0,
          isSuspended: suspendedDraft,
          suspendedReason: suspendedDraft ? reasonDraft : null,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Could not update client');
      }
      toast.success(`Updated ${editingTenant.workspaceName}`);
      setEditingTenant(null);
      await loadOverview(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setSavingTenant(false);
    }
  };

  const handleQuickExtend = async (t: AdminTenant, days: number) => {
    try {
      const res = await fetch(`/api/admin/tenants/${t.accountId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          extendDays: days,
          status: t.effective.planId === 'trial' ? 'trialing' : 'active',
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Extend failed');
      toast.success(`Extended ${t.workspaceName} by +${days} days`);
      await loadOverview(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to extend');
    }
  };

  const filteredTenants = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tenants.filter((t) => {
      if (filter === 'suspended' && !t.isSuspended) return false;
      if (
        filter === 'paid' &&
        (t.isSuspended ||
          !(
            t.effective.status === 'active' &&
            (t.effective.planId === 'growth' || t.effective.planId === 'business')
          ))
      ) {
        return false;
      }
      if (
        filter === 'trial' &&
        (t.isSuspended || t.effective.status !== 'trialing' || !t.effective.isActive)
      ) {
        return false;
      }
      if (
        filter === 'expired' &&
        (t.isSuspended ||
          (t.effective.isActive &&
            t.effective.status !== 'expired' &&
            t.effective.status !== 'cancelled'))
      ) {
        return false;
      }

      if (!q) return true;
      const haystack = [
        t.workspaceName,
        t.ownerName,
        t.ownerEmail,
        t.displayPhoneNumber,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [tenants, filter, search]);

  if (profileLoading || loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!profile?.is_super_admin) {
    return (
      <Card className="mx-auto mt-8 max-w-md border-destructive/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <ShieldAlert className="h-5 w-5" />
            Super Admin Access Required
          </CardTitle>
          <CardDescription>
            This SaaS platform dashboard is restricted to authorized platform owners
            only.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              SaaS Super Admin
            </h1>
            <Badge
              variant="outline"
              className="border-amber-500/40 bg-amber-500/15 text-amber-300"
            >
              <Crown className="mr-1 h-3 w-3" />
              Platform Owner
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Manage all customer workspaces, user signups, subscriptions, free trials,
            and Razorpay revenue across ChatStack.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={refreshing}
          onClick={() => void loadOverview(true)}
        >
          <RefreshCw
            className={cn('mr-2 h-4 w-4', refreshing && 'animate-spin')}
          />
          Refresh
        </Button>
      </div>

      {error && (
        <Card className="border-destructive/40 bg-destructive/10">
          <CardContent className="py-3 text-sm text-destructive">
            {error}
          </CardContent>
        </Card>
      )}

      {/* 4 Overview KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Total Clients / Workspaces
            </CardTitle>
            <Building2 className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary?.totalWorkspaces ?? 0}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              {summary?.totalUsers ?? 0} registered users total
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Active Paid &amp; Est. MRR
            </CardTitle>
            <IndianRupee className="h-4 w-4 text-[#25D366]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatInr(summary?.estimatedMrrPaise ?? 0)}
              <span className="text-xs font-normal text-muted-foreground">/mo</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {summary?.activePaid ?? 0} paying workspaces · Total collected:{' '}
              {formatInr(summary?.totalRevenuePaise ?? 0)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Trials &amp; Expired
            </CardTitle>
            <Clock className="h-4 w-4 text-amber-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary?.activeTrials ?? 0}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              {summary?.expiredCount ?? 0} expired · {summary?.suspendedCount ?? 0}{' '}
              suspended
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              WhatsApp API Connected
            </CardTitle>
            <Wifi className="h-4 w-4 text-sky-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {summary?.connectedWhatsAppCount ?? 0}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Out of {summary?.totalWorkspaces ?? 0} customer workspaces
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs: Workspaces vs Payments */}
      <Tabs defaultValue="workspaces" className="w-full">
        <TabsList>
          <TabsTrigger value="workspaces" className="gap-1.5">
            <Users className="h-3.5 w-3.5" />
            Clients &amp; Workspaces ({tenants.length})
          </TabsTrigger>
          <TabsTrigger value="payments" className="gap-1.5">
            <CreditCard className="h-3.5 w-3.5" />
            Razorpay Payments ({payments.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="workspaces" className="mt-4">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base">All Registered Clients</CardTitle>
                <CardDescription>
                  View signups, active plans, WhatsApp connectivity, and upgrade or
                  extend customer subscriptions.
                </CardDescription>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-60">
                  <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search client, email, phone..."
                    className="h-8 pl-8 text-xs"
                  />
                </div>
                {(
                  ['all', 'paid', 'trial', 'expired', 'suspended'] as TenantFilter[]
                ).map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setFilter(chip)}
                    className={cn(
                      'rounded-full px-2.5 py-1 text-xs font-medium capitalize transition-colors',
                      filter === chip
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </CardHeader>

            <CardContent>
              {filteredTenants.length === 0 ? (
                <div className="py-10 text-center text-sm text-muted-foreground">
                  No workspaces match this filter.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Client / Workspace</TableHead>
                        <TableHead>WhatsApp API</TableHead>
                        <TableHead>Usage</TableHead>
                        <TableHead>Subscription Plan</TableHead>
                        <TableHead className="text-right">Controls</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredTenants.map((tenant) => {
                        const isSelf = tenant.accountId === myAccountId;
                        return (
                          <TableRow key={tenant.accountId}>
                            <TableCell>
                              <div className="flex flex-col">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-medium text-foreground">
                                    {tenant.workspaceName}
                                  </span>
                                  {tenant.isSuperAdminOwner && (
                                    <Badge
                                      variant="outline"
                                      className="border-amber-500/40 bg-amber-500/15 px-1.5 py-0 text-[10px] text-amber-300"
                                    >
                                      Owner
                                    </Badge>
                                  )}
                                  {tenant.isSuspended && (
                                    <Badge
                                      variant="destructive"
                                      className="px-1.5 py-0 text-[10px]"
                                    >
                                      Suspended
                                    </Badge>
                                  )}
                                </div>
                                <span className="text-xs text-muted-foreground">
                                  {tenant.ownerName} · {tenant.ownerEmail}
                                </span>
                                <span className="text-[11px] text-muted-foreground/75">
                                  Joined {format(new Date(tenant.createdAt), 'dd MMM yyyy')}
                                </span>
                              </div>
                            </TableCell>

                            <TableCell>
                              {tenant.whatsappConnected ? (
                                <div className="flex flex-col gap-0.5 text-xs">
                                  <span className="inline-flex items-center gap-1 font-medium text-[#25D366]">
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    Connected
                                  </span>
                                  {tenant.displayPhoneNumber && (
                                    <span className="text-muted-foreground">
                                      {tenant.displayPhoneNumber}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                                  <WifiOff className="h-3.5 w-3.5" />
                                  Not connected
                                </span>
                              )}
                            </TableCell>

                            <TableCell>
                              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                <span className="inline-flex items-center gap-1">
                                  <Users className="h-3 w-3" />
                                  {tenant.memberCount} team · {tenant.contactCount} contacts
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <MessageSquare className="h-3 w-3" />
                                  {tenant.conversationCount} chats
                                </span>
                                {tenant.callCount > 0 && (
                                  <span className="inline-flex items-center gap-1">
                                    <PhoneCall className="h-3 w-3" />
                                    {tenant.callCount} calls
                                  </span>
                                )}
                              </div>
                            </TableCell>

                            <TableCell>
                              <div className="flex flex-col gap-1">
                                <div className="flex items-center gap-1.5">
                                  <Badge
                                    variant="outline"
                                    className={cn(
                                      'text-xs capitalize',
                                      tenant.isSuspended
                                        ? 'border-destructive/40 bg-destructive/15 text-destructive'
                                        : tenant.effective.status === 'active' &&
                                            (tenant.effective.planId === 'growth' ||
                                              tenant.effective.planId === 'business')
                                          ? 'border-[#25D366]/40 bg-[#25D366]/15 text-[#25D366]'
                                          : tenant.effective.status === 'trialing'
                                            ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                                            : 'border-border text-muted-foreground',
                                    )}
                                  >
                                    {tenant.effective.planName}
                                  </Badge>
                                </div>
                                <span className="text-[11px] text-muted-foreground">
                                  {tenant.effective.status === 'trialing' ||
                                  (tenant.effective.status === 'active' &&
                                    tenant.effective.daysRemaining > 0)
                                    ? `${tenant.effective.daysRemaining}d left`
                                    : tenant.effective.status}
                                </span>
                              </div>
                            </TableCell>

                            <TableCell className="text-right">
                              <div className="inline-flex items-center gap-1.5">
                                {!tenant.isSuperAdminOwner && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="h-7 px-2 text-xs"
                                    onClick={() => void handleQuickExtend(tenant, 7)}
                                  >
                                    +7d
                                  </Button>
                                )}
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="secondary"
                                  disabled={isSelf}
                                  className="h-7 px-2.5 text-xs"
                                  onClick={() => openManageDialog(tenant)}
                                >
                                  {isSelf ? 'Current Owner' : 'Manage'}
                                </Button>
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
        </TabsContent>

        <TabsContent value="payments" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">All Razorpay Payments</CardTitle>
              <CardDescription>
                Real-time payment ledger across all SaaS client subscriptions.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {payments.length === 0 ? (
                <div className="py-10 text-center text-sm text-muted-foreground">
                  No Razorpay checkout payments recorded yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Client / Workspace</TableHead>
                        <TableHead>Plan</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Razorpay Reference</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {payments.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell className="text-xs text-muted-foreground">
                            {format(new Date(p.created_at), 'dd MMM yyyy, hh:mm a')}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col">
                              <span className="text-sm font-medium">
                                {p.workspaceName}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {p.ownerEmail}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="text-xs capitalize">
                            {p.plan_id}
                          </TableCell>
                          <TableCell className="font-medium">
                            {formatInr(p.amount_paise)}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={
                                p.status === 'paid'
                                  ? 'border-[#25D366]/40 bg-[#25D366]/15 text-[#25D366]'
                                  : p.status === 'failed'
                                    ? 'border-destructive/40 bg-destructive/15 text-destructive'
                                    : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                              }
                            >
                              {p.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-mono text-[11px] text-muted-foreground">
                            {p.razorpay_payment_id || p.razorpay_order_id || '—'}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Manage Client Plan / Suspension Dialog */}
      <Dialog
        open={Boolean(editingTenant)}
        onOpenChange={(open) => {
          if (!open) setEditingTenant(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Manage Client Subscription</DialogTitle>
            <DialogDescription>
              {editingTenant?.workspaceName} ({editingTenant?.ownerEmail})
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Subscription Plan</Label>
              <Select
                value={planDraft}
                onValueChange={(v) => {
                  const next = (v ?? 'trial') as BillingPlanId;
                  setPlanDraft(next);
                  setStatusDraft(next === 'trial' ? 'trialing' : 'active');
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="trial">7-Day Free Trial (₹0)</SelectItem>
                  <SelectItem value="starter">Starter Workspace (₹0)</SelectItem>
                  <SelectItem value="growth">Growth &amp; Automation (₹999/mo)</SelectItem>
                  <SelectItem value="business">Business &amp; API (₹2,499/mo)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select
                  value={statusDraft}
                  onValueChange={(v) => setStatusDraft((v ?? 'active') as BillingStatus)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="trialing">Trialing</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="expired">Expired</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Extend Validity (Days)</Label>
                <Select value={extendDaysDraft} onValueChange={(v) => setExtendDaysDraft(v ?? '0')}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">No extra days</SelectItem>
                    <SelectItem value="7">+7 Days</SelectItem>
                    <SelectItem value="30">+30 Days</SelectItem>
                    <SelectItem value="90">+90 Days</SelectItem>
                    <SelectItem value="365">+365 Days</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <div className="space-y-0.5">
                <Label className="flex items-center gap-1.5">
                  <Ban className="h-3.5 w-3.5 text-destructive" />
                  Suspend Workspace
                </Label>
                <p className="text-xs text-muted-foreground">
                  Blocks automated broadcasts, flows, and API access for this client.
                </p>
              </div>
              <Switch
                checked={suspendedDraft}
                onCheckedChange={setSuspendedDraft}
              />
            </div>

            {suspendedDraft && (
              <div className="space-y-1.5">
                <Label>Suspension Reason (optional)</Label>
                <Input
                  value={reasonDraft}
                  onChange={(e) => setReasonDraft(e.target.value)}
                  placeholder="Overdue invoice / abuse..."
                />
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingTenant(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={savingTenant}
              onClick={() => void handleSaveTenant()}
            >
              {savingTenant && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
