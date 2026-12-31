import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  Play,
  ShieldAlert,
  Sparkles,
} from 'lucide-react'
import { useCrm } from '@/context/CrmContext'
import { useToast } from '@/components/ui/toast'
import type { ExtractedActionItem } from '@/types/crm'
import type { McpExecutionResult, McpToolName } from '@/types/mcp'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { FollowUpReviewModal } from '@/components/crm/FollowUpReviewModal'
import { CodeBlock } from './CodeBlock'

interface McpToolTesterProps {
  initialTool?: McpToolName
}

export function McpToolTester({ initialTool = 'search_deals' }: McpToolTesterProps) {
  const {
    deals,
    mcpTools,
    getDealById,
    getContactById,
    executeMcpTool,
    confirmAndSaveNote,
    cancelPendingConfirmation,
  } = useCrm()
  const { toast } = useToast()

  const [selectedTool, setSelectedTool] = useState<McpToolName>(initialTool)
  const [params, setParams] = useState<Record<string, string>>({
    query: '',
    stage: 'all',
    contact: 'Rahul Mehta',
    deal_id: 'DL-1012',
    note_content:
      'Spoke with Rahul Mehta at BrightWave Agency. Pricing is approved; send clean MSA redlines tomorrow and schedule onboarding walkthrough next Tuesday.',
    date_range: 'all',
    status: 'overdue',
  })

  const [executing, setExecuting] = useState(false)
  const [savingNote, setSavingNote] = useState(false)
  const [result, setResult] = useState<McpExecutionResult | null>(null)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [confirmedSavedNoteId, setConfirmedSavedNoteId] = useState<string | null>(null)

  useEffect(() => {
    setSelectedTool(initialTool)
  }, [initialTool])

  const activeToolDef = mcpTools.find((t) => t.name === selectedTool)

  const buildParamsForTool = (tool: McpToolName): Record<string, string> => {
    switch (tool) {
      case 'search_deals':
        return {
          query: params.query ?? '',
          stage: params.stage ?? 'all',
          contact: params.contact ?? '',
        }
      case 'get_pre_call_brief':
        return { deal_id: params.deal_id ?? '' }
      case 'log_call_note':
        return {
          deal_id: params.deal_id ?? '',
          note_content: params.note_content ?? '',
        }
      case 'list_due_followups':
        return {
          date_range: params.date_range ?? 'all',
          status: params.status ?? 'open',
        }
    }
  }

  const handleExecute = async () => {
    setExecuting(true)
    setConfirmedSavedNoteId(null)
    try {
      const toolParams = buildParamsForTool(selectedTool)
      const res = await executeMcpTool(selectedTool, toolParams)
      setResult(res)
    } catch (err) {
      toast({
        title: 'MCP tool call failed',
        description: err instanceof Error ? err.message : 'Unable to reach FastAPI MCP endpoint.',
        variant: 'destructive',
      })
    } finally {
      setExecuting(false)
    }
  }

  const pendingDeal = result?.pendingConfirmation
    ? getDealById(result.pendingConfirmation.dealId)
    : undefined
  const pendingContact = pendingDeal ? getContactById(pendingDeal.primaryContactId) : undefined

  const handleConfirmPendingNote = async (confirmedItems: ExtractedActionItem[]) => {
    if (!result?.pendingConfirmation) return
    setSavingNote(true)
    try {
      const saved = await confirmAndSaveNote({
        dealId: result.pendingConfirmation.dealId,
        content: result.pendingConfirmation.noteContent,
        source: 'mcp_claude',
        confirmationId: result.pendingConfirmation.confirmationId,
        confirmedFollowUps: confirmedItems,
      })
      setReviewOpen(false)
      setConfirmedSavedNoteId(saved.noteId)
      toast({
        title: 'Confirmed MCP note saved to PostgreSQL',
        description: `Saved ${saved.noteId} and ${saved.createdFollowUpCount} follow-up(s) on ${result.pendingConfirmation.agencyName}.`,
        variant: 'success',
      })
    } catch (err) {
      toast({
        title: 'Could not save note',
        description: err instanceof Error ? err.message : 'Failed to persist note.',
        variant: 'destructive',
      })
    } finally {
      setSavingNote(false)
    }
  }

  const handleCancelPending = () => {
    if (result?.pendingConfirmation?.confirmationId) {
      cancelPendingConfirmation(result.pendingConfirmation.confirmationId).catch(() => {})
    }
    setReviewOpen(false)
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left: Request Builder */}
      <Card className="lg:col-span-5">
        <CardHeader className="border-b border-border pb-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle>Live MCP tool tester</CardTitle>
              <CardDescription className="mt-1">
                Execute real FastAPI MCP tool calls against PostgreSQL + pgvector + Cerebras AI.
              </CardDescription>
            </div>
            <Badge variant="success" className="text-[10px]">
              Live backend
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="p-5 space-y-4">
          <div className="space-y-1.5">
            <Label>Select MCP tool</Label>
            <Select
              value={selectedTool}
              onValueChange={(v) => {
                setSelectedTool(v as McpToolName)
                setResult(null)
                setConfirmedSavedNoteId(null)
              }}
            >
              <SelectTrigger className="font-mono text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {mcpTools.map((t) => (
                  <SelectItem key={t.name} value={t.name} className="font-mono text-xs">
                    {t.name} ({t.classification})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {activeToolDef && (
              <p className="text-[11px] text-slate-500 leading-relaxed pt-0.5">
                {activeToolDef.description}
              </p>
            )}
          </div>

          {selectedTool === 'search_deals' && (
            <div className="space-y-3 border-t border-border pt-4">
              <div className="flex flex-wrap gap-1.5">
                <span className="text-[11px] text-slate-400 self-center mr-1">Presets:</span>
                <button
                  type="button"
                  onClick={() =>
                    setParams((p) => ({ ...p, query: '', stage: 'all', contact: 'Rahul Mehta' }))
                  }
                  className="rounded-sm border border-border bg-surface-recessed px-2 py-0.5 text-[11px] text-foreground/85 hover:border-primary/50 hover:text-primary"
                >
                  Duplicate name: Rahul Mehta
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setParams((p) => ({
                      ...p,
                      query: 'legal security MSA redlines',
                      stage: 'all',
                      contact: '',
                    }))
                  }
                  className="rounded-sm border border-border bg-surface-recessed px-2 py-0.5 text-[11px] text-foreground/85 hover:border-primary/50 hover:text-primary"
                >
                  Semantic: legal / MSA
                </button>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="p-query">Search query (optional, hybrid pgvector)</Label>
                <Input
                  id="p-query"
                  value={params.query}
                  onChange={(e) => setParams((p) => ({ ...p, query: e.target.value }))}
                  placeholder="e.g. BrightWave, security addendum, DL-1012"
                  className="text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Stage (optional)</Label>
                <Select
                  value={params.stage}
                  onValueChange={(v) => setParams((p) => ({ ...p, stage: v }))}
                >
                  <SelectTrigger className="text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Any stage</SelectItem>
                    <SelectItem value="lead">Lead</SelectItem>
                    <SelectItem value="qualified">Qualified</SelectItem>
                    <SelectItem value="proposal">Proposal</SelectItem>
                    <SelectItem value="negotiation">Negotiation</SelectItem>
                    <SelectItem value="won">Won</SelectItem>
                    <SelectItem value="lost">Lost</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="p-contact">Contact (optional)</Label>
                <Input
                  id="p-contact"
                  value={params.contact}
                  onChange={(e) => setParams((p) => ({ ...p, contact: e.target.value }))}
                  placeholder="e.g. Rahul Mehta"
                  className="text-xs"
                />
              </div>
            </div>
          )}

          {selectedTool === 'get_pre_call_brief' && (
            <div className="space-y-3 border-t border-border pt-4">
              <div className="space-y-1.5">
                <Label>Select deal (populates deal_id)</Label>
                <Select
                  value={deals.some((d) => d.id === params.deal_id) ? params.deal_id : ''}
                  onValueChange={(v) => setParams((p) => ({ ...p, deal_id: v }))}
                >
                  <SelectTrigger className="text-xs">
                    <SelectValue placeholder="Choose a deal..." />
                  </SelectTrigger>
                  <SelectContent>
                    {deals.map((d) => (
                      <SelectItem key={d.id} value={d.id} className="text-xs">
                        {d.id} — {d.agencyName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-deal-id">deal_id (required)</Label>
                <Input
                  id="p-deal-id"
                  value={params.deal_id}
                  onChange={(e) => setParams((p) => ({ ...p, deal_id: e.target.value }))}
                  placeholder="DL-1012"
                  className="font-mono text-xs"
                />
              </div>
            </div>
          )}

          {selectedTool === 'log_call_note' && (
            <div className="space-y-3 border-t border-border pt-4">
              <div className="space-y-1.5">
                <Label>Target deal (deal_id)</Label>
                <Select
                  value={deals.some((d) => d.id === params.deal_id) ? params.deal_id : 'DL-1012'}
                  onValueChange={(v) => setParams((p) => ({ ...p, deal_id: v }))}
                >
                  <SelectTrigger className="text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {deals.map((d) => (
                      <SelectItem key={d.id} value={d.id} className="text-xs">
                        {d.id} — {d.agencyName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="p-note">note_content (required)</Label>
                <Textarea
                  id="p-note"
                  value={params.note_content}
                  onChange={(e) => setParams((p) => ({ ...p, note_content: e.target.value }))}
                  className="min-h-[104px] text-xs leading-relaxed"
                  placeholder="Enter plain-English call notes..."
                />
              </div>
              <p className="text-[11px] text-[#6E3E0B] bg-[#FCF3E3]/70 border border-[#E8CBA0] rounded-sm px-2.5 py-2">
                Write guardrail: Executing <code className="font-mono">log_call_note</code> calls
                Cerebras AI, stages extracted follow-ups in PostgreSQL, and returns{' '}
                <code className="font-mono">persisted: false</code> until confirmed.
              </p>
            </div>
          )}

          {selectedTool === 'list_due_followups' && (
            <div className="space-y-3 border-t border-border pt-4">
              <div className="space-y-1.5">
                <Label>Date range</Label>
                <Select
                  value={params.date_range}
                  onValueChange={(v) => setParams((p) => ({ ...p, date_range: v }))}
                >
                  <SelectTrigger className="text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All dates</SelectItem>
                    <SelectItem value="overdue">Overdue only</SelectItem>
                    <SelectItem value="today">Today</SelectItem>
                    <SelectItem value="next_7_days">Next 7 days</SelectItem>
                    <SelectItem value="next_14_days">Next 14 days</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select
                  value={params.status}
                  onValueChange={(v) => setParams((p) => ({ ...p, status: v }))}
                >
                  <SelectTrigger className="text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="open">All open</SelectItem>
                    <SelectItem value="overdue">Overdue</SelectItem>
                    <SelectItem value="due_today">Due today</SelectItem>
                    <SelectItem value="upcoming">Upcoming</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          <Button type="button" className="w-full" disabled={executing} onClick={handleExecute}>
            {executing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Executing MCP tool…
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                Execute live MCP request
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Right: Execution Output */}
      <Card className="lg:col-span-7 flex flex-col">
        <CardHeader className="border-b border-border pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Live response inspector</CardTitle>
              <CardDescription className="mt-1">
                JSON-RPC 2.0 request envelope, server latency, and structured tool output.
              </CardDescription>
            </div>

            {result && (
              <div className="flex items-center gap-2">
                {result.status === 'success' && (
                  <Badge variant="success">
                    <CheckCircle2 className="h-3 w-3" />
                    Success
                  </Badge>
                )}
                {result.status === 'confirmation_required' && (
                  <Badge variant="warning">
                    <ShieldAlert className="h-3 w-3" />
                    Confirmation Required
                  </Badge>
                )}
                {result.status === 'error' && (
                  <Badge variant="destructive">
                    <AlertCircle className="h-3 w-3" />
                    Error
                  </Badge>
                )}
                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500">
                  <Clock className="h-3 w-3" />
                  {result.latencyMs}ms
                </span>
              </div>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-5 flex-1 space-y-4">
          {!result ? (
            <div className="flex h-64 flex-col items-center justify-center rounded-sm border border-dashed border-border-strong bg-background/60 px-6 text-center">
              <Sparkles className="h-6 w-6 text-muted-foreground/50 mb-2" />
              <p className="font-display text-base text-foreground">
                Select a tool and run a live request
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground max-w-sm">
                Responses execute directly on the FastAPI MCP server against PostgreSQL, pgvector,
                and Cerebras AI.
              </p>
            </div>
          ) : (
            <>
              {result.status === 'confirmation_required' && result.pendingConfirmation && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-[#E8CBA0] border-l-[3px] border-l-[#B46914] bg-[#FCF3E3]/65 px-4 py-3 text-xs">
                  <div className="space-y-0.5">
                    <p className="font-semibold text-[#6E3E0B]">
                      {confirmedSavedNoteId
                        ? `Confirmed and persisted (${confirmedSavedNoteId})`
                        : `Staged confirmation ${result.pendingConfirmation.confirmationId} — not yet persisted`}
                    </p>
                    <p className="text-[#8A4F0F]">
                      {confirmedSavedNoteId
                        ? `Note and follow-ups were written to ${result.pendingConfirmation.agencyName}.`
                        : `Extracted ${result.pendingConfirmation.extractedItems.length} follow-up(s) for ${result.pendingConfirmation.agencyName}.`}
                    </p>
                  </div>
                  {confirmedSavedNoteId ? (
                    <Link
                      to={`/deals/${result.pendingConfirmation.dealId}`}
                      className="text-xs font-semibold text-primary hover:underline"
                    >
                      View in deal dossier →
                    </Link>
                  ) : (
                    <Button size="sm" onClick={() => setReviewOpen(true)}>
                      Review &amp; Confirm
                    </Button>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Request payload ({result.tool})
                </p>
                <CodeBlock
                  title="tools/call request"
                  language="JSON"
                  maxHeightClass="max-h-40"
                  code={JSON.stringify(
                    {
                      jsonrpc: '2.0',
                      method: 'tools/call',
                      params: {
                        name: result.tool,
                        arguments: result.requestParams,
                      },
                    },
                    null,
                    2
                  )}
                />
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Live JSON response
                </p>
                <CodeBlock
                  title="tools/call response"
                  language="JSON"
                  maxHeightClass="max-h-96"
                  code={JSON.stringify(result.response, null, 2)}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {result?.pendingConfirmation && (
        <FollowUpReviewModal
          open={reviewOpen}
          agencyName={result.pendingConfirmation.agencyName}
          dealId={result.pendingConfirmation.dealId}
          primaryContactName={pendingContact?.name ?? 'Primary Contact'}
          defaultOwner={pendingDeal?.owner ?? 'Ananya Menon'}
          noteContent={result.pendingConfirmation.noteContent}
          initialItems={result.pendingConfirmation.extractedItems}
          extractionMode={result.pendingConfirmation.extractionMode}
          saving={savingNote}
          source="mcp_claude"
          onConfirm={handleConfirmPendingNote}
          onCancel={handleCancelPending}
        />
      )}
    </div>
  )
}
