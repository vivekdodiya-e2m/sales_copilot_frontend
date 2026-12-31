import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowUpRight,
  Calendar,
  Clock,
  Filter,
  Loader2,
  MoreHorizontal,
  Plus,
  Search,
  Sparkles,
  User,
  X,
} from 'lucide-react'
import { useCrm } from '@/context/CrmContext'
import { api } from '@/services/api'
import { useToast } from '@/components/ui/toast'
import {
  PIPELINE_COLUMNS,
  STAGE_LABELS,
  isClosedStage,
  type Deal,
  type DealPriority,
  type DealStage,
  type PipelineColumnId,
} from '@/types/crm'
import { cn, formatCurrency, formatShortDate, getDaysDiffFromToday } from '@/lib/utils'
import { PriorityIndicator, StageBadge } from '@/components/crm/StageBadge'
import { WonLostConfirmDialog } from '@/components/crm/WonLostConfirmDialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

interface PendingClosedMove {
  deal: Deal
  proposedStage: 'won' | 'lost'
  allowOutcomeToggle: boolean
}

const COLUMN_TOP_RULES: Record<PipelineColumnId, string> = {
  lead: 'border-t-[hsl(var(--status-lead-dot))]',
  qualified: 'border-t-[hsl(var(--status-qualified-dot))]',
  proposal: 'border-t-[hsl(var(--status-proposal-dot))]',
  negotiation: 'border-t-[hsl(var(--status-negotiation-dot))]',
  won_lost: 'border-t-[hsl(var(--status-won-dot))]',
}

const PRIORITY_LEFT_EDGE: Record<DealPriority, string> = {
  high: 'border-l-signal',
  medium: 'border-l-[#C4821D]',
  low: 'border-l-border-strong',
}

