'use client';

import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import {
  Check,
  Copy,
  Loader2,
  Percent,
  Plus,
  RefreshCw,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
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
import {
  BILLING_CYCLE_LIST,
  BILLING_CYCLES,
  type BillingCycleId,
  type PaidPlanId,
} from '@/lib/billing/plans';
import type { BillingCouponRow, CouponDiscountType } from '@/lib/billing/coupons';
import { cn } from '@/lib/utils';

const PAID_PLAN_OPTIONS: { id: PaidPlanId; label: string }[] = [
  { id: 'growth', label: 'Growth' },
  { id: 'business', label: 'Business' },
];

function generateRandomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `CHAT-${suffix}`;
}

export function AdminCouponsTab() {
  const [coupons, setCoupons] = useState<BillingCouponRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Create form state
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<CouponDiscountType>('percent');
  const [discountValue, setDiscountValue] = useState('20');
  const [selectedPlans, setSelectedPlans] = useState<PaidPlanId[]>([
    'growth',
    'business',
  ]);
  const [selectedCycles, setSelectedCycles] = useState<BillingCycleId[]>([
    '12m',
    '6m',
    '3m',
  ]);
  const [maxUses, setMaxUses] = useState('');
  const [expiresDate, setExpiresDate] = useState('');

  const loadCoupons = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/coupons', { cache: 'no-store' });
      const data = (await res.json()) as {
        coupons?: BillingCouponRow[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error ?? 'Failed to load coupons');
      }
      setCoupons(data.coupons ?? []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load coupons');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCoupons();
  }, [loadCoupons]);

  function togglePlan(planId: PaidPlanId) {
    setSelectedPlans((prev) =>
      prev.includes(planId)
        ? prev.length > 1
          ? prev.filter((p) => p !== planId)
          : prev
        : [...prev, planId],
    );
  }

  function toggleCycle(cycleId: BillingCycleId) {
    setSelectedCycles((prev) =>
      prev.includes(cycleId)
        ? prev.length > 1
          ? prev.filter((c) => c !== cycleId)
          : prev
        : [...prev, cycleId],
    );
  }

  async function handleCreateCoupon(e: React.FormEvent) {
    e.preventDefault();
    const cleanedCode = code.trim().toUpperCase();
    if (cleanedCode.length < 3) {
      toast.error('Coupon code must be at least 3 characters.');
      return;
    }

    const numericValue = Number(discountValue);
    if (!Number.isFinite(numericValue) || numericValue <= 0) {
      toast.error('Please enter a valid discount value greater than 0.');
      return;
    }

    if (discountType === 'percent' && numericValue > 100) {
      toast.error('Percentage discount cannot exceed 100%.');
      return;
    }

    setCreating(true);
    try {
      const res = await fetch('/api/admin/coupons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: cleanedCode,
          description: description.trim() || null,
          discountType,
          discountValue: numericValue,
          applicablePlans: selectedPlans,
          applicableCycles: selectedCycles,
          maxUses: maxUses.trim() ? Number(maxUses) : null,
          expiresAt: expiresDate
            ? new Date(`${expiresDate}T23:59:59Z`).toISOString()
            : null,
        }),
      });
      const data = (await res.json()) as {
        coupon?: BillingCouponRow;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error ?? 'Failed to create coupon');
      }

      toast.success(`Coupon ${data.coupon?.code ?? cleanedCode} created!`);
      setCode('');
      setDescription('');
      setMaxUses('');
      setExpiresDate('');
      await loadCoupons();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create coupon');
    } finally {
      setCreating(false);
    }
  }

  async function handleToggleActive(coupon: BillingCouponRow, nextActive: boolean) {
    setTogglingId(coupon.id);
    try {
      const res = await fetch(`/api/admin/coupons/${coupon.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: nextActive }),
      });
      const data = (await res.json()) as {
        coupon?: BillingCouponRow;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error ?? 'Failed to update coupon');
      }
      setCoupons((prev) =>
        prev.map((item) =>
          item.id === coupon.id ? (data.coupon ?? { ...item, is_active: nextActive }) : item,
        ),
      );
      toast.success(
        `${coupon.code} ${nextActive ? 'activated' : 'paused'}`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update coupon');
    } finally {
      setTogglingId(null);
    }
  }

  async function handleDelete(coupon: BillingCouponRow) {
    setDeletingId(coupon.id);
    try {
      const res = await fetch(`/api/admin/coupons/${coupon.id}`, {
        method: 'DELETE',
      });
      const data = (await res.json()) as { deleted?: boolean; error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? 'Failed to delete coupon');
      }
      setCoupons((prev) => prev.filter((item) => item.id !== coupon.id));
      toast.success(`Coupon ${coupon.code} deleted`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete coupon');
    } finally {
      setDeletingId(null);
    }
  }

  async function handleCopyCode(coupon: BillingCouponRow) {
    try {
      await navigator.clipboard.writeText(coupon.code);
      setCopiedId(coupon.id);
      toast.success(`Copied ${coupon.code}`);
      setTimeout(() => {
        setCopiedId((curr) => (curr === coupon.id ? null : curr));
      }, 1800);
    } catch {
      toast.error('Could not copy coupon code');
    }
  }

  return (
    <div className="space-y-4">
      {/* Create Coupon Card */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Tag className="h-4 w-4 text-primary" />
                Create Discount Coupon Code
              </CardTitle>
              <CardDescription>
                Generate percentage or flat ₹ INR discount codes for 12-month,
                6-month, or 3-month plans. Customers can apply them at checkout.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCode(generateRandomCode())}
            >
              <Sparkles className="mr-1.5 h-3.5 w-3.5" />
              Auto-Generate Code
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateCoupon} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label htmlFor="coupon-code">Coupon Code</Label>
                <Input
                  id="coupon-code"
                  value={code}
                  onChange={(e) =>
                    setCode(
                      e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''),
                    )
                  }
                  placeholder="e.g. WELCOME20"
                  maxLength={32}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="discount-type">Discount Type</Label>
                <Select
                  value={discountType}
                  onValueChange={(val) =>
                    setDiscountType(val as CouponDiscountType)
                  }
                >
                  <SelectTrigger id="discount-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percent">Percentage (% Off)</SelectItem>
                    <SelectItem value="fixed_inr">Flat Amount (₹ INR Off)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="discount-value">
                  {discountType === 'percent'
                    ? 'Discount (%)'
                    : 'Discount Amount (₹ INR)'}
                </Label>
                <Input
                  id="discount-value"
                  type="number"
                  min={1}
                  max={discountType === 'percent' ? 100 : 100000}
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  placeholder={discountType === 'percent' ? '20' : '1000'}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="coupon-max-uses">Max Redemptions (Optional)</Label>
                <Input
                  id="coupon-max-uses"
                  type="number"
                  min={1}
                  value={maxUses}
                  onChange={(e) => setMaxUses(e.target.value)}
                  placeholder="Unlimited"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Applicable Plans</Label>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {PAID_PLAN_OPTIONS.map((plan) => {
                    const active = selectedPlans.includes(plan.id);
                    return (
                      <Button
                        key={plan.id}
                        type="button"
                        size="sm"
                        variant={active ? 'default' : 'outline'}
                        onClick={() => togglePlan(plan.id)}
                        className="h-7 text-xs"
                      >
                        {plan.label}
                      </Button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Applicable Billing Cycles</Label>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {BILLING_CYCLE_LIST.map((cycleId) => {
                    const active = selectedCycles.includes(cycleId);
                    return (
                      <Button
                        key={cycleId}
                        type="button"
                        size="sm"
                        variant={active ? 'default' : 'outline'}
                        onClick={() => toggleCycle(cycleId)}
                        className="h-7 text-xs"
                      >
                        {BILLING_CYCLES[cycleId].label}
                      </Button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="coupon-expires">Expiry Date (Optional)</Label>
                <Input
                  id="coupon-expires"
                  type="date"
                  value={expiresDate}
                  onChange={(e) => setExpiresDate(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="coupon-description">
                  Internal / Checkout Note (Optional)
                </Label>
                <Input
                  id="coupon-description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Diwali Launch Offer / VIP Partner 25% Discount"
                />
              </div>
              <Button type="submit" disabled={creating} className="shrink-0">
                {creating ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="mr-1.5 h-4 w-4" />
                )}
                Create Coupon
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Existing Coupons Table */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Percent className="h-4 w-4 text-primary" />
                Manage Coupons ({coupons.length})
              </CardTitle>
              <CardDescription>
                Toggle coupons active/paused, monitor usage counts, or delete
                expired codes.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadCoupons()}
              disabled={loading}
            >
              <RefreshCw
                className={cn('mr-1.5 h-3.5 w-3.5', loading && 'animate-spin')}
              />
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading coupons...
            </div>
          ) : coupons.length === 0 ? (
            <div className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
              No coupons created yet. Use the form above to launch your first
              promo code.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Discount</TableHead>
                    <TableHead>Plans &amp; Cycles</TableHead>
                    <TableHead>Redemptions</TableHead>
                    <TableHead>Expiry</TableHead>
                    <TableHead>Active</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {coupons.map((coupon) => {
                    const isExpired =
                      coupon.expires_at != null &&
                      new Date(coupon.expires_at).getTime() <= Date.now();
                    return (
                      <TableRow key={coupon.id}>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-xs font-bold tracking-wide">
                              {coupon.code}
                            </span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              onClick={() => void handleCopyCode(coupon)}
                              title="Copy code"
                            >
                              {copiedId === coupon.id ? (
                                <Check className="h-3 w-3 text-emerald-600" />
                              ) : (
                                <Copy className="h-3 w-3 text-muted-foreground" />
                              )}
                            </Button>
                          </div>
                          {coupon.description && (
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              {coupon.description}
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="secondary"
                            className="bg-emerald-50 text-emerald-700"
                          >
                            {coupon.discount_type === 'percent'
                              ? `${coupon.discount_value}% OFF`
                              : `₹${coupon.discount_value.toLocaleString('en-IN')} OFF`}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {(coupon.applicable_plans ?? []).map((p) => (
                              <Badge
                                key={p}
                                variant="outline"
                                className="text-[10px] capitalize"
                              >
                                {p}
                              </Badge>
                            ))}
                            {(coupon.applicable_cycles ?? []).map((c) => (
                              <Badge
                                key={c}
                                variant="outline"
                                className="border-primary/30 text-[10px] text-primary"
                              >
                                {c}
                              </Badge>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs">
                          <span className="font-medium">
                            {coupon.used_count}
                          </span>{' '}
                          /{' '}
                          <span className="text-muted-foreground">
                            {coupon.max_uses ?? '∞'}
                          </span>
                        </TableCell>
                        <TableCell className="text-xs">
                          {coupon.expires_at ? (
                            <span
                              className={cn(
                                isExpired && 'font-medium text-rose-600',
                              )}
                            >
                              {format(
                                new Date(coupon.expires_at),
                                'dd MMM yyyy',
                              )}
                              {isExpired ? ' (Expired)' : ''}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">Never</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Switch
                            checked={coupon.is_active}
                            disabled={togglingId === coupon.id}
                            onCheckedChange={(checked) =>
                              void handleToggleActive(coupon, checked)
                            }
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            disabled={deletingId === coupon.id}
                            onClick={() => void handleDelete(coupon)}
                            title="Delete coupon"
                          >
                            {deletingId === coupon.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                          </Button>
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
