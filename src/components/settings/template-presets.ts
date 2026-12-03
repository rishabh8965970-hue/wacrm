import type { MessageTemplate, TemplateButton } from '@/types';

export type TemplateHeaderFormat = 'none' | 'text' | 'image' | 'video' | 'document';

export interface CategoryGuideInfo {
  title: string;
  tagline: string;
  bestFor: string;
  rule: string;
  sampleLine: string;
}

export const TEMPLATE_CATEGORY_GUIDES: Record<
  MessageTemplate['category'],
  CategoryGuideInfo
> = {
  Marketing: {
    title: 'Marketing',
    tagline: 'Promotions, offers & product launches',
    bestFor:
      'Festive discounts, new product catalogs, cart recovery, demo invites, and seasonal announcements.',
    rule: 'Add a short opt-out footer like "Reply STOP to opt out" to protect your WhatsApp Quality Score.',
    sampleLine:
      'Hi {{1}}, get flat {{2}}% OFF on your next order till {{3}}!',
  },
  Utility: {
    title: 'Utility',
    tagline: 'Order updates, invoices & reminders',
    bestFor:
      'Order confirmation, dispatch tracking, PDF bills/receipts, payment confirmations, and appointment alerts.',
    rule: 'Keep it strictly transactional with zero promo/upsell lines—Meta rejects promotional copy under Utility.',
    sampleLine:
      'Hi {{1}}, your order #{{2}} worth {{3}} is confirmed and ships by {{4}}.',
  },
  Authentication: {
    title: 'Authentication',
    tagline: 'OTP & account verification codes',
    bestFor:
      'One-time passcodes (OTP), login checks, password resets, and 2FA security alerts.',
    rule: 'Meta locks OTP template wording and requires creating Authentication templates in Meta WhatsApp Manager, then importing via "Sync from Meta".',
    sampleLine:
      '*{{1}}* is your verification code. For your security, do not share this code.',
  },
};

export interface HeaderFormatGuideInfo {
  label: string;
  spec: string;
  exampleIdea: string;
}

export const HEADER_FORMAT_GUIDES: Record<
  TemplateHeaderFormat,
  HeaderFormatGuideInfo
> = {
  none: {
    label: 'No Header',
    spec: 'Plain text message starting straight with body',
    exampleIdea: 'Best for fast OTP reminders, appointment follow-ups, and short alerts.',
  },
  text: {
    label: 'Text Header',
    spec: 'Up to 60 characters · supports 1 variable {{1}}',
    exampleIdea: 'Examples: "Festive Offer Inside" or "Order #{{1}} Confirmed"',
  },
  image: {
    label: 'Image Header',
    spec: 'JPEG or PNG · max 5 MB',
    exampleIdea: 'Examples: Product launch banner, sale creative, event poster, menu card',
  },
  video: {
    label: 'Video Header',
    spec: 'MP4 or 3GPP · max 16 MB',
    exampleIdea: 'Examples: 15-30s product demo clip, unboxing reel, founder welcome',
  },
  document: {
    label: 'Document Header',
    spec: 'PDF, DOC/DOCX, XLS/XLSX, PPT · max 5 MB',
    exampleIdea: 'Examples: Customer GST invoice PDF, price list catalog, brochure, e-ticket',
  },
};

export interface TemplateExamplePreset {
  id: string;
  label: string;
  name: string;
  category: MessageTemplate['category'];
  language: string;
  header_format: TemplateHeaderFormat;
  header_content: string;
  header_sample: string;
  body_text: string;
  body_samples: string[];
  footer_text: string;
  buttons: TemplateButton[];
  summary: string;
}

