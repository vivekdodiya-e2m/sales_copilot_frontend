import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react'
import { useCrm } from '@/context/CrmContext'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'

export function AppLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const { loading, error, deals, refreshData } = useCrm()

  const showInitialSkeleton = loading && deals.length === 0 && !error

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      {/* Desktop persistent sidebar */}
      <div className="hidden lg:flex shrink-0">
        <Sidebar />
      </div>

      {/* Mobile slide-over sidebar */}
      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent side="left" className="w-60 p-0">
          <Sidebar onNavigate={() => setMobileMenuOpen(false)} />
        </SheetContent>
      </Sheet>

      {/* Main content area */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        <Topbar onOpenMobileMenu={() => setMobileMenuOpen(true)} />

        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800 lg:px-6"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="h-7 bg-white text-xs"
              onClick={() => refreshData()}
            >
              <RefreshCw className="h-3 w-3" />
              Retry
            </Button>
          </div>
        )}

        <main className="flex-1 overflow-y-auto">
          {showInitialSkeleton ? (
            <div className="flex h-full min-h-[360px] flex-col items-center justify-center gap-3 p-6 text-slate-500">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <div className="text-center space-y-1">
                <p className="text-sm font-medium text-slate-800">
                  Syncing deals, contacts &amp; follow-ups…
                </p>
                <p className="text-xs text-slate-500">
                  Fetching live workspace records from PostgreSQL
                </p>
              </div>
            </div>
          ) : (
            <Outlet />
          )}
        </main>
      </div>
    </div>
  )
}