export function PipelinePage() {
  const { deals, getContactById, moveDealStage, createDeal } = useCrm()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [search, setSearch] = useState('')
  const [stageFilter, setStageFilter] = useState<string>('all')
  const [priorityFilter, setPriorityFilter] = useState<string>('all')
  const [semanticDeals, setSemanticDeals] = useState<Deal[] | null>(null)
  const [searchingBackend, setSearchingBackend] = useState(false)

  const [draggedDealId, setDraggedDealId] = useState<string | null>(null)
  const [dragOverColumn, setDragOverColumn] = useState<PipelineColumnId | null>(null)
  const [pendingClosedMove, setPendingClosedMove] = useState<PendingClosedMove | null>(null)

  const [newDealOpen, setNewDealOpen] = useState(false)
  const [creatingDeal, setCreatingDeal] = useState(false)
  const [newDealForm, setNewDealForm] = useState({
    agencyName: '',
    vertical: 'Digital Agency',
    value: '35000',
    stage: 'lead' as DealStage,
    priority: 'medium' as DealPriority,
    contactName: '',
    contactRole: 'Managing Partner',
    contactEmail: '',
    location: 'Remote',
    summary: '',
  })

  useEffect(() => {
    const q = search.trim()
    if (!q) {
      setSemanticDeals(null)
      setSearchingBackend(false)
      return
    }
    let cancelled = false
    setSearchingBackend(true)
    const timer = window.setTimeout(async () => {
      try {
        const res = await api.searchDeals({
          q,
          stage: stageFilter,
          priority: priorityFilter,
          semantic: true,
        })
        if (!cancelled) setSemanticDeals(res.deals)
      } catch {
        if (!cancelled) setSemanticDeals(null)
      } finally {
        if (!cancelled) setSearchingBackend(false)
      }
    }, 240)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [search, stageFilter, priorityFilter])

  const filteredDeals = useMemo(() => {
    if (search.trim() && semanticDeals !== null) {
      return semanticDeals
    }
    const q = search.trim().toLowerCase()
    return deals.filter((deal) => {
      if (stageFilter !== 'all') {
        if (stageFilter === 'won_lost') {
          if (deal.stage !== 'won' && deal.stage !== 'lost') return false
        } else if (deal.stage !== stageFilter) {
          return false
        }
      }
      if (priorityFilter !== 'all' && deal.priority !== (priorityFilter as DealPriority)) {
        return false
      }
      if (q) {
        const contact = getContactById(deal.primaryContactId)
        const haystack = [
          deal.agencyName,
          deal.id,
          deal.vertical,
          deal.owner,
          contact?.name ?? '',
          contact?.email ?? '',
        ]
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [deals, semanticDeals, search, stageFilter, priorityFilter, getContactById])

  const summary = useMemo(() => {
    const openDeals = deals.filter((d) => !isClosedStage(d.stage))
    const openValue = openDeals.reduce((sum, d) => sum + d.value, 0)
    const wonValue = deals
      .filter((d) => d.stage === 'won')
      .reduce((sum, d) => sum + d.value, 0)
    return {
      totalCount: deals.length,
      openCount: openDeals.length,
      openValue,
      wonValue,
    }
  }, [deals])

  const visibleColumns = useMemo(() => {
    if (stageFilter === 'all') return PIPELINE_COLUMNS
    return PIPELINE_COLUMNS.filter(
      (col) => col.id === stageFilter || col.stages.includes(stageFilter as DealStage)
    )
  }, [stageFilter])

  const requestStageChange = async (
    deal: Deal,
    targetStage: DealStage,
    allowOutcomeToggle = false
  ) => {
    if (deal.stage === targetStage && !allowOutcomeToggle) return
    if (targetStage === 'won' || targetStage === 'lost') {
      setPendingClosedMove({
        deal,
        proposedStage: targetStage,
        allowOutcomeToggle,
      })
      return
    }
    try {
      await moveDealStage(deal.id, targetStage)
      toast({
        title: `Moved ${deal.agencyName}`,
        description: `Stage updated to ${STAGE_LABELS[targetStage]}.`,
      })
    } catch (err) {
      toast({
        title: 'Stage update failed',
        description: err instanceof Error ? err.message : 'Unable to move deal.',
        variant: 'destructive',
      })
    }
  }

  const handleCreateDeal = async () => {
    if (
      !newDealForm.agencyName.trim() ||
      !newDealForm.contactName.trim() ||
      !newDealForm.contactEmail.trim()
    ) {
      return
    }
    setCreatingDeal(true)
    try {
      const created = await createDeal({
        agencyName: newDealForm.agencyName.trim(),
        vertical: newDealForm.vertical.trim() || 'Digital Agency',
        value: Math.max(0, Number(newDealForm.value.replace(/[^0-9]/g, '')) || 0),
        stage: newDealForm.stage,
        priority: newDealForm.priority,
        location: newDealForm.location.trim() || 'Remote',
        summary: newDealForm.summary.trim(),
        contactName: newDealForm.contactName.trim(),
        contactRole: newDealForm.contactRole.trim() || 'Decision Maker',
        contactEmail: newDealForm.contactEmail.trim(),
      })
      setNewDealOpen(false)
      setNewDealForm({
        agencyName: '',
        vertical: 'Digital Agency',
        value: '35000',
        stage: 'lead',
        priority: 'medium',
        contactName: '',
        contactRole: 'Managing Partner',
        contactEmail: '',
        location: 'Remote',
        summary: '',
      })
      toast({
        title: `Created ${created.agencyName} (${created.id})`,
        description: 'Deal saved to PostgreSQL with pgvector search embedding.',
        variant: 'success',
      })
    } catch (err) {
      toast({
        title: 'Could not create deal',
        description: err instanceof Error ? err.message : 'Please check submitted fields.',
        variant: 'destructive',
      })
    } finally {
      setCreatingDeal(false)
    }
  }

  const handleDropOnColumn = (columnId: PipelineColumnId) => {
    setDragOverColumn(null)
    if (!draggedDealId) return
    const deal = deals.find((d) => d.id === draggedDealId)
    setDraggedDealId(null)
    if (!deal) return

    if (columnId === 'won_lost') {
      const defaultOutcome = deal.stage === 'lost' ? 'lost' : 'won'
      requestStageChange(deal, defaultOutcome, true)
      return
    }

    const targetStage = columnId as DealStage
    if (deal.stage === targetStage) return
    requestStageChange(deal, targetStage, false)
  }

  const hasActiveFilters = search.trim() !== '' || stageFilter !== 'all' || priorityFilter !== 'all'

  return (
    <div className="flex h-full flex-col">
      {/* Editorial Ledger Masthead Strip */}
      <div className="border-b border-border bg-card/80 px-4 py-4 lg:px-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          {/* Left: Editorial Title + Hairline-Divided Key Figures */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:gap-8">
            <div>
              <p className="ledger-label">Deal Desk</p>
              <h1 className="editorial-heading text-2xl font-medium leading-tight mt-0.5">
                Agency Pipeline
              </h1>
            </div>

            <div className="flex flex-wrap items-baseline gap-6 border-t border-border pt-2.5 sm:border-t-0 sm:border-l sm:pl-6 sm:pt-0">
              <div>
                <p className="ledger-label">Active pipeline</p>
                <p className="font-display text-xl font-medium text-foreground tabular-nums leading-tight mt-0.5">
                  {formatCurrency(summary.openValue)}
                </p>
              </div>
              <div>
                <p className="ledger-label">Closed won</p>
                <p className="font-display text-xl font-medium text-[#175B34] tabular-nums leading-tight mt-0.5">
                  {formatCurrency(summary.wonValue)}
                </p>
              </div>
              <div>
                <p className="ledger-label">Open / Total</p>
                <p className="font-mono text-sm font-medium text-foreground tabular-nums leading-tight mt-1">
                  {summary.openCount}
                  <span className="text-muted-foreground"> / {summary.totalCount}</span>
                </p>
              </div>
            </div>
          </div>

          {/* Right: Hybrid Search, Stage/Priority Filters & New Deal CTA */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              {searchingBackend ? (
                <Loader2 className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-primary" />
              ) : (
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              )}
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search agency, contact, or topic…"
                className="h-8 pl-8 pr-7 text-xs bg-card"
              />
              {search.trim() && (
                <span
                  title="Hybrid pgvector semantic + SQL search active"
                  className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-primary"
                >
                  <Sparkles className="h-3 w-3" />
                </span>
              )}
            </div>

            <Select value={stageFilter} onValueChange={setStageFilter}>
              <SelectTrigger className="h-8 w-[148px] text-xs">
                <Filter className="h-3 w-3 text-muted-foreground mr-1" />
                <SelectValue placeholder="All stages" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All stages (5)</SelectItem>
                <SelectItem value="lead">Lead</SelectItem>
                <SelectItem value="qualified">Qualified</SelectItem>
                <SelectItem value="proposal">Proposal</SelectItem>
                <SelectItem value="negotiation">Negotiation</SelectItem>
                <SelectItem value="won_lost">Won / Lost</SelectItem>
              </SelectContent>
            </Select>

            <Select value={priorityFilter} onValueChange={setPriorityFilter}>
              <SelectTrigger className="h-8 w-[128px] text-xs">
                <SelectValue placeholder="All priorities" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All priorities</SelectItem>
                <SelectItem value="high">High priority</SelectItem>
                <SelectItem value="medium">Medium priority</SelectItem>
                <SelectItem value="low">Low priority</SelectItem>
              </SelectContent>
            </Select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch('')
                  setStageFilter('all')
                  setPriorityFilter('all')
                }}
                className="inline-flex h-8 items-center gap-1 rounded-sm px-2 text-xs font-medium text-muted-foreground hover:bg-surface-recessed hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
                Clear
              </button>
            )}

            <Button size="sm" className="h-8 text-xs" onClick={() => setNewDealOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              New deal
            </Button>
          </div>
        </div>
      </div>

      {/* Full-bleed Architectural Kanban Columns */}
      <div className="flex-1 overflow-x-auto overflow-y-hidden px-4 py-4 lg:px-6">
        <div
          className={cn(
            'grid h-full gap-4',
            visibleColumns.length === 1
              ? 'grid-cols-1 max-w-xl'
              : 'grid-flow-col auto-cols-[288px] xl:auto-cols-[minmax(256px,1fr)]'
          )}
        >
          {visibleColumns.map((col) => {
            const colDeals = filteredDeals.filter((d) => col.stages.includes(d.stage))
            const colTotalValue = colDeals.reduce((sum, d) => sum + d.value, 0)
            const wonCount =
              col.id === 'won_lost' ? colDeals.filter((d) => d.stage === 'won').length : 0
            const lostCount =
              col.id === 'won_lost' ? colDeals.filter((d) => d.stage === 'lost').length : 0
            const isDropTarget = dragOverColumn === col.id

            return (
              <section
                key={col.id}
                onDragOver={(e) => {
                  e.preventDefault()
                  if (dragOverColumn !== col.id) setDragOverColumn(col.id)
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    setDragOverColumn(null)
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  handleDropOnColumn(col.id)
                }}
                className={cn(
                  'flex h-full min-h-[420px] flex-col border-t-2 transition-colors',
                  COLUMN_TOP_RULES[col.id],
                  isDropTarget
                    ? 'bg-accent/60 outline outline-1 outline-primary/40'
                    : 'bg-surface-recessed/55'
                )}
              >
                {/* Column ledger header */}
                <div className="border-b border-border px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <h2 className="truncate text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground">
                        {col.label}
                      </h2>
                      <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                        ({colDeals.length})
                      </span>
                    </div>
                    <span className="font-mono text-xs font-medium text-foreground tabular-nums">
                      {formatCurrency(colTotalValue)}
                    </span>
                  </div>
                  {col.id === 'won_lost' && (
                    <div className="mt-1 flex items-center gap-2 font-mono text-[10.5px] text-muted-foreground">
                      <span className="text-[#175B34]">{wonCount} won</span>
                      <span>·</span>
                      <span className="text-destructive">{lostCount} lost</span>
                      <span className="ml-auto text-[10px] uppercase tracking-wider">
                        Confirm gate
                      </span>
                    </div>
                  )}
                </div>

                {/* Deal Ledger Tickets */}
                <div className="flex-1 overflow-y-auto p-2 space-y-2">
                  {colDeals.length === 0 ? (
                    <div className="flex h-24 items-center justify-center border border-dashed border-border-strong/60 px-3 text-center text-xs text-muted-foreground">
                      No deals in {col.label}
                    </div>
                  ) : (
                    colDeals.map((deal) => {
                      const contact = getContactById(deal.primaryContactId)
                      const followUpDiff = deal.nextFollowUpDate
                        ? getDaysDiffFromToday(deal.nextFollowUpDate)
                        : null
                      const isOverdue =
                        !isClosedStage(deal.stage) &&
                        followUpDiff !== null &&
                        followUpDiff < 0
                      const isDueToday = !isClosedStage(deal.stage) && followUpDiff === 0

                      return (
                        <article
                          key={deal.id}
                          draggable
                          onDragStart={(e) => {
                            setDraggedDealId(deal.id)
                            e.dataTransfer.effectAllowed = 'move'
                            e.dataTransfer.setData('text/plain', deal.id)
                          }}
                          onDragEnd={() => {
                            setDraggedDealId(null)
                            setDragOverColumn(null)
                          }}
                          onClick={() => navigate(`/deals/${deal.id}`)}
                          className={cn(
                            'group cursor-pointer rounded-sm border border-border border-l-[3px] bg-card p-3 transition-[border-color,background-color,box-shadow] duration-150 hover:border-border-strong hover:shadow-card',
                            PRIORITY_LEFT_EDGE[deal.priority],
                            draggedDealId === deal.id && 'opacity-45'
                          )}
                        >
                          {/* Top row: Agency name + ID + menu */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="truncate font-display text-[15px] font-medium leading-snug text-foreground group-hover:text-primary transition-colors">
                                {deal.agencyName}
                              </h3>
                              <p className="mt-0.5 font-mono text-[10.5px] text-muted-foreground">
                                {deal.id}
                              </p>
                            </div>

                            <div onClick={(e) => e.stopPropagation()} className="shrink-0">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <button
                                    type="button"
                                    className="rounded-sm p-1 text-muted-foreground transition-colors hover:bg-surface-recessed hover:text-foreground focus:outline-none"
                                    aria-label={`Move ${deal.agencyName} stage`}
                                  >
                                    <MoreHorizontal className="h-4 w-4" />
                                  </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-44">
                                  <DropdownMenuItem onClick={() => navigate(`/deals/${deal.id}`)}>
                                    <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground" />
                                    Open dossier
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuLabel>Move stage</DropdownMenuLabel>
                                  {(
                                    ['lead', 'qualified', 'proposal', 'negotiation'] as DealStage[]
                                  ).map((st) => (
                                    <DropdownMenuItem
                                      key={st}
                                      disabled={deal.stage === st}
                                      onClick={() => requestStageChange(deal, st, false)}
                                    >
                                      {STAGE_LABELS[st]}
                                    </DropdownMenuItem>
                                  ))}
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    disabled={deal.stage === 'won'}
                                    onClick={() => requestStageChange(deal, 'won', false)}
                                    className="text-[#175B34] focus:text-[#175B34]"
                                  >
                                    Mark as Won…
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    disabled={deal.stage === 'lost'}
                                    onClick={() => requestStageChange(deal, 'lost', false)}
                                    className="text-destructive focus:text-destructive"
                                  >
                                    Mark as Lost…
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </div>

                          {/* Value + Status / Priority */}
                          <div className="mt-2 flex items-center justify-between gap-2">
                            <span className="font-mono text-[13px] font-medium text-foreground tabular-nums">
                              {formatCurrency(deal.value)}
                            </span>
                            <div className="flex items-center gap-2">
                              {isClosedStage(deal.stage) && (
                                <StageBadge
                                  stage={deal.stage}
                                  className="px-1.5 py-0 text-[10px]"
                                />
                              )}
                              <PriorityIndicator priority={deal.priority} />
                            </div>
                          </div>

                          {/* Primary contact */}
                          <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                            <User className="h-3 w-3 shrink-0" />
                            <span className="truncate text-foreground/80">
                              {contact?.name ?? 'Unassigned'}
                            </span>
                          </div>

                          {/* Hairline date footer */}
                          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border/70 pt-2 font-mono text-[10.5px]">
                            <span
                              className="inline-flex items-center gap-1 text-muted-foreground"
                              title="Last interaction date"
                            >
                              <Clock className="h-3 w-3" />
                              {formatShortDate(deal.lastInteractionDate)}
                            </span>

                            {deal.nextFollowUpDate ? (
                              <span
                                className={cn(
                                  'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm font-medium',
                                  isOverdue
                                    ? 'bg-[#FCECE9] text-[#A22B1E]'
                                    : isDueToday
                                      ? 'bg-[#FCF3E3] text-[#8A4F0F]'
                                      : 'text-muted-foreground'
                                )}
                                title="Next follow-up date"
                              >
                                <Calendar className="h-3 w-3" />
                                {isOverdue
                                  ? `Overdue · ${formatShortDate(deal.nextFollowUpDate)}`
                                  : isDueToday
                                    ? 'Due today'
                                    : formatShortDate(deal.nextFollowUpDate)}
                              </span>
                            ) : (
                              <span className="text-muted-foreground/70">No follow-up</span>
                            )}
                          </div>
                        </article>
                      )
                    })
                  )}
                </div>
              </section>
            )
          })}
        </div>
      </div>

      {/* Mandatory Won / Lost Confirmation Modal */}
      <WonLostConfirmDialog
        open={Boolean(pendingClosedMove)}
        deal={pendingClosedMove?.deal ?? null}
        proposedStage={pendingClosedMove?.proposedStage ?? 'won'}
        allowOutcomeToggle={pendingClosedMove?.allowOutcomeToggle}
        onCancel={() => setPendingClosedMove(null)}
        onConfirm={async (finalStage, reason) => {
          if (!pendingClosedMove) return
          try {
            await moveDealStage(pendingClosedMove.deal.id, finalStage, reason)
            toast({
              title: `${pendingClosedMove.deal.agencyName} marked as ${STAGE_LABELS[finalStage]}`,
              description: 'Stage transition confirmed and recorded in PostgreSQL.',
              variant: finalStage === 'won' ? 'success' : 'default',
            })
            setPendingClosedMove(null)
          } catch (err) {
            toast({
              title: 'Stage update failed',
              description: err instanceof Error ? err.message : 'Unable to update deal stage.',
              variant: 'destructive',
            })
          }
        }}
      />

      {/* New Deal Modal */}
      <Dialog open={newDealOpen} onOpenChange={setNewDealOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create agency deal</DialogTitle>
            <DialogDescription className="text-xs">
              Add a new agency opportunity and primary stakeholder to your PostgreSQL pipeline.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="nd-agency" className="ledger-label">
                  Agency name *
                </Label>
                <Input
                  id="nd-agency"
                  value={newDealForm.agencyName}
                  onChange={(e) => setNewDealForm((f) => ({ ...f, agencyName: e.target.value }))}
                  placeholder="e.g. Prism Brand Studio"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="nd-value" className="ledger-label">
                  Deal value (USD) *
                </Label>
                <Input
                  id="nd-value"
                  type="number"
                  min="0"
                  value={newDealForm.value}
                  onChange={(e) => setNewDealForm((f) => ({ ...f, value: e.target.value }))}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="nd-contact" className="ledger-label">
                  Primary contact *
                </Label>
                <Input
                  id="nd-contact"
                  value={newDealForm.contactName}
                  onChange={(e) => setNewDealForm((f) => ({ ...f, contactName: e.target.value }))}
                  placeholder="e.g. Arjun Rao"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="nd-email" className="ledger-label">
                  Contact email *
                </Label>
                <Input
                  id="nd-email"
                  type="email"
                  value={newDealForm.contactEmail}
                  onChange={(e) => setNewDealForm((f) => ({ ...f, contactEmail: e.target.value }))}
                  placeholder="arjun@prismstudio.co"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="ledger-label">Stage</Label>
                <Select
                  value={newDealForm.stage}
                  onValueChange={(v) => setNewDealForm((f) => ({ ...f, stage: v as DealStage }))}
                >
                  <SelectTrigger className="text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="lead">Lead</SelectItem>
                    <SelectItem value="qualified">Qualified</SelectItem>
                    <SelectItem value="proposal">Proposal</SelectItem>
                    <SelectItem value="negotiation">Negotiation</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="ledger-label">Priority</Label>
                <Select
                  value={newDealForm.priority}
                  onValueChange={(v) =>
                    setNewDealForm((f) => ({ ...f, priority: v as DealPriority }))
                  }
                >
                  <SelectTrigger className="text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="low">Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="nd-vertical" className="ledger-label">
                  Vertical
                </Label>
                <Input
                  id="nd-vertical"
                  value={newDealForm.vertical}
                  onChange={(e) => setNewDealForm((f) => ({ ...f, vertical: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="nd-summary" className="ledger-label">
                Deal summary
              </Label>
              <Textarea
                id="nd-summary"
                value={newDealForm.summary}
                onChange={(e) => setNewDealForm((f) => ({ ...f, summary: e.target.value }))}
                placeholder="Context on agency goals, seat count, and evaluation timeline…"
                className="min-h-[68px] text-xs"
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" disabled={creatingDeal} onClick={() => setNewDealOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={
                creatingDeal ||
                !newDealForm.agencyName.trim() ||
                !newDealForm.contactName.trim() ||
                !newDealForm.contactEmail.trim()
              }
              onClick={handleCreateDeal}
            >
              {creatingDeal ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Creating…
                </>
              ) : (
                'Create deal'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
