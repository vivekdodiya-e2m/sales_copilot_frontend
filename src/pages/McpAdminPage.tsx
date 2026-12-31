import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Inbox,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Wrench,
} from 'lucide-react'
import { useCrm } from '@/context/CrmContext'
import { useToast } from '@/components/ui/toast'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { McpConnectionConfig } from '@/components/mcp/McpConnectionConfig'
import { McpToolsCatalog } from '@/components/mcp/McpToolsCatalog'
import { McpWorkflowsPanel } from '@/components/mcp/McpWorkflowsPanel'

export function McpAdminPage() {
  const { mcpConfig, mcpTools, pendingConfirmations, toggleMcpServerStatus, refreshMcpLive } =
    useCrm()
  const { toast } = useToast()

  const [activeTab, setActiveTab] = useState<string>('workflows')
  const [syncing, setSyncing] = useState(false)

  // Live-sync staged assistant approvals on mount, window focus, and every 5s
  useEffect(() => {
    refreshMcpLive()
    const onFocus = () => {
      refreshMcpLive()
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshMcpLive()
    }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisibility)
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') refreshMcpLive()
    }, 5000)
    return () => {
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisibility)
      window.clearInterval(timer)
    }
  }, [refreshMcpLive])

  const handleManualSync = async () => {
    setSyncing(true)
    try {
      await refreshMcpLive()
    } finally {
      setSyncing(false)
    }
  }

  const isConnected = mcpConfig.status === 'connected'
  const enabledToolCount = mcpTools.filter((t) => t.enabled).length
  const livePendingCount = Math.max(pendingConfirmations.length, mcpConfig.pendingConfirmationsCount)

  return (
    <div className="min-h-full">
      {/* Header Band */}
      <section className="border-b border-rail-border bg-rail text-rail-foreground">
        <div className="mx-auto max-w-7xl px-4 py-6 lg:px-8 space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#7ED1AE]">
                AI Assistant Integration
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.03em] text-rail-foreground">
                  MCP &amp; Connected Assistants
                </h1>
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 font-mono text-[10.5px] uppercase tracking-wider',
                    isConnected
                      ? 'border-[#6FCF97]/40 bg-[#6FCF97]/15 text-[#A8E6C0]'
                      : 'border-rail-border bg-white/5 text-rail-muted'
                  )}
                >
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      isConnected ? 'bg-[#6FCF97]' : 'bg-rail-muted'
                    )}
                  />
                  {isConnected ? 'Active' : 'Paused'}
                </span>
              </div>
              <p className="mt-1 text-xs text-rail-muted">
                Connect Claude or compatible MCP assistants to query deals, prep call briefs, and
                draft notes with approval.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-5 text-xs">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-rail-muted">
                    Permissions
                  </p>
                  <p className="font-mono text-sm font-medium text-rail-foreground tabular-nums">
                    {enabledToolCount}/{mcpTools.length}
                  </p>
                </div>
                <div className="h-6 w-px bg-rail-border" />
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-rail-muted">
                    Active tokens
                  </p>
                  <p className="font-mono text-sm font-medium text-rail-foreground tabular-nums">
                    {mcpConfig.activeTokenCount}
                  </p>
                </div>
                <div className="h-6 w-px bg-rail-border" />
                <button
                  type="button"
                  onClick={() => setActiveTab('workflows')}
                  className="text-left hover:opacity-85 transition-opacity focus:outline-none"
                  title="View pending approvals"
                >
                  <p className="font-mono text-[10px] uppercase tracking-wider text-rail-muted">
                    Pending
                  </p>
                  <p className="font-mono text-sm font-medium text-[#F4B860] tabular-nums">
                    {livePendingCount}
                  </p>
                </button>
              </div>

              <button
                type="button"
                onClick={handleManualSync}
                disabled={syncing}
                className="inline-flex items-center gap-1.5 rounded-sm border border-rail-border bg-white/[0.05] px-2.5 py-1.5 text-xs font-medium text-rail-foreground hover:bg-white/[0.1] disabled:opacity-50"
                title="Sync pending approvals"
              >
                <RefreshCw className={cn('h-3.5 w-3.5', syncing && 'animate-spin')} />
                Sync
              </button>

              <div className="inline-flex items-center gap-2.5 rounded-sm border border-rail-border bg-white/[0.05] px-3 py-1.5">
                <span className="text-xs font-medium text-rail-foreground">
                  {isConnected ? 'Enabled' : 'Paused'}
                </span>
                <Switch
                  checked={isConnected}
                  onCheckedChange={async (checked) => {
                    try {
                      await toggleMcpServerStatus(checked)
                      toast({
                        title: `Assistant integration ${checked ? 'enabled' : 'paused'}`,
                        description: checked
                          ? 'Connected assistants can now access permitted CRM actions.'
                          : 'Incoming assistant requests are paused until re-enabled.',
                      })
                    } catch (err) {
                      toast({
                        title: 'Failed to update status',
                        description:
                          err instanceof Error ? err.message : 'Admin permission required.',
                        variant: 'destructive',
                      })
                    }
                  }}
                  aria-label="Toggle MCP integration status"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Workspace */}
      <div className="mx-auto max-w-7xl px-4 py-6 lg:px-8 space-y-5">
        {pendingConfirmations.length > 0 && activeTab !== 'workflows' && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-[#E8CBA0] border-l-4 border-l-[#B46914] bg-[#FCF3E3] px-4 py-3 text-xs">
            <div className="flex items-start gap-2.5 min-w-0">
              <Inbox className="mt-0.5 h-4 w-4 shrink-0 text-[#8A4F0F]" />
              <div className="min-w-0">
                <p className="font-semibold text-[#5C3408]">
                  {pendingConfirmations.length} assistant submission
                  {pendingConfirmations.length === 1 ? '' : 's'} awaiting approval
                </p>
                <p className="mt-0.5 text-[#7A470E] truncate">
                  Latest:{' '}
                  <code className="font-mono font-semibold">{pendingConfirmations[0].id}</code> —{' '}
                  {pendingConfirmations[0].agencyName || pendingConfirmations[0].dealId} (
                  {pendingConfirmations[0].dealId})
                </p>
              </div>
            </div>
            <Button size="sm" onClick={() => setActiveTab('workflows')}>
              Review &amp; Approve
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-5">
          <TabsList className="w-full overflow-x-auto">
            <TabsTrigger value="workflows">
              <ShieldCheck className="h-3.5 w-3.5" />
              Pending Approvals
              {livePendingCount > 0 && (
                <Badge variant="warning" className="ml-1 px-1.5 py-0 text-[10px]">
                  {livePendingCount}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="config">
              <KeyRound className="h-3.5 w-3.5" />
              Connection &amp; Tokens
            </TabsTrigger>
            <TabsTrigger value="tools">
              <Wrench className="h-3.5 w-3.5" />
              Permissions ({mcpTools.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="workflows">
            <McpWorkflowsPanel />
          </TabsContent>

          <TabsContent value="config">
            <McpConnectionConfig />
          </TabsContent>

          <TabsContent value="tools">
            <McpToolsCatalog />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
