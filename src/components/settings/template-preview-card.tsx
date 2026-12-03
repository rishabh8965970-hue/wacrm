'use client';

import {
  Copy,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  MessageSquare,
  Phone,
  Video,
} from 'lucide-react';
import type { MessageTemplate, TemplateButton } from '@/types';
import type { TemplateHeaderFormat } from './template-presets';

interface TemplatePreviewCardProps {
  category: MessageTemplate['category'];
  headerFormat: TemplateHeaderFormat;
  headerContent: string;
  headerMediaUrl: string;
  headerSample: string;
  bodyText: string;
  bodySamples: string[];
  footerText: string;
  buttons: TemplateButton[];
}

function fillVariables(text: string, samples: string[]): string {
  if (!text) return '';
  return text.replace(/\{\{(\d+)\}\}/g, (match, numStr) => {
    const idx = Number(numStr) - 1;
    const sample = samples[idx]?.trim();
    return sample || match;
  });
}

export function TemplatePreviewCard({
  category,
  headerFormat,
  headerContent,
  headerMediaUrl,
  headerSample,
  bodyText,
  bodySamples,
  footerText,
  buttons,
}: TemplatePreviewCardProps) {
  const renderedHeaderText = fillVariables(
    headerContent || 'Your Header Text Here',
    headerSample ? [headerSample] : [],
  );
  const renderedBody = fillVariables(
    bodyText ||
      'Hi {{1}}, type your template message or click any example on the left to preview how it looks on WhatsApp.',
    bodySamples,
  );

  return (
    <div className="rounded-xl border border-border bg-muted/40 p-3.5">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">
          Live WhatsApp Preview
        </span>
        <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
          {category}
        </span>
      </div>

      {/* Simulated WhatsApp chat canvas */}
      <div className="rounded-xl border border-border/80 bg-[#0b141a] p-3 text-slate-100 shadow-inner">
        <div className="max-w-[92%] rounded-xl rounded-tl-none bg-[#1f2c34] p-2.5 shadow">
          {headerFormat === 'text' && (
            <p className="mb-1.5 text-[13px] font-bold leading-snug text-white">
              {renderedHeaderText}
            </p>
          )}

          {headerFormat === 'image' && (
            <div className="mb-2 overflow-hidden rounded-lg border border-white/10 bg-[#131d23]">
              {headerMediaUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={headerMediaUrl}
                  alt="Template image header preview"
                  className="max-h-36 w-full object-cover"
                />
              ) : (
                <div className="flex h-24 flex-col items-center justify-center gap-1 text-slate-400">
                  <ImageIcon className="h-5 w-5 text-emerald-400" />
                  <span className="text-[11px]">Sample Image Header (JPG / PNG)</span>
                </div>
              )}
            </div>
          )}

          {headerFormat === 'video' && (
            <div className="mb-2 flex h-24 flex-col items-center justify-center gap-1 rounded-lg border border-white/10 bg-[#131d23] text-slate-300">
              <Video className="h-5 w-5 text-emerald-400" />
              <span className="text-[11px]">
                {headerMediaUrl ? 'Video Header Attached' : 'Sample Video Clip (MP4)'}
              </span>
            </div>
          )}

          {headerFormat === 'document' && (
            <div className="mb-2 flex items-center gap-2.5 rounded-lg border border-white/10 bg-[#131d23] px-2.5 py-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-rose-500/20 text-rose-300">
                <FileText className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-white">
                  {headerMediaUrl ? 'Attached Document' : 'Invoice_or_Catalog.pdf'}
                </p>
                <p className="text-[10px] text-slate-400">PDF / Document Header</p>
              </div>
            </div>
          )}

          <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-100">
            {renderedBody}
          </p>

          {footerText.trim() && (
            <p className="mt-1.5 text-[10px] text-slate-400">{footerText}</p>
          )}

          <p className="mt-1 text-right text-[9px] text-slate-400">12:00 PM</p>

          {buttons.length > 0 && (
            <div className="mt-2 space-y-1 border-t border-white/10 pt-2">
              {buttons.map((btn, i) => (
                <div
                  key={i}
                  className="flex items-center justify-center gap-1.5 rounded-md bg-white/5 py-1.5 text-[11px] font-medium text-[#53bdeb]"
                >
                  {btn.type === 'URL' && <ExternalLink className="h-3 w-3" />}
                  {btn.type === 'PHONE_NUMBER' && <Phone className="h-3 w-3" />}
                  {btn.type === 'COPY_CODE' && <Copy className="h-3 w-3" />}
                  {btn.type === 'QUICK_REPLY' && <MessageSquare className="h-3 w-3" />}
                  <span className="truncate">
                    {btn.text.trim() || btn.type.replace('_', ' ')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
