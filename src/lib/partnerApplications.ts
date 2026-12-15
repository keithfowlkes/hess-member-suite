export type PartnerLevelKind = 'contract_partner' | 'affiliate';
export type PartnerApplicationStatus = 'pending' | 'researching' | 'in_negotiations' | 'approved' | 'declined';

export const PARTNER_APPLICATION_STATUS_LABELS: Record<PartnerApplicationStatus, string> = {
  pending: 'Pending review',
  researching: 'Researching',
  in_negotiations: 'In negotiations',
  approved: 'Approved',
  declined: 'Declined',
};

/** Statuses an administrator can set while an application is still undecided; it stays under Pending. */
export const PARTNER_APPLICATION_PROGRESS_STATUSES: PartnerApplicationStatus[] = ['pending', 'researching', 'in_negotiations'];

/** Undecided applications (pending review, researching, in negotiations) are all listed under Pending. */
export function isPendingPartnerApplication(status: PartnerApplicationStatus): boolean {
  return PARTNER_APPLICATION_PROGRESS_STATUSES.includes(status);
}

export const PARTNER_LEVEL_LABELS: Record<PartnerLevelKind, string> = {
  contract_partner: 'Business Contract Partner',
  affiliate: 'Business Affiliate',
};

export const PUBLIC_PARTNER_APPLICATION_PATH = '/public/partner-application';
export const PUBLIC_PARTNER_APPLICATION_URL = `https://members.hessconsortium.app${PUBLIC_PARTNER_APPLICATION_PATH}`;

/** Which approvable status a partnership level name stands for. Mirrors supabase/functions/_shared/partner-applications.ts. */
export function partnerLevelKind(levelName: string | null | undefined): PartnerLevelKind | null {
  const name = (levelName ?? '').toLowerCase();
  if (name.includes('affiliate')) return 'affiliate';
  if (name.includes('contract')) return 'contract_partner';
  return null;
}

export interface PartnerApplicationContact {
  name: string;
  title?: string | null;
  email?: string | null;
  phone?: string | null;
}

export interface PartnerApplicationDocument {
  title: string;
  description?: string | null;
  file_path: string;
  file_name: string;
  mime_type?: string | null;
  size_bytes?: number | null;
  display_order?: number;
}

export interface PartnerApplicationReference {
  institution_name: string;
  contact_name?: string | null;
  contact_title?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  notes?: string | null;
}

export const MAX_PARTNER_APPLICATION_DOCUMENTS = 5;
export const MAX_PARTNER_APPLICATION_DOCUMENT_BYTES = 5 * 1024 * 1024;
export const MAX_PARTNER_APPLICATION_TOTAL_DOCUMENT_BYTES = 15 * 1024 * 1024;
export const MAX_PARTNER_APPLICATION_REFERENCES = 10;
export const PARTNER_APPLICATION_DOCUMENT_ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.webp';

/** Institution names shown on the approved partner's member-only references section. */
export function partnerApplicationReferenceSummary(
  references: Array<Pick<PartnerApplicationReference, 'institution_name'>>,
): string {
  return references.map((reference) => reference.institution_name.trim()).filter(Boolean).join('\n');
}

export interface PartnerApplication {
  id: string;
  company_name: string;
  short_description: string | null;
  description: string | null;
  member_offer: string | null;
  comments: string | null;
  website_url: string | null;
  categories: string[];
  logo_url: string | null;
  requested_level: PartnerLevelKind | null;
  submitter_name: string;
  submitter_title: string | null;
  submitter_email: string;
  submitter_phone: string | null;
  contacts: PartnerApplicationContact[];
  documents: PartnerApplicationDocument[];
  institution_references: PartnerApplicationReference[];
  status: PartnerApplicationStatus;
  approved_level: PartnerLevelKind | null;
  admin_note: string | null;
  partner_id: string | null;
  reviewed_at: string | null;
  decision_emailed_at: string | null;
  created_at: string;
}

/** Splits listed partners into the two contract groups by their partnership level. */
export function groupPartnersByLevelKind<T extends { partnership_level_id?: string | null }>(
  partners: T[],
  levels: Array<{ id: string; name: string }>,
): Record<PartnerLevelKind, T[]> {
  const kindById = new Map(levels.map((level) => [level.id, partnerLevelKind(level.name)]));
  const groups: Record<PartnerLevelKind, T[]> = { contract_partner: [], affiliate: [] };
  for (const partner of partners) {
    const kind = kindById.get(partner.partnership_level_id ?? '');
    if (kind) groups[kind].push(partner);
  }
  return groups;
}
