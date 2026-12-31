import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowUpDown,
  ArrowUpRight,
  Calendar,
  Clock,
  GripVertical,
  Kanban,
  Loader2,
  MoreHorizontal,
  Plus,
  Search,
  Sparkles,
  Table2,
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
import { StageMoveConfirmDialog } from '@/components/crm/StageMoveConfirmDialog'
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

interface PendingStageMove {
  deal: Deal
  targetStage: DealStage
}

type SortKey = 'value' | 'agency' | 'stage' | 'followup'
type ViewMode = 'table' | 'board'

const ALL_STAGES: DealStage[] = ['lead', 'qualified', 'proposal', 'negotiation', 'won', 'lost']

const STAGE_ORDER: Record<DealStage, number> = {
  lead: 1,
  qualified: 2,
  proposal: 3,
  negotiation: 4,
  won: 5,
  lost: 6,
}

const STAGE_WEIGHTS: Record<DealStage, number> = {
  lead: 0.15,
  qualified: 0.35,
  proposal: 0.6,
  negotiation: 0.8,
  won: 1.0,
  lost: 0.0,
}

const COLUMN_BAR_COLORS: Record<PipelineColumnId, string> = {
  lead: 'bg-[#9E9484]',
  qualified: 'bg-[#2E6F6D]',
  proposal: 'bg-[#164A36]',
  negotiation: 'bg-[#B8741C]',
  won: 'bg-[#1E7A48]',
  lost: 'bg-[#A22B1E]',
}

const COLUMN_TOP_RULES: Record<PipelineColumnId, string> = {
  lead: 'border-t-[#9E9484]',
  qualified: 'border-t-[#2E6F6D]',
  proposal: 'border-t-[#164A36]',
  negotiation: 'border-t-[#B8741C]',
  won: 'border-t-[#1E7A48]',
  lost: 'border-t-[#A22B1E]',
}

const PRIORITY_LEFT_EDGE: Record<DealPriority, string> = {
  high: 'border-l-signal',
  medium: 'border-l-[#B8741C]',
  low: 'border-l-border-strong',
}

