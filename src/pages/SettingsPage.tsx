import { useEffect, useState } from 'react'
import { Cpu, Loader2, RotateCcw, Save, Server, ShieldCheck } from 'lucide-react'
import { useCrm } from '@/context/CrmContext'
import { useToast } from '@/components/ui/toast'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
        description: 'All 25 seed deals, contacts, notes, and follow-ups were restored in PostgreSQL.',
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
    <div className="mx-auto max-w-3xl p-4 lg:p-6 space-y-5">
      <div>
        <h2 className="text-base font-semibold tracking-tight text-slate-900">
          Workspace settings
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Manage PostgreSQL-backed workspace defaults, AI inference usage, and safety guardrails.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>General</CardTitle>
          <CardDescription>
            Core SalesPilot workspace configuration persisted on the FastAPI backend.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="ws-name">Workspace name</Label>
              <Input
                id="ws-name"
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ws-owner">Default note &amp; deal owner</Label>
              <Input
                id="ws-owner"
                value={defaultOwner}
                onChange={(e) => setDefaultOwner(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ws-api" className="flex items-center gap-1.5">
              <Server className="h-3.5 w-3.5 text-slate-400" />
              Active FastAPI backend URL
            </Label>
            <Input
              id="ws-api"
              readOnly
              value={settings.fastapiBaseUrl}
              className="font-mono text-xs bg-slate-50"
            />
            <p className="text-[11px] text-slate-500">
              All business logic, Cerebras AI calls, pgvector embeddings, and secrets execute on
              the FastAPI server.
            </p>
          </div>

          <div className="flex justify-end">
            <Button size="sm" disabled={saving || user?.role !== 'admin'} onClick={handleSave}>
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Save changes
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* AI Cost & Usage Telemetry */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-indigo-600" />
                AI Inference &amp; Cost Accounting
              </CardTitle>
              <CardDescription className="mt-1">
                Server-side Cerebras Cloud SDK telemetry tracked in <code className="font-mono">ai_usage_logs</code>.
              </CardDescription>
            </div>
            <Badge variant={aiUsage.cerebrasConfigured ? 'success' : 'warning'}>
              {aiUsage.cerebrasConfigured
                ? `Cerebras Live (${aiUsage.configuredModel})`
                : 'Fallback Mode (Key Unset)'}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-md border border-border bg-slate-50/70 p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                Total calls
              </p>
              <p className="mt-1 text-base font-semibold text-slate-900 tabular-nums">
                {aiUsage.totalCalls}
              </p>
              <p className="text-[11px] text-slate-500">
                {aiUsage.cerebrasCalls} AI · {aiUsage.fallbackCalls} fallback
              </p>
            </div>
            <div className="rounded-md border border-border bg-slate-50/70 p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                Total tokens
              </p>
              <p className="mt-1 text-base font-semibold text-slate-900 tabular-nums">
                {aiUsage.totalTokens.toLocaleString()}
              </p>
              <p className="text-[11px] text-slate-500">{aiUsage.configuredModel}</p>
            </div>
            <div className="rounded-md border border-border bg-slate-50/70 p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                Est. spend
              </p>
              <p className="mt-1 text-base font-semibold text-slate-900 tabular-nums">
                ${aiUsage.totalEstimatedCostUsd.toFixed(5)}
              </p>
              <p className="text-[11px] text-slate-500">~$0.0004 / note</p>
            </div>
            <div className="rounded-md border border-border bg-slate-50/70 p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                Avg latency
              </p>
              <p className="mt-1 text-base font-semibold text-slate-900 tabular-nums">
                {aiUsage.avgLatencyMs}ms
              </p>
              <p className="text-[11px] text-slate-500">Timeout: 15s</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-indigo-600" />
            AI Confirmation Guardrails
          </CardTitle>
          <CardDescription>
            Server-enforced safety policies across REST endpoints and MCP client operations.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <div className="flex items-center justify-between rounded-md border border-border px-3.5 py-2.5">
            <div>
              <p className="font-medium text-slate-900">Require confirmation before Won / Lost</p>
              <p className="text-[11px] text-slate-500">
                FastAPI rejects unconfirmed Won/Lost updates with HTTP 409 Conflict.
              </p>
            </div>
            <Badge variant="success">Enforced</Badge>
          </div>
          <div className="flex items-center justify-between rounded-md border border-border px-3.5 py-2.5">
            <div>
              <p className="font-medium text-slate-900">
                Require review before saving extracted follow-ups
              </p>
              <p className="text-[11px] text-slate-500">
                Extracted follow-ups are staged in <code className="font-mono">pending_confirmations</code> until confirmed.
              </p>
            </div>
            <Badge variant="success">Enforced</Badge>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Demo dataset controls</CardTitle>
          <CardDescription>
            Restore all 25 seed agency deals, duplicate-name contacts (Rahul Mehta), historical
            notes, pgvector embeddings, and follow-ups in PostgreSQL.
          </CardDescription>
        </CardHeader>
        <CardContent>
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
        </CardContent>
      </Card>
    </div>
  )
}
