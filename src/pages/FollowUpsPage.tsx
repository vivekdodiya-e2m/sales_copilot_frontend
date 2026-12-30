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

  const filterButtons: { id: FollowUpFilter; label: string; count: number; accent?: string }[] = [
    { id: 'open', label: 'All Open', count: counts.open },
    { id: 'overdue', label: 'Overdue', count: counts.overdue, accent: 'text-rose-700' },
    { id: 'today', label: 'Due Today', count: counts.today, accent: 'text-amber-800' },
    { id: 'upcoming', label: 'Upcoming', count: counts.upcoming },
    { id: 'completed', label: 'Completed', count: counts.completed },
  ]

  const renderSection = (
    title: string,
    items: FollowUp[],
    tone: 'overdue' | 'today' | 'upcoming' | 'completed'
  ) => {
    if (items.length === 0) return null
    return (
      <section className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            {tone === 'overdue' && <AlertCircle className="h-3.5 w-3.5 text-rose-600" />}
            {tone === 'today' && <CalendarClock className="h-3.5 w-3.5 text-amber-600" />}
            {tone === 'upcoming' && <Calendar className="h-3.5 w-3.5 text-slate-400" />}
            {tone === 'completed' && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
            <h3
              className={cn(
                'text-xs font-semibold uppercase tracking-wider',
                tone === 'overdue'
                  ? 'text-rose-700'
                  : tone === 'today'
                    ? 'text-amber-800'
                    : tone === 'completed'
                      ? 'text-emerald-700'
                      : 'text-slate-500'
              )}
            >
              {title}
            </h3>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 tabular-nums">
              {items.length}
            </span>
          </div>
        </div>

        <div className="overflow-hidden rounded-lg border border-border bg-white shadow-subtle divide-y divide-slate-100">
          {items.map((item) => {
            const diff = getDaysDiffFromToday(item.dueDate)
            const cat = classifyFollowUp(item)
            return (
              <div
                key={item.id}
                className={cn(
                  'flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between',
                  item.completed && 'bg-slate-50/40'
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
                          'text-[13px] font-medium text-slate-900',
                          item.completed && 'line-through text-slate-400'
                        )}
                      >
                        {item.description}
                      </p>
                      {item.source === 'mcp_claude' && (
                        <Badge variant="default" className="text-[10px] py-0 px-1.5">
                          <Bot className="h-3 w-3" />
                          Claude MCP
                        </Badge>
                      )}
                      {item.source === 'ai_extracted' && (
                        <Badge variant="secondary" className="text-[10px] py-0 px-1.5">
                          <Sparkles className="h-3 w-3" />
                          AI extracted
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">{item.agencyName}</span>
                      <span className="text-slate-300">·</span>
                      <Link
                        to={`/deals/${item.dealId}`}
                        className="font-mono text-[11px] text-primary hover:underline"
                      >
                        {item.dealId}
                      </Link>
                      <span className="text-slate-300">·</span>
                      <span className="inline-flex items-center gap-1">
                        <User className="h-3 w-3 text-slate-400" />
                        {item.contactName}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 pl-7 sm:pl-0 shrink-0">
                  <div className="text-right">
                    <p
                      className={cn(
                        'text-xs font-medium tabular-nums',
                        cat === 'overdue'
                          ? 'text-rose-700'
                          : cat === 'today'
                            ? 'text-amber-800'
                            : 'text-slate-700'
                      )}
                    >
                      {formatDate(item.dueDate)}
                    </p>
                    {cat === 'overdue' && (
                      <p className="text-[11px] text-rose-600">{Math.abs(diff)}d overdue</p>
                    )}
                    {cat === 'upcoming' && (
                      <p className="text-[11px] text-slate-400">in {diff}d</p>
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
    <div className="mx-auto max-w-5xl p-4 lg:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-slate-900">Follow-ups</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Track overdue commitments, today&apos;s priorities, and upcoming agency follow-ups.
          </p>
        </div>

        <Button size="sm" onClick={() => setNewModalOpen(true)}>
          <Plus className="h-3.5 w-3.5" />
          New follow-up
        </Button>
      </div>

      {/* Filter pills & search */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {filterButtons.map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setFilter(btn.id)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors',
                filter === btn.id
                  ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                  : 'border-border bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              )}
            >
              <span>{btn.label}</span>
              <span
                className={cn(
                  'rounded px-1.5 py-0 text-[11px] tabular-nums',
                  filter === btn.id
                    ? 'bg-indigo-100/90 text-indigo-800'
                    : cn('bg-slate-100 text-slate-600', btn.accent)
                )}
              >
                {btn.count}
              </span>
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter tasks, agency, contact..."
            className="h-8 pl-8 text-xs"
          />
        </div>
      </div>

      {/* Follow-up sections */}
      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-white py-12 text-center">
          <p className="text-sm font-medium text-slate-700">No follow-ups in this view</p>
          <p className="mt-1 text-xs text-slate-500">
            Switch filters or log a call note on a deal to extract new follow-ups.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {(filter === 'open' || filter === 'overdue') &&
            renderSection('Overdue', grouped.overdue, 'overdue')}
          {(filter === 'open' || filter === 'today') &&
            renderSection('Due today', grouped.today, 'today')}
          {(filter === 'open' || filter === 'upcoming') &&
            renderSection('Upcoming', grouped.upcoming, 'upcoming')}
          {filter === 'completed' &&
            renderSection('Completed', grouped.completed, 'completed')}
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
              <Label>Associated deal</Label>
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
              <Label htmlFor="fu-desc">Task description</Label>
              <Input
                id="fu-desc"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="e.g. Send revised annual order form and confirm kickoff date"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="fu-date">Due date</Label>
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
