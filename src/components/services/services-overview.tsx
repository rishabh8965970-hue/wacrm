'use client'

import Link from 'next/link'
import { useState } from 'react'
import {
  Activity,
  Bot,
  Clock,
  ExternalLink,
  Hand,
  MessageSquare,
  TrendingUp,
  Undo2,
  Users,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { toast } from 'sonner'

export interface ServiceStatsPayload {
  kpis: {
    totalWhatsappCustomers: number
    newConversations: number
    activeConversations: number
    aiHandledConversations: number
    pendingOperatorReplies: number
    humanHandoverConversations: number
  }
  categoryStats: Array<{
    id: string
    name: string
    request_count: number
    is_enabled: boolean
  }>
  mostRequestedServices: Array<{
    id: string
    name: string
    category_id: string
    request_count: number
    is_enabled: boolean
  }>
  conversationStates: Array<{
    id: string
    conversation_id: string
    contact_id: string
    step: string
    selected_category_name: string | null
    selected_service_name: string | null
    ai_handled_count: number
    handover_requested_at: string | null
    last_interaction_at: string
    contacts: { name: string | null; phone: string | null } | null
    conversations: {
      status: string | null
      ai_autoreply_disabled: boolean | null
      assigned_agent_id: string | null
    } | null
  }>
  auditLogs: Array<{
    id: string
    event_type: string
    conversation_id: string | null
    details: Record<string, unknown>
    created_at: string
  }>
}

interface Props {
  stats: ServiceStatsPayload | null
  onRefresh: () => void
}

export function ServicesOverview({ stats, onRefresh }: Props) {
  const [busyConvId, setBusyConvId] = useState<string | null>(null)

  async function toggleHandover(conversationId: string, paused: boolean) {
    setBusyConvId(conversationId)
    try {
      const res = await fetch(`/api/ai/autoreply/${conversationId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paused, assign_to_me: paused }),
      })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        toast.error(j?.error ?? 'Failed to update conversation state')
        return
      }
      toast.success(paused ? 'Conversation taken over by operator' : 'AI automation resumed')
      onRefresh()
    } catch {
      toast.error('Network error while updating conversation')
    } finally {
      setBusyConvId(null)
    }
  }

  const kpis = stats?.kpis ?? {
    totalWhatsappCustomers: 0,
    newConversations: 0,
    activeConversations: 0,
    aiHandledConversations: 0,
    pendingOperatorReplies: 0,
    humanHandoverConversations: 0,
  }

  const maxCatCount = Math.max(
    1,
    ...(stats?.categoryStats ?? []).map((c) => c.request_count || 0),
  )

  const cards = [
    { label: 'Total WhatsApp Customers', value: kpis.totalWhatsappCustomers, icon: Users },
    { label: 'New Conversations (24h)', value: kpis.newConversations, icon: MessageSquare },
    { label: 'Active Conversations', value: kpis.activeConversations, icon: Activity },
    { label: 'AI Handled Conversations', value: kpis.aiHandledConversations, icon: Bot },
    { label: 'Pending Operator Replies', value: kpis.pendingOperatorReplies, icon: Clock },
    { label: 'Human Handover Threads', value: kpis.humanHandoverConversations, icon: Hand },
  ]

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => {
          const Icon = c.icon
          return (
            <Card key={c.label} className="border-border/80 bg-card shadow-xs">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription className="text-xs font-medium">{c.label}</CardDescription>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="h-4 w-4" />
                </span>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold tracking-tight text-foreground">
                  {c.value}
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="h-4 w-4 text-primary" />
              Service-wise Customer Statistics
            </CardTitle>
            <CardDescription>Requests routed across enabled service categories</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {(stats?.categoryStats ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No category activity recorded yet.</p>
            ) : (
              (stats?.categoryStats ?? []).map((cat) => {
                const pct = Math.round(((cat.request_count || 0) / maxCatCount) * 100)
                return (
                  <div key={cat.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-foreground">{cat.name}</span>
                      <span className="text-muted-foreground">{cat.request_count} requests</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${Math.max(pct, cat.request_count > 0 ? 6 : 0)}%` }}
                      />
                    </div>
                  </div>
                )
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Most Requested Sub-Services</CardTitle>
            <CardDescription>Top customer-selected services & KB lookups</CardDescription>
          </CardHeader>
          <CardContent>
            {(stats?.mostRequestedServices ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No sub-service selections yet.</p>
            ) : (
              <div className="divide-y divide-border">
                {(stats?.mostRequestedServices ?? []).slice(0, 6).map((svc) => (
                  <div key={svc.id} className="flex items-center justify-between py-2 text-sm">
                    <span className="truncate pr-3 font-medium text-foreground">{svc.name}</span>
                    <Badge variant="secondary">{svc.request_count}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Customer Conversation States & Handover</CardTitle>
          <CardDescription>
            Independent customer state per thread — take over manually or resume AI automation anytime.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {(stats?.conversationStates ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No active WhatsApp customer service sessions yet. Enable Service Automation and test below!
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Customer</th>
                    <th className="py-2 pr-3 font-medium">Selected Service</th>
                    <th className="py-2 pr-3 font-medium">State</th>
                    <th className="py-2 pr-3 font-medium">AI Replies</th>
                    <th className="py-2 text-right font-medium">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(stats?.conversationStates ?? []).map((row) => {
                    const isPaused =
                      row.conversations?.ai_autoreply_disabled === true ||
                      row.step === 'operator_handover'
                    const label =
                      [row.selected_category_name, row.selected_service_name]
                        .filter(Boolean)
                        .join(' → ') || 'Main Menu'
                    return (
                      <tr key={row.id}>
                        <td className="py-2.5 pr-3">
                          <div className="font-medium text-foreground">
                            {row.contacts?.name || row.contacts?.phone || 'Customer'}
                          </div>
                          {row.contacts?.phone && (
                            <div className="text-xs text-muted-foreground">{row.contacts.phone}</div>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 text-xs text-foreground">{label}</td>
                        <td className="py-2.5 pr-3">
                          <Badge variant={isPaused ? 'destructive' : 'default'} className="text-xs">
                            {isPaused ? 'Operator Handover' : row.step}
                          </Badge>
                        </td>
                        <td className="py-2.5 pr-3 text-xs text-muted-foreground">
                          {row.ai_handled_count ?? 0}
                        </td>
                        <td className="py-2.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            <Button
                              size="sm"
                              variant={isPaused ? 'default' : 'outline'}
                              disabled={busyConvId === row.conversation_id}
                              onClick={() => toggleHandover(row.conversation_id, !isPaused)}
                            >
                              {isPaused ? (
                                <>
                                  <Undo2 className="mr-1 h-3.5 w-3.5" /> Resume AI
                                </>
                              ) : (
                                <>
                                  <Hand className="mr-1 h-3.5 w-3.5" /> Take Over
                                </>
                              )}
                            </Button>
                            <Link
                              href={`/inbox?conversation=${row.conversation_id}`}
                              className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-muted"
                            >
                              Inbox <ExternalLink className="h-3 w-3" />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Security & Automation Audit Logs</CardTitle>
          <CardDescription>Tracks menu selections, AI answers, unknown escalations, and takeovers</CardDescription>
        </CardHeader>
        <CardContent>
          {(stats?.auditLogs ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">No audit events yet.</p>
          ) : (
            <div className="max-h-64 space-y-1.5 overflow-y-auto text-xs">
              {(stats?.auditLogs ?? []).map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between rounded-md border border-border/60 bg-muted/30 px-3 py-1.5"
                >
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="font-mono text-[11px]">
                      {log.event_type}
                    </Badge>
                    <span className="truncate text-muted-foreground">
                      {JSON.stringify(log.details ?? {})}
                    </span>
                  </div>
                  <span className="flex-shrink-0 text-muted-foreground">
                    {new Date(log.created_at).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
