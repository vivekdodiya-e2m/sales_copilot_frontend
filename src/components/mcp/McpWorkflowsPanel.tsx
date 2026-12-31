import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Clock, Inbox, RefreshCw, ShieldCheck } from 'lucide-react'
import { useCrm } from '@/context/CrmContext'
import { useToast } from '@/components/ui/toast'
import type { ExtractedActionItem } from '@/types/crm'
import type { PendingConfirmation } from '@/types/mcp'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { FollowUpReviewModal } from '@/components/crm/FollowUpReviewModal'

export function McpWorkflowsPanel() {
  const {
    pendingConfirmations,
    getDealById,
    getContactById,
    confirmAndSaveNote,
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
                Call notes and follow-ups submitted by connected AI assistants wait here until a
                team member reviews and approves them.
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
                No AI-submitted notes or follow-ups are waiting for approval. New items submitted
                from Claude or another connected assistant will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {pendingConfirmations.map((item) => {
                const itemCount = item.payload.extractedItems?.length ?? 0
                return (
                  <div
                    key={item.id}
                    className="flex flex-col gap-3 rounded-sm border border-[#E8CBA0] border-l-[3px] border-l-[#B46914] bg-[#FCF3E3]/55 p-4 text-xs sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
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
                        <Badge variant="outline" className="bg-card text-[10px]">
                          {itemCount} follow-up{itemCount === 1 ? '' : 's'}
                        </Badge>
                      </div>
                      <p className="text-foreground/85 line-clamp-2 leading-relaxed">
                        {item.payload.noteContent || 'Pending note submission'}
                      </p>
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
                            title: 'Submission dismissed',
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
          assistants can read pipeline context and draft call notes, but nothing is saved to a deal
          until you review and approve it here.
        </p>
      </div>

      {activePending && (
        <FollowUpReviewModal
          open={Boolean(activePending)}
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
    </div>
  )
}
