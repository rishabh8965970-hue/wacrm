'use client'

import { useCallback, useEffect, useState } from 'react'
import { BarChart3, Briefcase, Loader2, RefreshCw, Settings2, Sliders } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  ServicesOverview,
  type ServiceStatsPayload,
} from '@/components/services/services-overview'
import { ServicesCatalogManager } from '@/components/services/services-catalog'
import { ServicesSettingsSimulator } from '@/components/services/services-settings-simulator'
import type {
  ServiceAutomationSettings,
  ServiceCategory,
  ServiceItem,
} from '@/lib/services/types'

export default function ServicesDashboardPage() {
  const [loading, setLoading] = useState(true)
  const [settings, setSettings] = useState<ServiceAutomationSettings | null>(null)
  const [categories, setCategories] = useState<ServiceCategory[]>([])
  const [items, setItems] = useState<ServiceItem[]>([])
  const [stats, setStats] = useState<ServiceStatsPayload | null>(null)
  const [tab, setTab] = useState('overview')

  const loadAll = useCallback(async () => {
    try {
      const [cfgRes, statsRes] = await Promise.all([
        fetch('/api/services/settings'),
        fetch('/api/services/stats'),
      ])
      if (cfgRes.ok) {
        const cfg = await cfgRes.json()
        setSettings(cfg.settings ?? null)
        setCategories(cfg.categories ?? [])
        setItems(cfg.items ?? [])
      }
      if (statsRes.ok) {
        const st = await statsRes.json()
        setStats(st)
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  if (loading) {
    return (
      <div className="flex min-h-[320px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <Briefcase className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Digital Service Center & AI Automation
            </h1>
            <Badge variant={settings?.enabled ? 'default' : 'secondary'}>
              {settings?.enabled ? 'Live on WhatsApp' : 'Paused'}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Multi-level WhatsApp service menus, Hindi/Hinglish AI Knowledge Base Q&A, customer state tracking & operator handover.
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={() => void loadAll()}>
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Refresh
        </Button>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="overview">
            <BarChart3 className="mr-1.5 h-4 w-4" /> Overview & Handover
          </TabsTrigger>
          <TabsTrigger value="catalog">
            <Sliders className="mr-1.5 h-4 w-4" /> Services & Knowledge Base
          </TabsTrigger>
          <TabsTrigger value="settings">
            <Settings2 className="mr-1.5 h-4 w-4" /> Automation & Simulator
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4">
          <ServicesOverview stats={stats} onRefresh={() => void loadAll()} />
        </TabsContent>

        <TabsContent value="catalog" className="mt-4">
          <ServicesCatalogManager
            categories={categories}
            items={items}
            onReload={loadAll}
          />
        </TabsContent>

        <TabsContent value="settings" className="mt-4">
          <ServicesSettingsSimulator settings={settings} onSaved={loadAll} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
