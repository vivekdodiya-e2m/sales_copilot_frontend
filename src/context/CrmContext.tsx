import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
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
import { api, ApiError, getStoredAuthToken, setStoredAuthToken } from '@/services/api'

interface CrmContextValue {
  // Auth
  user: UserProfile | null
  authLoading: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>

  // Data loading & error state
  loading: boolean
  error: string | null
  refreshData: () => Promise<void>
  refreshMcpLive: () => Promise<void>

  // CRM State
  deals: Deal[]
  contacts: Contact[]
  notes: DealNote[]
  followUps: FollowUp[]
  mcpConfig: McpServerConfig
  mcpTools: McpToolDefinition[]
  pendingConfirmations: PendingConfirmation[]
  lastIssuedRawMcpToken: string | null
  settings: WorkspaceSettings
  activities: ActivityEvent[]
  aiUsage: AiUsageSummary

  // Lookups
  getContactById: (id: string) => Contact | undefined
  getDealById: (id: string) => Deal | undefined

  // Mutations (all server-backed)
  createDeal: (payload: {
    agencyName: string
    website?: string
    vertical?: string
    teamSize?: string
    location?: string
    value: number
    stage?: DealStage
    priority?: DealPriority
    summary?: string
    contactName: string
    contactRole?: string
    contactEmail: string
    contactPhone?: string
  }) => Promise<Deal>
  moveDealStage: (
    dealId: string,
    newStage: DealStage,
    closedReason?: string,
    viaMcp?: boolean
  ) => Promise<Deal>
  updateDeal: (
    dealId: string,
    patch: Partial<
      Pick<
        Deal,
        | 'agencyName'
        | 'value'
        | 'priority'
        | 'owner'
        | 'nextFollowUpDate'
        | 'summary'
        | 'website'
        | 'vertical'
        | 'location'
        | 'teamSize'
      >
    >
  ) => Promise<Deal>
  extractNoteFollowUps: (
    dealId: string,
    noteContent: string,
    source?: 'manual' | 'mcp_claude'
  ) => Promise<ExtractNoteResult>
  confirmAndSaveNote: (params: {
    dealId: string
    content: string
    author?: string
    source?: 'manual' | 'mcp_claude'
    confirmationId?: string
    confirmedFollowUps: ExtractedActionItem[]
  }) => Promise<{ noteId: string; createdFollowUpCount: number; skippedDuplicates: number }>
  confirmPendingStageChange: (
    confirmationId: string,
    stage: DealStage,
    closedReason?: string
  ) => Promise<Deal>
  cancelPendingConfirmation: (confirmationId: string) => Promise<void>
  generatePreCallBrief: (dealId: string) => Promise<PreCallBriefResult>
  toggleFollowUpComplete: (followUpId: string) => Promise<void>
  addManualFollowUp: (params: {
    dealId: string
    description: string
    dueDate: string
    owner?: string
  }) => Promise<void>

  // MCP Admin operations
  toggleMcpServerStatus: (connected: boolean) => Promise<void>
  toggleMcpTool: (toolName: McpToolName, enabled: boolean) => Promise<void>
  generateMcpToken: () => Promise<McpTokenCreateResponse>
  regenerateMcpToken: () => Promise<McpTokenCreateResponse>
  executeMcpTool: (
    toolName: McpToolName,
    args: Record<string, unknown>
  ) => Promise<McpExecutionResult>

  // Workspace Settings
  updateSettings: (patch: Partial<WorkspaceSettings>) => Promise<void>
  resetDemoData: () => Promise<void>
}

const DEFAULT_MCP_CONFIG: McpServerConfig = {
  serverName: 'SalesPilot MCP Server',
  status: 'connected',
  protocol: 'Model Context Protocol (2025-03-26)',
  transport: 'Streamable HTTP',
  authMethod: 'Bearer token (SHA-256 hashed)',
  endpointUrl: '',
  tokenMasked: 'No active token',
  hasActiveToken: false,
  tokenCreatedAt: '',
  activeTokenCount: 0,
  pendingConfirmationsCount: 0,
}

