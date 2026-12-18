import { useState } from 'react';
import { CheckCircle2, Download, FileText, GraduationCap, Loader2, Plus, Trash2, Upload, XCircle } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { getPartnerFileUrl, uploadPartnerDocument } from '@/hooks/useBusinessPartners';
import {
  useReviewPartnerApplication,
  useSavePartnerApplication,
  type PartnerApplicationFields,
} from '@/hooks/usePartnerApplications';
import {
  MAX_PARTNER_APPLICATION_DOCUMENT_BYTES,
  MAX_PARTNER_APPLICATION_DOCUMENTS,
  MAX_PARTNER_APPLICATION_REFERENCES,
  PARTNER_APPLICATION_DOCUMENT_ACCEPT,
  PARTNER_LEVEL_LABELS,
  type PartnerApplication,
  type PartnerApplicationContact,
  type PartnerApplicationDocument,
  type PartnerApplicationReference,
  type PartnerLevelKind,
} from '@/lib/partnerApplications';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null = an administrator is adding an application by hand. */
  application: PartnerApplication | null;
  /** Board members can inspect every submitted field without changing anything. */
  readOnly?: boolean;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function ReadOnlyField({ label, value, emptyText = 'Not provided' }: { label: string; value?: string | null; emptyText?: string }) {
  return (
    <div className="min-w-0 space-y-1">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">{value?.trim() || emptyText}</p>
    </div>
  );
}

function ReadOnlySection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 rounded-lg border border-border bg-card p-4">
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {children}
    </section>
  );
}

