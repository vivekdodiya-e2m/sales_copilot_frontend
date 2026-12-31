import { useEffect, useState } from 'react'
import { Loader2, RotateCcw, Save } from 'lucide-react'
import { useCrm } from '@/context/CrmContext'
import { useToast } from '@/components/ui/toast'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

export function SettingsPage() {
  const { settings, aiUsage, user, updateSettings, resetDemoData } = useCrm()
  const { toast } = useToast()

  const [workspaceName, setWorkspaceName] = useState(settings.workspaceName)
  const [defaultOwner, setDefaultOwner] = useState(settings.defaultOwner)
  const [saving, setSaving] = useState(false)
  const [resetting, setResetting] = useState(false)

  useEffect(() => {
    setWorkspaceName(settings.workspaceName)
    setDefaultOwner(settings.defaultOwner)
  }, [settings.workspaceName, settings.defaultOwner])

  const handleSave = async () => {
    setSaving(true)
    try {
      await updateSettings({
        workspaceName: workspaceName.trim() || settings.workspaceName,
        defaultOwner: defaultOwner.trim() || settings.defaultOwner,
      })
      toast({
        title: 'Workspace settings saved',
        description: 'Persisted workspace preferences to PostgreSQL.',
        variant: 'success',
      })
    } catch (err) {
      toast({
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save settings.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleReset = async () => {
    setResetting(true)
    try {
      await resetDemoData()
      toast({
        title: 'Demo dataset restored',
        description:
          'All 25 seed deals, contacts, notes, and follow-ups were restored in PostgreSQL.',
        variant: 'success',
      })
    } catch (err) {
      toast({
        title: 'Reset failed',
        description: err instanceof Error ? err.message : 'Admin permission required.',
        variant: 'destructive',
      })
    } finally {
      setResetting(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 lg:px-8 space-y-8">
      <div className="border-b border-border pb-5">
        <p className="ledger-label">Administration</p>
        <h1 className="editorial-heading text-3xl font-medium mt-0.5">Workspace Specification</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          PostgreSQL-backed workspace defaults, Cerebras AI cost accounting, and server guardrails.
        </p>
      </div>

      {/* Section 1: General Settings (Left label / Right controls editorial layout) */}
      <section className="grid grid-cols-1 gap-6 border-b border-border pb-8 md:grid-cols-12">
        <div className="md:col-span-4 space-y-1">
          <h2 className="font-display text-lg font-medium text-foreground">General defaults</h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Workspace title, default deal ownership, and active FastAPI endpoint boundary.
          </p>
        </div>

        <div className="md:col-span-8 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="ws-name" className="ledger-label">
                Workspace name
              </Label>
              <Input
                id="ws-name"
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ws-owner" className="ledger-label">
                Default note &amp; deal owner
              </Label>
              <Input
                id="ws-owner"
                value={defaultOwner}
                onChange={(e) => setDefaultOwner(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ws-api" className="ledger-label">
              Active FastAPI backend URL
            </Label>
            <Input
              id="ws-api"
              readOnly
              value={settings.fastapiBaseUrl}
              className="font-mono text-xs bg-surface-recessed/70"
            />
            <p className="text-[11px] text-muted-foreground">
              All business logic, Cerebras AI calls, pgvector embeddings, and secrets execute on
              the server.
            </p>
          </div>

          <div className="flex justify-end pt-1">
            <Button size="sm" disabled={saving || user?.role !== 'admin'} onClick={handleSave}>
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save changes
            </Button>
          </div>
        </div>
      </section>

      {/* Section 2: AI Inference & Cost Accounting Ledger */}
      <section className="grid grid-cols-1 gap-6 border-b border-border pb-8 md:grid-cols-12">
        <div className="md:col-span-4 space-y-2">
          <h2 className="font-display text-lg font-medium text-foreground">
            AI inference &amp; cost ledger
          </h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Server-side Cerebras Cloud SDK telemetry metered per call in{' '}
            <code className="font-mono text-[11px]">ai_usage_logs</code>.
          </p>
          <Badge variant={aiUsage.cerebrasConfigured ? 'success' : 'warning'}>
            {aiUsage.cerebrasConfigured
              ? `Cerebras Live (${aiUsage.configuredModel})`
              : 'Fallback Mode (Key Unset)'}
          </Badge>
        </div>

        <div className="md:col-span-8">
          <div className="grid grid-cols-2 sm:grid-cols-4 border border-border bg-card divide-y sm:divide-y-0 sm:divide-x divide-border">
            <div className="p-4">
              <p className="ledger-label">Total calls</p>
              <p className="mt-1.5 font-display text-2xl font-medium text-foreground tabular-nums">
                {aiUsage.totalCalls}
              </p>
              <p className="mt-0.5 font-mono text-[10.5px] text-muted-foreground">
                {aiUsage.cerebrasCalls} AI · {aiUsage.fallbackCalls} fb
              </p>
            </div>
            <div className="p-4">
              <p className="ledger-label">Tokens</p>
              <p className="mt-1.5 font-display text-2xl font-medium text-foreground tabular-nums">
                {aiUsage.totalTokens.toLocaleString()}
              </p>
              <p className="mt-0.5 font-mono text-[10.5px] text-muted-foreground truncate">
                {aiUsage.configuredModel}
              </p>
            </div>
            <div className="p-4">
              <p className="ledger-label">Est. spend</p>
              <p className="mt-1.5 font-display text-2xl font-medium text-foreground tabular-nums">
                ${aiUsage.totalEstimatedCostUsd.toFixed(5)}
              </p>
              <p className="mt-0.5 font-mono text-[10.5px] text-muted-foreground">
                ~$0.00036 / note
              </p>
            </div>
            <div className="p-4">
              <p className="ledger-label">Avg latency</p>
              <p className="mt-1.5 font-display text-2xl font-medium text-foreground tabular-nums">
                {aiUsage.avgLatencyMs}ms
              </p>
              <p className="mt-0.5 font-mono text-[10.5px] text-muted-foreground">Timeout: 15s</p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Server-Enforced Guardrails */}
      <section className="grid grid-cols-1 gap-6 border-b border-border pb-8 md:grid-cols-12">
        <div className="md:col-span-4 space-y-1">
          <h2 className="font-display text-lg font-medium text-foreground">Safety guardrails</h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Policies enforced server-side across REST endpoints and MCP tools.
          </p>
        </div>

        <div className="md:col-span-8 divide-y divide-border border-y border-border bg-card">
          <div className="flex items-center justify-between gap-4 px-4 py-3.5 text-xs">
            <div>
              <p className="font-medium text-foreground">Require confirmation before Won / Lost</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                FastAPI rejects unconfirmed Won/Lost updates with HTTP 409 Conflict.
              </p>
            </div>
            <Badge variant="success">Enforced</Badge>
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-3.5 text-xs">
            <div>
              <p className="font-medium text-foreground">
                Require human review before saving extracted follow-ups
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Extracted follow-ups are staged in{' '}
                <code className="font-mono">pending_confirmations</code> until approved.
              </p>
            </div>
            <Badge variant="success">Enforced</Badge>
          </div>
        </div>
      </section>

      {/* Section 4: Seed Dataset Controls */}
      <section className="grid grid-cols-1 gap-6 pb-8 md:grid-cols-12">
        <div className="md:col-span-4 space-y-1">
          <h2 className="font-display text-lg font-medium text-foreground">Seed dataset</h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Restore all 25 seed agency deals, duplicate-name contacts (Rahul Mehta), historical
            notes, pgvector embeddings, and follow-ups in PostgreSQL.
          </p>
        </div>

        <div className="md:col-span-8 flex items-center">
          <Button
            variant="outline"
            size="sm"
            disabled={resetting || user?.role !== 'admin'}
            onClick={handleReset}
          >
            {resetting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RotateCcw className="h-3.5 w-3.5" />
            )}
            Reset demo dataset
          </Button>
        </div>
      </section>
    </div>
  )
}
