import { useEffect, useRef, useState } from 'react';
import 'altcha';
import type {} from 'altcha/types/react';
import { partnerApplicationErrorTarget } from '@/lib/partnerApplicationErrors';
import coalitionLogo from '@/assets/coalition-college-cost-savings.png.asset.json';
import {
  ArrowRight, Building2, CheckCircle2, ClipboardList, FileCheck2, FileText, GraduationCap,
  Loader2, Mail, MessageSquare, Plus, ShieldCheck, Sparkles, Trash2, Upload, UserRound, UsersRound,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { partnerApplicationSchema } from '@/lib/partnerApplicationValidation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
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

interface ApplicationSectionProps {
  step: string;
  icon: LucideIcon;
  title: string;
  description?: string;
  children: React.ReactNode;
}

function ApplicationSection({ step, icon: Icon, title, description, children }: ApplicationSectionProps) {
  return (
    <Card className="overflow-hidden rounded-2xl border-border/70 shadow-sm hover:shadow-md">
      <CardHeader className="border-b border-border/70 bg-muted/40 p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Section {step}</p>
            <CardTitle className="text-xl">{title}</CardTitle>
            {description && <CardDescription className="leading-relaxed">{description}</CardDescription>}
          </div>
        </div>
      </CardHeader>
      {children}
    </Card>
  );
}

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
    <div className="min-h-screen bg-muted/30">
      <header className="border-b border-border/70 bg-card/95">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-4 py-5 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-6">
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
          <p className="hidden text-sm font-medium text-muted-foreground md:block">Partnership application</p>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        {submitted ? (
          <Card className="mx-auto mt-8 max-w-2xl overflow-hidden rounded-3xl border-primary/15 py-8 shadow-lg">
            <CardHeader className="items-center gap-4 text-center">
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/10">
                <CheckCircle2 className="h-11 w-11 text-primary" />
              </div>
              <div className="space-y-3">
                <CardTitle className="text-3xl">Application received</CardTitle>
                <CardDescription className="max-w-lg text-base leading-relaxed">
                  Thank you. Your information for {companyName.trim()} has been sent to the HESS Consortium
                  administrators for review. A decision will be emailed to {submitterEmail.trim()}.
                </CardDescription>
              </div>
              <div className="mt-2 flex items-center gap-2 rounded-full bg-muted px-4 py-2 text-sm text-muted-foreground">
                <Mail className="h-4 w-4 text-primary" /> Watch your inbox for our decision
              </div>
            </CardHeader>
          </Card>
        ) : (
          <>
            <section className="relative overflow-hidden rounded-3xl border border-primary/10 bg-primary px-6 py-9 text-primary-foreground shadow-lg sm:px-10 sm:py-12">
              <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-secondary/15" aria-hidden="true" />
              <div className="absolute -bottom-24 right-1/3 h-48 w-48 rounded-full bg-primary-foreground/5" aria-hidden="true" />
              <div className="relative max-w-3xl">
                <div className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-secondary-foreground">
                  <Sparkles className="h-3.5 w-3.5" /> Partner with HESS
                </div>
                <h1 className="mt-5 text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
                  HESS / Coalition <span className="text-secondary">Business Partner Application</span>
                </h1>
                <p className="mt-5 max-w-2xl text-base leading-relaxed text-primary-foreground/80 sm:text-lg">
                  Tell us about your company and how you support higher education. HESS Consortium administrators
                  review every application before a partner is listed.
                </p>
                <div className="mt-7 flex flex-wrap gap-x-5 gap-y-3 text-sm text-primary-foreground/90">
                  <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-secondary" />Admin-reviewed applications</span>
                  <span className="flex items-center gap-2"><GraduationCap className="h-4 w-4 text-secondary" />Higher education focused</span>
                  <span className="flex items-center gap-2"><Mail className="h-4 w-4 text-secondary" />Decision delivered by email</span>
                </div>
                <p className="mt-6 text-sm text-primary-foreground/70">All fields are required except Comments.</p>
              </div>
              <div className="relative mt-6 flex justify-end">
                <Dialog>
                  <DialogTrigger asChild>
                    <Button type="button" variant="secondary" className="h-auto whitespace-normal rounded-xl px-4 py-3 text-left">
                      <ClipboardList className="mr-2 h-4 w-4 shrink-0" aria-hidden="true" />
                      How it works & what to have ready
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-2xl rounded-2xl">
                    <DialogHeader>
                      <DialogTitle>Application guide</DialogTitle>
                      <DialogDescription>Learn how the review works and what to prepare before applying.</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-5">
                <Card className="rounded-2xl border-border/70 shadow-sm">
                  <CardHeader className="p-5 pb-3">
                    <CardTitle className="flex items-center gap-2 text-lg"><ClipboardList className="h-5 w-5 text-primary" />How it works</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-5 p-5 pt-2">
                    {[
                      ['1', 'Submit your profile', 'Tell us about your company, contacts and higher education experience.'],
                      ['2', 'HESS reviews your information', 'Administrators review your pricing, documents and references.'],
                      ['3', 'Receive a decision by email', 'We’ll contact you at the email address provided above.'],
                    ].map(([number, title, description]) => (
                      <div key={number} className="flex gap-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{number}</span>
                        <div>
                          <p className="text-sm font-semibold">{title}</p>
                          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>

                <Card className="rounded-2xl border-border/70 shadow-sm">
                  <CardHeader className="p-5 pb-3">
                    <CardTitle className="flex items-center gap-2 text-lg"><FileCheck2 className="h-5 w-5 text-primary" />Have these ready</CardTitle>
                  </CardHeader>
                  <CardContent className="p-5 pt-2">
                    <ul className="space-y-3 text-sm text-muted-foreground">
                      {['Company logo', 'HESS discount pricing structure', 'Supporting proposal or documentation', 'A current higher education reference'].map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{item}
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>

                <div className="flex gap-3 rounded-2xl bg-primary/5 p-4 text-sm text-muted-foreground">
                  <ShieldCheck className="h-5 w-5 shrink-0 text-primary" />
                  <p className="leading-relaxed">HESS administrators review your information before any partner listing is published.</p>
                </div>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </section>

            <div className="mt-8">
              <form onSubmit={handleSubmit} noValidate className="min-w-0 space-y-6">
            {Object.values(errors).some(Boolean) && (
              <div ref={errorSummary} tabIndex={-1} role="alert" aria-label="Fields needing attention" className="rounded-2xl border border-destructive bg-destructive/10 p-5 shadow-sm focus:outline-none focus:ring-2 focus:ring-destructive">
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

            <ApplicationSection
              step="01"
              icon={Building2}
              title="Company information"
              description="This is what members will see on your partner listing."
            >
              <CardContent className="space-y-5 p-5 sm:p-6">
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
                  <RadioGroup id="requestedLevel" tabIndex={-1} {...errorProps('requestedLevel')} aria-required="true" value={requestedLevel} onValueChange={(value) => setRequestedLevel(value as typeof requestedLevel)} className="grid gap-3 sm:grid-cols-3">
                    <Label htmlFor="level-contract" className="flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-background p-3 text-sm font-normal transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                      <RadioGroupItem value="contract_partner" id="level-contract" />
                      {PARTNER_LEVEL_LABELS.contract_partner}
                    </Label>
                    <Label htmlFor="level-affiliate" className="flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-background p-3 text-sm font-normal transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                      <RadioGroupItem value="affiliate" id="level-affiliate" />
                      {PARTNER_LEVEL_LABELS.affiliate}
                    </Label>
                    <Label htmlFor="level-unsure" className="flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-background p-3 text-sm font-normal transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                      <RadioGroupItem value="unsure" id="level-unsure" />
                      Not sure yet
                    </Label>
                  </RadioGroup>
                  {fieldError('requestedLevel')}
                </div>
              </CardContent>
            </ApplicationSection>

            <ApplicationSection
              step="02"
              icon={UserRound}
              title="Your details"
              description="We email the decision on your application to this address."
            >
              <CardContent className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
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
            </ApplicationSection>

            <ApplicationSection
              step="03"
              icon={UsersRound}
              title="Partner contacts"
              description="Add at least one complete partner contact for members to reach on your listing."
            >
              <CardContent className="space-y-4 p-5 sm:p-6">
                {contacts.map((contact, index) => (
                  <div key={index} className="grid items-end gap-3 rounded-xl border border-border/80 bg-muted/20 p-4 sm:grid-cols-2">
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
            </ApplicationSection>

            <ApplicationSection
              step="04"
              icon={FileText}
              title="Documents & Resources"
              description={`Share product sheets, service overviews, pricing information or other resources for members. Up to ${MAX_PARTNER_APPLICATION_DOCUMENTS} files, 5 MB each and 15 MB total.`}
            >
              <CardContent className="space-y-5 p-5 sm:p-6">
                <div className="space-y-3 rounded-xl border border-dashed border-primary/30 bg-primary/5 p-4">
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
                  <div key={document.id} className="space-y-4 rounded-xl border border-border/80 bg-muted/20 p-4">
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
                  <div className="space-y-3 rounded-xl border border-dashed border-primary/30 bg-primary/5 p-4">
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
            </ApplicationSection>

            <ApplicationSection
              step="05"
              icon={GraduationCap}
              title="Current higher education institution references"
              description="Add colleges or universities that currently use your products or services and can speak with HESS members. At least one reference with complete contact details and notes is required."
            >
              <CardContent className="space-y-4 p-5 sm:p-6">
                {references.map((reference, index) => (
                  <div key={index} className="space-y-4 rounded-xl border border-border/80 bg-muted/20 p-4">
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
            </ApplicationSection>

            <ApplicationSection
              step="06"
              icon={MessageSquare}
              title="Comments (optional)"
              description="Share anything else you would like HESS to know."
            >
              <CardContent className="space-y-2 p-5 sm:p-6">
                <Label htmlFor="comments">Comments (optional)</Label>
                <Textarea id="comments" {...errorProps('comments')} rows={4} value={comments} maxLength={3000} placeholder="Anything else you would like HESS to know." onChange={(event) => setComments(event.target.value)} />
                {fieldError('comments')}
              </CardContent>
            </ApplicationSection>

            {/* Hidden from people; automated form-fillers complete it and are ignored. */}
            <div className="hidden" aria-hidden="true">
              <label htmlFor="fax">Fax</label>
              <input id="fax" name="fax" tabIndex={-1} autoComplete="off" value={fax} onChange={(e) => setFax(e.target.value)} />
            </div>

            <ApplicationSection
              step="07"
              icon={ShieldCheck}
              title="Anti-spam verification *"
              description="Complete this verification before submitting your application."
            >
              <CardContent className="p-5 sm:p-6">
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
            </ApplicationSection>

            {formError && (
              <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {formError}
              </p>
            )}

            <div className="rounded-2xl border border-primary/15 bg-primary/5 p-5 sm:flex sm:items-center sm:justify-between sm:gap-6 sm:p-6">
              <div className="mb-4 sm:mb-0">
                <p className="font-semibold text-foreground">Ready for review?</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Submit your application and we’ll email the decision to your listed address.</p>
              </div>
              <Button type="submit" variant="premium" size="xl" disabled={submitting} className="w-full shrink-0 rounded-xl sm:w-auto">
                {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ArrowRight className="mr-2 h-4 w-4" />}
                Submit application
              </Button>
            </div>
              </form>


            </div>
          </>
        )}
      </main>

      <footer className="border-t border-border/70 py-6">
        <p className="px-4 text-center text-xs text-muted-foreground">
          Copyright {new Date().getFullYear()} HESS Consortium. Business partner applications are reviewed before publication.
        </p>
      </footer>
    </div>
  );
}
