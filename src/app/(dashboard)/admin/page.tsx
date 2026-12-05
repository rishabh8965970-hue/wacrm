'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import {
  Ban,
  Building2,
  CalendarPlus,
  CheckCircle2,
  Clock,
  CreditCard,
  Crown,
  Gift,
  IndianRupee,
  Loader2,
  MessageSquare,
  PhoneCall,
  Power,
  RefreshCw,
  Search,
  ShieldAlert,
  Tag,
  Trash2,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { AdminCouponsTab } from '@/components/admin/coupons-tab';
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
import {
  DEFAULT_CYCLE_PRICES_INR,
  type BillingPlanId,
  type BillingStatus,
  type CyclePricesInr,
  type EffectiveSubscription,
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
  billing_cycle?: string | null;
  duration_days?: number | null;
  base_amount_paise?: number | null;
  discount_amount_paise?: number | null;
  coupon_code?: string | null;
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

  // Global Signup Default Controls
  const [autoFreeTrial, setAutoFreeTrial] = useState(true);
  const [defaultTrialDays, setDefaultTrialDays] = useState('7');
  const [savingGlobalSettings, setSavingGlobalSettings] = useState(false);

  // Dynamic Plan Pricing Controls (All-in-One Pro Plan)
  const [price3mDraft, setPrice3mDraft] = useState(
    String(DEFAULT_CYCLE_PRICES_INR['3m']),
  );
  const [price6mDraft, setPrice6mDraft] = useState(
    String(DEFAULT_CYCLE_PRICES_INR['6m']),
  );
  const [price12mDraft, setPrice12mDraft] = useState(
    String(DEFAULT_CYCLE_PRICES_INR['12m']),
  );
  const [savingPrices, setSavingPrices] = useState(false);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<TenantFilter>('all');

  // Manage Tenant Dialog State
  const [editingTenant, setEditingTenant] = useState<AdminTenant | null>(null);
  const [planDraft, setPlanDraft] = useState<BillingPlanId>('growth');
  const [statusDraft, setStatusDraft] = useState<BillingStatus>('active');
  const [extraDaysDraft, setExtraDaysDraft] = useState<string>('0');
  const [suspendedDraft, setSuspendedDraft] = useState(false);
  const [reasonDraft, setReasonDraft] = useState('');
  const [savingTenant, setSavingTenant] = useState(false);

  // Delete Tenant Confirmation Dialog State
  const [deletingTenant, setDeletingTenant] = useState<AdminTenant | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingBusy, setDeletingBusy] = useState(false);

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
        platformSettings?: {
          autoFreeTrialEnabled: boolean;
          defaultTrialDays: number;
          planPricesInr?: CyclePricesInr;
        };
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || `Failed to load admin overview (${res.status})`);
      }
      setSummary(data.summary ?? null);
      setTenants(data.tenants ?? []);
      setPayments(data.payments ?? []);
      if (data.platformSettings) {
        setAutoFreeTrial(Boolean(data.platformSettings.autoFreeTrialEnabled));
        setDefaultTrialDays(String(data.platformSettings.defaultTrialDays ?? 7));
        if (data.platformSettings.planPricesInr) {
          setPrice3mDraft(String(data.platformSettings.planPricesInr['3m']));
          setPrice6mDraft(String(data.platformSettings.planPricesInr['6m']));
          setPrice12mDraft(String(data.platformSettings.planPricesInr['12m']));
        }
      }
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

  const handleSaveGlobalTrialSetting = async (
    nextAutoTrial: boolean,
    daysStr: string,
  ) => {
    setSavingGlobalSettings(true);
    try {
      const parsedDays = Math.max(
        1,
        Math.min(Number.parseInt(daysStr || '7', 10) || 7, 365),
      );
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          autoFreeTrialEnabled: nextAutoTrial,
          defaultTrialDays: parsedDays,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        autoFreeTrialEnabled?: boolean;
        defaultTrialDays?: number;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Could not save signup trial setting');
      }
      setAutoFreeTrial(Boolean(data.autoFreeTrialEnabled));
      setDefaultTrialDays(String(data.defaultTrialDays ?? parsedDays));
      toast.success(
        data.autoFreeTrialEnabled
          ? `New signups will get ${data.defaultTrialDays} days Free Trial`
          : 'Auto Free Trial disabled for new signups',
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSavingGlobalSettings(false);
    }
  };

  const handleSavePlanPrices = async (override?: CyclePricesInr) => {
    const p3 = override
      ? override['3m']
      : Math.round(Number(price3mDraft));
    const p6 = override
      ? override['6m']
      : Math.round(Number(price6mDraft));
    const p12 = override
      ? override['12m']
      : Math.round(Number(price12mDraft));

    if (
      !Number.isFinite(p3) ||
      !Number.isFinite(p6) ||
      !Number.isFinite(p12) ||
      p3 < 1 ||
      p6 < 1 ||
      p12 < 1
    ) {
      toast.error('Please enter valid INR amounts (₹1 or above) for all cycles.');
      return;
    }

    setSavingPrices(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planPricesInr: { '3m': p3, '6m': p6, '12m': p12 },
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        planPricesInr?: CyclePricesInr;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Could not update plan prices');
      }
      const next = data.planPricesInr ?? { '3m': p3, '6m': p6, '12m': p12 };
      setPrice3mDraft(String(next['3m']));
      setPrice6mDraft(String(next['6m']));
      setPrice12mDraft(String(next['12m']));
      toast.success(
        `Plan prices saved! (3m: ₹${next['3m'].toLocaleString('en-IN')} · 6m: ₹${next['6m'].toLocaleString('en-IN')} · 12m: ₹${next['12m'].toLocaleString('en-IN')})`,
      );
      await loadOverview(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save plan prices');
    } finally {
      setSavingPrices(false);
    }
  };

  const openManageDialog = (t: AdminTenant) => {
    setEditingTenant(t);
    setPlanDraft(t.effective.planId);
    setStatusDraft(t.effective.status);
    setExtraDaysDraft('0');
    setSuspendedDraft(t.isSuspended);
    setReasonDraft(t.suspendedReason || '');
  };

  const handleSaveTenant = async () => {
    if (!editingTenant) return;
    setSavingTenant(true);
    try {
      const extendDays = Math.max(
        0,
        Number.parseInt(extraDaysDraft || '0', 10) || 0,
      );
      const res = await fetch(`/api/admin/tenants/${editingTenant.accountId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: planDraft,
          status: statusDraft,
          extendDays,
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

  const handleToggleActiveStatus = async (t: AdminTenant) => {
    const nextSuspended = !t.isSuspended;
    try {
      const res = await fetch(`/api/admin/tenants/${t.accountId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          isSuspended: nextSuspended,
          suspendedReason: nextSuspended ? 'Deactivated by Super Admin' : null,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Status update failed');
      toast.success(
        nextSuspended
          ? `${t.workspaceName} ID deactivated`
          : `${t.workspaceName} ID activated`,
      );
      await loadOverview(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action failed');
    }
  };

  const handleQuickTrialAction = async (t: AdminTenant, giveTrial: boolean) => {
    try {
      const trialDays = Math.max(
        1,
        Number.parseInt(defaultTrialDays || '7', 10) || 7,
      );
      const res = await fetch(`/api/admin/tenants/${t.accountId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          giveTrial ? { grantTrialDays: trialDays } : { disableTrial: true },
        ),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Trial update failed');
      toast.success(
        giveTrial
          ? `${trialDays}-day Free Trial granted to ${t.workspaceName}`
          : `Free Trial removed for ${t.workspaceName}`,
      );
      await loadOverview(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action failed');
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

  const handleConfirmDeleteTenant = async () => {
    if (!deletingTenant) return;
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      toast.error('Please type DELETE to confirm');
      return;
    }
    setDeletingBusy(true);
    try {
      const res = await fetch(`/api/admin/tenants/${deletingTenant.accountId}`, {
        method: 'DELETE',
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete workspace');
      }
      toast.success(`Deleted ${deletingTenant.workspaceName} (${deletingTenant.ownerEmail})`);
      setDeletingTenant(null);
      setDeleteConfirmText('');
      await loadOverview(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setDeletingBusy(false);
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
            Activate or deactivate client IDs, decide Free Trials, extend plans with
            custom extra days, or delete accounts permanently.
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

      {/* Global New-Signup Free Trial Control */}
      <Card>
        <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <Gift className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <Label htmlFor="auto-free-trial-switch" className="text-base font-semibold">
                  New Signups Free Trial
                </Label>
                <Badge
                  variant="outline"
                  className={
                    autoFreeTrial
                      ? 'border-[#25D366]/40 bg-[#25D366]/15 text-[#25D366]'
                      : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                  }
                >
                  {autoFreeTrial
                    ? `Enabled (${defaultTrialDays} days)`
                    : 'Disabled (Paid / Manual only)'}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Control whether newly signed-up customers automatically get a Free
                Trial or start expired until you activate their plan or they pay.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-end sm:self-center">
            <div className="flex items-center gap-1.5">
              <Label htmlFor="default-trial-days" className="text-xs text-muted-foreground">
                Trial Days:
              </Label>
              <Input
                id="default-trial-days"
                type="number"
                min={1}
                max={365}
                value={defaultTrialDays}
                onChange={(e) => setDefaultTrialDays(e.target.value)}
                className="h-8 w-18 text-xs"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={savingGlobalSettings}
                onClick={() =>
                  void handleSaveGlobalTrialSetting(autoFreeTrial, defaultTrialDays)
                }
                className="h-8 text-xs"
              >
                Save Days
              </Button>
            </div>

            <Switch
              id="auto-free-trial-switch"
              checked={autoFreeTrial}
              disabled={savingGlobalSettings}
              onCheckedChange={(checked) =>
                void handleSaveGlobalTrialSetting(checked, defaultTrialDays)
              }
            />
          </div>
        </CardContent>
      </Card>

      {/* Dynamic Plan Pricing Control (12m / 6m / 3m) */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <IndianRupee className="h-4 w-4 text-primary" />
                Plan Pricing Controls (ChatStack Pro — All-in-One)
              </CardTitle>
              <CardDescription>
                Increase or decrease subscription prices here — updates{' '}
                <code>/pricing</code>, <code>/billing</code>, coupons, and Razorpay
                checkout immediately.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={savingPrices}
                onClick={() => void handleSavePlanPrices({ ...DEFAULT_CYCLE_PRICES_INR })}
              >
                Reset Defaults
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={savingPrices}
                onClick={() => void handleSavePlanPrices()}
              >
                {savingPrices && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                Save Plan Prices
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5 rounded-lg border border-border bg-muted/20 p-3">
              <Label htmlFor="admin-price-12m" className="text-xs font-semibold">
                12 Months (365 Days) — ₹ INR
              </Label>
              <Input
                id="admin-price-12m"
                type="number"
                min={1}
                max={1000000}
                value={price12mDraft}
                onChange={(e) => setPrice12mDraft(e.target.value)}
              />
              <p className="text-[11px] text-muted-foreground">
                ~₹
                {Math.round(
                  (Number(price12mDraft) || 0) / 12,
                ).toLocaleString('en-IN')}
                /mo effective
              </p>
            </div>

            <div className="space-y-1.5 rounded-lg border border-border bg-muted/20 p-3">
              <Label htmlFor="admin-price-6m" className="text-xs font-semibold">
                6 Months (180 Days) — ₹ INR
              </Label>
              <Input
                id="admin-price-6m"
                type="number"
                min={1}
                max={1000000}
                value={price6mDraft}
                onChange={(e) => setPrice6mDraft(e.target.value)}
              />
              <p className="text-[11px] text-muted-foreground">
                ~₹
                {Math.round(
                  (Number(price6mDraft) || 0) / 6,
                ).toLocaleString('en-IN')}
                /mo effective
              </p>
            </div>

            <div className="space-y-1.5 rounded-lg border border-border bg-muted/20 p-3">
              <Label htmlFor="admin-price-3m" className="text-xs font-semibold">
                3 Months (90 Days) — ₹ INR
              </Label>
              <Input
                id="admin-price-3m"
                type="number"
                min={1}
                max={1000000}
                value={price3mDraft}
                onChange={(e) => setPrice3mDraft(e.target.value)}
              />
              <p className="text-[11px] text-muted-foreground">
                ~₹
                {Math.round(
                  (Number(price3mDraft) || 0) / 3,
                ).toLocaleString('en-IN')}
                /mo effective
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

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
              Trials &amp; Deactivated
            </CardTitle>
            <Clock className="h-4 w-4 text-amber-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary?.activeTrials ?? 0}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              {summary?.expiredCount ?? 0} expired · {summary?.suspendedCount ?? 0}{' '}
              deactivated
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

      {/* Tabs: Workspaces vs Payments vs Coupons */}
      <Tabs defaultValue="workspaces" className="w-full">
        <TabsList className="flex-wrap">
          <TabsTrigger value="workspaces" className="gap-1.5">
            <Users className="h-3.5 w-3.5" />
            Clients &amp; Workspaces ({tenants.length})
          </TabsTrigger>
          <TabsTrigger value="payments" className="gap-1.5">
            <CreditCard className="h-3.5 w-3.5" />
            Razorpay Payments ({payments.length})
          </TabsTrigger>
          <TabsTrigger value="coupons" className="gap-1.5">
            <Tag className="h-3.5 w-3.5" />
            Coupons &amp; Discounts
          </TabsTrigger>
        </TabsList>

        <TabsContent value="workspaces" className="mt-4">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base">All Registered Clients</CardTitle>
                <CardDescription>
                  Activate/deactivate IDs, toggle Free Trial, extend plans with extra
                  days, or delete accounts.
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
                    {chip === 'suspended' ? 'deactivated' : chip}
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
                        <TableHead>Plan &amp; Status</TableHead>
                        <TableHead className="text-right">Controls</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredTenants.map((tenant) => {
                        const isSelf = tenant.accountId === myAccountId;
                        const canControl = !isSelf && !tenant.isSuperAdminOwner;
                        const isOnTrial =
                          tenant.effective.planId === 'trial' &&
                          tenant.effective.status === 'trialing' &&
                          tenant.effective.isActive;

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
                                  {tenant.isSuspended ? (
                                    <Badge
                                      variant="destructive"
                                      className="px-1.5 py-0 text-[10px]"
                                    >
                                      Deactivated ID
                                    </Badge>
                                  ) : (
                                    <Badge
                                      variant="outline"
                                      className="border-[#25D366]/40 bg-[#25D366]/10 px-1.5 py-0 text-[10px] text-[#25D366]"
                                    >
                                      Active ID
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
                                          : isOnTrial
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
                              {canControl ? (
                                <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant={tenant.isSuspended ? 'default' : 'outline'}
                                    title={
                                      tenant.isSuspended
                                        ? 'Activate this ID'
                                        : 'Deactivate this ID'
                                    }
                                    className={cn(
                                      'h-7 px-2 text-xs',
                                      tenant.isSuspended
                                        ? 'bg-[#25D366] text-[#0b141a] hover:bg-[#1ebe5d]'
                                        : 'text-amber-300 hover:text-amber-200',
                                    )}
                                    onClick={() => void handleToggleActiveStatus(tenant)}
                                  >
                                    <Power className="mr-1 h-3 w-3" />
                                    {tenant.isSuspended ? 'Activate' : 'Deactivate'}
                                  </Button>

                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    title={
                                      isOnTrial
                                        ? 'Remove Free Trial'
                                        : `Grant ${defaultTrialDays}d Free Trial`
                                    }
                                    className="h-7 px-2 text-xs"
                                    onClick={() =>
                                      void handleQuickTrialAction(tenant, !isOnTrial)
                                    }
                                  >
                                    <Gift className="mr-1 h-3 w-3 text-amber-400" />
                                    {isOnTrial ? 'End Trial' : 'Give Trial'}
                                  </Button>

                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    title="Extend validity +7 extra days"
                                    className="h-7 px-2 text-xs"
                                    onClick={() => void handleQuickExtend(tenant, 7)}
                                  >
                                    +7d
                                  </Button>

                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="secondary"
                                    className="h-7 px-2.5 text-xs"
                                    onClick={() => openManageDialog(tenant)}
                                  >
                                    Manage
                                  </Button>

                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="destructive"
                                    title="Permanently delete client ID and workspace"
                                    className="h-7 w-7 p-0"
                                    onClick={() => {
                                      setDeletingTenant(tenant);
                                      setDeleteConfirmText('');
                                    }}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              ) : (
                                <Badge variant="secondary" className="text-xs">
                                  Platform Owner
                                </Badge>
                              )}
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
                        <TableHead>Plan &amp; Cycle</TableHead>
                        <TableHead>Coupon</TableHead>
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
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-medium">{p.plan_id}</span>
                              {p.billing_cycle && (
                                <Badge variant="outline" className="text-[10px] uppercase">
                                  {p.billing_cycle}
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-xs">
                            {p.coupon_code ? (
                              <div className="flex flex-col gap-0.5">
                                <Badge variant="secondary" className="w-fit font-mono text-[10px]">
                                  {p.coupon_code}
                                </Badge>
                                {p.discount_amount_paise ? (
                                  <span className="text-[10px] text-emerald-500">
                                    -{formatInr(p.discount_amount_paise)}
                                  </span>
                                ) : null}
                              </div>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className="font-medium">
                            <div>{formatInr(p.amount_paise)}</div>
                            {p.base_amount_paise &&
                              p.base_amount_paise > p.amount_paise && (
                                <div className="text-[10px] text-muted-foreground line-through">
                                  {formatInr(p.base_amount_paise)}
                                </div>
                              )}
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

        <TabsContent value="coupons" className="mt-4">
          <AdminCouponsTab />
        </TabsContent>
      </Tabs>

      {/* Manage Client Plan / Extra Days / Activate-Deactivate Dialog */}
      <Dialog
        open={Boolean(editingTenant)}
        onOpenChange={(open) => {
          if (!open) setEditingTenant(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Manage Client Account &amp; Plan</DialogTitle>
            <DialogDescription>
              {editingTenant?.workspaceName} ({editingTenant?.ownerEmail})
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Subscription Plan / Free Trial</Label>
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
                  <SelectItem value="trial">Free Trial (All-in-One Pro Features)</SelectItem>
                  <SelectItem value="starter">Starter Workspace (Free · No Paid Features)</SelectItem>
                  <SelectItem value="growth">
                    ChatStack Pro All-in-One (₹{Number(price3mDraft || 2999).toLocaleString('en-IN')} / 3m · ₹{Number(price12mDraft || 9599).toLocaleString('en-IN')} / 12m)
                  </SelectItem>
                  {editingTenant?.effective.planId === 'business' && (
                    <SelectItem value="business">
                      ChatStack Pro (Legacy Business)
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Plan Status</Label>
                <Select
                  value={statusDraft}
                  onValueChange={(v) => setStatusDraft((v ?? 'active') as BillingStatus)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="trialing">Trialing (Free Trial ON)</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="expired">Expired (No Trial)</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="custom-extra-days" className="flex items-center gap-1">
                  <CalendarPlus className="h-3.5 w-3.5 text-primary" />
                  Add Extra Days
                </Label>
                <Input
                  id="custom-extra-days"
                  type="number"
                  min={0}
                  max={3650}
                  value={extraDaysDraft}
                  onChange={(e) => setExtraDaysDraft(e.target.value)}
                  placeholder="e.g. 15"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { days: 7, label: '+7d' },
                { days: 15, label: '+15d' },
                { days: 30, label: '+30d' },
                { days: 90, label: '+90d (3m)' },
                { days: 180, label: '+180d (6m)' },
                { days: 365, label: '+365d (12m)' },
              ].map((item) => (
                <button
                  key={item.days}
                  type="button"
                  onClick={() => setExtraDaysDraft(String(item.days))}
                  className={cn(
                    'rounded-md border px-2 py-1 text-xs transition-colors',
                    extraDaysDraft === String(item.days)
                      ? 'border-primary bg-primary/15 text-primary'
                      : 'border-border text-muted-foreground hover:bg-muted hover:text-foreground',
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <div className="space-y-0.5">
                <Label className="flex items-center gap-1.5">
                  <Ban className="h-3.5 w-3.5 text-destructive" />
                  Deactivate Client ID
                </Label>
                <p className="text-xs text-muted-foreground">
                  Blocks login and suspends all CRM &amp; WhatsApp automation access.
                </p>
              </div>
              <Switch
                checked={suspendedDraft}
                onCheckedChange={setSuspendedDraft}
              />
            </div>

            {suspendedDraft && (
              <div className="space-y-1.5">
                <Label>Deactivation Reason (optional)</Label>
                <Input
                  value={reasonDraft}
                  onChange={(e) => setReasonDraft(e.target.value)}
                  placeholder="Overdue invoice / policy violation..."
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

      {/* Permanent Delete ID Confirmation Dialog */}
      <Dialog
        open={Boolean(deletingTenant)}
        onOpenChange={(open) => {
          if (!open) {
            setDeletingTenant(null);
            setDeleteConfirmText('');
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <Trash2 className="h-5 w-5" />
              Delete Client ID Permanently?
            </DialogTitle>
            <DialogDescription>
              This will permanently delete{' '}
              <span className="font-semibold text-foreground">
                {deletingTenant?.workspaceName}
              </span>{' '}
              ({deletingTenant?.ownerEmail}), including their login user, contacts,
              messages, and subscription history. This cannot be undone.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 py-2">
            <Label htmlFor="confirm-delete-input" className="text-xs">
              Type <span className="font-mono font-bold text-destructive">DELETE</span> to
              confirm:
            </Label>
            <Input
              id="confirm-delete-input"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="DELETE"
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setDeletingTenant(null);
                setDeleteConfirmText('');
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={
                deletingBusy || deleteConfirmText.trim().toUpperCase() !== 'DELETE'
              }
              onClick={() => void handleConfirmDeleteTenant()}
            >
              {deletingBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete Permanently
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
        }
