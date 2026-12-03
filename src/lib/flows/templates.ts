/**
 * Starter flow templates.
 *
 * Three pre-canned flows users can clone with one click instead of
 * building from scratch. Each template is a plain JS object describing
 * the same shape `/api/flows` PUT accepts — name, trigger config,
 * entry_node_id, fallback_policy, nodes[] — keyed by a stable
 * `slug`.
 *
 * The clone path (`/api/flows` POST with `template_slug`) creates a
 * NEW flow_row + flow_nodes rows for the user. `node_key`s are kept
 * verbatim (they're stable strings, not UUIDs, so cloning never
 * needs to rewrite edge references).
 *
 * Choosing a single static module over a DB-backed gallery for v1
 * because: (a) the set is small and changes with code releases, not
 * data; (b) keeps templates portable across self-hosted instances
 * without migrations; (c) editing in source is the lowest-friction
 * way to add the next template.
 */

import type {
  CollectInputNodeConfig,
  ConditionNodeConfig,
  HandoffNodeConfig,
  KeywordTriggerConfig,
  SendButtonsNodeConfig,
  SendListNodeConfig,
  SendMessageNodeConfig,
  StartNodeConfig,
} from "./types";
import { getT } from "@/lib/i18n/translate";

export type FlowTemplateNodeType =
  | "start"
  | "send_message"
  | "send_buttons"
  | "send_list"
  | "collect_input"
  | "condition"
  | "set_tag"
  | "handoff"
  | "end";

export interface FlowTemplateNode {
  node_key: string;
  node_type: FlowTemplateNodeType;
  config:
    | StartNodeConfig
    | SendMessageNodeConfig
    | SendButtonsNodeConfig
    | SendListNodeConfig
    | CollectInputNodeConfig
    | ConditionNodeConfig
    | HandoffNodeConfig
    | Record<string, unknown>;
}

export type FlowTemplateIcon =
  | "MessageSquare"
  | "HelpCircle"
  | "UserPlus"
  | "ShoppingBag"
  | "CalendarCheck"
  | "PackageSearch"
  | "Star";

export interface FlowTemplate {
  slug: string;
  name: string;
  description: string;
  /** Used by the gallery to surface a relevant icon. lucide-react name. */
  icon: FlowTemplateIcon;
  trigger_type: "keyword" | "first_inbound_message" | "manual";
  trigger_config: KeywordTriggerConfig | Record<string, unknown>;
  entry_node_id: string;
  nodes: FlowTemplateNode[];
}

const t = getT("StarterFlows");

/** Comma-separated keyword list from the catalogue → trimmed array. */
function keywords(key: string): string[] {
  return t(key)
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
}

// ============================================================
// 1. Welcome menu — the example from the owner's brief
// ============================================================
const WELCOME_MENU: FlowTemplate = {
  slug: "welcome_menu",
  name: t("welcome_menu.name"),
  description: t("welcome_menu.description"),
  icon: "MessageSquare",
  trigger_type: "keyword",
  trigger_config: { keywords: keywords("welcome_menu.keywords"), match_type: "contains" },
  entry_node_id: "start",
  nodes: [
    {
      node_key: "start",
      node_type: "start",
      config: { next_node_key: "welcome" },
    },
    {
      node_key: "welcome",
      node_type: "send_buttons",
      config: {
        text: t("welcome_menu.text"),
        footer_text: t("welcome_menu.footer"),
        buttons: [
          {
            reply_id: "existing",
            title: t("welcome_menu.existingButton"),
            next_node_key: "existing_handoff",
          },
          {
            reply_id: "new",
            title: t("welcome_menu.newButton"),
            next_node_key: "new_handoff",
          },
        ],
      } as SendButtonsNodeConfig,
    },
    {
      node_key: "existing_handoff",
      node_type: "handoff",
      config: {
        note: t("welcome_menu.existingNote"),
      } as HandoffNodeConfig,
    },
    {
      node_key: "new_handoff",
      node_type: "handoff",
      config: {
        note: t("welcome_menu.newNote"),
      } as HandoffNodeConfig,
    },
  ],
};

