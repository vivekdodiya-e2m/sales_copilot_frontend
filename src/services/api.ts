import type {
  ActivityEvent,
  AiUsageSummary,
  Contact,
  Deal,
  DealNote,
  DealPriority,
  DealStage,
  ExtractedActionItem,
  ExtractNoteResult,
  FollowUp,
  PreCallBriefResult,
  UserProfile,
  WorkspaceSettings,
} from '@/types/crm'
import type {
  McpExecutionResult,
  McpServerConfig,
  McpTokenCreateResponse,
  McpToolDefinition,
  McpToolName,
  PendingConfirmation,
} from '@/types/mcp'

const TOKEN_STORAGE_KEY = 'salespilot_jwt_token'

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
).replace(/\/+$/, '')

export class ApiError extends Error {
  status: number
  detail: unknown

  constructor(message: string, status: number, detail?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
  }
}

export function getStoredAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY)
  } catch {
    return null
  }
}

export function setStoredAuthToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token)
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY)
    }
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }
}

async function apiFetch<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean; timeoutMs?: number } = {}
): Promise<T> {
  const { skipAuth = false, timeoutMs = 25_000, headers, ...rest } = options
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)

  const reqHeaders = new Headers(headers)
  if (!reqHeaders.has('Content-Type') && rest.body && typeof rest.body === 'string') {
    reqHeaders.set('Content-Type', 'application/json')
  }
  if (!skipAuth) {
    const token = getStoredAuthToken()
    if (token) {
      reqHeaders.set('Authorization', `Bearer ${token}`)
    }
  }

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      cache: 'no-store',
      ...rest,
      headers: reqHeaders,
      signal: controller.signal,
    })

    const contentType = response.headers.get('content-type') || ''
    const isJson = contentType.includes('application/json')
    const data = isJson ? await response.json() : await response.text()

    if (!response.ok) {
      let msg = `Request failed with status ${response.status}`
      if (data && typeof data === 'object') {
        const record = data as Record<string, unknown>
        if (typeof record.detail === 'string') {
          msg = record.detail
        } else if (
          record.detail &&
          typeof record.detail === 'object' &&
          typeof (record.detail as Record<string, unknown>).message === 'string'
        ) {
          msg = String((record.detail as Record<string, unknown>).message)
        }
      }
      throw new ApiError(msg, response.status, data)
    }

    return data as T
  } catch (err) {
    if (err instanceof ApiError) {
      throw err
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError('Request timed out. Please try again.', 408)
    }
    throw new ApiError(
      'Unable to reach the SalesPilot API server. Verify the backend is running.',
      0
    )
  } finally {
    window.clearTimeout(timer)
  }
}

export interface BootstrapResponse {
  deals: Deal[]
  contacts: Contact[]
  notes: DealNote[]
  followUps: FollowUp[]
  activities: ActivityEvent[]
  settings: WorkspaceSettings
  aiUsage: AiUsageSummary
}

export interface LoginResponse {
  accessToken: string
  tokenType: string
  expiresAt: string
  user: UserProfile
}

