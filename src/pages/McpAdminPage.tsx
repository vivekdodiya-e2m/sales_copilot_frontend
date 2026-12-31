import { useState } from 'react'
import {
  Cpu,
  Globe,
  KeyRound,
  Layers,
  Play,
  Radio,
  ShieldCheck,
  Wrench,
} from 'lucide-react'
import { useCrm } from '@/context/CrmContext'
import { useToast } from '@/components/ui/toast'
import type { McpToolName } from '@/types/mcp'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { McpConnectionConfig } from '@/components/mcp/McpConnectionConfig'
import { McpToolsCatalog } from '@/components/mcp/McpToolsCatalog'
import { McpToolTester } from '@/components/mcp/McpToolTester'
import { McpWorkflowsPanel } from '@/components/mcp/McpWorkflowsPanel'

export function McpAdminPage() {
  const { mcpConfig, mcpTools, toggleMcpServerStatus } = useCrm()
  const { toast } = useToast()

  const [activeTab, setActiveTab] = useState<string>('config')
  const [testerTool, setTesterTool] = useState<McpToolName>('search_deals')

  const isConnected = mcpConfig.status === 'connected'
  const enabledToolCount = mcpTools.filter((t) => t.enabled).length

  const handleJumpToTester = (toolName: McpToolName) => {
    setTesterTool(toolName)
    setActiveTab('tester')
  }

  return (
    <div className="mx-auto max-w-6xl p-4 lg:p-6 space-y-5">
      {/* Page Title */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold tracking-tight text-slate-900">
              MCP Admin Console
            </h2>
            <Badge variant="outline" className="text-[10px] font-mono">
              Live Streamable HTTP
            </Badge>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Manage SalesPilot MCP Server credentials, toggle the 4 exposed CRM tools, and review
            human-in-the-loop AI confirmations.
          </p>
        </div>

        {/* Live Server Status Toggle */}
        <div className="inline-flex items-center gap-2.5 rounded-md border border-border bg-white px-3 py-1.5 shadow-subtle">
          <span
            className={cn(
              'h-2 w-2 rounded-full',
              isConnected ? 'bg-emerald-500' : 'bg-slate-300'
            )}
          />
          <span className="text-xs font-medium text-slate-700">
            {isConnected ? 'Online' : 'Offline'}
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
                  description: err instanceof Error ? err.message : 'Admin permission required.',
                  variant: 'destructive',
                })
              }
            }}
            aria-label="Toggle live MCP server status"
          />
        </div>
      </div>

      {/* Section A: Persistent MCP Server Overview */}
      <div className="rounded-lg border border-border bg-white shadow-subtle">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md border border-indigo-200 bg-indigo-50 text-indigo-600">
              <Cpu className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-slate-900">{mcpConfig.serverName}</h3>
                <Badge variant={isConnected ? 'success' : 'muted'} className="text-[11px]">
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      isConnected ? 'bg-emerald-500' : 'bg-slate-400'
                    )}
                  />
                  {isConnected ? 'Connected' : 'Disconnected'}
                </Badge>
              </div>
              <p className="font-mono text-[11px] text-slate-500 mt-0.5">{mcpConfig.endpointUrl}</p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <div className="text-right">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Available tools
              </p>
              <p className="font-semibold text-slate-900 tabular-nums">
                {enabledToolCount} / {mcpTools.length} enabled
              </p>
            </div>
            <div className="h-7 w-px bg-border" />
            <div className="text-right">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Active tokens
              </p>
              <p className="font-semibold text-slate-900 tabular-nums">
                {mcpConfig.activeTokenCount}
              </p>
            </div>
            <div className="h-7 w-px bg-border" />
            <div className="text-right">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Pending reviews
              </p>
              <p className="font-semibold text-amber-700 tabular-nums">
                {mcpConfig.pendingConfirmationsCount}
              </p>
            </div>
          </div>
        </div>

        {/* Protocol / Transport / Auth metadata grid */}
        <div className="grid grid-cols-2 gap-4 px-5 py-3.5 text-xs md:grid-cols-4">
          <div>
            <p className="inline-flex items-center gap-1 text-[11px] text-slate-400">
              <Layers className="h-3 w-3" />
              Protocol
            </p>
            <p className="mt-0.5 font-medium text-slate-800">{mcpConfig.protocol}</p>
          </div>
          <div>
            <p className="inline-flex items-center gap-1 text-[11px] text-slate-400">
              <Radio className="h-3 w-3" />
              Transport
            </p>
            <p className="mt-0.5 font-medium text-slate-800">{mcpConfig.transport}</p>
          </div>
          <div>
            <p className="inline-flex items-center gap-1 text-[11px] text-slate-400">
              <KeyRound className="h-3 w-3" />
              Authentication
            </p>
            <p className="mt-0.5 font-medium text-slate-800">{mcpConfig.authMethod}</p>
          </div>
          <div>
            <p className="inline-flex items-center gap-1 text-[11px] text-slate-400">
              <Globe className="h-3 w-3" />
              Server endpoint
            </p>
            <p className="mt-0.5 truncate font-mono text-[11px] text-slate-800">
              {mcpConfig.endpointUrl}
            </p>
          </div>
        </div>
      </div>

      {/* Main Console Navigation Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="w-full sm:w-auto flex-wrap h-auto">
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
            {mcpConfig.pendingConfirmationsCount > 0 && (
              <Badge variant="warning" className="ml-1 px-1.5 py-0 text-[10px]">
                {mcpConfig.pendingConfirmationsCount}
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
  )
}
