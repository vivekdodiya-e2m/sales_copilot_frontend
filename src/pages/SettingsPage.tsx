import { useEffect, useState } from 'react'
import { Loader2, Save } from 'lucide-react'
import { useCrm } from '@/context/CrmContext'
import { useToast } from '@/components/ui/toast'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

export function SettingsPage() {
  const { settings, aiUsage, user, updateSettings } = useCrm()
  const { toast } = useToast()

  const [workspaceName, setWorkspaceName] = useState(settings.workspaceName)
  const [defaultOwner, setDefaultOwner] = useState(settings.defaultOwner)
  const [saving, setSaving] = useState(false)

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
        description: 'Your workspace preferences have been updated.',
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

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 lg:px-8 space-y-8">
      <div className="border-b border-border pb-5">
        <p className="ledger-label">Administration</p>
        <h1 className="editorial-heading text-2xl sm:text-[28px] mt-0.5">Workspace Settings</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          Manage workspace defaults, AI assistant usage, and team approval policies.
        </p>
      </div>

      {/* Section 1: General Settings */}
      <section className="grid grid-cols-1 gap-6 border-b border-border pb-8 md:grid-cols-12">
        <div className="md:col-span-4 space-y-1">
          <h2 className="font-display text-lg font-medium text-foreground">General defaults</h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Workspace display name and default owner assigned to new opportunities and notes.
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

      {/* Section 2: AI Assistant Usage */}
      <section className="grid grid-cols-1 gap-6 border-b border-border pb-8 md:grid-cols-12">
        <div className="md:col-span-4 space-y-2">
          <h2 className="font-display text-lg font-medium text-foreground">AI assistant usage</h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Summary of pre-call briefs and call-note action extractions run in this workspace.
          </p>
          <Badge variant={aiUsage.groqConfigured ? 'success' : 'outline'}>
            {aiUsage.groqConfigured ? 'AI Assistant Active' : 'Standard Extraction'}
          </Badge>
        </div>

        <div className="md:col-span-8">
          <div className="grid grid-cols-2 sm:grid-cols-4 border border-border bg-card divide-y sm:divide-y-0 sm:divide-x divide-border">
            <div className="p-4">
              <p className="ledger-label">Analyses run</p>
              <p className="mt-1.5 font-mono text-xl font-semibold text-foreground tabular-nums">
                {aiUsage.totalCalls}
              </p>
              <p className="mt-0.5 text-[10.5px] text-muted-foreground">Briefs &amp; notes</p>
            </div>
            <div className="p-4">
              <p className="ledger-label">Tokens used</p>
              <p className="mt-1.5 font-mono text-xl font-semibold text-foreground tabular-nums">
                {aiUsage.totalTokens.toLocaleString()}
              </p>
              <p className="mt-0.5 text-[10.5px] text-muted-foreground">Total processed</p>
            </div>
            <div className="p-4">
              <p className="ledger-label">Est. usage</p>
              <p className="mt-1.5 font-mono text-xl font-semibold text-foreground tabular-nums">
                ${aiUsage.totalEstimatedCostUsd.toFixed(4)}
              </p>
              <p className="mt-0.5 text-[10.5px] text-muted-foreground">Workspace total</p>
            </div>
            <div className="p-4">
              <p className="ledger-label">Avg response</p>
              <p className="mt-1.5 font-mono text-xl font-semibold text-foreground tabular-nums">
                {aiUsage.avgLatencyMs}ms
              </p>
              <p className="mt-0.5 text-[10.5px] text-muted-foreground">Per request</p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Team Approval Policies */}
      <section className="grid grid-cols-1 gap-6 pb-8 md:grid-cols-12">
        <div className="md:col-span-4 space-y-1">
          <h2 className="font-display text-lg font-medium text-foreground">Approval policies</h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Workspace safeguards applied across the web app and connected AI assistants.
          </p>
        </div>

        <div className="md:col-span-8 divide-y divide-border border-y border-border bg-card">
          <div className="flex items-center justify-between gap-4 px-4 py-3.5 text-xs">
            <div>
              <p className="font-medium text-foreground">Confirm stage moves before closing deals</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Requires explicit confirmation before marking an opportunity as Won or Lost.
              </p>
            </div>
            <Badge variant="success">Enabled</Badge>
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-3.5 text-xs">
            <div>
              <p className="font-medium text-foreground">
                Review AI-suggested follow-ups before saving
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Follow-ups drafted from call notes or connected AI tools require approval before
                being added to deals.
              </p>
            </div>
            <Badge variant="success">Enabled</Badge>
          </div>
        </div>
      </section>
    </div>
  )
}
