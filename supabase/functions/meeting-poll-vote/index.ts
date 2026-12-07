// Public voting endpoint for meeting polls. No sign-in: the long random token in the
// link is the credential. A personal token identifies one invitee; a poll's share token
// lets anyone with the link add their own answers by giving a name and email.
// Never returns other people's email addresses or tokens.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { getServiceClient } from '../_shared/auth.ts';
import {
  MAX_INVITEES_PER_POLL,
  displayName,
  newToken,
  answersRecordedEmail,
  personalLinkEmail,
  shareLinkAnswerFor,
  responseAlertEmail,
  sendPollEmail,
  type InviteeRow,
  type OptionRow,
  type PollRow,
} from '../_shared/meeting-polls.ts';

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void } | undefined;

const token = z.string().regex(/^[a-f0-9]{48}$/);

const BodySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('get'), token }),
  z.object({
    action: z.literal('vote'),
    token,
    votes: z.array(z.object({
      optionId: z.string().uuid(),
      response: z.enum(['yes', 'maybe', 'no']),
    })).min(1).max(40),
    name: z.string().trim().min(1).max(120).optional().nullable(),
    email: z.string().trim().toLowerCase().email().max(255).optional().nullable(),
    comment: z.string().trim().max(1000).optional().nullable(),
  }),
]);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

