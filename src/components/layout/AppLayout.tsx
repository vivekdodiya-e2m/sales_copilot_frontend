import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { AlertCircle, RefreshCw } from 'lucide-react'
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
    <div className="flex h-screen w-full flex-col overflow-hidden bg-background text-foreground">
      {/* Unified dark architectural masthead & workspace navigation */}
      <Topbar onOpenMobileMenu={() => setMobileMenuOpen(true)} />

      {/* Mobile slide-over navigation sheet */}
      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent side="left" className="w-72 p-0 bg-rail border-rail-border text-rail-foreground">
          <Sidebar onNavigate={() => setMobileMenuOpen(false)} />
        </SheetContent>
      </Sheet>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8B8B0] bg-[#FCECE9] px-4 py-2.5 text-xs text-[#8D2419] lg:px-6"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
            <span>{error}</span>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="h-7 bg-card text-xs"
            onClick={() => refreshData()}
          >
            <RefreshCw className="h-3 w-3" />
            Retry
          </Button>
        </div>
      )}

      <main className="flex-1 overflow-y-auto">
        {showInitialSkeleton ? (
          <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8 space-y-6">
            <div className="flex items-end justify-between border-b border-border pb-4">
              <div className="space-y-2">
                <div className="skeleton-bar h-3 w-28" />
                <div className="skeleton-bar h-7 w-64" />
              </div>
              <p className="font-mono text-xs text-muted-foreground">
                Syncing deals, contacts &amp; follow-ups…
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3 lg:grid-cols-5">
              {[0, 1, 2, 3, 4].map((col) => (
                <div
                  key={col}
                  className="space-y-3 border-t-2 border-border-strong pt-3"
                >
                  <div className="flex justify-between">
                    <div className="skeleton-bar h-3.5 w-20" />
                    <div className="skeleton-bar h-3.5 w-14" />
                  </div>
                  <div className="space-y-2.5">
                    <div className="h-28 rounded-sm border border-border bg-card p-3 space-y-2.5">
                      <div className="skeleton-bar h-4 w-3/4" />
                      <div className="skeleton-bar h-3 w-1/3" />
                      <div className="skeleton-bar h-4 w-1/2" />
                    </div>
                    <div className="h-24 rounded-sm border border-border bg-card p-3 space-y-2.5">
                      <div className="skeleton-bar h-4 w-2/3" />
                      <div className="skeleton-bar h-3 w-1/2" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <Outlet />
        )}
      </main>
    </div>
  )
}