export const api = {
  // Health
  health: () => apiFetch<Record<string, unknown>>('/health', { skipAuth: true }),

  // Auth
  login: (email: string, password: string) =>
    apiFetch<LoginResponse>('/v1/auth/login', {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify({ email, password }),
    }),
  getMe: () => apiFetch<UserProfile>('/v1/auth/me'),
  logout: () => apiFetch<{ loggedOut: boolean }>('/v1/auth/logout', { method: 'POST' }),

  // Workspace
  bootstrap: () => apiFetch<BootstrapResponse>('/v1/workspace/bootstrap'),
  updateSettings: (patch: Partial<WorkspaceSettings>) =>
    apiFetch<WorkspaceSettings>('/v1/workspace/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  getAiUsage: () => apiFetch<AiUsageSummary>('/v1/workspace/ai-usage'),
  resetDemoData: () =>
    apiFetch<Record<string, unknown>>('/v1/workspace/reset-demo', { method: 'POST' }),

  // Deals
  searchDeals: (params: {
    q?: string
    stage?: string
    priority?: string
    contact?: string
    semantic?: boolean
  }) => {
    const sp = new URLSearchParams()
    if (params.q) sp.set('q', params.q)
    if (params.stage && params.stage !== 'all') sp.set('stage', params.stage)
    if (params.priority && params.priority !== 'all') sp.set('priority', params.priority)
    if (params.contact) sp.set('contact', params.contact)
    if (params.semantic !== undefined) sp.set('semantic', String(params.semantic))
    const qs = sp.toString()
    return apiFetch<{ count: number; duplicateContactNames: string[]; deals: Deal[] }>(
      `/v1/deals${qs ? `?${qs}` : ''}`
    )
  },
  createDeal: (payload: {
    agencyName: string
    website?: string
    vertical?: string
    teamSize?: string
    location?: string
    value: number
    stage?: DealStage
    priority?: DealPriority
    owner?: string
    summary?: string
    contactName: string
    contactRole?: string
    contactEmail: string
    contactPhone?: string
  }) =>
    apiFetch<{ deal: Deal; primaryContact: Contact }>('/v1/deals', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateDeal: (dealId: string, patch: Record<string, unknown>) =>
    apiFetch<Deal>(`/v1/deals/${encodeURIComponent(dealId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  updateDealStage: (
    dealId: string,
    payload: { stage: DealStage; closedReason?: string; confirmed: boolean; viaMcp?: boolean }
  ) =>
    apiFetch<Deal>(`/v1/deals/${encodeURIComponent(dealId)}/stage`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  extractNoteFollowUps: (
    dealId: string,
    noteContent: string,
    source: 'manual' | 'mcp_claude' = 'manual'
  ) =>
    apiFetch<ExtractNoteResult>(`/v1/deals/${encodeURIComponent(dealId)}/notes/extract`, {
      method: 'POST',
      body: JSON.stringify({ noteContent, source }),
    }),
  confirmSaveNote: (
    dealId: string,
    payload: {
      content: string
      author?: string
      source: 'manual' | 'mcp_claude'
      confirmationId?: string
      confirmedFollowUps: ExtractedActionItem[]
    }
  ) =>
    apiFetch<{
      note: DealNote
      createdFollowUps: FollowUp[]
      skippedDuplicates: number
      deal: Deal
    }>(`/v1/deals/${encodeURIComponent(dealId)}/notes`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  generatePreCallBrief: (dealId: string) =>
    apiFetch<PreCallBriefResult>(`/v1/deals/${encodeURIComponent(dealId)}/pre-call-brief`, {
      method: 'POST',
    }),

  // Follow-ups
  createFollowUp: (payload: {
    dealId: string
    description: string
    dueDate: string
    owner?: string
  }) =>
    apiFetch<FollowUp>('/v1/followups', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateFollowUp: (
    followUpId: string,
    payload: { completed?: boolean; description?: string; dueDate?: string }
  ) =>
    apiFetch<FollowUp>(`/v1/followups/${encodeURIComponent(followUpId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // MCP Admin
  getMcpConfig: () => apiFetch<McpServerConfig>('/v1/mcp/config'),
  updateMcpStatus: (enabled: boolean) =>
    apiFetch<McpServerConfig>('/v1/mcp/status', {
      method: 'PATCH',
      body: JSON.stringify({ enabled }),
    }),
  generateMcpToken: () =>
    apiFetch<McpTokenCreateResponse>('/v1/mcp/tokens', { method: 'POST' }),
  regenerateMcpToken: () =>
    apiFetch<McpTokenCreateResponse>('/v1/mcp/tokens/regenerate', { method: 'POST' }),
  getMcpTools: () => apiFetch<McpToolDefinition[]>('/v1/mcp/tools'),
  toggleMcpTool: (toolName: McpToolName, enabled: boolean) =>
    apiFetch<McpToolDefinition>(`/v1/mcp/tools/${encodeURIComponent(toolName)}`, {
      method: 'PATCH',
      body: JSON.stringify({ enabled }),
    }),
  testMcpTool: (toolName: McpToolName, args: Record<string, unknown>) =>
    apiFetch<McpExecutionResult>('/v1/mcp/tools/test', {
      method: 'POST',
      body: JSON.stringify({ toolName, arguments: args }),
    }),
  listPendingConfirmations: () =>
    apiFetch<PendingConfirmation[]>('/v1/mcp/confirmations'),
  confirmPendingStageChange: (
    confirmationId: string,
    payload: { stage?: DealStage; closedReason?: string }
  ) =>
    apiFetch<{ confirmationId: string; deal: Deal }>(
      `/v1/mcp/confirmations/${encodeURIComponent(confirmationId)}/confirm-stage`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  cancelPendingConfirmation: (confirmationId: string) =>
    apiFetch<{ id: string; status: string; persisted: boolean }>(
      `/v1/mcp/confirmations/${encodeURIComponent(confirmationId)}/cancel`,
      { method: 'POST' }
    ),
}
