import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Globe,
  Loader2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Sparkles,
  User,
  Users,
} from 'lucide-react'
import { useCrm } from '@/context/CrmContext'
import { useToast } from '@/components/ui/toast'
import {
  STAGE_LABELS,
  isClosedStage,
  type DealPriority,
  type DealStage,
  type ExtractedActionItem,
  type ExtractNoteResult,
  type PreCallBriefResult,
} from '@/types/crm'
import {
  cn,
  formatCurrency,
  formatDate,
  formatShortDate,
  getDaysDiffFromToday,
  shiftDateISO,
} from '@/lib/utils'
import { PriorityIndicator, StageBadge } from '@/components/crm/StageBadge'
import { WonLostConfirmDialog } from '@/components/crm/WonLostConfirmDialog'
import { FollowUpReviewModal } from '@/components/crm/FollowUpReviewModal'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

const STAGE_STEPS: { id: DealStage; label: string; index: number }[] = [
  { id: 'lead', label: '01 Lead', index: 0 },
  { id: 'qualified', label: '02 Qualified', index: 1 },
  { id: 'proposal', label: '03 Proposal', index: 2 },
  { id: 'negotiation', label: '04 Negotiation', index: 3 },
  { id: 'won', label: '05 Closed', index: 4 },
]

function getStageProgressIndex(stage: DealStage): number {
  if (stage === 'lead') return 0
  if (stage === 'qualified') return 1
  if (stage === 'proposal') return 2
  if (stage === 'negotiation') return 3
  return 4
}