// ============================================================
// 2. FAQ bot — list-message answers, fully automated
// ============================================================
const FAQ_BOT: FlowTemplate = {
  slug: "faq_bot",
  name: t("faq_bot.name"),
  description: t("faq_bot.description"),
  icon: "HelpCircle",
  trigger_type: "keyword",
  trigger_config: {
    keywords: keywords("faq_bot.keywords"),
    match_type: "contains",
  },
  entry_node_id: "start",
  nodes: [
    {
      node_key: "start",
      node_type: "start",
      config: { next_node_key: "topics" },
    },
    {
      node_key: "topics",
      node_type: "send_list",
      config: {
        text: t("faq_bot.text"),
        button_label: t("faq_bot.buttonLabel"),
        sections: [
          {
            title: t("faq_bot.commonSection"),
            rows: [
              {
                reply_id: "hours",
                title: t("faq_bot.hoursRow"),
                next_node_key: "answer_hours",
              },
              {
                reply_id: "pricing",
                title: t("faq_bot.pricingRow"),
                next_node_key: "answer_pricing",
              },
              {
                reply_id: "refunds",
                title: t("faq_bot.refundsRow"),
                next_node_key: "answer_refunds",
              },
            ],
          },
          {
            title: t("faq_bot.otherSection"),
            rows: [
              {
                reply_id: "human",
                title: t("faq_bot.humanRow"),
                next_node_key: "human_handoff",
              },
            ],
          },
        ],
      } as SendListNodeConfig,
    },
    {
      node_key: "answer_hours",
      node_type: "send_message",
      config: {
        text: t("faq_bot.hoursAnswer"),
        next_node_key: "end",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "answer_pricing",
      node_type: "send_message",
      config: {
        text: t("faq_bot.pricingAnswer"),
        next_node_key: "end",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "answer_refunds",
      node_type: "send_message",
      config: {
        text: t("faq_bot.refundsAnswer"),
        next_node_key: "end",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "human_handoff",
      node_type: "handoff",
      config: {
        note: t("faq_bot.humanNote"),
      } as HandoffNodeConfig,
    },
    {
      node_key: "end",
      node_type: "end",
      config: {},
    },
  ],
};

// ============================================================
// 3. Lead capture — collect_input chain, ends in a handoff
// ============================================================
const LEAD_CAPTURE: FlowTemplate = {
  slug: "lead_capture",
  name: t("lead_capture.name"),
  description: t("lead_capture.description"),
  icon: "UserPlus",
  trigger_type: "first_inbound_message",
  trigger_config: {},
  entry_node_id: "start",
  nodes: [
    {
      node_key: "start",
      node_type: "start",
      config: { next_node_key: "intro" },
    },
    {
      node_key: "intro",
      node_type: "send_message",
      config: {
        text: t("lead_capture.intro"),
        next_node_key: "ask_name",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "ask_name",
      node_type: "collect_input",
      config: {
        prompt_text: t("lead_capture.askName"),
        var_key: "name",
        next_node_key: "ask_email",
      } as CollectInputNodeConfig,
    },
    {
      node_key: "ask_email",
      node_type: "collect_input",
      config: {
        prompt_text: t("lead_capture.askEmail", { name: "{{vars.name}}" }),
        var_key: "email",
        next_node_key: "ask_company",
      } as CollectInputNodeConfig,
    },
    {
      node_key: "ask_company",
      node_type: "collect_input",
      config: {
        prompt_text: t("lead_capture.askCompany"),
        var_key: "company",
        next_node_key: "handoff",
      } as CollectInputNodeConfig,
    },
    {
      node_key: "handoff",
      node_type: "handoff",
      config: {
        note: t("lead_capture.handoffNote", {
          name: "{{vars.name}}",
          email: "{{vars.email}}",
          company: "{{vars.company}}",
        }),
      } as HandoffNodeConfig,
    },
  ],
};

// ============================================================
// 4. Product & Pricing Enquiry Bot
// ============================================================
const PRODUCT_ENQUIRY_BOT: FlowTemplate = {
  slug: "product_enquiry_bot",
  name: "Product & Pricing Enquiry Bot",
  description:
    "Qualify incoming product/pricing leads, capture team size or demo time, and hand off warm enquiries to sales.",
  icon: "ShoppingBag",
  trigger_type: "keyword",
  trigger_config: {
    keywords: ["price", "pricing", "plan", "plans", "catalog", "demo", "quote"],
    match_type: "contains",
  },
  entry_node_id: "start",
  nodes: [
    {
      node_key: "start",
      node_type: "start",
      config: { next_node_key: "enquiry_menu" },
    },
    {
      node_key: "enquiry_menu",
      node_type: "send_buttons",
      config: {
        header_text: "Plans & Product Enquiry",
        text: "Thanks for reaching out! How can we help you today?",
        footer_text: "Select an option below",
        buttons: [
          {
            reply_id: "plans_pricing",
            title: "Plans & Pricing",
            next_node_key: "ask_team_size",
          },
          {
            reply_id: "book_demo",
            title: "Book Live Demo",
            next_node_key: "ask_demo_slot",
          },
          {
            reply_id: "talk_sales",
            title: "Talk to Sales",
            next_node_key: "sales_handoff",
          },
        ],
      } as SendButtonsNodeConfig,
    },
    {
      node_key: "ask_team_size",
      node_type: "collect_input",
      config: {
        prompt_text:
          "How many team members or WhatsApp numbers do you want to connect?",
        var_key: "team_size",
        next_node_key: "pricing_info",
      } as CollectInputNodeConfig,
    },
    {
      node_key: "pricing_info",
      node_type: "send_message",
      config: {
        text: "Got it ({{vars.team_size}}). Our plans start from ₹999/month with Team Inbox, Broadcasts, Chatbot & AI replies. Connecting you with our advisor for a tailored quote!",
        next_node_key: "sales_handoff",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "ask_demo_slot",
      node_type: "collect_input",
      config: {
        prompt_text:
          "Great! What day and time works best for your 15-min live walkthrough?",
        var_key: "demo_slot",
        next_node_key: "demo_ack",
      } as CollectInputNodeConfig,
    },
    {
      node_key: "demo_ack",
      node_type: "send_message",
      config: {
        text: "Thanks! We've noted your preferred slot ({{vars.demo_slot}}). Assigning our specialist to confirm your calendar invite.",
        next_node_key: "sales_handoff",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "sales_handoff",
      node_type: "handoff",
      config: {
        note: "Product enquiry lead | Team/Need: {{vars.team_size}} | Demo Slot: {{vars.demo_slot}}",
      } as HandoffNodeConfig,
    },
  ],
};

// ============================================================
// 5. Appointment & Demo Booking Bot
// ============================================================
const APPOINTMENT_BOOKING_BOT: FlowTemplate = {
  slug: "appointment_booking_bot",
  name: "Appointment Booking Bot",
  description:
    "Let customers pick an appointment type, collect name, date, and preferred time slot, and confirm automatically.",
  icon: "CalendarCheck",
  trigger_type: "keyword",
  trigger_config: {
    keywords: ["book", "appointment", "slot", "schedule", "meeting"],
    match_type: "contains",
  },
  entry_node_id: "start",
  nodes: [
    {
      node_key: "start",
      node_type: "start",
      config: { next_node_key: "service_type" },
    },
    {
      node_key: "service_type",
      node_type: "send_buttons",
      config: {
        header_text: "Book an Appointment",
        text: "Please select the type of session you would like to schedule:",
        buttons: [
          {
            reply_id: "demo",
            title: "Product Demo",
            next_node_key: "ask_name",
          },
          {
            reply_id: "consult",
            title: "Consultation",
            next_node_key: "ask_name",
          },
          {
            reply_id: "support_call",
            title: "Support Call",
            next_node_key: "ask_name",
          },
        ],
      } as SendButtonsNodeConfig,
    },
    {
      node_key: "ask_name",
      node_type: "collect_input",
      config: {
        prompt_text: "What is your full name?",
        var_key: "customer_name",
        next_node_key: "ask_date",
      } as CollectInputNodeConfig,
    },
    {
      node_key: "ask_date",
      node_type: "collect_input",
      config: {
        prompt_text:
          "Thanks {{vars.customer_name}}! Which date would you prefer? (e.g., Tomorrow or 10 Dec)",
        var_key: "preferred_date",
        next_node_key: "ask_time",
      } as CollectInputNodeConfig,
    },
    {
      node_key: "ask_time",
      node_type: "collect_input",
      config: {
        prompt_text: "And what time works best for you? (e.g., 4:00 PM IST)",
        var_key: "preferred_time",
        next_node_key: "booking_confirm",
      } as CollectInputNodeConfig,
    },
    {
      node_key: "booking_confirm",
      node_type: "send_message",
      config: {
        text: "Booking request received for {{vars.customer_name}} on {{vars.preferred_date}} at {{vars.preferred_time}}. Our team will confirm shortly!",
        next_node_key: "booking_handoff",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "booking_handoff",
      node_type: "handoff",
      config: {
        note: "Appointment booking: {{vars.customer_name}} requested {{vars.preferred_date}} at {{vars.preferred_time}}",
      } as HandoffNodeConfig,
    },
  ],
};

// ============================================================
// 6. Order Status & Support Router
// ============================================================
const ORDER_SUPPORT_BOT: FlowTemplate = {
  slug: "order_support_bot",
  name: "Order & Support Router",
  description:
    "Self-serve WhatsApp menu for order tracking, address updates, payment help, and live support escalation.",
  icon: "PackageSearch",
  trigger_type: "keyword",
  trigger_config: {
    keywords: ["order", "track", "delivery", "status", "support", "invoice"],
    match_type: "contains",
  },
  entry_node_id: "start",
  nodes: [
    {
      node_key: "start",
      node_type: "start",
      config: { next_node_key: "support_list" },
    },
    {
      node_key: "support_list",
      node_type: "send_list",
      config: {
        header_text: "Order & Billing Help",
        text: "Choose what you need help with from the menu below:",
        button_label: "Select Option",
        sections: [
          {
            title: "Order & Delivery",
            rows: [
              {
                reply_id: "track_order",
                title: "Track My Order",
                description: "Get live shipping & dispatch updates",
                next_node_key: "ask_order_id",
              },
              {
                reply_id: "change_address",
                title: "Change Address",
                description: "Update delivery address before dispatch",
                next_node_key: "ask_address",
              },
              {
                reply_id: "billing_help",
                title: "Payment & Invoice",
                description: "Request invoice PDF or billing help",
                next_node_key: "billing_msg",
              },
            ],
          },
          {
            title: "Live Assistance",
            rows: [
              {
                reply_id: "live_agent",
                title: "Talk to Agent",
                description: "Connect directly with support team",
                next_node_key: "agent_handoff",
              },
            ],
          },
        ],
      } as SendListNodeConfig,
    },
    {
      node_key: "ask_order_id",
      node_type: "collect_input",
      config: {
        prompt_text: "Please share your Order ID (e.g., #ORD-4821):",
        var_key: "order_id",
        next_node_key: "order_ack",
      } as CollectInputNodeConfig,
    },
    {
      node_key: "order_ack",
      node_type: "send_message",
      config: {
        text: "Thanks! Checking live status for order {{vars.order_id}}. An executive will reply with tracking details shortly.",
        next_node_key: "agent_handoff",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "ask_address",
      node_type: "collect_input",
      config: {
        prompt_text:
          "Please reply with your updated Order ID and full delivery address:",
        var_key: "new_address",
        next_node_key: "agent_handoff",
      } as CollectInputNodeConfig,
    },
    {
      node_key: "billing_msg",
      node_type: "send_message",
      config: {
        text: "For invoice copies or payment questions, connecting you to our billing desk right away.",
        next_node_key: "agent_handoff",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "agent_handoff",
      node_type: "handoff",
      config: {
        note: "Order support request | Order ID: {{vars.order_id}} | Address: {{vars.new_address}}",
      } as HandoffNodeConfig,
    },
  ],
};

// ============================================================
// 7. Customer Feedback & Rating Collector
// ============================================================
const FEEDBACK_REVIEW_BOT: FlowTemplate = {
  slug: "feedback_review_bot",
  name: "Feedback & Rating Collector",
  description:
    "Collect quick 1-tap customer ratings after orders or support chats and escalate unhappy feedback to a manager.",
  icon: "Star",
  trigger_type: "manual",
  trigger_config: {},
  entry_node_id: "start",
  nodes: [
    {
      node_key: "start",
      node_type: "start",
      config: { next_node_key: "ask_rating" },
    },
    {
      node_key: "ask_rating",
      node_type: "send_buttons",
      config: {
        header_text: "Quick Feedback",
        text: "How was your experience with us? Tap a rating below:",
        buttons: [
          {
            reply_id: "loved_it",
            title: "Loved It (5★)",
            next_node_key: "ask_praise",
          },
          {
            reply_id: "good_ok",
            title: "Okay (3-4★)",
            next_node_key: "ask_improve",
          },
          {
            reply_id: "needs_work",
            title: "Needs Work",
            next_node_key: "ask_issue",
          },
        ],
      } as SendButtonsNodeConfig,
    },
    {
      node_key: "ask_praise",
      node_type: "collect_input",
      config: {
        prompt_text:
          "Awesome! What did you like most? (Reply with a quick line or skip)",
        var_key: "feedback",
        next_node_key: "thank_happy",
      } as CollectInputNodeConfig,
    },
    {
      node_key: "thank_happy",
      node_type: "send_message",
      config: {
        text: "Thank you so much for your kind feedback! We look forward to serving you again.",
        next_node_key: "end",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "ask_improve",
      node_type: "collect_input",
      config: {
        prompt_text: "Thanks for rating us! How can we make it a 5-star experience?",
        var_key: "feedback",
        next_node_key: "thank_improve",
      } as CollectInputNodeConfig,
    },
    {
      node_key: "thank_improve",
      node_type: "send_message",
      config: {
        text: "We appreciate your suggestions and have shared them with our team.",
        next_node_key: "end",
      } as SendMessageNodeConfig,
    },
    {
      node_key: "ask_issue",
      node_type: "collect_input",
      config: {
        prompt_text:
          "Sorry to hear that! Please tell us briefly what went wrong so our team can fix it right away:",
        var_key: "issue",
        next_node_key: "issue_handoff",
      } as CollectInputNodeConfig,
    },
    {
      node_key: "issue_handoff",
      node_type: "handoff",
      config: {
        note: "Priority low-rating escalation | Customer issue: {{vars.issue}}",
      } as HandoffNodeConfig,
    },
    {
      node_key: "end",
      node_type: "end",
      config: {},
    },
  ],
};

// ============================================================
// Registry
// ============================================================

const TEMPLATES: Record<string, FlowTemplate> = {
  welcome_menu: WELCOME_MENU,
  faq_bot: FAQ_BOT,
  lead_capture: LEAD_CAPTURE,
  product_enquiry_bot: PRODUCT_ENQUIRY_BOT,
  appointment_booking_bot: APPOINTMENT_BOOKING_BOT,
  order_support_bot: ORDER_SUPPORT_BOT,
  feedback_review_bot: FEEDBACK_REVIEW_BOT,
};

export function getFlowTemplate(slug: string): FlowTemplate | null {
  return TEMPLATES[slug] ?? null;
}

export function listFlowTemplates(): FlowTemplate[] {
  return Object.values(TEMPLATES);
}
