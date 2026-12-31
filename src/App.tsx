import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { CrmProvider, useCrm } from '@/context/CrmContext'
import { ToastProvider } from '@/components/ui/toast'
import { AppLayout } from '@/components/layout/AppLayout'
import { LoginPage } from '@/pages/LoginPage'
import { PipelinePage } from '@/pages/PipelinePage'
import { DealDetailPage } from '@/pages/DealDetailPage'
import { FollowUpsPage } from '@/pages/FollowUpsPage'
import { ContactsPage } from '@/pages/ContactsPage'
import { McpAdminPage } from '@/pages/McpAdminPage'
import { SettingsPage } from '@/pages/SettingsPage'

function AppRoutes() {
  const { user, authLoading } = useCrm()

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-3 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
        <p className="font-mono text-xs tracking-wide">Restoring SalesPilot session…</p>
      </div>
    )
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )
  }

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<Navigate to="/pipeline" replace />} />
        <Route path="/login" element={<Navigate to="/pipeline" replace />} />
        <Route path="/pipeline" element={<PipelinePage />} />
        <Route path="/deals/:dealId" element={<DealDetailPage />} />
        <Route path="/follow-ups" element={<FollowUpsPage />} />
        <Route path="/contacts" element={<ContactsPage />} />
        <Route path="/mcp-admin" element={<McpAdminPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/pipeline" replace />} />
      </Route>
    </Routes>
  )
}

export function App() {
  return (
    <ToastProvider>
      <CrmProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </CrmProvider>
    </ToastProvider>
  )
}

export default App
