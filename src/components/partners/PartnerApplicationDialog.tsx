import { useState } from 'react';
import { CheckCircle2, Loader2, Plus, Trash2, XCircle } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import {
  useReviewPartnerApplication,
  useSavePartnerApplication,
  type PartnerApplicationFields,
} from '@/hooks/usePartnerApplications';
import {
  PARTNER_LEVEL_LABELS,
  type PartnerApplication,
  type PartnerApplicationContact,
  type PartnerLevelKind,
} from '@/lib/partnerApplications';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null = an administrator is adding an application by hand. */
  application: PartnerApplication | null;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function PartnerApplicationDialog({ open, onOpenChange, application }: Props) {
  const { toast } = useToast();
  const save = useSavePartnerApplication();
  const review = useReviewPartnerApplication();

  const [companyName, setCompanyName] = useState(application?.company_name ?? '');
  const [websiteUrl, setWebsiteUrl] = useState(application?.website_url ?? '');
  const [shortDescription, setShortDescription] = useState(application?.short_description ?? '');
  const [description, setDescription] = useState(application?.description ?? '');
  const [memberOffer, setMemberOffer] = useState(application?.member_offer ?? '');
  const [categories, setCategories] = useState((application?.categories ?? []).join(', '));
  const [submitterName, setSubmitterName] = useState(application?.submitter_name ?? '');
  const [submitterTitle, setSubmitterTitle] = useState(application?.submitter_title ?? '');
  const [submitterEmail, setSubmitterEmail] = useState(application?.submitter_email ?? '');
  const [submitterPhone, setSubmitterPhone] = useState(application?.submitter_phone ?? '');
  const [contacts, setContacts] = useState<PartnerApplicationContact[]>(application?.contacts ?? []);
  const [level, setLevel] = useState<PartnerLevelKind>(
    application?.approved_level ?? application?.requested_level ?? 'affiliate',
  );
  const [note, setNote] = useState('');
  const [notify, setNotify] = useState(true);

  const approved = application?.status === 'approved';
  const busy = save.isPending || review.isPending;

  const fields = (): PartnerApplicationFields | null => {
    if (!companyName.trim() || !submitterName.trim() || !EMAIL.test(submitterEmail.trim())) {
      toast({
        title: 'Missing details',
        description: 'Company name, submitter name and a valid submitter email are required.',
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
      categories: [...new Set(categories.split(',').map((c) => c.trim()).filter(Boolean))].slice(0, 8),
      requested_level: application ? application.requested_level : level,
      submitter_name: submitterName.trim(),
      submitter_title: submitterTitle.trim() || null,
      submitter_email: submitterEmail.trim().toLowerCase(),
      submitter_phone: submitterPhone.trim() || null,
      contacts: contacts.filter((c) => c.name.trim()),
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{application ? `Review ${application.company_name}` : 'Add partner application'}</DialogTitle>
          <DialogDescription>
            {approved
              ? 'This application was approved. Changes to the live listing are made in the Business Partners list.'
              : 'Edit the submitted details, then approve it as a Business Contract Partner or Business Affiliate, or decline it.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-foreground">Company</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="app-company">Company name</Label>
                <Input id="app-company" value={companyName} maxLength={200} onChange={(e) => setCompanyName(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="app-website">Website</Label>
                <Input id="app-website" value={websiteUrl} maxLength={300} onChange={(e) => setWebsiteUrl(e.target.value)} />
              </div>
            </div>
            {application?.logo_url && (
              <img src={application.logo_url} alt="Submitted logo" className="h-14 w-28 rounded border border-border object-contain" />
            )}
            <div className="space-y-1">
              <Label htmlFor="app-short">Short description</Label>
              <Textarea id="app-short" rows={2} value={shortDescription} maxLength={300} onChange={(e) => setShortDescription(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="app-description">Full description</Label>
              <Textarea id="app-description" rows={5} value={description} maxLength={5000} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="app-offer">Offer for HESS members</Label>
              <Textarea id="app-offer" rows={3} value={memberOffer} maxLength={3000} onChange={(e) => setMemberOffer(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="app-categories">Categories (comma separated)</Label>
              <Input id="app-categories" value={categories} onChange={(e) => setCategories(e.target.value)} />
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-foreground">Submitted by</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="app-sub-name">Name</Label>
                <Input id="app-sub-name" value={submitterName} maxLength={120} onChange={(e) => setSubmitterName(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="app-sub-title">Title</Label>
                <Input id="app-sub-title" value={submitterTitle} maxLength={120} onChange={(e) => setSubmitterTitle(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="app-sub-email">Email (decision is sent here)</Label>
                <Input id="app-sub-email" type="email" value={submitterEmail} maxLength={255} onChange={(e) => setSubmitterEmail(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="app-sub-phone">Phone</Label>
                <Input id="app-sub-phone" value={submitterPhone} maxLength={40} onChange={(e) => setSubmitterPhone(e.target.value)} />
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-foreground">Partner contacts for the listing</h3>
            {contacts.length === 0 && (
              <p className="text-sm text-muted-foreground">None added — the submitter will be listed as the contact.</p>
            )}
            {contacts.map((contact, index) => (
              <div key={index} className="grid items-end gap-2 rounded-md border border-border p-3 sm:grid-cols-[1fr_1fr_1fr_1fr_auto]">
                <Input aria-label="Contact name" placeholder="Name" value={contact.name} maxLength={120} onChange={(e) => updateContact(index, { name: e.target.value })} />
                <Input aria-label="Contact title" placeholder="Title" value={contact.title ?? ''} maxLength={120} onChange={(e) => updateContact(index, { title: e.target.value })} />
                <Input aria-label="Contact email" placeholder="Email" value={contact.email ?? ''} maxLength={255} onChange={(e) => updateContact(index, { email: e.target.value })} />
                <Input aria-label="Contact phone" placeholder="Phone" value={contact.phone ?? ''} maxLength={40} onChange={(e) => updateContact(index, { phone: e.target.value })} />
                <Button type="button" variant="ghost" size="sm" className="text-destructive" aria-label="Remove contact" onClick={() => setContacts(contacts.filter((_, i) => i !== index))}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            {contacts.length < 5 && (
              <Button type="button" variant="outline" size="sm" onClick={() => setContacts([...contacts, { name: '', title: '', email: '', phone: '' }])}>
                <Plus className="mr-2 h-4 w-4" />
                Add contact
              </Button>
            )}
          </section>

          {!approved && (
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
                <Label htmlFor="app-note">Brief explanation for the submitter (optional)</Label>
                <Textarea id="app-note" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Included in the email to the submitter." />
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
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
