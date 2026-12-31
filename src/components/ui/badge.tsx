import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[11px] font-medium tracking-[0.01em] transition-colors',
  {
    variants: {
      variant: {
        default: 'border-primary/25 bg-accent text-accent-foreground',
        secondary: 'border-border bg-surface-recessed text-foreground/80',
        outline: 'border-border bg-card text-muted-foreground',
        success: 'border-[#B9DBC6] bg-[#E8F5EC] text-[#175B34]',
        warning: 'border-[#E8CBA0] bg-[#FCF3E3] text-[#8A4F0F]',
        destructive: 'border-[#E8B8B0] bg-[#FCECE9] text-[#A22B1E]',
        muted: 'border-border/80 bg-surface-recessed/70 text-muted-foreground',
      },
    },
    defaultVariants: {
      variant: 'secondary',
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
