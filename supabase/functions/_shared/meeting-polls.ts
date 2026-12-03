// Shared helpers for the meeting poll functions (organizer + public voting).
import { getServiceClient } from './auth.ts';
import {
  getEmailDesignSettings,
  getEmailLogoUrl,
  replaceColorVariables,
  wrapInStandardTemplate,
} from './email-design.ts';

export const PORTAL_URL = 'https://members.hessconsortium.app';
export const MAX_INVITEES_PER_POLL = 200;
const EMAIL_GAP_MS = 600;

export interface PollRow {
  id: string;
  organizer_id: string;
  organizer_name: string;
  organizer_email: string;
  title: string;
  description: string | null;
  location: string | null;
  duration_minutes: number;
  timezone: string;
  allow_maybe: boolean;
  hide_responses: boolean;
  notify_on_response: boolean;
  deadline: string | null;
  status: 'open' | 'closed' | 'cancelled';
  final_option_id: string | null;
  share_token: string;
}

export interface OptionRow {
  id: string;
  poll_id: string;
  starts_at: string;
  ends_at: string;
}

export interface InviteeRow {
  id: string;
  poll_id: string;
  email: string;
  name: string | null;
  token: string;
  source: 'invited' | 'link' | 'organizer';
  responded_at: string | null;
  comment: string | null;
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function newToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function safeTimeZone(timeZone: string | null | undefined): string {
  try {
    if (timeZone) {
      new Intl.DateTimeFormat('en-US', { timeZone });
      return timeZone;
    }
  } catch {
    // fall through to the default
  }
  return 'America/New_York';
}

/** "Tuesday, January 12, 2027, 2:00 PM – 3:00 PM EST" in the poll's time zone. */
export function formatSlot(startIso: string, endIso: string, timeZoneInput: string): string {
  const timeZone = safeTimeZone(timeZoneInput);
  const start = new Date(startIso);
  const end = new Date(endIso);
  const day = new Intl.DateTimeFormat('en-US', {
    timeZone, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  }).format(start);
  const time = (d: Date) =>
    new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', minute: '2-digit' }).format(d);
  const zone = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'short' })
    .formatToParts(start)
    .find((p) => p.type === 'timeZoneName')?.value ?? timeZone;
  return `${day}, ${time(start)} – ${time(end)} ${zone}`;
}

export function formatDeadline(deadlineIso: string, timeZoneInput: string): string {
  const timeZone = safeTimeZone(timeZoneInput);
  return new Intl.DateTimeFormat('en-US', {
    timeZone, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
    hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
  }).format(new Date(deadlineIso));
}

export function displayName(invitee: { name: string | null; email: string }): string {
  return invitee.name?.trim() || invitee.email.split('@')[0];
}

export function voteLink(token: string): string {
  return `${PORTAL_URL}/public/poll/${token}`;
}

// ---------- Calendar file (.ics) ----------

