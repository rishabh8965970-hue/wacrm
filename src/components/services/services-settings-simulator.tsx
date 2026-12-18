'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Bot, ExternalLink, RotateCcw, Save, Send, ShieldCheck } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { toast } from 'sonner'
import type { ServiceAutomationSettings } from '@/lib/services/types'

interface Props {
  settings: ServiceAutomationSettings | null
  onSaved: () => Promise<void>
}

interface SimMessage {
  role: 'user' | 'assistant'
  content: string
  meta?: string
}

export function ServicesSettingsSimulator({ settings, onSaved }: Props) {
  const [enabled, setEnabled] = useState(false)
  const [useInteractive, setUseInteractive] = useState(true)
  const [welcomeFirst, setWelcomeFirst] = useState(true)
  const [notifyHandover, setNotifyHandover] = useState(true)
  const [welcomeMessage, setWelcomeMessage] = useState('')
  const [handoverMessage, setHandoverMessage] = useState('')
  const [escalationMessage, setEscalationMessage] = useState('')
  const [menuKeywords, setMenuKeywords] = useState('')
  const [handoverKeywords, setHandoverKeywords] = useState('')
  const [saving, setSaving] = useState(false)

  // Live Sandbox Simulator state
  const [simState, setSimState] = useState<{
    step: string
    selected_category_id: string | null
    selected_category_name?: string | null
    selected_service_id: string | null
    selected_service_name?: string | null
  }>({ step: 'idle', selected_category_id: null, selected_service_id: null })
  const [simHistory, setSimHistory] = useState<SimMessage[]>([])
  const [simInput, setSimInput] = useState('')
  const [simBusy, setSimBusy] = useState(false)

  useEffect(() => {
    if (!settings) return
    setEnabled(settings.enabled)
    setUseInteractive(settings.use_interactive_menu)
    setWelcomeFirst(settings.welcome_on_any_first_message)
    setNotifyHandover(settings.notify_operator_on_handover)
    setWelcomeMessage(settings.welcome_message)
    setHandoverMessage(settings.handover_message)
    setEscalationMessage(settings.unknown_escalation_message)
    setMenuKeywords((settings.menu_keywords ?? []).join(', '))
    setHandoverKeywords((settings.handover_keywords ?? []).join(', '))
  }, [settings])

  async function saveSettings() {
    setSaving(true)
    try {
      const res = await fetch('/api/services/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled,
          use_interactive_menu: useInteractive,
          welcome_on_any_first_message: welcomeFirst,
          notify_operator_on_handover: notifyHandover,
          welcome_message: welcomeMessage,
          handover_message: handoverMessage,
          unknown_escalation_message: escalationMessage,
          menu_keywords: menuKeywords
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          handover_keywords: handoverKeywords
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      })
      if (!res.ok) throw new Error('Save failed')
      toast.success('Service Automation settings saved')
      await onSaved()
    } catch {
      toast.error('Failed to save settings')
    } finally {
      setSaving(false)
    }
  }

  async function sendSim(textOverride?: string) {
    const text = (textOverride ?? simInput).trim()
    if (!text || simBusy) return
    if (!textOverride) setSimInput('')

    const nextHistory: SimMessage[] = [...simHistory, { role: 'user', content: text }]
    setSimHistory(nextHistory)
    setSimBusy(true)
    try {
      const res = await fetch('/api/services/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          state: simState,
          history: nextHistory.map((m) => ({ role: m.role, content: m.content })),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data?.error ?? 'Simulation failed')
        return
      }
      setSimState(data.state ?? simState)
      setSimHistory([
        ...nextHistory,
        {
          role: 'assistant',
          content: data.reply ?? '',
          meta: data.reason,
        },
      ])
    } catch {
      toast.error('Network error in simulator')
    } finally {
      setSimBusy(false)
    }
  }

  function resetSim() {
    setSimHistory([])
    setSimState({ step: 'idle', selected_category_id: null, selected_service_id: null })
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: D, F, G, H Settings */}
      <div className="space-y-4 lg:col-span-7">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between text-base">
              <span>D, F & G. WhatsApp Automation & Welcome Messages</span>
              <Badge variant={enabled ? 'default' : 'secondary'}>
                {enabled ? 'Enabled' : 'Disabled'}
              </Badge>
            </CardTitle>
            <CardDescription>
              Control live WhatsApp automation routing, interactive lists, welcome messages & operator handover rules
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <div>
                <p className="text-sm font-medium text-foreground">
                  Enable WhatsApp Service Automation
                </p>
                <p className="text-xs text-muted-foreground">
                  Automatically greets customers, shows multi-level menus & answers from Knowledge Base
                </p>
              </div>
              <Switch checked={enabled} onCheckedChange={setEnabled} />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="flex items-center justify-between rounded-lg border border-border p-3">
                <span className="text-xs font-medium">Interactive WhatsApp List</span>
                <Switch checked={useInteractive} onCheckedChange={setUseInteractive} />
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border p-3">
                <span className="text-xs font-medium">Welcome on 1st Msg</span>
                <Switch checked={welcomeFirst} onCheckedChange={setWelcomeFirst} />
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border p-3">
                <span className="text-xs font-medium">Notify Operators</span>
                <Switch checked={notifyHandover} onCheckedChange={setNotifyHandover} />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">
                D. Automated Welcome Message
              </label>
              <Textarea
                rows={5}
                value={welcomeMessage}
                onChange={(e) => setWelcomeMessage(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">
                F. Human Handover Confirmation Message
              </label>
              <Textarea
                rows={3}
                value={handoverMessage}
                onChange={(e) => setHandoverMessage(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">
                Unknown Question Escalation Message (when KB lacks info)
              </label>
              <Textarea
                rows={2}
                value={escalationMessage}
                onChange={(e) => setEscalationMessage(e.target.value)}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Menu / Greeting Keywords</label>
                <Input value={menuKeywords} onChange={(e) => setMenuKeywords(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Operator Handover Phrases</label>
                <Input
                  value={handoverKeywords}
                  onChange={(e) => setHandoverKeywords(e.target.value)}
                />
              </div>
            </div>

            <Button onClick={saveSettings} disabled={saving}>
              <Save className="mr-1.5 h-4 w-4" /> Save Automation Settings
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-primary" />
              H. WhatsApp Cloud API & AI Model Settings
            </CardTitle>
            <CardDescription>
              Service Automation uses your encrypted CHATSTACK WhatsApp Cloud API & AI Provider configuration
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Link
              href="/agents"
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-2 text-xs font-medium hover:bg-muted"
            >
              <Bot className="h-3.5 w-3.5 text-primary" /> Configure AI Model & API Key
              <ExternalLink className="h-3 w-3" />
            </Link>
            <Link
              href="/settings"
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-2 text-xs font-medium hover:bg-muted"
            >
              Configure WhatsApp Business Cloud API <ExternalLink className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Right: Live Simulator */}
      <Card className="flex flex-col lg:col-span-5">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">Live Service Bot Simulator</CardTitle>
              <CardDescription>
                Step: <span className="font-mono">{simState.step}</span>
                {simState.selected_category_name ? ` • ${simState.selected_category_name}` : ''}
                {simState.selected_service_name ? ` → ${simState.selected_service_name}` : ''}
              </CardDescription>
            </div>
            <Button size="sm" variant="outline" onClick={resetSim}>
              <RotateCcw className="mr-1 h-3.5 w-3.5" /> Reset
            </Button>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-2">
            {['Hi', '2', 'आधार से PAN कैसे निकालें?', 'मोबाइल से PAN नंबर?', 'मुझे यह सर्विस करवानी है', 'MENU'].map(
              (chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => sendSim(chip)}
                  className="rounded-full border border-border bg-muted/60 px-2.5 py-0.5 text-[11px] hover:bg-muted"
                >
                  {chip}
                </button>
              ),
            )}
          </div>
        </CardHeader>

        <CardContent className="flex flex-1 flex-col justify-between space-y-3">
          <div className="max-h-[420px] min-h-[260px] space-y-2.5 overflow-y-auto rounded-lg border border-border bg-muted/20 p-3">
            {simHistory.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Click a quick test chip above or type a Hindi / Hinglish / English question below.
              </p>
            ) : (
              simHistory.map((m, i) => (
                <div
                  key={i}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[90%] whitespace-pre-wrap rounded-lg px-3 py-2 text-xs ${
                      m.role === 'user'
                        ? 'bg-primary text-primary-foreground'
                        : 'border border-border bg-card text-foreground'
                    }`}
                  >
                    {m.content}
                  </div>
                  {m.meta && (
                    <span className="mt-0.5 text-[10px] text-muted-foreground">{m.meta}</span>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="flex gap-2">
            <Input
              placeholder="Type Hi, 2, PAN question, or MENU..."
              value={simInput}
              onChange={(e) => setSimInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') sendSim()
              }}
            />
            <Button onClick={() => sendSim()} disabled={simBusy || !simInput.trim()}>
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