function inBackground(work: Promise<unknown>) {
  const guarded = work.catch((err) => console.error('[meeting-poll-vote] background work failed', err));
  if (typeof EdgeRuntime !== 'undefined' && EdgeRuntime?.waitUntil) EdgeRuntime.waitUntil(guarded);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const parsed = BodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return json({ error: 'This link or answer is not valid.', fields: parsed.error.flatten().fieldErrors }, 400);
  }
  const body = parsed.data;
  const db = getServiceClient();

  try {
    // Resolve the token: personal invitee link first, then the poll's share link.
    let invitee: InviteeRow | null = null;
    let poll: PollRow | null = null;

    const { data: inviteeData, error: inviteeErr } = await db
      .from('meeting_poll_invitees')
      .select('*')
      .eq('token', body.token)
      .maybeSingle();
    if (inviteeErr) throw inviteeErr;

    if (inviteeData) {
      invitee = inviteeData as InviteeRow;
      const { data, error } = await db.from('meeting_polls').select('*').eq('id', invitee.poll_id).maybeSingle();
      if (error) throw error;
      poll = data as PollRow | null;
    } else {
      const { data, error } = await db.from('meeting_polls').select('*').eq('share_token', body.token).maybeSingle();
      if (error) throw error;
      poll = data as PollRow | null;
    }
    if (!poll) return json({ error: 'This poll link is not valid or the poll was deleted.' }, 404);

    const { data: optionData, error: optErr } = await db
      .from('meeting_poll_options')
      .select('*')
      .eq('poll_id', poll.id)
      .order('starts_at');
    if (optErr) throw optErr;
    const options = optionData as OptionRow[];

    const deadlinePassed = !!poll.deadline && new Date(poll.deadline).getTime() < Date.now();
    const votingOpen = poll.status === 'open' && !deadlinePassed;

    if (body.action === 'get') {
      return json(await buildView(poll, options, invitee, votingOpen));
    }

    // ---------- vote ----------
    if (!votingOpen) {
      return json({
        error: poll.status === 'cancelled'
          ? 'This poll was cancelled.'
          : 'Voting has closed for this poll.',
      }, 409);
    }

    const optionIds = new Set(options.map((o) => o.id));
    if (body.votes.some((v) => !optionIds.has(v.optionId))) {
      return json({ error: 'One of the times is not part of this poll. Please reload the page.' }, 400);
    }
    if (!poll.allow_maybe && body.votes.some((v) => v.response === 'maybe')) {
      return json({ error: 'This poll only accepts yes or no answers.' }, 400);
    }

    let claimedInvite = false;
    if (!invitee) {
      // Share link: the voter identifies themselves.
      if (!body.name || !body.email) {
        return json({ error: 'Please enter your name and email address.' }, 400);
      }
      const { data: existing, error: existErr } = await db
        .from('meeting_poll_invitees')
        .select('*')
        .eq('poll_id', poll.id)
        .eq('email', body.email)
        .maybeSingle();
      if (existErr) throw existErr;

      if (existing) {
        const owner = existing as InviteeRow;
        if (shareLinkAnswerFor(owner) === 'record') {
          // Invited but not answered yet: nothing to overwrite, so record the answers
          // and confirm to the invited address with their personal link.
          invitee = owner;
          claimedInvite = true;
        } else {
          // Never let someone overwrite another person's answers by typing their email:
          // send the real owner their personal link instead.
          inBackground(sendPollEmail({ to: owner.email, ...personalLinkEmail(poll, owner) }));
          return json({ status: 'link_sent' });
        }
      }

      if (!invitee) {
      const { count, error: countErr } = await db
        .from('meeting_poll_invitees')
        .select('id', { count: 'exact', head: true })
        .eq('poll_id', poll.id);
      if (countErr) throw countErr;
      if ((count ?? 0) >= MAX_INVITEES_PER_POLL) {
        return json({ error: 'This poll has reached its maximum number of participants.' }, 409);
      }

      const { data: created, error: createErr } = await db
        .from('meeting_poll_invitees')
        .insert({ poll_id: poll.id, email: body.email, name: body.name, token: newToken(), source: 'link' })
        .select('*')
        .single();
      if (createErr) throw createErr;
      invitee = created as InviteeRow;
      }
    }

    const isUpdate = !!invitee.responded_at;
    const voteMap: Record<string, string> = {};
    for (const v of body.votes) voteMap[v.optionId] = v.response;

    const { error: delErr } = await db.from('meeting_poll_votes').delete().eq('invitee_id', invitee.id);
    if (delErr) throw delErr;
    const { error: voteErr } = await db.from('meeting_poll_votes').insert(
      Object.entries(voteMap).map(([optionId, response]) => ({
        poll_id: poll.id,
        invitee_id: invitee!.id,
        option_id: optionId,
        response,
      })),
    );
    if (voteErr) throw voteErr;

    const updated = {
      responded_at: new Date().toISOString(),
      comment: body.comment || null,
      ...(body.name ? { name: body.name } : {}),
    };
    const { error: updErr } = await db.from('meeting_poll_invitees').update(updated).eq('id', invitee.id);
    if (updErr) throw updErr;
    invitee = { ...invitee, ...updated };

    if (poll.notify_on_response && invitee.source !== 'organizer') {
      inBackground(sendPollEmail({
        to: poll.organizer_email,
        ...responseAlertEmail(poll, options, invitee, voteMap, isUpdate),
      }));
    }

    if (claimedInvite) {
      // The personal link goes only to the invited address, never back to the browser.
      inBackground(sendPollEmail({ to: invitee.email, ...answersRecordedEmail(poll, invitee) }));
      return json({ status: 'saved', confirmationEmailed: true });
    }

    return json({ status: 'saved', token: invitee.token });
  } catch (err) {
    console.error('[meeting-poll-vote] failed', body.action, err);
    return json({ error: 'Something went wrong. Please try again.' }, 500);
  }

  async function buildView(poll: PollRow, options: OptionRow[], me: InviteeRow | null, votingOpen: boolean) {
    const { data: voteData, error: voteErr } = await db
      .from('meeting_poll_votes')
      .select('invitee_id, option_id, response')
      .eq('poll_id', poll.id);
    if (voteErr) throw voteErr;
    const votes = voteData ?? [];

    const myVotes: Record<string, string> = {};
    if (me) for (const v of votes) if (v.invitee_id === me.id) myVotes[v.option_id] = v.response;

    // A blind poll shows nobody else's answers; the organizer sees them in the portal.
    let participants: Array<{ id: string; name: string; isMe: boolean; votes: Record<string, string> }> = [];
    if (!poll.hide_responses) {
      const { data: people, error: peopleErr } = await db
        .from('meeting_poll_invitees')
        .select('id, name, email, responded_at')
        .eq('poll_id', poll.id)
        .not('responded_at', 'is', null)
        .order('responded_at');
      if (peopleErr) throw peopleErr;
      participants = (people ?? []).map((p) => ({
        id: p.id,
        name: displayName(p),
        isMe: p.id === me?.id,
        votes: Object.fromEntries(votes.filter((v) => v.invitee_id === p.id).map((v) => [v.option_id, v.response])),
      }));
    }

    return {
      mode: me ? 'personal' : 'share',
      votingOpen,
      poll: {
        title: poll.title,
        description: poll.description,
        location: poll.location,
        zoomLink: poll.final_option_id ? poll.zoom_link : null,
        durationMinutes: poll.duration_minutes,
        timezone: poll.timezone,
        organizerName: poll.organizer_name,
        allowMaybe: poll.allow_maybe,
        hideResponses: poll.hide_responses,
        deadline: poll.deadline,
        status: poll.status,
        finalOptionId: poll.final_option_id,
      },
      options: options.map((o) => ({ id: o.id, startsAt: o.starts_at, endsAt: o.ends_at })),
      me: me
        ? { name: me.name, email: me.email, comment: me.comment, respondedAt: me.responded_at, isOrganizer: me.source === 'organizer', votes: myVotes }
        : null,
      participants,
    };
  }
});
