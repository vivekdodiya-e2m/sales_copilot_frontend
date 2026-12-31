import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  Bot,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Plus,
  Search,
  Sparkles,
  User,
} from 'lucide-react'
import { useCrm } from '@/context/CrmContext'
import { useToast } from '@/components/ui/toast'
import type { FollowUp } from '@/types/crm'
import { cn, formatDate, getDaysDiffFromToday, shiftDateISO } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

type FollowUpFilter = 'open' | 'overdue' | 'today' | 'upcoming' | 'completed'

function classifyFollowUp(item: FollowUp): 'overdue' | 'today' | 'upcoming' | 'completed' {
  if (item.completed) return 'completed'
  const diff = getDaysDiffFromToday(item.dueDate)
  if (diff < 0) return 'overdue'
  if (diff === 0) return 'today'
  return 'upcoming'
}

export function FollowUpsPage() {
  const { followUps, deals, toggleFollowUpComplete, addManualFollowUp } = useCrm()
  const { toast } = useToast()

  const [filter, setFilter] = useState<FollowUpFilter>('open')
  const [search, setSearch] = useState('')
  const [newModalOpen, setNewModalOpen] = useState(false)
  const [newDealId, setNewDealId] = useState(deals[0]?.id ?? 'DL-1012')
  const [newDescription, setNewDescription] = useState('')
  const [newDueDate, setNewDueDate] = useState(shiftDateISO(1))

  const counts = useMemo(() => {
    let overdue = 0
    let today = 0
    let upcoming = 0
    let completed = 0
    for (const f of followUps) {
      const cat = classifyFollowUp(f)
      if (cat === 'overdue') overdue++
      else if (cat === 'today') today++
      else if (cat === 'upcoming') upcoming++
      else completed++
    }
    return { open: overdue + today + upcoming, overdue, today, upcoming, completed }
  }, [followUps])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return followUps
      .filter((f) => {
        const cat = classifyFollowUp(f)
        if (filter === 'open' && cat === 'completed') return false
        if (filter !== 'open' && cat !== filter) return false
        if (q) {
          const hay = `${f.description} ${f.agencyName} ${f.contactName} ${f.dealId}`.toLowerCase()
          if (!hay.includes(q)) return false
        }
        return true
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  }, [followUps, filter, search])

  const grouped = useMemo(() => {
    const overdue = filtered.filter((f) => classifyFollowUp(f) === 'overdue')
    const today = filtered.filter((f) => classifyFollowUp(f) === 'today')
    const upcoming = filtered.filter((f) => classifyFollowUp(f) === 'upcoming')
    const completed = filtered.filter((f) => classifyFollowUp(f) === 'completed')
    return { overdue, today, upcoming, completed }
  }, [filtered])

  const handleToggle = async (item: FollowUp) => {
    try {
      await toggleFollowUpComplete(item.id)
      toast({
        title: item.completed ? 'Follow-up reopened' : 'Follow-up completed',
        description: `${item.agencyName}: ${item.description}`,
        variant: item.completed ? 'default' : 'success',
      })
    } catch (err) {
      toast({
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Unable to update follow-up.',
        variant: 'destructive',
      })
    }
  }

  const handleCreateFollowUp = async () => {
    if (!newDescription.trim() || !newDealId) return
    try {
      await addManualFollowUp({
        dealId: newDealId,
        description: newDescription,
        dueDate: newDueDate,
      })
      setNewDescription('')
      setNewModalOpen(false)
      toast({
        title: 'Follow-up scheduled',
        description: `Added follow-up due ${formatDate(newDueDate)}.`,
        variant: 'success',
      })
    } catch (err) {
      toast({
        title: 'Could not schedule follow-up',
        description: err instanceof Error ? err.message : 'Please check submitted fields.',
        variant: 'destructive',
      })
    }
  }

  const metricTabs: {
    id: FollowUpFilter
    label: string
    count: number
    numTone: string
  }[] = [
    { id: 'open', label: 'All Open', count: counts.open, numTone: 'text-foreground' },
    { id: 'overdue', label: 'Overdue', count: counts.overdue, numTone: 'text-signal' },
    { id: 'today', label: 'Due Today', count: counts.today, numTone: 'text-[#8A4F0F]' },
    { id: 'upcoming', label: 'Upcoming', count: counts.upcoming, numTone: 'text-foreground' },
    { id: 'completed', label: 'Completed', count: counts.completed, numTone: 'text-[#175B34]' },
  ]

  const renderSection = (
    title: string,
    items: FollowUp[],
    tone: 'overdue' | 'today' | 'upcoming' | 'completed'
  ) => {
    if (items.length === 0) return null
    return (
      <section className="space-y-2.5">
        <div className="flex items-center gap-2">
          {tone === 'overdue' && <AlertCircle className="h-3.5 w-3.5 text-signal" />}
          {tone === 'today' && <CalendarClock className="h-3.5 w-3.5 text-[#8A4F0F]" />}
          {tone === 'upcoming' && <Calendar className="h-3.5 w-3.5 text-muted-foreground" />}
          {tone === 'completed' && <CheckCircle2 className="h-3.5 w-3.5 text-[#175B34]" />}
          <h2
            className={cn(
              'text-[11px] font-semibold uppercase tracking-[0.09em]',
              tone === 'overdue'
                ? 'text-signal'
                : tone === 'today'
                  ? 'text-[#8A4F0F]'
                  : tone === 'completed'
                    ? 'text-[#175B34]'
                    : 'text-muted-foreground'
            )}
          >
            {title}
          </h2>
          <span className="font-mono text-[11px] text-muted-foreground">({items.length})</span>
        </div>

        <div className="border-y border-border bg-card divide-y divide-border">
          {items.map((item) => {
            const diff = getDaysDiffFromToday(item.dueDate)
            const cat = classifyFollowUp(item)
            return (
              <div
                key={item.id}
                className={cn(
                  'flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-surface-hover/70 sm:flex-row sm:items-center sm:justify-between',
                  item.completed && 'bg-background/40 opacity-75'
                )}
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <Checkbox
                    checked={item.completed}
                    onCheckedChange={() => handleToggle(item)}
                    className="mt-0.5"
                    aria-label={`Mark "${item.description}" as completed`}
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p
                        className={cn(
                          'text-[13.5px] font-medium text-foreground',
                          item.completed && 'line-through text-muted-foreground'
                        )}
                      >
                        {item.description}
                      </p>
                      {item.source === 'mcp_claude' && (
                        <Badge variant="default" className="text-[10px] py-0 px-1.5">
                          <Bot className="h-3 w-3" />
                          MCP
                        </Badge>
                      )}
                      {item.source === 'ai_extracted' && (
                        <Badge variant="secondary" className="text-[10px] py-0 px-1.5">
                          <Sparkles className="h-3 w-3" />
                          AI extracted
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                      <span className="font-medium text-foreground/85">{item.agencyName}</span>
                      <span>·</span>
                      <Link
                        to={`/deals/${item.dealId}`}
                        className="font-mono text-[11px] font-medium text-primary hover:underline"
                      >
                        {item.dealId}
                      </Link>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <User className="h-3 w-3" />
                        {item.contactName}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 pl-7 sm:pl-0 shrink-0">
                  <div className="text-right font-mono">
                    <p
                      className={cn(
                        'text-xs font-medium tabular-nums',
                        cat === 'overdue'
                          ? 'text-signal'
                          : cat === 'today'
                            ? 'text-[#8A4F0F]'
                            : 'text-foreground'
                      )}
                    >
                      {formatDate(item.dueDate)}
                    </p>
                    {cat === 'overdue' && (
                      <p className="text-[10.5px] text-signal">{Math.abs(diff)}d overdue</p>
                    )}
                    {cat === 'upcoming' && (
                      <p className="text-[10.5px] text-muted-foreground">in {diff}d</p>
                    )}
                  </div>

                  {cat === 'overdue' && <Badge variant="destructive">Overdue</Badge>}
                  {cat === 'today' && <Badge variant="warning">Due today</Badge>}
                  {cat === 'upcoming' && <Badge variant="outline">Upcoming</Badge>}
                  {cat === 'completed' && <Badge variant="success">Completed</Badge>}
                </div>
              </div>
            )
          })}
        </div>
      </section>
    )
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-border pb-5">
        <div>
          <p className="ledger-label">Commitment Ledger</p>
          <h1 className="editorial-heading text-2xl sm:text-[28px] mt-0.5">Follow-ups</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter tasks, agency, contact…"
              className="h-8 pl-8 text-xs"
            />
          </div>
          <Button size="sm" className="h-8 text-xs" onClick={() => setNewModalOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            New follow-up
          </Button>
        </div>
      </div>

      {/* Typographic Status Strip (clickable filters) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 border border-border bg-card divide-y sm:divide-y-0 sm:divide-x divide-border">
        {metricTabs.map((tab) => {
          const active = filter === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={cn(
                'relative px-4 py-3 text-left transition-colors',
                active
                  ? 'bg-accent/55 after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-primary'
                  : 'hover:bg-surface-hover/60'
              )}
            >
              <p className="ledger-label">{tab.label}</p>
              <p className={cn('font-mono text-2xl font-semibold tabular-nums mt-1', tab.numTone)}>
                {tab.count}
              </p>
            </button>
          )
        })}
      </div>

      {/* Follow-up lists */}
      {filtered.length === 0 ? (
        <div className="border border-dashed border-border-strong bg-card/50 py-14 text-center">
          <p className="font-display text-lg text-foreground">No follow-ups in this view</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Switch filters or log a call note on a deal to extract new commitments.
          </p>
        </div>
      ) : (
        <div className="space-y-7">
          {(filter === 'open' || filter === 'overdue') &&
            renderSection('Overdue', grouped.overdue, 'overdue')}
          {(filter === 'open' || filter === 'today') &&
            renderSection('Due today', grouped.today, 'today')}
          {(filter === 'open' || filter === 'upcoming') &&
            renderSection('Upcoming', grouped.upcoming, 'upcoming')}
          {filter === 'completed' && renderSection('Completed', grouped.completed, 'completed')}
        </div>
      )}

      {/* New Follow-up Modal */}
      <Dialog open={newModalOpen} onOpenChange={setNewModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Schedule follow-up</DialogTitle>
            <DialogDescription className="text-xs">
              Create a follow-up linked directly to an agency deal and its primary contact.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5">
            <div className="space-y-1.5">
              <Label className="ledger-label">Associated deal</Label>
              <Select value={newDealId} onValueChange={setNewDealId}>
                <SelectTrigger className="text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {deals.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.agencyName} ({d.id})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="fu-desc" className="ledger-label">
                Task description
              </Label>
              <Input
                id="fu-desc"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="e.g. Send revised annual order form and confirm kickoff date"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="fu-date" className="ledger-label">
                Due date
              </Label>
              <Input
                id="fu-date"
                type="date"
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" onClick={() => setNewModalOpen(false)}>
              Cancel
            </Button>
            <Button disabled={!newDescription.trim()} onClick={handleCreateFollowUp}>
              Save follow-up
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
