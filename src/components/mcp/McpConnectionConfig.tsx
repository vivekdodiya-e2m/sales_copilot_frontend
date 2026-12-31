import { useState } from 'react'
import {
  AlertTriangle,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RefreshCw,
  Shield,
  Terminal,
} from 'lucide-react'
import { useCrm } from '@/context/CrmContext'
import { useToast } from '@/components/ui/toast'
import { formatDate } from '@/lib/utils'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { CodeBlock } from './CodeBlock'

export function McpConnectionConfig() {
  const { mcpConfig, lastIssuedRawMcpToken, generateMcpToken, regenerateMcpToken } = useCrm()
  const { toast } = useToast()

  const [showRawToken, setShowRawToken] = useState(true)
  const [embedRealTokenInSnippet, setEmbedRealTokenInSnippet] = useState(false)
  const [copiedField, setCopiedField] = useState<'url' | 'token' | null>(null)
  const [regenModalOpen, setRegenModalOpen] = useState(false)
  const [tokenBusy, setTokenBusy] = useState(false)

  const copyValue = async (text: string, field: 'url' | 'token') => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedField(field)
      setTimeout(() => setCopiedField(null), 1800)
      toast({
        title: field === 'token' ? 'MCP Bearer token copied' : 'MCP endpoint URL copied',
        description:
          field === 'token'
            ? 'Copied Bearer token to clipboard.'
            : mcpConfig.endpointUrl,
      })
    } catch {
      // Clipboard blocked in restricted browser contexts
    }
  }

  const handleGenerateToken = async () => {
    setTokenBusy(true)
    try {
      const created = await generateMcpToken()
      setShowRawToken(true)
      toast({
        title: 'MCP API token generated',
        description: created.warning,
        variant: 'success',
      })
    } catch (err) {
      toast({
        title: 'Token generation failed',
        description: err instanceof Error ? err.message : 'Admin permission required.',
        variant: 'destructive',
      })
    } finally {
      setTokenBusy(false)
    }
  }

  const handleConfirmRegenerate = async () => {
    setTokenBusy(true)
    try {
      const created = await regenerateMcpToken()
      setRegenModalOpen(false)
      setShowRawToken(true)
      toast({
        title: 'MCP API token rotated',
        description: created.warning,
        variant: 'warning',
      })
    } catch (err) {
      toast({
        title: 'Rotation failed',
        description: err instanceof Error ? err.message : 'Admin permission required.',
        variant: 'destructive',
      })
    } finally {
      setTokenBusy(false)
    }
  }

  const tokenForSnippet =
    embedRealTokenInSnippet && lastIssuedRawMcpToken
      ? lastIssuedRawMcpToken
      : '<SALESPILOT_MCP_BEARER_TOKEN>'

  const claudeDesktopConfig = JSON.stringify(
    {
      mcpServers: {
        salespilot: {
          transport: 'streamable-http',
          url: mcpConfig.endpointUrl,
          headers: {
            Authorization: `Bearer ${tokenForSnippet}`,
          },
        },
      },
    },
    null,
    2
  )

  const genericClientConfig = JSON.stringify(
    {
      name: 'SalesPilot MCP Server',
      protocol: 'mcp',
      transport: 'streamable-http',
      endpoint: mcpConfig.endpointUrl,
      auth: {
        type: 'bearer',
        header: 'Authorization',
        value: `Bearer ${tokenForSnippet}`,
      },
      tools: ['search_deals', 'get_pre_call_brief', 'log_call_note', 'list_due_followups'],
    },
    null,
    2
  )

  const curlCheckSnippet = `curl -X POST ${mcpConfig.endpointUrl} \\
  -H "Content-Type: application/json" \\
  -H "Accept: application/json, text/event-stream" \\
  -H "Authorization: Bearer ${tokenForSnippet}" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`

  const displayedTokenValue =
    lastIssuedRawMcpToken && showRawToken ? lastIssuedRawMcpToken : mcpConfig.tokenMasked

  return (
    <div className="space-y-5">
      {/* Section B: Connection Configuration & Credentials */}
      <Card>
        <CardHeader className="border-b border-border pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Connection configuration &amp; credentials</CardTitle>
              <CardDescription className="mt-1">
                Live Streamable HTTP MCP endpoint and SHA-256 hashed Bearer tokens stored in
                PostgreSQL.
              </CardDescription>
            </div>
            <Badge variant="success" className="font-mono text-[11px]">
              Streamable HTTP · Live
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="p-5 space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="mcp-url" className="ledger-label">MCP Server URL</Label>
              <div className="flex items-center gap-2">
                <Input
                  id="mcp-url"
                  readOnly
                  value={mcpConfig.endpointUrl}
                  className="font-mono text-xs bg-surface-recessed/70"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 shrink-0"
                  onClick={() => copyValue(mcpConfig.endpointUrl, 'url')}
                >
                  {copiedField === 'url' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  Copy
                </Button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="ledger-label">Authentication method</Label>
              <div className="flex h-9 items-center justify-between rounded-sm border border-border bg-surface-recessed/70 px-3 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                  <Shield className="h-3.5 w-3.5 text-primary" />
                  Bearer token
                </span>
                <code className="font-mono text-[11px] text-muted-foreground">
                  Authorization: Bearer &lt;token&gt;
                </code>
              </div>
            </div>
          </div>

          {/* API Access Token Management */}
          <div className="rounded-sm border border-border bg-background/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-xs font-semibold text-foreground">API access token</p>
                  <p className="text-[11px] text-muted-foreground">
                    {mcpConfig.tokenCreatedAt
                      ? `Latest token issued ${formatDate(mcpConfig.tokenCreatedAt)}`
                      : 'No token issued yet'}
                    {' · '}only SHA-256 hashes are persisted server-side
                  </p>
                </div>
              </div>
              <Badge variant={lastIssuedRawMcpToken ? 'warning' : 'outline'} className="text-[10px]">
                {lastIssuedRawMcpToken ? 'Copy new secret now' : `${mcpConfig.activeTokenCount} active`}
              </Badge>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Input
                  readOnly
                  value={displayedTokenValue}
                  className="font-mono text-xs bg-card pr-10"
                  aria-label="MCP API access token"
                />
                {lastIssuedRawMcpToken && (
                  <button
                    type="button"
                    onClick={() => setShowRawToken((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-sm p-1 text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                    title={showRawToken ? 'Hide token' : 'Reveal newly issued token'}
                  >
                    {showRawToken ? (
                      <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {lastIssuedRawMcpToken && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9"
                    onClick={() => copyValue(lastIssuedRawMcpToken, 'token')}
                  >
                    {copiedField === 'token' ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    Copy secret
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9"
                  disabled={tokenBusy}
                  onClick={handleGenerateToken}
                >
                  {tokenBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <KeyRound className="h-3.5 w-3.5" />
                  )}
                  Generate API Token
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 border-[#E8CBA0] text-[#8A4F0F] hover:bg-[#FCF3E3] hover:text-[#6E3E0B]"
                  disabled={tokenBusy}
                  onClick={() => setRegenModalOpen(true)}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Regenerate token
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Section D: Client Connection & Setup Guides */}
      <Card>
        <CardHeader className="border-b border-border pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Client connection &amp; setup guides</CardTitle>
              <CardDescription className="mt-1">
                Connect Claude Desktop, MCP Inspector, or any Streamable HTTP MCP client directly
                to your FastAPI server.
              </CardDescription>
            </div>
            {lastIssuedRawMcpToken && (
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={embedRealTokenInSnippet}
                  onChange={(e) => setEmbedRealTokenInSnippet(e.target.checked)}
                  className="rounded-sm border-border-strong text-primary focus:ring-primary"
                />
                Include newly generated token in snippets
              </label>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-5 space-y-5">
          <Tabs defaultValue="claude-desktop">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <TabsList>
                <TabsTrigger value="claude-desktop">Claude Desktop</TabsTrigger>
                <TabsTrigger value="generic-client">Other MCP-Compatible Clients</TabsTrigger>
              </TabsList>

              <div className="inline-flex items-center gap-1.5 rounded-sm border border-border bg-surface-recessed/70 px-2.5 py-1 text-[11px] text-muted-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-[#1B6B46]" />
                Last MCP token use:{' '}
                <strong className="text-foreground">
                  {mcpConfig.tokenLastUsedAt
                    ? new Date(mcpConfig.tokenLastUsedAt).toLocaleString()
                    : 'Ready for first client call'}
                </strong>
              </div>
            </div>

            <TabsContent value="claude-desktop" className="space-y-4">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="lg:col-span-5 space-y-3">
                  <h4 className="text-xs font-semibold text-foreground">Connect Claude Desktop</h4>
                  <ol className="space-y-2.5 text-xs text-muted-foreground list-decimal pl-4 leading-relaxed">
                    <li>
                      Click <strong className="text-foreground">Generate API Token</strong> above and copy your newly issued
                      Bearer token.
                    </li>
                    <li>
                      Open Claude Desktop →{' '}
                      <strong className="text-foreground">Settings → Developer → Edit Config</strong>.
                    </li>
                    <li>
                      Paste the <code className="font-mono text-[11px] text-foreground">salespilot</code> config
                      into <code className="font-mono text-[11px] text-foreground">claude_desktop_config.json</code>{' '}
                      and restart Claude Desktop.
                    </li>
                    <li>
                      Verify all 4 tools appear in Claude&apos;s tool picker. Any call to{' '}
                      <code className="font-mono text-[11px] text-foreground">log_call_note</code> stages a pending
                      confirmation for review in this console.
                    </li>
                  </ol>
                </div>

                <div className="lg:col-span-7">
                  <CodeBlock
                    title="claude_desktop_config.json"
                    language="JSON"
                    code={claudeDesktopConfig}
                  />
                </div>
              </div>
            </TabsContent>

            <TabsContent value="generic-client" className="space-y-4">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="lg:col-span-5 space-y-3">
                  <h4 className="text-xs font-semibold text-foreground">
                    Generic MCP-compatible clients
                  </h4>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Any MCP client supporting{' '}
                    <strong className="text-foreground">Streamable HTTP (2025-03-26)</strong> can
                    call <code className="font-mono text-foreground">/mcp</code> directly with JSON-RPC 2.0
                    envelopes and Bearer auth.
                  </p>
                  <div className="rounded-sm border border-border bg-surface-recessed/70 p-3 space-y-2 text-[11px] text-muted-foreground">
                    <p className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                      <Terminal className="h-3.5 w-3.5 text-muted-foreground" />
                      Required HTTP headers
                    </p>
                    <p className="font-mono text-[11px] text-foreground/85">
                      Authorization: Bearer &lt;token&gt;
                      <br />
                      Content-Type: application/json
                      <br />
                      Accept: application/json, text/event-stream
                    </p>
                  </div>
                </div>

                <div className="lg:col-span-7 space-y-3">
                  <CodeBlock
                    title="mcp-client-config.json"
                    language="JSON"
                    code={genericClientConfig}
                  />
                  <CodeBlock
                    title="Live discovery check (tools/list)"
                    language="cURL"
                    code={curlCheckSnippet}
                  />
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Warning Modal before Regenerating API Token */}
      <Dialog open={regenModalOpen} onOpenChange={setRegenModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-sm border border-[#E8CBA0] bg-[#FCF3E3] text-[#8A4F0F]">
                <AlertTriangle className="h-4 w-4" />
              </div>
              <div>
                <DialogTitle>Regenerate MCP API token?</DialogTitle>
                <DialogDescription className="text-xs mt-0.5">
                  This immediately revokes all existing active MCP tokens in PostgreSQL.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="rounded-sm border border-[#E8CBA0] bg-[#FCF3E3]/70 p-3 text-xs text-[#6E3E0B] leading-relaxed">
            Any connected <strong>Claude Desktop</strong> or external MCP client using an older
            Bearer token will receive <code className="font-mono">401 Unauthorized</code> until
            updated with the newly generated secret.
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" disabled={tokenBusy} onClick={() => setRegenModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={tokenBusy} onClick={handleConfirmRegenerate}>
              {tokenBusy ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Rotating…
                </>
              ) : (
                'Revoke & Regenerate'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
