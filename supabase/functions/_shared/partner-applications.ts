// Shared rules and emails for partner applications (public form + admin review).
import { escapeHtml, PORTAL_URL } from './meeting-polls.ts';

export type PartnerLevelKind = 'contract_partner' | 'affiliate';

export const PARTNER_LEVEL_LABELS: Record<PartnerLevelKind, string> = {
  contract_partner: 'Business Contract Partner',
  affiliate: 'Business Affiliate',
};

/** Which of the two approvable statuses a partnership level name stands for. Mirrors src/lib/partnerApplications.ts. */
export function partnerLevelKind(levelName: string | null | undefined): PartnerLevelKind | null {
  const name = (levelName ?? '').toLowerCase();
  if (name.includes('affiliate')) return 'affiliate';
  if (name.includes('contract')) return 'contract_partner';
  return null;
}

export const slugify = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

/** A page address not already taken: acme, acme-2, acme-3 … */
export function uniqueSlug(name: string, taken: string[]): string {
  const base = slugify(name) || 'partner';
  const used = new Set(taken);
  if (!used.has(base)) return base;
  for (let n = 2; ; n++) {
    const candidate = `${base.slice(0, 74)}-${n}`;
    if (!used.has(candidate)) return candidate;
  }
}

/** Submitted text is never trusted as HTML: escape it, then keep the paragraphs and line breaks. */
export function textToHtml(text: string | null | undefined): string | null {
  const trimmed = (text ?? '').trim();
  if (!trimmed) return null;
  return trimmed
    .split(/\n\s*\n/)
    .map((block) => `<p>${escapeHtml(block.trim()).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

export function normalizeWebsite(value: string | null | undefined): string | null {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (!url.hostname.includes('.')) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Accepts only real PNG, JPEG or WebP image bytes. */
export function imageExtension(bytes: Uint8Array): 'png' | 'jpg' | 'webp' | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'png';
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg';
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'webp';
  return null;
}

export type PartnerApplicationReference = {
  institution_name: string;
  contact_name?: string | null;
  contact_title?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  notes?: string | null;
};

export type PartnerApplicationDocument = {
  title?: string;
  description?: string | null;
  file_path: string;
  file_name: string;
  mime_type?: string | null;
  size_bytes?: number | null;
};

export function partnerDocumentRows(
  documents: PartnerApplicationDocument[],
  partnerId: string,
  publishedPaths: string[],
) {
  return documents.map((document, index) => ({
    partner_id: partnerId,
    title: String(document.title || document.file_name).trim().slice(0, 160) || 'Document',
    description: document.description ? String(document.description).slice(0, 300) : null,
    file_path: publishedPaths[index],
    file_name: String(document.file_name).slice(0, 255),
    mime_type: document.mime_type ? String(document.mime_type).slice(0, 150) : null,
    size_bytes: document.size_bytes ?? null,
    display_order: index,
  }));
}

export function partnerReferenceRows(references: PartnerApplicationReference[], partnerId: string) {
  return references.map((reference, index) => ({
    partner_id: partnerId,
    organization_id: null,
    institution_name: reference.institution_name.trim().slice(0, 200),
    contact_name: reference.contact_name?.trim().slice(0, 120) || null,
    contact_title: reference.contact_title?.trim().slice(0, 120) || null,
    contact_email: reference.contact_email?.trim().slice(0, 255) || null,
    contact_phone: reference.contact_phone?.trim().slice(0, 40) || null,
    notes: reference.notes?.trim().slice(0, 1000) || null,
    display_order: index,
  }));
}

/** Names displayed by the existing member-only institution references section. */
export function partnerApplicationReferenceSummary(references: PartnerApplicationReference[]): string {
  return references.map((reference) => reference.institution_name.trim()).filter(Boolean).join('\n');
}

/** Verifies the bytes and extension of public document uploads before they enter private storage. */
export function documentExtension(fileName: string, bytes: Uint8Array): string | null {
  const extension = fileName.toLowerCase().split('.').pop() ?? '';
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (extension === 'pdf' && ascii(0, 5) === '%PDF-') return 'pdf';
  if (['doc', 'xls', 'ppt'].includes(extension)
    && bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) return extension;
  if (['docx', 'xlsx', 'pptx'].includes(extension) && bytes[0] === 0x50 && bytes[1] === 0x4b) return extension;
  const image = imageExtension(bytes);
  if ((extension === 'jpg' || extension === 'jpeg') && image === 'jpg') return 'jpg';
  if ((extension === 'png' || extension === 'webp') && image === extension) return extension;
  return null;
}

export function documentMimeType(extension: string): string {
  const types: Record<string, string> = {
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ppt: 'application/vnd.ms-powerpoint',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    png: 'image/png',
    jpg: 'image/jpeg',
    webp: 'image/webp',
  };
  return types[extension] ?? 'application/octet-stream';
}

const p = (html: string) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#334155;">${html}</p>`;
const h = (text: string) => `<h1 style="margin:0 0 14px;font-size:20px;line-height:1.3;color:#0f172a;">${escapeHtml(text)}</h1>`;
const noteBlock = (note: string | null | undefined) =>
  note?.trim()
    ? `<div style="margin:0 0 14px;padding:12px 14px;border-left:3px solid #0c2340;background:#f8fafc;font-size:15px;line-height:1.6;color:#334155;">${escapeHtml(note.trim()).replace(/\n/g, '<br>')}</div>`
    : '';

export function approvedEmail(input: { submitterName: string; companyName: string; level: PartnerLevelKind; slug: string; note?: string | null }) {
  const link = `${PORTAL_URL}/public/partners/${input.slug}`;
  return {
    subject: `${input.companyName} has been approved as a HESS ${PARTNER_LEVEL_LABELS[input.level]}`,
    bodyHtml: [
      h('Your partner application was approved'),
      p(`Hello ${escapeHtml(input.submitterName)},`),
      p(`We are pleased to let you know that <strong>${escapeHtml(input.companyName)}</strong> has been approved as a HESS Consortium <strong>${PARTNER_LEVEL_LABELS[input.level]}</strong> and is now included in the HESS / Coalition Business Partners listings.`),
      noteBlock(input.note),
      p(`<a href="${link}" style="color:#2563eb;">View your listing</a>`),
      p('Thank you,<br>HESS Consortium'),
    ].join(''),
  };
}

export function declinedEmail(input: { submitterName: string; companyName: string; note?: string | null }) {
  return {
    subject: `Update on the HESS partner application for ${input.companyName}`,
    bodyHtml: [
      h('Your partner application was not approved'),
      p(`Hello ${escapeHtml(input.submitterName)},`),
      p(`Thank you for submitting <strong>${escapeHtml(input.companyName)}</strong> for the HESS / Coalition Business Partners program. After review, the application has not been approved at this time.`),
      noteBlock(input.note),
      p('You can reply to this message if you have questions.'),
      p('Thank you,<br>HESS Consortium'),
    ].join(''),
  };
}

export function newApplicationEmail(input: {
  companyName: string;
  requestedLevel: PartnerLevelKind | null;
  submitterName: string;
  submitterEmail: string;
  shortDescription: string | null;
  websiteUrl: string | null;
  documentCount?: number;
  referenceCount?: number;
}) {
  const row = (label: string, value: string | null) =>
    value ? `<tr><td style="padding:6px 12px 6px 0;font-size:13px;color:#64748b;vertical-align:top;">${label}</td><td style="padding:6px 0;font-size:14px;color:#0f172a;">${escapeHtml(value)}</td></tr>` : '';
  return {
    subject: `New partner application - ${input.companyName}`,
    bodyHtml: [
      h('New partner application'),
      p('A company has applied through the public partner application form and is waiting for review.'),
      `<table cellpadding="0" cellspacing="0" style="margin:0 0 14px;">${[
        row('Company', input.companyName),
        row('Requested status', input.requestedLevel ? PARTNER_LEVEL_LABELS[input.requestedLevel] : 'Not specified'),
        row('Submitted by', `${input.submitterName} (${input.submitterEmail})`),
        row('Website', input.websiteUrl),
        row('Documents', input.documentCount ? String(input.documentCount) : null),
        row('Institution references', input.referenceCount ? String(input.referenceCount) : null),
        row('Summary', input.shortDescription),
      ].join('')}</table>`,
      p(`<a href="${PORTAL_URL}/admin/partners?tab=applications" style="color:#2563eb;">Review applications</a>`),
    ].join(''),
  };
}
