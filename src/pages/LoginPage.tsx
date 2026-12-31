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
      {/* Left 7 columns: Deep Architectural Editorial Brand Folio */}
      <section className="relative flex flex-col justify-between bg-rail text-rail-foreground px-6 py-10 sm:px-12 lg:col-span-7 lg:px-16 lg:py-14 border-b lg:border-b-0 lg:border-r border-rail-border">
        <div className="flex items-center justify-between border-b border-rail-border pb-5">
          <span className="font-display text-2xl font-medium tracking-[-0.02em]">
            Sales<span className="italic font-normal text-[#A8D5C2]">Pilot</span>
          </span>
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-rail-muted">
            Agency Deal Desk · v1.0
          </span>
        </div>

        <div className="my-12 lg:my-0 max-w-xl space-y-6">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#A8D5C2]">
            B2B Agency Pipeline &amp; MCP Server
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-normal leading-[1.08] tracking-[-0.025em] text-rail-foreground">
            Every agency pitch, follow-up, and AI brief —{' '}
            <span className="italic text-[#A8D5C2]">kept in strict order.</span>
          </h1>
          <p className="text-sm text-rail-muted leading-relaxed max-w-md">
            Built for managing partners and business development leads who want calm pipeline
            discipline, verified call-note extraction, and controlled Claude Desktop MCP access.
          </p>
        </div>

        {/* Architectural specification ledger */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 border-t border-rail-border pt-6 text-xs">
          <div className="space-y-1">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-rail-muted">
              01 · Hybrid Retrieval
            </p>
            <p className="text-rail-foreground/90 font-medium">PostgreSQL + pgvector</p>
            <p className="text-[11px] text-rail-muted leading-relaxed">
              Semantic deal &amp; call-note lookup with duplicate-name disambiguation.
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-rail-muted">
              02 · Verified AI Writes
            </p>
            <p className="text-rail-foreground/90 font-medium">Cerebras qwen-3.8-27b</p>
            <p className="text-[11px] text-rail-muted leading-relaxed">
              Schema-validated extraction staged for human review before save.
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-rail-muted">
              03 · Live Protocol
            </p>
            <p className="text-rail-foreground/90 font-medium">Streamable HTTP MCP</p>
            <p className="text-[11px] text-rail-muted leading-relaxed">
              SHA-256 Bearer tokens, per-tool switches, and audit trails.
            </p>
          </div>
        </div>
      </section>

      {/* Right 5 columns: Clean Archival Paper Sign-in Desk */}
      <section className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:col-span-5 lg:px-14 bg-background">
        <div className="mx-auto w-full max-w-sm space-y-8">
          <div className="space-y-1.5">
            <p className="ledger-label">Workspace Access</p>
            <h2 className="font-display text-3xl font-normal tracking-[-0.02em] text-foreground">
              Sign in to the desk
            </h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Authenticated via FastAPI JWT sessions against your workspace ledger.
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

            <Button type="submit" className="w-full h-10" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Authenticating…
                </>
              ) : (
                <>
                  <KeyRound className="h-4 w-4" />
                  Sign in
                </>
              )}
            </Button>
          </form>

          {/* Hairline-separated Demo Access block */}
          <div className="border-t border-border pt-6 space-y-3">
            <div className="flex items-center justify-between">
              <span className="ledger-label">Seeded demo workspace</span>
              <span className="font-mono text-[10.5px] text-primary">Admin · 25 deals</span>
            </div>
            <div className="rounded-sm border border-border bg-surface-recessed/70 px-3 py-2.5 font-mono text-[11px] text-foreground/85 space-y-1">
              <p>Email: {DEMO_EMAIL}</p>
              <p>Pass: {DEMO_PASSWORD}</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full justify-between"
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
