import { describe, expect, it } from 'vitest';
import type { Contact, Tag } from '@/types';
import { buildPresetDateRange } from './date-range';
import {
  buildContactsCsv,
  buildContactsExportFilename,
  escapeCsvCell,
  formatPhoneCsvCell,
} from './export-csv';

describe('buildPresetDateRange', () => {
  it('computes this_week (Monday to Sunday) when today is Sunday', () => {
    const sunday = new Date(2026, 11, 20, 14, 0, 0);
    const range = buildPresetDateRange('this_week', sunday);
    expect(range.fromDate).toBe('2026-12-14');
    expect(range.toDate).toBe('2026-12-20');
  });

  it('computes this_week (Monday to Wednesday) mid-week', () => {
    const wed = new Date(2026, 11, 16, 10, 0, 0);
    const range = buildPresetDateRange('this_week', wed);
    expect(range.fromDate).toBe('2026-12-14');
    expect(range.toDate).toBe('2026-12-16');
  });

  it('computes last_week (previous Monday to Sunday)', () => {
    const sunday = new Date(2026, 11, 20, 14, 0, 0);
    const range = buildPresetDateRange('last_week', sunday);
    expect(range.fromDate).toBe('2026-12-07');
    expect(range.toDate).toBe('2026-12-13');
  });

  it('computes this_month (1st of month to today)', () => {
    const sunday = new Date(2026, 11, 20, 14, 0, 0);
    const range = buildPresetDateRange('this_month', sunday);
    expect(range.fromDate).toBe('2026-12-01');
    expect(range.toDate).toBe('2026-12-20');
  });
});

describe('export-csv', () => {
  it('neutralizes formula injection cells', () => {
    expect(escapeCsvCell('=CMD()')).toBe(`"'=CMD()"`);
    expect(escapeCsvCell('+91')).toBe(`"'+91"`);
  });

  it('formats phone numbers to avoid Excel scientific notation', () => {
    expect(formatPhoneCsvCell('919876543210')).toBe('"=""919876543210"""');
  });

  it('builds UTF-8 BOM CSV with Meta Ad attribution and tags', () => {
    const contact: Contact = {
      id: 'c1',
      user_id: 'u1',
      account_id: 'a1',
      phone: '919876543210',
      name: 'राम शर्मा',
      email: 'ram@example.com',
      company: 'eSeva',
      lead_source: 'meta_ad',
      ad_headline: 'Free ID Offer',
      ad_source_id: 'ad_123',
      created_at: '2026-12-20T10:00:00.000Z',
      updated_at: '2026-12-20T10:00:00.000Z',
    };
    const tag: Tag = {
      id: 't1',
      user_id: 'u1',
      name: 'Agent Requested',
      color: '#ef4444',
      created_at: '2026-12-20T09:00:00.000Z',
    };
    const csv = buildContactsCsv([contact], { c1: [tag] });
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('Name,Phone,Email,Company,Lead Source,Ad Headline,Ad Source ID,Tags,Lead Date');
    expect(csv).toContain('"राम शर्मा"');
    expect(csv).toContain('"Meta Ad"');
    expect(csv).toContain('"Agent Requested"');
  });

  it('builds descriptive export filenames', () => {
    const now = new Date(2026, 11, 20, 12, 0, 0);
    expect(
      buildContactsExportFilename({ onlyMetaAds: true, datePreset: 'this_week', now }),
    ).toBe('meta-ads-leads-this-week-2026-12-20.csv');
  });
});
