import { assertEquals } from 'https://deno.land/std@0.190.0/testing/asserts.ts';
import type { InviteeRow, OptionRow, PollRow } from './meeting-polls.ts';

Deno.env.set('SUPABASE_URL', 'http://localhost');
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'test-key');

const {
  cancelledEmail,
  finalEmail,
  inviteEmail,
  personalLinkEmail,
  reminderEmail,
  responseAlertEmail,
} = await import('./meeting-polls.ts');

const poll: PollRow = {
  id: 'poll-1',
  organizer_id: 'organizer-1',
  organizer_name: 'Organizer Name',
  organizer_email: 'organizer@example.edu',
  title: 'Planning meeting',
  description: null,
  location: null,
  duration_minutes: 30,
  timezone: 'America/New_York',
  allow_maybe: true,
  hide_responses: false,
  notify_on_response: true,
  deadline: null,
  status: 'open',
  final_option_id: null,
  share_token: 'share-token',
};

const option: OptionRow = {
  id: 'option-1',
  poll_id: poll.id,
  starts_at: '2027-01-12T19:00:00.000Z',
  ends_at: '2027-01-12T19:30:00.000Z',
};

const invitee: InviteeRow = {
  id: 'invitee-1',
  poll_id: poll.id,
  email: 'invitee@example.edu',
  name: 'Invitee Name',
  token: 'invitee-token',
  source: 'invited',
  responded_at: null,
  comment: null,
};

Deno.test('every meeting poll notification replies to the poll organizer', () => {
  const messages = [
    inviteEmail(poll, [option], invitee),
    reminderEmail(poll, [option], invitee),
    personalLinkEmail(poll, invitee),
    responseAlertEmail(poll, [option], invitee, { [option.id]: 'yes' }, false),
    finalEmail(poll, option, invitee),
    cancelledEmail(poll, invitee),
  ];

  for (const message of messages) {
    assertEquals(message.replyTo, 'organizer@example.edu');
  }
});
