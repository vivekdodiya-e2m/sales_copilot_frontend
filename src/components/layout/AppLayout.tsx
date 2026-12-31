import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { AlertCircle, Inbox, RefreshCw } from 'lucide-react'
import { useCrm } from '@/context/CrmContext'
import { useToast } from '@/components/ui/toast'
import type { ExtractedActionItem } from '@/types/crm'
import type { PendingConfirmation } from '@/types/mcp'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import { FollowUpReviewModal } from '@/components/crm/FollowUpReviewModal'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'

export function AppLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [activeApproval, setActiveApproval] = useState<PendingConfirmation | null>(null)
  const [savingApproval, setSavingApproval] = useState(false)

  const location = useLocation()
  const { toast } = useToast()
  const {
    loading,
    error,
    deals,
    pendingConfirmations,
    getDealById,
    getContactById,
    confirmAndSaveNote,
    cancelPendingConfirmation,
    refreshData,
  } = useCrm()

  // Notify immediately when a brand-new approval request arrives from a connected AI assistant
  const initializedSeenRef = useRef(false)
  const seenIdsRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    const currentIds = new Set(pendingConfirmations.map((p) => p.id))
    if (!initializedSeenRef.current) {
      if (!loading) {
        seenIdsRef.current = currentIds
        initializedSeenRef.current = true
      }
      return
    }

    for (const item of pendingConfirmations) {
      if (!seenIdsRef.current.has(item.id)) {
        toast({
          title: `New approval request · ${item.agencyName || item.dealId}`,
          description: `${item.id} (${item.dealId}) is ready to review at the top of your screen.`,
          variant: 'warning',
        })
      }
    }
    seenIdsRef.current = currentIds
  }, [pendingConfirmations, loading, toast])

  const showInitialSkeleton = loading && deals.length === 0 && !error
  const latestPending = pendingConfirmations[0] ?? null
  const onIntegrationsPage = location.pathname === '/mcp-admin'

  const activeDeal = activeApproval ? getDealById(activeApproval.dealId) : undefined
  const activeContact = activeDeal ? getContactById(activeDeal.primaryContactId) : undefined

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-background text-foreground">
      {/* Unified dark architectural masthead & workspace navigation */}
      <Topbar onOpenMobileMenu={() => setMobileMenuOpen(true)} />

      {/* Mobile slide-over navigation sheet */}
      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent side="left" className="w-72 p-0 bg-rail border-rail-border text-rail-foreground">
          <Sidebar onNavigate={() => setMobileMenuOpen(false)} />
        </SheetContent>
      </Sheet>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8B8B0] bg-[#FCECE9] px-4 py-2.5 text-xs text-[#8D2419] lg:px-6"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
            <span>{error}</span>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="h-7 bg-card text-xs"
            onClick={() => refreshData()}
          >
            <RefreshCw className="h-3 w-3" />
            Retry
          </Button>
        </div>
      )}

      {/* Live Global Approval Bar — appears automatically on screen without refresh */}
      {latestPending && !onIntegrationsPage && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#E2C28E] bg-[#FCF3E3] px-4 py-2 text-xs lg:px-6"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm bg-[#B46914]/15 text-[#8A4F0F]">
              <Inbox className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-[#5C3408]">Approval requested:</span>
                <span className="font-semibold text-foreground truncate">
                  {latestPending.agencyName || latestPending.dealId}
                </span>
                <code className="rounded-sm border border-[#E2C28E] bg-card px-1.5 py-0 font-mono text-[10.5px] font-semibold text-[#6E3E0B]">
                  {latestPending.id}
                </code>
                <span className="font-mono text-[10.5px] text-[#7A470E]">
                  ({latestPending.dealId})
                </span>
              </div>
              {latestPending.payload.noteContent && (
                <p className="text-[11px] text-[#7A470E] line-clamp-1">
                  {latestPending.payload.noteContent}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button size="sm" className="h-7 text-xs" onClick={() => setActiveApproval(latestPending)}>
              Review &amp; Approve
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-xs text-[#6E3E0B] hover:bg-[#F3E2C3]"
              onClick={async () => {
                await cancelPendingConfirmation(latestPending.id)
                toast({
                  title: 'Submission dismissed',
                  description: `${latestPending.id} discarded without modifying the deal.`,
                })
              }}
            >
              Dismiss
            </Button>
            {pendingConfirmations.length > 1 && (
              <Link
                to="/mcp-admin"
                className="font-mono text-[11px] font-medium text-primary hover:underline pl-1"
              >
                All ({pendingConfirmations.length}) →
              </Link>
            )}
          </div>
        </div>
      )}

      <main className="flex-1 overflow-y-auto">
        {showInitialSkeleton ? (
          <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8 space-y-6">
            <div className="flex items-end justify-between border-b border-border pb-4">
              <div className="space-y-2">
                <div className="skeleton-bar h-3 w-28" />
                <div className="skeleton-bar h-7 w-64" />
              </div>
              <p className="font-mono text-xs text-muted-foreground">
                Syncing deals, contacts &amp; follow-ups…
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3 lg:grid-cols-5">
              {[0, 1, 2, 3, 4].map((col) => (
                <div
                  key={col}
                  className="space-y-3 border-t-2 border-border-strong pt-3"
                >
                  <div className="flex justify-between">
                    <div className="skeleton-bar h-3.5 w-20" />
                    <div className="skeleton-bar h-3.5 w-14" />
                  </div>
                  <div className="space-y-2.5">
                    <div className="h-28 rounded-sm border border-border bg-card p-3 space-y-2.5">
                      <div className="skeleton-bar h-4 w-3/4" />
                      <div className="skeleton-bar h-3 w-1/3" />
                      <div className="skeleton-bar h-4 w-1/2" />
                    </div>
                    <div className="h-24 rounded-sm border border-border bg-card p-3 space-y-2.5">
                      <div className="skeleton-bar h-4 w-2/3" />
                      <div className="skeleton-bar h-3 w-1/2" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <Outlet />
        )}
      </main>

      {/* Inline Review Modal triggered from the Global Approval Bar */}
      {activeApproval && (
        <FollowUpReviewModal
          open={Boolean(activeApproval)}
          agencyName={activeApproval.agencyName || activeApproval.dealId}
          dealId={activeApproval.dealId}
          primaryContactName={activeContact?.name ?? 'Primary Contact'}
          defaultOwner={activeDeal?.owner ?? 'Ananya Menon'}
          noteContent={activeApproval.payload.noteContent ?? ''}
          initialItems={activeApproval.payload.extractedItems ?? []}
          saving={savingApproval}
          source="mcp_claude"
          onConfirm={async (confirmedItems: ExtractedActionItem[]) => {
            setSavingApproval(true)
            try {
              const saved = await confirmAndSaveNote({
                dealId: activeApproval.dealId,
                content: activeApproval.payload.noteContent ?? '',
                source: 'mcp_claude',
                confirmationId: activeApproval.id,
                confirmedFollowUps: confirmedItems,
              })
              setActiveApproval(null)
              toast({
                title: 'Call note approved and saved',
                description: `Saved note and ${saved.createdFollowUpCount} follow-up(s) to ${activeApproval.agencyName || activeApproval.dealId}.`,
                variant: 'success',
              })
            } catch (err) {
              toast({
                title: 'Save failed',
                description: err instanceof Error ? err.message : 'Unable to save note.',
                variant: 'destructive',
              })
            } finally {
              setSavingApproval(false)
            }
          }}
          onCancel={() => setActiveApproval(null)}
        />
      )}
    </div>
  )
}