const DEFAULT_SETTINGS: WorkspaceSettings = {
  workspaceName: 'Northstar BD Workspace',
  defaultOwner: 'Ananya Menon',
  currency: 'USD',
  fastapiBaseUrl: '',
  requireWonLostConfirmation: true,
  requireNoteExtractionConfirmation: true,
}

const DEFAULT_AI_USAGE: AiUsageSummary = {
  totalCalls: 0,
  groqCalls: 0,
  fallbackCalls: 0,
  totalTokens: 0,
  totalEstimatedCostUsd: 0,
  avgLatencyMs: 0,
  configuredModel: 'openai/gpt-oss-20b',
  groqConfigured: false,
}

const CrmContext = createContext<CrmContextValue | null>(null)

export function CrmProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null)
  const [authLoading, setAuthLoading] = useState(true)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [deals, setDeals] = useState<Deal[]>([])
  const [contacts, setContacts] = useState<Contact[]>([])
  const [notes, setNotes] = useState<DealNote[]>([])
  const [followUps, setFollowUps] = useState<FollowUp[]>([])
  const [mcpConfig, setMcpConfig] = useState<McpServerConfig>(DEFAULT_MCP_CONFIG)
  const [mcpTools, setMcpTools] = useState<McpToolDefinition[]>([])
  const [pendingConfirmations, setPendingConfirmations] = useState<PendingConfirmation[]>([])
  const [lastIssuedRawMcpToken, setLastIssuedRawMcpToken] = useState<string | null>(null)
  const [settings, setSettings] = useState<WorkspaceSettings>(DEFAULT_SETTINGS)
  const [activities, setActivities] = useState<ActivityEvent[]>([])
  const [aiUsage, setAiUsage] = useState<AiUsageSummary>(DEFAULT_AI_USAGE)

  const refreshData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [boot, mcpCfg, tools, pending] = await Promise.all([
        api.bootstrap(),
        api.getMcpConfig(),
        api.getMcpTools(),
        api.listPendingConfirmations(),
      ])
      setDeals(boot.deals)
      setContacts(boot.contacts)
      setNotes(boot.notes)
      setFollowUps(boot.followUps)
      setActivities(boot.activities)
      setSettings(boot.settings)
      setAiUsage(boot.aiUsage)
      setMcpConfig(mcpCfg)
      setMcpTools(tools)
      setPendingConfirmations(pending)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setStoredAuthToken(null)
        setUser(null)
        return
      }
      setError(err instanceof Error ? err.message : 'Failed to load workspace data.')
    } finally {
      setLoading(false)
    }
  }, [])

  const mcpSyncInFlight = useRef(false)

  const refreshMcpLive = useCallback(async () => {
    if (mcpSyncInFlight.current || !getStoredAuthToken()) return
    mcpSyncInFlight.current = true
    try {
      const [mcpCfg, pending] = await Promise.all([
        api.getMcpConfig(),
        api.listPendingConfirmations(),
      ])
      setMcpConfig(mcpCfg)
      setPendingConfirmations(pending)
    } catch {
      // Silent background sync — keep existing state if transiently offline
    } finally {
      mcpSyncInFlight.current = false
    }
  }, [])

  // Keep pending AI approvals synced live across all pages without requiring a browser refresh
  useEffect(() => {
    if (!user) return

    const syncNow = () => {
      void refreshMcpLive()
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncNow()
    }

    window.addEventListener('focus', syncNow)
    document.addEventListener('visibilitychange', onVisibility)
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') syncNow()
    }, 3000)

    return () => {
      window.removeEventListener('focus', syncNow)
      document.removeEventListener('visibilitychange', onVisibility)
      window.clearInterval(timer)
    }
  }, [user, refreshMcpLive])

  // Restore session on initial load
  useEffect(() => {
    let active = true
    async function restoreSession() {
      const token = getStoredAuthToken()
      if (!token) {
        if (active) setAuthLoading(false)
        return
      }
      try {
        const profile = await api.getMe()
        if (!active) return
        setUser(profile)
        await refreshData()
      } catch {
        setStoredAuthToken(null)
        if (active) setUser(null)
      } finally {
        if (active) setAuthLoading(false)
      }
    }
    restoreSession()
    return () => {
      active = false
    }
  }, [refreshData])

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.login(email, password)
      setStoredAuthToken(res.accessToken)
      setUser(res.user)
      await refreshData()
    },
    [refreshData]
  )

  const logout = useCallback(async () => {
    try {
      await api.logout()
    } catch {
      // Clear local session regardless of network outcome
    }
    setStoredAuthToken(null)
    setUser(null)
    setDeals([])
    setContacts([])
    setNotes([])
    setFollowUps([])
    setActivities([])
    setPendingConfirmations([])
    setLastIssuedRawMcpToken(null)
  }, [])

  const contactMap = useMemo(() => new Map(contacts.map((c) => [c.id, c])), [contacts])
  const dealMap = useMemo(() => new Map(deals.map((d) => [d.id, d])), [deals])

  const getContactById = useCallback((id: string) => contactMap.get(id), [contactMap])
  const getDealById = useCallback((id: string) => dealMap.get(id), [dealMap])

  const createDeal = useCallback(
    async (payload: Parameters<CrmContextValue['createDeal']>[0]) => {
      const res = await api.createDeal(payload)
      await refreshData()
      return res.deal
    },
    [refreshData]
  )

  const moveDealStage = useCallback(
    async (dealId: string, newStage: DealStage, closedReason?: string, viaMcp = false) => {
      const updated = await api.updateDealStage(dealId, {
        stage: newStage,
        closedReason,
        confirmed: true,
        viaMcp,
      })
      await refreshData()
      return updated
    },
    [refreshData]
  )

  const updateDeal = useCallback(
    async (
      dealId: string,
      patch: Partial<
        Pick<
          Deal,
          | 'agencyName'
          | 'value'
          | 'priority'
          | 'owner'
          | 'nextFollowUpDate'
          | 'summary'
          | 'website'
          | 'vertical'
          | 'location'
          | 'teamSize'
        >
      >
    ) => {
      const updated = await api.updateDeal(dealId, patch)
      await refreshData()
      return updated
    },
    [refreshData]
  )

  const extractNoteFollowUps = useCallback(
    async (dealId: string, noteContent: string, source: 'manual' | 'mcp_claude' = 'manual') => {
      const result = await api.extractNoteFollowUps(dealId, noteContent, source)
      // Refresh usage metrics & pending confirmations in the background
      api.getAiUsage().then(setAiUsage).catch(() => {})
      api.listPendingConfirmations().then(setPendingConfirmations).catch(() => {})
      api.getMcpConfig().then(setMcpConfig).catch(() => {})
      return result
    },
    []
  )

  const confirmAndSaveNote = useCallback(
    async (params: {
      dealId: string
      content: string
      author?: string
      source?: 'manual' | 'mcp_claude'
      confirmationId?: string
      confirmedFollowUps: ExtractedActionItem[]
    }) => {
      const res = await api.confirmSaveNote(params.dealId, {
        content: params.content,
        author: params.author,
        source: params.source ?? 'manual',
        confirmationId: params.confirmationId,
        confirmedFollowUps: params.confirmedFollowUps,
      })
      await refreshData()
      return {
        noteId: res.note.id,
        createdFollowUpCount: res.createdFollowUps.length,
        skippedDuplicates: res.skippedDuplicates,
      }
    },
    [refreshData]
  )

  const confirmPendingStageChange = useCallback(
    async (confirmationId: string, stage: DealStage, closedReason?: string) => {
      const res = await api.confirmPendingStageChange(confirmationId, { stage, closedReason })
      await refreshData()
      return res.deal
    },
    [refreshData]
  )

  const cancelPendingConfirmation = useCallback(async (confirmationId: string) => {
    await api.cancelPendingConfirmation(confirmationId)
    const [pending, cfg] = await Promise.all([
      api.listPendingConfirmations(),
      api.getMcpConfig(),
    ])
    setPendingConfirmations(pending)
    setMcpConfig(cfg)
  }, [])

  const generatePreCallBrief = useCallback(async (dealId: string) => {
    const res = await api.generatePreCallBrief(dealId)
    api.getAiUsage().then(setAiUsage).catch(() => {})
    return res
  }, [])

  const toggleFollowUpComplete = useCallback(
    async (followUpId: string) => {
      const existing = followUps.find((f) => f.id === followUpId)
      if (!existing) return
      await api.updateFollowUp(followUpId, { completed: !existing.completed })
      await refreshData()
    },
    [followUps, refreshData]
  )

  const addManualFollowUp = useCallback(
    async (params: { dealId: string; description: string; dueDate: string; owner?: string }) => {
      await api.createFollowUp(params)
      await refreshData()
    },
    [refreshData]
  )

  const toggleMcpServerStatus = useCallback(async (connected: boolean) => {
    const updated = await api.updateMcpStatus(connected)
    setMcpConfig(updated)
  }, [])

  const toggleMcpTool = useCallback(async (toolName: McpToolName, enabled: boolean) => {
    const updated = await api.toggleMcpTool(toolName, enabled)
    setMcpTools((prev) => prev.map((t) => (t.name === toolName ? updated : t)))
  }, [])

  const generateMcpToken = useCallback(async () => {
    const created = await api.generateMcpToken()
    setLastIssuedRawMcpToken(created.rawToken)
    const cfg = await api.getMcpConfig()
    setMcpConfig(cfg)
    return created
  }, [])

  const regenerateMcpToken = useCallback(async () => {
    const created = await api.regenerateMcpToken()
    setLastIssuedRawMcpToken(created.rawToken)
    const cfg = await api.getMcpConfig()
    setMcpConfig(cfg)
    return created
  }, [])

  const executeMcpTool = useCallback(
    async (toolName: McpToolName, args: Record<string, unknown>) => {
      const result = await api.testMcpTool(toolName, args)
      // Sync usage, activities, and staged confirmations
      api.listPendingConfirmations().then(setPendingConfirmations).catch(() => {})
      api.getMcpConfig().then(setMcpConfig).catch(() => {})
      api.getAiUsage().then(setAiUsage).catch(() => {})
      return result
    },
    []
  )

  const updateSettings = useCallback(async (patch: Partial<WorkspaceSettings>) => {
    const updated = await api.updateSettings(patch)
    setSettings(updated)
  }, [])

  const resetDemoData = useCallback(async () => {
    await api.resetDemoData()
    setLastIssuedRawMcpToken(null)
    await refreshData()
  }, [refreshData])

  const value = useMemo<CrmContextValue>(
    () => ({
      user,
      authLoading,
      login,
      logout,
      loading,
      error,
      refreshData,
      refreshMcpLive,
      deals,
      contacts,
      notes,
      followUps,
      mcpConfig,
      mcpTools,
      pendingConfirmations,
      lastIssuedRawMcpToken,
      settings,
      activities,
      aiUsage,
      getContactById,
      getDealById,
      createDeal,
      moveDealStage,
      updateDeal,
      extractNoteFollowUps,
      confirmAndSaveNote,
      confirmPendingStageChange,
      cancelPendingConfirmation,
      generatePreCallBrief,
      toggleFollowUpComplete,
      addManualFollowUp,
      toggleMcpServerStatus,
      toggleMcpTool,
      generateMcpToken,
      regenerateMcpToken,
      executeMcpTool,
      updateSettings,
      resetDemoData,
    }),
    [
      user,
      authLoading,
      login,
      logout,
      loading,
      error,
      refreshData,
      refreshMcpLive,
      deals,
      contacts,
      notes,
      followUps,
      mcpConfig,
      mcpTools,
      pendingConfirmations,
      lastIssuedRawMcpToken,
      settings,
      activities,
      aiUsage,
      getContactById,
      getDealById,
      createDeal,
      moveDealStage,
      updateDeal,
      extractNoteFollowUps,
      confirmAndSaveNote,
      confirmPendingStageChange,
      cancelPendingConfirmation,
      generatePreCallBrief,
      toggleFollowUpComplete,
      addManualFollowUp,
      toggleMcpServerStatus,
      toggleMcpTool,
      generateMcpToken,
      regenerateMcpToken,
      executeMcpTool,
      updateSettings,
      resetDemoData,
    ]
  )

  return <CrmContext.Provider value={value}>{children}</CrmContext.Provider>
}

export function useCrm() {
  const ctx = useContext(CrmContext)
  if (!ctx) {
    throw new Error('useCrm must be used within CrmProvider')
  }
  return ctx
}
