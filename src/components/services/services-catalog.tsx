'use client'

import { useEffect, useState } from 'react'
import { Edit3, Plus, RefreshCw, Save, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { toast } from 'sonner'
import type { ServiceCategory, ServiceFaqEntry, ServiceItem } from '@/lib/services/types'

interface Props {
  categories: ServiceCategory[]
  items: ServiceItem[]
  onReload: () => Promise<void>
}

export function ServicesCatalogManager({ categories, items, onReload }: Props) {
  const [selectedCatId, setSelectedCatId] = useState<string>(categories[0]?.id ?? '')
  const [selectedItemId, setSelectedItemId] = useState<string>('')
  const [newCatName, setNewCatName] = useState('')
  const [newItemName, setNewItemName] = useState('')
  const [busy, setBusy] = useState(false)

  // Category header edit draft
  const [catName, setCatName] = useState('')
  const [catDesc, setCatDesc] = useState('')
  const [catHeader, setCatHeader] = useState('')
  const [catAliases, setCatAliases] = useState('')

  // Item KB edit draft
  const [itemForm, setItemForm] = useState({
    name: '',
    name_hi: '',
    description: '',
    process_steps: '',
    required_documents: '',
    eligibility: '',
    government_fees: '',
    service_charge: '',
    estimated_time: '',
    official_website: '',
    aliases: '',
    ai_notes: '',
    faqs: [] as ServiceFaqEntry[],
  })

  useEffect(() => {
    if (!selectedCatId && categories.length > 0) {
      setSelectedCatId(categories[0].id)
    }
  }, [categories, selectedCatId])

  const selectedCat = categories.find((c) => c.id === selectedCatId) ?? null
  const catItems = items.filter((i) => i.category_id === selectedCatId)

  useEffect(() => {
    if (selectedCat) {
      setCatName(selectedCat.name)
      setCatDesc(selectedCat.description ?? '')
      setCatHeader(selectedCat.sub_menu_header ?? '')
      setCatAliases((selectedCat.aliases ?? []).join(', '))
    }
  }, [selectedCat])

  useEffect(() => {
    if (catItems.length > 0 && !catItems.some((i) => i.id === selectedItemId)) {
      setSelectedItemId(catItems[0].id)
    } else if (catItems.length === 0) {
      setSelectedItemId('')
    }
  }, [catItems, selectedItemId])

  const selectedItem = catItems.find((i) => i.id === selectedItemId) ?? null

  useEffect(() => {
    if (selectedItem) {
      setItemForm({
        name: selectedItem.name,
        name_hi: selectedItem.name_hi ?? '',
        description: selectedItem.description ?? '',
        process_steps: selectedItem.process_steps ?? '',
        required_documents: selectedItem.required_documents ?? '',
        eligibility: selectedItem.eligibility ?? '',
        government_fees: selectedItem.government_fees ?? '',
        service_charge: selectedItem.service_charge ?? '',
        estimated_time: selectedItem.estimated_time ?? '',
        official_website: selectedItem.official_website ?? '',
        aliases: (selectedItem.aliases ?? []).join(', '),
        ai_notes: selectedItem.ai_notes ?? '',
        faqs: Array.isArray(selectedItem.faqs) ? selectedItem.faqs : [],
      })
    }
  }, [selectedItem])

  async function seedDefaults() {
    setBusy(true)
    try {
      const res = await fetch('/api/services/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ seed_defaults: true }),
      })
      if (!res.ok) throw new Error('Seed failed')
      toast.success('Default Government Services & Knowledge Base loaded')
      await onReload()
    } catch {
      toast.error('Failed to load defaults')
    } finally {
      setBusy(false)
    }
  }

  async function addCategory() {
    if (!newCatName.trim()) return
    setBusy(true)
    try {
      const res = await fetch('/api/services/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newCatName.trim(),
          sort_order: categories.length + 1,
        }),
      })
      if (!res.ok) throw new Error('Failed')
      const j = await res.json()
      setNewCatName('')
      setSelectedCatId(j.category.id)
      toast.success('Category created')
      await onReload()
    } catch {
      toast.error('Failed to create category')
    } finally {
      setBusy(false)
    }
  }

  async function toggleCategory(cat: ServiceCategory) {
    const res = await fetch(`/api/services/categories/${cat.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_enabled: !cat.is_enabled }),
    })
    if (res.ok) {
      toast.success(`${cat.name} ${cat.is_enabled ? 'disabled' : 'enabled'}`)
      await onReload()
    }
  }

  async function deleteCategory(cat: ServiceCategory) {
    const res = await fetch(`/api/services/categories/${cat.id}`, { method: 'DELETE' })
    if (res.ok) {
      toast.success(`Deleted ${cat.name}`)
      if (selectedCatId === cat.id) setSelectedCatId('')
      await onReload()
    }
  }

  async function saveCategoryMeta() {
    if (!selectedCat) return
    setBusy(true)
    try {
      const res = await fetch(`/api/services/categories/${selectedCat.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: catName,
          description: catDesc,
          sub_menu_header: catHeader,
          aliases: catAliases
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      })
      if (!res.ok) throw new Error('Failed')
      toast.success('Category updated')
      await onReload()
    } catch {
      toast.error('Failed to save category')
    } finally {
      setBusy(false)
    }
  }

  async function addItem() {
    if (!newItemName.trim() || !selectedCatId) return
    setBusy(true)
    try {
      const res = await fetch('/api/services/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category_id: selectedCatId,
          name: newItemName.trim(),
          sort_order: catItems.length + 1,
        }),
      })
      if (!res.ok) throw new Error('Failed')
      const j = await res.json()
      setNewItemName('')
      setSelectedItemId(j.item.id)
      toast.success('Sub-service added')
      await onReload()
    } catch {
      toast.error('Failed to add sub-service')
    } finally {
      setBusy(false)
    }
  }

  async function toggleItem(item: ServiceItem) {
    const res = await fetch(`/api/services/items/${item.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_enabled: !item.is_enabled }),
    })
    if (res.ok) {
      toast.success(`${item.name} ${item.is_enabled ? 'disabled' : 'enabled'}`)
      await onReload()
    }
  }

  async function deleteItem(item: ServiceItem) {
    const res = await fetch(`/api/services/items/${item.id}`, { method: 'DELETE' })
    if (res.ok) {
      toast.success(`Deleted ${item.name}`)
      await onReload()
    }
  }

  async function saveItemKb() {
    if (!selectedItem) return
    setBusy(true)
    try {
      const res = await fetch(`/api/services/items/${selectedItem.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...itemForm,
          aliases: itemForm.aliases
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          faqs: itemForm.faqs.filter((f) => f.q.trim() && f.a.trim()),
        }),
      })
      if (!res.ok) throw new Error('Failed')
      toast.success('Service & AI Knowledge Base saved')
      await onReload()
    } catch {
      toast.error('Failed to save Knowledge Base')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Add, edit, enable or disable service categories, sub-services, fees, documents, and FAQs used by WhatsApp Automation & AI Q&A.
        </p>
        <Button variant="outline" size="sm" onClick={seedDefaults} disabled={busy}>
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Restore Missing Default Services
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Column 1: Categories (Section A) */}
        <Card className="lg:col-span-4">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">A. Service Categories</CardTitle>
            <CardDescription>Main WhatsApp menu items</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Input
                placeholder="New category name..."
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
              />
              <Button size="icon" onClick={addCategory} disabled={busy || !newCatName.trim()}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>

            <div className="space-y-1.5">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  onClick={() => setSelectedCatId(cat.id)}
                  className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-sm transition-colors ${
                    selectedCatId === cat.id
                      ? 'border-primary bg-primary/10 font-medium'
                      : 'border-border hover:bg-muted/50'
                  }`}
                >
                  <span className="truncate pr-2">{cat.name}</span>
                  <div className="flex flex-shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        toggleCategory(cat)
                      }}
                    >
                      <Badge variant={cat.is_enabled ? 'default' : 'secondary'} className="text-[10px]">
                        {cat.is_enabled ? 'ON' : 'OFF'}
                      </Badge>
                    </button>
                    <button
                      type="button"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={(e) => {
                        e.stopPropagation()
                        deleteCategory(cat)
                      }}
                      title="Delete category"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {selectedCat && (
              <div className="space-y-2 border-t border-border pt-3">
                <p className="text-xs font-semibold text-foreground">
                  <Edit3 className="mr-1 inline h-3 w-3" /> Edit Selected Category
                </p>
                <Input value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="Name" />
                <Input
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Short description"
                />
                <Textarea
                  rows={3}
                  value={catHeader}
                  onChange={(e) => setCatHeader(e.target.value)}
                  placeholder="Sub-menu Hindi header message..."
                />
                <Input
                  value={catAliases}
                  onChange={(e) => setCatAliases(e.target.value)}
                  placeholder="Keywords (comma separated)"
                />
                <Button size="sm" onClick={saveCategoryMeta} disabled={busy} className="w-full">
                  <Save className="mr-1.5 h-3.5 w-3.5" /> Save Category
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Column 2 & 3: Sub-Services + AI Knowledge Base (Sections B & C) */}
        <Card className="lg:col-span-8">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              B & C. Sub-Services & AI Knowledge Base {selectedCat ? `— ${selectedCat.name}` : ''}
            </CardTitle>
            <CardDescription>
              Select a sub-service to edit process steps, documents, fees, timelines, portal URL & FAQs
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input
                placeholder="Add new sub-service under this category..."
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
                disabled={!selectedCatId}
              />
              <Button onClick={addItem} disabled={busy || !newItemName.trim() || !selectedCatId}>
                <Plus className="mr-1.5 h-4 w-4" /> Add Service
              </Button>
            </div>

            <div className="flex flex-wrap gap-2">
              {catItems.map((it) => (
                <div
                  key={it.id}
                  onClick={() => setSelectedItemId(it.id)}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
                    selectedItemId === it.id
                      ? 'border-primary bg-primary/10 font-semibold text-foreground'
                      : 'border-border bg-muted/30 hover:bg-muted'
                  }`}
                >
                  <span className="max-w-[220px] truncate">{it.name}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      toggleItem(it)
                    }}
                  >
                    <Badge variant={it.is_enabled ? 'default' : 'secondary'} className="text-[10px]">
                      {it.is_enabled ? 'ON' : 'OFF'}
                    </Badge>
                  </button>
                  <button
                    type="button"
                    className="text-muted-foreground hover:text-destructive"
                    onClick={(e) => {
                      e.stopPropagation()
                      deleteItem(it)
                    }}
                    title="Delete sub-service"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>

            {selectedItem ? (
              <div className="space-y-3 border-t border-border pt-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium">Service Name</label>
                    <Input
                      value={itemForm.name}
                      onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Hindi Display Title</label>
                    <Input
                      value={itemForm.name_hi}
                      onChange={(e) => setItemForm({ ...itemForm, name_hi: e.target.value })}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium">Service Description</label>
                  <Textarea
                    rows={2}
                    value={itemForm.description}
                    onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium">Complete Process (Step-by-step)</label>
                  <Textarea
                    rows={4}
                    value={itemForm.process_steps}
                    onChange={(e) => setItemForm({ ...itemForm, process_steps: e.target.value })}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium">Required Documents</label>
                    <Textarea
                      rows={2}
                      value={itemForm.required_documents}
                      onChange={(e) =>
                        setItemForm({ ...itemForm, required_documents: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Eligibility</label>
                    <Textarea
                      rows={2}
                      value={itemForm.eligibility}
                      onChange={(e) => setItemForm({ ...itemForm, eligibility: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs font-medium">Government Fees</label>
                    <Input
                      value={itemForm.government_fees}
                      onChange={(e) => setItemForm({ ...itemForm, government_fees: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Our Service Charges</label>
                    <Input
                      value={itemForm.service_charge}
                      onChange={(e) => setItemForm({ ...itemForm, service_charge: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Estimated Time</label>
                    <Input
                      value={itemForm.estimated_time}
                      onChange={(e) => setItemForm({ ...itemForm, estimated_time: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">Official Website</label>
                    <Input
                      value={itemForm.official_website}
                      onChange={(e) =>
                        setItemForm({ ...itemForm, official_website: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium">Natural Language Keywords / Aliases</label>
                    <Input
                      value={itemForm.aliases}
                      onChange={(e) => setItemForm({ ...itemForm, aliases: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">AI Safety / Privacy Instructions</label>
                    <Input
                      value={itemForm.ai_notes}
                      onChange={(e) => setItemForm({ ...itemForm, ai_notes: e.target.value })}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium">Frequently Asked Questions (FAQs)</label>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setItemForm({
                          ...itemForm,
                          faqs: [...itemForm.faqs, { q: '', a: '' }],
                        })
                      }
                    >
                      <Plus className="mr-1 h-3 w-3" /> Add FAQ
                    </Button>
                  </div>
                  {itemForm.faqs.map((faq, idx) => (
                    <div key={idx} className="grid gap-2 rounded-md border border-border p-2 sm:grid-cols-2">
                      <Input
                        placeholder="Question"
                        value={faq.q}
                        onChange={(e) => {
                          const next = [...itemForm.faqs]
                          next[idx] = { ...next[idx], q: e.target.value }
                          setItemForm({ ...itemForm, faqs: next })
                        }}
                      />
                      <div className="flex gap-1.5">
                        <Input
                          placeholder="Answer"
                          value={faq.a}
                          onChange={(e) => {
                            const next = [...itemForm.faqs]
                            next[idx] = { ...next[idx], a: e.target.value }
                            setItemForm({ ...itemForm, faqs: next })
                          }}
                        />
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() =>
                            setItemForm({
                              ...itemForm,
                              faqs: itemForm.faqs.filter((_, i) => i !== idx),
                            })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>

                <Button onClick={saveItemKb} disabled={busy} className="w-full sm:w-auto">
                  <Save className="mr-1.5 h-4 w-4" /> Save Sub-Service & Knowledge Base
                </Button>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Select or add a sub-service to edit its details.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
              }
