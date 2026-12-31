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
        'overflow-hidden rounded-lg border border-slate-200 bg-slate-950 text-slate-100',
        className
      )}
    >
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-3.5 py-2">
        <div className="flex items-center gap-2 min-w-0">
          {title && (
            <span className="truncate font-mono text-[11px] font-medium text-slate-300">
              {title}
            </span>
          )}
          {language && (
            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
              {language}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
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
          'overflow-auto p-3.5 font-mono text-[11.5px] leading-relaxed text-slate-200',
          maxHeightClass
        )}
      >
        <code>{code}</code>
      </pre>
    </div>
  )
}
