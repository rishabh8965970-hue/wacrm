export type ServiceConversationStep =
  | 'idle'
  | 'main_menu'
  | 'category_menu'
  | 'service_detail'
  | 'operator_handover'

export interface ServiceFaqEntry {
  q: string
  a: string
}

export interface ServiceAutomationSettings {
  account_id: string
  enabled: boolean
  welcome_message: string
  handover_message: string
  unknown_escalation_message: string
  menu_keywords: string[]
  handover_keywords: string[]
  use_interactive_menu: boolean
  welcome_on_any_first_message: boolean
  notify_operator_on_handover: boolean
  created_at?: string
  updated_at?: string
}

export interface ServiceCategory {
  id: string
  account_id: string
  slug: string
  name: string
  name_hi: string | null
  description: string | null
  sub_menu_header: string | null
  aliases: string[]
  sort_order: number
  is_enabled: boolean
  request_count: number
  created_at?: string
  updated_at?: string
}

export interface ServiceItem {
  id: string
  account_id: string
  category_id: string
  slug: string
  name: string
  name_hi: string | null
  description: string | null
  process_steps: string | null
  required_documents: string | null
  eligibility: string | null
  government_fees: string | null
  service_charge: string | null
  estimated_time: string | null
  official_website: string | null
  faqs: ServiceFaqEntry[]
  aliases: string[]
  ai_notes: string | null
  sort_order: number
  is_enabled: boolean
  request_count: number
  created_at?: string
  updated_at?: string
}

export interface ServiceConversationState {
  id: string
  account_id: string
  conversation_id: string
  contact_id: string
  step: ServiceConversationStep
  selected_category_id: string | null
  selected_category_name: string | null
  selected_service_id: string | null
  selected_service_name: string | null
  ai_handled_count: number
  handover_requested_at: string | null
  last_interaction_at: string
  created_at?: string
  updated_at?: string
}

export interface ServiceInboundMessage {
  text: string
  interactiveReplyId?: string | null
  metaMessageId?: string
}

export interface ServiceDispatchResult {
  handled: boolean
  reason:
    | 'disabled'
    | 'handed_off'
    | 'assigned_to_human'
    | 'welcome_menu'
    | 'category_menu'
    | 'service_detail'
    | 'operator_handover'
    | 'ai_answer'
    | 'unknown_escalated'
    | 'error'
  replies: string[]
  stateStep?: ServiceConversationStep
  selectedCategory?: string | null
  selectedService?: string | null
}