export function DealDetailPage() {
  const { dealId } = useParams<{ dealId: string }>()
  const navigate = useNavigate()
  const {
    getDealById,
    getContactById,
    contacts,
    notes,
    followUps,
    moveDealStage,
    updateDeal,
    extractNoteFollowUps,
    confirmAndSaveNote,
    cancelPendingConfirmation,
    generatePreCallBrief,
    toggleFollowUpComplete,
    addManualFollowUp,
  } = useCrm()
  const { toast } = useToast()

  const deal = dealId ? getDealById(dealId) : undefined
  const primaryContact = deal ? getContactById(deal.primaryContactId) : undefined

  const dealContacts = useMemo(
    () => (deal ? contacts.filter((c) => c.dealId === deal.id) : []),
    [contacts, deal]
  )

  const dealNotes = useMemo(
    () =>
      deal
        ? notes
            .filter((n) => n.dealId === deal.id)
            .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`))
        : [],
    [notes, deal]
  )

  const dealFollowUps = useMemo(
    () =>
      deal
        ? followUps
            .filter((f) => f.dealId === deal.id)
            .sort((a, b) => {
              if (a.completed !== b.completed) return a.completed ? 1 : -1
              return a.dueDate.localeCompare(b.dueDate)
            })
        : [],
    [followUps, deal]
  )

  const [composerOpen, setComposerOpen] = useState(false)
  const [noteDraft, setNoteDraft] = useState('')
  const [extracting, setExtracting] = useState(false)
  const [savingNote, setSavingNote] = useState(false)
  const [reviewModalOpen, setReviewModalOpen] = useState(false)
  const [extractionResult, setExtractionResult] = useState<ExtractNoteResult | null>(null)

  const [briefLoading, setBriefLoading] = useState(false)
  const [briefResult, setBriefResult] = useState<PreCallBriefResult | null>(null)

  const [pendingClosedStage, setPendingClosedStage] = useState<'won' | 'lost' | null>(null)

  const [editOpen, setEditOpen] = useState(false)
  const [editForm, setEditForm] = useState({
    agencyName: '',
    value: '',
    priority: 'medium' as DealPriority,
    owner: '',
    vertical: '',
    location: '',
    teamSize: '',
    website: '',
    nextFollowUpDate: '',
    summary: '',
  })

  const [addingFollowUp, setAddingFollowUp] = useState(false)
  const [newFollowUpDesc, setNewFollowUpDesc] = useState('')
  const [newFollowUpDate, setNewFollowUpDate] = useState(shiftDateISO(2))

  if (!deal) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-4">
        <p className="ledger-label">Record not found</p>
        <h1 className="editorial-heading text-2xl">Deal does not exist</h1>
        <p className="text-xs text-muted-foreground">
          No agency deal matches identifier <code className="font-mono">{dealId}</code>.
        </p>
        <Button variant="outline" size="sm" onClick={() => navigate('/pipeline')}>
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to pipeline
        </Button>
      </div>
    )
  }

  const openEditDialog = () => {
    setEditForm({
      agencyName: deal.agencyName,
      value: String(deal.value),
      priority: deal.priority,
      owner: deal.owner,
      vertical: deal.vertical,
      location: deal.location,
      teamSize: deal.teamSize,
      website: deal.website,
      nextFollowUpDate: deal.nextFollowUpDate ?? '',
      summary: deal.summary,
    })
    setEditOpen(true)
  }

  const handleSaveEdit = async () => {
    const parsedVal = Math.max(0, Number(editForm.value.replace(/[^0-9.]/g, '')) || deal.value)
    try {
      await updateDeal(deal.id, {
        agencyName: editForm.agencyName.trim() || deal.agencyName,
        value: parsedVal,
        priority: editForm.priority,
        owner: editForm.owner.trim() || deal.owner,
        vertical: editForm.vertical.trim() || deal.vertical,
        location: editForm.location.trim() || deal.location,
        teamSize: editForm.teamSize.trim() || deal.teamSize,
        website: editForm.website.trim() || deal.website,
        nextFollowUpDate: editForm.nextFollowUpDate || null,
        summary: editForm.summary.trim() || deal.summary,
      })
      setEditOpen(false)
      toast({
        title: 'Deal updated',
        description: `Saved changes for ${editForm.agencyName.trim() || deal.agencyName}.`,
        variant: 'success',
      })
    } catch (err) {
      toast({
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Unable to save deal changes.',
        variant: 'destructive',
      })
    }
  }

  const handleStageSelect = async (newStage: DealStage) => {
    if (newStage === deal.stage) return
    if (newStage === 'won' || newStage === 'lost') {
      setPendingClosedStage(newStage)
      return
    }
    try {
      await moveDealStage(deal.id, newStage)
      toast({
        title: 'Stage updated',
        description: `${deal.agencyName} moved to ${STAGE_LABELS[newStage]}.`,
      })
    } catch (err) {
      toast({
        title: 'Stage update failed',
        description: err instanceof Error ? err.message : 'Unable to update stage.',
        variant: 'destructive',
      })
    }
  }

  const handleExtractFollowUps = async () => {
    if (!noteDraft.trim()) return
    setExtracting(true)
    try {
      const result = await extractNoteFollowUps(deal.id, noteDraft, 'manual')
      setExtractionResult(result)
      setReviewModalOpen(true)
    } catch (err) {
      toast({
        title: 'Extraction failed',
        description: err instanceof Error ? err.message : 'Could not analyze call note.',
        variant: 'destructive',
      })
    } finally {
      setExtracting(false)
    }
  }

  const handleConfirmNote = async (confirmedItems: ExtractedActionItem[]) => {
    setSavingNote(true)
    try {
      const result = await confirmAndSaveNote({
        dealId: deal.id,
        content: noteDraft,
        source: 'manual',
        confirmationId: extractionResult?.confirmationId,
        confirmedFollowUps: confirmedItems,
      })
      setReviewModalOpen(false)
      setExtractionResult(null)
      setNoteDraft('')
      setComposerOpen(false)
      toast({
        title: 'Note and follow-ups saved',
        description: `Saved ${result.noteId} and ${result.createdFollowUpCount} follow-up${result.createdFollowUpCount === 1 ? '' : 's'}${result.skippedDuplicates ? ` (${result.skippedDuplicates} duplicate skipped)` : ''}.`,
        variant: 'success',
      })
    } catch (err) {
      toast({
        title: 'Failed to save note',
        description: err instanceof Error ? err.message : 'Could not persist call note.',
        variant: 'destructive',
      })
    } finally {
      setSavingNote(false)
    }
  }

  const handleCancelExtraction = async () => {
    if (extractionResult?.confirmationId) {
      cancelPendingConfirmation(extractionResult.confirmationId).catch(() => {})
    }
    setReviewModalOpen(false)
    setExtractionResult(null)
  }

  const handleGenerateBrief = async () => {
    setBriefLoading(true)
    try {
      const brief = await generatePreCallBrief(deal.id)
      setBriefResult(brief)
    } catch (err) {
      toast({
        title: 'Pre-call brief failed',
        description: err instanceof Error ? err.message : 'Could not generate pre-call brief.',
        variant: 'destructive',
      })
    } finally {
      setBriefLoading(false)
    }
  }

  const handleAddManualFollowUp = async () => {
    if (!newFollowUpDesc.trim()) return
    try {
      await addManualFollowUp({
        dealId: deal.id,
        description: newFollowUpDesc,
        dueDate: newFollowUpDate,
      })
      setNewFollowUpDesc('')
      setAddingFollowUp(false)
      toast({
        title: 'Follow-up added',
        description: `Scheduled for ${formatDate(newFollowUpDate)}.`,
      })
    } catch (err) {
      toast({
        title: 'Could not schedule follow-up',
        description: err instanceof Error ? err.message : 'Please check description and due date.',
        variant: 'destructive',
      })
    }
  }

  const sampleNotes = [
    `Spoke with ${primaryContact?.name ?? 'the team'} at ${deal.agencyName}. They reviewed seat pricing and asked us to send the updated MSA redlines tomorrow and schedule a technical onboarding review next Tuesday.`,
    `Quick check-in with ${primaryContact?.name ?? 'contact'}. Procurement approved the budget tier; need to confirm annual invoice terms by Friday and share MCP security docs in 3 days.`,
  ]

  const followUpDiff = deal.nextFollowUpDate ? getDaysDiffFromToday(deal.nextFollowUpDate) : null
  const stageIdx = getStageProgressIndex(deal.stage)
  const latestNote = dealNotes[0]
  const openFollowUpCount = dealFollowUps.filter((f) => !f.completed).length

  return (
    <div className="min-h-full">
      {/* ==================== DEEP FOREST DEAL MASTHEAD ==================== */}
      <header className="border-b border-rail-border bg-rail text-rail-foreground">
        <div className="mx-auto max-w-7xl px-4 py-5 lg:px-8 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <Link
              to="/pipeline"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-rail-muted hover:text-rail-foreground transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All opportunities
            </Link>
            <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#7ED1AE]">
              DEAL BRIEF · {deal.id}
            </span>
          </div>

          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.03em] text-rail-foreground">
                  {deal.agencyName}
                </h1>
                <StageBadge stage={deal.stage} />
                <span className="rounded-sm border border-rail-border bg-white/[0.06] px-2 py-0.5 font-mono text-[10.5px] uppercase text-rail-muted">
                  {deal.priority} priority
                </span>
              </div>
              <p className="font-mono text-xs text-rail-muted">
                {deal.vertical} · {deal.teamSize} · {deal.location}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <div className="mr-2 text-left lg:text-right">
                <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-rail-muted">
                  Contract value
                </p>
                <p className="font-mono text-2xl font-semibold text-[#AEE3CA] tabular-nums leading-tight">
                  {formatCurrency(deal.value)}
                </p>
              </div>

              <Select value={deal.stage} onValueChange={(v) => handleStageSelect(v as DealStage)}>
                <SelectTrigger className="h-9 w-[155px] text-xs font-medium bg-white/[0.07] border-rail-border text-rail-foreground">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="lead">Lead</SelectItem>
                  <SelectItem value="qualified">Qualified</SelectItem>
                  <SelectItem value="proposal">Proposal</SelectItem>
                  <SelectItem value="negotiation">Negotiation</SelectItem>
                  <SelectItem value="won">Won (Confirm…)</SelectItem>
                  <SelectItem value="lost">Lost (Confirm…)</SelectItem>
                </SelectContent>
              </Select>

              <Button
                variant="secondary"
                size="default"
                className="bg-[#7ED1AE] text-[#0E2A20] border-transparent hover:bg-[#95DBBD] font-semibold"
                disabled={briefLoading}
                onClick={handleGenerateBrief}
              >
                {briefLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileText className="h-3.5 w-3.5" />
                )}
                Pre-call brief
              </Button>

              <Button
                variant="outline"
                className="bg-transparent border-rail-border text-rail-foreground hover:bg-white/10 hover:text-rail-foreground"
                onClick={openEditDialog}
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </Button>
            </div>
          </div>

          {/* Interactive 5-Stage Progression Rail */}
          <div className="grid grid-cols-5 gap-1.5 pt-1" aria-label="Pipeline stage progression">
            {STAGE_STEPS.map((step) => {
              const reached = step.index <= stageIdx
              const isCurrent = step.index === stageIdx
              const isLostTerminal = step.index === 4 && deal.stage === 'lost'
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => handleStageSelect(step.id)}
                  className="group text-left focus:outline-none"
                >
                  <div
                    className={cn(
                      'h-1.5 w-full rounded-[1px] transition-colors',
                      isLostTerminal
                        ? 'bg-signal'
                        : reached
                          ? 'bg-[#7ED1AE]'
                          : 'bg-white/15 group-hover:bg-white/30'
                    )}
                  />
                  <p
                    className={cn(
                      'mt-1.5 truncate font-mono text-[10px] uppercase tracking-wider',
                      isCurrent
                        ? isLostTerminal
                          ? 'text-[#F5A898] font-semibold'
                          : 'text-[#AEE3CA] font-semibold'
                        : 'text-rail-muted group-hover:text-rail-foreground'
                    )}
                  >
                    {step.index === 4 && isClosedStage(deal.stage)
                      ? `05 ${STAGE_LABELS[deal.stage]}`
                      : step.label}
                  </p>
                </button>
              )
            })}
          </div>
        </div>
      </header>

      {/* ==================== EDITORIAL DEAL SUMMARY BAND ==================== */}
      <section className="border-b border-border bg-card">
        <div className="mx-auto max-w-7xl px-4 py-6 lg:px-8 space-y-5">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Editorial Summary Lead Column */}
            <div className="lg:col-span-8 border-l-4 border-primary pl-5 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="ledger-label text-primary">Editorial Deal Summary</span>
                <span className="text-border-strong">·</span>
                <span className="font-mono text-[10.5px] text-muted-foreground">
                  Opened {formatDate(deal.createdAt)} · {dealNotes.length} notes logged
                </span>
              </div>
              <p className="text-[15.5px] font-medium leading-[1.6] text-foreground">
                {deal.summary}
              </p>
              {latestNote && (
                <div className="rounded-sm bg-surface-recessed/65 px-3.5 py-2.5 text-xs text-foreground/85 border border-border/80">
                  <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-primary mr-2">
                    Latest touch ({formatShortDate(latestNote.date)})
                  </span>
                  <span className="line-clamp-2">{latestNote.content}</span>
                </div>
              )}
              {deal.closedReason && isClosedStage(deal.stage) && (
                <div className="rounded-sm border border-border bg-background px-3.5 py-2.5 text-xs text-foreground/90">
                  <span className="font-semibold text-foreground">
                    {deal.stage === 'won' ? 'Closing summary: ' : 'Loss reason: '}
                  </span>
                  {deal.closedReason}
                </div>
              )}
            </div>

            {/* Right Key Momentum Column */}
            <div className="lg:col-span-4 border-t border-border pt-4 lg:border-t-0 lg:border-l lg:pl-6 lg:pt-0 divide-y divide-border text-xs">
              <div className="pb-3 flex items-center justify-between gap-2">
                <div>
                  <p className="ledger-label">Primary stakeholder</p>
                  <p className="mt-0.5 text-sm font-bold text-foreground">
                    {primaryContact?.name ?? '—'}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {primaryContact?.role} ·{' '}
                    <span className="font-mono">{primaryContact?.id}</span>
                  </p>
                </div>
                <PriorityIndicator priority={deal.priority} />
              </div>

              <div className="py-3 flex items-center justify-between gap-2">
                <div>
                  <p className="ledger-label">Next commitment</p>
                  <p
                    className={cn(
                      'mt-0.5 font-mono text-sm font-semibold',
                      !isClosedStage(deal.stage) && followUpDiff !== null && followUpDiff < 0
                        ? 'text-signal'
                        : !isClosedStage(deal.stage) && followUpDiff === 0
                          ? 'text-[#8A4F0F]'
                          : 'text-foreground'
                    )}
                  >
                    {deal.nextFollowUpDate ? formatDate(deal.nextFollowUpDate) : 'None scheduled'}
                  </p>
                </div>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {openFollowUpCount} open
                </span>
              </div>

              <div className="pt-3 flex items-center justify-between gap-2">
                <div>
                  <p className="ledger-label">Deal owner</p>
                  <p className="mt-0.5 text-sm font-semibold text-foreground">{deal.owner}</p>
                </div>
                <span className="font-mono text-[11px] text-muted-foreground">
                  Last touch {formatShortDate(deal.lastInteractionDate)}
                </span>
              </div>
            </div>
          </div>

          {/* Expandable AI Pre-Call Brief Editorial Report */}
          {briefResult && (
            <div className="rounded-sm border border-primary/30 border-l-4 border-l-primary bg-accent/45 p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-primary/15 pb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" />
                  <span className="font-display text-sm font-bold text-foreground">
                    AI Pre-Call Executive Brief
                  </span>
                  <Badge variant="outline" className="bg-card text-[10px]">
                    {briefResult.ai_insights.mode === 'cerebras'
                      ? `Cerebras · ${briefResult.ai_insights.model}`
                      : 'Deterministic Synthesis'}
                  </Badge>
                </div>
                <button
                  type="button"
                  onClick={() => setBriefResult(null)}
                  className="font-mono text-[11px] text-muted-foreground hover:text-foreground"
                >
                  Dismiss ×
                </button>
              </div>
              <p className="text-[13.5px] font-medium text-foreground leading-relaxed">
                {briefResult.ai_insights.executive_summary}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <p className="ledger-label text-primary">Talking points</p>
                  <ol className="space-y-2">
                    {briefResult.ai_insights.talking_points.map((pt, i) => (
                      <li key={i} className="flex gap-2.5 text-foreground/90 leading-relaxed">
                        <span className="font-mono text-[11px] font-semibold text-primary shrink-0">
                          0{i + 1}
                        </span>
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ol>
                </div>
                <div className="space-y-2">
                  <p className="ledger-label text-signal flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3" />
                    Risk flags
                  </p>
                  {briefResult.ai_insights.risk_flags.length === 0 ? (
                    <p className="text-muted-foreground">No immediate risks detected.</p>
                  ) : (
                    <ul className="space-y-2">
                      {briefResult.ai_insights.risk_flags.map((rf, i) => (
                        <li
                          key={i}
                          className="rounded-sm border border-[#E8B8B0] bg-[#FCECE9]/75 px-3 py-2 text-[#8D2419]"
                        >
                          {rf}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ==================== OPEN 2-PANE DOSSIER WORKSPACE ==================== */}
      <div className="mx-auto max-w-7xl px-4 py-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left 4 cols: Agency Specs, Stakeholders & Compact Follow-up Ledger */}
          <aside className="space-y-7 lg:col-span-4 lg:border-r lg:border-border lg:pr-7 text-xs">
            <section className="space-y-2.5">
              <p className="ledger-label">Account specification</p>
              <dl className="divide-y divide-border border-y border-border bg-card px-3">
                <div className="flex items-center justify-between gap-2 py-2.5">
                  <dt className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <Building2 className="h-3.5 w-3.5" />
                    Vertical
                  </dt>
                  <dd className="font-semibold text-foreground text-right">{deal.vertical}</dd>
                </div>
                <div className="flex items-center justify-between gap-2 py-2.5">
                  <dt className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <Users className="h-3.5 w-3.5" />
                    Team size
                  </dt>
                  <dd className="font-semibold text-foreground">{deal.teamSize}</dd>
                </div>
                <div className="flex items-center justify-between gap-2 py-2.5">
                  <dt className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5" />
                    Location
                  </dt>
                  <dd className="font-semibold text-foreground">{deal.location}</dd>
                </div>
                <div className="flex items-center justify-between gap-2 py-2.5">
                  <dt className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <Globe className="h-3.5 w-3.5" />
                    Website
                  </dt>
                  <dd className="font-mono text-[11px] text-primary">{deal.website}</dd>
                </div>
              </dl>
            </section>

            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="ledger-label">Stakeholders ({dealContacts.length})</p>
                <Link to="/contacts" className="text-[11px] font-semibold text-primary hover:underline">
                  Directory →
                </Link>
              </div>
              <div className="divide-y divide-border border-y border-border bg-card">
                {dealContacts.map((c) => (
                  <div key={c.id} className="p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-bold text-foreground">{c.name}</span>
                      {c.id === deal.primaryContactId && (
                        <Badge variant="default" className="text-[10px] px-1.5 py-0">
                          Primary
                        </Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {c.role} · <span className="font-mono">{c.id}</span>
                    </p>
                    <div className="space-y-1 pt-0.5 font-mono text-[11px] text-muted-foreground">
                      <p className="flex items-center gap-1.5 truncate">
                        <Mail className="h-3 w-3 shrink-0" />
                        <span className="truncate">{c.email}</span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Phone className="h-3 w-3 shrink-0" />
                        <span>{c.phone}</span>
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="ledger-label">Follow-ups ({openFollowUpCount} open)</p>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs"
                  onClick={() => setAddingFollowUp((v) => !v)}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </Button>
              </div>

              {addingFollowUp && (
                <div className="rounded-sm border border-border bg-card p-3 space-y-2">
                  <Input
                    value={newFollowUpDesc}
                    onChange={(e) => setNewFollowUpDesc(e.target.value)}
                    placeholder="Follow-up description…"
                    className="h-8 text-xs"
                  />
                  <div className="flex items-center gap-2">
                    <Input
                      type="date"
                      value={newFollowUpDate}
                      onChange={(e) => setNewFollowUpDate(e.target.value)}
                      className="h-8 text-xs flex-1"
                    />
                    <Button size="sm" className="h-8" onClick={handleAddManualFollowUp}>
                      Save
                    </Button>
                  </div>
                </div>
              )}

              {dealFollowUps.length === 0 ? (
                <p className="text-muted-foreground py-2">
                  No follow-ups recorded for this deal yet.
                </p>
              ) : (
                <div className="divide-y divide-border border-y border-border bg-card">
                  {dealFollowUps.map((fu) => {
                    const diff = getDaysDiffFromToday(fu.dueDate)
                    const overdue = !fu.completed && diff < 0
                    const today = !fu.completed && diff === 0
                    return (
                      <div
                        key={fu.id}
                        className={cn(
                          'flex items-start gap-2.5 p-3 transition-colors',
                          fu.completed && 'opacity-55 bg-background/40'
                        )}
                      >
                        <Checkbox
                          checked={fu.completed}
                          onCheckedChange={() => {
                            toggleFollowUpComplete(fu.id)
                            toast({
                              title: fu.completed
                                ? 'Follow-up reopened'
                                : 'Follow-up marked complete',
                              description: fu.description,
                            })
                          }}
                          className="mt-0.5"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <p
                            className={cn(
                              'text-xs font-medium leading-snug text-foreground',
                              fu.completed && 'line-through text-muted-foreground'
                            )}
                          >
                            {fu.description}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px]">
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 font-medium',
                                overdue
                                  ? 'text-signal'
                                  : today
                                    ? 'text-[#8A4F0F]'
                                    : 'text-muted-foreground'
                              )}
                            >
                              <Calendar className="h-3 w-3" />
                              {formatShortDate(fu.dueDate)}
                              {overdue && ` (${Math.abs(diff)}d late)`}
                              {today && ' (Today)'}
                            </span>
                            {fu.source === 'mcp_claude' && (
                              <Badge variant="default" className="text-[10px] px-1.5 py-0">
                                MCP
                              </Badge>
                            )}
                            {fu.source === 'ai_extracted' && (
                              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                                AI
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          </aside>

          {/* Right 8 cols: Call Notes Journal & Cerebras AI Extraction */}
          <section className="space-y-5 lg:col-span-8">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-3.5">
              <div>
                <p className="ledger-label">Conversation Log</p>
                <h2 className="editorial-heading text-xl mt-0.5">
                  Call notes{' '}
                  <span className="font-mono text-xs font-medium text-muted-foreground">
                    ({dealNotes.length})
                  </span>
                </h2>
              </div>
              <Button
                size="sm"
                variant={composerOpen ? 'outline' : 'default'}
                onClick={() => setComposerOpen((v) => !v)}
              >
                <Plus className="h-3.5 w-3.5" />
                Add Note
              </Button>
            </div>

            {composerOpen && (
              <div className="rounded-sm border border-primary/35 border-l-4 border-l-primary bg-card p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                    <span className="text-xs font-bold text-foreground">
                      Log call note with Cerebras AI follow-up extraction
                    </span>
                  </div>
                  <Badge variant="outline" className="text-[10px]">
                    Human review before save
                  </Badge>
                </div>

                <Textarea
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder={`Enter plain-English call notes for ${deal.agencyName}…`}
                  className="min-h-[108px] text-xs leading-relaxed"
                />

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="ledger-label mr-1">Sample:</span>
                  {sampleNotes.map((sample, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setNoteDraft(sample)}
                      className="rounded-sm border border-border bg-background px-2 py-1 text-[11px] font-medium text-muted-foreground hover:border-primary/50 hover:text-primary transition-colors"
                    >
                      Use example {idx + 1}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
                  <p className="text-[11px] text-muted-foreground">
                    Extracted follow-ups open in a review modal prior to PostgreSQL write.
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setComposerOpen(false)
                        setNoteDraft('')
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={!noteDraft.trim() || extracting}
                      onClick={handleExtractFollowUps}
                    >
                      {extracting ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Extracting…
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-3.5 w-3.5" />
                          Review &amp; Extract Follow-ups
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            )}

            <div className="divide-y divide-border border-y border-border bg-card">
              {dealNotes.map((note) => (
                <article key={note.id} className="p-4 sm:p-5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          'h-2 w-2 rounded-[1px]',
                          note.source === 'mcp_claude' ? 'bg-primary' : 'bg-border-strong'
                        )}
                      />
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground">
                        <User className="h-3.5 w-3.5 text-muted-foreground" />
                        {note.author}
                      </span>
                      {note.source === 'mcp_claude' && (
                        <Badge variant="default" className="text-[10px] py-0">
                          <Bot className="h-3 w-3" />
                          Claude MCP
                        </Badge>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {formatDate(note.date)} · {note.time}
                    </span>
                  </div>

                  <p className="pl-4 text-[13.5px] text-foreground/90 leading-relaxed whitespace-pre-wrap">
                    {note.content}
                  </p>

                  {note.extractedActionItems.length > 0 && (
                    <div className="ml-4 rounded-sm border border-border bg-background/70 p-3 space-y-1.5">
                      <p className="ledger-label">
                        Confirmed action items ({note.extractedActionItems.length})
                      </p>
                      {note.extractedActionItems.map((action) => (
                        <div
                          key={action.id}
                          className="flex flex-wrap items-center justify-between gap-2 text-xs text-foreground/90"
                        >
                          <span className="inline-flex items-start gap-1.5">
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                            <span>{action.description}</span>
                          </span>
                          <span className="font-mono text-[11px] text-muted-foreground shrink-0">
                            {action.assignee} · Due {formatShortDate(action.dueDate)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Review Modal */}
      <FollowUpReviewModal
        open={reviewModalOpen}
        agencyName={deal.agencyName}
        dealId={deal.id}
        primaryContactName={primaryContact?.name ?? 'Primary Contact'}
        defaultOwner={deal.owner}
        noteContent={noteDraft}
        initialItems={extractionResult?.extractedItems ?? []}
        extractionMode={extractionResult?.extractionMode}
        modelName={extractionResult?.model}
        latencyMs={extractionResult?.latencyMs}
        estimatedCostUsd={extractionResult?.estimatedCostUsd}
        warning={extractionResult?.warning}
        saving={savingNote}
        source="manual"
        onConfirm={handleConfirmNote}
        onCancel={handleCancelExtraction}
      />

      {/* Won / Lost Stage Confirmation Modal */}
      <WonLostConfirmDialog
        open={Boolean(pendingClosedStage)}
        deal={deal}
        proposedStage={pendingClosedStage ?? 'won'}
        onCancel={() => setPendingClosedStage(null)}
        onConfirm={async (finalStage, reason) => {
          try {
            await moveDealStage(deal.id, finalStage, reason)
            toast({
              title: `${deal.agencyName} marked as ${STAGE_LABELS[finalStage]}`,
              description: 'Deal stage updated after explicit confirmation.',
              variant: finalStage === 'won' ? 'success' : 'default',
            })
            setPendingClosedStage(null)
          } catch (err) {
            toast({
              title: 'Stage update failed',
              description: err instanceof Error ? err.message : 'Unable to move stage.',
              variant: 'destructive',
            })
          }
        }}
      />

      {/* Edit Deal Modal */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit agency deal</DialogTitle>
            <DialogDescription className="text-xs">
              Update opportunity details for {deal.id} in PostgreSQL.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="ed-agency" className="ledger-label">
                  Agency name
                </Label>
                <Input
                  id="ed-agency"
                  value={editForm.agencyName}
                  onChange={(e) => setEditForm((f) => ({ ...f, agencyName: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ed-val" className="ledger-label">
                  Value (USD)
                </Label>
                <Input
                  id="ed-val"
                  type="number"
                  value={editForm.value}
                  onChange={(e) => setEditForm((f) => ({ ...f, value: e.target.value }))}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="ledger-label">Priority</Label>
                <Select
                  value={editForm.priority}
                  onValueChange={(v) =>
                    setEditForm((f) => ({ ...f, priority: v as DealPriority }))
                  }
                >
                  <SelectTrigger className="text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="low">Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="ed-owner" className="ledger-label">
                  Owner
                </Label>
                <Input
                  id="ed-owner"
                  value={editForm.owner}
                  onChange={(e) => setEditForm((f) => ({ ...f, owner: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ed-fu" className="ledger-label">
                  Next follow-up
                </Label>
                <Input
                  id="ed-fu"
                  type="date"
                  value={editForm.nextFollowUpDate}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, nextFollowUpDate: e.target.value }))
                  }
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label htmlFor="ed-vert" className="ledger-label">
                  Vertical
                </Label>
                <Input
                  id="ed-vert"
                  value={editForm.vertical}
                  onChange={(e) => setEditForm((f) => ({ ...f, vertical: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ed-loc" className="ledger-label">
                  Location
                </Label>
                <Input
                  id="ed-loc"
                  value={editForm.location}
                  onChange={(e) => setEditForm((f) => ({ ...f, location: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ed-size" className="ledger-label">
                  Team size
                </Label>
                <Input
                  id="ed-size"
                  value={editForm.teamSize}
                  onChange={(e) => setEditForm((f) => ({ ...f, teamSize: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="ed-summary" className="ledger-label">
                Editorial summary
              </Label>
              <Textarea
                id="ed-summary"
                value={editForm.summary}
                onChange={(e) => setEditForm((f) => ({ ...f, summary: e.target.value }))}
                className="min-h-[76px] text-xs"
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveEdit}>Save changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
