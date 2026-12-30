import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  Bell,
  Building2,
  CalendarClock,
  ChevronRight,
  Menu,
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
  const location = useLocation()
  const navigate = useNavigate()
  const params = useParams<{ dealId?: string }>()
  const { user, deals, contacts, followUps, activities, getDealById, resetDemoData, logout } = useCrm()
  const { toast } = useToast()

  const [searchQuery, setSearchQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const searchContainerRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  // Close search dropdown on outside click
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

  // Keyboard shortcut Cmd/Ctrl + K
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

  const breadcrumb = useMemo(() => {
    const path = location.pathname
    if (path.startsWith('/deals/') && params.dealId) {
      const deal = getDealById(params.dealId)
      return {
        section: 'Workspace',
        parent: { label: 'Pipeline', to: '/pipeline' },
        title: deal ? deal.agencyName : params.dealId,
      }
    }
    if (path.startsWith('/follow-ups')) {
      return { section: 'Workspace', title: 'Follow-ups' }
    }
    if (path.startsWith('/contacts')) {
      return { section: 'Workspace', title: 'Contacts' }
    }
    if (path.startsWith('/mcp-admin')) {
      return { section: 'Integrations', title: 'MCP Admin' }
    }
    if (path.startsWith('/settings')) {
      return { section: 'Workspace', title: 'Settings' }
    }
    return { section: 'Workspace', title: 'Pipeline' }
  }, [location.pathname, params.dealId, getDealById])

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

  const overdueFollowUps = useMemo(
    () =>
      followUps
        .filter((f) => !f.completed && getDaysDiffFromToday(f.dueDate) < 0)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [followUps]
  )

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-border bg-white/95 px-4 lg:px-6 backdrop-blur-sm">
      {/* Left: Mobile trigger + Breadcrumb */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="inline-flex lg:hidden h-8 w-8 items-center justify-center rounded-md border border-border text-slate-600 hover:bg-slate-50"
          aria-label="Open navigation"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-1.5 text-xs min-w-0">
          <span className="hidden sm:inline text-slate-400 font-medium">{breadcrumb.section}</span>
          <ChevronRight className="hidden sm:inline h-3.5 w-3.5 text-slate-300 shrink-0" />
          {breadcrumb.parent && (
            <>
              <Link
                to={breadcrumb.parent.to}
                className="text-slate-500 hover:text-slate-900 font-medium transition-colors"
              >
                {breadcrumb.parent.label}
              </Link>
              <ChevronRight className="h-3.5 w-3.5 text-slate-300 shrink-0" />
            </>
          )}
          <h1 className="truncate text-sm font-semibold text-slate-900">{breadcrumb.title}</h1>
        </div>
      </div>

      {/* Right: Global Search + Notifications + User Avatar */}
      <div className="flex items-center gap-2.5">
        <div ref={searchContainerRef} className="relative w-48 sm:w-64 md:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value)
              setSearchOpen(true)
            }}
            placeholder="Search deals, contacts..."
            className="h-8 w-full rounded-md border border-border bg-slate-50/70 pl-8 pr-12 text-xs text-slate-900 placeholder:text-slate-400 transition-colors focus:border-primary focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/15"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
            >
              <X className="h-3 w-3" />
            </button>
          ) : (
            <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-400 sm:inline-block">
              ⌘K
            </kbd>
          )}

          {searchOpen && searchQuery.trim().length > 0 && (
            <div className="absolute right-0 mt-1.5 w-[340px] sm:w-[400px] overflow-hidden rounded-lg border border-border bg-white shadow-dropdown z-50">
              {!hasResults ? (
                <div className="px-4 py-6 text-center text-xs text-slate-500">
                  No deals, contacts, or follow-ups matching &ldquo;{searchQuery}&rdquo;.
                </div>
              ) : (
                <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
                  {searchResults.deals.length > 0 && (
                    <div className="p-2">
                      <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Deals
                      </p>
                      {searchResults.deals.map((deal) => (
                        <button
                          key={deal.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false)
                            setSearchQuery('')
                            navigate(`/deals/${deal.id}`)
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left hover:bg-slate-50"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-medium text-slate-900">
                                {deal.agencyName}
                              </p>
                              <p className="text-[11px] text-slate-500 font-mono">{deal.id}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs font-medium text-slate-700 tabular-nums">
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
                      <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Contacts
                      </p>
                      {searchResults.contacts.map((contact) => (
                        <button
                          key={contact.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false)
                            setSearchQuery('')
                            navigate(`/contacts?q=${encodeURIComponent(contact.name)}`)
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left hover:bg-slate-50"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <User className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-medium text-slate-900">
                                {contact.name}
                              </p>
                              <p className="truncate text-[11px] text-slate-500">
                                {contact.agencyName} · {contact.email}
                              </p>
                            </div>
                          </div>
                          <span className="font-mono text-[10px] text-slate-400 shrink-0">
                            {contact.dealId}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.followUps.length > 0 && (
                    <div className="p-2">
                      <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Open Follow-ups
                      </p>
                      {searchResults.followUps.map((fu) => (
                        <button
                          key={fu.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false)
                            setSearchQuery('')
                            navigate(`/deals/${fu.dealId}`)
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left hover:bg-slate-50"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <CalendarClock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <div className="min-w-0">
                              <p className="truncate text-xs text-slate-800">{fu.description}</p>
                              <p className="truncate text-[11px] text-slate-500">
                                {fu.agencyName} · {fu.contactName}
                              </p>
                            </div>
                          </div>
                          <span className="text-[11px] text-slate-500 shrink-0">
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
              className="relative inline-flex h-8 w-8 items-center justify-center rounded-md border border-transparent text-slate-500 transition-colors hover:border-border hover:bg-slate-50 hover:text-slate-900"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {overdueFollowUps.length > 0 && (
                <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-rose-500" />
              )}
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-80 sm:w-96">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <p className="text-xs font-semibold text-slate-900">Notifications</p>
              <span className="text-[11px] text-rose-600 font-medium">
                {overdueFollowUps.length} overdue
              </span>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
              {overdueFollowUps.slice(0, 3).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(`/deals/${item.dealId}`)}
                  className="flex w-full flex-col gap-0.5 px-4 py-2.5 text-left hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-900 truncate">
                      {item.agencyName}
                    </span>
                    <span className="text-[10px] font-medium text-rose-600 shrink-0">
                      Due {formatShortDate(item.dueDate)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 line-clamp-1">{item.description}</p>
                </button>
              ))}
              {activities.slice(0, 3).map((act) => (
                <div
                  key={act.id}
                  className={cn(
                    'px-4 py-2.5 text-left',
                    act.dealId && 'cursor-pointer hover:bg-slate-50'
                  )}
                  onClick={() => act.dealId && navigate(`/deals/${act.dealId}`)}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-800">{act.title}</span>
                    <span className="text-[10px] text-slate-400 shrink-0">{act.timestamp}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500">{act.detail}</p>
                </div>
              ))}
            </div>
            <div className="border-t border-border px-4 py-2 bg-slate-50/70">
              <Link
                to="/follow-ups"
                className="text-xs font-medium text-primary hover:underline"
              >
                View all follow-ups →
              </Link>
            </div>
          </PopoverContent>
        </Popover>

        {/* User avatar dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-800 text-[11px] font-semibold text-white transition-opacity hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-ring"
              aria-label="User menu"
            >
              {getInitials(user?.fullName || 'AM')}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuLabel>{user?.fullName || 'Workspace User'}</DropdownMenuLabel>
            <DropdownMenuItem onClick={() => navigate('/settings')}>
              <Settings className="h-3.5 w-3.5 text-slate-400" />
              Workspace settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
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
                Reset demo data
              </DropdownMenuItem>
            )}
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
