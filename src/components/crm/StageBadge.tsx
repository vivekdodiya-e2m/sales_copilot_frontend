import type { DealPriority, DealStage } from '@/types/crm'
import { STAGE_LABELS } from '@/types/crm'
import { cn } from '@/lib/utils'

const STAGE_STYLES: Record<DealStage, string> = {
  lead: 'border-[hsl(36_12%_80%)] bg-[hsl(var(--status-lead-bg))] text-[hsl(var(--status-lead-fg))]',
  qualified:
    'border-[hsl(194_28%_80%)] bg-[hsl(var(--status-qualified-bg))] text-[hsl(var(--status-qualified-fg))]',
  proposal:
    'border-[hsl(161_26%_78%)] bg-[hsl(var(--status-proposal-bg))] text-[hsl(var(--status-proposal-fg))]',
  negotiation:
    'border-[hsl(36_52%_76%)] bg-[hsl(var(--status-negotiation-bg))] text-[hsl(var(--status-negotiation-fg))]',
  won: 'border-[hsl(142_30%_76%)] bg-[hsl(var(--status-won-bg))] text-[hsl(var(--status-won-fg))]',
  lost: 'border-[hsl(10_46%_80%)] bg-[hsl(var(--status-lost-bg))] text-[hsl(var(--status-lost-fg))]',
}

const STAGE_DOTS: Record<DealStage, string> = {
  lead: 'bg-[hsl(var(--status-lead-dot))]',
  qualified: 'bg-[hsl(var(--status-qualified-dot))]',
  proposal: 'bg-[hsl(var(--status-proposal-dot))]',
  negotiation: 'bg-[hsl(var(--status-negotiation-dot))]',
  won: 'bg-[hsl(var(--status-won-dot))]',
  lost: 'bg-[hsl(var(--status-lost-dot))]',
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
        'inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-[11px] font-medium tracking-[0.01em]',
        STAGE_STYLES[stage],
        className
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', STAGE_DOTS[stage])} />
      {STAGE_LABELS[stage]}
    </span>
  )
}

const PRIORITY_STYLES: Record<DealPriority, { bar: string; text: string; label: string }> = {
  high: { bar: 'bg-signal', text: 'text-foreground font-medium', label: 'High' },
  medium: { bar: 'bg-[#C4821D]', text: 'text-muted-foreground', label: 'Med' },
  low: { bar: 'bg-border-strong', text: 'text-muted-foreground', label: 'Low' },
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
      className={cn('inline-flex items-center gap-1.5 text-[11px]', meta.text, className)}
      title={`Priority: ${priority}`}
    >
      <span className={cn('h-2 w-[3px] rounded-[1px]', meta.bar)} />
      {meta.label}
    </span>
  )
}
