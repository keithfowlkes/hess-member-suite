// Organizer actions for meeting polls. Every action requires a signed-in portal user
// and only ever touches polls that user created.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { getServiceClient, requireAuthenticatedUser } from '../_shared/auth.ts';
import {
  MAX_INVITEES_PER_POLL,
  cancelledEmail,
  finalEmail,
  inviteEmail,
  newToken,
  reminderEmail,
  pollTimeZone,
  safeTimeZone,
  sendPollEmail,
  sendSequentially,
  type InviteeRow,
  type OptionRow,
  type PollRow,
} from '../_shared/meeting-polls.ts';

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void } | undefined;

const inviteeSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  name: z.string().trim().max(120).optional().nullable(),
});

const uuid = z.string().uuid();
const zoomLink = z.string().trim().url().max(2000).refine(
  (value) => new URL(value).protocol === 'https:',
  'Zoom links must use HTTPS.',
);

const BodySchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('create'),
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(4000).optional().nullable(),
    location: z.string().trim().max(500).optional().nullable(),
    durationMinutes: z.number().int().min(5).max(1440),
    timezone: z.string().max(100),
    allowMaybe: z.boolean(),
    hideResponses: z.boolean(),
    notifyOnResponse: z.boolean(),
    deadline: z.string().datetime({ offset: true }).optional().nullable(),
    options: z.array(z.string().datetime({ offset: true })).min(1).max(40),
    invitees: z.array(inviteeSchema).max(100),
    message: z.string().trim().max(2000).optional().nullable(),
  }),
  z.object({
    action: z.literal('add_invitees'),
    pollId: uuid,
    invitees: z.array(inviteeSchema).min(1).max(100),
    message: z.string().trim().max(2000).optional().nullable(),
  }),
  z.object({ action: z.literal('remind'), pollId: uuid, inviteeIds: z.array(uuid).max(200).optional() }),
  z.object({ action: z.literal('remove_invitee'), pollId: uuid, inviteeId: uuid }),
  z.object({
    action: z.literal('finalize'),
    pollId: uuid,
    optionId: uuid,
    notify: z.boolean().default(true),
    zoomLink: zoomLink.optional().nullable(),
  }),
  z.object({ action: z.literal('set_status'), pollId: uuid, status: z.enum(['open', 'closed']) }),
  z.object({ action: z.literal('cancel'), pollId: uuid, notify: z.boolean().default(true) }),
  z.object({ action: z.literal('delete'), pollId: uuid }),
  z.object({ action: z.literal('my_link'), pollId: uuid }),
]);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