export function PipelinePage() {
  const { deals, contacts, getContactById, moveDealStage, createDeal } = useCrm()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [viewMode, setViewMode] = useState<ViewMode>('table')
  const [search, setSearch] = useState('')
  const [stageFilter, setStageFilter] = useState<string>('all')
  const [priorityFilter, setPriorityFilter] = useState<string>('all')
  const [sortKey, setSortKey] = useState<SortKey>('value')
  const [sortAsc, setSortAsc] = useState(false)
  const [semanticDeals, setSemanticDeals] = useState<Deal[] | null>(null)
  const [searchingBackend, setSearchingBackend] = useState(false)

  const [draggedDealId, setDraggedDealId] = useState<string | null>(null)
  const [dragOverColumn, setDragOverColumn] = useState<PipelineColumnId | null>(null)
  const [pendingStageMove, setPendingStageMove] = useState<PendingStageMove | null>(null)
  const [movingStage, setMovingStage] = useState(false)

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

  // Detect duplicate contact names so compact table highlights disambiguation clearly
  const duplicateContactNames = useMemo(() => {
    const counts = new Map<string, number>()
    contacts.forEach((c) => {
      const key = c.name.trim().toLowerCase()
      counts.set(key, (counts.get(key) ?? 0) + 1)
    })
    return new Set(
      Array.from(counts.entries())
        .filter(([, count]) => count > 1)
        .map(([name]) => name)
    )
  }, [contacts])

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
    const base =
      search.trim() && semanticDeals !== null
        ? semanticDeals
        : deals.filter((deal) => {
            if (stageFilter !== 'all' && deal.stage !== (stageFilter as DealStage)) {
              return false
            }
            if (priorityFilter !== 'all' && deal.priority !== (priorityFilter as DealPriority)) {
              return false
            }
            const q = search.trim().toLowerCase()
            if (q) {
              const contact = getContactById(deal.primaryContactId)
              const haystack = [
                deal.agencyName,
                deal.id,
                deal.vertical,
                deal.owner,
                deal.summary,
                contact?.name ?? '',
                contact?.email ?? '',
              ]
                .join(' ')
                .toLowerCase()
              if (!haystack.includes(q)) return false
            }
            return true
          })

    return [...base].sort((a, b) => {
      let cmp = 0
      if (sortKey === 'value') cmp = a.value - b.value
      else if (sortKey === 'agency') cmp = a.agencyName.localeCompare(b.agencyName)
      else if (sortKey === 'stage') cmp = STAGE_ORDER[a.stage] - STAGE_ORDER[b.stage]
      else if (sortKey === 'followup') {
        const fa = a.nextFollowUpDate ?? '9999-12-31'
        const fb = b.nextFollowUpDate ?? '9999-12-31'
        cmp = fa.localeCompare(fb)
      }
      return sortAsc ? cmp : -cmp
    })
  }, [deals, semanticDeals, search, stageFilter, priorityFilter, sortKey, sortAsc, getContactById])

  const pipelineMetrics = useMemo(() => {
    const openDeals = deals.filter((d) => !isClosedStage(d.stage))
    const openValue = openDeals.reduce((sum, d) => sum + d.value, 0)
    const weightedValue = Math.round(
      openDeals.reduce((sum, d) => sum + d.value * STAGE_WEIGHTS[d.stage], 0)
    )
    const wonDeals = deals.filter((d) => d.stage === 'won')
    const lostDeals = deals.filter((d) => d.stage === 'lost')
    const wonValue = wonDeals.reduce((sum, d) => sum + d.value, 0)
    const closedTotal = wonDeals.length + lostDeals.length
    const winRate = closedTotal > 0 ? Math.round((wonDeals.length / closedTotal) * 100) : 0
    const totalPortfolio = deals.reduce((sum, d) => sum + d.value, 0) || 1
    const maxDealValue = Math.max(...deals.map((d) => d.value), 1)

    const stageStats = PIPELINE_COLUMNS.map((col) => {
      const items = deals.filter((d) => col.stages.includes(d.stage))
      const val = items.reduce((s, d) => s + d.value, 0)
      return {
        ...col,
        count: items.length,
        value: val,
        sharePct: Math.round((val / totalPortfolio) * 100),
      }
    })
    const maxStageVal = Math.max(...stageStats.map((s) => s.value), 1)

    return {
      totalCount: deals.length,
      openCount: openDeals.length,
      openValue,
      weightedValue,
      wonValue,
      wonCount: wonDeals.length,
      lostCount: lostDeals.length,
      winRate,
      maxDealValue,
      maxStageVal,
      stageStats,
    }
  }, [deals])

  const visibleColumns = useMemo(() => {
    if (stageFilter === 'all') return PIPELINE_COLUMNS
    return PIPELINE_COLUMNS.filter(
      (col) => col.id === stageFilter || col.stages.includes(stageFilter as DealStage)
    )
  }, [stageFilter])

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((v) => !v)
    } else {
      setSortKey(key)
      setSortAsc(key === 'agency' || key === 'followup')
    }
  }

  const requestStageChange = (deal: Deal, targetStage: DealStage) => {
    if (deal.stage === targetStage) return
    setPendingStageMove({ deal, targetStage })
  }

  const handleConfirmStageMove = async (targetStage: DealStage, reason: string) => {
    if (!pendingStageMove) return
    setMovingStage(true)
    try {
      await moveDealStage(pendingStageMove.deal.id, targetStage, reason)
      toast({
        title: `Moved ${pendingStageMove.deal.agencyName} to ${STAGE_LABELS[targetStage]}`,
        description: 'Stage transition confirmed and recorded in PostgreSQL.',
        variant: targetStage === 'won' ? 'success' : 'default',
      })
      setPendingStageMove(null)
    } catch (err) {
      toast({
        title: 'Stage update failed',
        description: err instanceof Error ? err.message : 'Unable to move deal stage.',
        variant: 'destructive',
      })
    } finally {
      setMovingStage(false)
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

    const targetStage = columnId as DealStage
    if (deal.stage === targetStage) return
    requestStageChange(deal, targetStage)
  }

  const draggedDeal = draggedDealId ? deals.find((d) => d.id === draggedDealId) ?? null : null

  const hasActiveFilters = search.trim() !== '' || stageFilter !== 'all' || priorityFilter !== 'all'

  return (
    <div className="flex min-h-full flex-col">
      {/* ==================== PIPELINE VISUALIZATION BAND ==================== */}
      <section className="border-b border-border bg-card">
        <div className="mx-auto max-w-[1440px] px-4 py-5 lg:px-6 space-y-5">
          {/* Top KPI Row */}
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="ledger-label">Revenue Pipeline</p>
              <h1 className="editorial-heading text-2xl sm:text-[28px] leading-tight mt-0.5">
                Agency Opportunities
              </h1>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-7 border-t border-border pt-3 lg:border-t-0 lg:pt-0">
              <div>
                <p className="ledger-label">Active pipeline</p>
                <p className="mt-0.5 font-mono text-lg sm:text-xl font-semibold text-foreground tabular-nums">
                  {formatCurrency(pipelineMetrics.openValue)}
                </p>
              </div>
              <div className="sm:border-l sm:border-border sm:pl-6">
                <p className="ledger-label">Weighted forecast</p>
                <p className="mt-0.5 font-mono text-lg sm:text-xl font-semibold text-primary tabular-nums">
                  {formatCurrency(pipelineMetrics.weightedValue)}
                </p>
              </div>
              <div className="sm:border-l sm:border-border sm:pl-6">
                <p className="ledger-label">Closed won</p>
                <p className="mt-0.5 font-mono text-lg sm:text-xl font-semibold text-[#166534] tabular-nums">
                  {formatCurrency(pipelineMetrics.wonValue)}
                </p>
              </div>
              <div className="sm:border-l sm:border-border sm:pl-6">
                <p className="ledger-label">Win rate · Open</p>
                <p className="mt-0.5 font-mono text-lg sm:text-xl font-semibold text-foreground tabular-nums">
                  {pipelineMetrics.winRate}%
                  <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                    ({pipelineMetrics.openCount} open)
                  </span>
                </p>
              </div>
            </div>
          </div>

          {/* Proportional Stage Distribution Bar + Interactive 5-Stage Funnel Strip */}
          <div className="space-y-2.5">
            <div
              className="flex h-3 w-full overflow-hidden rounded-[2px] bg-surface-recessed gap-[2px]"
              role="img"
              aria-label="Proportional deal value distribution across pipeline stages"
            >
              {pipelineMetrics.stageStats.map((st) => {
                const isSelected = stageFilter === st.id
                const isDimmed = stageFilter !== 'all' && !isSelected
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStageFilter(stageFilter === st.id ? 'all' : st.id)}
                    style={{ width: `${Math.max(st.sharePct, st.count > 0 ? 4 : 0)}%` }}
                    title={`${st.label}: ${formatCurrency(st.value)} (${st.count} deals · ${st.sharePct}%)`}
                    className={cn(
                      'h-full transition-opacity duration-150 focus:outline-none',
                      COLUMN_BAR_COLORS[st.id],
                      isDimmed ? 'opacity-25 hover:opacity-60' : 'opacity-100 hover:opacity-90'
                    )}
                  />
                )
              })}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 border border-border bg-background/70 divide-y lg:divide-y-0 sm:divide-x divide-border">
              {pipelineMetrics.stageStats.map((st) => {
                const isSelected = stageFilter === st.id
                const isDropTarget = dragOverColumn === st.id && draggedDeal?.stage !== st.id
                const relWidth = Math.round((st.value / pipelineMetrics.maxStageVal) * 100)
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStageFilter(isSelected ? 'all' : st.id)}
                    onDragOver={(e) => {
                      e.preventDefault()
                      if (dragOverColumn !== st.id) setDragOverColumn(st.id)
                    }}
                    onDragLeave={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                        setDragOverColumn(null)
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault()
                      handleDropOnColumn(st.id)
                    }}
                    className={cn(
                      'group px-3 py-2.5 text-left transition-all border-t-2',
                      isDropTarget
                        ? 'bg-accent ring-2 ring-inset ring-primary border-t-primary'
                        : isSelected
                          ? cn('bg-card', COLUMN_TOP_RULES[st.id])
                          : 'border-t-transparent hover:bg-card/80'
                    )}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-foreground">
                        <span className={cn('h-2 w-2 rounded-[1px]', COLUMN_BAR_COLORS[st.id])} />
                        {st.label}
                      </span>
                      <span className="font-mono text-[10.5px] text-muted-foreground tabular-nums">
                        {isDropTarget ? 'Drop here' : st.count}
                      </span>
                    </div>
                    <div className="mt-1 flex items-baseline justify-between gap-2">
                      <span className="font-mono text-sm font-semibold text-foreground tabular-nums">
                        {formatCurrency(st.value)}
                      </span>
                      <span className="font-mono text-[10.5px] text-muted-foreground tabular-nums">
                        {st.sharePct}%
                      </span>
                    </div>
                    {/* Relative volume micro-bar */}
                    <div className="mt-1.5 h-[3px] w-full bg-surface-recessed overflow-hidden">
                      <div
                        className={cn('h-full transition-all', COLUMN_BAR_COLORS[st.id])}
                        style={{ width: `${relWidth}%` }}
                      />
                    </div>
                  </button>
                )
              })}
            </div>

            {draggedDeal && viewMode === 'table' && (
              <div className="flex items-center justify-between rounded-sm border border-primary/35 bg-accent/65 px-3 py-1.5 text-xs text-foreground">
                <span>
                  Moving <strong>{draggedDeal.agencyName}</strong> ({draggedDeal.id}) from{' '}
                  <strong>{STAGE_LABELS[draggedDeal.stage]}</strong> — drop onto any stage tile
                  above to confirm.
                </span>
                <span className="font-mono text-[10.5px] text-primary uppercase">
                  Confirmation required
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ==================== FILTER & VIEW TOOLBAR ==================== */}
      <div className="border-b border-border bg-surface-recessed/55 px-4 py-2.5 lg:px-6">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative w-full sm:w-72">
              {searchingBackend ? (
                <Loader2 className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-primary" />
              ) : (
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              )}
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search agency, contact, or semantic topic…"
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
              <SelectTrigger className="h-8 w-[142px] text-xs bg-card">
                <SelectValue placeholder="All stages" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All stages (6)</SelectItem>
                {ALL_STAGES.map((st) => (
                  <SelectItem key={st} value={st}>
                    {STAGE_LABELS[st]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={priorityFilter} onValueChange={setPriorityFilter}>
              <SelectTrigger className="h-8 w-[134px] text-xs bg-card">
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
                className="inline-flex h-8 items-center gap-1 rounded-sm px-2 text-xs font-medium text-muted-foreground hover:bg-card hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
                Reset ({filteredDeals.length}/{deals.length})
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Compact Table / Kanban Board Switch */}
            <div className="inline-flex rounded-sm border border-border-strong bg-card p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-[2px] px-2.5 py-1 text-xs font-medium transition-colors',
                  viewMode === 'table'
                    ? 'bg-rail text-rail-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Table2 className="h-3.5 w-3.5" />
                Table
              </button>
              <button
                type="button"
                onClick={() => setViewMode('board')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-[2px] px-2.5 py-1 text-xs font-medium transition-colors',
                  viewMode === 'board'
                    ? 'bg-rail text-rail-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Kanban className="h-3.5 w-3.5" />
                Board
              </button>
            </div>

            <Button size="sm" className="h-8 text-xs font-semibold" onClick={() => setNewDealOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              New deal
            </Button>
          </div>
        </div>
      </div>

      {/* ==================== COMPACT OPPORTUNITY TABLE VIEW ==================== */}
      {viewMode === 'table' ? (
        <div className="flex-1 mx-auto w-full max-w-[1440px] px-4 py-4 lg:px-6">
          <div className="overflow-hidden border border-border bg-card">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border bg-surface-recessed/70 ledger-label">
                    <th className="py-2.5 pl-3.5 pr-2 font-medium w-[86px]">ID</th>
                    <th className="px-2.5 py-2.5 font-medium min-w-[270px]">
                      <button
                        type="button"
                        onClick={() => handleSort('agency')}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Opportunity &amp; Editorial Brief
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-2.5 py-2.5 font-medium w-[132px]">
                      <button
                        type="button"
                        onClick={() => handleSort('stage')}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Stage
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-2.5 py-2.5 text-right font-medium w-[132px]">
                      <button
                        type="button"
                        onClick={() => handleSort('value')}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Value
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-2.5 py-2.5 font-medium w-[78px]">Priority</th>
                    <th className="px-2.5 py-2.5 font-medium min-w-[165px]">Primary Contact</th>
                    <th className="px-2.5 py-2.5 font-medium w-[142px]">
                      <button
                        type="button"
                        onClick={() => handleSort('followup')}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Next Follow-up
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-2.5 py-2.5 font-medium hidden xl:table-cell w-[125px]">
                      Owner
                    </th>
                    <th className="py-2.5 pl-2 pr-3 text-right font-medium w-[54px]">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-xs">
                  {filteredDeals.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-14 text-center text-muted-foreground">
                        No agency opportunities match the active filters.
                      </td>
                    </tr>
                  ) : (
                    filteredDeals.map((deal) => {
                      const contact = getContactById(deal.primaryContactId)
                      const isDupContact = contact
                        ? duplicateContactNames.has(contact.name.trim().toLowerCase())
                        : false
                      const followUpDiff = deal.nextFollowUpDate
                        ? getDaysDiffFromToday(deal.nextFollowUpDate)
                        : null
                      const isOverdue =
                        !isClosedStage(deal.stage) &&
                        followUpDiff !== null &&
                        followUpDiff < 0
                      const isDueToday = !isClosedStage(deal.stage) && followUpDiff === 0
                      const valueBarPct = Math.max(
                        8,
                        Math.round((deal.value / pipelineMetrics.maxDealValue) * 100)
                      )

                      return (
                        <tr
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
                            'group cursor-pointer transition-colors hover:bg-surface-hover/85 border-l-[3px]',
                            PRIORITY_LEFT_EDGE[deal.priority],
                            draggedDealId === deal.id && 'opacity-45 bg-accent/40'
                          )}
                        >
                          <td className="py-2.5 pl-2.5 pr-2 align-middle whitespace-nowrap font-mono text-[11px] font-medium text-primary">
                            <span className="inline-flex items-center gap-1.5">
                              <GripVertical
                                className="h-3.5 w-3.5 cursor-grab text-muted-foreground/45 group-hover:text-muted-foreground active:cursor-grabbing"
                                aria-hidden="true"
                              />
                              {deal.id}
                            </span>
                          </td>

                          <td className="px-2.5 py-2.5 align-middle max-w-[380px]">
                            <div className="flex items-baseline gap-2">
                              <span className="font-semibold text-[13px] text-foreground group-hover:text-primary transition-colors truncate">
                                {deal.agencyName}
                              </span>
                              <span className="hidden sm:inline text-[10.5px] text-muted-foreground truncate">
                                {deal.vertical}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-muted-foreground line-clamp-1">
                              {deal.summary}
                            </p>
                          </td>

                          <td className="px-2.5 py-2.5 align-middle whitespace-nowrap">
                            <StageBadge stage={deal.stage} />
                          </td>

                          <td className="px-2.5 py-2.5 align-middle text-right whitespace-nowrap">
                            <p className="font-mono text-[12.5px] font-semibold text-foreground tabular-nums">
                              {formatCurrency(deal.value)}
                            </p>
                            <div className="mt-1 ml-auto h-[3px] w-16 bg-surface-recessed overflow-hidden">
                              <div
                                className="h-full bg-primary/65"
                                style={{ width: `${valueBarPct}%` }}
                              />
                            </div>
                          </td>

                          <td className="px-2.5 py-2.5 align-middle whitespace-nowrap">
                            <PriorityIndicator priority={deal.priority} />
                          </td>

                          <td className="px-2.5 py-2.5 align-middle">
                            <div className="flex items-center gap-1.5">
                              <span className="font-medium text-foreground truncate">
                                {contact?.name ?? 'Unassigned'}
                              </span>
                              {isDupContact && (
                                <span
                                  className="rounded-sm border border-[#E8CBA0] bg-[#FCF3E3] px-1 py-0 font-mono text-[9.5px] text-[#8A4F0F] shrink-0"
                                  title="Duplicate contact name across separate agencies — verify Deal ID"
                                >
                                  ID check
                                </span>
                              )}
                            </div>
                            {contact?.role && (
                              <p className="text-[10.5px] text-muted-foreground truncate">
                                {contact.role}
                              </p>
                            )}
                          </td>

                          <td className="px-2.5 py-2.5 align-middle whitespace-nowrap font-mono text-[11px]">
                            {deal.nextFollowUpDate ? (
                              <span
                                className={cn(
                                  'inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 font-medium',
                                  isOverdue
                                    ? 'bg-[#FCECE9] text-[#A22B1E]'
                                    : isDueToday
                                      ? 'bg-[#FCF3E3] text-[#8A4F0F]'
                                      : 'text-muted-foreground'
                                )}
                              >
                                {isOverdue
                                  ? `${Math.abs(followUpDiff!)}d late · ${formatShortDate(deal.nextFollowUpDate)}`
                                  : isDueToday
                                    ? 'Due today'
                                    : formatShortDate(deal.nextFollowUpDate)}
                              </span>
                            ) : (
                              <span className="text-muted-foreground/60">—</span>
                            )}
                          </td>

                          <td className="px-2.5 py-2.5 align-middle hidden xl:table-cell text-muted-foreground whitespace-nowrap">
                            {deal.owner}
                          </td>

                          <td
                            className="py-2.5 pl-2 pr-3 align-middle text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <button
                                  type="button"
                                  className="rounded-sm p-1 text-muted-foreground transition-colors hover:bg-surface-recessed hover:text-foreground focus:outline-none"
                                  aria-label={`Actions for ${deal.agencyName}`}
                                >
                                  <MoreHorizontal className="h-4 w-4" />
                                </button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-44">
                                <DropdownMenuItem onClick={() => navigate(`/deals/${deal.id}`)}>
                                  <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground" />
                                  Open deal brief
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuLabel>Move stage</DropdownMenuLabel>
                                {(
                                  ['lead', 'qualified', 'proposal', 'negotiation'] as DealStage[]
                                ).map((st) => (
                                  <DropdownMenuItem
                                    key={st}
                                    disabled={deal.stage === st}
                                    onClick={() => requestStageChange(deal, st)}
                                  >
                                    {STAGE_LABELS[st]}
                                  </DropdownMenuItem>
                                ))}
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  disabled={deal.stage === 'won'}
                                  onClick={() => requestStageChange(deal, 'won')}
                                  className="text-[#166534] focus:text-[#166534]"
                                >
                                  Mark as Won…
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  disabled={deal.stage === 'lost'}
                                  onClick={() => requestStageChange(deal, 'lost')}
                                  className="text-destructive focus:text-destructive"
                                >
                                  Mark as Lost…
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* ==================== KANBAN BOARD VIEW ==================== */
        <div className="flex-1 overflow-x-auto overflow-y-hidden px-4 py-4 lg:px-6">
          <div
            className={cn(
              'grid h-full gap-3.5 mx-auto max-w-[1600px]',
              visibleColumns.length === 1
                ? 'grid-cols-1 max-w-xl'
                : 'grid-flow-col auto-cols-[264px] 2xl:auto-cols-[minmax(236px,1fr)]'
            )}
          >
            {visibleColumns.map((col) => {
              const colDeals = filteredDeals.filter((d) => col.stages.includes(d.stage))
              const colTotalValue = colDeals.reduce((sum, d) => sum + d.value, 0)
              const isDropTarget = dragOverColumn === col.id && draggedDeal?.stage !== col.id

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
                    'flex h-full min-h-[420px] flex-col border border-border border-t-2 transition-colors',
                    COLUMN_TOP_RULES[col.id],
                    isDropTarget
                      ? 'bg-accent/65 outline outline-2 outline-primary/50'
                      : 'bg-surface-recessed/55'
                  )}
                >
                  <div className="border-b border-border px-3 py-2.5 bg-card/60">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={cn('h-2 w-2 rounded-[1px] shrink-0', COLUMN_BAR_COLORS[col.id])} />
                        <h2 className="truncate text-[11px] font-bold uppercase tracking-[0.07em] text-foreground">
                          {col.label}
                        </h2>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          ({colDeals.length})
                        </span>
                      </div>
                      <span className="font-mono text-xs font-semibold text-foreground tabular-nums">
                        {formatCurrency(colTotalValue)}
                      </span>
                    </div>
                    {isDropTarget && (
                      <p className="mt-1 font-mono text-[10px] font-medium uppercase text-primary">
                        Drop to move → confirm
                      </p>
                    )}
                  </div>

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
                              'group cursor-pointer rounded-sm border border-border border-l-[3px] bg-card p-3 transition-all hover:border-border-strong hover:shadow-card',
                              PRIORITY_LEFT_EDGE[deal.priority],
                              draggedDealId === deal.id && 'opacity-45'
                            )}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <h3 className="truncate text-[13.5px] font-bold leading-snug text-foreground group-hover:text-primary transition-colors">
                                  {deal.agencyName}
                                </h3>
                                <p className="mt-0.5 font-mono text-[10.5px] text-primary">
                                  {deal.id}
                                </p>
                              </div>
                              <div onClick={(e) => e.stopPropagation()} className="shrink-0">
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <button
                                      type="button"
                                      className="rounded-sm p-1 text-muted-foreground hover:bg-surface-recessed hover:text-foreground"
                                      aria-label={`Move ${deal.agencyName} stage`}
                                    >
                                      <MoreHorizontal className="h-4 w-4" />
                                    </button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end" className="w-44">
                                    <DropdownMenuItem onClick={() => navigate(`/deals/${deal.id}`)}>
                                      <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground" />
                                      Open deal brief
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuLabel>Move stage</DropdownMenuLabel>
                                    {(
                                      ['lead', 'qualified', 'proposal', 'negotiation'] as DealStage[]
                                    ).map((st) => (
                                      <DropdownMenuItem
                                        key={st}
                                        disabled={deal.stage === st}
                                        onClick={() => requestStageChange(deal, st)}
                                      >
                                        {STAGE_LABELS[st]}
                                      </DropdownMenuItem>
                                    ))}
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      disabled={deal.stage === 'won'}
                                      onClick={() => requestStageChange(deal, 'won')}
                                      className="text-[#166534]"
                                    >
                                      Mark as Won…
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      disabled={deal.stage === 'lost'}
                                      onClick={() => requestStageChange(deal, 'lost')}
                                      className="text-destructive"
                                    >
                                      Mark as Lost…
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                            </div>

                            <div className="mt-2 flex items-center justify-between gap-2">
                              <span className="font-mono text-[13px] font-semibold text-foreground tabular-nums">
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

                            <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                              <User className="h-3 w-3 shrink-0" />
                              <span className="truncate text-foreground/85">
                                {contact?.name ?? 'Unassigned'}
                              </span>
                            </div>

                            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border/70 pt-2 font-mono text-[10.5px]">
                              <span className="inline-flex items-center gap-1 text-muted-foreground">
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
                                >
                                  <Calendar className="h-3 w-3" />
                                  {isOverdue
                                    ? `Overdue · ${formatShortDate(deal.nextFollowUpDate)}`
                                    : isDueToday
                                      ? 'Due today'
                                      : formatShortDate(deal.nextFollowUpDate)}
                                </span>
                              ) : (
                                <span className="text-muted-foreground/60">No follow-up</span>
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
      )}

      {/* Universal Stage Move Confirmation Modal (all 6 stages) */}
      <StageMoveConfirmDialog
        open={Boolean(pendingStageMove)}
        deal={pendingStageMove?.deal ?? null}
        targetStage={pendingStageMove?.targetStage ?? 'qualified'}
        saving={movingStage}
        onCancel={() => setPendingStageMove(null)}
        onConfirm={handleConfirmStageMove}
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
                    {ALL_STAGES.map((st) => (
                      <SelectItem key={st} value={st}>
                        {STAGE_LABELS[st]}
                      </SelectItem>
                    ))}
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
                Editorial deal summary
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
