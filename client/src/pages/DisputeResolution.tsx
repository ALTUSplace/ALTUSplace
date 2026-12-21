import React, { useState } from 'react';
import { ShieldAlert, CheckCircle2, Clock, MessageSquare, PlusCircle, Paperclip, Upload, X, Check, AlertCircle, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { trpc } from '@/lib/trpc';
import { toast } from 'sonner';
import { useLanguage, getLocaleForLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/_core/hooks/useAuth";
import { useLocation } from "wouter";
import { DISPUTE_COPY, DISPUTE_TYPE_VALUES, disputeCopy, disputeTypeLabel } from '@/lib/disputeCopy';

type DisputeStatus = 'Open' | 'UnderReview' | 'Resolved' | 'Rejected';
type DisputeAttachment = { id: number; name: string; mimeType: string; size: number; url: string };
type Dispute = {
  id: number;
  bookingId: number;
  type: string;
  description: string;
  status: DisputeStatus;
  resolutionNote: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
  attachments: DisputeAttachment[];
};

type UploadableFile = { name: string; mimeType: string; contentBase64: string };

type Copy = (typeof DISPUTE_COPY)["ar"];

const formatDate = (value: Date | string, locale: string) => new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(value));
const parseBookingId = (value: string) => {
  const match = value.trim().match(/(\d+)$/);
  return match ? Number(match[1]) : NaN;
};

function fileToBase64(file: File, copy: Copy): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(new Error(copy.errorFileRead(file.name)));
    reader.readAsDataURL(file);
  });
}

import { useSEO } from "@/lib/seo";

