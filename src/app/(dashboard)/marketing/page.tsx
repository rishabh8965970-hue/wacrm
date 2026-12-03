'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import {
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Link2,
  Loader2,
  MessageCircle,
  QrCode,
  RotateCcw,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { generateQrSvg, getQrMatrix } from '@/lib/marketing/qr';
import type { MarketingWidgetConfig } from '@/types';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

interface OptedOutContactRow {
  id: string;
  name: string | null;
  phone: string;
  opted_out_at: string | null;
  opted_out_reason: string | null;
}

const COLOR_PRESETS = [
  { label: 'WhatsApp Green', value: '#25D366' },
  { label: 'Ocean Blue', value: '#2563EB' },
  { label: 'Emerald Dark', value: '#059669' },
  { label: 'Violet', value: '#7C3AED' },
  { label: 'Amber Gold', value: '#D97706' },
];

export default function MarketingPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [accountId, setAccountId] = useState('');
  const [widgetConfig, setWidgetConfig] = useState<MarketingWidgetConfig>({
    enabled: true,
    phone: '',
    businessName: '',
    welcomeTitle: 'Chat with us on WhatsApp',
    greetingText: 'Namaste! Mujhe aapki service ke baare me jaankari chahiye.',
    buttonLabel: 'WhatsApp Chat',
    brandColor: '#25D366',
    position: 'right',
  });

  const [optoutConfirmation, setOptoutConfirmation] = useState(true);
  const [optedOutCount, setOptedOutCount] = useState(0);
  const [optedOutContacts, setOptedOutContacts] = useState<OptedOutContactRow[]>([]);

  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);

  const loadMarketing = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/account/marketing');
      if (!res.ok) throw new Error('Failed to load marketing settings');
      const data = (await res.json()) as {
        accountId: string;
        widgetConfig: MarketingWidgetConfig;
        optoutConfirmationEnabled: boolean;
        optedOutCount: number;
        optedOutContacts: OptedOutContactRow[];
      };
      setAccountId(data.accountId || '');
      setWidgetConfig(data.widgetConfig);
      setOptoutConfirmation(Boolean(data.optoutConfirmationEnabled));
      setOptedOutCount(data.optedOutCount ?? 0);
      setOptedOutContacts(data.optedOutContacts ?? []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Load failed');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMarketing();
  }, [loadMarketing]);

  const cleanPhoneDigits = useMemo(
    () => (widgetConfig.phone || '').replace(/[^\d]/g, ''),
    [widgetConfig.phone],
  );

  const waLink = useMemo(() => {
    const base = `https://wa.me/${cleanPhoneDigits || '917610562646'}`;
    const msg = widgetConfig.greetingText.trim();
    return msg ? `${base}?text=${encodeURIComponent(msg)}` : base;
  }, [cleanPhoneDigits, widgetConfig.greetingText]);

  const qrSvg = useMemo(
    () => generateQrSvg(waLink, { size: 220 }),
    [waLink],
  );

  const embedScriptTag = useMemo(() => {
    const origin =
      typeof window !== 'undefined'
        ? window.location.origin
        : 'https://chatstack.cloud';
    return `<script src="${origin}/api/widget/${accountId}" async></script>`;
  }, [accountId]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/account/marketing', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          widgetConfig,
          optoutConfirmationEnabled: optoutConfirmation,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not save settings');
      toast.success('Marketing & widget settings saved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async (text: string, type: 'link' | 'script') => {
    await navigator.clipboard.writeText(text);
    if (type === 'link') {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } else {
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 1800);
    }
    toast.success('Copied to clipboard');
  };

  const handleDownloadSvg = () => {
    const blob = new Blob([qrSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `whatsapp-qr-${cleanPhoneDigits || 'chatstack'}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPosterPng = () => {
    const matrix = getQrMatrix(waLink);
    const modules = matrix.length;
    const quiet = 4;
    const scale = 12;
    const qrSize = (modules + quiet * 2) * scale;
    const width = Math.max(520, qrSize + 120);
    const height = qrSize + 250;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Poster background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    // Top brand header bar
    ctx.fillStyle = widgetConfig.brandColor || '#25D366';
    ctx.fillRect(0, 0, width, 92);

    ctx.fillStyle = '#0b141a';
    ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      widgetConfig.businessName || 'Chat with us on WhatsApp',
      width / 2,
      46,
    );
    ctx.font = '15px system-ui, -apple-system, sans-serif';
    ctx.fillText('Scan QR Code with your phone camera', width / 2, 74);

    // Draw QR matrix centered
    const startX = Math.floor((width - qrSize) / 2);
    const startY = 124;
    ctx.fillStyle = '#0b141a';
    for (let r = 0; r < modules; r++) {
      for (let c = 0; c < modules; c++) {
        if (matrix[r][c]) {
          ctx.fillRect(
            startX + (c + quiet) * scale,
            startY + (r + quiet) * scale,
            scale,
            scale,
          );
        }
      }
    }

    // Bottom number caption
    ctx.fillStyle = '#374151';
    ctx.font = 'bold 18px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      cleanPhoneDigits ? `+${cleanPhoneDigits}` : 'Scan to start WhatsApp chat',
      width / 2,
      startY + qrSize + 44,
    );
    ctx.fillStyle = '#6b7280';
    ctx.font = '13px system-ui, -apple-system, sans-serif';
    ctx.fillText('Powered by ChatStack WhatsApp CRM', width / 2, startY + qrSize + 74);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `whatsapp-poster-${cleanPhoneDigits || 'chatstack'}.png`;
    a.click();
  };

  const handleResubscribe = async (contactId: string) => {
    try {
      const res = await fetch('/api/account/marketing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'resubscribe', contactId }),
      });
      if (!res.ok) throw new Error('Could not re-subscribe contact');
      toast.success('Contact re-subscribed');
      await loadMarketing();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action failed');
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            WhatsApp Marketing &amp; Opt-Out Compliance
          </h1>
          <p className="text-sm text-muted-foreground">
            Generate Click-to-WhatsApp links, printable QR posters, a 1-line Website
            Chat Widget, and manage automatic STOP opt-outs.
          </p>
        </div>
        <Button onClick={() => void handleSave()} disabled={saving}>
          {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Save Settings
        </Button>
      </div>

      <Tabs defaultValue="qr-links" className="w-full">
        <TabsList>
          <TabsTrigger value="qr-links" className="gap-1.5">
            <QrCode className="h-3.5 w-3.5" />
            Link &amp; QR Poster
          </TabsTrigger>
          <TabsTrigger value="widget" className="gap-1.5">
            <Code2 className="h-3.5 w-3.5" />
            Website Chat Widget
          </TabsTrigger>
          <TabsTrigger value="optout" className="gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" />
            STOP Compliance ({optedOutCount})
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Click-to-WhatsApp Link & Printable QR Poster */}
        <TabsContent value="qr-links" className="mt-4">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Link2 className="h-4 w-4 text-[#25D366]" />
                  Click-to-WhatsApp Link Builder
                </CardTitle>
                <CardDescription>
                  Create a direct WhatsApp chat link and scannable QR code with a
                  pre-filled customer message.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="marketing-phone">
                    WhatsApp Business Number (with country code, e.g. 917610562646)
                  </Label>
                  <Input
                    id="marketing-phone"
                    value={widgetConfig.phone}
                    onChange={(e) =>
                      setWidgetConfig((prev) => ({ ...prev, phone: e.target.value }))
                    }
                    placeholder="917610562646"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="marketing-biz-name">Business / Poster Title</Label>
                  <Input
                    id="marketing-biz-name"
                    value={widgetConfig.businessName}
                    onChange={(e) =>
                      setWidgetConfig((prev) => ({
                        ...prev,
                        businessName: e.target.value,
                      }))
                    }
                    placeholder="Nextgen Technologies"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="marketing-greeting">Pre-filled Greeting Message</Label>
                  <Textarea
                    id="marketing-greeting"
                    rows={3}
                    value={widgetConfig.greetingText}
                    onChange={(e) =>
                      setWidgetConfig((prev) => ({
                        ...prev,
                        greetingText: e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Generated WhatsApp Link</Label>
                  <div className="flex items-center gap-2">
                    <Input readOnly value={waLink} className="font-mono text-xs" />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleCopy(waLink, 'link')}
                    >
                      {copiedLink ? (
                        <Check className="h-4 w-4 text-[#25D366]" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </Button>
                    <a
                      href={waLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center rounded-md border border-border px-2.5 text-xs hover:bg-muted"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <QrCode className="h-4 w-4 text-[#25D366]" />
                  Printable QR Code Poster
                </CardTitle>
                <CardDescription>
                  Customers scan this QR code on your shop desk, packaging, or flyer
                  to message your CRM directly.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col items-center gap-4">
                <div className="overflow-hidden rounded-2xl border border-border bg-white text-center shadow-lg">
                  <div
                    className="px-6 py-3 text-[#0b141a]"
                    style={{ backgroundColor: widgetConfig.brandColor || '#25D366' }}
                  >
                    <p className="text-sm font-bold">
                      {widgetConfig.businessName || 'WhatsApp Support'}
                    </p>
                    <p className="text-[11px] opacity-85">
                      Scan to Chat on WhatsApp
                    </p>
                  </div>
                  <div
                    className="p-4"
                    dangerouslySetInnerHTML={{ __html: qrSvg }}
                  />
                  <div className="pb-3 text-xs font-semibold text-zinc-700">
                    {cleanPhoneDigits ? `+${cleanPhoneDigits}` : '+91 ...'}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button type="button" variant="outline" onClick={handleDownloadSvg}>
                    <Download className="mr-1.5 h-4 w-4" />
                    Download SVG
                  </Button>
                  <Button type="button" onClick={handleDownloadPosterPng}>
                    <Download className="mr-1.5 h-4 w-4" />
                    Download Poster (PNG)
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tab 2: Embeddable 1-Line Website Floating Chat Widget */}
        <TabsContent value="widget" className="mt-4">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <MessageCircle className="h-4 w-4 text-[#25D366]" />
                  Website Floating WhatsApp Widget
                </CardTitle>
                <CardDescription>
                  Add a floating WhatsApp chat bubble to WordPress, Shopify, or any
                  HTML site using a single script tag.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between rounded-lg border border-border p-3">
                  <div>
                    <Label>Enable Website Widget</Label>
                    <p className="text-xs text-muted-foreground">
                      When turned off, embedded sites hide the widget cleanly.
                    </p>
                  </div>
                  <Switch
                    checked={widgetConfig.enabled}
                    onCheckedChange={(v) =>
                      setWidgetConfig((prev) => ({ ...prev, enabled: v }))
                    }
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Button Label</Label>
                    <Input
                      value={widgetConfig.buttonLabel}
                      onChange={(e) =>
                        setWidgetConfig((prev) => ({
                          ...prev,
                          buttonLabel: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Screen Position</Label>
                    <Select
                      value={widgetConfig.position}
                      onValueChange={(v) =>
                        setWidgetConfig((prev) => ({
                          ...prev,
                          position: v === 'left' ? 'left' : 'right',
                        }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="right">Bottom Right</SelectItem>
                        <SelectItem value="left">Bottom Left</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Popup Subtitle</Label>
                  <Input
                    value={widgetConfig.welcomeTitle}
                    onChange={(e) =>
                      setWidgetConfig((prev) => ({
                        ...prev,
                        welcomeTitle: e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Brand Accent Color</Label>
                  <div className="flex flex-wrap gap-2">
                    {COLOR_PRESETS.map((c) => (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() =>
                          setWidgetConfig((prev) => ({ ...prev, brandColor: c.value }))
                        }
                        className={cn(
                          'flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs',
                          widgetConfig.brandColor === c.value
                            ? 'border-foreground bg-muted font-semibold'
                            : 'border-border text-muted-foreground',
                        )}
                      >
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: c.value }}
                        />
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>1-Line Website Embed Code (Paste before &lt;/body&gt;)</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      readOnly
                      value={embedScriptTag}
                      className="font-mono text-xs"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleCopy(embedScriptTag, 'script')}
                    >
                      {copiedScript ? (
                        <Check className="h-4 w-4 text-[#25D366]" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Live Widget Preview */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Live Website Preview</CardTitle>
                <CardDescription>
                  How visitors on your website will see and interact with the widget.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="relative flex h-96 flex-col justify-end rounded-xl border border-border bg-muted/30 p-5">
                  <div
                    className={cn(
                      'flex flex-col gap-3',
                      widgetConfig.position === 'left' ? 'items-start' : 'items-end',
                    )}
                  >
                    <div className="w-72 overflow-hidden rounded-2xl border border-border bg-[#111b21] text-[#e9edef] shadow-xl">
                      <div
                        className="px-4 py-3 text-[#0b141a]"
                        style={{
                          backgroundColor: widgetConfig.brandColor || '#25D366',
                        }}
                      >
                        <p className="text-sm font-bold">
                          {widgetConfig.businessName || 'WhatsApp Support'}
                        </p>
                        <p className="text-[11px] opacity-85">
                          {widgetConfig.welcomeTitle}
                        </p>
                      </div>
                      <div className="space-y-2.5 bg-[#0b141a] p-3">
                        <div className="rounded-lg border border-white/10 bg-[#202c33] p-2.5 text-xs">
                          {widgetConfig.greetingText}
                        </div>
                        <div
                          className="rounded-lg py-2 text-center text-xs font-bold text-[#0b141a]"
                          style={{
                            backgroundColor: widgetConfig.brandColor || '#25D366',
                          }}
                        >
                          Start WhatsApp Chat →
                        </div>
                      </div>
                    </div>

                    <div
                      className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold text-[#0b141a] shadow-lg"
                      style={{
                        backgroundColor: widgetConfig.brandColor || '#25D366',
                      }}
                    >
                      <MessageCircle className="h-4 w-4" />
                      {widgetConfig.buttonLabel || 'WhatsApp Chat'}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tab 3: Automatic STOP / Opt-Out Compliance */}
        <TabsContent value="optout" className="mt-4 space-y-4">
          <Card>
            <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <Label htmlFor="optout-confirm-switch" className="text-base font-semibold">
                      Automatic STOP / Unsubscribe Protection
                    </Label>
                    <Badge variant="outline" className="border-[#25D366]/40 text-[#25D366]">
                      Always Active
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    When a customer sends STOP, UNSUBSCRIBE, CANCEL, or DND, ChatStack
                    automatically marks them opted-out, skips them from all bulk
                    broadcasts &amp; 24h follow-ups, and pauses AI replies.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center">
                <Label htmlFor="optout-confirm-switch" className="text-xs text-muted-foreground">
                  Send Confirmation Reply
                </Label>
                <Switch
                  id="optout-confirm-switch"
                  checked={optoutConfirmation}
                  onCheckedChange={setOptoutConfirmation}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Opted-Out Contacts ({optedOutCount})
              </CardTitle>
              <CardDescription>
                These contacts replied with an opt-out keyword and are blocked from
                automated broadcasts unless they reply START or you re-subscribe them.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {optedOutContacts.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center text-sm text-muted-foreground">
                  <UserCheck className="mb-2 h-8 w-8 text-[#25D366]/50" />
                  <p>No contacts have opted out yet.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Contact</TableHead>
                        <TableHead>Trigger Keyword</TableHead>
                        <TableHead>Opted Out On</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {optedOutContacts.map((c) => (
                        <TableRow key={c.id}>
                          <TableCell>
                            <div className="flex flex-col">
                              <span className="font-medium">
                                {c.name || c.phone}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {c.phone}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="border-rose-500/40 text-rose-300">
                              {c.opted_out_reason || 'STOP'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {c.opted_out_at
                              ? format(new Date(c.opted_out_at), 'dd MMM yyyy, hh:mm a')
                              : '—'}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => void handleResubscribe(c.id)}
                            >
                              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                              Re-subscribe
                            </Button>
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
    </div>
  );
                      }
