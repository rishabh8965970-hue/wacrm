import type { Contact, Tag } from '@/types';
import { formatLocalDateInput, type ContactDatePreset } from './date-range';

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Quote a cell for RFC 4180 CSV and neutralize spreadsheet formula injection
 * (`=`, `+`, `-`, `@`, tab, CR) on untrusted contact strings.
 */
export function escapeCsvCell(raw: string | null | undefined): string {
  const s = (raw ?? '').replace(/\r\n/g, ' ').replace(/[\r\n]/g, ' ');
  const safe = FORMULA_PREFIX_RE.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Format numeric phone numbers so Excel displays full digits without scientific
 * notation (e.g. `919876543210` instead of `9.19877E+11`).
 */
export function formatPhoneCsvCell(phone: string | null | undefined): string {
  const cleaned = (phone ?? '').trim();
  if (!cleaned) return '""';
  if (/^\+?\d{6,20}$/.test(cleaned)) {
    return `"=""${cleaned}"""`;
  }
  return escapeCsvCell(cleaned);
}

/**
 * Build an Excel-compatible UTF-8 BOM CSV string for filtered contacts.
 */
export function buildContactsCsv(
  contacts: readonly Contact[],
  tagsByContactId: Readonly<Record<string, readonly Tag[]>>,
): string {
  const header = [
    'Name',
    'Phone',
    'Email',
    'Company',
    'Lead Source',
    'Ad Headline',
    'Ad Source ID',
    'Tags',
    'Lead Date',
  ].join(',');

  const lines = contacts.map((c) => {
    const tags = (tagsByContactId[c.id] ?? []).map((t) => t.name).join(', ');
    const leadSource =
      c.lead_source === 'meta_ad'
        ? 'Meta Ad'
        : (c.lead_source || 'Organic / Manual');
    const createdLabel = c.created_at
      ? new Date(c.created_at).toLocaleString('en-IN', {
          year: 'numeric',
          month: 'short',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';

    return [
      escapeCsvCell(c.name),
      formatPhoneCsvCell(c.phone || c.wa_user_id || ''),
      escapeCsvCell(c.email),
      escapeCsvCell(c.company),
      escapeCsvCell(leadSource),
      escapeCsvCell(c.ad_headline),
      escapeCsvCell(c.ad_source_id),
      escapeCsvCell(tags),
      escapeCsvCell(createdLabel),
    ].join(',');
  });

  return `\uFEFF${[header, ...lines].join('\r\n')}`;
}

export function buildContactsExportFilename(opts: {
  onlyMetaAds: boolean;
  datePreset: ContactDatePreset;
  now?: Date;
}): string {
  const prefix = opts.onlyMetaAds ? 'meta-ads-leads' : 'contacts';
  const presetSlug = opts.datePreset.replace(/_/g, '-');
  const dateSlug = formatLocalDateInput(opts.now ?? new Date());
  return `${prefix}-${presetSlug}-${dateSlug}.csv`;
}