export function PartnerApplicationDialog({ open, onOpenChange, application, readOnly = false }: Props) {
  const { toast } = useToast();
  const save = useSavePartnerApplication();
  const review = useReviewPartnerApplication();

  const [companyName, setCompanyName] = useState(application?.company_name ?? '');
  const [websiteUrl, setWebsiteUrl] = useState(application?.website_url ?? '');
  const [shortDescription, setShortDescription] = useState(application?.short_description ?? '');
  const [description, setDescription] = useState(application?.description ?? '');
  const [comments, setComments] = useState(application?.comments ?? '');
  const [memberOffer, setMemberOffer] = useState(application?.member_offer ?? '');
  const [categories, setCategories] = useState((application?.categories ?? []).join(', '));
  const [submitterName, setSubmitterName] = useState(application?.submitter_name ?? '');
  const [submitterTitle, setSubmitterTitle] = useState(application?.submitter_title ?? '');
  const [submitterEmail, setSubmitterEmail] = useState(application?.submitter_email ?? '');
  const [submitterPhone, setSubmitterPhone] = useState(application?.submitter_phone ?? '');
  const [contacts, setContacts] = useState<PartnerApplicationContact[]>(application?.contacts ?? []);
  const [documents, setDocuments] = useState<PartnerApplicationDocument[]>(application?.documents ?? []);
  const [references, setReferences] = useState<PartnerApplicationReference[]>(application?.institution_references ?? []);
  const [uploading, setUploading] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [level, setLevel] = useState<PartnerLevelKind>(
    application?.approved_level ?? application?.requested_level ?? 'affiliate',
  );
  const [note, setNote] = useState(application?.admin_note ?? '');
  const [notify, setNotify] = useState(true);

  const approved = application?.status === 'approved';
  const busy = save.isPending || review.isPending || uploading;

  const fields = (): PartnerApplicationFields | null => {
    if (!companyName.trim() || !submitterName.trim() || !EMAIL.test(submitterEmail.trim())) {
      toast({
        title: 'Missing details',
        description: 'Company name, submitter name and a valid submitter email are required.',
        variant: 'destructive',
      });
      return null;
    }
    const incompleteReference = references.some((reference) => !reference.institution_name?.trim()
      && [reference.contact_name, reference.contact_title, reference.contact_email, reference.contact_phone, reference.notes]
        .some((value) => value?.trim()));
    if (incompleteReference || references.some((reference) => reference.contact_email && !EMAIL.test(reference.contact_email.trim()))) {
      toast({
        title: 'Check institution references',
        description: 'Each reference needs an institution name and a valid contact email when one is entered.',
        variant: 'destructive',
      });
      return null;
    }
    return {
      company_name: companyName.trim().slice(0, 200),
      website_url: websiteUrl.trim() || null,
      short_description: shortDescription.trim() || null,
      description: description.trim() || null,
      member_offer: memberOffer.trim() || null,
      comments: comments.trim() || null,
      categories: [...new Set(categories.split(',').map((c) => c.trim()).filter(Boolean))].slice(0, 8),
      requested_level: application ? application.requested_level : level,
      submitter_name: submitterName.trim(),
      submitter_title: submitterTitle.trim() || null,
      submitter_email: submitterEmail.trim().toLowerCase(),
      submitter_phone: submitterPhone.trim() || null,
      contacts: contacts.filter((c) => c.name.trim()),
      documents: documents.map((document, index) => ({
        ...document,
        title: document.title.trim() || document.file_name,
        description: document.description?.trim() || null,
        display_order: index,
      })),
      institution_references: references
        .filter((reference) => reference.institution_name?.trim())
        .map((reference) => ({
          institution_name: reference.institution_name.trim(),
          contact_name: reference.contact_name?.trim() || null,
          contact_title: reference.contact_title?.trim() || null,
          contact_email: reference.contact_email?.trim().toLowerCase() || null,
          contact_phone: reference.contact_phone?.trim() || null,
          notes: reference.notes?.trim() || null,
        })),
    };
  };

  const saveOnly = async () => {
    const next = fields();
    if (!next) return;
    await save.mutateAsync({ id: application?.id, fields: next });
    toast({ title: 'Saved', description: 'Application saved.' });
    onOpenChange(false);
  };

  // A decision always uses what is on screen, so edits are saved first.
  const decide = async (action: 'approve' | 'decline') => {
    const next = fields();
    if (!next) return;
    const saved = await save.mutateAsync({ id: application?.id, fields: next });
    await review.mutateAsync(
      action === 'approve'
        ? { action, id: saved.id, level, note: note.trim() || undefined, notify }
        : { action, id: saved.id, note: note.trim() || undefined, notify },
    );
    onOpenChange(false);
  };

  const updateContact = (index: number, patch: Partial<PartnerApplicationContact>) =>
    setContacts(contacts.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  const updateDocument = (index: number, patch: Partial<PartnerApplicationDocument>) =>
    setDocuments(documents.map((document, i) => i === index ? { ...document, ...patch } : document));
  const updateReference = (index: number, patch: Partial<PartnerApplicationReference>) =>
    setReferences(references.map((reference, i) => i === index ? { ...reference, ...patch } : reference));

  const addDocument = async (file?: File) => {
    if (!file) return;
    if (documents.length >= MAX_PARTNER_APPLICATION_DOCUMENTS) return;
    if (!/\.(pdf|docx?|xlsx?|pptx?|png|jpe?g|webp)$/i.test(file.name) || file.size <= 0 || file.size > MAX_PARTNER_APPLICATION_DOCUMENT_BYTES) {
      toast({ title: 'Unsupported document', description: 'Use a supported file type, 5 MB or smaller.', variant: 'destructive' });
      return;
    }
    setUploading(true);
    try {
      const uploaded = await uploadPartnerDocument(file, `applications/${crypto.randomUUID()}`);
      setDocuments([...documents, {
        ...uploaded,
        title: file.name.replace(/\.[^.]+$/, '').slice(0, 160),
        description: '',
        display_order: documents.length,
      }]);
    } catch (error: any) {
      toast({ title: 'Upload failed', description: error?.message || 'Could not upload this document.', variant: 'destructive' });
    } finally {
      setUploading(false);
    }
  };

  const downloadDocument = async (document: PartnerApplicationDocument) => {
    setDownloading(document.file_path);
    try {
      window.open(await getPartnerFileUrl(document.file_path), '_blank', 'noopener,noreferrer');
    } catch (error: any) {
      toast({ title: 'Download unavailable', description: error?.message || 'Please try again.', variant: 'destructive' });
    } finally {
      setDownloading(null);
    }
  };

  if (readOnly && application) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Review {application.company_name}</DialogTitle>
            <DialogDescription>
              All submitted application details are shown below as formatted text. This view is read-only.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5">
            <div className="grid gap-4 rounded-lg border border-border bg-muted/30 p-4 sm:grid-cols-2">
              <ReadOnlyField
                label="Requested partnership level"
                value={application.requested_level ? PARTNER_LEVEL_LABELS[application.requested_level] : null}
              />
              {application.status === 'approved' && (
                <ReadOnlyField
                  label="Approved partnership level"
                  value={application.approved_level ? PARTNER_LEVEL_LABELS[application.approved_level] : null}
                />
              )}
            </div>

            {(application.status === 'approved' || application.status === 'declined') && (
              <section
                className={`space-y-2 rounded-lg border p-4 ${application.status === 'declined' ? 'border-destructive/20 bg-destructive/5' : 'border-primary/20 bg-primary/5'}`}
                aria-label={application.status === 'approved' ? 'Approval reason' : 'Decline reason'}
              >
                <h3 className="text-sm font-semibold text-foreground">
                  {application.status === 'approved' ? 'Approval reason' : 'Decline reason'}
                </h3>
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
                  {application.admin_note || 'No reason was recorded for this decision.'}
                </p>
              </section>
            )}

            <ReadOnlySection title="Company">
              {application.logo_url && (
                <img src={application.logo_url} alt="Submitted logo" className="h-14 w-28 rounded border border-border object-contain" />
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <ReadOnlyField label="Company name" value={application.company_name} />
                <ReadOnlyField label="Website" value={application.website_url} />
                <ReadOnlyField label="Categories" value={application.categories.join(', ')} />
                <ReadOnlyField label="Short description" value={application.short_description} />
              </div>
              <ReadOnlyField label="Full description" value={application.description} />
              <ReadOnlyField label="Offer for HESS members" value={application.member_offer} />
            </ReadOnlySection>

            <ReadOnlySection title="Submitted by">
              <div className="grid gap-4 sm:grid-cols-2">
                <ReadOnlyField label="Name" value={application.submitter_name} />
                <ReadOnlyField label="Title" value={application.submitter_title} />
                <ReadOnlyField label="Email" value={application.submitter_email} />
                <ReadOnlyField label="Phone" value={application.submitter_phone} />
              </div>
            </ReadOnlySection>

            <ReadOnlySection title="Partner contacts for the listing">
              {contacts.length === 0 ? (
                <p className="text-sm text-muted-foreground">None added — the submitter will be listed as the contact.</p>
              ) : (
                contacts.map((contact, index) => (
                  <div key={index} className="grid gap-4 rounded-md bg-muted/30 p-4 sm:grid-cols-2">
                    <ReadOnlyField label={`Contact ${index + 1} name`} value={contact.name} />
                    <ReadOnlyField label="Title" value={contact.title} />
                    <ReadOnlyField label="Email" value={contact.email} />
                    <ReadOnlyField label="Phone" value={contact.phone} />
                  </div>
                ))
              )}
            </ReadOnlySection>

            <ReadOnlySection title="Documents & Resources">
              {documents.length === 0 ? (
                <p className="text-sm text-muted-foreground">No documents submitted.</p>
              ) : (
                documents.map((document) => (
                  <div key={document.file_path} className="space-y-4 rounded-md bg-muted/30 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="min-w-0 break-all text-xs text-muted-foreground">{document.file_name}</p>
                      <Button type="button" variant="outline" size="sm" disabled={downloading === document.file_path} onClick={() => downloadDocument(document)}>
                        <Download className="mr-1 h-4 w-4" />{downloading === document.file_path ? 'Preparing…' : 'Open'}
                      </Button>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <ReadOnlyField label="Document title" value={document.title} />
                      <ReadOnlyField label="Description" value={document.description} emptyText="No description provided" />
                    </div>
                  </div>
                ))
              )}
            </ReadOnlySection>

            <ReadOnlySection title="Current higher education institution references">
              {references.length === 0 ? (
                <p className="text-sm text-muted-foreground">No institution references submitted.</p>
              ) : (
                references.map((reference, index) => (
                  <div key={index} className="space-y-4 rounded-md bg-muted/30 p-4">
                    <ReadOnlyField label={`Institution ${index + 1}`} value={reference.institution_name} />
                    <div className="grid gap-4 sm:grid-cols-2">
                      <ReadOnlyField label="Contact name" value={reference.contact_name} />
                      <ReadOnlyField label="Contact title" value={reference.contact_title} />
                      <ReadOnlyField label="Contact email" value={reference.contact_email} />
                      <ReadOnlyField label="Contact phone" value={reference.contact_phone} />
                    </div>
                    <ReadOnlyField label="Reference notes" value={reference.notes} emptyText="No notes provided" />
                  </div>
                ))
              )}
            </ReadOnlySection>

            <ReadOnlySection title="Comments">
              <ReadOnlyField label="Applicant comments (optional)" value={application.comments} emptyText="No comments provided." />
            </ReadOnlySection>
          </div>

          <div className="mt-6 flex justify-end">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{application ? `Review ${application.company_name}` : 'Add partner application'}</DialogTitle>
          <DialogDescription>
            {readOnly
              ? 'All submitted application details are shown below. This view is read-only.'
              : approved
                ? 'This application was approved. Changes to the live listing are made in the Business Partners list.'
                : 'Edit the submitted details, then approve it as a Business Contract Partner or Business Affiliate, or decline it.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {readOnly && application?.requested_level && (
            <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-sm text-foreground">
              <span className="font-medium">Requested partnership level:</span> {PARTNER_LEVEL_LABELS[application.requested_level]}
            </p>
          )}
          {readOnly && application?.status === 'declined' && (
            <section className="space-y-1 rounded-md border border-destructive/20 bg-destructive/5 p-4" aria-label="Decline reason">
              <h3 className="text-sm font-semibold text-foreground">Decline reason</h3>
              <p className="whitespace-pre-wrap break-words text-sm text-foreground">
                {application.admin_note || 'No reason was recorded for this decision.'}
              </p>
            </section>
          )}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-foreground">Company</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="app-company">Company name</Label>
                <Input id="app-company" value={companyName} maxLength={200} readOnly={readOnly} onChange={(e) => setCompanyName(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="app-website">Website</Label>
                <Input id="app-website" value={websiteUrl} maxLength={300} readOnly={readOnly} onChange={(e) => setWebsiteUrl(e.target.value)} />
              </div>
            </div>
            {application?.logo_url && (
              <img src={application.logo_url} alt="Submitted logo" className="h-14 w-28 rounded border border-border object-contain" />
            )}
            <div className="space-y-1">
              <Label htmlFor="app-short">Short description</Label>
              <Textarea id="app-short" rows={2} value={shortDescription} maxLength={300} readOnly={readOnly} onChange={(e) => setShortDescription(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="app-description">Full description</Label>
              <Textarea id="app-description" rows={5} value={description} maxLength={5000} readOnly={readOnly} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="app-offer">Offer for HESS members</Label>
              <Textarea id="app-offer" rows={3} value={memberOffer} maxLength={3000} readOnly={readOnly} onChange={(e) => setMemberOffer(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="app-categories">Categories (comma separated)</Label>
              <Input id="app-categories" value={categories} readOnly={readOnly} onChange={(e) => setCategories(e.target.value)} />
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-foreground">Submitted by</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="app-sub-name">Name</Label>
                <Input id="app-sub-name" value={submitterName} maxLength={120} readOnly={readOnly} onChange={(e) => setSubmitterName(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="app-sub-title">Title</Label>
                <Input id="app-sub-title" value={submitterTitle} maxLength={120} readOnly={readOnly} onChange={(e) => setSubmitterTitle(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="app-sub-email">Email (decision is sent here)</Label>
                <Input id="app-sub-email" type="email" value={submitterEmail} maxLength={255} readOnly={readOnly} onChange={(e) => setSubmitterEmail(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="app-sub-phone">Phone</Label>
                <Input id="app-sub-phone" value={submitterPhone} maxLength={40} readOnly={readOnly} onChange={(e) => setSubmitterPhone(e.target.value)} />
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-foreground">Partner contacts for the listing</h3>
            {contacts.length === 0 && (
              <p className="text-sm text-muted-foreground">None added — the submitter will be listed as the contact.</p>
            )}
            {contacts.map((contact, index) => (
              <div key={index} className={`grid items-end gap-2 rounded-md border border-border p-3 ${readOnly ? 'sm:grid-cols-4' : 'sm:grid-cols-[1fr_1fr_1fr_1fr_auto]'}`}>
                <Input aria-label="Contact name" placeholder="Name" value={contact.name} maxLength={120} readOnly={readOnly} onChange={(e) => updateContact(index, { name: e.target.value })} />
                <Input aria-label="Contact title" placeholder="Title" value={contact.title ?? ''} maxLength={120} readOnly={readOnly} onChange={(e) => updateContact(index, { title: e.target.value })} />
                <Input aria-label="Contact email" placeholder="Email" value={contact.email ?? ''} maxLength={255} readOnly={readOnly} onChange={(e) => updateContact(index, { email: e.target.value })} />
                <Input aria-label="Contact phone" placeholder="Phone" value={contact.phone ?? ''} maxLength={40} readOnly={readOnly} onChange={(e) => updateContact(index, { phone: e.target.value })} />
                {!readOnly && (
                  <Button type="button" variant="ghost" size="sm" className="text-destructive" aria-label="Remove contact" onClick={() => setContacts(contacts.filter((_, i) => i !== index))}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}
            {!readOnly && contacts.length < 5 && (
              <Button type="button" variant="outline" size="sm" onClick={() => setContacts([...contacts, { name: '', title: '', email: '', phone: '' }])}>
                <Plus className="mr-2 h-4 w-4" />
                Add contact
              </Button>
            )}
          </section>

          <section className="space-y-3">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground"><FileText className="h-4 w-4" />Documents &amp; Resources</h3>
              <p className="text-xs text-muted-foreground">These files are added to the approved partner listing for signed-in members to download.</p>
            </div>
            {documents.length === 0 && <p className="text-sm text-muted-foreground">No documents submitted.</p>}
            {documents.map((document, index) => (
              <div key={document.file_path} className="space-y-3 rounded-md border border-border p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="min-w-0 break-all text-xs text-muted-foreground">{document.file_name}</p>
                  <div className="flex shrink-0 gap-1">
                    <Button type="button" variant="ghost" size="sm" disabled={downloading === document.file_path} onClick={() => downloadDocument(document)}>
                      <Download className="mr-1 h-4 w-4" />{downloading === document.file_path ? 'Preparing…' : 'Open'}
                    </Button>
                    {!readOnly && (
                      <Button type="button" variant="ghost" size="sm" className="text-destructive" aria-label={`Remove document ${index + 1}`} onClick={() => setDocuments(documents.filter((_, i) => i !== index))}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor={`app-document-title-${index}`}>Document title</Label>
                    <Input id={`app-document-title-${index}`} value={document.title} maxLength={160} readOnly={readOnly} onChange={(event) => updateDocument(index, { title: event.target.value })} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`app-document-description-${index}`}>Description (optional)</Label>
                    <Input id={`app-document-description-${index}`} value={document.description ?? ''} maxLength={300} readOnly={readOnly} onChange={(event) => updateDocument(index, { description: event.target.value })} />
                  </div>
                </div>
              </div>
            ))}
            {!readOnly && documents.length < MAX_PARTNER_APPLICATION_DOCUMENTS && (
              <div className="flex items-center gap-3">
                <Input
                  aria-label="Add application document"
                  type="file"
                  accept={PARTNER_APPLICATION_DOCUMENT_ACCEPT}
                  disabled={uploading}
                  onChange={async (event) => {
                    await addDocument(event.target.files?.[0]);
                    event.currentTarget.value = '';
                  }}
                />
                {uploading ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : <Upload className="h-4 w-4 shrink-0 text-muted-foreground" />}
              </div>
            )}
            {!readOnly && (
              <p className="text-xs text-muted-foreground">Up to {MAX_PARTNER_APPLICATION_DOCUMENTS} files, 5 MB each. Save changes after adding or removing a document.</p>
            )}
          </section>

          <section className="space-y-3">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground"><GraduationCap className="h-4 w-4" />Current higher education institution references</h3>
              <p className="text-xs text-muted-foreground">Institution names appear on the approved partner listing for signed-in members.</p>
            </div>
            {references.length === 0 && <p className="text-sm text-muted-foreground">No institution references submitted.</p>}
            {references.map((reference, index) => (
              <div key={index} className="space-y-3 rounded-md border border-border p-3">
                <div className="flex items-end gap-2">
                  <div className="flex-1 space-y-1">
                    <Label htmlFor={`app-reference-institution-${index}`}>Institution name</Label>
                    <Input id={`app-reference-institution-${index}`} value={reference.institution_name} maxLength={200} readOnly={readOnly} onChange={(event) => updateReference(index, { institution_name: event.target.value })} />
                  </div>
                  {!readOnly && (
                    <Button type="button" variant="ghost" size="icon" className="shrink-0 text-destructive" aria-label={`Remove institution reference ${index + 1}`} onClick={() => setReferences(references.filter((_, i) => i !== index))}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input aria-label={`Reference ${index + 1} contact name`} placeholder="Contact name (optional)" value={reference.contact_name ?? ''} maxLength={120} readOnly={readOnly} onChange={(event) => updateReference(index, { contact_name: event.target.value })} />
                  <Input aria-label={`Reference ${index + 1} contact title`} placeholder="Contact title (optional)" value={reference.contact_title ?? ''} maxLength={120} readOnly={readOnly} onChange={(event) => updateReference(index, { contact_title: event.target.value })} />
                  <Input aria-label={`Reference ${index + 1} contact email`} type="email" placeholder="Contact email (optional)" value={reference.contact_email ?? ''} maxLength={255} readOnly={readOnly} onChange={(event) => updateReference(index, { contact_email: event.target.value })} />
                  <Input aria-label={`Reference ${index + 1} contact phone`} placeholder="Contact phone (optional)" value={reference.contact_phone ?? ''} maxLength={40} readOnly={readOnly} onChange={(event) => updateReference(index, { contact_phone: event.target.value })} />
                </div>
                <Textarea aria-label={`Reference ${index + 1} notes`} rows={2} placeholder="Products used, relationship or other notes (optional)" value={reference.notes ?? ''} maxLength={1000} readOnly={readOnly} onChange={(event) => updateReference(index, { notes: event.target.value })} />
              </div>
            ))}
            {!readOnly && references.length < MAX_PARTNER_APPLICATION_REFERENCES && (
              <Button type="button" variant="outline" size="sm" onClick={() => setReferences([...references, { institution_name: '', contact_name: '', contact_title: '', contact_email: '', contact_phone: '', notes: '' }])}>
                <Plus className="mr-2 h-4 w-4" />Add institution reference
              </Button>
            )}
          </section>

          <section className="space-y-1">
            <Label htmlFor="app-comments">Comments (optional)</Label>
            <Textarea id="app-comments" rows={4} value={comments} maxLength={3000} readOnly={readOnly} onChange={(event) => setComments(event.target.value)} />
          </section>

          {!readOnly && !approved && (
            <section className="space-y-3 rounded-md border border-border bg-muted/40 p-4">
              <h3 className="text-sm font-semibold text-foreground">Decision</h3>
              {application?.requested_level && (
                <p className="text-sm text-muted-foreground">
                  Requested: {PARTNER_LEVEL_LABELS[application.requested_level]}
                </p>
              )}
              <div className="space-y-1">
                <Label>Approve as</Label>
                <Select value={level} onValueChange={(value) => setLevel(value as PartnerLevelKind)}>
                  <SelectTrigger aria-label="Approve as"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="contract_partner">{PARTNER_LEVEL_LABELS.contract_partner}</SelectItem>
                    <SelectItem value="affiliate">{PARTNER_LEVEL_LABELS.affiliate}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="app-note">Decision explanation or decline reason (optional)</Label>
                <Textarea
                  id="app-note"
                  rows={3}
                  maxLength={1000}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="For a decline, briefly explain why the application was declined."
                  aria-describedby="app-note-help"
                />
                <p id="app-note-help" className="text-xs text-muted-foreground">
                  Saved with the application for admins and board members, and included in the decision email.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox id="app-notify" checked={notify} onCheckedChange={(value) => setNotify(value === true)} />
                <Label htmlFor="app-notify" className="font-normal">
                  Email the decision to {submitterEmail || 'the submitter'}
                </Label>
              </div>
            </section>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            {readOnly ? (
              <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
            ) : (
              <>
                <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
                <Button variant="outline" onClick={saveOnly} disabled={busy}>
                  {save.isPending && !review.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Save changes
                </Button>
                {!approved && (
                  <>
                    <Button variant="destructive" onClick={() => decide('decline')} disabled={busy}>
                      <XCircle className="mr-2 h-4 w-4" />
                      Decline
                    </Button>
                    <Button onClick={() => decide('approve')} disabled={busy}>
                      {review.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
                      Approve and publish
                    </Button>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
