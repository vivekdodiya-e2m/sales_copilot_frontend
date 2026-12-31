import { useState } from 'react'
import { Info, ShieldAlert, ShieldCheck } from 'lucide-react'
import { useCrm } from '@/context/CrmContext'
import { useToast } from '@/components/ui/toast'
import type { McpToolDefinition } from '@/types/mcp'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'

export function McpToolsCatalog() {
  const { mcpTools, toggleMcpTool } = useCrm()
  const { toast } = useToast()
  const [selectedTool, setSelectedTool] = useState<McpToolDefinition | null>(null)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            Assistant permissions ({mcpTools.length})
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Choose which CRM capabilities connected AI assistants can access in this workspace.
          </p>
        </div>
        <Badge variant="outline" className="text-[11px]">
          {mcpTools.filter((t) => t.classification === 'Read').length} Read ·{' '}
          {mcpTools.filter((t) => t.classification === 'Write').length} Write (Approval required)
        </Badge>
      </div>

      <div className="overflow-hidden border-y border-border bg-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-recessed/60 ledger-label">
                <th className="py-3 pl-4 pr-3 font-medium">Action</th>
                <th className="px-3 py-3 font-medium">Description</th>
                <th className="px-3 py-3 font-medium">Access level</th>
                <th className="px-3 py-3 text-center font-medium">Status</th>
                <th className="py-3 pl-3 pr-4 text-right font-medium">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-xs">
              {mcpTools.map((tool) => (
                <tr key={tool.name} className="hover:bg-surface-hover/70 transition-colors">
                  <td className="py-3.5 pl-4 pr-3 align-top whitespace-nowrap">
                    <code className="rounded-sm border border-border bg-surface-recessed px-2 py-0.5 font-mono text-[12px] font-medium text-foreground">
                      {tool.name}
                    </code>
                  </td>
                  <td className="px-3 py-3.5 align-top max-w-md">
                    <p className="text-foreground/90 leading-relaxed">{tool.description}</p>
                    {tool.requiresConfirmation && (
                      <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#8A4F0F]">
                        <ShieldAlert className="h-3 w-3" />
                        Requires team approval before saving to a deal
                      </p>
                    )}
                  </td>
                  <td className="px-3 py-3.5 align-top whitespace-nowrap">
                    {tool.classification === 'Read' ? (
                      <Badge variant="secondary" className="text-[11px]">
                        Read-only
                      </Badge>
                    ) : (
                      <Badge variant="warning" className="text-[11px]">
                        Write · Approval
                      </Badge>
                    )}
                  </td>
                  <td className="px-3 py-3.5 align-top text-center">
                    <div className="flex flex-col items-center gap-1">
                      <Switch
                        checked={tool.enabled}
                        onCheckedChange={async (checked) => {
                          try {
                            await toggleMcpTool(tool.name, checked)
                            toast({
                              title: `${tool.name} ${checked ? 'enabled' : 'disabled'}`,
                              description: checked
                                ? 'Connected assistants can now use this action.'
                                : 'Connected assistants can no longer call this action.',
                            })
                          } catch (err) {
                            toast({
                              title: 'Toggle failed',
                              description:
                                err instanceof Error ? err.message : 'Admin permission required.',
                              variant: 'destructive',
                            })
                          }
                        }}
                        aria-label={`Toggle ${tool.name}`}
                      />
                      <span className="text-[10px] text-muted-foreground">
                        {tool.enabled ? 'Allowed' : 'Blocked'}
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 pl-3 pr-4 align-top text-right whitespace-nowrap">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2.5 text-xs"
                      onClick={() => setSelectedTool(tool)}
                    >
                      <Info className="h-3.5 w-3.5" />
                      Parameters
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Permission Details Slide-Over */}
      <Sheet open={Boolean(selectedTool)} onOpenChange={(open) => !open && setSelectedTool(null)}>
        <SheetContent className="sm:max-w-lg">
          {selectedTool && (
            <>
              <SheetHeader>
                <div className="flex items-center gap-2 pr-8">
                  <code className="rounded-sm border border-primary/25 bg-accent px-2 py-0.5 font-mono text-xs font-semibold text-primary">
                    {selectedTool.name}
                  </code>
                  <Badge
                    variant={selectedTool.classification === 'Read' ? 'secondary' : 'warning'}
                  >
                    {selectedTool.classification === 'Read' ? 'Read-only' : 'Write · Approval'}
                  </Badge>
                  <Badge variant={selectedTool.enabled ? 'success' : 'muted'}>
                    {selectedTool.enabled ? 'Allowed' : 'Blocked'}
                  </Badge>
                </div>
                <SheetTitle className="mt-2 text-sm">{selectedTool.description}</SheetTitle>
                <SheetDescription>
                  Inputs accepted when a connected AI assistant invokes this capability.
                </SheetDescription>
              </SheetHeader>

              <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
                <div className="flex items-start gap-2 rounded-sm border border-border bg-surface-recessed/70 px-3.5 py-2.5">
                  {selectedTool.requiresConfirmation ? (
                    <>
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#B46914]" />
                      <p className="text-foreground/90 leading-relaxed">
                        <strong>Approval policy:</strong> Items submitted through{' '}
                        <code className="font-mono">{selectedTool.name}</code> are queued under{' '}
                        <strong>Pending Approvals</strong> and only saved after review.
                      </p>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1B6B46]" />
                      <p className="text-foreground/90 leading-relaxed">
                        <strong>Read-only access:</strong> Safely retrieves deal context without
                        modifying any workspace records.
                      </p>
                    </>
                  )}
                </div>

                <div className="space-y-2">
                  <p className="ledger-label">Accepted parameters</p>
                  <div className="rounded-sm border border-border divide-y divide-border">
                    {selectedTool.parameters.map((param) => (
                      <div key={param.name} className="p-3 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <code className="font-mono text-xs font-semibold text-foreground">
                              {param.name}
                            </code>
                            <span className="font-mono text-[11px] text-muted-foreground">
                              {param.type}
                            </span>
                          </div>
                          <Badge
                            variant={param.required ? 'destructive' : 'outline'}
                            className="text-[10px] px-1.5 py-0"
                          >
                            {param.required ? 'required' : 'optional'}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-muted-foreground leading-relaxed">
                          {param.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="border-t border-border px-6 py-3.5 bg-surface-recessed/60 flex items-center justify-end">
                <Button variant="outline" size="sm" onClick={() => setSelectedTool(null)}>
                  Close
                </Button>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
