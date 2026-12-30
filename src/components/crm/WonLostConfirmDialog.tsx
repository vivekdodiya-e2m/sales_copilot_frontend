import { useEffect, useState } from 'react'
import { AlertTriangle, ArrowRight, Bot, CheckCircle2, XCircle } from 'lucide-react'
import type { Deal, DealStage } from '@/types/crm'
import { STAGE_LABELS } from '@/types/crm'
import { formatCurrency, cn } from '@/lib/utils'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { StageBadge } from './StageBadge'

interface WonLostConfirmDialogProps {
  open: boolean
  deal: Deal | null
  proposedStage: 'won' | 'lost'
  allowOutcomeToggle?: boolean
  initiatedByMcp?: boolean
  onConfirm: (finalStage: 'won' | 'lost', reason: string) => void
  onCancel: () => void
}

export function WonLostConfirmDialog({
  open,
  deal,
  proposedStage,
  allowOutcomeToggle = false,
  initiatedByMcp = false,
  onConfirm,
  onCancel,
}: WonLostConfirmDialogProps) {
  const [selectedOutcome, setSelectedOutcome] = useState<'won' | 'lost'>(proposedStage)
  const [reason, setReason] = useState('')

  useEffect(() => {
    if (open) {
      setSelectedOutcome(proposedStage)
      setReason(deal?.closedReason ?? '')
    }
  }, [open, proposedStage, deal])

  if (!deal) return null

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onCancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-md border',
                selectedOutcome === 'won'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
              )}
            >
              {selectedOutcome === 'won' ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <XCircle className="h-4 w-4" />
              )}
            </div>
            <div>
              <DialogTitle>Confirm deal stage change</DialogTitle>
              <DialogDescription className="text-xs mt-0.5">
                Closing a deal as Won or Lost requires explicit confirmation.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {initiatedByMcp && (
          <div className="flex items-start gap-2 rounded-md border border-indigo-200/80 bg-indigo-50/60 px-3 py-2 text-xs text-indigo-900">
            <Bot className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
            <span>
              Requested via <strong>Claude Desktop (MCP)</strong> using unique deal ID{' '}
              <code className="rounded bg-white/80 px-1 py-0.5 font-mono text-[11px]">{deal.id}</code>.
              No pipeline change is applied until you confirm.
            </span>
          </div>
        )}

        <div className="rounded-lg border border-border bg-slate-50/70 p-3.5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Agency
              </p>
              <p className="text-sm font-semibold text-slate-900 mt-0.5">{deal.agencyName}</p>
              <p className="text-xs text-slate-500 font-mono mt-0.5">{deal.id}</p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Deal value
              </p>
              <p className="text-sm font-semibold text-slate-900 mt-0.5">
                {formatCurrency(deal.value)}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-white px-3 py-2.5">
            <div>
              <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400 mb-1">
                Current stage
              </p>
              <StageBadge stage={deal.stage} />
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
            <div className="text-right">
              <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400 mb-1">
                Proposed new stage
              </p>
              <StageBadge stage={selectedOutcome as DealStage} />
            </div>
          </div>

          {allowOutcomeToggle && (
            <div className="space-y-1.5">
              <Label className="text-[11px] text-slate-500">Select closed outcome</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedOutcome('won')}
                  className={cn(
                    'flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors',
                    selectedOutcome === 'won'
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800 shadow-subtle'
                      : 'border-border bg-white text-slate-600 hover:bg-slate-50'
                  )}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Mark as Won
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedOutcome('lost')}
                  className={cn(
                    'flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors',
                    selectedOutcome === 'lost'
                      ? 'border-rose-300 bg-rose-50 text-rose-800 shadow-subtle'
                      : 'border-border bg-white text-slate-600 hover:bg-slate-50'
                  )}
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Mark as Lost
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="closed-reason">
            {selectedOutcome === 'won' ? 'Closing summary (optional)' : 'Loss reason (optional)'}
          </Label>
          <Textarea
            id="closed-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={
              selectedOutcome === 'won'
                ? 'e.g. Signed 12-month annual agreement after legal review...'
                : 'e.g. Consolidated onto existing enterprise suite / budget deferred...'
            }
            className="min-h-[72px] text-xs"
          />
        </div>

        <div className="flex items-center gap-2 text-[11px] text-slate-500">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-500" />
          <span>
            This will move <strong>{deal.agencyName}</strong> from {STAGE_LABELS[deal.stage]} to{' '}
            <strong>{STAGE_LABELS[selectedOutcome]}</strong> across your pipeline.
          </span>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            type="button"
            variant={selectedOutcome === 'lost' ? 'destructive' : 'default'}
            onClick={() => onConfirm(selectedOutcome, reason)}
          >
            Confirm change
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
