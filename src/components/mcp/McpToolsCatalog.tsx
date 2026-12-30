import { useState } from 'react'
import { Code2, Play, ShieldAlert, ShieldCheck } from 'lucide-react'
import { useCrm } from '@/context/CrmContext'
import { useToast } from '@/components/ui/toast'
import type { McpToolDefinition, McpToolName } from '@/types/mcp'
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
import { CodeBlock } from './CodeBlock'

interface McpToolsCatalogProps {
  onTestTool: (toolName: McpToolName) => void
}

export function McpToolsCatalog({ onTestTool }: McpToolsCatalogProps) {
  const { mcpTools, toggleMcpTool } = useCrm()
  const { toast } = useToast()
  const [selectedTool, setSelectedTool] = useState<McpToolDefinition | null>(null)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Exposed MCP tools ({mcpTools.length})
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Scoped CRM capabilities exposed to Claude Desktop and compatible MCP clients.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Badge variant="outline" className="text-[11px]">
            3 Read · 1 Write (Confirmation Required)
          </Badge>
        </div>
      </div>

      {/* Tool list table */}
      <div className="overflow-hidden rounded-lg border border-border bg-white shadow-subtle">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pl-4 pr-3">Tool name</th>
                <th className="px-3 py-2.5">Description</th>
                <th className="px-3 py-2.5">Input parameters</th>
                <th className="px-3 py-2.5">Access</th>
                <th className="px-3 py-2.5 text-center">Enabled</th>
                <th className="py-2.5 pl-3 pr-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {mcpTools.map((tool) => (
                <tr key={tool.name} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 pl-4 pr-3 align-top whitespace-nowrap">
                    <code className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[12px] font-medium text-slate-900">
                      {tool.name}
                    </code>
                  </td>
                  <td className="px-3 py-3.5 align-top max-w-sm">
                    <p className="text-slate-700 leading-relaxed">{tool.description}</p>
                    {tool.requiresConfirmation && (
                      <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-amber-700">
                        <ShieldAlert className="h-3 w-3" />
                        Requires explicit user confirmation before writing
                      </p>
                    )}
                  </td>
                  <td className="px-3 py-3.5 align-top">
                    <div className="flex flex-wrap gap-1.5">
                      {tool.parameters.map((p) => (
                        <span
                          key={p.name}
                          className="inline-flex items-center rounded border border-slate-200/90 bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-600"
                          title={p.description}
                        >
                          {p.name}
                          {p.required && <span className="ml-0.5 text-rose-500">*</span>}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-3 py-3.5 align-top whitespace-nowrap">
                    {tool.classification === 'Read' ? (
                      <Badge variant="secondary" className="text-[11px]">
                        Read
                      </Badge>
                    ) : (
                      <Badge variant="warning" className="text-[11px]">
                        Write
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
                                ? 'Available for live MCP tool calls.'
                                : 'MCP clients will receive TOOL_DISABLED while off.',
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
                      <span className="text-[10px] text-slate-400">
                        {tool.enabled ? 'Enabled' : 'Disabled'}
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
                      <Code2 className="h-3.5 w-3.5" />
                      View details
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tool Details Slide-Over Drawer */}
      <Sheet open={Boolean(selectedTool)} onOpenChange={(open) => !open && setSelectedTool(null)}>
        <SheetContent className="sm:max-w-xl">
          {selectedTool && (
            <>
              <SheetHeader>
                <div className="flex items-center gap-2 pr-8">
                  <code className="rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-800">
                    {selectedTool.name}
                  </code>
                  <Badge
                    variant={selectedTool.classification === 'Read' ? 'secondary' : 'warning'}
                  >
                    {selectedTool.classification}
                  </Badge>
                  <Badge variant={selectedTool.enabled ? 'success' : 'muted'}>
                    {selectedTool.enabled ? 'Enabled' : 'Disabled'}
                  </Badge>
                </div>
                <SheetTitle className="mt-2 text-sm">{selectedTool.description}</SheetTitle>
                <SheetDescription>
                  Live JSON input schema and response contract exposed by the FastAPI MCP server.
                </SheetDescription>
              </SheetHeader>

              <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
                {/* Confirmation policy */}
                <div className="flex items-start gap-2 rounded-md border border-border bg-slate-50 px-3.5 py-2.5">
                  {selectedTool.requiresConfirmation ? (
                    <>
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      <p className="text-slate-700 leading-relaxed">
                        <strong>Human confirmation policy:</strong> Calling{' '}
                        <code className="font-mono">{selectedTool.name}</code> returns extracted
                        follow-ups with <code className="font-mono">persisted: false</code>. Data is
                        written to PostgreSQL only after explicit confirmation.
                      </p>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <p className="text-slate-700 leading-relaxed">
                        <strong>Read-only tool:</strong> Safe for autonomous retrieval by Claude
                        Desktop; never mutates deals, contacts, or follow-ups.
                      </p>
                    </>
                  )}
                </div>

                {/* Parameter table */}
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Input parameters
                  </p>
                  <div className="rounded-md border border-border divide-y divide-slate-100">
                    {selectedTool.parameters.map((param) => (
                      <div key={param.name} className="p-3 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <code className="font-mono text-xs font-semibold text-slate-900">
                              {param.name}
                            </code>
                            <span className="font-mono text-[11px] text-slate-500">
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
                        <p className="text-[11px] text-slate-600 leading-relaxed">
                          {param.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* JSON Input Schema */}
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    JSON input schema
                  </p>
                  <CodeBlock
                    title={`${selectedTool.name}.inputSchema.json`}
                    language="JSON Schema"
                    code={JSON.stringify(selectedTool.inputSchema, null, 2)}
                  />
                </div>

                {/* Example Response */}
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Example JSON response
                  </p>
                  <CodeBlock
                    title={`${selectedTool.name}.response.json`}
                    language="JSON"
                    code={JSON.stringify(selectedTool.exampleResponse, null, 2)}
                  />
                </div>
              </div>

              <div className="border-t border-border px-6 py-3.5 bg-slate-50/70 flex items-center justify-end gap-2">
                <Button variant="outline" size="sm" onClick={() => setSelectedTool(null)}>
                  Close
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    const name = selectedTool.name
                    setSelectedTool(null)
                    onTestTool(name)
                  }}
                >
                  <Play className="h-3.5 w-3.5" />
                  Open in Tool Tester
                </Button>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
