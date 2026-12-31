import { useEffect, useState } from 'react'
import { AlertTriangle, ArrowRight, Bot, CheckCircle2, Loader2, MoveRight, XCircle } from 'lucide-react'
import { isClosedStage, STAGE_LABELS, type Deal, type DealStage } from '@/types/crm'
import { cn, formatCurrency } from '@/lib/utils'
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

interface StageMoveConfirmDialogProps {
  open: boolean
  deal: Deal | null
  targetStage: DealStage
  initialReason?: string
  initiatedByAssistant?: boolean
  saving?: boolean
  onConfirm: (targetStage: DealStage, reason: string) => void | Promise<void>
  onCancel: () => void
}

export function StageMoveConfirmDialog({
  open,
  deal,
  targetStage,
  initialReason,
  initiatedByAssistant = false,
  saving = false,
  onConfirm,
  onCancel,
}: StageMoveConfirmDialogProps) {
  const [reason, setReason] = useState('')

  useEffect(() => {
    if (open) {
      setReason(initialReason !== undefined ? initialReason : (deal?.closedReason ?? ''))
    }
  }, [open, deal, targetStage, initialReason])

  if (!deal) return null

  const movingToClosed = isClosedStage(targetStage)
  const isWon = targetStage === 'won'
  const isLost = targetStage === 'lost'

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && !saving && onCancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-sm border',
                isWon
                  ? 'border-[#B9DBC6] bg-[#E8F5EC] text-[#175B34]'
                  : isLost
                    ? 'border-[#E8B8B0] bg-[#FCECE9] text-[#A22B1E]'
                    : 'border-primary/25 bg-accent text-primary'
              )}
            >
              {isWon ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : isLost ? (
                <XCircle className="h-4 w-4" />
              ) : (
                <MoveRight className="h-4 w-4" />
              )}
            </div>
            <div>
              <DialogTitle>Confirm pipeline stage move</DialogTitle>
              <DialogDescription className="text-xs mt-0.5">
                {movingToClosed
                  ? 'Closing an agency deal as Won or Lost requires explicit confirmation.'
                  : `Confirm moving ${deal.agencyName} to ${STAGE_LABELS[targetStage]}.`}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {initiatedByAssistant && (
          <div className="flex items-start gap-2 rounded-sm border border-primary/25 bg-accent px-3 py-2 text-xs text-accent-foreground">
            <Bot className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
            <span>
              Requested by a connected AI assistant for deal{' '}
              <code className="rounded-sm bg-card px-1 py-0.5 font-mono text-[11px]">
                {deal.id}
              </code>
              . No pipeline change is applied until you confirm.
            </span>
          </div>
        )}

        <div className="rounded-sm border border-border bg-background/70 p-3.5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="ledger-label">Agency</p>
              <p className="font-display text-base font-bold text-foreground mt-0.5">
                {deal.agencyName}
              </p>
              <p className="text-xs text-muted-foreground font-mono mt-0.5">{deal.id}</p>
            </div>
            <div className="text-right">
              <p className="ledger-label">Deal value</p>
              <p className="font-mono text-base font-semibold text-foreground mt-0.5 tabular-nums">
                {formatCurrency(deal.value)}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-sm border border-border bg-card px-3 py-2.5">
            <div>
              <p className="ledger-label mb-1">Current stage</p>
              <StageBadge stage={deal.stage} />
            </div>
            <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
            <div className="text-right">
              <p className="ledger-label mb-1">New stage</p>
              <StageBadge stage={targetStage} />
            </div>
          </div>
        </div>

        {movingToClosed && (
          <div className="space-y-1.5">
            <Label htmlFor="stage-move-reason" className="ledger-label">
              {isWon ? 'Closing summary (optional)' : 'Loss reason (optional)'}
            </Label>
            <Textarea
              id="stage-move-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                isWon
                  ? 'e.g. Signed 12-month annual agreement after legal review...'
                  : 'e.g. Budget deferred to next quarter / consolidated on existing stack...'
              }
              className="min-h-[72px] text-xs"
            />
          </div>
        )}

        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <AlertTriangle
            className={cn(
              'h-3.5 w-3.5 shrink-0',
              movingToClosed ? 'text-[#B46914]' : 'text-primary'
            )}
          />
          <span>
            This will move <strong className="text-foreground">{deal.agencyName}</strong> from{' '}
            {STAGE_LABELS[deal.stage]} to{' '}
            <strong className="text-foreground">{STAGE_LABELS[targetStage]}</strong> across your
            pipeline.
          </span>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>
            Cancel
          </Button>
          <Button
            type="button"
            variant={isLost ? 'destructive' : 'default'}
            disabled={saving}
            onClick={() => onConfirm(targetStage, reason)}
          >
            {saving ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Updating…
              </>
            ) : (
              `Confirm move to ${STAGE_LABELS[targetStage]}`
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
