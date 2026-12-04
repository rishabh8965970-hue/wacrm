'use client';

import { BillingSettings } from '@/components/settings/billing-settings';

/**
 * Standalone "Plans & Billing" page so customers can reach plan upgrades,
 * billing-cycle selection (12m / 6m / 3m) and coupon redemption directly
 * from the main sidebar — without digging into Settings.
 * `/settings?tab=billing` keeps working for existing deep links.
 */
export default function BillingPage() {
  return (
    <div className="mx-auto w-full max-w-6xl">
      <BillingSettings />
    </div>
  );
}