function inBackground(work: Promise<unknown>) {
  const guarded = work.catch((err) => console.error('[meeting-polls] background work failed', err));
  if (typeof EdgeRuntime !== 'undefined' && EdgeRuntime?.waitUntil) EdgeRuntime.waitUntil(guarded);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const auth = await requireAuthenticatedUser(req);
  if (auth instanceof Response) {
    return json({ error: 'Please sign in again to manage meeting polls.' }, auth.status);
  }
  const userId = auth.userId;

  const parsed = BodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return json({ error: 'Some of the poll details are not valid.', fields: parsed.error.flatten().fieldErrors }, 400);
  }
  const body = parsed.data;
  const db = getServiceClient();

  try {
    // ---------- create ----------
    if (body.action === 'create') {
      const { data: profile } = await db
        .from('profiles')
        .select('first_name, last_name, email')
        .eq('user_id', userId)
        .maybeSingle();
      if (!profile?.email) return json({ error: 'Your portal profile could not be found.' }, 403);

      const organizerEmail = profile.email.trim().toLowerCase();
      const organizerName = `${profile.first_name ?? ''} ${profile.last_name ?? ''}`.trim() || organizerEmail;

      const now = Date.now();
      const starts = [...new Set(body.options.map((o) => new Date(o).toISOString()))].sort();
      if (starts.some((s) => new Date(s).getTime() < now)) {
        return json({ error: 'All proposed times must be in the future.' }, 400);
      }
      if (body.deadline && new Date(body.deadline).getTime() < now) {
        return json({ error: 'The response deadline must be in the future.' }, 400);
      }

      const { data: poll, error: pollErr } = await db
        .from('meeting_polls')
        .insert({
          organizer_id: userId,
          organizer_name: organizerName,
          organizer_email: organizerEmail,
          title: body.title,
          description: body.description || null,
          location: body.location || null,
          duration_minutes: body.durationMinutes,
          timezone: pollTimeZone(body.timezone),
          allow_maybe: body.allowMaybe,
          hide_responses: body.hideResponses,
          notify_on_response: body.notifyOnResponse,
          deadline: body.deadline || null,
          share_token: newToken(),
        })
        .select('*')
        .single();
      if (pollErr) throw pollErr;

      const { data: options, error: optErr } = await db
        .from('meeting_poll_options')
        .insert(starts.map((s) => ({
          poll_id: poll.id,
          starts_at: s,
          ends_at: new Date(new Date(s).getTime() + body.durationMinutes * 60000).toISOString(),
        })))
        .select('*')
        .order('starts_at');
      if (optErr) throw optErr;

      const seen = new Set<string>([organizerEmail]);
      const inviteeRows = [
        { poll_id: poll.id, email: organizerEmail, name: organizerName, token: newToken(), source: 'organizer' },
        ...body.invitees
          .filter((i) => (seen.has(i.email) ? false : (seen.add(i.email), true)))
          .map((i) => ({ poll_id: poll.id, email: i.email, name: i.name || null, token: newToken(), source: 'invited' })),
      ];
      const { data: invitees, error: invErr } = await db
        .from('meeting_poll_invitees')
        .insert(inviteeRows)
        .select('*');
      if (invErr) throw invErr;

      const toInvite = (invitees as InviteeRow[]).filter((i) => i.source === 'invited');
      inBackground(sendInvites(poll as PollRow, options as OptionRow[], toInvite, body.message));
      return json({ success: true, pollId: poll.id, invited: toInvite.length });
    }

    // ---------- everything else works on a poll the caller owns ----------
    const { data: pollData, error: pollErr } = await db
      .from('meeting_polls')
      .select('*')
      .eq('id', body.pollId)
      .eq('organizer_id', userId)
      .maybeSingle();
    if (pollErr) throw pollErr;
    if (!pollData) return json({ error: 'Poll not found.' }, 404);
    const poll = pollData as PollRow;

    const loadOptions = async () => {
      const { data, error } = await db
        .from('meeting_poll_options')
        .select('*')
        .eq('poll_id', poll.id)
        .order('starts_at');
      if (error) throw error;
      return data as OptionRow[];
    };
    const loadInvitees = async () => {
      const { data, error } = await db.from('meeting_poll_invitees').select('*').eq('poll_id', poll.id);
      if (error) throw error;
      return data as InviteeRow[];
    };

    if (body.action === 'add_invitees') {
      if (poll.status !== 'open') return json({ error: 'This poll is no longer open for voting.' }, 400);
      const existing = await loadInvitees();
      const seen = new Set(existing.map((i) => i.email.toLowerCase()));
      const fresh = body.invitees.filter((i) => (seen.has(i.email) ? false : (seen.add(i.email), true)));
      if (fresh.length === 0) return json({ success: true, invited: 0 });
      if (existing.length + fresh.length > MAX_INVITEES_PER_POLL) {
        return json({ error: `A poll can have at most ${MAX_INVITEES_PER_POLL} people.` }, 400);
      }
      const { data: added, error } = await db
        .from('meeting_poll_invitees')
        .insert(fresh.map((i) => ({ poll_id: poll.id, email: i.email, name: i.name || null, token: newToken(), source: 'invited' })))
        .select('*');
      if (error) throw error;
      inBackground(sendInvites(poll, await loadOptions(), added as InviteeRow[], body.message));
      return json({ success: true, invited: added.length });
    }

    if (body.action === 'remind') {
      if (poll.status !== 'open') return json({ error: 'This poll is no longer open for voting.' }, 400);
      const all = await loadInvitees();
      const targets = all.filter((i) =>
        i.source !== 'organizer' &&
        (body.inviteeIds ? body.inviteeIds.includes(i.id) : !i.responded_at));
      if (targets.length === 0) return json({ success: true, reminded: 0 });
      const options = await loadOptions();
      inBackground(sendSequentially(targets, async (invitee) => {
        const error = await sendPollEmail({ to: invitee.email, ...reminderEmail(poll, options, invitee) });
        await db
          .from('meeting_poll_invitees')
          .update(error ? { last_email_error: error } : { last_reminded_at: new Date().toISOString(), last_email_error: null })
          .eq('id', invitee.id);
      }));
      return json({ success: true, reminded: targets.length });
    }

    if (body.action === 'remove_invitee') {
      const { error } = await db
        .from('meeting_poll_invitees')
        .delete()
        .eq('id', body.inviteeId)
        .eq('poll_id', poll.id)
        .neq('source', 'organizer');
      if (error) throw error;
      return json({ success: true });
    }

    if (body.action === 'finalize') {
      if (poll.status === 'cancelled') return json({ error: 'This poll was cancelled.' }, 400);
      const options = await loadOptions();
      const option = options.find((o) => o.id === body.optionId);
      if (!option) return json({ error: 'That time is not part of this poll.' }, 400);
      const { error } = await db
        .from('meeting_polls')
        .update({ status: 'closed', final_option_id: option.id, zoom_link: body.zoomLink || null })
        .eq('id', poll.id);
      if (error) throw error;
      const finalPoll: PollRow = { ...poll, status: 'closed', final_option_id: option.id, zoom_link: body.zoomLink || null };
      const recipients = body.notify ? await loadInvitees() : [];
      inBackground(sendSequentially(recipients, async (invitee) => {
        const error = await sendPollEmail({ to: invitee.email, ...finalEmail(finalPoll, option, invitee) });
        if (error) await db.from('meeting_poll_invitees').update({ last_email_error: error }).eq('id', invitee.id);
      }));
      return json({ success: true, notified: recipients.length });
    }

    if (body.action === 'set_status') {
      if (poll.status === 'cancelled') return json({ error: 'This poll was cancelled.' }, 400);
      const { error } = await db
        .from('meeting_polls')
        .update(body.status === 'open' ? { status: 'open', final_option_id: null } : { status: 'closed' })
        .eq('id', poll.id);
      if (error) throw error;
      return json({ success: true });
    }

    if (body.action === 'cancel') {
      const { error } = await db
        .from('meeting_polls')
        .update({ status: 'cancelled', final_option_id: null })
        .eq('id', poll.id);
      if (error) throw error;
      const recipients = body.notify && poll.status !== 'cancelled'
        ? (await loadInvitees()).filter((i) => i.source !== 'organizer')
        : [];
      inBackground(sendSequentially(recipients, async (invitee) => {
        await sendPollEmail({ to: invitee.email, ...cancelledEmail(poll, invitee) });
      }));
      return json({ success: true, notified: recipients.length });
    }

    if (body.action === 'delete') {
      const { error } = await db.from('meeting_polls').delete().eq('id', poll.id);
      if (error) throw error;
      return json({ success: true });
    }

    if (body.action === 'my_link') {
      const all = await loadInvitees();
      let mine = all.find((i) => i.source === 'organizer');
      if (!mine) {
        const { data, error } = await db
          .from('meeting_poll_invitees')
          .insert({ poll_id: poll.id, email: poll.organizer_email, name: poll.organizer_name, token: newToken(), source: 'organizer' })
          .select('*')
          .single();
        if (error) throw error;
        mine = data as InviteeRow;
      }
      return json({ success: true, token: mine.token });
    }

    return json({ error: 'Unknown action' }, 400);
  } catch (err) {
    console.error('[meeting-polls] failed', body.action, err);
    return json({ error: 'Something went wrong while saving the poll. Please try again.' }, 500);
  }

  async function sendInvites(poll: PollRow, options: OptionRow[], invitees: InviteeRow[], message?: string | null) {
    await sendSequentially(invitees, async (invitee) => {
      const error = await sendPollEmail({ to: invitee.email, ...inviteEmail(poll, options, invitee, message) });
      await db
        .from('meeting_poll_invitees')
        .update(error ? { last_email_error: error } : { invite_sent_at: new Date().toISOString(), last_email_error: null })
        .eq('id', invitee.id);
    });
  }
});
