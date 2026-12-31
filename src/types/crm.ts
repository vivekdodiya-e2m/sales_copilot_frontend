export type DealStage =
  | 'lead'
  | 'qualified'
  | 'proposal'
  | 'negotiation'
  | 'won'
  | 'lost'

export type PipelineColumnId = DealStage

export type DealPriority = 'high' | 'medium' | 'low'

export interface PipelineColumnMeta {
  id: PipelineColumnId
  label: string
  stages: DealStage[]
  dotColor: string
}

export const PIPELINE_COLUMNS: PipelineColumnMeta[] = [
  { id: 'lead', label: 'Lead', stages: ['lead'], dotColor: 'bg-[hsl(var(--status-lead-dot))]' },
  {
    id: 'qualified',
    label: 'Qualified',
    stages: ['qualified'],
    dotColor: 'bg-[hsl(var(--status-qualified-dot))]',
  },
  {
    id: 'proposal',
    label: 'Proposal',
    stages: ['proposal'],
    dotColor: 'bg-[hsl(var(--status-proposal-dot))]',
  },
  {
    id: 'negotiation',
    label: 'Negotiation',
    stages: ['negotiation'],
    dotColor: 'bg-[hsl(var(--status-negotiation-dot))]',
  },
  {
    id: 'won',
    label: 'Won',
    stages: ['won'],
    dotColor: 'bg-[hsl(var(--status-won-dot))]',
  },
  {
    id: 'lost',
    label: 'Lost',
    stages: ['lost'],
    dotColor: 'bg-[hsl(var(--status-lost-dot))]',
  },
]

export const STAGE_LABELS: Record<DealStage, string> = {
  lead: 'Lead',
  qualified: 'Qualified',
  proposal: 'Proposal',
  negotiation: 'Negotiation',
  won: 'Won',
  lost: 'Lost',
}

export function isClosedStage(stage: DealStage): boolean {
  return stage === 'won' || stage === 'lost'
}

export interface UserProfile {
  id: string
  email: string
  fullName: string
  title: string
  role: string
  workspaceId: string
}

export interface Contact {
  id: string
  name: string
  role: string
  agencyName: string
  email: string
  phone: string
  dealId: string
  lastInteractionDate: string
  location: string
}

export interface ExtractedActionItem {
  id: string
  description: string
  dueDate: string
  contactName: string
  assignee: string
  included: boolean
}

export interface ExtractNoteResult {
  confirmationId: string
  dealId: string
  agencyName: string
  persisted: boolean
  extractionMode: 'groq' | 'fallback'
  model: string
  promptVersion: string
  latencyMs: number
  estimatedCostUsd: number
  warning?: string | null
  extractedItems: ExtractedActionItem[]
}

export interface PreCallBriefResult {
  deal_id: string
  agency: string
  vertical: string
  location: string
  stage: DealStage
  value_usd: number
  priority: DealPriority
  owner: string
  summary: string
  primary_contact: {
    contact_id: string
    name: string
    role: string
    email: string
    phone: string
  } | null
  outstanding_followups: {
    followup_id: string
    description: string
    due_date: string
    status: string
  }[]
  recent_notes: {
    note_id: string
    date: string
    author: string
    source: string
    content: string
  }[]
  ai_insights: {
    mode: 'groq' | 'fallback'
    model: string
    prompt_version: string
    estimated_cost_usd: number
    executive_summary: string
    talking_points: string[]
    risk_flags: string[]
  }
}

export interface DealNote {
  id: string
  dealId: string
  date: string
  time: string
  author: string
  source: 'manual' | 'mcp_claude'
  content: string
  extractedActionItems: {
    id: string
    description: string
    dueDate: string
    contactName: string
    assignee: string
  }[]
}

export interface FollowUp {
  id: string
  dealId: string
  agencyName: string
  contactId: string
  contactName: string
  description: string
  dueDate: string
  completed: boolean
  completedAt?: string | null
  owner: string
  sourceNoteId?: string | null
  source: 'manual' | 'ai_extracted' | 'mcp_claude'
}

export interface Deal {
  id: string
  agencyName: string
  website: string
  vertical: string
  teamSize: string
  location: string
  value: number
  stage: DealStage
  priority: DealPriority
  primaryContactId: string
  owner: string
  createdAt: string
  lastInteractionDate: string
  nextFollowUpDate: string | null
  summary: string
  closedReason?: string | null
  similarityScore?: number | null
}

export interface WorkspaceSettings {
  workspaceName: string
  defaultOwner: string
  currency: string
  fastapiBaseUrl: string
  requireWonLostConfirmation: boolean
  requireNoteExtractionConfirmation: boolean
  mcpServerEnabled?: boolean
}

export interface ActivityEvent {
  id: string
  timestamp: string
  title: string
  detail: string
  dealId?: string | null
  category: 'crm' | 'mcp' | 'confirmation'
}

export interface AiUsageSummary {
  totalCalls: number
  groqCalls: number
  fallbackCalls: number
  totalTokens: number
  totalEstimatedCostUsd: number
  avgLatencyMs: number
  configuredModel: string
  groqConfigured: boolean
}
