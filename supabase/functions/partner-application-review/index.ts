// Admin decision on a partner application: approve (creates the published partner
// listing at the chosen status) or decline, with an optional email to the submitter.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { getServiceClient, requireAdmin } from '../_shared/auth.ts';
import { sendPollEmail } from '../_shared/meeting-polls.ts';
import {
  PARTNER_LEVEL_LABELS,
  approvedEmail,
  declinedEmail,
  partnerApplicationReferenceSummary,
  partnerLevelKind,
  slugify,
  textToHtml,
  uniqueSlug,
} from '../_shared/partner-applications.ts';

const note = z.string().trim().max(1000).optional().nullable();
const BodySchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('approve'),
    id: z.string().uuid(),
    level: z.enum(['contract_partner', 'affiliate']),
    note,
    notify: z.boolean().default(true),
  }),
  z.object({ action: z.literal('decline'), id: z.string().uuid(), note, notify: z.boolean().default(true) }),
]);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const auth = await requireAdmin(req);
    if (auth instanceof Response) {
      return new Response(await auth.text(), { status: auth.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const parsed = BodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: 'Invalid request', fields: parsed.error.flatten().fieldErrors }, 400);
    const body = parsed.data;

    const service = getServiceClient();
    const { data: app, error: loadError } = await service
      .from('business_partner_applications')
      .select('*')
      .eq('id', body.id)
      .maybeSingle();
    if (loadError) throw loadError;
    if (!app) return json({ error: 'This application no longer exists.' }, 404);
    if (app.status === 'approved') {
      return json({ error: 'This application was already approved. Manage the partner from the Business Partners list.' }, 409);
    }

    const { data: reviewer } = await service.from('profiles').select('email').eq('user_id', auth.userId).maybeSingle();
    const replyTo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reviewer?.email ?? '') ? reviewer!.email : 'info@hessconsortium.org';
    const reviewed = { admin_note: body.note || null, reviewed_by: auth.userId, reviewed_at: new Date().toISOString() };

    let email: { subject: string; bodyHtml: string };
    let partnerSlug: string | null = null;

    if (body.action === 'decline') {
      const { error } = await service
        .from('business_partner_applications')
        .update({ ...reviewed, status: 'declined', approved_level: null })
        .eq('id', app.id);
      if (error) throw error;
      email = declinedEmail({ submitterName: app.submitter_name, companyName: app.company_name, note: body.note });
    } else {
      const { data: levels, error: levelError } = await service
        .from('partnership_levels')
        .select('id, name, is_active');
      if (levelError) throw levelError;
      const level = (levels ?? []).find((l) => l.is_active && partnerLevelKind(l.name) === body.level)
        ?? (levels ?? []).find((l) => partnerLevelKind(l.name) === body.level);
      if (!level) {
        return json({ error: `No "${PARTNER_LEVEL_LABELS[body.level]}" partnership level exists. Add it under Partnership levels first.` }, 400);
      }

      // Claim the application first so two admins cannot create the listing twice.
      const { data: claimed, error: claimError } = await service
        .from('business_partner_applications')
        .update({ ...reviewed, status: 'approved', approved_level: body.level })
        .eq('id', app.id)
        .neq('status', 'approved')
        .select('id');
      if (claimError) throw claimError;
      if (!claimed?.length) return json({ error: 'This application was already approved.' }, 409);

      const base = slugify(app.company_name) || 'partner';
      const { data: slugRows } = await service.from('business_partners').select('slug').like('slug', `${base.slice(0, 74)}%`);
      const slug = uniqueSlug(app.company_name, (slugRows ?? []).map((r) => r.slug));
      const { data: last } = await service
        .from('business_partners')
        .select('display_order')
        .order('display_order', { ascending: false })
        .limit(1)
        .maybeSingle();

      const { data: partner, error: partnerError } = await service
        .from('business_partners')
        .insert({
          name: app.company_name,
          slug,
          short_description: app.short_description,
          description_html: textToHtml(app.description),
          member_offer_html: textToHtml(app.member_offer),
          logo_url: app.logo_url,
          website_url: app.website_url,
          categories: app.categories ?? [],
          partnership_level_id: level.id,
          is_published: true,
          display_order: (last?.display_order ?? 0) + 1,
          created_by: auth.userId,
        })
        .select('id, slug')
        .single();

      if (partnerError || !partner) {
        console.error('[partner-application-review] partner insert failed', partnerError);
        await service
          .from('business_partner_applications')
          .update({ status: app.status, approved_level: app.approved_level, admin_note: app.admin_note, reviewed_by: app.reviewed_by, reviewed_at: app.reviewed_at })
          .eq('id', app.id);
        return json({ error: 'The partner listing could not be created. Nothing was changed.' }, 500);
      }
      partnerSlug = partner.slug;

      const listed = Array.isArray(app.contacts) && app.contacts.length > 0
        ? app.contacts
        : [{ name: app.submitter_name, title: app.submitter_title, email: app.submitter_email, phone: app.submitter_phone }];
      const { error: contactError } = await service.from('business_partner_contacts').insert(
        listed
          .filter((c: { name?: string }) => String(c?.name ?? '').trim())
          .map((c: { name: string; title?: string | null; email?: string | null; phone?: string | null }, index: number) => ({
            partner_id: partner.id,
            name: String(c.name).trim().slice(0, 120),
            title: c.title ? String(c.title).slice(0, 120) : null,
            email: c.email ? String(c.email).slice(0, 255) : null,
            phone: c.phone ? String(c.phone).slice(0, 40) : null,
            display_order: index,
          })),
      );
      const rollbackPartner = async (message: string) => {
        await service.from('business_partner_reference_summaries').delete().eq('partner_id', partner.id);
        await service.from('business_partner_references').delete().eq('partner_id', partner.id);
        await service.from('business_partner_files').delete().eq('partner_id', partner.id);
        await service.from('business_partner_contacts').delete().eq('partner_id', partner.id);
        await service.from('business_partners').delete().eq('id', partner.id);
        await service.from('business_partner_applications').update({
          status: app.status,
          approved_level: app.approved_level,
          admin_note: app.admin_note,
          reviewed_by: app.reviewed_by,
          reviewed_at: app.reviewed_at,
          partner_id: null,
        }).eq('id', app.id);
        return json({ error: message }, 500);
      };
      if (contactError) {
        console.error('[partner-application-review] contacts insert failed', contactError);
        return rollbackPartner('The partner listing could not be created with its contacts. Nothing was changed.');
      }

      const documents = (Array.isArray(app.documents) ? app.documents : [])
        .filter((document: { file_path?: string; file_name?: string }) => document?.file_path && document?.file_name);
      if (documents.length) {
        const { error: documentError } = await service.from('business_partner_files').insert(
          documents.map((document: {
            title?: string;
            description?: string | null;
            file_path: string;
            file_name: string;
            mime_type?: string | null;
            size_bytes?: number | null;
          }, index: number) => ({
            partner_id: partner.id,
            title: String(document.title || document.file_name).trim().slice(0, 160) || 'Document',
            description: document.description ? String(document.description).slice(0, 300) : null,
            file_path: document.file_path,
            file_name: String(document.file_name).slice(0, 255),
            mime_type: document.mime_type ? String(document.mime_type).slice(0, 150) : null,
            size_bytes: document.size_bytes ?? null,
            display_order: index,
          })),
        );
        if (documentError) {
          console.error('[partner-application-review] documents insert failed', documentError);
          return rollbackPartner('The partner listing could not be created with its documents. Nothing was changed.');
        }
      }

      const references = (Array.isArray(app.institution_references) ? app.institution_references : [])
        .filter((reference: { institution_name?: string }) => reference?.institution_name?.trim());
      if (references.length) {
        const { error: referenceError } = await service.from('business_partner_references').insert(
          references.map((reference: {
            institution_name: string;
            contact_name?: string | null;
            contact_title?: string | null;
            contact_email?: string | null;
            contact_phone?: string | null;
            notes?: string | null;
          }, index: number) => ({
            partner_id: partner.id,
            organization_id: null,
            institution_name: reference.institution_name.trim().slice(0, 200),
            contact_name: reference.contact_name?.trim().slice(0, 120) || null,
            contact_title: reference.contact_title?.trim().slice(0, 120) || null,
            contact_email: reference.contact_email?.trim().slice(0, 255) || null,
            contact_phone: reference.contact_phone?.trim().slice(0, 40) || null,
            notes: reference.notes?.trim().slice(0, 1000) || null,
            display_order: index,
          })),
        );
        if (referenceError) {
          console.error('[partner-application-review] references insert failed', referenceError);
          return rollbackPartner('The partner listing could not be created with its institution references. Nothing was changed.');
        }

        const { error: summaryError } = await service.from('business_partner_reference_summaries').insert({
          partner_id: partner.id,
          summary: partnerApplicationReferenceSummary(references),
        });
        if (summaryError) {
          console.error('[partner-application-review] reference summary insert failed', summaryError);
          return rollbackPartner('The partner listing could not display its institution references. Nothing was changed.');
        }
      }

      await service.from('business_partner_applications').update({ partner_id: partner.id }).eq('id', app.id);
      email = approvedEmail({
        submitterName: app.submitter_name,
        companyName: app.company_name,
        level: body.level,
        slug: partner.slug,
        note: body.note,
      });
    }

    let emailed = false;
    let emailError: string | null = null;
    if (body.notify) {
      emailError = await sendPollEmail({ to: app.submitter_email, subject: email.subject, replyTo, bodyHtml: email.bodyHtml });
      emailed = !emailError;
      if (emailed) {
        await service
          .from('business_partner_applications')
          .update({ decision_emailed_at: new Date().toISOString() })
          .eq('id', app.id);
      }
    }

    return json({ success: true, status: body.action === 'approve' ? 'approved' : 'declined', partnerSlug, emailed, emailError });
  } catch (err) {
    console.error('[partner-application-review] error', err);
    return json({ error: 'Something went wrong. Please try again.' }, 500);
  }
});
