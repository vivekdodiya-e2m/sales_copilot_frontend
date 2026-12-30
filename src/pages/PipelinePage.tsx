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
import {
  cn,
  formatCurrency,
  formatShortDate,
  getDaysDiffFromToday,
} from '@/lib/utils'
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

  // New deal modal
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

  // Debounced PostgreSQL + pgvector hybrid search when query is non-empty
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
    if (!newDealForm.agencyName.trim() || !newDealForm.contactName.trim() || !newDealForm.contactEmail.trim()) {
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
      {/* Compact top control & summary bar */}
      <div className="border-b border-border bg-white px-4 py-3.5 lg:px-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="text-base font-semibold tracking-tight text-slate-900">
                Agency Deal Pipeline
              </h2>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="rounded-md border border-border bg-slate-50 px-2 py-0.5 font-medium text-slate-700 tabular-nums">
                  {summary.totalCount} deals
                </span>
                <span className="hidden sm:inline text-slate-300">·</span>
                <span className="tabular-nums">
                  Active pipeline:{' '}
                  <strong className="font-semibold text-slate-800">
                    {formatCurrency(summary.openValue)}
                  </strong>
                </span>
                <span className="hidden sm:inline text-slate-300">·</span>
                <span className="hidden md:inline tabular-nums">
                  Closed won:{' '}
                  <strong className="font-semibold text-emerald-700">
                    {formatCurrency(summary.wonValue)}
                  </strong>
                </span>
              </div>
            </div>
          </div>

          {/* Search and Stage/Priority Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              {searchingBackend ? (
                <Loader2 className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-indigo-500" />
              ) : (
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              )}
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search agency, contact, or topic..."
                className="h-8 pl-8 pr-7 text-xs"
              />
              {search.trim() && (
                <span
                  title="Hybrid pgvector semantic + SQL search active"
                  className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-indigo-500"
                >
                  <Sparkles className="h-3 w-3" />
                </span>
              )}
            </div>

            <Select value={stageFilter} onValueChange={setStageFilter}>
              <SelectTrigger className="h-8 w-[150px] text-xs">
                <Filter className="h-3 w-3 text-slate-400 mr-1" />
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
              <SelectTrigger className="h-8 w-[132px] text-xs">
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
                className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900"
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

      {/* Kanban board */}
      <div className="flex-1 overflow-x-auto overflow-y-hidden p-4 lg:p-5">
        <div
          className={cn(
            'grid h-full gap-4',
            visibleColumns.length === 1
              ? 'grid-cols-1 max-w-xl'
              : 'grid-flow-col auto-cols-[296px] xl:auto-cols-[minmax(272px,1fr)]'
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
                  'flex h-full min-h-[420px] flex-col rounded-lg border bg-slate-50/75 transition-colors',
                  isDropTarget
                    ? 'border-indigo-400 bg-indigo-50/40 ring-1 ring-indigo-300/60'
                    : 'border-border/80'
                )}
              >
                {/* Column header */}
                <div className="border-b border-border/70 px-3.5 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={cn('h-2 w-2 rounded-full shrink-0', col.dotColor)} />
                      <h3 className="truncate text-xs font-semibold text-slate-900">
                        {col.label}
                      </h3>
                      <span className="rounded bg-white border border-border px-1.5 py-0.5 text-[11px] font-medium text-slate-600 tabular-nums">
                        {colDeals.length}
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-slate-700 tabular-nums">
                      {formatCurrency(colTotalValue)}
                    </span>
                  </div>
                  {col.id === 'won_lost' && (
                    <div className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-500">
                      <span className="text-emerald-700 font-medium">{wonCount} Won</span>
                      <span>·</span>
                      <span className="text-rose-700 font-medium">{lostCount} Lost</span>
                      <span className="ml-auto text-[10px] text-slate-400">
                        Confirm required
                      </span>
                    </div>
                  )}
                </div>

                {/* Column cards */}
                <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
                  {colDeals.length === 0 ? (
                    <div className="flex h-24 items-center justify-center rounded-md border border-dashed border-slate-200 px-3 text-center text-xs text-slate-400">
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
                      const isDueToday =
                        !isClosedStage(deal.stage) && followUpDiff === 0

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
                            'group cursor-pointer rounded-md border border-border bg-white p-3.5 shadow-subtle transition-all hover:border-slate-300 hover:shadow-card',
                            draggedDealId === deal.id && 'opacity-50'
                          )}
                        >
                          {/* Top row: Agency name + actions */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <h4 className="truncate text-[13px] font-semibold text-slate-900 group-hover:text-primary transition-colors">
                                  {deal.agencyName}
                                </h4>
                              </div>
                              <p className="mt-0.5 text-[11px] text-slate-400 font-mono">
                                {deal.id}
                              </p>
                            </div>

                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="shrink-0"
                            >
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <button
                                    type="button"
                                    className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus:outline-none"
                                    aria-label={`Move ${deal.agencyName} stage`}
                                  >
                                    <MoreHorizontal className="h-4 w-4" />
                                  </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-44">
                                  <DropdownMenuItem
                                    onClick={() => navigate(`/deals/${deal.id}`)}
                                  >
                                    <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                                    Open deal details
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuLabel>Move stage</DropdownMenuLabel>
                                  {(
                                    [
                                      'lead',
                                      'qualified',
                                      'proposal',
                                      'negotiation',
                                    ] as DealStage[]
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
                                    className="text-emerald-700 focus:text-emerald-800"
                                  >
                                    Mark as Won…
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    disabled={deal.stage === 'lost'}
                                    onClick={() => requestStageChange(deal, 'lost', false)}
                                    className="text-rose-700 focus:text-rose-800"
                                  >
                                    Mark as Lost…
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </div>

                          {/* Deal value + Priority + Won/Lost indicator */}
                          <div className="mt-2.5 flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-900 tabular-nums">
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
                          <div className="mt-2.5 flex items-center gap-1.5 text-xs text-slate-600">
                            <User className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <span className="truncate font-medium">
                              {contact?.name ?? 'Unassigned'}
                            </span>
                          </div>

                          {/* Dates footer */}
                          <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px]">
                            <span
                              className="inline-flex items-center gap-1 text-slate-500"
                              title="Last interaction date"
                            >
                              <Clock className="h-3 w-3 text-slate-400" />
                              {formatShortDate(deal.lastInteractionDate)}
                            </span>

                            {deal.nextFollowUpDate ? (
                              <span
                                className={cn(
                                  'inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium',
                                  isOverdue
                                    ? 'bg-rose-50 text-rose-700'
                                    : isDueToday
                                      ? 'bg-amber-50 text-amber-800'
                                      : 'text-slate-600'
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
                              <span className="text-slate-400">No follow-up</span>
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
              Add a new agency opportunity and primary contact to your PostgreSQL pipeline.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="nd-agency">Agency name *</Label>
                <Input
                  id="nd-agency"
                  value={newDealForm.agencyName}
                  onChange={(e) => setNewDealForm((f) => ({ ...f, agencyName: e.target.value }))}
                  placeholder="e.g. Prism Brand Studio"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="nd-value">Deal value (USD) *</Label>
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
                <Label htmlFor="nd-contact">Primary contact name *</Label>
                <Input
                  id="nd-contact"
                  value={newDealForm.contactName}
                  onChange={(e) => setNewDealForm((f) => ({ ...f, contactName: e.target.value }))}
                  placeholder="e.g. Arjun Rao"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="nd-email">Contact email *</Label>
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
                <Label>Stage</Label>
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
                <Label>Priority</Label>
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
                <Label htmlFor="nd-vertical">Vertical</Label>
                <Input
                  id="nd-vertical"
                  value={newDealForm.vertical}
                  onChange={(e) => setNewDealForm((f) => ({ ...f, vertical: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="nd-summary">Deal summary</Label>
              <Textarea
                id="nd-summary"
                value={newDealForm.summary}
                onChange={(e) => setNewDealForm((f) => ({ ...f, summary: e.target.value }))}
                placeholder="Context on agency goals, seat count, and evaluation timeline..."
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
