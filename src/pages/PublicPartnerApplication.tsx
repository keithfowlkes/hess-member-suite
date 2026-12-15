import { useState } from 'react';
import coalitionLogo from '@/assets/coalition-college-cost-savings.png.asset.json';
import { CheckCircle2, FileText, GraduationCap, Loader2, Plus, Trash2, Upload } from 'lucide-react';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import {
  MAX_PARTNER_APPLICATION_DOCUMENT_BYTES,
  MAX_PARTNER_APPLICATION_DOCUMENTS,
  MAX_PARTNER_APPLICATION_REFERENCES,
  MAX_PARTNER_APPLICATION_TOTAL_DOCUMENT_BYTES,
  PARTNER_APPLICATION_DOCUMENT_ACCEPT,
  PARTNER_LEVEL_LABELS,
} from '@/lib/partnerApplications';

const MAX_LOGO_BYTES = 1024 * 1024;
const PRICING_DOCUMENT_ID = 'hess-discount-pricing';
const PRICING_DOCUMENT_TITLE = 'HESS Discount Pricing Structure';
const SUBMIT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/partner-application-submit`;

const formSchema = z.object({
  companyName: z.string().trim().min(2, 'Enter your company name').max(200),
  shortDescription: z.string().trim().min(10, 'Add a short summary (at least 10 characters)').max(300),
  websiteUrl: z.string().trim().max(300),
  submitterName: z.string().trim().min(2, 'Enter your name').max(120),
  submitterEmail: z.string().trim().email('Enter a valid email address').max(255),
});

interface Contact { name: string; title: string; email: string; phone: string }
interface DocumentDraft { id: string; file: File; title: string; description: string }
interface ReferenceDraft {
  institution_name: string;
  contact_name: string;
  contact_title: string;
  contact_email: string;
  contact_phone: string;
  notes: string;
}
type Errors = Partial<Record<string, string>>;

const emptyReference = (): ReferenceDraft => ({
  institution_name: '', contact_name: '', contact_title: '', contact_email: '', contact_phone: '', notes: '',
});

const formatSize = (bytes: number) => bytes >= 1024 * 1024
  ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  : `${Math.max(1, Math.round(bytes / 1024))} KB`;

const readBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(new Error('The logo could not be read.'));
    reader.readAsDataURL(file);
  });

export default function PublicPartnerApplication() {
  const [companyName, setCompanyName] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [categories, setCategories] = useState('');
  const [requestedLevel, setRequestedLevel] = useState<'contract_partner' | 'affiliate' | 'unsure'>('unsure');
  const [logo, setLogo] = useState<File | null>(null);
  const [submitterName, setSubmitterName] = useState('');
  const [submitterTitle, setSubmitterTitle] = useState('');
  const [submitterEmail, setSubmitterEmail] = useState('');
  const [submitterPhone, setSubmitterPhone] = useState('');
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [documents, setDocuments] = useState<DocumentDraft[]>([]);
  const pricingDocument = documents.find((document) => document.id === PRICING_DOCUMENT_ID);
  const [references, setReferences] = useState<ReferenceDraft[]>([]);
  const [fax, setFax] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const updateContact = (index: number, patch: Partial<Contact>) =>
    setContacts(contacts.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  const updateDocument = (id: string, patch: Partial<Pick<DocumentDraft, 'title' | 'description'>>) =>
    setDocuments(documents.map((document) => document.id === id ? { ...document, ...patch } : document));
  const updateReference = (index: number, patch: Partial<ReferenceDraft>) =>
    setReferences(references.map((reference, i) => i === index ? { ...reference, ...patch } : reference));

  const addDocuments = (fileList: FileList | null, pricing = false) => {
    const chosen = Array.from(fileList ?? []);
    if (!chosen.length) return;
    const retained = pricing ? documents.filter((document) => document.id !== PRICING_DOCUMENT_ID) : documents;
    const available = MAX_PARTNER_APPLICATION_DOCUMENTS - retained.length;
    if (chosen.length > available) {
      setErrors((current) => ({ ...current, documents: `You can attach up to ${MAX_PARTNER_APPLICATION_DOCUMENTS} documents.` }));
      return;
    }
    if (chosen.some((file) => !/\.(pdf|docx?|xlsx?|pptx?|png|jpe?g|webp)$/i.test(file.name))) {
      setErrors((current) => ({ ...current, documents: 'Use PDF, Word, Excel, PowerPoint, PNG, JPG or WebP files.' }));
      return;
    }
    if (chosen.some((file) => file.size <= 0 || file.size > MAX_PARTNER_APPLICATION_DOCUMENT_BYTES)) {
      setErrors((current) => ({ ...current, documents: 'Each document must be 5 MB or smaller.' }));
      return;
    }
    const total = [...retained.map((document) => document.file), ...chosen].reduce((sum, file) => sum + file.size, 0);
    if (total > MAX_PARTNER_APPLICATION_TOTAL_DOCUMENT_BYTES) {
      setErrors((current) => ({ ...current, documents: 'Documents may total no more than 15 MB.' }));
      return;
    }
    setDocuments([
      ...retained,
      ...chosen.map((file) => ({
        id: pricing ? PRICING_DOCUMENT_ID : crypto.randomUUID(),
        file,
        title: pricing ? PRICING_DOCUMENT_TITLE : file.name.replace(/\.[^.]+$/, '').slice(0, 160),
        description: '',
      })),
    ]);
    setErrors((current) => ({ ...current, documents: undefined }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const parsed = formSchema.safeParse({ companyName, shortDescription, websiteUrl, submitterName, submitterEmail });
    const next: Errors = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) next[String(issue.path[0])] ??= issue.message;
    }
    if (logo && logo.size > MAX_LOGO_BYTES) next.logo = 'The logo must be 1 MB or smaller.';
    const listed = contacts.filter((c) => c.name.trim());
    if (listed.some((c) => c.email.trim() && !z.string().email().safeParse(c.email.trim()).success)) {
      next.contacts = 'Check the contact email addresses.';
    }
    if (documents.some((document) => !document.title.trim())) next.documents = 'Give every document a title.';
    const listedReferences = references.filter((reference) => reference.institution_name.trim());
    const incompleteReference = references.some((reference) => !reference.institution_name.trim()
      && [reference.contact_name, reference.contact_title, reference.contact_email, reference.contact_phone, reference.notes]
        .some((value) => value.trim()));
    if (incompleteReference) {
      next.references = 'Enter an institution name or remove the incomplete reference.';
    } else if (listedReferences.some((reference) => reference.contact_email.trim()
      && !z.string().email().safeParse(reference.contact_email.trim()).success)) {
      next.references = 'Check the reference email addresses.';
    }
    setErrors(next);
    if (Object.keys(next).length > 0) {
      setFormError('Please correct the highlighted fields.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        companyName,
        shortDescription,
        description,
        websiteUrl,
        categories: [...new Set(categories.split(',').map((c) => c.trim()).filter(Boolean))].slice(0, 8),
        requestedLevel: requestedLevel === 'unsure' ? null : requestedLevel,
        submitterName,
        submitterTitle,
        submitterEmail,
        submitterPhone,
        contacts: listed.map((c) => ({ name: c.name, title: c.title, email: c.email.trim(), phone: c.phone })),
        documents: documents.map((document) => ({
          title: document.title.trim(),
          description: document.description.trim(),
        })),
        institutionReferences: listedReferences.map((reference) => ({
          institutionName: reference.institution_name.trim(),
          contactName: reference.contact_name.trim(),
          contactTitle: reference.contact_title.trim(),
          contactEmail: reference.contact_email.trim(),
          contactPhone: reference.contact_phone.trim(),
          notes: reference.notes.trim(),
        })),
        logoBase64: logo ? await readBase64(logo) : null,
        fax,
      };
      const formData = new FormData();
      formData.append('payload', JSON.stringify(payload));
      documents.forEach((document, index) => formData.append(`document_${index}`, document.file, document.file.name));

      const response = await fetch(SUBMIT_URL, {
        method: 'POST',
        headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
        body: formData,
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) {
        setFormError(result.error || 'Your application could not be sent. Please try again.');
        return;
      }
      setSubmitted(true);
      window.scrollTo({ top: 0 });
    } catch {
      setFormError('Your application could not be sent. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const fieldError = (name: string) =>
    errors[name] ? <p className="text-sm text-destructive">{errors[name]}</p> : null;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-6 px-4 py-4">
          <img
            src="/lovable-uploads/06437c29-40c8-489a-b779-616d8fc6ab04.png"
            alt="HESS Consortium"
            className="h-[60px] w-auto shrink-0 object-contain"
          />
          <img
            src={coalitionLogo.url}
            alt="Coalition for College Cost Savings"
            className="h-[60px] w-auto shrink-0 object-contain"
          />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8">
        {submitted ? (
          <Card>
            <CardHeader className="items-center text-center">
              <CheckCircle2 className="h-12 w-12 text-primary" />
              <CardTitle>Application received</CardTitle>
              <CardDescription>
                Thank you. Your information for {companyName.trim()} has been sent to the HESS Consortium
                administrators for review. A decision will be emailed to {submitterEmail.trim()}.
              </CardDescription>
            </CardHeader>
          </Card>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-foreground">HESS / Coalition Business Partner Application</h1>
              <p className="mt-2 text-muted-foreground">
                Tell us about your company. HESS Consortium administrators review every application before a
                partner is listed.
              </p>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Company information</CardTitle>
                <CardDescription>This is what members will see on your partner listing.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="companyName">Company name *</Label>
                    <Input id="companyName" value={companyName} maxLength={200} onChange={(e) => setCompanyName(e.target.value)} aria-invalid={!!errors.companyName} />
                    {fieldError('companyName')}
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="websiteUrl">Website</Label>
                    <Input id="websiteUrl" value={websiteUrl} maxLength={300} placeholder="https://example.com" onChange={(e) => setWebsiteUrl(e.target.value)} />
                    {fieldError('websiteUrl')}
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="shortDescription">Short description *</Label>
                  <Textarea id="shortDescription" rows={2} value={shortDescription} maxLength={300} placeholder="One or two lines shown in the partner directory." onChange={(e) => setShortDescription(e.target.value)} aria-invalid={!!errors.shortDescription} />
                  {fieldError('shortDescription')}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="description">Full description</Label>
                  <Textarea id="description" rows={6} value={description} maxLength={5000} placeholder="Products, services and how you work with colleges and universities." onChange={(e) => setDescription(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="pricing-document">HESS Discount Pricing Structure</Label>
                  <p id="pricing-document-description" className="text-sm text-muted-foreground">
                    HESS seldom partners with companies that cannot give our members the best pricing available to private colleges and universities.
                  </p>
                  <Input
                    id="pricing-document"
                    type="file"
                    accept={PARTNER_APPLICATION_DOCUMENT_ACCEPT}
                    aria-describedby="pricing-document-description pricing-document-limits"
                    onChange={(event) => {
                      addDocuments(event.target.files, true);
                      event.currentTarget.value = '';
                    }}
                  />
                  <p id="pricing-document-limits" className="text-xs text-muted-foreground">
                    PDF, Word, Excel, PowerPoint, PNG, JPG or WebP, up to 5 MB. Counts toward the 5-document and 15 MB total limits.
                  </p>
                  {pricingDocument && (
                    <div className="flex items-center justify-between gap-3 rounded-md border border-border p-3">
                      <p className="min-w-0 break-all text-sm text-muted-foreground">
                        {pricingDocument.file.name} · {formatSize(pricingDocument.file.size)}
                      </p>
                      <Button type="button" variant="ghost" size="icon" className="shrink-0 text-destructive" aria-label="Remove pricing document" onClick={() => setDocuments(documents.filter((document) => document.id !== PRICING_DOCUMENT_ID))}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                  {fieldError('documents')}
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="categories">Categories</Label>
                    <Input id="categories" value={categories} placeholder="e.g. Cybersecurity, Consulting" onChange={(e) => setCategories(e.target.value)} />
                    <p className="text-xs text-muted-foreground">Separate with commas.</p>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="logo">Logo (PNG, JPG or WebP, up to 1 MB)</Label>
                    <Input id="logo" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setLogo(e.target.files?.[0] ?? null)} />
                    {fieldError('logo')}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Partnership type you are applying for</Label>
                  <RadioGroup value={requestedLevel} onValueChange={(value) => setRequestedLevel(value as typeof requestedLevel)} className="gap-2">
                    <div className="flex items-center gap-2">
                      <RadioGroupItem value="contract_partner" id="level-contract" />
                      <Label htmlFor="level-contract" className="font-normal">{PARTNER_LEVEL_LABELS.contract_partner}</Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <RadioGroupItem value="affiliate" id="level-affiliate" />
                      <Label htmlFor="level-affiliate" className="font-normal">{PARTNER_LEVEL_LABELS.affiliate}</Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <RadioGroupItem value="unsure" id="level-unsure" />
                      <Label htmlFor="level-unsure" className="font-normal">Not sure yet</Label>
                    </div>
                  </RadioGroup>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Your details</CardTitle>
                <CardDescription>We email the decision on your application to this address.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="submitterName">Your name *</Label>
                  <Input id="submitterName" value={submitterName} maxLength={120} autoComplete="name" onChange={(e) => setSubmitterName(e.target.value)} aria-invalid={!!errors.submitterName} />
                  {fieldError('submitterName')}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="submitterTitle">Title</Label>
                  <Input id="submitterTitle" value={submitterTitle} maxLength={120} autoComplete="organization-title" onChange={(e) => setSubmitterTitle(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="submitterEmail">Email *</Label>
                  <Input id="submitterEmail" type="email" value={submitterEmail} maxLength={255} autoComplete="email" onChange={(e) => setSubmitterEmail(e.target.value)} aria-invalid={!!errors.submitterEmail} />
                  {fieldError('submitterEmail')}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="submitterPhone">Phone</Label>
                  <Input id="submitterPhone" type="tel" value={submitterPhone} maxLength={40} autoComplete="tel" onChange={(e) => setSubmitterPhone(e.target.value)} />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Partner contacts</CardTitle>
                <CardDescription>
                  People members can reach, shown on your listing. If you add none, you will be listed as the contact.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {contacts.map((contact, index) => (
                  <div key={index} className="grid items-end gap-2 rounded-md border border-border p-3 sm:grid-cols-2">
                    <Input aria-label={`Contact ${index + 1} name`} placeholder="Name" value={contact.name} maxLength={120} onChange={(e) => updateContact(index, { name: e.target.value })} />
                    <Input aria-label={`Contact ${index + 1} title`} placeholder="Title" value={contact.title} maxLength={120} onChange={(e) => updateContact(index, { title: e.target.value })} />
                    <Input aria-label={`Contact ${index + 1} email`} placeholder="Email" type="email" value={contact.email} maxLength={255} onChange={(e) => updateContact(index, { email: e.target.value })} />
                    <div className="flex gap-2">
                      <Input aria-label={`Contact ${index + 1} phone`} placeholder="Phone" value={contact.phone} maxLength={40} onChange={(e) => updateContact(index, { phone: e.target.value })} />
                      <Button type="button" variant="ghost" size="icon" className="shrink-0 text-destructive" aria-label={`Remove contact ${index + 1}`} onClick={() => setContacts(contacts.filter((_, i) => i !== index))}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
                {fieldError('contacts')}
                {contacts.length < 5 && (
                  <Button type="button" variant="outline" size="sm" onClick={() => setContacts([...contacts, { name: '', title: '', email: '', phone: '' }])}>
                    <Plus className="mr-2 h-4 w-4" />
                    Add a contact
                  </Button>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><FileText className="h-5 w-5 text-primary" />Documents &amp; Resources</CardTitle>
                <CardDescription>
                  Share product sheets, service overviews, pricing information or other resources for members.
                  Up to {MAX_PARTNER_APPLICATION_DOCUMENTS} files, 5 MB each and 15 MB total.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {documents.filter((document) => document.id !== PRICING_DOCUMENT_ID).map((document, index) => (
                  <div key={document.id} className="space-y-3 rounded-md border border-border p-3">
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 break-all text-sm text-muted-foreground">
                        {document.file.name} · {formatSize(document.file.size)}
                      </p>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="shrink-0 text-destructive"
                        aria-label={`Remove document ${index + 1}`}
                        onClick={() => setDocuments(documents.filter((item) => item.id !== document.id))}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label htmlFor={`document-title-${document.id}`}>Document title *</Label>
                        <Input
                          id={`document-title-${document.id}`}
                          value={document.title}
                          maxLength={160}
                          onChange={(event) => updateDocument(document.id, { title: event.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`document-description-${document.id}`}>Description (optional)</Label>
                        <Input
                          id={`document-description-${document.id}`}
                          value={document.description}
                          maxLength={300}
                          onChange={(event) => updateDocument(document.id, { description: event.target.value })}
                        />
                      </div>
                    </div>
                  </div>
                ))}
                {fieldError('documents')}
                {documents.length < MAX_PARTNER_APPLICATION_DOCUMENTS && (
                  <div className="space-y-1">
                    <Label htmlFor="application-documents" className="sr-only">Attach documents</Label>
                    <Input
                      id="application-documents"
                      type="file"
                      multiple
                      accept={PARTNER_APPLICATION_DOCUMENT_ACCEPT}
                      onChange={(event) => {
                        addDocuments(event.target.files);
                        event.currentTarget.value = '';
                      }}
                    />
                    <p className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Upload className="h-3.5 w-3.5" />PDF, Word, Excel, PowerPoint, PNG, JPG or WebP.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><GraduationCap className="h-5 w-5 text-primary" />Current higher education institution references</CardTitle>
                <CardDescription>
                  Add colleges or universities that currently use your products or services and can speak with HESS members.
                  Reference contact details are optional.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {references.map((reference, index) => (
                  <div key={index} className="space-y-3 rounded-md border border-border p-3">
                    <div className="flex items-end gap-2">
                      <div className="flex-1 space-y-1">
                        <Label htmlFor={`reference-institution-${index}`}>Institution name *</Label>
                        <Input
                          id={`reference-institution-${index}`}
                          value={reference.institution_name}
                          maxLength={200}
                          placeholder="College or university"
                          onChange={(event) => updateReference(index, { institution_name: event.target.value })}
                        />
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="shrink-0 text-destructive"
                        aria-label={`Remove institution reference ${index + 1}`}
                        onClick={() => setReferences(references.filter((_, i) => i !== index))}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Input aria-label={`Reference ${index + 1} contact name`} placeholder="Reference contact name (optional)" value={reference.contact_name} maxLength={120} onChange={(event) => updateReference(index, { contact_name: event.target.value })} />
                      <Input aria-label={`Reference ${index + 1} contact title`} placeholder="Contact title (optional)" value={reference.contact_title} maxLength={120} onChange={(event) => updateReference(index, { contact_title: event.target.value })} />
                      <Input aria-label={`Reference ${index + 1} contact email`} placeholder="Contact email (optional)" type="email" value={reference.contact_email} maxLength={255} onChange={(event) => updateReference(index, { contact_email: event.target.value })} />
                      <Input aria-label={`Reference ${index + 1} contact phone`} placeholder="Contact phone (optional)" type="tel" value={reference.contact_phone} maxLength={40} onChange={(event) => updateReference(index, { contact_phone: event.target.value })} />
                    </div>
                    <Textarea aria-label={`Reference ${index + 1} notes`} placeholder="Products used, relationship or other notes (optional)" rows={2} value={reference.notes} maxLength={1000} onChange={(event) => updateReference(index, { notes: event.target.value })} />
                  </div>
                ))}
                {fieldError('references')}
                {references.length < MAX_PARTNER_APPLICATION_REFERENCES && (
                  <Button type="button" variant="outline" size="sm" onClick={() => setReferences([...references, emptyReference()])}>
                    <Plus className="mr-2 h-4 w-4" />
                    Add an institution reference
                  </Button>
                )}
              </CardContent>
            </Card>

            {/* Hidden from people; automated form-fillers complete it and are ignored. */}
            <div className="hidden" aria-hidden="true">
              <label htmlFor="fax">Fax</label>
              <input id="fax" name="fax" tabIndex={-1} autoComplete="off" value={fax} onChange={(e) => setFax(e.target.value)} />
            </div>

            {formError && (
              <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {formError}
              </p>
            )}

            <Button type="submit" size="lg" disabled={submitting} className="w-full sm:w-auto">
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Submit application
            </Button>
          </form>
        )}
      </main>
    </div>
  );
}
