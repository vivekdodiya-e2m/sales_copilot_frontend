import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Clock, Inbox, RefreshCw, ShieldCheck } from 'lucide-react'
import { useCrm } from '@/context/CrmContext'
import { useToast } from '@/components/ui/toast'
import { STAGE_LABELS, type DealStage, type ExtractedActionItem } from '@/types/crm'
import type { PendingConfirmation } from '@/types/mcp'
import { formatCurrency } from '@/lib/utils'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { StageBadge } from '@/components/crm/StageBadge'
import { FollowUpReviewModal } from '@/components/crm/FollowUpReviewModal'
import { StageMoveConfirmDialog } from '@/components/crm/StageMoveConfirmDialog'

export function McpWorkflowsPanel() {
  const {
    pendingConfirmations,
    getDealById,
    getContactById,
    confirmAndSaveNote,
    confirmPendingStageChange,
    cancelPendingConfirmation,
    refreshMcpLive,
  } = useCrm()
  const { toast } = useToast()

  const [activePending, setActivePending] = useState<PendingConfirmation | null>(null)
  const [savingQueueItem, setSavingQueueItem] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const activePendingDeal = activePending ? getDealById(activePending.dealId) : undefined
  const activePendingContact = activePendingDeal
    ? getContactById(activePendingDeal.primaryContactId)
    : undefined

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      await refreshMcpLive()
    } finally {
      setRefreshing(false)
    }
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader className="border-b border-border pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Inbox className="h-4 w-4 text-primary" />
                Pending approvals ({pendingConfirmations.length})
              </CardTitle>
              <CardDescription className="mt-1">
                Call notes, follow-ups, and Won/Lost stage changes submitted by connected AI
                assistants wait here until a team member reviews and approves them.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 text-xs"
              disabled={refreshing}
              onClick={handleRefresh}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-5">
          {pendingConfirmations.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-sm border border-dashed border-border-strong bg-background/60 px-6 py-12 text-center">
              <CheckCircle2 className="h-6 w-6 text-primary/70 mb-2" />
              <p className="font-display text-base font-bold text-foreground">All caught up</p>
              <p className="mt-1 max-w-sm text-xs text-muted-foreground leading-relaxed">
                No AI-submitted notes or Won/Lost stage requests are waiting for approval. New
                items submitted from Claude or another connected assistant appear here
                automatically.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {pendingConfirmations.map((item) => {
                const isStageChange = item.kind === 'stage_change'
                const itemCount = item.payload.extractedItems?.length ?? 0
                const dealValue = item.payload.dealValue ?? getDealById(item.dealId)?.value

                return (
                  <div
                    key={item.id}
                    className="flex flex-col gap-3 rounded-sm border border-[#E8CBA0] border-l-[3px] border-l-[#B46914] bg-[#FCF3E3]/55 p-4 text-xs sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={isStageChange ? 'warning' : 'secondary'}
                          className="text-[10px]"
                        >
                          {isStageChange ? 'Close deal' : 'Call note'}
                        </Badge>
                        <Link
                          to={`/deals/${item.dealId}`}
                          className="font-semibold text-sm text-foreground hover:text-primary hover:underline"
                        >
                          {item.agencyName || item.dealId}
                        </Link>
                        <code className="rounded-sm border border-[#E8CBA0] bg-card px-1.5 py-0 font-mono text-[10.5px] font-semibold text-[#6E3E0B]">
                          {item.id}
                        </code>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {item.dealId}
                        </span>
                        {isStageChange && typeof dealValue === 'number' && (
                          <span className="font-mono text-[11px] font-semibold text-foreground tabular-nums">
                            {formatCurrency(dealValue)}
                          </span>
                        )}
                        {!isStageChange && (
                          <Badge variant="outline" className="bg-card text-[10px]">
                            {itemCount} follow-up{itemCount === 1 ? '' : 's'}
                          </Badge>
                        )}
                      </div>

                      {isStageChange ? (
                        <div className="space-y-1.5 pt-0.5">
                          {item.payload.currentStage && item.payload.proposedStage && (
                            <div className="flex items-center gap-2">
                              <StageBadge stage={item.payload.currentStage} />
                              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                              <StageBadge stage={item.payload.proposedStage} />
                            </div>
                          )}
                          {item.payload.closedReason && (
                            <p className="text-foreground/85 line-clamp-2 leading-relaxed">
                              {item.payload.closedReason}
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="text-foreground/85 line-clamp-2 leading-relaxed">
                          {item.payload.noteContent || 'Pending note submission'}
                        </p>
                      )}

                      <p className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        Submitted via {item.createdBy}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button size="sm" onClick={() => setActivePending(item)}>
                        Review &amp; Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          await cancelPendingConfirmation(item.id)
                          toast({
                            title: 'Request dismissed',
                            description: 'Discarded without modifying the deal.',
                          })
                        }}
                      >
                        Dismiss
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex items-start gap-2.5 rounded-sm border border-primary/25 border-l-[3px] border-l-primary bg-accent/45 px-4 py-3 text-xs text-foreground/90">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p className="leading-relaxed text-muted-foreground">
          <strong className="text-foreground">Approval protection is active:</strong> Connected AI
          assistants can read pipeline context and advance open stages, but call notes and Won/Lost
          closures always wait here for team approval before saving.
        </p>
      </div>

      {activePending && activePending.kind === 'call_note' && (
        <FollowUpReviewModal
          open={true}
          agencyName={activePending.agencyName || activePending.dealId}
          dealId={activePending.dealId}
          primaryContactName={activePendingContact?.name ?? 'Primary Contact'}
          defaultOwner={activePendingDeal?.owner ?? 'Ananya Menon'}
          noteContent={activePending.payload.noteContent ?? ''}
          initialItems={activePending.payload.extractedItems ?? []}
          saving={savingQueueItem}
          source="mcp_claude"
          onConfirm={async (confirmedItems: ExtractedActionItem[]) => {
            setSavingQueueItem(true)
            try {
              const saved = await confirmAndSaveNote({
                dealId: activePending.dealId,
                content: activePending.payload.noteContent ?? '',
                source: 'mcp_claude',
                confirmationId: activePending.id,
                confirmedFollowUps: confirmedItems,
              })
              setActivePending(null)
              toast({
                title: 'Call note approved and saved',
                description: `Saved note and ${saved.createdFollowUpCount} follow-up(s) to ${activePending.agencyName || activePending.dealId}.`,
                variant: 'success',
              })
            } catch (err) {
              toast({
                title: 'Save failed',
                description: err instanceof Error ? err.message : 'Unable to save note.',
                variant: 'destructive',
              })
            } finally {
              setSavingQueueItem(false)
            }
          }}
          onCancel={() => setActivePending(null)}
        />
      )}

      {activePending && activePending.kind === 'stage_change' && activePendingDeal && (
        <StageMoveConfirmDialog
          open={true}
          deal={activePendingDeal}
          targetStage={(activePending.payload.proposedStage as DealStage) ?? 'won'}
          initialReason={activePending.payload.closedReason ?? ''}
          initiatedByAssistant={true}
          saving={savingQueueItem}
          onCancel={() => setActivePending(null)}
          onConfirm={async (finalStage, reason) => {
            setSavingQueueItem(true)
            try {
              await confirmPendingStageChange(activePending.id, finalStage, reason)
              setActivePending(null)
              toast({
                title: `${activePendingDeal.agencyName} marked as ${STAGE_LABELS[finalStage]}`,
                description: 'Stage change approved and saved.',
                variant: finalStage === 'won' ? 'success' : 'default',
              })
            } catch (err) {
              toast({
                title: 'Approval failed',
                description: err instanceof Error ? err.message : 'Unable to update deal stage.',
                variant: 'destructive',
              })
            } finally {
              setSavingQueueItem(false)
            }
          }}
        />
      )}
    </div>
  )
}
