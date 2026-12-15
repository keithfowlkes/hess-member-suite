// Public partner application form. No sign-in: it only ever creates one pending
// application and never returns stored data.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { getServiceClient } from '../_shared/auth.ts';
import { sendPollEmail } from '../_shared/meeting-polls.ts';
import { imageExtension, newApplicationEmail, normalizeWebsite } from '../_shared/partner-applications.ts';

const optionalText = (max: number) => z.string().trim().max(max).optional().nullable();
const email = z.string().trim().toLowerCase().email().max(255);

const BodySchema = z.object({
  companyName: z.string().trim().min(2).max(200),
  shortDescription: z.string().trim().min(10).max(300),
  description: optionalText(5000),
  memberOffer: optionalText(3000),
  websiteUrl: optionalText(300),
  categories: z.array(z.string().trim().min(1).max(60)).max(8).default([]),
  requestedLevel: z.enum(['contract_partner', 'affiliate']).optional().nullable(),
  submitterName: z.string().trim().min(2).max(120),
  submitterTitle: optionalText(120),
  submitterEmail: email,
  submitterPhone: optionalText(40),
  contacts: z.array(z.object({
    name: z.string().trim().min(1).max(120),
    title: optionalText(120),
    email: email.optional().nullable().or(z.literal('')),
    phone: optionalText(40),
  })).max(5).default([]),
  // ~1 MB image as base64
  logoBase64: z.string().max(1_400_000).optional().nullable(),
  // Hidden field real visitors never fill in.
  fax: z.string().max(200).optional().nullable(),
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

const LONG_LIVED_SECONDS = 60 * 60 * 24 * 365 * 10;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const parsed = BodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return json({ error: 'Please check the form and try again.', fields: parsed.error.flatten().fieldErrors }, 400);
    }
    const body = parsed.data;
    if (body.fax) return json({ success: true });

    const websiteUrl = normalizeWebsite(body.websiteUrl);
    if (body.websiteUrl?.trim() && !websiteUrl) {
      return json({ error: 'Please enter a valid website address.', fields: { websiteUrl: ['Invalid website address'] } }, 400);
    }

    const service = getServiceClient();

    let logoUrl: string | null = null;
    if (body.logoBase64) {
      let bytes: Uint8Array;
      try {
        bytes = Uint8Array.from(atob(body.logoBase64), (c) => c.charCodeAt(0));
      } catch {
        return json({ error: 'The logo could not be read.', fields: { logo: ['Invalid image'] } }, 400);
      }
      const ext = imageExtension(bytes);
      if (!ext) return json({ error: 'The logo must be a PNG, JPG or WebP image.', fields: { logo: ['Unsupported image'] } }, 400);
      const path = `applications/${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await service.storage
        .from('partner-assets')
        .upload(path, bytes, { contentType: ext === 'jpg' ? 'image/jpeg' : `image/${ext}` });
      if (uploadError) {
        console.error('[partner-application-submit] logo upload failed', uploadError);
      } else {
        const { data: signed } = await service.storage.from('partner-assets').createSignedUrl(path, LONG_LIVED_SECONDS);
        logoUrl = signed?.signedUrl ?? null;
      }
    }

    const { data: inserted, error } = await service
      .from('business_partner_applications')
      .insert({
        company_name: body.companyName,
        short_description: body.shortDescription,
        description: body.description || null,
        member_offer: body.memberOffer || null,
        website_url: websiteUrl,
        categories: [...new Set(body.categories)],
        logo_url: logoUrl,
        requested_level: body.requestedLevel ?? null,
        submitter_name: body.submitterName,
        submitter_title: body.submitterTitle || null,
        submitter_email: body.submitterEmail,
        submitter_phone: body.submitterPhone || null,
        contacts: body.contacts.map((c) => ({
          name: c.name,
          title: c.title || null,
          email: c.email || null,
          phone: c.phone || null,
        })),
      })
      .select('id')
      .single();

    if (error) {
      console.error('[partner-application-submit] insert failed', error);
      return json({ error: 'Your application could not be saved. Please try again.' }, 500);
    }

    // Tell the administrators; a failed notice never loses the stored application.
    const { data: setting } = await service
      .from('system_settings')
      .select('setting_value')
      .eq('setting_key', 'partner_application_notification_emails')
      .maybeSingle();
    const recipients = String(setting?.setting_value || 'info@hessconsortium.org')
      .split(',')
      .map((e) => e.trim())
      .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));

    const notice = newApplicationEmail({
      companyName: body.companyName,
      requestedLevel: body.requestedLevel ?? null,
      submitterName: body.submitterName,
      submitterEmail: body.submitterEmail,
      shortDescription: body.shortDescription,
      websiteUrl,
    });
    for (const to of recipients) {
      const failure = await sendPollEmail({ to, subject: notice.subject, replyTo: body.submitterEmail, bodyHtml: notice.bodyHtml });
      if (failure) console.error('[partner-application-submit] admin notice failed', to, failure);
    }

    return json({ success: true, id: inserted.id });
  } catch (err) {
    console.error('[partner-application-submit] error', err);
    return json({ error: 'Something went wrong. Please try again.' }, 500);
  }
});
