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
    return followUps.filter((f) => f.contactId === selectedContact.id && !f.completed)
  }, [followUps, selectedContact])

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 lg:px-8 space-y-6">
      {/* Editorial Directory Header */}
      <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="ledger-label">Stakeholder Directory</p>
          <div className="mt-0.5 flex items-baseline gap-3">
            <h1 className="editorial-heading text-3xl font-medium">Contacts</h1>
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {filteredContacts.length} of {contacts.length} records
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                if (searchParams.has('q')) setSearchParams({})
              }}
              placeholder="Search name, agency, email, or deal ID…"
              className="h-8 pl-8 pr-8 text-xs"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('')
                  setSearchParams({})
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <Button
            type="button"
            variant={search === 'Rahul Mehta' ? 'default' : 'outline'}
            size="sm"
            className="h-8 text-xs shrink-0"
            onClick={() => setSearch(search === 'Rahul Mehta' ? '' : 'Rahul Mehta')}
          >
            {search === 'Rahul Mehta' ? 'Show all contacts' : 'Disambiguate: Rahul Mehta (2)'}
          </Button>
        </div>
      </div>

      {/* Disambiguation guardrail notice */}
      {duplicateNamesList.length > 0 && (
        <div className="flex items-start gap-2.5 rounded-sm border border-[#E8CBA0] border-l-[3px] border-l-signal bg-[#FCF3E3]/55 px-4 py-3 text-xs text-foreground/90">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-signal" />
          <p className="leading-relaxed">
            <strong className="font-semibold text-foreground">
              Duplicate contact names are kept strictly separate:
            </strong>{' '}
            <em>Rahul Mehta</em> appears at both <strong>BrightWave Agency</strong> (
            <span className="font-mono text-[11px] text-primary">DL-1012</span>) and{' '}
            <strong>PixelCraft Studio</strong> (
            <span className="font-mono text-[11px] text-primary">DL-1007</span>). Always verify
            agency and associated deal ID before logging notes or changing stages.
          </p>
        </div>
      )}

      {/* Architectural Hairline Table */}
      <div className="overflow-hidden border-y border-border bg-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-recessed/60 ledger-label">
                <th className="py-3 pl-4 pr-3 font-medium">Contact</th>
                <th className="px-3 py-3 font-medium">Agency</th>
                <th className="px-3 py-3 font-medium">Email</th>
                <th className="px-3 py-3 font-medium">Phone</th>
                <th className="px-3 py-3 font-medium">Deal</th>
                <th className="py-3 pl-3 pr-4 text-right font-medium">Last touch</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-xs">
              {filteredContacts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-muted-foreground">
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
                      className="cursor-pointer transition-colors hover:bg-surface-hover/70"
                    >
                      <td className="py-3.5 pl-4 pr-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-border bg-surface-recessed font-mono text-[11px] font-medium text-foreground">
                            {getInitials(contact.name)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-display text-[15px] font-medium text-foreground">
                                {contact.name}
                              </span>
                              {isDuplicateName && (
                                <Badge
                                  variant="warning"
                                  className="px-1.5 py-0 text-[10px]"
                                  title="Another contact shares this exact name at a different agency"
                                >
                                  Distinct agency
                                </Badge>
                              )}
                            </div>
                            <p className="text-[11px] text-muted-foreground">{contact.role}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3.5 font-medium text-foreground">
                        {contact.agencyName}
                      </td>
                      <td className="px-3 py-3.5 text-muted-foreground font-mono text-[11px]">
                        {contact.email}
                      </td>
                      <td className="px-3 py-3.5 font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                        {contact.phone}
                      </td>
                      <td className="px-3 py-3.5" onClick={(e) => e.stopPropagation()}>
                        {deal ? (
                          <Link
                            to={`/deals/${deal.id}`}
                            className="inline-flex items-center gap-2 group"
                          >
                            <span className="font-mono text-[11px] font-medium text-primary group-hover:underline">
                              {deal.id}
                            </span>
                            <StageBadge stage={deal.stage} className="text-[10px] px-1.5 py-0" />
                          </Link>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="py-3.5 pl-3 pr-4 text-right font-mono text-[11px] text-muted-foreground whitespace-nowrap">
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

      {/* Contact Dossier Slide-Over Sheet */}
      <Sheet
        open={Boolean(selectedContact)}
        onOpenChange={(open) => !open && setSelectedContact(null)}
      >
        <SheetContent className="sm:max-w-md">
          {selectedContact && (
            <>
              <SheetHeader>
                <div className="flex items-center gap-3 pr-6">
                  <div className="flex h-10 w-10 items-center justify-center rounded-sm border border-border-strong bg-surface-recessed font-mono text-xs font-medium text-foreground">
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

              <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
                {(nameFrequency.get(selectedContact.name.trim().toLowerCase()) ?? 0) > 1 && (
                  <div className="rounded-sm border border-[#E8CBA0] border-l-[3px] border-l-signal bg-[#FCF3E3]/60 p-3 text-[#6E3E0B]">
                    <strong>Identity disambiguation:</strong> Contact ID{' '}
                    <code className="font-mono">{selectedContact.id}</code> belongs specifically to{' '}
                    <strong>{selectedContact.agencyName}</strong> ({selectedContact.dealId}).
                  </div>
                )}

                <div className="space-y-2.5">
                  <p className="ledger-label">Contact record</p>
                  <div className="divide-y divide-border border-y border-border">
                    <div className="flex items-center justify-between py-2.5">
                      <span className="text-muted-foreground">Contact ID</span>
                      <span className="font-mono text-[11px] text-foreground">
                        {selectedContact.id}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 py-2.5">
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <Building2 className="h-3.5 w-3.5" />
                        Agency
                      </span>
                      <span className="font-medium text-foreground">
                        {selectedContact.agencyName}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 py-2.5">
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <Mail className="h-3.5 w-3.5" />
                        Email
                      </span>
                      <span className="font-mono text-[11px] text-foreground">
                        {selectedContact.email}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 py-2.5">
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <Phone className="h-3.5 w-3.5" />
                        Phone
                      </span>
                      <span className="font-mono text-[11px] text-foreground">
                        {selectedContact.phone}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 py-2.5">
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <MapPin className="h-3.5 w-3.5" />
                        Location
                      </span>
                      <span className="text-foreground">{selectedContact.location}</span>
                    </div>
                  </div>
                </div>

                {selectedDeal && (
                  <div className="space-y-2">
                    <p className="ledger-label">Associated deal</p>
                    <Link
                      to={`/deals/${selectedDeal.id}`}
                      onClick={() => setSelectedContact(null)}
                      className="block rounded-sm border border-border bg-background/70 p-3.5 hover:border-primary/50 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="font-display text-base font-medium text-foreground">
                            {selectedDeal.agencyName}
                          </p>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            {selectedDeal.id}
                          </p>
                        </div>
                        <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="font-mono text-sm font-medium text-foreground tabular-nums">
                          {formatCurrency(selectedDeal.value)}
                        </span>
                        <StageBadge stage={selectedDeal.stage} />
                      </div>
                    </Link>
                  </div>
                )}

                <div className="space-y-2">
                  <p className="ledger-label">
                    Open follow-ups ({selectedContactFollowUps.length})
                  </p>
                  {selectedContactFollowUps.length === 0 ? (
                    <p className="text-muted-foreground">
                      No open follow-ups assigned to this contact.
                    </p>
                  ) : (
                    <div className="divide-y divide-border border-y border-border">
                      {selectedContactFollowUps.map((fu) => (
                        <div key={fu.id} className="py-3 space-y-1">
                          <p className="text-foreground font-medium">{fu.description}</p>
                          <p className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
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