export default function DisputeResolution() {
  const { language, direction } = useLanguage();
  const copy = disputeCopy(language);
  const locale = getLocaleForLanguage(language);
  useSEO({ title: copy.seoTitle, description: copy.seoDescription, path: "/dispute-resolution", language });
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();
  // A signed-out visitor gets a sign-in prompt, not a failed request. Without
  // this the query fires unauthenticated, react-query retried the 401 three
  // times over eight seconds and the page showed its load-error state, which
  // reads as a broken site to someone who is simply not signed in.
  const disputesQuery = trpc.disputes.listMine.useQuery(undefined, {
    enabled: isAuthenticated && !authLoading,
    retry: 1,
    refetchOnWindowFocus: false,
  });
  const createDispute = trpc.disputes.create.useMutation({
    onSuccess: async () => {
      await utils.disputes.listMine.invalidate();
      setIsOpenModal(false);
      setNewBookingRef('');
      setNewDescription('');
      setSelectedFiles([]);
      toast.success(copy.toastOpened);
    },
    onError: (error) => toast.error(language === 'ar' && error.message ? error.message : copy.toastOpenFailed),
  });

  const [isOpenModal, setIsOpenModal] = useState(false);
  const [newBookingRef, setNewBookingRef] = useState('');
  const [newType, setNewType] = useState<string>(DISPUTE_TYPE_VALUES[0]);
  const [newDescription, setNewDescription] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [selectedDispute, setSelectedDispute] = useState<Dispute | null>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const incoming = Array.from(event.target.files ?? []);
    if (incoming.length === 0) return;
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    const invalid = incoming.find((file) => !allowed.includes(file.type));
    if (invalid) {
      toast.error(copy.toastUnsupportedType(invalid.name));
      event.target.value = '';
      return;
    }
    const combinedSize = [...selectedFiles, ...incoming].reduce((total, file) => total + file.size, 0);
    if (combinedSize > 10 * 1024 * 1024) {
      toast.error(copy.toastTotalTooLarge);
      event.target.value = '';
      return;
    }
    if (selectedFiles.length + incoming.length > 5) {
      toast.error(copy.toastTooManyFiles);
      event.target.value = '';
      return;
    }
    setSelectedFiles((current) => [...current, ...incoming]);
    event.target.value = '';
  };

  const removeFile = (index: number) => setSelectedFiles((current) => current.filter((_, itemIndex) => itemIndex !== index));

  const handleCreateDispute = async (event: React.FormEvent) => {
    event.preventDefault();
    const bookingId = parseBookingId(newBookingRef);
    if (!Number.isInteger(bookingId) || bookingId <= 0 || !newDescription.trim()) {
      toast.error(copy.toastInvalidBookingRef);
      return;
    }
    try {
      const attachments: UploadableFile[] = await Promise.all(selectedFiles.map(async (file) => ({ name: file.name, mimeType: file.type, contentBase64: await fileToBase64(file, copy) })));
      createDispute.mutate({ bookingId, type: newType, description: newDescription.trim(), attachments });
    } catch (error) {
      toast.error(error instanceof Error && language === 'ar' ? error.message : copy.toastPrepareFailed);
    }
  };

  const disputes = (disputesQuery.data ?? []) as Dispute[];

  return (
    <div className="min-h-screen bg-bg-muted py-10 px-4 sm:px-6 lg:px-8" dir={direction}>
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-bg-surface p-6 rounded-2xl shadow-sm border border-border-subtle">
          <div>
            <div className="flex items-center gap-2 text-accent-amber font-semibold mb-1"><ShieldAlert className="w-5 h-5" /><span>{copy.kicker}</span></div>
            <h1 className="text-2xl sm:text-3xl font-bold text-ink-primary">{copy.title}</h1>
            <p className="text-ink-secondary mt-1 text-sm">{copy.lead}</p>
          </div>
          <Dialog open={isOpenModal} onOpenChange={setIsOpenModal}>
            <DialogTrigger asChild>
              <Button className="bg-bg-surface hover:bg-bg-surface text-ink-primary gap-2 font-medium shadow-md"><PlusCircle className="w-4 h-4" /> {copy.openButton}</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
              <DialogHeader><DialogTitle className="text-ink-primary text-xl font-bold">{copy.dialogTitle}</DialogTitle></DialogHeader>
              <form onSubmit={handleCreateDispute} className="space-y-4 pt-3">
                <div>
                  <label className="text-sm font-medium text-ink-secondary block mb-1">{copy.bookingRef}</label>
                  <Input placeholder={copy.bookingRefPlaceholder} value={newBookingRef} onChange={(event) => setNewBookingRef(event.target.value)} required />
                  <p className="mt-1 text-xs text-ink-secondary">{copy.bookingRefHint}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-ink-secondary block mb-1">{copy.disputeType}</label>
                  <Select value={newType} onValueChange={setNewType}>
                    <SelectTrigger><SelectValue placeholder={copy.disputeTypePlaceholder} /></SelectTrigger>
                    <SelectContent>
                      {DISPUTE_TYPE_VALUES.map((value, index) => (
                        <SelectItem key={value} value={value}>{copy.types[index]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium text-ink-secondary block mb-1">{copy.description}</label>
                  <Textarea placeholder={copy.descriptionPlaceholder} rows={4} value={newDescription} onChange={(event) => setNewDescription(event.target.value)} maxLength={5000} required />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-ink-secondary flex items-center justify-between"><span>{copy.attachments}</span><span className="text-xs text-ink-secondary">{copy.limitBadge}</span></label>
                  <div className="border-2 border-dashed border-border-subtle rounded-xl p-4 text-center hover:border-accent-amber transition-colors bg-bg-muted cursor-pointer relative">
                    <input type="file" multiple accept="image/jpeg,image/png,image/webp,.pdf,.doc,.docx" onChange={handleFileChange} className="absolute inset-0 opacity-0 cursor-pointer w-full h-full" />
                    <div className="flex flex-col items-center justify-center space-y-2"><Upload className="w-8 h-8 text-accent-amber" /><p className="text-sm font-medium text-ink-secondary">{copy.dropzoneTitle}</p><p className="text-xs text-ink-secondary">{copy.fileTypesHint}</p></div>
                  </div>
                  {selectedFiles.length > 0 && <div className="space-y-2 mt-2"><p className="text-xs font-semibold text-ink-secondary">{copy.filesChosen} ({selectedFiles.length}):</p><div className="space-y-1.5 max-h-32 overflow-y-auto pe-1">{selectedFiles.map((file, index) => <div key={`${file.name}-${index}`} className="flex items-center justify-between bg-bg-muted px-3 py-1.5 rounded-lg text-xs text-ink-secondary"><span className="truncate max-w-[260px] flex items-center gap-1.5 font-medium"><Paperclip className="w-3.5 h-3.5 text-ink-secondary" />{file.name}</span><button type="button" onClick={() => removeFile(index)} className="relative text-accent-red hover:text-accent-red p-1 rounded-lg transition-colors hover:bg-accent-red-soft after:absolute after:-inset-[11px] after:content-['']" aria-label={copy.removeFile(file.name)}><X className="w-3.5 h-3.5" /></button></div>)}</div></div>}
                </div>
                <DialogFooter className="pt-2"><Button type="submit" disabled={createDispute.isPending} className="w-full bg-bg-surface hover:bg-bg-surface disabled:opacity-60 text-ink-primary font-medium">{createDispute.isPending ? copy.submitPending : copy.submitIdle}</Button></DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
          <Dialog open={selectedDispute !== null} onOpenChange={(open) => { if (!open) setSelectedDispute(null); }}>
            <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="text-ink-primary text-xl font-bold">
                  {copy.detailsTitle(selectedDispute ? `DSP-${selectedDispute.id}` : '')}
                </DialogTitle>
              </DialogHeader>
              {selectedDispute && (
                <div className="space-y-4 pt-2 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className={selectedDispute.status === 'Resolved' ? 'bg-accent-green-soft' : selectedDispute.status === 'Rejected' ? 'bg-accent-red-soft text-ink-primary' : 'bg-ink-primary text-bg-surface'}>
                      {copy.statusLabels[selectedDispute.status]}
                    </Badge>
                    <span className="text-ink-secondary">{copy.bookingLabel(String(selectedDispute.bookingId))}</span>
                    <span className="text-ink-secondary">{copy.lastUpdate(formatDate(selectedDispute.updatedAt, locale))}</span>
                  </div>
                  <div className="rounded-xl bg-bg-muted border border-border-subtle p-4 space-y-2">
                    <p className="font-semibold text-ink-primary">{disputeTypeLabel(selectedDispute.type, language)}</p>
                    <p className="leading-7 text-ink-secondary whitespace-pre-wrap">{selectedDispute.description}</p>
                  </div>
                  {selectedDispute.resolutionNote ? (
                    <div className="rounded-xl border border-accent-green bg-accent-green-soft p-4 text-accent-green">
                      <p className="font-semibold mb-1">{copy.committeeNote}</p>
                      <p className="leading-7 whitespace-pre-wrap">{selectedDispute.resolutionNote}</p>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-accent-amber/30 bg-accent-amber-soft p-4 text-accent-amber">
                      {copy.committeePending}
                    </div>
                  )}
                  {selectedDispute.attachments.length > 0 && (
                    <div className="space-y-2">
                      <p className="font-semibold text-ink-primary">{copy.evidence}</p>
                      <div className="flex flex-wrap gap-2">
                        {selectedDispute.attachments.map((file) => (
                          <a key={file.id} href={file.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-bg-surface px-3 py-2 text-xs text-ink-secondary hover:border-accent-amber focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-amber">
                            <Paperclip className="w-3.5 h-3.5 text-accent-amber" />
                            <span className="max-w-[220px] truncate">{file.name}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setSelectedDispute(null)}>{copy.close}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        <div className="bg-bg-surface rounded-2xl shadow-sm border border-border-subtle p-6 space-y-6">
          <h2 className="text-xl font-bold text-ink-primary border-b pb-3">{copy.logTitle}</h2>
          {authLoading ? (
            <div className="rounded-xl border border-border-subtle bg-bg-muted p-10 text-center text-ink-secondary">{copy.loading}</div>
          ) : !isAuthenticated ? (
            <div className="rounded-xl border border-border-subtle bg-bg-muted p-10 text-center space-y-3">
              <ShieldAlert className="mx-auto h-7 w-7 text-accent-amber" />
              <p className="font-bold text-ink-primary">{copy.signInTitle}</p>
              <p className="text-sm text-ink-secondary">{copy.signInBody}</p>
              <Button onClick={() => setLocation('/login')} className="bg-bg-surface hover:bg-bg-surface text-ink-primary font-medium">{copy.signInButton}</Button>
            </div>
          ) : disputesQuery.isLoading ? (
            <div className="rounded-xl border border-border-subtle bg-bg-muted p-10 text-center text-ink-secondary">{copy.loading}</div>
          ) : disputesQuery.isError ? (
            <div className="rounded-xl border border-accent-red bg-accent-red-soft p-8 text-center text-accent-red"><AlertCircle className="mx-auto mb-3 h-7 w-7" /><p>{copy.loadError}</p><Button variant="outline" onClick={() => disputesQuery.refetch()} className="mt-4 border-accent-red text-accent-red hover:bg-accent-red-soft">{copy.retry}</Button></div>
          ) : disputes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border-subtle bg-bg-muted p-10 text-center text-ink-secondary">{copy.empty}</div>
          ) : (
            <div className="space-y-6">
              {disputes.map((dispute) => {
                const step = dispute.status === 'Resolved' || dispute.status === 'Rejected' ? 4 : dispute.status === 'UnderReview' ? 2 : 1;
                return <Card key={dispute.id} className="border-border-subtle bg-bg-muted/50 shadow-none"><CardHeader className="pb-3"><div className="flex flex-col md:flex-row md:items-center justify-between gap-3"><div className="space-y-1.5"><div className="flex items-center gap-3 flex-wrap"><span className="font-mono font-bold text-ink-primary text-sm bg-bg-muted px-2.5 py-1 rounded-md">DSP-{dispute.id}</span><span className="text-sm text-ink-secondary font-medium">{copy.bookingLabel(String(dispute.bookingId))}</span><Badge variant={dispute.status === 'Resolved' ? 'default' : 'secondary'} className={dispute.status === 'Resolved' ? 'bg-accent-green-soft' : dispute.status === 'Rejected' ? 'bg-accent-red-soft text-ink-primary' : 'bg-ink-primary text-bg-surface'}>{copy.statusLabels[dispute.status]}</Badge></div><CardTitle className="text-base text-ink-primary">{disputeTypeLabel(dispute.type, language)}</CardTitle></div><span className="text-xs text-ink-secondary">{formatDate(dispute.createdAt, locale)}</span></div></CardHeader><CardContent className="space-y-5"><p className="text-sm text-ink-secondary">{dispute.description}</p><div className="bg-bg-surface p-4 rounded-xl border border-border-subtle space-y-3"><div className="flex justify-between items-center text-xs font-semibold text-ink-secondary"><span>{copy.stagesTitle}</span><span className="text-accent-amber font-bold">{copy.stageOf(step)}</span></div><div className="grid grid-cols-2 sm:grid-cols-4 gap-3">{copy.stages.map((stage, index) => { const stepNumber = index + 1; const completed = stepNumber < step; const current = stepNumber === step; return <div key={stage.label} className="relative flex flex-col items-center text-center"><div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold mb-1.5 ${completed ? 'bg-accent-green-soft text-bg-surface' : current ? 'bg-ink-primary text-bg-surface ring-4 ring-accent-amber' : 'bg-bg-muted text-ink-secondary'}`}>{completed ? <Check className="w-4 h-4" /> : stepNumber}</div><span className={`text-xs font-bold ${current ? 'text-accent-amber' : completed ? 'text-accent-green' : 'text-ink-secondary'}`}>{stage.label}</span><span className="text-[10px] text-ink-secondary">{stage.desc}</span></div>; })}</div></div>{dispute.resolutionNote && <div className="rounded-xl border border-accent-green bg-accent-green-soft p-4 text-sm text-accent-green"><strong>{copy.committeeNote}:</strong> {dispute.resolutionNote}</div>}{dispute.attachments.length > 0 && <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-border-subtle"><span className="text-xs text-ink-secondary flex items-center gap-1 font-medium"><Paperclip className="w-3.5 h-3.5" /> {copy.evidence}:</span>{dispute.attachments.map((file) => <a key={file.id} href={file.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-bg-surface border border-border-subtle px-2.5 py-1.5 text-xs text-ink-secondary hover:border-accent-amber"><Paperclip className="w-3.5 h-3.5 text-accent-amber" />{file.name}<ExternalLink className="w-3 h-3" /></a>)}</div>}<div className="flex items-center gap-2 text-xs text-ink-secondary"><Clock className="w-4 h-4" />{copy.lastUpdate(formatDate(dispute.updatedAt, locale))}</div><Button variant="outline" size="sm" className="gap-1.5 text-ink-secondary" onClick={() => setSelectedDispute(dispute)} aria-label={`${copy.openDetails} DSP-${dispute.id}`}><MessageSquare className="w-4 h-4 text-accent-clay" /> {copy.openDetails}</Button></CardContent></Card>;
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
