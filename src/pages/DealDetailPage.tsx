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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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

  // Note composer + live Cerebras AI extraction state
  const [composerOpen, setComposerOpen] = useState(false)
  const [noteDraft, setNoteDraft] = useState('')
  const [extracting, setExtracting] = useState(false)
  const [savingNote, setSavingNote] = useState(false)
  const [reviewModalOpen, setReviewModalOpen] = useState(false)
  const [extractionResult, setExtractionResult] = useState<ExtractNoteResult | null>(null)

  // Live AI Pre-Call Brief state
  const [briefLoading, setBriefLoading] = useState(false)
  const [briefResult, setBriefResult] = useState<PreCallBriefResult | null>(null)

  // Won/Lost confirmation state
  const [pendingClosedStage, setPendingClosedStage] = useState<'won' | 'lost' | null>(null)

  // Edit deal dialog state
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

  // Quick manual follow-up state
  const [addingFollowUp, setAddingFollowUp] = useState(false)
  const [newFollowUpDesc, setNewFollowUpDesc] = useState('')
  const [newFollowUpDate, setNewFollowUpDate] = useState(shiftDateISO(2))

  if (!deal) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-900">Deal not found</p>
            <p className="text-xs text-slate-500">
              No agency deal matches identifier <code className="font-mono">{dealId}</code>.
            </p>
            <Button variant="outline" size="sm" onClick={() => navigate('/pipeline')}>
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to pipeline
            </Button>
          </CardContent>
        </Card>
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

  return (
    <div className="mx-auto max-w-6xl p-4 lg:p-6 space-y-5">
      {/* Back navigation */}
      <div className="flex items-center justify-between">
        <Link
          to="/pipeline"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Pipeline
        </Link>
        <span className="font-mono text-[11px] text-slate-400">Deal ID: {deal.id}</span>
      </div>

      {/* Deal Header Card */}
      <Card>
        <CardContent className="p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                  {deal.agencyName}
                </h2>
                <StageBadge stage={deal.stage} />
                <PriorityIndicator
                  priority={deal.priority}
                  className="rounded-md border border-border bg-slate-50 px-2 py-0.5"
                />
              </div>
              <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">{deal.summary}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Select value={deal.stage} onValueChange={(v) => handleStageSelect(v as DealStage)}>
                <SelectTrigger className="h-9 w-[160px] text-xs font-medium">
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

              <Button variant="outline" size="default" disabled={briefLoading} onClick={handleGenerateBrief}>
                {briefLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileText className="h-3.5 w-3.5" />
                )}
                Pre-call brief
              </Button>

              <Button variant="outline" size="default" onClick={openEditDialog}>
                <Pencil className="h-3.5 w-3.5" />
                Edit deal
              </Button>
            </div>
          </div>

          {/* Header metadata strip */}
          <div className="mt-5 grid grid-cols-2 gap-4 border-t border-border pt-4 sm:grid-cols-4">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Deal value
              </p>
              <p className="mt-1 text-base font-semibold text-slate-900 tabular-nums">
                {formatCurrency(deal.value)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Primary contact
              </p>
              <p className="mt-1 text-sm font-medium text-slate-900">
                {primaryContact?.name ?? '—'}
              </p>
              <p className="text-[11px] text-slate-500 truncate">{primaryContact?.role}</p>
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Next follow-up
              </p>
              <p
                className={cn(
                  'mt-1 text-sm font-medium',
                  !isClosedStage(deal.stage) && followUpDiff !== null && followUpDiff < 0
                    ? 'text-rose-700'
                    : !isClosedStage(deal.stage) && followUpDiff === 0
                      ? 'text-amber-800'
                      : 'text-slate-900'
                )}
              >
                {deal.nextFollowUpDate ? formatDate(deal.nextFollowUpDate) : 'None scheduled'}
              </p>
              {!isClosedStage(deal.stage) && followUpDiff !== null && followUpDiff < 0 && (
                <p className="text-[11px] text-rose-600">
                  {Math.abs(followUpDiff)}d overdue
                </p>
              )}
              {!isClosedStage(deal.stage) && followUpDiff === 0 && (
                <p className="text-[11px] text-amber-700">Due today</p>
              )}
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Deal owner
              </p>
              <p className="mt-1 text-sm font-medium text-slate-900">{deal.owner}</p>
              <p className="text-[11px] text-slate-500">
                Updated {formatShortDate(deal.lastInteractionDate)}
              </p>
            </div>
          </div>

          {deal.closedReason && isClosedStage(deal.stage) && (
            <div className="mt-4 rounded-md border border-border bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
              <span className="font-semibold text-slate-900">
                {deal.stage === 'won' ? 'Closing note: ' : 'Loss reason: '}
              </span>
              {deal.closedReason}
            </div>
          )}

          {briefResult && (
            <div className="mt-4 rounded-lg border border-indigo-200 bg-indigo-50/40 p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-indigo-600" />
                  <span className="font-semibold text-slate-900">Pre-call brief</span>
                  <Badge variant="outline" className="bg-white text-[10px]">
                    {briefResult.ai_insights.mode === 'cerebras'
                      ? `Cerebras · ${briefResult.ai_insights.model}`
                      : 'Deterministic Synthesis'}
                  </Badge>
                </div>
                <button
                  type="button"
                  onClick={() => setBriefResult(null)}
                  className="text-[11px] font-medium text-slate-500 hover:text-slate-900"
                >
                  Dismiss
                </button>
              </div>
              <p className="text-slate-700 leading-relaxed">
                {briefResult.ai_insights.executive_summary}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-md border border-indigo-100 bg-white p-3 space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Recommended talking points
                  </p>
                  <ul className="space-y-1 list-disc pl-4 text-slate-700">
                    {briefResult.ai_insights.talking_points.map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-md border border-amber-200/80 bg-white p-3 space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-700 flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3" />
                    Risk flags
                  </p>
                  {briefResult.ai_insights.risk_flags.length === 0 ? (
                    <p className="text-slate-500">No immediate risks detected.</p>
                  ) : (
                    <ul className="space-y-1 list-disc pl-4 text-amber-900">
                      {briefResult.ai_insights.risk_flags.map((rf, i) => (
                        <li key={i}>{rf}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Main 2-column content */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left column: Deal Overview + Follow-ups */}
        <div className="space-y-5 lg:col-span-4">
          {/* Deal Overview */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Deal overview</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="space-y-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Company details
                </p>
                <div className="space-y-2 text-slate-600">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-slate-500">
                      <Building2 className="h-3.5 w-3.5 text-slate-400" />
                      Vertical
                    </span>
                    <span className="font-medium text-slate-800 text-right">{deal.vertical}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-slate-500">
                      <Users className="h-3.5 w-3.5 text-slate-400" />
                      Agency size
                    </span>
                    <span className="font-medium text-slate-800">{deal.teamSize}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-slate-500">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      Location
                    </span>
                    <span className="font-medium text-slate-800">{deal.location}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-slate-500">
                      <Globe className="h-3.5 w-3.5 text-slate-400" />
                      Website
                    </span>
                    <span className="font-mono text-[11px] text-slate-700">{deal.website}</span>
                  </div>
                </div>
              </div>

              <div className="border-t border-border pt-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Contact details
                  </p>
                  <Link to="/contacts" className="text-[11px] font-medium text-primary hover:underline">
                    All contacts
                  </Link>
                </div>

                {dealContacts.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-md border border-border/80 bg-slate-50/70 p-2.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">{c.name}</span>
                      {c.id === deal.primaryContactId && (
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                          Primary
                        </Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {c.role} · {c.agencyName}
                    </p>
                    <div className="space-y-1 pt-1 text-[11px] text-slate-600">
                      <p className="flex items-center gap-1.5 truncate">
                        <Mail className="h-3 w-3 text-slate-400 shrink-0" />
                        <span className="truncate">{c.email}</span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Phone className="h-3 w-3 text-slate-400 shrink-0" />
                        <span>{c.phone}</span>
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t border-border pt-3.5 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Deal timeline
                </p>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Created date</span>
                  <span className="font-medium text-slate-800">{formatDate(deal.createdAt)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Last interaction</span>
                  <span className="font-medium text-slate-800">
                    {formatDate(deal.lastInteractionDate)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Sales stage</span>
                  <span className="font-medium text-slate-800">{STAGE_LABELS[deal.stage]}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Associated Follow-ups */}
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between space-y-0">
              <CardTitle>Follow-ups ({dealFollowUps.filter((f) => !f.completed).length})</CardTitle>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={() => setAddingFollowUp((v) => !v)}
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {addingFollowUp && (
                <div className="rounded-md border border-border bg-slate-50/70 p-2.5 space-y-2">
                  <Input
                    value={newFollowUpDesc}
                    onChange={(e) => setNewFollowUpDesc(e.target.value)}
                    placeholder="Follow-up description..."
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
                <p className="text-xs text-slate-500 py-2">
                  No follow-ups recorded for this deal yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {dealFollowUps.map((fu) => {
                    const diff = getDaysDiffFromToday(fu.dueDate)
                    const overdue = !fu.completed && diff < 0
                    const today = !fu.completed && diff === 0
                    return (
                      <div
                        key={fu.id}
                        className={cn(
                          'flex items-start gap-2.5 rounded-md border p-2.5 transition-colors',
                          fu.completed
                            ? 'border-slate-200/70 bg-slate-50/50 opacity-70'
                            : 'border-border bg-white'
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
                              'text-xs leading-snug text-slate-800',
                              fu.completed && 'line-through text-slate-400'
                            )}
                          >
                            {fu.description}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 font-medium',
                                overdue
                                  ? 'text-rose-600'
                                  : today
                                    ? 'text-amber-700'
                                    : 'text-slate-500'
                              )}
                            >
                              <Calendar className="h-3 w-3" />
                              {formatShortDate(fu.dueDate)}
                              {overdue && ` (${Math.abs(diff)}d overdue)`}
                              {today && ' (Today)'}
                            </span>
                            {fu.source === 'mcp_claude' && (
                              <Badge variant="default" className="text-[10px] px-1.5 py-0">
                                MCP
                              </Badge>
                            )}
                            {fu.source === 'ai_extracted' && (
                              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                                Extracted
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right column: Notes Timeline & Add Note */}
        <div className="space-y-4 lg:col-span-8">
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between space-y-0 border-b border-border">
              <div>
                <CardTitle>Notes timeline</CardTitle>
                <p className="mt-1 text-xs text-slate-500">
                  Chronological sales conversation log spanning the past 3 months ({dealNotes.length}{' '}
                  notes)
                </p>
              </div>
              <Button
                size="sm"
                variant={composerOpen ? 'outline' : 'default'}
                onClick={() => setComposerOpen((v) => !v)}
              >
                <Plus className="h-3.5 w-3.5" />
                Add Note
              </Button>
            </CardHeader>

            <CardContent className="p-5 space-y-5">
              {/* Plain-English Add Note Composer */}
              {composerOpen && (
                <div className="rounded-lg border border-indigo-200/80 bg-indigo-50/30 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                      <span className="text-xs font-semibold text-slate-900">
                        New call note with Cerebras AI follow-up extraction
                      </span>
                    </div>
                    <Badge variant="outline" className="text-[10px] bg-white">
                      Review required before save
                    </Badge>
                  </div>

                  <Textarea
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder={`Enter plain-English call notes for ${deal.agencyName}... e.g. "Spoke with ${primaryContact?.name ?? 'contact'}. They approved scope; send final redlines tomorrow and check in next Wednesday on onboarding."`}
                    className="min-h-[104px] bg-white text-xs leading-relaxed"
                  />

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-slate-500 mr-1">Sample note:</span>
                    {sampleNotes.map((sample, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setNoteDraft(sample)}
                        className="rounded border border-border bg-white px-2 py-1 text-[11px] text-slate-600 hover:border-indigo-300 hover:text-indigo-700 transition-colors"
                      >
                        Use example {idx + 1}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <p className="text-[11px] text-slate-500">
                      Next steps &amp; dates will open in a review modal before anything is saved.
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
                            Extracting follow-ups…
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

              {/* Chronological timeline */}
              <div className="relative space-y-5 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
                {dealNotes.map((note) => (
                  <div key={note.id} className="relative pl-8">
                    <span
                      className={cn(
                        'absolute left-1.5 top-1.5 h-3 w-3 rounded-full border-2 border-white ring-1',
                        note.source === 'mcp_claude'
                          ? 'bg-indigo-500 ring-indigo-200'
                          : 'bg-slate-400 ring-slate-200'
                      )}
                    />

                    <div className="rounded-lg border border-border bg-white p-4 shadow-subtle space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                            <User className="h-3.5 w-3.5 text-slate-400" />
                            {note.author}
                          </span>
                          {note.source === 'mcp_claude' && (
                            <Badge variant="default" className="text-[10px] py-0">
                              <Bot className="h-3 w-3" />
                              Logged via Claude MCP
                            </Badge>
                          )}
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                          <Clock className="h-3 w-3" />
                          {formatDate(note.date)} · {note.time}
                        </span>
                      </div>

                      <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                        {note.content}
                      </p>

                      {note.extractedActionItems.length > 0 && (
                        <div className="rounded-md border border-slate-200/80 bg-slate-50/75 p-2.5 space-y-1.5">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Confirmed action items ({note.extractedActionItems.length})
                          </p>
                          {note.extractedActionItems.map((action) => (
                            <div
                              key={action.id}
                              className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700"
                            >
                              <span className="inline-flex items-start gap-1.5">
                                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-500" />
                                <span>{action.description}</span>
                              </span>
                              <span className="text-[11px] text-slate-500 shrink-0">
                                {action.assignee} · Due {formatShortDate(action.dueDate)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Review Modal for Extracted Follow-ups */}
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
            <DialogTitle>Edit deal details</DialogTitle>
            <DialogDescription className="text-xs">
              Update core properties for {deal.agencyName} ({deal.id}).
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="edit-agency">Agency name</Label>
              <Input
                id="edit-agency"
                value={editForm.agencyName}
                onChange={(e) => setEditForm((f) => ({ ...f, agencyName: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-value">Deal value (USD)</Label>
              <Input
                id="edit-value"
                type="number"
                value={editForm.value}
                onChange={(e) => setEditForm((f) => ({ ...f, value: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Select
                value={editForm.priority}
                onValueChange={(v) => setEditForm((f) => ({ ...f, priority: v as DealPriority }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-owner">Deal owner</Label>
              <Input
                id="edit-owner"
                value={editForm.owner}
                onChange={(e) => setEditForm((f) => ({ ...f, owner: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-next-fu">Next follow-up date</Label>
              <Input
                id="edit-next-fu"
                type="date"
                value={editForm.nextFollowUpDate}
                onChange={(e) => setEditForm((f) => ({ ...f, nextFollowUpDate: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-vertical">Agency vertical</Label>
              <Input
                id="edit-vertical"
                value={editForm.vertical}
                onChange={(e) => setEditForm((f) => ({ ...f, vertical: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-location">Location</Label>
              <Input
                id="edit-location"
                value={editForm.location}
                onChange={(e) => setEditForm((f) => ({ ...f, location: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="edit-summary">Deal summary</Label>
              <Textarea
                id="edit-summary"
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
