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
        title: field === 'token' ? 'Access token copied' : 'Connector URL copied',
        description:
          field === 'token' ? 'Copied access token to clipboard.' : mcpConfig.endpointUrl,
      })
    } catch {
      // Clipboard blocked in restricted browser contexts
    }
  }

  const handleGenerateToken = async () => {
    setTokenBusy(true)
    try {
      await generateMcpToken()
      setShowRawToken(true)
      toast({
        title: 'Access token created',
        description: 'Copy this secret now — it will only be shown once.',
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
      await regenerateMcpToken()
      setRegenModalOpen(false)
      setShowRawToken(true)
      toast({
        title: 'Access token rotated',
        description: 'Previous tokens were revoked. Update your connected client with the new token.',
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
      : '<YOUR_SALESPILOT_ACCESS_TOKEN>'

  const claudeDesktopConfig = JSON.stringify(
    {
      mcpServers: {
        salespilot: {
          command: 'npx',
          args: [
            '-y',
            'mcp-remote',
            mcpConfig.endpointUrl,
            '--header',
            'Authorization:${AUTH_HEADER}',
          ],
          env: {
            AUTH_HEADER: `Bearer ${tokenForSnippet}`,
          },
        },
      },
    },
    null,
    2
  )

  const displayedTokenValue =
    lastIssuedRawMcpToken && showRawToken ? lastIssuedRawMcpToken : mcpConfig.tokenMasked

  return (
    <div className="space-y-5">
      {/* Connector URL & Access Token */}
      <Card>
        <CardHeader className="border-b border-border pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Connector URL &amp; access tokens</CardTitle>
              <CardDescription className="mt-1">
                Use this endpoint and access token to connect Claude or any MCP-compatible
                assistant to your workspace.
              </CardDescription>
            </div>
            <Badge variant={mcpConfig.status === 'connected' ? 'success' : 'muted'} className="text-[11px]">
              {mcpConfig.status === 'connected' ? 'Active' : 'Paused'}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="p-5 space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="mcp-url" className="ledger-label">
                Server URL
              </Label>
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
              <Label className="ledger-label">Authentication</Label>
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
                    {mcpConfig.tokenLastUsedAt
                      ? ` · Last used ${new Date(mcpConfig.tokenLastUsedAt).toLocaleString()}`
                      : ''}
                  </p>
                </div>
              </div>
              <Badge variant={lastIssuedRawMcpToken ? 'warning' : 'outline'} className="text-[10px]">
                {lastIssuedRawMcpToken ? 'Copy secret now' : `${mcpConfig.activeTokenCount} active`}
              </Badge>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Input
                  readOnly
                  value={displayedTokenValue}
                  className="font-mono text-xs bg-card pr-10"
                  aria-label="MCP access token"
                />
                {lastIssuedRawMcpToken && (
                  <button
                    type="button"
                    onClick={() => setShowRawToken((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-sm p-1 text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                    title={showRawToken ? 'Hide token' : 'Reveal token'}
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
                  Generate token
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
                  Rotate token
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Setup Guide */}
      <Card>
        <CardHeader className="border-b border-border pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Connect Claude</CardTitle>
              <CardDescription className="mt-1">
                Add SalesPilot to Claude using Custom Connectors or Claude Desktop config.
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
                Include generated token in snippet
              </label>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-5">
          <Tabs defaultValue="connector">
            <TabsList>
              <TabsTrigger value="connector">Claude Custom Connector</TabsTrigger>
              <TabsTrigger value="desktop-config">Claude Desktop Config</TabsTrigger>
            </TabsList>

            <TabsContent value="connector" className="pt-4">
              <ol className="space-y-2.5 text-xs text-muted-foreground list-decimal pl-4 leading-relaxed max-w-2xl">
                <li>
                  Click <strong className="text-foreground">Generate token</strong> above and copy
                  your access token.
                </li>
                <li>
                  In Claude, open <strong className="text-foreground">Settings → Connectors → Add custom connector</strong>.
                </li>
                <li>
                  Paste your <strong className="text-foreground">Server URL</strong> (
                  <code className="font-mono text-[11px] text-foreground">{mcpConfig.endpointUrl}</code>
                  ) and supply your Bearer token header.
                </li>
                <li>
                  Ask Claude to search agency deals, prepare pre-call briefs, or draft call notes.
                  Any submitted call note will appear under{' '}
                  <strong className="text-foreground">Pending Approvals</strong> for your review.
                </li>
              </ol>
            </TabsContent>

            <TabsContent value="desktop-config" className="pt-4">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="lg:col-span-5 space-y-2.5">
                  <h4 className="text-xs font-semibold text-foreground">Desktop configuration</h4>
                  <ol className="space-y-2 text-xs text-muted-foreground list-decimal pl-4 leading-relaxed">
                    <li>
                      Open Claude Desktop →{' '}
                      <strong className="text-foreground">Settings → Developer → Edit Config</strong>.
                    </li>
                    <li>
                      Add the <code className="font-mono text-[11px] text-foreground">salespilot</code>{' '}
                      entry shown on the right and paste your access token.
                    </li>
                    <li>Quit and relaunch Claude Desktop to enable SalesPilot tools.</li>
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
          </Tabs>
        </CardContent>
      </Card>

      {/* Rotate Token Confirmation Dialog */}
      <Dialog open={regenModalOpen} onOpenChange={setRegenModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-sm border border-[#E8CBA0] bg-[#FCF3E3] text-[#8A4F0F]">
                <AlertTriangle className="h-4 w-4" />
              </div>
              <div>
                <DialogTitle>Rotate access token?</DialogTitle>
                <DialogDescription className="text-xs mt-0.5">
                  This immediately revokes all existing active tokens for this workspace.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="rounded-sm border border-[#E8CBA0] bg-[#FCF3E3]/70 p-3 text-xs text-[#6E3E0B] leading-relaxed">
            Connected assistants using an older token will lose access until updated with the newly
            generated secret.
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
                'Revoke & Rotate'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
