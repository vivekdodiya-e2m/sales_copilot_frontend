import type { DealPriority, DealStage } from '@/types/crm'
import { STAGE_LABELS } from '@/types/crm'
import { cn } from '@/lib/utils'

const STAGE_STYLES: Record<DealStage, string> = {
  lead: 'border-slate-200 bg-slate-50 text-slate-700',
  qualified: 'border-sky-200 bg-sky-50/80 text-sky-700',
  proposal: 'border-indigo-200 bg-indigo-50/80 text-indigo-700',
  negotiation: 'border-amber-200 bg-amber-50/80 text-amber-800',
  won: 'border-emerald-200 bg-emerald-50/80 text-emerald-700',
  lost: 'border-rose-200 bg-rose-50/80 text-rose-700',
}

const STAGE_DOTS: Record<DealStage, string> = {
  lead: 'bg-slate-400',
  qualified: 'bg-sky-500',
  proposal: 'bg-indigo-500',
  negotiation: 'bg-amber-500',
  won: 'bg-emerald-500',
  lost: 'bg-rose-500',
}

export function StageBadge({
  stage,
  className,
}: {
  stage: DealStage
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium',
        STAGE_STYLES[stage],
        className
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', STAGE_DOTS[stage])} />
      {STAGE_LABELS[stage]}
    </span>
  )
}

const PRIORITY_STYLES: Record<DealPriority, { dot: string; text: string; label: string }> = {
  high: { dot: 'bg-rose-500', text: 'text-slate-700', label: 'High' },
  medium: { dot: 'bg-amber-400', text: 'text-slate-600', label: 'Medium' },
  low: { dot: 'bg-slate-300', text: 'text-slate-500', label: 'Low' },
}

export function PriorityIndicator({
  priority,
  className,
}: {
  priority: DealPriority
  className?: string
}) {
  const meta = PRIORITY_STYLES[priority]
  return (
    <span
      className={cn('inline-flex items-center gap-1.5 text-[11px] font-medium', meta.text, className)}
      title={`Priority: ${meta.label}`}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', meta.dot)} />
      {meta.label}
    </span>
  )
}
