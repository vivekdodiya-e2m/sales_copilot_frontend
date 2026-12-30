import { useState } from 'react'
import { AlertCircle, KeyRound, Loader2, ShieldCheck, Sparkles } from 'lucide-react'
import { useCrm } from '@/context/CrmContext'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-5">
        {/* Brand header */}
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-white shadow-card">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 18L10 6l4 7 6-9" />
              <circle cx="20" cy="4" r="1.5" fill="currentColor" />
            </svg>
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">SalesPilot CRM</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Agency Deal Pipeline · Cerebras AI Extraction · Streamable HTTP MCP
            </p>
          </div>
        </div>

        <Card className="shadow-card">
          <CardHeader className="space-y-1">
            <CardTitle className="text-base">Sign in to your workspace</CardTitle>
            <CardDescription className="text-xs">
              Authenticated with FastAPI JWT sessions backed by PostgreSQL + pgvector.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="login-email">Work email</Label>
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
                <Label htmlFor="login-password">Password</Label>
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

              <Button type="submit" className="w-full" disabled={submitting}>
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

            {/* Demo quick-login card */}
            <div className="rounded-lg border border-indigo-200/80 bg-indigo-50/40 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                  <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                  Demo workspace credentials
                </span>
                <span className="rounded bg-white border border-indigo-200 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700">
                  Admin role
                </span>
              </div>
              <div className="space-y-1 font-mono text-[11px] text-slate-600">
                <p>Email: {DEMO_EMAIL}</p>
                <p>Password: {DEMO_PASSWORD}</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full bg-white text-xs"
                disabled={submitting}
                onClick={handleDemoSignIn}
              >
                Sign in with demo account
              </Button>
            </div>
          </CardContent>
        </Card>

        <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
          <ShieldCheck className="h-3.5 w-3.5" />
          Human-in-the-loop confirmation enforced on AI writes &amp; Won/Lost stages
        </p>
      </div>
    </div>
  )
}
