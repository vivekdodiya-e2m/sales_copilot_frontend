import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Globe,
  Inbox,
  KeyRound,
  Layers,
  Play,
  Radio,
  RefreshCw,
  ShieldCheck,
  Wrench,
} from 'lucide-react'
import { useCrm } from '@/context/CrmContext'
import { useToast } from '@/components/ui/toast'
import type { McpToolName } from '@/types/mcp'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { McpConnectionConfig } from '@/components/mcp/McpConnectionConfig'
import { McpToolsCatalog } from '@/components/mcp/McpToolsCatalog'
import { McpToolTester } from '@/components/mcp/McpToolTester'
import { McpWorkflowsPanel } from '@/components/mcp/McpWorkflowsPanel'

export function McpAdminPage() {
  const { mcpConfig, mcpTools, pendingConfirmations, toggleMcpServerStatus, refreshMcpLive } =
    useCrm()
  const { toast } = useToast()

  const [activeTab, setActiveTab] = useState<string>('config')
  const [testerTool, setTesterTool] = useState<McpToolName>('search_deals')
  const [syncing, setSyncing] = useState(false)

  // Live-sync staged MCP confirmations from Claude Desktop on mount, window focus, and every 5s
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

  const handleJumpToTester = (toolName: McpToolName) => {
    setTesterTool(toolName)
    setActiveTab('tester')
  }

  return (
    <div className="min-h-full">
      {/* Precision Instrument Protocol Header Band */}
      <section className="border-b border-rail-border bg-rail text-rail-foreground">
        <div className="mx-auto max-w-7xl px-4 py-6 lg:px-8 space-y-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#7ED1AE]">
                Model Context Protocol · Live Server
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.03em] text-rail-foreground">
                  {mcpConfig.serverName}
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
                  {isConnected ? 'Online' : 'Offline'}
                </span>
              </div>
              <p className="mt-1 font-mono text-xs text-rail-muted">{mcpConfig.endpointUrl}</p>
            </div>

            <div className="flex flex-wrap items-center gap-5">
              <div className="flex items-center gap-5 text-xs">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-rail-muted">
                    Tools
                  </p>
                  <p className="font-mono text-sm font-medium text-rail-foreground tabular-nums">
                    {enabledToolCount}/{mcpTools.length}
                  </p>
                </div>
                <div className="h-6 w-px bg-rail-border" />
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-rail-muted">
                    Tokens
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
                  title="Jump to AI Confirmations queue"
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
                title="Refresh live MCP status & Claude Desktop confirmation queue"
              >
                <RefreshCw className={cn('h-3.5 w-3.5', syncing && 'animate-spin')} />
                Sync
              </button>

              <div className="inline-flex items-center gap-2.5 rounded-sm border border-rail-border bg-white/[0.05] px-3 py-1.5">
                <span className="text-xs font-medium text-rail-foreground">
                  {isConnected ? 'Accepting calls' : 'Disabled'}
                </span>
                <Switch
                  checked={isConnected}
                  onCheckedChange={async (checked) => {
                    try {
                      await toggleMcpServerStatus(checked)
                      toast({
                        title: `MCP server ${checked ? 'enabled' : 'disabled'}`,
                        description: checked
                          ? 'External MCP clients and Tool Tester can now execute enabled tools.'
                          : 'Incoming MCP requests will return MCP_SERVER_DISCONNECTED until re-enabled.',
                      })
                    } catch (err) {
                      toast({
                        title: 'Failed to update MCP status',
                        description:
                          err instanceof Error ? err.message : 'Admin permission required.',
                        variant: 'destructive',
                      })
                    }
                  }}
                  aria-label="Toggle live MCP server status"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 border-t border-rail-border pt-4 text-xs md:grid-cols-4">
            <div>
              <p className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-rail-muted">
                <Layers className="h-3 w-3" />
                Protocol
              </p>
              <p className="mt-0.5 text-rail-foreground/90">{mcpConfig.protocol}</p>
            </div>
            <div>
              <p className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-rail-muted">
                <Radio className="h-3 w-3" />
                Transport
              </p>
              <p className="mt-0.5 text-rail-foreground/90">{mcpConfig.transport}</p>
            </div>
            <div>
              <p className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-rail-muted">
                <KeyRound className="h-3 w-3" />
                Auth
              </p>
              <p className="mt-0.5 text-rail-foreground/90">{mcpConfig.authMethod}</p>
            </div>
            <div>
              <p className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-rail-muted">
                <Globe className="h-3 w-3" />
                Endpoint
              </p>
              <p className="mt-0.5 truncate font-mono text-[11px] text-[#A8D5C2]">
                {mcpConfig.endpointUrl}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Main Console Workspace */}
      <div className="mx-auto max-w-7xl px-4 py-6 lg:px-8 space-y-5">
        {pendingConfirmations.length > 0 && activeTab !== 'workflows' && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-[#E8CBA0] border-l-4 border-l-[#B46914] bg-[#FCF3E3] px-4 py-3 text-xs">
            <div className="flex items-start gap-2.5 min-w-0">
              <Inbox className="mt-0.5 h-4 w-4 shrink-0 text-[#8A4F0F]" />
              <div className="min-w-0">
                <p className="font-semibold text-[#5C3408]">
                  {pendingConfirmations.length} staged MCP write
                  {pendingConfirmations.length === 1 ? '' : 's'} waiting for human approval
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
              Review &amp; Confirm
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-5">
          <TabsList className="w-full overflow-x-auto">
            <TabsTrigger value="config">
              <KeyRound className="h-3.5 w-3.5" />
              Configuration &amp; Clients
            </TabsTrigger>
            <TabsTrigger value="tools">
              <Wrench className="h-3.5 w-3.5" />
              MCP Tools ({mcpTools.length})
            </TabsTrigger>
            <TabsTrigger value="tester">
              <Play className="h-3.5 w-3.5" />
              Tool Tester
            </TabsTrigger>
            <TabsTrigger value="workflows">
              <ShieldCheck className="h-3.5 w-3.5" />
              AI Confirmations
              {livePendingCount > 0 && (
                <Badge variant="warning" className="ml-1 px-1.5 py-0 text-[10px]">
                  {livePendingCount}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="config">
            <McpConnectionConfig />
          </TabsContent>

          <TabsContent value="tools">
            <McpToolsCatalog onTestTool={handleJumpToTester} />
          </TabsContent>

          <TabsContent value="tester">
            <McpToolTester initialTool={testerTool} />
          </TabsContent>

          <TabsContent value="workflows">
            <McpWorkflowsPanel />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
