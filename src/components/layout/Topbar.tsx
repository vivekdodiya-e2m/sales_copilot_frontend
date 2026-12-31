import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  Bell,
  Building2,
  CalendarClock,
  Menu,
  RotateCcw,
  Search,
  Settings,
  User,
  X,
} from 'lucide-react'
import { useCrm } from '@/context/CrmContext'
import { useToast } from '@/components/ui/toast'
import { cn, formatCurrency, formatShortDate, getDaysDiffFromToday, getInitials } from '@/lib/utils'
import { StageBadge } from '@/components/crm/StageBadge'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

interface TopbarProps {
  onOpenMobileMenu: () => void
}

export function Topbar({ onOpenMobileMenu }: TopbarProps) {
  const navigate = useNavigate()
  const { user, deals, contacts, followUps, activities, mcpConfig, settings, resetDemoData, logout } =
    useCrm()
  const { toast } = useToast()

  const [searchQuery, setSearchQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const searchContainerRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchOpen(false)
      }
    }
    document.addEventListener('mousedown', onMouseDown)
    return () => document.removeEventListener('mousedown', onMouseDown)
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        searchInputRef.current?.focus()
        setSearchOpen(true)
      } else if (e.key === 'Escape') {
        setSearchOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const overdueFollowUps = useMemo(
    () =>
      followUps
        .filter((f) => !f.completed && getDaysDiffFromToday(f.dueDate) < 0)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [followUps]
  )

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return { deals: [], contacts: [], followUps: [] }

    return {
      deals: deals
        .filter(
          (d) =>
            d.agencyName.toLowerCase().includes(q) ||
            d.id.toLowerCase().includes(q) ||
            d.vertical.toLowerCase().includes(q)
        )
        .slice(0, 5),
      contacts: contacts
        .filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.agencyName.toLowerCase().includes(q) ||
            c.email.toLowerCase().includes(q)
        )
        .slice(0, 5),
      followUps: followUps
        .filter(
          (f) =>
            !f.completed &&
            (f.description.toLowerCase().includes(q) ||
              f.agencyName.toLowerCase().includes(q) ||
              f.contactName.toLowerCase().includes(q))
        )
        .slice(0, 4),
    }
  }, [searchQuery, deals, contacts, followUps])

  const hasResults =
    searchResults.deals.length > 0 ||
    searchResults.contacts.length > 0 ||
    searchResults.followUps.length > 0

  const navLinks = [
    { to: '/pipeline', label: 'Pipeline' },
    {
      to: '/follow-ups',
      label: 'Follow-ups',
      badge: overdueFollowUps.length > 0 ? overdueFollowUps.length : undefined,
      badgeTone: 'signal' as const,
    },
    { to: '/contacts', label: 'Contacts' },
    {
      to: '/mcp-admin',
      label: 'MCP Console',
      dot: mcpConfig.status === 'connected',
      badge: mcpConfig.pendingConfirmationsCount > 0 ? mcpConfig.pendingConfirmationsCount : undefined,
      badgeTone: 'amber' as const,
    },
    { to: '/settings', label: 'Settings' },
  ]

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-rail-border bg-rail px-4 text-rail-foreground lg:px-6">
      {/* Left: Mobile trigger + Editorial Brand Wordmark + Primary Horizontal Nav */}
      <div className="flex items-center gap-5 min-w-0">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="inline-flex lg:hidden h-8 w-8 items-center justify-center rounded-sm border border-rail-border text-rail-foreground/80 hover:bg-white/10 hover:text-rail-foreground"
            aria-label="Open navigation"
          >
            <Menu className="h-4 w-4" />
          </button>

          <Link to="/pipeline" className="flex items-center gap-2.5 group">
            <span className="flex h-6 w-6 items-center justify-center rounded-sm bg-[#7ED1AE]/15 border border-[#7ED1AE]/35 text-[#7ED1AE]">
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
                <rect x="1.5" y="9" width="3" height="5.5" fill="currentColor" opacity="0.55" />
                <rect x="6.5" y="5.5" width="3" height="9" fill="currentColor" opacity="0.8" />
                <rect x="11.5" y="2" width="3" height="12.5" fill="currentColor" />
              </svg>
            </span>
            <span className="font-display text-[16px] font-extrabold tracking-[-0.03em] text-rail-foreground">
              SalesPilot
            </span>
            <span className="hidden xl:inline-block h-3.5 w-px bg-rail-border" />
            <span className="hidden xl:inline-block max-w-[155px] truncate font-mono text-[10.5px] text-rail-muted">
              {settings.workspaceName}
            </span>
          </Link>
        </div>

        {/* Desktop primary navigation bar */}
        <nav aria-label="Main navigation" className="hidden lg:flex h-14 items-stretch gap-1">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'relative inline-flex items-center gap-2 px-3 text-[12.5px] font-medium transition-colors',
                  isActive
                    ? 'text-rail-foreground after:absolute after:inset-x-2 after:bottom-0 after:h-[2px] after:bg-[#7ED1AE]'
                    : 'text-rail-muted hover:text-rail-foreground'
                )
              }
            >
              <span>{item.label}</span>
              {typeof item.dot === 'boolean' && (
                <span
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    item.dot ? 'bg-[#6FCF97]' : 'bg-rail-muted/50'
                  )}
                  title={item.dot ? 'MCP Server Online' : 'MCP Server Offline'}
                />
              )}
              {typeof item.badge === 'number' && (
                <span
                  className={cn(
                    'rounded-sm px-1.5 py-0 font-mono text-[10px] font-medium leading-4 tabular-nums',
                    item.badgeTone === 'signal'
                      ? 'bg-signal text-signal-foreground'
                      : 'bg-[#9A5B13] text-[#FDF8EE]'
                  )}
                >
                  {item.badge}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Right: Command Search + Notifications + Account */}
      <div className="flex items-center gap-2.5">
        <div ref={searchContainerRef} className="relative w-44 sm:w-60 md:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-rail-muted" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value)
              setSearchOpen(true)
            }}
            placeholder="Find deal or contact…"
            className="h-8 w-full rounded-sm border border-rail-border bg-white/[0.06] pl-8 pr-11 text-xs text-rail-foreground placeholder:text-rail-muted/80 transition-colors focus:border-[#7EC4A7] focus:bg-white/[0.1] focus:outline-none"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-rail-muted hover:text-rail-foreground"
            >
              <X className="h-3 w-3" />
            </button>
          ) : (
            <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded-[2px] border border-rail-border px-1 py-0.5 font-mono text-[9.5px] text-rail-muted sm:inline-block">
              ⌘K
            </kbd>
          )}

          {searchOpen && searchQuery.trim().length > 0 && (
            <div className="absolute right-0 mt-2 w-[340px] sm:w-[410px] overflow-hidden rounded-md border border-border-strong bg-popover text-popover-foreground shadow-dropdown z-50">
              {!hasResults ? (
                <div className="px-4 py-6 text-center text-xs text-muted-foreground">
                  No deals, contacts, or follow-ups matching &ldquo;{searchQuery}&rdquo;.
                </div>
              ) : (
                <div className="max-h-96 overflow-y-auto divide-y divide-border">
                  {searchResults.deals.length > 0 && (
                    <div className="p-2">
                      <p className="px-2 py-1 ledger-label">Deals</p>
                      {searchResults.deals.map((deal) => (
                        <button
                          key={deal.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false)
                            setSearchQuery('')
                            navigate(`/deals/${deal.id}`)
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-left hover:bg-surface-recessed"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Building2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-medium text-foreground">
                                {deal.agencyName}
                              </p>
                              <p className="text-[11px] text-muted-foreground font-mono">
                                {deal.id}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono text-xs font-medium text-foreground tabular-nums">
                              {formatCurrency(deal.value)}
                            </span>
                            <StageBadge stage={deal.stage} className="text-[10px] px-1.5" />
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.contacts.length > 0 && (
                    <div className="p-2">
                      <p className="px-2 py-1 ledger-label">Contacts</p>
                      {searchResults.contacts.map((contact) => (
                        <button
                          key={contact.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false)
                            setSearchQuery('')
                            navigate(`/contacts?q=${encodeURIComponent(contact.name)}`)
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-left hover:bg-surface-recessed"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <User className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-medium text-foreground">
                                {contact.name}
                              </p>
                              <p className="truncate text-[11px] text-muted-foreground">
                                {contact.agencyName} · {contact.email}
                              </p>
                            </div>
                          </div>
                          <span className="font-mono text-[10px] text-muted-foreground shrink-0">
                            {contact.dealId}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.followUps.length > 0 && (
                    <div className="p-2">
                      <p className="px-2 py-1 ledger-label">Open Follow-ups</p>
                      {searchResults.followUps.map((fu) => (
                        <button
                          key={fu.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false)
                            setSearchQuery('')
                            navigate(`/deals/${fu.dealId}`)
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-left hover:bg-surface-recessed"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <CalendarClock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            <div className="min-w-0">
                              <p className="truncate text-xs text-foreground">{fu.description}</p>
                              <p className="truncate text-[11px] text-muted-foreground">
                                {fu.agencyName} · {fu.contactName}
                              </p>
                            </div>
                          </div>
                          <span className="font-mono text-[11px] text-muted-foreground shrink-0">
                            {formatShortDate(fu.dueDate)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Notifications popover */}
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="relative inline-flex h-8 w-8 items-center justify-center rounded-sm border border-transparent text-rail-muted transition-colors hover:border-rail-border hover:bg-white/[0.06] hover:text-rail-foreground"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {overdueFollowUps.length > 0 && (
                <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-signal" />
              )}
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-80 sm:w-96">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <p className="text-xs font-semibold text-foreground">Activity &amp; Alerts</p>
              <span className="font-mono text-[11px] text-signal font-medium">
                {overdueFollowUps.length} overdue
              </span>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-border">
              {overdueFollowUps.slice(0, 3).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(`/deals/${item.dealId}`)}
                  className="flex w-full flex-col gap-0.5 px-4 py-2.5 text-left hover:bg-surface-recessed transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-foreground truncate">
                      {item.agencyName}
                    </span>
                    <span className="font-mono text-[10px] font-medium text-signal shrink-0">
                      Due {formatShortDate(item.dueDate)}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground line-clamp-1">
                    {item.description}
                  </p>
                </button>
              ))}
              {activities.slice(0, 3).map((act) => (
                <div
                  key={act.id}
                  className={cn(
                    'px-4 py-2.5 text-left',
                    act.dealId && 'cursor-pointer hover:bg-surface-recessed'
                  )}
                  onClick={() => act.dealId && navigate(`/deals/${act.dealId}`)}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-foreground">{act.title}</span>
                    <span className="font-mono text-[10px] text-muted-foreground shrink-0">
                      {act.timestamp}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">{act.detail}</p>
                </div>
              ))}
            </div>
            <div className="border-t border-border px-4 py-2 bg-background/60">
              <Link
                to="/follow-ups"
                className="text-xs font-medium text-primary hover:underline"
              >
                Open follow-up queue →
              </Link>
            </div>
          </PopoverContent>
        </Popover>

        {/* Account menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex h-8 items-center gap-2 rounded-sm border border-rail-border bg-white/[0.06] px-2 text-xs text-rail-foreground transition-colors hover:bg-white/[0.12] focus:outline-none focus:ring-2 focus:ring-[#7EC4A7]"
              aria-label="User menu"
            >
              <span className="font-mono text-[11px] font-medium">
                {getInitials(user?.fullName || 'AM')}
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <div className="space-y-0.5">
                <p className="text-xs font-medium text-foreground">
                  {user?.fullName || 'Workspace User'}
                </p>
                <p className="font-mono text-[10.5px] font-normal text-muted-foreground">
                  {user?.email}
                </p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => navigate('/settings')}>
              <Settings className="h-3.5 w-3.5 text-muted-foreground" />
              Workspace settings
            </DropdownMenuItem>
            {user?.role === 'admin' && (
              <DropdownMenuItem
                onClick={async () => {
                  try {
                    await resetDemoData()
                    toast({
                      title: 'Demo dataset reset',
                      description: 'Pipeline, contacts, follow-ups, and MCP config restored.',
                    })
                  } catch (err) {
                    toast({
                      title: 'Reset failed',
                      description: err instanceof Error ? err.message : 'Unable to reset data.',
                      variant: 'destructive',
                    })
                  }
                }}
              >
                <RotateCcw className="h-3.5 w-3.5 text-muted-foreground" />
                Reset demo data
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={async () => {
                await logout()
                toast({ title: 'Signed out' })
              }}
            >
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
