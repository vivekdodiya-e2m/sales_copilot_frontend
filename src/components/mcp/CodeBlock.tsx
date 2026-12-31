import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { cn } from '@/lib/utils'

interface CodeBlockProps {
  title?: string
  language?: string
  code: string
  className?: string
  maxHeightClass?: string
}

export function CodeBlock({
  title,
  language,
  code,
  className,
  maxHeightClass = 'max-h-80',
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div
      className={cn(
        'overflow-hidden rounded-md border border-rail-border bg-rail text-rail-foreground',
        className
      )}
    >
      <div className="flex items-center justify-between border-b border-rail-border px-3.5 py-2">
        <div className="flex items-center gap-2 min-w-0">
          {title && (
            <span className="truncate font-mono text-[11px] font-medium text-rail-foreground/90">
              {title}
            </span>
          )}
          {language && (
            <span className="rounded-sm border border-rail-border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-rail-muted">
              {language}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-sm px-2 py-1 text-[11px] font-medium text-rail-muted transition-colors hover:bg-white/10 hover:text-rail-foreground"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-[#6FCF97]" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              Copy
            </>
          )}
        </button>
      </div>
      <pre
        className={cn(
          'overflow-auto p-3.5 font-mono text-[11.5px] leading-relaxed text-rail-foreground/90',
          maxHeightClass
        )}
      >
        <code>{code}</code>
      </pre>
    </div>
  )
}
