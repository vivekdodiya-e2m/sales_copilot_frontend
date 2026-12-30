import { NavLink, useNavigate } from 'react-router-dom'
import {
  CalendarClock,
  ChevronDown,
  Cpu,
  Kanban,
  LogOut,
  RotateCcw,
  Settings,
  Users,
} from 'lucide-react'
import { useCrm } from '@/context/CrmContext'
import { useToast } from '@/components/ui/toast'
import { cn, getDaysDiffFromToday, getInitials } from '@/lib/utils'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

interface SidebarProps {
  onNavigate?: () => void
}

export function Sidebar({ onNavigate }: SidebarProps) {
  const { user, followUps, mcpConfig, settings, resetDemoData, logout } = useCrm()
  const { toast } = useToast()
  const navigate = useNavigate()

  const overdueCount = followUps.filter(
    (f) => !f.completed && getDaysDiffFromToday(f.dueDate) < 0
  ).length

  const workspaceNav = [
    { to: '/pipeline', label: 'Pipeline', icon: Kanban },
    { to: '/follow-ups', label: 'Follow-ups', icon: CalendarClock, badge: overdueCount },
    { to: '/contacts', label: 'Contacts', icon: Users },
  ]

  const integrationsNav = [
    {
      to: '/mcp-admin',
      label: 'MCP Admin',
      icon: Cpu,
      statusConnected: mcpConfig.status === 'connected',
    },
  ]

  const handleReset = async () => {
    try {
      await resetDemoData()
      toast({
        title: 'Demo dataset restored',
        description: 'PostgreSQL seed dataset (25 deals, contacts & follow-ups) has been reset.',
        variant: 'success',
      })
    } catch (err) {
      toast({
        title: 'Reset failed',
        description: err instanceof Error ? err.message : 'Unable to reset demo data.',
        variant: 'destructive',
      })
    }
  }

  const handleLogout = async () => {
    await logout()
    toast({
      title: 'Signed out',
      description: 'Your SalesPilot session has ended.',
    })
  }

  const userName = user?.fullName || 'Workspace User'
  const userTitle = user?.title || 'Member'
  const userEmail = user?.email || ''

  return (
    <aside className="flex h-full w-60 flex-col border-r border-border bg-white">
      {/* Brand header */}
      <div className="flex h-14 items-center gap-2.5 border-b border-border px-4">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-white shadow-subtle">
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 18L10 6l4 7 6-9" />
            <circle cx="20" cy="4" r="1.5" fill="currentColor" />
          </svg>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold tracking-tight text-slate-900 leading-none">
            SalesPilot
          </p>
          <p className="mt-0.5 truncate text-[11px] text-slate-500">
            {settings.workspaceName}
          </p>
        </div>
      </div>

      {/* Main navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div>
          <p className="px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Workspace
          </p>
          <div className="space-y-0.5">
            {workspaceNav.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn(
                      'group flex items-center justify-between rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors',
                      isActive
                        ? 'bg-indigo-50/90 text-indigo-700'
                        : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className="flex items-center gap-2.5">
                        <Icon
                          className={cn(
                            'h-4 w-4 shrink-0',
                            isActive ? 'text-indigo-600' : 'text-slate-400 group-hover:text-slate-600'
                          )}
                        />
                        {item.label}
                      </span>
                      {typeof item.badge === 'number' && item.badge > 0 && (
                        <span
                          className={cn(
                            'rounded px-1.5 py-0.5 text-[11px] font-semibold tabular-nums',
                            isActive
                              ? 'bg-indigo-100 text-indigo-700'
                              : 'bg-rose-50 text-rose-700 border border-rose-200/80'
                          )}
                          title={`${item.badge} overdue follow-ups`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              )
            })}
          </div>
        </div>

        <div>
          <p className="px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Integrations
          </p>
          <div className="space-y-0.5">
            {integrationsNav.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn(
                      'group flex items-center justify-between rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors',
                      isActive
                        ? 'bg-indigo-50/90 text-indigo-700'
                        : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className="flex items-center gap-2.5">
                        <Icon
                          className={cn(
                            'h-4 w-4 shrink-0',
                            isActive ? 'text-indigo-600' : 'text-slate-400 group-hover:text-slate-600'
                          )}
                        />
                        {item.label}
                      </span>
                      <span className="flex items-center gap-1.5">
                        {mcpConfig.pendingConfirmationsCount > 0 && (
                          <span className="rounded bg-amber-100 px-1.5 py-0 text-[10px] font-semibold text-amber-800">
                            {mcpConfig.pendingConfirmationsCount}
                          </span>
                        )}
                        <span
                          className={cn(
                            'h-2 w-2 rounded-full',
                            item.statusConnected ? 'bg-emerald-500' : 'bg-slate-300'
                          )}
                          title={
                            item.statusConnected
                              ? 'MCP Server: Connected'
                              : 'MCP Server: Disconnected'
                          }
                        />
                      </span>
                    </>
                  )}
                </NavLink>
              )
            })}
          </div>
        </div>
      </nav>

      {/* Bottom section: Workspace settings + User profile */}
      <div className="border-t border-border p-3 space-y-2">
        <NavLink
          to="/settings"
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors',
              isActive
                ? 'bg-indigo-50/90 text-indigo-700'
                : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
            )
          }
        >
          <Settings className="h-3.5 w-3.5 text-slate-400" />
          Workspace settings
        </NavLink>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex w-full items-center gap-2.5 rounded-md border border-transparent px-2 py-1.5 text-left transition-colors hover:border-border hover:bg-slate-50 focus:outline-none"
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-800 text-[11px] font-semibold text-white">
                {getInitials(userName)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-slate-900">{userName}</p>
                <p className="truncate text-[11px] text-slate-500">{userTitle}</p>
              </div>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" side="top" className="w-56">
            <DropdownMenuLabel>Account</DropdownMenuLabel>
            <div className="px-2 py-1.5">
              <p className="text-xs font-medium text-slate-900">{userName}</p>
              <p className="text-[11px] text-slate-500">{userEmail}</p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => {
                onNavigate?.()
                navigate('/settings')
              }}
            >
              <Settings className="h-3.5 w-3.5 text-slate-400" />
              Workspace settings
            </DropdownMenuItem>
            {user?.role === 'admin' && (
              <DropdownMenuItem onClick={handleReset}>
                <RotateCcw className="h-3.5 w-3.5 text-slate-400" />
                Reset demo data
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout}>
              <LogOut className="h-3.5 w-3.5 text-slate-400" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </aside>
  )
}
