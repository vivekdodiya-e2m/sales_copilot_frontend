import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  Calendar,
  Mail,
  MapPin,
  Phone,
  Search,
  X,
} from 'lucide-react'
import { useCrm } from '@/context/CrmContext'
import type { Contact } from '@/types/crm'
import { formatCurrency, formatDate, getInitials } from '@/lib/utils'
import { StageBadge } from '@/components/crm/StageBadge'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'

export function ContactsPage() {
  const { contacts, getDealById, followUps } = useCrm()
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState(searchParams.get('q') ?? '')
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null)

  useEffect(() => {
    const q = searchParams.get('q')
    if (q !== null) setSearch(q)
  }, [searchParams])

  // Detect identical contact names across separate agencies so they are explicitly disambiguated
  const nameFrequency = useMemo(() => {
    const counts = new Map<string, number>()
    contacts.forEach((c) => {
      const key = c.name.trim().toLowerCase()
      counts.set(key, (counts.get(key) ?? 0) + 1)
    })
    return counts
  }, [contacts])

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase()
    return contacts
      .filter((c) => {
        if (!q) return true
        return (
          c.name.toLowerCase().includes(q) ||
          c.agencyName.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.dealId.toLowerCase().includes(q)
        )
      })
      .sort((a, b) => a.name.localeCompare(b.name) || a.agencyName.localeCompare(b.agencyName))
  }, [contacts, search])

  const duplicateNamesList = useMemo(
    () =>
      Array.from(nameFrequency.entries())
        .filter(([, count]) => count > 1)
        .map(([name]) => name),
    [nameFrequency]
  )

  const selectedDeal = selectedContact ? getDealById(selectedContact.dealId) : undefined
  const selectedContactFollowUps = useMemo(() => {
    if (!selectedContact) return []
    return followUps.filter(
      (f) => f.contactId === selectedContact.id && !f.completed
    )
  }, [followUps, selectedContact])

  return (
    <div className="mx-auto max-w-6xl p-4 lg:p-6 space-y-4">
      {/* Header & Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-slate-900">Contacts</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {contacts.length} agency stakeholders linked to active and closed deals.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                if (searchParams.has('q')) setSearchParams({})
              }}
              placeholder="Search name, agency, email..."
              className="h-8 pl-8 pr-8 text-xs"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('')
                  setSearchParams({})
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 text-xs shrink-0"
            onClick={() => setSearch(search === 'Rahul Mehta' ? '' : 'Rahul Mehta')}
          >
            {search === 'Rahul Mehta' ? 'Show all' : 'Filter: Rahul Mehta (2)'}
          </Button>
        </div>
      </div>

      {/* Disambiguation guardrail notice */}
      {duplicateNamesList.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-200/70 bg-indigo-50/40 px-3.5 py-2.5 text-xs text-slate-700">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-indigo-600" />
            <span>
              <strong>Duplicate contact names are kept strictly separate:</strong>{' '}
              <em>Rahul Mehta</em> appears at both <strong>BrightWave Agency</strong> (
              <span className="font-mono text-[11px]">DL-1012</span>) and{' '}
              <strong>PixelCraft Studio</strong> (
              <span className="font-mono text-[11px]">DL-1007</span>). Always verify agency and
              associated deal ID.
            </span>
          </div>
        </div>
      )}

      {/* Contacts table */}
      <div className="overflow-hidden rounded-lg border border-border bg-white shadow-subtle">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pl-4 pr-3">Contact name</th>
                <th className="px-3 py-2.5">Agency</th>
                <th className="px-3 py-2.5">Email</th>
                <th className="px-3 py-2.5">Phone</th>
                <th className="px-3 py-2.5">Associated deal</th>
                <th className="py-2.5 pl-3 pr-4 text-right">Last interaction</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredContacts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No contacts match &ldquo;{search}&rdquo;.
                  </td>
                </tr>
              ) : (
                filteredContacts.map((contact) => {
                  const deal = getDealById(contact.dealId)
                  const isDuplicateName =
                    (nameFrequency.get(contact.name.trim().toLowerCase()) ?? 0) > 1

                  return (
                    <tr
                      key={contact.id}
                      onClick={() => setSelectedContact(contact)}
                      className="cursor-pointer transition-colors hover:bg-slate-50/90"
                    >
                      <td className="py-3 pl-4 pr-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-100 text-[11px] font-semibold text-slate-700">
                            {getInitials(contact.name)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-medium text-slate-900">
                                {contact.name}
                              </span>
                              {isDuplicateName && (
                                <Badge
                                  variant="warning"
                                  className="px-1.5 py-0 text-[10px] font-medium"
                                  title="Another contact shares this exact name at a different agency"
                                >
                                  Distinct agency
                                </Badge>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500">{contact.role}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 font-medium text-slate-800">
                        {contact.agencyName}
                      </td>
                      <td className="px-3 py-3 text-slate-600 font-mono text-[11px]">
                        {contact.email}
                      </td>
                      <td className="px-3 py-3 text-slate-600 whitespace-nowrap">
                        {contact.phone}
                      </td>
                      <td
                        className="px-3 py-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {deal ? (
                          <Link
                            to={`/deals/${deal.id}`}
                            className="inline-flex items-center gap-2 group"
                          >
                            <span className="font-mono text-[11px] text-primary group-hover:underline">
                              {deal.id}
                            </span>
                            <StageBadge stage={deal.stage} className="text-[10px] px-1.5 py-0" />
                          </Link>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 pl-3 pr-4 text-right text-slate-500 whitespace-nowrap">
                        {formatDate(contact.lastInteractionDate)}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Contact Details Slide-Over Drawer */}
      <Sheet
        open={Boolean(selectedContact)}
        onOpenChange={(open) => !open && setSelectedContact(null)}
      >
        <SheetContent className="sm:max-w-md">
          {selectedContact && (
            <>
              <SheetHeader>
                <div className="flex items-center gap-3 pr-6">
                  <div className="flex h-10 w-10 items-center justify-center rounded-md border border-slate-200 bg-slate-100 text-xs font-semibold text-slate-700">
                    {getInitials(selectedContact.name)}
                  </div>
                  <div>
                    <SheetTitle>{selectedContact.name}</SheetTitle>
                    <SheetDescription>
                      {selectedContact.role} · {selectedContact.agencyName}
                    </SheetDescription>
                  </div>
                </div>
              </SheetHeader>

              <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
                {(nameFrequency.get(selectedContact.name.trim().toLowerCase()) ?? 0) > 1 && (
                  <div className="rounded-md border border-amber-200 bg-amber-50/70 p-3 text-amber-900">
                    <strong>Identity disambiguation:</strong> Contact ID{' '}
                    <code className="font-mono">{selectedContact.id}</code> belongs specifically to{' '}
                    <strong>{selectedContact.agencyName}</strong> ({selectedContact.dealId}), separate
                    from any other person named {selectedContact.name}.
                  </div>
                )}

                <div className="space-y-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Contact information
                  </p>
                  <div className="rounded-lg border border-border bg-slate-50/60 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Contact ID</span>
                      <span className="font-mono text-[11px] text-slate-800">
                        {selectedContact.id}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 text-slate-500">
                        <Building2 className="h-3.5 w-3.5 text-slate-400" />
                        Agency
                      </span>
                      <span className="font-medium text-slate-900">
                        {selectedContact.agencyName}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 text-slate-500">
                        <Mail className="h-3.5 w-3.5 text-slate-400" />
                        Email
                      </span>
                      <span className="font-mono text-[11px] text-slate-800">
                        {selectedContact.email}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 text-slate-500">
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        Phone
                      </span>
                      <span className="text-slate-800">{selectedContact.phone}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 text-slate-500">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        Location
                      </span>
                      <span className="text-slate-800">{selectedContact.location}</span>
                    </div>
                  </div>
                </div>

                {selectedDeal && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Associated deal
                    </p>
                    <Link
                      to={`/deals/${selectedDeal.id}`}
                      onClick={() => setSelectedContact(null)}
                      className="block rounded-lg border border-border bg-white p-3.5 shadow-subtle hover:border-indigo-300 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {selectedDeal.agencyName}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500">{selectedDeal.id}</p>
                        </div>
                        <ArrowUpRight className="h-4 w-4 text-slate-400" />
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="text-sm font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(selectedDeal.value)}
                        </span>
                        <StageBadge stage={selectedDeal.stage} />
                      </div>
                    </Link>
                  </div>
                )}

                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Open follow-ups ({selectedContactFollowUps.length})
                  </p>
                  {selectedContactFollowUps.length === 0 ? (
                    <p className="text-slate-500">No open follow-ups assigned to this contact.</p>
                  ) : (
                    <div className="space-y-2">
                      {selectedContactFollowUps.map((fu) => (
                        <div
                          key={fu.id}
                          className="rounded-md border border-border bg-white p-3 space-y-1"
                        >
                          <p className="text-slate-800 font-medium">{fu.description}</p>
                          <p className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                            <Calendar className="h-3 w-3" />
                            Due {formatDate(fu.dueDate)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
