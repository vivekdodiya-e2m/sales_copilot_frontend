import { useEffect, useState } from 'react'
import { Bot, Calendar, Loader2, Plus, Sparkles, Trash2, User } from 'lucide-react'
import type { ExtractedActionItem } from '@/types/crm'
import { shiftDateISO } from '@/lib/utils'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'

interface FollowUpReviewModalProps {
  open: boolean
  agencyName: string
  dealId: string
  primaryContactName: string
  defaultOwner: string
  noteContent: string
  initialItems: ExtractedActionItem[]
  source?: 'manual' | 'mcp_claude'
  extractionMode?: 'cerebras' | 'fallback'
  modelName?: string
  latencyMs?: number
  estimatedCostUsd?: number
  warning?: string | null
  saving?: boolean
  onConfirm: (items: ExtractedActionItem[]) => void | Promise<void>
  onCancel: () => void
}

export function FollowUpReviewModal({
  open,
  agencyName,
  dealId,
  primaryContactName,
  defaultOwner,
  noteContent,
  initialItems,
  source = 'manual',
  extractionMode = 'cerebras',
  modelName,
  latencyMs,
  estimatedCostUsd,
  warning,
  saving = false,
  onConfirm,
  onCancel,
}: FollowUpReviewModalProps) {
  const [items, setItems] = useState<ExtractedActionItem[]>(initialItems)

  useEffect(() => {
    if (open) {
      setItems(initialItems.map((i) => ({ ...i })))
    }
  }, [open, initialItems])

  const updateItem = (id: string, patch: Partial<ExtractedActionItem>) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)))
  }

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id))
  }

  const addBlankRow = () => {
    setItems((prev) => [
      ...prev,
      {
        id: `manual-${Date.now()}`,
        description: '',
        dueDate: shiftDateISO(3),
        contactName: primaryContactName,
        assignee: defaultOwner,
        included: true,
      },
    ])
  }

  const selectedCount = items.filter((i) => i.included && i.description.trim().length > 0).length

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && !saving && onCancel()}>
      <DialogContent className="sm:max-w-2xl max-h-[88vh] flex flex-col">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-sm border border-primary/25 bg-accent text-primary">
              {source === 'mcp_claude' ? (
                <Bot className="h-4 w-4" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
            </div>
            <div>
              <DialogTitle>Review extracted follow-ups before saving</DialogTitle>
              <DialogDescription className="text-xs mt-0.5">
                {agencyName} ({dealId}) — verify or edit suggested tasks before persisting to
                PostgreSQL.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {/* Guardrail & provenance notice */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#E8CBA0] border-l-[3px] border-l-[#B46914] bg-[#FCF3E3]/70 px-3 py-2 text-xs text-[#6E3E0B]">
            <span>
              <strong>Human review required:</strong> Neither the note nor follow-ups are persisted
              until you click <strong>Confirm and Save</strong>.
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <Badge
                variant={extractionMode === 'cerebras' ? 'default' : 'warning'}
                className="text-[10px]"
              >
                {extractionMode === 'cerebras'
                  ? `Cerebras · ${modelName || 'qwen-3.8-27b'}`
                  : 'Validated Fallback'}
              </Badge>
              {typeof latencyMs === 'number' && latencyMs > 0 && (
                <span className="font-mono text-[10px] text-[#8A4F0F]">{latencyMs}ms</span>
              )}
              {typeof estimatedCostUsd === 'number' && estimatedCostUsd > 0 && (
                <span className="font-mono text-[10px] text-[#8A4F0F]">
                  ${estimatedCostUsd.toFixed(5)}
                </span>
              )}
            </div>
          </div>

          {warning && (
            <div className="rounded-sm border border-border bg-surface-recessed/70 px-3 py-2 text-[11px] text-muted-foreground">
              {warning}
            </div>
          )}

          {/* Original note preview */}
          <div className="rounded-sm border border-border bg-background/70 p-3">
            <p className="ledger-label mb-1">Call note to be saved</p>
            <p className="text-xs text-foreground/85 leading-relaxed whitespace-pre-wrap">
              {noteContent}
            </p>
          </div>

          {/* Extracted follow-ups editable list */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-foreground">
                  Extracted action items ({selectedCount} selected)
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Uncheck any item to omit it, or adjust descriptions and due dates below.
                </p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={addBlankRow}>
                <Plus className="h-3.5 w-3.5" />
                Add item
              </Button>
            </div>

            {items.length === 0 ? (
              <div className="rounded-sm border border-dashed border-border-strong px-4 py-6 text-center text-xs text-muted-foreground">
                No follow-ups selected. Confirming will save the call note to the timeline only.
              </div>
            ) : (
              <div className="space-y-2.5">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-sm border p-3 transition-colors ${
                      item.included
                        ? 'border-border bg-card'
                        : 'border-border/60 bg-surface-recessed/50 opacity-65'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <Checkbox
                        checked={item.included}
                        onCheckedChange={(checked) =>
                          updateItem(item.id, { included: Boolean(checked) })
                        }
                        className="mt-1.5"
                      />
                      <div className="flex-1 space-y-2.5">
                        <div className="space-y-1">
                          <Label className="text-[11px] text-muted-foreground">
                            Next step / follow-up task
                          </Label>
                          <Input
                            value={item.description}
                            onChange={(e) => updateItem(item.id, { description: e.target.value })}
                            placeholder="Describe the follow-up action..."
                            className="h-8 text-xs"
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div className="space-y-1">
                            <Label className="flex items-center gap-1 text-[11px] text-muted-foreground">
                              <Calendar className="h-3 w-3" />
                              Suggested date
                            </Label>
                            <Input
                              type="date"
                              value={item.dueDate}
                              onChange={(e) => updateItem(item.id, { dueDate: e.target.value })}
                              className="h-8 text-xs"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="flex items-center gap-1 text-[11px] text-muted-foreground">
                              <User className="h-3 w-3" />
                              Associated contact
                            </Label>
                            <Input
                              value={item.contactName}
                              onChange={(e) => updateItem(item.id, { contactName: e.target.value })}
                              className="h-8 text-xs"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[11px] text-muted-foreground">
                              Owner / responsible
                            </Label>
                            <Input
                              value={item.assignee}
                              onChange={(e) => updateItem(item.id, { assignee: e.target.value })}
                              className="h-8 text-xs"
                            />
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="mt-1 rounded-sm p-1 text-muted-foreground hover:bg-surface-hover hover:text-destructive"
                        title="Remove follow-up"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="border-t border-border pt-4 gap-2 sm:gap-2">
          <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>
            Cancel
          </Button>
          <Button type="button" disabled={saving} onClick={() => onConfirm(items)}>
            {saving ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Saving…
              </>
            ) : (
              'Confirm and Save'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
