import { useEffect, useRef, useState } from 'react';
import 'altcha';
import type {} from 'altcha/types/react';
import { partnerApplicationErrorTarget } from '@/lib/partnerApplicationErrors';
import coalitionLogo from '@/assets/coalition-college-cost-savings.png.asset.json';
import { CheckCircle2, FileText, GraduationCap, Loader2, Plus, Trash2, Upload } from 'lucide-react';
import { partnerApplicationSchema } from '@/lib/partnerApplicationValidation';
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

interface AltchaWidgetElement extends HTMLElement { reset: () => void }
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
  const [requestedLevel, setRequestedLevel] = useState<'contract_partner' | 'affiliate' | 'unsure' | ''>('');
  const [logo, setLogo] = useState<File | null>(null);
  const [submitterName, setSubmitterName] = useState('');
  const [submitterTitle, setSubmitterTitle] = useState('');
  const [submitterEmail, setSubmitterEmail] = useState('');
  const [submitterPhone, setSubmitterPhone] = useState('');
  const [contacts, setContacts] = useState<Contact[]>([{ name: '', title: '', email: '', phone: '' }]);
  const [documents, setDocuments] = useState<DocumentDraft[]>([]);
  const pricingDocument = documents.find((document) => document.id === PRICING_DOCUMENT_ID);
  const [references, setReferences] = useState<ReferenceDraft[]>([emptyReference()]);
  const [comments, setComments] = useState('');
  const [fax, setFax] = useState('');
  const [altchaPayload, setAltchaPayload] = useState('');
  const altchaWidget = useRef<AltchaWidgetElement>(null);
  const [errors, setErrors] = useState<Errors>({});
  const errorSummary = useRef<HTMLDivElement>(null);
  const [errorLabels, setErrorLabels] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const widget = altchaWidget.current;
    if (!widget) return;
    const handleStateChange = (event: Event) => {
      const { state, payload } = (event as CustomEvent<{ state: string; payload?: string }>).detail;
      const verifiedPayload = state === 'verified' ? payload ?? '' : '';
      setAltchaPayload(verifiedPayload);
      if (verifiedPayload) {
        setErrors((current) => ({ ...current, altcha: undefined }));
        setFormError(null);
      }
    };
    widget.addEventListener('statechange', handleStateChange);
    return () => widget.removeEventListener('statechange', handleStateChange);
  }, []);

  const resetAltcha = () => {
    setAltchaPayload('');
    altchaWidget.current?.reset();
  };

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
      setErrors((current) => ({ ...current, 'application-documents': `You can attach up to ${MAX_PARTNER_APPLICATION_DOCUMENTS} documents.` }));
      return;
    }
    if (chosen.some((file) => !/\.(pdf|docx?|xlsx?|pptx?|png|jpe?g|webp)$/i.test(file.name))) {
      setErrors((current) => ({ ...current, 'application-documents': 'Use PDF, Word, Excel, PowerPoint, PNG, JPG or WebP files.' }));
      return;
    }
    if (chosen.some((file) => file.size <= 0 || file.size > MAX_PARTNER_APPLICATION_DOCUMENT_BYTES)) {
      setErrors((current) => ({ ...current, 'application-documents': 'Each document must be 5 MB or smaller.' }));
      return;
    }
    const total = [...retained.map((document) => document.file), ...chosen].reduce((sum, file) => sum + file.size, 0);
    if (total > MAX_PARTNER_APPLICATION_TOTAL_DOCUMENT_BYTES) {
      setErrors((current) => ({ ...current, 'application-documents': 'Documents may total no more than 15 MB.' }));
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
    setErrors((current) => ({ ...current, 'application-documents': undefined }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const values = {
      companyName, shortDescription, description, websiteUrl,
      categories: [...new Set(categories.split(',').map((category) => category.trim()).filter(Boolean))],
      requestedLevel, submitterName, submitterTitle, submitterEmail, submitterPhone,
      contacts,
      documents: documents.map((document) => ({ title: document.title.trim(), description: document.description.trim() })),
      institutionReferences: references.map((reference) => ({
        institutionName: reference.institution_name, contactName: reference.contact_name,
        contactTitle: reference.contact_title, contactEmail: reference.contact_email,
        contactPhone: reference.contact_phone, notes: reference.notes,
      })),
      logoBase64: logo ? 'selected' : '', altcha: altchaPayload, comments, fax,
    };
    const parsed = partnerApplicationSchema.safeParse(values);
    const next: Errors = {};
    const labels: Record<string, string> = {};
    const addError = (path: Array<string | number>, message: string) => {
      const target = partnerApplicationErrorTarget(path, documents);
      next[target.id] ??= message;
      labels[target.id] = target.label;
    };
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const message = issue.path[0] === 'requestedLevel' ? 'Choose a partnership type.' : issue.message;
        addError(issue.path, message);
      }
    }
    if (!pricingDocument) addError(['pricing'], 'Upload the HESS Discount Pricing Structure document.');
    if (!documents.some((document) => document.id !== PRICING_DOCUMENT_ID)) {
      addError(['documents'], 'Upload at least one additional resource.');
    }
    if (logo && (logo.size <= 0 || logo.size > MAX_LOGO_BYTES || !/\.(png|jpe?g|webp)$/i.test(logo.name))) {
      addError(['logo'], 'Use a PNG, JPG or WebP logo between 1 byte and 1 MB.');
    }
    setErrors(next);
    setErrorLabels(labels);
    if (Object.keys(next).length > 0) {
      setFormError(null);
      requestAnimationFrame(() => errorSummary.current?.focus());
      return;
    }

    setSubmitting(true);
    try {
      const payload = { ...parsed.data, logoBase64: await readBase64(logo!) };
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
        resetAltcha();
        if (result.fields && typeof result.fields === 'object') {
          const serverErrors: Errors = {};
          const serverLabels: Record<string, string> = {};
          for (const [field, messages] of Object.entries(result.fields)) {
            if (!Array.isArray(messages) || !messages.length) continue;
            const target = partnerApplicationErrorTarget([field], documents);
            serverErrors[target.id] = messages.filter((message) => typeof message === 'string').join(' ');
            serverLabels[target.id] = target.label;
          }
          setErrors(serverErrors);
          setErrorLabels(serverLabels);
          requestAnimationFrame(() => errorSummary.current?.focus());
        }
        setFormError(result.error || 'Your application could not be sent. Please try again.');
        return;
      }
      setSubmitted(true);
      window.scrollTo({ top: 0 });
    } catch {
      resetAltcha();
      setFormError('Your application could not be sent. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const fieldError = (name: string) =>
    errors[name] ? <p id={`${name}-error`} className="text-sm text-destructive">{errors[name]}</p> : null;
  const errorProps = (id: string) => ({
    'aria-invalid': !!errors[id],
    'aria-describedby': errors[id] ? `${id}-error` : undefined,
    className: errors[id] ? 'border-destructive ring-1 ring-destructive' : undefined,
  });
  const jumpToField = (id: string) => {
    const field = document.getElementById(id);
    field?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    field?.focus({ preventScroll: true });
  };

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
                partner is listed. All fields are required except Comments.
              </p>
            </div>

            {Object.values(errors).some(Boolean) && (
              <div ref={errorSummary} tabIndex={-1} role="alert" aria-label="Fields needing attention" className="rounded-md border border-destructive bg-destructive/10 p-4 focus:outline-none focus:ring-2 focus:ring-destructive">
                <h2 className="font-semibold text-destructive">Please complete or correct these fields:</h2>
                <p className="mt-1 text-sm">Select a field below to go directly to it.</p>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {Object.entries(errors).filter(([, message]) => message).map(([id, message]) => (
                    <li key={id} className="text-sm">
                      <button type="button" className="text-left text-destructive underline underline-offset-2" onClick={() => jumpToField(id)}>
                        {errorLabels[id] ?? ({ 'application-documents': 'Documents & Resources' }[id] || id)}: {message}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <Card>
              <CardHeader>
                <CardTitle>Company information</CardTitle>
                <CardDescription>This is what members will see on your partner listing.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="companyName">Company name *</Label>
                    <Input required id="companyName" {...errorProps('companyName')} value={companyName} maxLength={200} onChange={(e) => setCompanyName(e.target.value)} />
                    {fieldError('companyName')}
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="websiteUrl">Website *</Label>
                    <Input required id="websiteUrl" {...errorProps('websiteUrl')} value={websiteUrl} maxLength={300} placeholder="https://example.com" onChange={(e) => setWebsiteUrl(e.target.value)} />
                    {fieldError('websiteUrl')}
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="shortDescription">Short description *</Label>
                  <Textarea required id="shortDescription" {...errorProps('shortDescription')} rows={2} value={shortDescription} maxLength={300} placeholder="One or two lines shown in the partner directory." onChange={(e) => setShortDescription(e.target.value)} />
                  {fieldError('shortDescription')}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="description">Full description *</Label>
                  <Textarea required id="description" {...errorProps('description')} rows={6} value={description} maxLength={5000} placeholder="Products, services and how you work with colleges and universities." onChange={(e) => setDescription(e.target.value)} />
                    {fieldError('description')}
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="categories">Categories *</Label>
                    <Input required id="categories" {...errorProps('categories')} value={categories} placeholder="e.g. Cybersecurity, Consulting" onChange={(e) => setCategories(e.target.value)} />
                    {fieldError('categories')}
                    <p className="text-xs text-muted-foreground">Separate with commas.</p>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="logo">Logo (PNG, JPG or WebP, up to 1 MB) *</Label>
                    <Input required id="logo" {...errorProps('logo')} type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setLogo(e.target.files?.[0] ?? null)} />
                    {fieldError('logo')}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Partnership type you are applying for *</Label>
                  <RadioGroup id="requestedLevel" tabIndex={-1} {...errorProps('requestedLevel')} aria-required="true" value={requestedLevel} onValueChange={(value) => setRequestedLevel(value as typeof requestedLevel)} className="gap-2">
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
                  {fieldError('requestedLevel')}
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
                  <Input required id="submitterName" {...errorProps('submitterName')} value={submitterName} maxLength={120} autoComplete="name" onChange={(e) => setSubmitterName(e.target.value)} />
                  {fieldError('submitterName')}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="submitterTitle">Title *</Label>
                  <Input required id="submitterTitle" {...errorProps('submitterTitle')} value={submitterTitle} maxLength={120} autoComplete="organization-title" onChange={(e) => setSubmitterTitle(e.target.value)} />
                    {fieldError('submitterTitle')}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="submitterEmail">Email *</Label>
                  <Input required id="submitterEmail" {...errorProps('submitterEmail')} type="email" value={submitterEmail} maxLength={255} autoComplete="email" onChange={(e) => setSubmitterEmail(e.target.value)} />
                  {fieldError('submitterEmail')}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="submitterPhone">Phone *</Label>
                  <Input required id="submitterPhone" {...errorProps('submitterPhone')} type="tel" value={submitterPhone} maxLength={40} autoComplete="tel" onChange={(e) => setSubmitterPhone(e.target.value)} />
                    {fieldError('submitterPhone')}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Partner contacts</CardTitle>
                <CardDescription>
                  Add at least one complete partner contact for members to reach on your listing.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {contacts.map((contact, index) => (
                  <div key={index} className="grid items-end gap-2 rounded-md border border-border p-3 sm:grid-cols-2">
                    <div className="flex-1 space-y-1"><Input required id={`contact-${index}-name`} {...errorProps(`contact-${index}-name`)} aria-label={`Contact ${index + 1} name`} placeholder="Name" value={contact.name} maxLength={120} onChange={(e) => updateContact(index, { name: e.target.value })} />{fieldError(`contact-${index}-name`)}</div>
                    <div className="flex-1 space-y-1"><Input required id={`contact-${index}-title`} {...errorProps(`contact-${index}-title`)} aria-label={`Contact ${index + 1} title`} placeholder="Title" value={contact.title} maxLength={120} onChange={(e) => updateContact(index, { title: e.target.value })} />{fieldError(`contact-${index}-title`)}</div>
                    <div className="flex-1 space-y-1"><Input required id={`contact-${index}-email`} {...errorProps(`contact-${index}-email`)} aria-label={`Contact ${index + 1} email`} placeholder="Email" type="email" value={contact.email} maxLength={255} onChange={(e) => updateContact(index, { email: e.target.value })} />{fieldError(`contact-${index}-email`)}</div>
                    <div className="flex gap-2">
                      <div className="flex-1 space-y-1"><Input required id={`contact-${index}-phone`} {...errorProps(`contact-${index}-phone`)} aria-label={`Contact ${index + 1} phone`} placeholder="Phone" value={contact.phone} maxLength={40} onChange={(e) => updateContact(index, { phone: e.target.value })} />{fieldError(`contact-${index}-phone`)}</div>
                      <Button type="button" variant="ghost" size="icon" className="shrink-0 text-destructive" aria-label={`Remove contact ${index + 1}`} onClick={() => setContacts(contacts.filter((_, i) => i !== index))}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
                {fieldError('add-contact')}
                {contacts.length < 5 && (
                  <Button id="add-contact" type="button" variant="outline" size="sm" onClick={() => setContacts([...contacts, { name: '', title: '', email: '', phone: '' }])}>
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
                <div className="space-y-1">
                  <Label htmlFor="pricing-document">HESS Discount Pricing Structure *</Label>
                  <p id="pricing-document-description" className="text-sm text-muted-foreground">
                    HESS seldom partners with companies that cannot give our members the best pricing available to private colleges and universities.
                  </p>
                  <Input required={!pricingDocument}
                    id="pricing-document" {...errorProps('pricing-document')}
                    type="file"
                    accept={PARTNER_APPLICATION_DOCUMENT_ACCEPT}
                    aria-describedby={`pricing-document-description pricing-document-limits${errors['pricing-document'] ? ' pricing-document-error' : ''}`}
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
                  {fieldError('pricing-document')}
                </div>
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
                        <Input required
                          id={`document-title-${document.id}`} {...errorProps(`document-title-${document.id}`)}
                          value={document.title}
                          maxLength={160}
                          onChange={(event) => updateDocument(document.id, { title: event.target.value })}
                        />
                        {fieldError(`document-title-${document.id}`)}
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`document-description-${document.id}`}>Description *</Label>
                        <Input required
                          id={`document-description-${document.id}`} {...errorProps(`document-description-${document.id}`)}
                          value={document.description}
                          maxLength={300}
                          onChange={(event) => updateDocument(document.id, { description: event.target.value })}
                        />
                        {fieldError(`document-description-${document.id}`)}
                      </div>
                    </div>
                  </div>
                ))}
                {fieldError('application-documents')}
                {fieldError('documents')}
                {documents.length < MAX_PARTNER_APPLICATION_DOCUMENTS && (
                  <div className="space-y-1">
                    <Label htmlFor="application-documents">Upload additional supporting proposal and documentation.</Label>
                    <Input required={!documents.some((document) => document.id !== PRICING_DOCUMENT_ID)}
                      id="application-documents" {...errorProps('application-documents')}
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
                  At least one reference with complete contact details and notes is required.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {references.map((reference, index) => (
                  <div key={index} className="space-y-3 rounded-md border border-border p-3">
                    <div className="flex items-end gap-2">
                      <div className="flex-1 space-y-1">
                        <Label htmlFor={`reference-institution-${index}`}>Institution name *</Label>
                        <Input required
                          id={`reference-institution-${index}`} {...errorProps(`reference-institution-${index}`)}
                          value={reference.institution_name}
                          maxLength={200}
                          placeholder="College or university"
                          onChange={(event) => updateReference(index, { institution_name: event.target.value })}
                        />
                        {fieldError(`reference-institution-${index}`)}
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
                      <div className="space-y-1"><Input required id={`reference-${index}-contactName`} {...errorProps(`reference-${index}-contactName`)} aria-label={`Reference ${index + 1} contact name`} placeholder="Reference contact name" value={reference.contact_name} maxLength={120} onChange={(event) => updateReference(index, { contact_name: event.target.value })} />{fieldError(`reference-${index}-contactName`)}</div>
                      <div className="space-y-1"><Input required id={`reference-${index}-contactTitle`} {...errorProps(`reference-${index}-contactTitle`)} aria-label={`Reference ${index + 1} contact title`} placeholder="Contact title" value={reference.contact_title} maxLength={120} onChange={(event) => updateReference(index, { contact_title: event.target.value })} />{fieldError(`reference-${index}-contactTitle`)}</div>
                      <div className="space-y-1"><Input required id={`reference-${index}-contactEmail`} {...errorProps(`reference-${index}-contactEmail`)} aria-label={`Reference ${index + 1} contact email`} placeholder="Contact email" type="email" value={reference.contact_email} maxLength={255} onChange={(event) => updateReference(index, { contact_email: event.target.value })} />{fieldError(`reference-${index}-contactEmail`)}</div>
                      <div className="space-y-1"><Input required id={`reference-${index}-contactPhone`} {...errorProps(`reference-${index}-contactPhone`)} aria-label={`Reference ${index + 1} contact phone`} placeholder="Contact phone" type="tel" value={reference.contact_phone} maxLength={40} onChange={(event) => updateReference(index, { contact_phone: event.target.value })} />{fieldError(`reference-${index}-contactPhone`)}</div>
                    </div>
                    <div className="space-y-1"><Textarea required id={`reference-${index}-notes`} {...errorProps(`reference-${index}-notes`)} aria-label={`Reference ${index + 1} notes`} placeholder="Products used, relationship or other notes" rows={2} value={reference.notes} maxLength={1000} onChange={(event) => updateReference(index, { notes: event.target.value })} />{fieldError(`reference-${index}-notes`)}</div>
                  </div>
                ))}
                {fieldError('add-reference')}
                {references.length < MAX_PARTNER_APPLICATION_REFERENCES && (
                  <Button id="add-reference" type="button" variant="outline" size="sm" onClick={() => setReferences([...references, emptyReference()])}>
                    <Plus className="mr-2 h-4 w-4" />
                    Add an institution reference
                  </Button>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Comments (optional)</CardTitle></CardHeader>
              <CardContent className="space-y-1">
                <Label htmlFor="comments">Comments (optional)</Label>
                <Textarea id="comments" {...errorProps('comments')} rows={4} value={comments} maxLength={3000} placeholder="Anything else you would like HESS to know." onChange={(event) => setComments(event.target.value)} />
                {fieldError('comments')}
              </CardContent>
            </Card>

            {/* Hidden from people; automated form-fillers complete it and are ignored. */}
            <div className="hidden" aria-hidden="true">
              <label htmlFor="fax">Fax</label>
              <input id="fax" name="fax" tabIndex={-1} autoComplete="off" value={fax} onChange={(e) => setFax(e.target.value)} />
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Anti-spam verification *</CardTitle>
                <CardDescription>Complete this verification before submitting your application.</CardDescription>
              </CardHeader>
              <CardContent>
                <div
                  id="altcha-verification"
                  tabIndex={-1}
                  aria-invalid={!!errors.altcha}
                  aria-describedby={errors.altcha ? 'altcha-error' : undefined}
                  className={`rounded-md border p-4 focus:outline-none focus:ring-2 focus:ring-primary ${errors.altcha ? 'border-destructive ring-1 ring-destructive' : 'border-border'}`}
                >
                  <altcha-widget
                    ref={altchaWidget}
                    challenge={SUBMIT_URL}
                    auto="off"
                    name="altcha"
                    workers={2}
                    data-testid="altcha-widget"
                  />
                  {fieldError('altcha')}
                </div>
              </CardContent>
            </Card>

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
