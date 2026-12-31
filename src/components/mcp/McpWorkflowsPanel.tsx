import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Bot,
  Calendar,
  CheckCircle2,
  Edit3,
  Inbox,
  Loader2,
  Play,
  RotateCcw,
  ShieldCheck,
  User,
  XCircle,
} from 'lucide-react'
import { useCrm } from '@/context/CrmContext'
import { useToast } from '@/components/ui/toast'
import { STAGE_LABELS, isClosedStage, type ExtractedActionItem } from '@/types/crm'
import type { PendingConfirmation } from '@/types/mcp'
import { cn, formatCurrency, formatDate } from '@/lib/utils'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { StageBadge } from '@/components/crm/StageBadge'
import { FollowUpReviewModal } from '@/components/crm/FollowUpReviewModal'
import { WonLostConfirmDialog } from '@/components/crm/WonLostConfirmDialog'

type Workflow1Phase = 'idle' | 'running' | 'awaiting_confirmation' | 'confirmed' | 'cancelled'
type Workflow2Phase = 'idle' | 'awaiting_confirmation' | 'confirmed' | 'cancelled'

export function McpWorkflowsPanel() {
  const {
    deals,
    pendingConfirmations,
    getDealById,
    getContactById,
    executeMcpTool,
    confirmAndSaveNote,
    cancelPendingConfirmation,
    moveDealStage,
    refreshMcpLive,
  } = useCrm()
  const { toast } = useToast()

  // ---------------- Live Pending Queue Review ----------------
  const [activePending, setActivePending] = useState<PendingConfirmation | null>(null)
  const [savingQueueItem, setSavingQueueItem] = useState(false)

  // ---------------- Workflow 1: Log Call Note via MCP ----------------
  const [wf1DealId, setWf1DealId] = useState('DL-1012')
  const [wf1Note, setWf1Note] = useState(
    'Just finished a proposal review call with Rahul Mehta at BrightWave Agency. They approved the 18-seat pricing tier and asked us to send the redlined MSA tomorrow and schedule a technical MCP onboarding check-in next Wednesday.'
  )
  const [wf1Phase, setWf1Phase] = useState<Workflow1Phase>('idle')
  const [wf1ConfirmationId, setWf1ConfirmationId] = useState<string | null>(null)
  const [wf1Mode, setWf1Mode] = useState<'groq' | 'fallback'>('groq')
  const [wf1Extracted, setWf1Extracted] = useState<ExtractedActionItem[]>([])
  const [wf1ReviewOpen, setWf1ReviewOpen] = useState(false)
  const [wf1Saving, setWf1Saving] = useState(false)
  const [wf1SavedInfo, setWf1SavedInfo] = useState<{ noteId: string; count: number } | null>(null)

  const wf1Deal = getDealById(wf1DealId) ?? deals[0]
  const wf1Contact = wf1Deal ? getContactById(wf1Deal.primaryContactId) : undefined

  const runWorkflow1 = async () => {
    if (!wf1Deal || !wf1Note.trim()) return
    setWf1Phase('running')
    setWf1SavedInfo(null)
    try {
      const res = await executeMcpTool('log_call_note', {
        deal_id: wf1Deal.id,
        note_content: wf1Note,
      })
      if (res.status === 'confirmation_required' && res.pendingConfirmation) {
        setWf1ConfirmationId(res.pendingConfirmation.confirmationId)
        setWf1Mode(res.pendingConfirmation.extractionMode)
        setWf1Extracted(res.pendingConfirmation.extractedItems)
        setWf1Phase('awaiting_confirmation')
      } else {
        setWf1Phase('idle')
        toast({
          title: 'MCP call returned error',
          description: JSON.stringify(res.response),
          variant: 'destructive',
        })
      }
    } catch (err) {
      setWf1Phase('idle')
      toast({
        title: 'Failed to call log_call_note',
        description: err instanceof Error ? err.message : 'Unable to reach FastAPI server.',
        variant: 'destructive',
      })
    }
  }

  const handleConfirmWf1 = async (confirmedItems: ExtractedActionItem[]) => {
    if (!wf1Deal) return
    setWf1Saving(true)
    try {
      const saved = await confirmAndSaveNote({
        dealId: wf1Deal.id,
        content: wf1Note,
        source: 'mcp_claude',
        confirmationId: wf1ConfirmationId ?? undefined,
        confirmedFollowUps: confirmedItems,
      })
      setWf1SavedInfo({ noteId: saved.noteId, count: saved.createdFollowUpCount })
      setWf1ReviewOpen(false)
      setWf1Phase('confirmed')
      toast({
        title: 'Confirmed MCP call note saved',
        description: `Persisted ${saved.noteId} and ${saved.createdFollowUpCount} follow-up(s) to ${wf1Deal.agencyName}.`,
        variant: 'success',
      })
    } catch (err) {
      toast({
        title: 'Could not save note',
        description: err instanceof Error ? err.message : 'Save failed.',
        variant: 'destructive',
      })
    } finally {
      setWf1Saving(false)
    }
  }

  const handleCancelWf1 = async () => {
    if (wf1ConfirmationId) {
      cancelPendingConfirmation(wf1ConfirmationId).catch(() => {})
    }
    setWf1ReviewOpen(false)
    setWf1Phase('cancelled')
    toast({
      title: 'Call note cancelled',
      description: 'Staged confirmation cancelled; zero records written to PostgreSQL.',
    })
  }

  // ---------------- Workflow 2: Move Deal to Won or Lost via MCP ----------------
  const openDeals = useMemo(() => deals.filter((d) => !isClosedStage(d.stage)), [deals])
  const [wf2DealId, setWf2DealId] = useState(
    openDeals.find((d) => d.id === 'DL-1017')?.id ?? openDeals[0]?.id ?? deals[0]?.id ?? ''
  )
  const [wf2ProposedStage, setWf2ProposedStage] = useState<'won' | 'lost'>('won')
  const [wf2Phase, setWf2Phase] = useState<Workflow2Phase>('idle')
  const [wf2ModalOpen, setWf2ModalOpen] = useState(false)
  const [wf2AppliedOutcome, setWf2AppliedOutcome] = useState<'won' | 'lost' | null>(null)

  const wf2Deal = getDealById(wf2DealId) ?? deals[0]
  const wf2Contact = wf2Deal ? getContactById(wf2Deal.primaryContactId) : undefined

  const handleConfirmWf2 = async (finalStage: 'won' | 'lost', reason: string) => {
    if (!wf2Deal) return
    try {
      await moveDealStage(wf2Deal.id, finalStage, reason, true)
      setWf2ModalOpen(false)
      setWf2AppliedOutcome(finalStage)
      setWf2Phase('confirmed')
      toast({
        title: `Confirmed: ${wf2Deal.agencyName} marked ${STAGE_LABELS[finalStage]}`,
        description: `Deal ${wf2Deal.id} updated in PostgreSQL.`,
        variant: finalStage === 'won' ? 'success' : 'default',
      })
    } catch (err) {
      toast({
        title: 'Stage transition failed',
        description: err instanceof Error ? err.message : 'Unable to update deal stage.',
        variant: 'destructive',
      })
    }
  }

  const handleCancelWf2 = () => {
    setWf2ModalOpen(false)
    setWf2Phase('cancelled')
    toast({
      title: 'Stage change cancelled',
      description: `${wf2Deal?.agencyName ?? 'Deal'} remains in ${wf2Deal ? STAGE_LABELS[wf2Deal.stage] : 'current stage'}.`,
    })
  }

  const activePendingDeal = activePending ? getDealById(activePending.dealId) : undefined
  const activePendingContact = activePendingDeal
    ? getContactById(activePendingDeal.primaryContactId)
    : undefined

  return (
    <div className="space-y-6">
      {/* Live Staged Confirmations Inbox (from Claude Desktop or MCP Tool Tester) */}
      <Card>
        <CardHeader className="border-b border-border pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Inbox className="h-4 w-4 text-primary" />
                Pending MCP Confirmation Queue ({pendingConfirmations.length})
              </CardTitle>
              <CardDescription className="mt-1">
                Every <code className="font-mono text-[11px]">log_call_note</code> call from Claude
                Desktop or external MCP clients lands here with{' '}
                <code className="font-mono text-[11px]">persisted: false</code> until reviewed.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                onClick={() => refreshMcpLive()}
              >
                <RotateCcw className="h-3 w-3" />
                Refresh queue
              </Button>
              <Badge variant="outline" className="text-[11px]">
                Server-enforced guardrail
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-4">
          {pendingConfirmations.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">
              No pending AI/MCP writes waiting for review.
            </p>
          ) : (
            <div className="space-y-2.5">
              {pendingConfirmations.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-2 rounded-sm border border-[#E8CBA0] border-l-[3px] border-l-[#B46914] bg-[#FCF3E3]/65 p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">
                        {item.agencyName || item.dealId}
                      </span>
                      <code className="rounded-sm border border-[#E8CBA0] bg-card px-1.5 py-0 font-mono text-[10.5px] font-semibold text-[#6E3E0B]">
                        {item.id}
                      </code>
                      <span className="font-mono text-[11px] text-muted-foreground">{item.dealId}</span>
                      <Badge variant="warning" className="text-[10px]">
                        {item.extractionMode === 'groq' ? 'Groq AI' : 'Fallback'}
                      </Badge>
                      <span className="text-[11px] text-muted-foreground">by {item.createdBy}</span>
                    </div>
                    <p className="text-foreground/80 line-clamp-2">
                      {item.payload.noteContent || 'Staged MCP payload'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button size="sm" onClick={() => setActivePending(item)}>
                      Review &amp; Confirm
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        await cancelPendingConfirmation(item.id)
                        toast({
                          title: 'Confirmation dismissed',
                          description: `Discarded ${item.id}; nothing written to CRM.`,
                        })
                      }}
                    >
                      Dismiss
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex items-start gap-2.5 rounded-sm border border-primary/25 border-l-[3px] border-l-primary bg-accent/55 px-4 py-3 text-xs text-foreground/90">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <div>
          <p className="font-semibold text-foreground">
            Interactive end-to-end human-in-the-loop verification
          </p>
          <p className="mt-0.5 leading-relaxed text-muted-foreground">
            Exercise both live write guardrails directly against PostgreSQL and Groq AI.
            Confirming commits changes across Pipeline, Deal Dossier, and Follow-ups; cancelling
            writes nothing.
          </p>
        </div>
      </div>

      {/* ================= WORKFLOW 1 ================= */}
      <Card>
        <CardHeader className="border-b border-border pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-sm bg-accent border border-primary/25 font-mono text-[11px] font-semibold text-primary">
                  1
                </span>
                Workflow 1: Logging a call note through MCP + Groq AI
              </CardTitle>
              <CardDescription className="mt-1">
                Calls live <code className="font-mono text-[11px]">log_call_note</code>, extracts
                structured follow-ups &amp; dates, and stages them until explicitly confirmed.
              </CardDescription>
            </div>
            {wf1Phase !== 'idle' && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs"
                onClick={() => {
                  setWf1Phase('idle')
                  setWf1Extracted([])
                  setWf1SavedInfo(null)
                  setWf1ConfirmationId(null)
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset flow
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-5 space-y-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-3">
              <div className="space-y-1.5">
                <Label>Deal context (unique deal_id)</Label>
                <Select
                  value={wf1DealId}
                  onValueChange={(v) => {
                    setWf1DealId(v)
                    const nextDeal = getDealById(v)
                    const nextContact = nextDeal
                      ? getContactById(nextDeal.primaryContactId)
                      : undefined
                    if (nextDeal) {
                      setWf1Note(
                        `Just finished a call with ${nextContact?.name ?? 'the team'} at ${nextDeal.agencyName}. They aligned on scope; send updated proposal terms tomorrow and follow up next Tuesday on contract dates.`
                      )
                    }
                    setWf1Phase('idle')
                    setWf1SavedInfo(null)
                  }}
                >
                  <SelectTrigger className="text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {deals.slice(0, 20).map((d) => {
                      const c = getContactById(d.primaryContactId)
                      return (
                        <SelectItem key={d.id} value={d.id} className="text-xs">
                          {d.agencyName} ({d.id}) — {c?.name}
                        </SelectItem>
                      )
                    })}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="wf1-note">Plain-English prompt to Claude</Label>
                <Textarea
                  id="wf1-note"
                  value={wf1Note}
                  onChange={(e) => setWf1Note(e.target.value)}
                  className="min-h-[108px] text-xs leading-relaxed"
                />
              </div>

              <Button
                type="button"
                size="sm"
                className="w-full"
                disabled={wf1Phase === 'running' || !wf1Note.trim()}
                onClick={runWorkflow1}
              >
                {wf1Phase === 'running' ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Calling live log_call_note…
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    Run live MCP log_call_note
                  </>
                )}
              </Button>
            </div>

            <div className="lg:col-span-7 rounded-sm border border-border bg-surface-recessed/55 p-4 space-y-3.5">
              <div className="flex items-center justify-between border-b border-border pb-2.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <Bot className="h-4 w-4 text-primary" />
                  MCP Write Confirmation Gate
                </span>
                <Badge variant="outline" className="text-[10px] bg-card">
                  {wf1Phase === 'idle' && 'Ready'}
                  {wf1Phase === 'running' && 'Extracting…'}
                  {wf1Phase === 'awaiting_confirmation' && 'Awaiting user confirmation'}
                  {wf1Phase === 'confirmed' && 'Persisted to PostgreSQL'}
                  {wf1Phase === 'cancelled' && 'Cancelled — not saved'}
                </Badge>
              </div>

              {wf1Phase === 'idle' && (
                <div className="py-8 text-center text-xs text-muted-foreground">
                  Click <strong className="text-foreground">Run live MCP log_call_note</strong> to extract structured follow-ups
                  via the FastAPI backend and stage them for confirmation.
                </div>
              )}

              {wf1Phase !== 'idle' && (
                <div className="space-y-3 text-xs">
                  <div className="rounded-sm border border-rail-border bg-rail px-3 py-2 font-mono text-[11px] text-rail-foreground">
                    <span className="text-[#8AC4A6]">tool_use</span> log_call_note(deal_id=&quot;
                    {wf1Deal?.id}&quot;) →{' '}
                    <span className="text-[#E9B973]">
                      status: confirmation_required (persisted: false)
                    </span>
                  </div>

                  {wf1Phase === 'awaiting_confirmation' && (
                    <div className="rounded-sm border border-[#E8CBA0] bg-card p-3.5 space-y-3">
                      <p className="font-semibold text-foreground">
                        Review extracted follow-ups for {wf1Deal?.agencyName} ({wf1Deal?.id}):
                      </p>
                      <div className="space-y-2">
                        {wf1Extracted.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-sm border border-border bg-surface-recessed/55 px-3 py-2 space-y-1"
                          >
                            <p className="font-medium text-foreground">{item.description}</p>
                            <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="h-3 w-3" />
                                Due {formatDate(item.dueDate)}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <User className="h-3 w-3" />
                                {item.contactName} · Owner: {item.assignee}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Button
                          size="sm"
                          disabled={wf1Saving}
                          onClick={() => handleConfirmWf1(wf1Extracted)}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Confirm and Save
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setWf1ReviewOpen(true)}>
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit fields in modal
                        </Button>
                        <Button size="sm" variant="ghost" onClick={handleCancelWf1}>
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}

                  {wf1Phase === 'confirmed' && wf1SavedInfo && (
                    <div className="rounded-sm border border-[#B5D6C0] bg-[#E3F1E8]/80 p-3 text-[#154A2C] space-y-2">
                      <p className="font-semibold inline-flex items-center gap-1.5">
                        <CheckCircle2 className="h-4 w-4 text-[#1B6B46]" />
                        Confirmed and persisted to PostgreSQL ({wf1SavedInfo.noteId})
                      </p>
                      <div className="flex items-center gap-4 text-xs font-medium">
                        <Link
                          to={`/deals/${wf1Deal?.id}`}
                          className="text-primary hover:underline"
                        >
                          Open deal timeline →
                        </Link>
                        <Link to="/follow-ups" className="text-primary hover:underline">
                          View in Follow-ups →
                        </Link>
                      </div>
                    </div>
                  )}

                  {wf1Phase === 'cancelled' && (
                    <div className="rounded-sm border border-border bg-card p-3 text-muted-foreground flex items-center gap-2">
                      <XCircle className="h-4 w-4 text-muted-foreground shrink-0" />
                      <span>Cancelled by user. Zero records were written to PostgreSQL.</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ================= WORKFLOW 2 ================= */}
      <Card>
        <CardHeader className="border-b border-border pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-sm bg-accent border border-primary/25 font-mono text-[11px] font-semibold text-primary">
                  2
                </span>
                Workflow 2: Moving a deal to Won or Lost with server guardrail
              </CardTitle>
              <CardDescription className="mt-1">
                FastAPI rejects unconfirmed Won/Lost updates with HTTP 409 Conflict until confirmed
                with unique <code className="font-mono text-[11px]">deal_id</code>.
              </CardDescription>
            </div>
            {wf2Phase !== 'idle' && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs"
                onClick={() => {
                  setWf2Phase('idle')
                  setWf2AppliedOutcome(null)
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset flow
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-3.5">
              <div className="space-y-1.5">
                <Label>Select deal by unique ID</Label>
                <Select
                  value={wf2DealId}
                  onValueChange={(v) => {
                    setWf2DealId(v)
                    setWf2Phase('idle')
                    setWf2AppliedOutcome(null)
                  }}
                >
                  <SelectTrigger className="text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {deals.map((d) => {
                      const c = getContactById(d.primaryContactId)
                      return (
                        <SelectItem key={d.id} value={d.id} className="text-xs">
                          {d.id} — {d.agencyName} ({STAGE_LABELS[d.stage]} · {c?.name})
                        </SelectItem>
                      )
                    })}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Proposed closed stage</Label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setWf2ProposedStage('won')}
                    className={cn(
                      'rounded-sm border px-3 py-2 text-xs font-semibold transition-colors',
                      wf2ProposedStage === 'won'
                        ? 'border-[#B5D6C0] bg-[#E3F1E8] text-[#154A2C]'
                        : 'border-border bg-card text-muted-foreground hover:bg-surface-hover hover:text-foreground'
                    )}
                  >
                    Mark as Won
                  </button>
                  <button
                    type="button"
                    onClick={() => setWf2ProposedStage('lost')}
                    className={cn(
                      'rounded-sm border px-3 py-2 text-xs font-semibold transition-colors',
                      wf2ProposedStage === 'lost'
                        ? 'border-[#E8B8B0] bg-[#FBE9E6] text-[#9A2E1E]'
                        : 'border-border bg-card text-muted-foreground hover:bg-surface-hover hover:text-foreground'
                    )}
                  >
                    Mark as Lost
                  </button>
                </div>
              </div>

              <Button
                type="button"
                size="sm"
                className="w-full"
                disabled={!wf2Deal}
                onClick={() => {
                  setWf2Phase('awaiting_confirmation')
                  setWf2ModalOpen(true)
                }}
              >
                <Play className="h-3.5 w-3.5" />
                Request stage change
              </Button>
            </div>

            <div className="lg:col-span-7 rounded-sm border border-border bg-surface-recessed/55 p-4 space-y-3.5 text-xs">
              <div className="flex items-center justify-between border-b border-border pb-2.5">
                <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                  <Bot className="h-4 w-4 text-primary" />
                  Stage Transition Guardrail
                </span>
                <Badge variant="outline" className="text-[10px] bg-card font-mono">
                  {wf2Deal?.id}
                </Badge>
              </div>

              {wf2Deal && (
                <div className="rounded-sm border border-border bg-card p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-foreground">{wf2Deal.agencyName}</p>
                      <p className="text-[11px] text-muted-foreground">
                        Unique ID <code className="font-mono text-foreground">{wf2Deal.id}</code> ·{' '}
                        Contact: {wf2Contact?.name} · {formatCurrency(wf2Deal.value)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StageBadge stage={wf2Deal.stage} />
                      <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                      <StageBadge stage={wf2ProposedStage} />
                    </div>
                  </div>
                </div>
              )}

              {wf2Phase === 'confirmed' && wf2AppliedOutcome && (
                <div className="rounded-sm border border-[#B5D6C0] bg-[#E3F1E8]/80 p-3 text-[#154A2C] space-y-1.5">
                  <p className="font-semibold inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-[#1B6B46]" />
                    Confirmed: {wf2Deal?.agencyName} moved to {STAGE_LABELS[wf2AppliedOutcome]}
                  </p>
                  <Link to="/pipeline" className="text-xs font-medium text-primary hover:underline">
                    View in Pipeline board →
                  </Link>
                </div>
              )}

              {wf2Phase === 'cancelled' && (
                <div className="rounded-sm border border-border bg-card p-3 text-muted-foreground flex items-center gap-2">
                  <XCircle className="h-4 w-4 text-muted-foreground shrink-0" />
                  <span>
                    Cancelled by user. <strong className="text-foreground">{wf2Deal?.agencyName}</strong> remains in{' '}
                    <strong className="text-foreground">{wf2Deal ? STAGE_LABELS[wf2Deal.stage] : ''}</strong>.
                  </span>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Modals */}
      {wf1Deal && (
        <FollowUpReviewModal
          open={wf1ReviewOpen}
          agencyName={wf1Deal.agencyName}
          dealId={wf1Deal.id}
          primaryContactName={wf1Contact?.name ?? 'Primary Contact'}
          defaultOwner={wf1Deal.owner}
          noteContent={wf1Note}
          initialItems={wf1Extracted}
          extractionMode={wf1Mode}
          saving={wf1Saving}
          source="mcp_claude"
          onConfirm={handleConfirmWf1}
          onCancel={() => setWf1ReviewOpen(false)}
        />
      )}

      {activePending && (
        <FollowUpReviewModal
          open={Boolean(activePending)}
          agencyName={activePending.agencyName || activePending.dealId}
          dealId={activePending.dealId}
          primaryContactName={activePendingContact?.name ?? 'Primary Contact'}
          defaultOwner={activePendingDeal?.owner ?? 'Ananya Menon'}
          noteContent={activePending.payload.noteContent ?? ''}
          initialItems={activePending.payload.extractedItems ?? []}
          extractionMode={activePending.extractionMode === 'groq' ? 'groq' : 'fallback'}
          saving={savingQueueItem}
          source="mcp_claude"
          onConfirm={async (confirmedItems) => {
            setSavingQueueItem(true)
            try {
              const saved = await confirmAndSaveNote({
                dealId: activePending.dealId,
                content: activePending.payload.noteContent ?? '',
                source: 'mcp_claude',
                confirmationId: activePending.id,
                confirmedFollowUps: confirmedItems,
              })
              setActivePending(null)
              toast({
                title: 'Queued MCP note confirmed & saved',
                description: `Saved ${saved.noteId} with ${saved.createdFollowUpCount} follow-up(s).`,
                variant: 'success',
              })
            } catch (err) {
              toast({
                title: 'Save failed',
                description: err instanceof Error ? err.message : 'Unable to save note.',
                variant: 'destructive',
              })
            } finally {
              setSavingQueueItem(false)
            }
          }}
          onCancel={() => setActivePending(null)}
        />
      )}

      <WonLostConfirmDialog
        open={wf2ModalOpen}
        deal={wf2Deal ?? null}
        proposedStage={wf2ProposedStage}
        initiatedByMcp={true}
        onConfirm={handleConfirmWf2}
        onCancel={handleCancelWf2}
      />
    </div>
  )
}