export const TEMPLATE_EXAMPLES: readonly TemplateExamplePreset[] = [
  {
    id: 'marketing-text-offer',
    label: 'Festive Sale',
    name: 'festive_sale_offer',
    category: 'Marketing',
    language: 'en_US',
    header_format: 'text',
    header_content: 'Special Festive Offer Inside',
    header_sample: '',
    body_text:
      'Hi {{1}}, enjoy flat {{2}}% OFF on our annual CRM plans till {{3}}. Tap below to claim your deal before it expires!',
    body_samples: ['Aarav', '25', 'Sunday'],
    footer_text: 'Reply STOP to opt out',
    buttons: [
      {
        type: 'URL',
        text: 'Claim Offer',
        url: 'https://chatstack.cloud/pricing',
      },
    ],
    summary: 'Text header promo with discount variables & website CTA button.',
  },
  {
    id: 'marketing-image-catalog',
    label: 'Product Banner',
    name: 'new_collection_launch',
    category: 'Marketing',
    language: 'en_US',
    header_format: 'image',
    header_content: '',
    header_sample: '',
    body_text:
      'Hello {{1}}, our new {{2}} collection is now live! Check out today’s featured picks or reply to chat with our team.',
    body_samples: ['Priya', 'Festive 2026'],
    footer_text: 'Limited stock available',
    buttons: [
      { type: 'QUICK_REPLY', text: 'View Catalog' },
      { type: 'QUICK_REPLY', text: 'Talk to Sales' },
    ],
    summary: 'JPG/PNG flyer header paired with quick-reply shopping buttons.',
  },
  {
    id: 'marketing-video-demo',
    label: 'Video Demo',
    name: 'whatsapp_crm_demo_video',
    category: 'Marketing',
    language: 'en_US',
    header_format: 'video',
    header_content: '',
    header_sample: '',
    body_text:
      'Hi {{1}}, watch how {{2}} automates WhatsApp broadcasts, team inbox, and AI replies in under 2 minutes.',
    body_samples: ['Rohan', 'ChatStack CRM'],
    footer_text: 'Reply STOP to unsubscribe',
    buttons: [
      {
        type: 'URL',
        text: 'Book Free Demo',
        url: 'https://chatstack.cloud/contact',
      },
    ],
    summary: 'Short MP4 demo reel header driving demo bookings.',
  },
  {
    id: 'marketing-document-brochure',
    label: 'Catalog PDF',
    name: 'business_price_brochure',
    category: 'Marketing',
    language: 'en_US',
    header_format: 'document',
    header_content: '',
    header_sample: '',
    body_text:
      'Hi {{1}}, attached is our latest {{2}} price list & service brochure PDF. Reply anytime if you want a custom quote.',
    body_samples: ['Neha', 'Q4 Business'],
    footer_text: 'ChatStack Sales Team',
    buttons: [{ type: 'QUICK_REPLY', text: 'Request Quote' }],
    summary: 'PDF brochure / rate card sent straight inside WhatsApp.',
  },
  {
    id: 'utility-text-order',
    label: 'Order Update',
    name: 'order_dispatch_update',
    category: 'Utility',
    language: 'en_US',
    header_format: 'text',
    header_content: 'Order #{{1}} Dispatched',
    header_sample: 'ORD-4821',
    body_text:
      'Hi {{1}}, your order #{{2}} worth {{3}} has been shipped and is expected by {{4}}.',
    body_samples: ['Amit', 'ORD-4821', '₹1,499', 'Friday'],
    footer_text: 'Thank you for shopping with us',
    buttons: [
      {
        type: 'URL',
        text: 'Track Order',
        url: 'https://chatstack.cloud/track/{{1}}',
        example: 'ORD-4821',
      },
    ],
    summary: 'Transactional dispatch alert with variable header & tracking link.',
  },
  {
    id: 'utility-document-invoice',
    label: 'Invoice PDF',
    name: 'monthly_invoice_receipt',
    category: 'Utility',
    language: 'en_US',
    header_format: 'document',
    header_content: '',
    header_sample: '',
    body_text:
      'Dear {{1}}, please find attached your GST invoice #{{2}} for {{3}}. Call us anytime for billing assistance.',
    body_samples: ['Vikram', 'INV-902', '₹2,999'],
    footer_text: 'ChatStack Billing',
    buttons: [
      {
        type: 'PHONE_NUMBER',
        text: 'Call Support',
        phone_number: '+919999999999',
      },
    ],
    summary: 'PDF invoice attachment with support call button.',
  },
  {
    id: 'utility-none-appointment',
    label: 'Appointment Alert',
    name: 'appointment_slot_reminder',
    category: 'Utility',
    language: 'en_US',
    header_format: 'none',
    header_content: '',
    header_sample: '',
    body_text:
      'Hello {{1}}, this is a reminder for your appointment on {{2}} at {{3}}. Please tap below to confirm.',
    body_samples: ['Sneha', 'Tomorrow', '11:30 AM'],
    footer_text: 'ChatStack Appointments',
    buttons: [
      { type: 'QUICK_REPLY', text: 'Confirm' },
      { type: 'QUICK_REPLY', text: 'Reschedule' },
    ],
    summary: 'Headerless transactional reminder with one-tap confirmation.',
  },
  {
    id: 'authentication-otp-preview',
    label: 'OTP Verification',
    name: 'login_otp_verification',
    category: 'Authentication',
    language: 'en_US',
    header_format: 'none',
    header_content: '',
    header_sample: '',
    body_text:
      '*{{1}}* is your verification code. For your security, do not share this code.',
    body_samples: ['482910'],
    footer_text: 'This code expires in 10 minutes.',
    buttons: [
      {
        type: 'COPY_CODE',
        text: 'Copy code',
        example: '482910',
      },
    ],
    summary: 'Standard Meta OTP layout (create in Meta WhatsApp Manager, then Sync).',
  },
];
