import { useState } from 'react';
import { Headphones, Plus, MessageSquare, CheckCircle2, Clock, Send, AlertCircle, HelpCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { trpc } from '@/lib/trpc';
import { toast } from 'sonner';
import { useLanguage, getLocaleForLanguage } from "@/contexts/LanguageContext";
import { TICKET_CATEGORY_VALUES, supportTicketsCopy, ticketCategoryLabel } from '@/lib/supportTicketsCopy';

type TicketStatus = 'Open' | 'InProgress' | 'Resolved';
type Ticket = {
  id: number;
  subject: string;
  category: string;
  description: string;
  status: TicketStatus;
  lastResponse: string | null;
  respondedAt: Date | string | null;
  createdAt: Date | string;
};

const formatDate = (value: Date | string, locale: string) =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(value));

import { useDocumentTitle, useNoIndex } from "@/lib/seo";

export default function SupportTickets() {
  const { language, direction } = useLanguage();
  const copy = supportTicketsCopy(language);
  const locale = getLocaleForLanguage(language);
  useDocumentTitle(copy.seoTitle);
  useNoIndex();
  const utils = trpc.useUtils();
  const ticketsQuery = trpc.supportTickets.list.useQuery();
  const createTicket = trpc.supportTickets.create.useMutation({
    onSuccess: async () => {
      await utils.supportTickets.list.invalidate();
      setNewSubject('');
      setNewDescription('');
      setIsCreating(false);
      toast.success(copy.toastCreated);
    },
    onError: (error) => toast.error(language === 'ar' && error.message ? error.message : copy.toastCreateFailed),
  });

  const [newSubject, setNewSubject] = useState('');
  const [newCategory, setNewCategory] = useState<string>(TICKET_CATEGORY_VALUES[0]);
  const [newDescription, setNewDescription] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const handleCreateTicket = (event: React.FormEvent) => {
    event.preventDefault();
    if (!newSubject.trim() || !newDescription.trim()) {
      toast.error(copy.toastMissingFields);
      return;
    }
    createTicket.mutate({
      subject: newSubject.trim(),
      category: newCategory,
      description: newDescription.trim(),
    });
  };

  const tickets = (ticketsQuery.data ?? []) as Ticket[];

  return (
    <div className="min-h-screen bg-background text-foreground py-8 px-4" dir={direction}>
      <div className="container mx-auto max-w-5xl space-y-8">
        <div className="bg-[#1C1C1E] border border-slate-800 dark:border-[#2C2C2E] p-6 sm:p-8 rounded-3xl shadow-xl flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-amber-500/15 border border-amber-500/30 rounded-2xl flex items-center justify-center text-amber-400">
              <Headphones className="w-8 h-8" />
            </div>
            <div>
              <span className="text-amber-500 text-xs font-extrabold uppercase tracking-widest">{copy.kicker}</span>
              <h1 className="text-2xl md:text-3xl font-black text-white">{copy.title}</h1>
              <p className="mt-2 text-xs text-ink-secondary dark:text-[#B0B0B8]">{copy.lead}</p>
            </div>
          </div>
          <Button
            onClick={() => setIsCreating((open) => !open)}
            className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold px-6 py-3 rounded-2xl text-xs flex items-center gap-2 shadow-lg shadow-amber-500/20"
          >
            <Plus className="w-4 h-4" /> {isCreating ? copy.closeForm : copy.openForm}
          </Button>
        </div>

        {isCreating && (
          <form onSubmit={handleCreateTicket} className="bg-[#1C1C1E] border border-slate-800 dark:border-[#2C2C2E] p-6 sm:p-8 rounded-3xl shadow-xl space-y-6">
            <h2 className="text-lg font-bold text-white flex items-center gap-2 border-b border-slate-800 dark:border-[#2C2C2E] pb-4">
              <MessageSquare className="w-5 h-5 text-amber-400" />
              {copy.formTitle}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <label className="space-y-2">
                <span className="text-xs font-bold text-slate-300 dark:text-[#D6D6DB]">{copy.subject}</span>
                <input
                  type="text"
                  value={newSubject}
                  onChange={(event) => setNewSubject(event.target.value)}
                  placeholder={copy.subjectPlaceholder}
                  className="w-full bg-[#1C1C1E] border border-slate-700 dark:border-[#48484D] rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-amber-500"
                  maxLength={255}
                  required
                />
              </label>
              <label className="space-y-2">
                <span className="text-xs font-bold text-slate-300 dark:text-[#D6D6DB]">{copy.category}</span>
                <select
                  value={newCategory}
                  onChange={(event) => setNewCategory(event.target.value)}
                  className="w-full bg-[#1C1C1E] border border-slate-700 dark:border-[#48484D] rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-amber-500"
                >
                  {TICKET_CATEGORY_VALUES.map((value, index) => (
                    <option key={value} value={value}>{copy.categories[index]}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="space-y-2 block">
              <span className="text-xs font-bold text-slate-300 dark:text-[#D6D6DB]">{copy.description}</span>
              <textarea
                value={newDescription}
                onChange={(event) => setNewDescription(event.target.value)}
                rows={4}
                placeholder={copy.descriptionPlaceholder}
                className="w-full bg-[#1C1C1E] border border-slate-700 dark:border-[#48484D] rounded-xl p-4 text-xs text-white focus:outline-none focus:border-amber-500"
                maxLength={5000}
                required
              />
            </label>
            <div className="flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => setIsCreating(false)} className="border-slate-700 dark:border-[#48484D] text-slate-300 dark:text-[#D6D6DB] hover:bg-[#1C1C1E] text-xs px-6 py-2.5 rounded-xl">
                {copy.cancel}
              </Button>
              <Button type="submit" disabled={createTicket.isPending} className="bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-slate-950 font-bold text-xs px-6 py-2.5 rounded-xl shadow-lg">
                {createTicket.isPending ? copy.submitting : <><Send className="w-4 h-4 ms-2 inline-block" /> {copy.submit}</>}
              </Button>
            </div>
          </form>
        )}

        <div className="bg-[#1C1C1E] border border-slate-800 dark:border-[#2C2C2E] p-6 sm:p-8 rounded-3xl shadow-xl space-y-6">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <HelpCircle className="w-6 h-6 text-amber-400" />
            {copy.logTitle(tickets.length)}
          </h2>

          {ticketsQuery.isLoading ? (
            <div className="rounded-2xl border border-slate-800 dark:border-[#2C2C2E] bg-[#1C1C1E] p-10 text-center text-ink-secondary dark:text-[#B0B0B8]">{copy.loading}</div>
          ) : ticketsQuery.isError ? (
            <div className="rounded-2xl border border-red-500/30 bg-red-950/30 p-8 text-center text-red-200">
              <AlertCircle className="mx-auto mb-3 h-7 w-7" />
              <p>{copy.loadError}</p>
              <Button variant="outline" onClick={() => ticketsQuery.refetch()} className="mt-4 border-red-400/40 text-red-100 hover:bg-red-900/40">{copy.retry}</Button>
            </div>
          ) : tickets.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-700 dark:border-[#48484D] bg-[#1C1C1E]/60 p-10 text-center text-ink-secondary dark:text-[#B0B0B8]">{copy.empty}</div>
          ) : (
            <div className="space-y-4">
              {tickets.map((ticket) => (
                <article key={ticket.id} className="bg-[#1C1C1E] border border-slate-800 dark:border-[#2C2C2E] p-5 sm:p-6 rounded-2xl space-y-3 shadow-lg">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800 dark:border-[#2C2C2E] pb-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="bg-amber-500/20 text-amber-400 font-mono text-xs font-bold px-3 py-1 rounded-xl border border-amber-500/30 shrink-0">TCK-{ticket.id}</span>
                      <h3 className="text-sm font-extrabold text-white truncate">{ticket.subject}</h3>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] bg-slate-800 dark:bg-[#2C2C2E] text-slate-300 dark:text-[#D6D6DB] px-3 py-1 rounded-full">{ticketCategoryLabel(ticket.category, language)}</span>
                      <span className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-bold ${ticket.status === 'Resolved' ? 'bg-emerald-500/20 text-emerald-400' : ticket.status === 'InProgress' ? 'bg-bg-muted text-ink-secondary' : 'bg-amber-500/20 text-amber-400'}`}>
                        {ticket.status === 'Resolved' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                        {copy.statusLabels[ticket.status]}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-slate-300 dark:text-[#D6D6DB] leading-6">{ticket.description}</p>
                  <div className="text-xs text-slate-300 dark:text-[#D6D6DB] bg-[#1C1C1E]/60 p-4 rounded-xl border border-slate-800/80 dark:border-[#2C2C2E]/80 flex items-start gap-3">
                    <MessageSquare className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
                    <div>
                      <span className="font-bold text-ink-secondary dark:text-[#B0B0B8] block mb-1">{ticket.lastResponse ? copy.lastResponseLabel(formatDate(ticket.respondedAt ?? ticket.createdAt, locale)) : copy.openedLabel(formatDate(ticket.createdAt, locale))}</span>
                      <p>{ticket.lastResponse || copy.noResponseYet}</p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
