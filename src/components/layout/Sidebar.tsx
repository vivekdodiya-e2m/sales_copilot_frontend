import { NavLink, useNavigate } from 'react-router-dom'
import {
  CalendarClock,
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

interface SidebarProps {
  onNavigate?: () => void
}

/** Mobile navigation drawer rendered inside Sheet on viewports < lg. */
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
    {
      to: '/mcp-admin',
      label: 'MCP Console',
      icon: Cpu,
      statusConnected: mcpConfig.status === 'connected',
    },
    { to: '/settings', label: 'Settings', icon: Settings },
  ]

  const handleReset = async () => {
    try {
      await resetDemoData()
      toast({
        title: 'Demo dataset restored',
        description: 'PostgreSQL seed dataset has been reset.',
        variant: 'success',
      })
      onNavigate?.()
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
    toast({ title: 'Signed out', description: 'Your SalesPilot session has ended.' })
  }

  return (
    <aside className="flex h-full w-full flex-col bg-rail text-rail-foreground">
      <div className="border-b border-rail-border px-5 py-4">
        <p className="font-display text-xl font-medium tracking-[-0.02em]">
          Sales<span className="italic font-normal text-[#A8D5C2]">Pilot</span>
        </p>
        <p className="mt-0.5 truncate text-[11px] text-rail-muted">{settings.workspaceName}</p>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {workspaceNav.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  'flex items-center justify-between rounded-sm px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-white/10 text-rail-foreground'
                    : 'text-rail-muted hover:bg-white/[0.05] hover:text-rail-foreground'
                )
              }
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </span>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span className="rounded-sm bg-signal px-1.5 py-0.5 font-mono text-[10px] text-signal-foreground">
                  {item.badge}
                </span>
              )}
              {typeof item.statusConnected === 'boolean' && (
                <span
                  className={cn(
                    'h-2 w-2 rounded-full',
                    item.statusConnected ? 'bg-[#6FCF97]' : 'bg-rail-muted/40'
                  )}
                />
              )}
            </NavLink>
          )
        })}
      </nav>

      <div className="border-t border-rail-border p-4 space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-rail-border bg-white/[0.06] font-mono text-xs font-medium">
            {getInitials(user?.fullName || 'AM')}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-medium">{user?.fullName || 'Workspace User'}</p>
            <p className="truncate font-mono text-[10.5px] text-rail-muted">{user?.email}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {user?.role === 'admin' && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-sm border border-rail-border px-2.5 py-1.5 text-xs text-rail-muted hover:bg-white/10 hover:text-rail-foreground"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset demo
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              navigate('/login')
              handleLogout()
            }}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-sm border border-rail-border px-2.5 py-1.5 text-xs text-rail-muted hover:bg-white/10 hover:text-rail-foreground"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </div>
    </aside>
  )
}
