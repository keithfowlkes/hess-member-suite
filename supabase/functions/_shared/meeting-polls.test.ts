import { assertEquals, assertStringIncludes } from 'https://deno.land/std@0.190.0/testing/asserts.ts';
import type { InviteeRow, OptionRow, PollRow } from './meeting-polls.ts';

Deno.env.set('SUPABASE_URL', 'http://localhost');
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'test-key');

const {
  buildIcs,
  cancelledEmail,
  finalEmail,
  inviteEmail,
  personalLinkEmail,
  answersRecordedEmail,
  shareLinkAnswerFor,
  pollTimeZone,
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
  zoom_link: null,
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
    answersRecordedEmail(poll, invitee),
    responseAlertEmail(poll, [option], invitee, { [option.id]: 'yes' }, false),
    finalEmail(poll, option, invitee),
    cancelledEmail(poll, invitee),
  ];

  for (const message of messages) {
    assertEquals(message.replyTo, 'organizer@example.edu');
  }
});

Deno.test('the final email and calendar invitation include the meeting link', () => {
  const zoomLink = 'https://example.zoom.us/j/12345678901';
  const scheduledPoll = { ...poll, zoom_link: zoomLink };
  const message = finalEmail(scheduledPoll, option, invitee);

  assertStringIncludes(message.bodyHtml, zoomLink);
  assertStringIncludes(message.bodyHtml, 'Meeting link or location:');
  assertStringIncludes(message.bodyHtml, 'Click here to start the meeting');

  const calendar = buildIcs(scheduledPoll, option);
  assertStringIncludes(calendar, 'DESCRIPTION:Start the meeting: https://example.zoom.us/j/12345678901');
  assertStringIncludes(calendar, 'LOCATION:https://example.zoom.us/j/12345678901');
  assertStringIncludes(calendar, 'URL:https://example.zoom.us/j/12345678901');
});

Deno.test('the calendar invitation and emails carry the poll\'s U.S. time zone', () => {
  const eastern = buildIcs(poll, option);
  assertStringIncludes(eastern, 'TZID:America/New_York');
  assertStringIncludes(eastern, 'DTSTART;TZID=America/New_York:20270112T140000');
  assertStringIncludes(eastern, 'DTEND;TZID=America/New_York:20270112T143000');

  const pacific = buildIcs({ ...poll, timezone: 'America/Los_Angeles' }, option);
  assertStringIncludes(pacific, 'DTSTART;TZID=America/Los_Angeles:20270112T110000');
  assertStringIncludes(pacific, 'TZNAME:PST');

  const message = finalEmail(poll, option, invitee);
  assertStringIncludes(message.bodyHtml, '2:00 PM – 2:30 PM EST');
  assertStringIncludes(inviteEmail(poll, [option], invitee).bodyHtml, 'Eastern Time (ET)');
});

Deno.test('a new poll falls back to Eastern unless a U.S. time zone is chosen', () => {
  assertEquals(pollTimeZone(undefined), 'America/New_York');
  assertEquals(pollTimeZone('Europe/Paris'), 'America/New_York');
  assertEquals(pollTimeZone('America/Chicago'), 'America/Chicago');
});

Deno.test('an invited person who has not answered can answer through the general link', () => {
  assertEquals(shareLinkAnswerFor({ source: 'invited', responded_at: null }), 'record');
});

Deno.test('answers already saved are never replaced through the general link', () => {
  assertEquals(shareLinkAnswerFor({ source: 'invited', responded_at: '2026-12-04T17:42:57Z' }), 'send_link');
  assertEquals(shareLinkAnswerFor({ source: 'link', responded_at: '2026-12-03T20:13:20Z' }), 'send_link');
  assertEquals(shareLinkAnswerFor({ source: 'organizer', responded_at: null }), 'send_link');
});
