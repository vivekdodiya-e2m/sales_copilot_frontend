import { useState } from 'react'
import { AlertCircle, ArrowRight, KeyRound, Loader2 } from 'lucide-react'
import { useCrm } from '@/context/CrmContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const DEMO_EMAIL = 'ananya@salespilot.io'
const DEMO_PASSWORD = 'SalesPilotDemo2026!'

export function LoginPage() {
  const { login } = useCrm()

  const [email, setEmail] = useState(DEMO_EMAIL)
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim() || !password) {
      setErrorMessage('Please enter both your email and password.')
      return
    }
    setSubmitting(true)
    setErrorMessage(null)
    try {
      await login(email.trim(), password)
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Sign-in failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDemoSignIn = async () => {
    setEmail(DEMO_EMAIL)
    setPassword(DEMO_PASSWORD)
    setSubmitting(true)
    setErrorMessage(null)
    try {
      await login(DEMO_EMAIL, DEMO_PASSWORD)
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to reach SalesPilot API.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-background text-foreground">
      {/* Left 7 columns: Deep Evergreen Forest Architectural Folio */}
      <section className="flex flex-col justify-between bg-rail text-rail-foreground px-6 py-9 sm:px-12 lg:col-span-7 lg:px-14 lg:py-12 border-b lg:border-b-0 lg:border-r border-rail-border">
        <div className="flex items-center justify-between border-b border-rail-border pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-sm bg-[#7ED1AE]/15 border border-[#7ED1AE]/35 text-[#7ED1AE]">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                <rect x="1.5" y="9" width="3" height="5.5" fill="currentColor" opacity="0.55" />
                <rect x="6.5" y="5.5" width="3" height="9" fill="currentColor" opacity="0.8" />
                <rect x="11.5" y="2" width="3" height="12.5" fill="currentColor" />
              </svg>
            </span>
            <span className="font-display text-lg font-extrabold tracking-[-0.03em]">
              SalesPilot
            </span>
          </div>
          <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-rail-muted">
            Agency Revenue Desk · MCP 2025-03-26
          </span>
        </div>

        <div className="my-10 lg:my-0 max-w-xl space-y-6">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7ED1AE]">
            Forest &amp; Sand Deal Workbench
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold leading-[1.06] tracking-[-0.035em] text-rail-foreground">
            Pipeline visibility without CRM clutter.
          </h1>
          <p className="text-sm text-rail-muted leading-relaxed max-w-md">
            Compact opportunity ledgers, editorial pre-call briefs, Groq follow-up extraction,
            and live Streamable HTTP MCP tools — all behind strict human confirmation gates.
          </p>

          {/* Architectural Pipeline Spectrum Preview */}
          <div className="rounded-sm border border-rail-border bg-white/[0.03] p-4 space-y-3">
            <div className="flex items-center justify-between font-mono text-[10.5px] text-rail-muted">
              <span>STAGE DISTRIBUTION SPECIMEN</span>
              <span className="text-[#7ED1AE]">6 STAGES · PGVECTOR INDEXED</span>
            </div>
            <div className="flex h-2.5 w-full overflow-hidden rounded-[2px] gap-[2px]">
              <div className="bg-[#9E9484]" style={{ width: '16%' }} />
              <div className="bg-[#4B8F8C]" style={{ width: '19%' }} />
              <div className="bg-[#2D7A5C]" style={{ width: '24%' }} />
              <div className="bg-[#CE8D34]" style={{ width: '21%' }} />
              <div className="bg-[#6FCF97]" style={{ width: '14%' }} />
              <div className="bg-[#D96B52]" style={{ width: '6%' }} />
            </div>
            <div className="grid grid-cols-6 gap-1.5 font-mono text-[9.5px] text-rail-muted pt-0.5">
              <span>LEAD</span>
              <span>QUALIF.</span>
              <span>PROPOS.</span>
              <span>NEGOT.</span>
              <span className="text-[#7ED1AE]">WON</span>
              <span className="text-[#F5A898]">LOST</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 border-t border-rail-border pt-6 text-xs">
          <div className="space-y-1">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7ED1AE]">
              01 · pgvector
            </p>
            <p className="font-semibold text-rail-foreground">Hybrid Retrieval</p>
            <p className="text-[11px] text-rail-muted leading-relaxed">
              Semantic deal search with duplicate contact disambiguation.
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7ED1AE]">
              02 · Groq AI
            </p>
            <p className="font-semibold text-rail-foreground">openai/gpt-oss-20b</p>
            <p className="text-[11px] text-rail-muted leading-relaxed">
              Validated JSON extraction staged before any DB write.
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7ED1AE]">
              03 · MCP Server
            </p>
            <p className="font-semibold text-rail-foreground">Streamable HTTP</p>
            <p className="text-[11px] text-rail-muted leading-relaxed">
              SHA-256 Bearer tokens, tool switches, and review queues.
            </p>
          </div>
        </div>
      </section>

      {/* Right 5 columns: Warm Sand Linen Sign-in Desk */}
      <section className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:col-span-5 lg:px-14 bg-background">
        <div className="mx-auto w-full max-w-sm space-y-7">
          <div className="space-y-1.5">
            <p className="ledger-label">Workspace Sign-In</p>
            <h2 className="editorial-heading text-3xl leading-tight">Enter Deal Desk</h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              FastAPI JWT session authentication backed by PostgreSQL.
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-sm border border-[#E8B8B0] border-l-[3px] border-l-destructive bg-[#FCECE9] px-3.5 py-2.5 text-xs text-[#8D2419]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="login-email" className="ledger-label">
                Work email
              </Label>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ananya@salespilot.io"
                disabled={submitting}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="login-password" className="ledger-label">
                Password
              </Label>
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                disabled={submitting}
              />
            </div>

            <Button type="submit" className="w-full h-10 font-semibold" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in…
                </>
              ) : (
                <>
                  <KeyRound className="h-4 w-4" />
                  Sign in
                </>
              )}
            </Button>
          </form>

          <div className="border-t border-border pt-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="ledger-label">Seeded demo access</span>
              <span className="font-mono text-[10.5px] font-medium text-primary">
                Admin · 25 deals
              </span>
            </div>
            <div className="rounded-sm border border-border bg-card px-3 py-2.5 font-mono text-[11px] text-foreground/85 space-y-1">
              <p>Email: {DEMO_EMAIL}</p>
              <p>Pass: {DEMO_PASSWORD}</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full justify-between font-medium"
              disabled={submitting}
              onClick={handleDemoSignIn}
            >
              <span>Sign in with demo account</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </section>
    </div>
  )
}