function icsDate(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function icsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function foldLine(line: string): string {
  const parts: string[] = [];
  let rest = line;
  while (rest.length > 73) {
    parts.push(rest.slice(0, 73));
    rest = ' ' + rest.slice(73);
  }
  parts.push(rest);
  return parts.join('\r\n');
}

export function buildIcs(poll: PollRow, option: OptionRow): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//HESS Consortium//Meeting Polls//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:meeting-poll-${poll.id}@members.hessconsortium.app`,
    `DTSTAMP:${icsDate(new Date().toISOString())}`,
    `DTSTART:${icsDate(option.starts_at)}`,
    `DTEND:${icsDate(option.ends_at)}`,
    `SUMMARY:${icsText(poll.title)}`,
    ...(poll.description ? [`DESCRIPTION:${icsText(poll.description)}`] : []),
    ...(poll.location ? [`LOCATION:${icsText(poll.location)}`] : []),
    `ORGANIZER;CN="${poll.organizer_name.replace(/["\r\n]/g, '')}":mailto:${poll.organizer_email}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

export function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

// ---------- Email ----------

interface Attachment { filename: string; content: string; contentType: string }

let wrapperPromise: Promise<{ wrap: (body: string) => Promise<string> }> | null = null;

function getWrapper() {
  if (!wrapperPromise) {
    wrapperPromise = (async () => {
      const [settings, logoUrl] = await Promise.all([getEmailDesignSettings(), getEmailLogoUrl()]);
      return {
        wrap: (body: string) => wrapInStandardTemplate(replaceColorVariables(body, settings), logoUrl),
      };
    })();
  }
  return wrapperPromise;
}

/** Sends one branded email through the portal's central email service. Returns an error message, or null on success. */
export async function sendPollEmail(input: {
  to: string;
  subject: string;
  bodyHtml: string;
  attachments?: Attachment[];
}): Promise<string | null> {
  try {
    const { wrap } = await getWrapper();
    const html = await wrap(input.bodyHtml);
    const service = getServiceClient();
    const { data, error } = await service.functions.invoke('centralized-email-delivery', {
      body: {
        type: 'custom',
        to: input.to,
        subject: input.subject,
        template: html,
        attachments: input.attachments,
      },
    });
    if (error) {
      let details = error.message;
      try {
        details = await (error as { context?: Response }).context?.text() ?? details;
      } catch { /* keep the message */ }
      console.error('[meeting-polls] email failed', input.to, details);
      return String(details).slice(0, 500);
    }
    if (data?.error) return String(data.error).slice(0, 500);
    return null;
  } catch (err) {
    console.error('[meeting-polls] email threw', input.to, err);
    return err instanceof Error ? err.message : 'Email could not be sent';
  }
}

export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function sendSequentially<T>(items: T[], send: (item: T) => Promise<void>) {
  for (let i = 0; i < items.length; i++) {
    await send(items[i]);
    if (i < items.length - 1) await sleep(EMAIL_GAP_MS);
  }
}

function button(href: string, label: string): string {
  return `<div style="margin: 30px 0; text-align: center;">
    <a href="${href}" style="background-color: {{primary_color}}; color: #ffffff; padding: 12px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold;">${escapeHtml(label)}</a>
  </div>`;
}

function detailsBox(poll: PollRow): string {
  const rows: string[] = [];
  if (poll.description) {
    rows.push(`<p style="margin: 0 0 8px;">${escapeHtml(poll.description).replace(/\n/g, '<br>')}</p>`);
  }
  rows.push(`<p style="margin: 0; font-size: 14px;"><strong>Length:</strong> ${poll.duration_minutes} minutes</p>`);
  if (poll.location) {
    rows.push(`<p style="margin: 5px 0 0; font-size: 14px;"><strong>Where:</strong> ${escapeHtml(poll.location)}</p>`);
  }
  if (poll.deadline && poll.status === 'open') {
    rows.push(`<p style="margin: 5px 0 0; font-size: 14px;"><strong>Please respond by:</strong> ${escapeHtml(formatDeadline(poll.deadline, poll.timezone))}</p>`);
  }
  return `<div style="background-color: #f5f5f5; border-left: 4px solid {{primary_color}}; padding: 15px; margin: 15px 0; border-radius: 4px;">${rows.join('')}</div>`;
}

function optionList(poll: PollRow, options: OptionRow[]): string {
  const items = options
    .map((o) => `<li style="margin-bottom: 4px;">${escapeHtml(formatSlot(o.starts_at, o.ends_at, poll.timezone))}</li>`)
    .join('');
  return `<p style="margin-bottom: 6px;"><strong>Proposed times</strong></p><ul style="padding-left: 20px; margin-top: 0;">${items}</ul>`;
}

const greeting = (invitee: { name: string | null }) =>
  `<p>Hello${invitee.name?.trim() ? ` ${escapeHtml(invitee.name.trim())}` : ''},</p>`;

const personalLinkNote = (link: string) =>
  `<p style="color: #666; font-size: 13px;">This link is personal to you, so please don't forward it. You can come back to it any time to change your answers.<br>If the button doesn't work, copy and paste this link into your browser:<br>${link}</p>`;

export function inviteEmail(poll: PollRow, options: OptionRow[], invitee: InviteeRow, message?: string | null) {
  const link = voteLink(invitee.token);
  return {
    subject: `${poll.organizer_name} invited you to pick a time: ${poll.title}`,
    bodyHtml: `
      <h2 style="color: {{primary_color}}; margin-top: 0;">Help pick a meeting time</h2>
      ${greeting(invitee)}
      <p><strong>${escapeHtml(poll.organizer_name)}</strong> (${escapeHtml(poll.organizer_email)}) is planning <strong>${escapeHtml(poll.title)}</strong> and would like to know which times work for you.</p>
      ${message?.trim() ? `<p style="font-style: italic;">&ldquo;${escapeHtml(message.trim()).replace(/\n/g, '<br>')}&rdquo;</p>` : ''}
      ${detailsBox(poll)}
      ${optionList(poll, options)}
      ${button(link, 'Choose your times')}
      ${personalLinkNote(link)}
    `,
  };
}

export function reminderEmail(poll: PollRow, options: OptionRow[], invitee: InviteeRow) {
  const link = voteLink(invitee.token);
  return {
    subject: `Reminder: please pick a time for ${poll.title}`,
    bodyHtml: `
      <h2 style="color: {{primary_color}}; margin-top: 0;">A quick reminder</h2>
      ${greeting(invitee)}
      <p><strong>${escapeHtml(poll.organizer_name)}</strong> is still waiting for your availability for <strong>${escapeHtml(poll.title)}</strong>.</p>
      ${detailsBox(poll)}
      ${optionList(poll, options)}
      ${button(link, 'Choose your times')}
      ${personalLinkNote(link)}
    `,
  };
}

export function personalLinkEmail(poll: PollRow, invitee: InviteeRow) {
  const link = voteLink(invitee.token);
  return {
    subject: `Your voting link for ${poll.title}`,
    bodyHtml: `
      <h2 style="color: {{primary_color}}; margin-top: 0;">Your personal voting link</h2>
      ${greeting(invitee)}
      <p>Someone used this email address on the meeting poll <strong>${escapeHtml(poll.title)}</strong>, which already has an entry for you. Use your personal link below to see or change your answers.</p>
      ${button(link, 'Open my answers')}
      ${personalLinkNote(link)}
    `,
  };
}

export function responseAlertEmail(
  poll: PollRow,
  options: OptionRow[],
  invitee: InviteeRow,
  votes: Record<string, string>,
  isUpdate: boolean,
) {
  const labels: Record<string, string> = { yes: 'Yes', maybe: 'If need be', no: 'No' };
  const rows = options
    .map((o) => `<tr>
        <td style="padding: 6px 10px; border-bottom: 1px solid #e5e5e5; font-size: 14px;">${escapeHtml(formatSlot(o.starts_at, o.ends_at, poll.timezone))}</td>
        <td style="padding: 6px 10px; border-bottom: 1px solid #e5e5e5; font-size: 14px; font-weight: bold;">${labels[votes[o.id] ?? 'no']}</td>
      </tr>`)
    .join('');
  return {
    subject: `${displayName(invitee)} ${isUpdate ? 'updated their answers' : 'responded'}: ${poll.title}`,
    bodyHtml: `
      <h2 style="color: {{primary_color}}; margin-top: 0;">${isUpdate ? 'Updated response' : 'New response'}</h2>
      <p><strong>${escapeHtml(displayName(invitee))}</strong> (${escapeHtml(invitee.email)}) ${isUpdate ? 'changed their answers' : 'answered'} for <strong>${escapeHtml(poll.title)}</strong>.</p>
      <table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin: 15px 0;">${rows}</table>
      ${invitee.comment ? `<p><strong>Comment:</strong> ${escapeHtml(invitee.comment).replace(/\n/g, '<br>')}</p>` : ''}
      ${button(`${PORTAL_URL}/meeting-polls/${poll.id}`, 'View all responses')}
    `,
  };
}

export function finalEmail(poll: PollRow, option: OptionRow, invitee: InviteeRow) {
  return {
    subject: `Meeting scheduled: ${poll.title}`,
    bodyHtml: `
      <h2 style="color: {{primary_color}}; margin-top: 0;">The meeting time is set</h2>
      ${greeting(invitee)}
      <p><strong>${escapeHtml(poll.organizer_name)}</strong> has chosen the time for <strong>${escapeHtml(poll.title)}</strong>:</p>
      <div style="background-color: #f5f5f5; border-left: 4px solid {{primary_color}}; padding: 15px; margin: 15px 0; border-radius: 4px;">
        <p style="margin: 0; font-size: 17px; font-weight: bold;">${escapeHtml(formatSlot(option.starts_at, option.ends_at, poll.timezone))}</p>
        ${poll.location ? `<p style="margin: 8px 0 0; font-size: 14px;"><strong>Where:</strong> ${escapeHtml(poll.location)}</p>` : ''}
        ${poll.description ? `<p style="margin: 8px 0 0; font-size: 14px;">${escapeHtml(poll.description).replace(/\n/g, '<br>')}</p>` : ''}
      </div>
      <p>Open the attached calendar file to add this meeting to Outlook, Google Calendar or Apple Calendar.</p>
      <p style="color: #666; font-size: 13px;">Questions? Reply to ${escapeHtml(poll.organizer_name)} at <a href="mailto:${escapeHtml(poll.organizer_email)}" style="color: {{primary_color}};">${escapeHtml(poll.organizer_email)}</a>.</p>
    `,
    attachments: [{
      filename: 'meeting.ics',
      content: toBase64(buildIcs(poll, option)),
      contentType: 'text/calendar',
    }],
  };
}

export function cancelledEmail(poll: PollRow, invitee: InviteeRow) {
  return {
    subject: `Cancelled: ${poll.title}`,
    bodyHtml: `
      <h2 style="color: {{primary_color}}; margin-top: 0;">This meeting poll was cancelled</h2>
      ${greeting(invitee)}
      <p><strong>${escapeHtml(poll.organizer_name)}</strong> has cancelled the meeting poll for <strong>${escapeHtml(poll.title)}</strong>. No further action is needed.</p>
      <p style="color: #666; font-size: 13px;">Questions? Contact ${escapeHtml(poll.organizer_name)} at <a href="mailto:${escapeHtml(poll.organizer_email)}" style="color: {{primary_color}};">${escapeHtml(poll.organizer_email)}</a>.</p>
    `,
  };
}
