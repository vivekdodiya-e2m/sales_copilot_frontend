import type { DealStage, ExtractedActionItem } from './crm'

export type McpToolName =
  | 'search_deals'
  | 'get_pre_call_brief'
  | 'log_call_note'
  | 'list_due_followups'
  | 'update_deal_stage'

export interface McpToolParameter {
  name: string
  label: string
  type: string
  required: boolean
  description: string
  example: string
}

export interface McpToolDefinition {
  name: McpToolName
  description: string
  classification: 'Read' | 'Write'
  requiresConfirmation: boolean
  enabled: boolean
  parameters: McpToolParameter[]
  inputSchema: Record<string, unknown>
  exampleResponse: Record<string, unknown>
}

export interface McpServerConfig {
  serverName: string
  status: 'connected' | 'disconnected'
  protocol: string
  transport: string
  authMethod: string
  endpointUrl: string
  tokenMasked: string
  hasActiveToken: boolean
  tokenCreatedAt: string
  tokenLastUsedAt?: string | null
  activeTokenCount: number
  pendingConfirmationsCount: number
}

export interface McpTokenCreateResponse {
  id: string
  label: string
  rawToken: string
  tokenMasked: string
  createdAt: string
  warning: string
}

export interface PendingConfirmation {
  id: string
  kind: 'call_note' | 'stage_change'
  dealId: string
  agencyName: string
  source: string
  status: string
  extractionMode: string
  payload: {
    dealId?: string
    agencyName?: string
    noteContent?: string
    extractedItems?: ExtractedActionItem[]
    currentStage?: DealStage
    proposedStage?: DealStage
    dealValue?: number
    closedReason?: string
  }
  createdBy: string
  createdAt: string
}

export interface McpExecutionResult {
  tool: McpToolName
  status: 'success' | 'confirmation_required' | 'error'
  latencyMs: number
  timestamp: string
  requestParams: Record<string, unknown>
  response: Record<string, unknown>
  pendingConfirmation?: {
    confirmationId: string
    dealId: string
    agencyName: string
    noteContent: string
    extractionMode: 'groq' | 'fallback'
    extractedItems: ExtractedActionItem[]
  }
}
