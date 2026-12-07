// Shared helpers for the meeting poll functions (organizer + public voting).
import { getServiceClient } from './auth.ts';
import {
  getEmailDesignSettings,
  getEmailLogoUrl,
  hexToRgba,
  replaceColorVariables,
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
  zoom_link: string | null;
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

/** The U.S. time zones an organizer can choose. Offsets are minutes from UTC; `dst` is null where clocks never change. */
export const US_TIME_ZONES: Record<string, { label: string; std: number; dst: number | null; stdName: string; dstName: string }> = {
  'America/New_York': { label: 'Eastern Time (ET)', std: -300, dst: -240, stdName: 'EST', dstName: 'EDT' },
  'America/Chicago': { label: 'Central Time (CT)', std: -360, dst: -300, stdName: 'CST', dstName: 'CDT' },
  'America/Denver': { label: 'Mountain Time (MT)', std: -420, dst: -360, stdName: 'MST', dstName: 'MDT' },
  'America/Phoenix': { label: 'Arizona (MST, no daylight saving)', std: -420, dst: null, stdName: 'MST', dstName: 'MST' },
  'America/Los_Angeles': { label: 'Pacific Time (PT)', std: -480, dst: -420, stdName: 'PST', dstName: 'PDT' },
  'America/Anchorage': { label: 'Alaska Time (AKT)', std: -540, dst: -480, stdName: 'AKST', dstName: 'AKDT' },
  'Pacific/Honolulu': { label: 'Hawaii Time (HST)', std: -600, dst: null, stdName: 'HST', dstName: 'HST' },
};

export const DEFAULT_TIME_ZONE = 'America/New_York';

/** New polls accept only a U.S. time zone; anything else becomes Eastern. */
export function pollTimeZone(timeZone: string | null | undefined): string {
  return timeZone && US_TIME_ZONES[timeZone] ? timeZone : DEFAULT_TIME_ZONE;
}

export function timeZoneLabel(timeZone: string | null | undefined): string {
  const zone = safeTimeZone(timeZone);
  return US_TIME_ZONES[zone]?.label ?? zone;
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

/** "20270112T140000": the clock reading in that time zone, as calendar files write it. */
function icsLocalDate(iso: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return `${get('year')}${get('month')}${get('day')}T${get('hour')}${get('minute')}${get('second')}`;
}

function icsOffset(minutes: number): string {
  const abs = Math.abs(minutes);
  return `${minutes < 0 ? '-' : '+'}${String(Math.floor(abs / 60)).padStart(2, '0')}${String(abs % 60).padStart(2, '0')}`;
}

/** The time zone definition calendar apps need to read times written with TZID. */
function icsTimeZone(timeZone: string): string[] {
  const zone = US_TIME_ZONES[timeZone];
  if (zone.dst === null) {
    return [
      'BEGIN:VTIMEZONE', `TZID:${timeZone}`,
      'BEGIN:STANDARD', 'DTSTART:19700101T000000',
      `TZOFFSETFROM:${icsOffset(zone.std)}`, `TZOFFSETTO:${icsOffset(zone.std)}`, `TZNAME:${zone.stdName}`,
      'END:STANDARD', 'END:VTIMEZONE',
    ];
  }
  return [
    'BEGIN:VTIMEZONE', `TZID:${timeZone}`,
    'BEGIN:DAYLIGHT', 'DTSTART:19700308T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU',
    `TZOFFSETFROM:${icsOffset(zone.std)}`, `TZOFFSETTO:${icsOffset(zone.dst)}`, `TZNAME:${zone.dstName}`,
    'END:DAYLIGHT',
    'BEGIN:STANDARD', 'DTSTART:19701101T020000', 'RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU',
    `TZOFFSETFROM:${icsOffset(zone.dst)}`, `TZOFFSETTO:${icsOffset(zone.std)}`, `TZNAME:${zone.stdName}`,
    'END:STANDARD', 'END:VTIMEZONE',
  ];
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
  const timeZone = safeTimeZone(poll.timezone);
  const zoned = Boolean(US_TIME_ZONES[timeZone]);
  const description = [
    poll.description,
    poll.location && poll.zoom_link ? `Location: ${poll.location}` : null,
    poll.zoom_link ? `Start the meeting: ${poll.zoom_link}` : null,
    `Time: ${formatSlot(option.starts_at, option.ends_at, timeZone)} (${timeZoneLabel(timeZone)})`,
  ].filter(Boolean).join('\n');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//HESS Consortium//Meeting Polls//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...(zoned ? icsTimeZone(timeZone) : []),
    'BEGIN:VEVENT',
    `UID:meeting-poll-${poll.id}@members.hessconsortium.app`,
    `DTSTAMP:${icsDate(new Date().toISOString())}`,
    zoned ? `DTSTART;TZID=${timeZone}:${icsLocalDate(option.starts_at, timeZone)}` : `DTSTART:${icsDate(option.starts_at)}`,
    zoned ? `DTEND;TZID=${timeZone}:${icsLocalDate(option.ends_at, timeZone)}` : `DTEND:${icsDate(option.ends_at)}`,
    `SUMMARY:${icsText(poll.title)}`,
    ...(description ? [`DESCRIPTION:${icsText(description)}`] : []),
    ...(poll.zoom_link || poll.location ? [`LOCATION:${icsText(poll.zoom_link || poll.location!)}`] : []),
    ...(poll.zoom_link ? [`URL:${icsText(poll.zoom_link)}`] : []),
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

let wrapperPromise: Promise<{ wrap: (body: string) => string }> | null = null;

function getWrapper() {
  if (!wrapperPromise) {
    wrapperPromise = (async () => {
      const [settings, logoUrl] = await Promise.all([getEmailDesignSettings(), getEmailLogoUrl()]);
      return {
        wrap: (body: string) => {
          const content = replaceColorVariables(body, settings);
          const logo = logoUrl
            ? `<img class="poll-email-logo" src="${logoUrl}" alt="HESS Consortium" width="150" style="width: 150px; max-width: 150px; height: auto; display: block; margin: 0 auto 10px;" border="0">`
            : '';
          const background = settings.background_image
            ? `background-image: url('${settings.background_image}'); background-size: cover; background-position: center; background-color: ${settings.primary_color};`
            : `background: ${settings.primary_color};`;

          return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="x-apple-disable-message-reformatting">
  <title>HESS Consortium meeting poll</title>
  <style>
    .poll-email-content p { margin: 0 0 10px; }
    .poll-email-content h2 { font-size: 20px; line-height: 1.3; }
    @media only screen and (max-width: 600px) {
      .poll-email-shell { padding: 10px 6px !important; }
      .poll-email-card { width: 100% !important; max-width: 100% !important; border-radius: 10px !important; }
      .poll-email-header { padding: 18px 16px 8px !important; }
      .poll-email-content { padding: 12px 16px 20px !important; font-size: 14px !important; line-height: 1.5 !important; }
      .poll-email-content h2 { font-size: 18px !important; }
      .poll-email-logo { width: 120px !important; max-width: 120px !important; }
      .poll-email-button { display: block !important; padding: 11px 14px !important; text-align: center !important; }
      .poll-email-options { padding-left: 20px !important; }
      .poll-email-response-table { font-size: 12px !important; table-layout: fixed !important; }
      .poll-email-response-table td { padding: 5px 4px !important; overflow-wrap: anywhere !important; }
      .poll-email-footer { padding: 14px 16px !important; }
    }
  </style>
</head>
<body style="margin: 0; padding: 0; font-family: Georgia, 'Times New Roman', serif; line-height: 1.5; ${background}">
  <table class="poll-email-shell" role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width: 100%; padding: 28px 12px;">
    <tr>
      <td align="center" valign="top">
        <table class="poll-email-card" role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width: 100%; max-width: 520px; background: ${settings.card_background}; border-radius: 14px; overflow: hidden; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);">
          <tr>
            <td class="poll-email-header" style="padding: 24px 24px 10px; text-align: center;">
              ${logo}
              <div style="height: 2px; background: ${settings.accent_color}; margin: 10px auto 0; width: 80px;"></div>
            </td>
          </tr>
          <tr>
            <td class="poll-email-content" style="padding: 14px 24px 26px; color: ${settings.text_color}; font-size: 14px; line-height: 1.55; text-align: left; overflow-wrap: break-word;">
              ${content}
            </td>
          </tr>
          <tr>
            <td class="poll-email-footer" style="background: ${hexToRgba(settings.accent_color, 0.2)}; padding: 18px 24px; border-top: 1px solid ${hexToRgba(settings.accent_color, 0.5)}; text-align: center;">
              <p style="margin: 0; color: ${settings.primary_color}; font-size: 12px;">© ${new Date().getFullYear()} HESS Consortium</p>
              <p style="margin: 5px 0 0; color: ${settings.primary_color}; font-size: 11px;">Sent from the HESS Consortium Member Portal</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
        },
      };
    })();
  }
  return wrapperPromise;
}

/** Sends one branded email through the portal's central email service. Returns an error message, or null on success. */
export async function sendPollEmail(input: {
  to: string;
  subject: string;
  replyTo: string;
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
        replyTo: input.replyTo,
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
  return `<div style="margin: 18px 0; text-align: center;">
    <a class="poll-email-button" href="${href}" style="background-color: {{primary_color}}; color: #ffffff; padding: 11px 20px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; font-size: 15px; line-height: 1.35;">${escapeHtml(label)}</a>
  </div>`;
}

function detailsBox(poll: PollRow): string {
  const rows: string[] = [];
  if (poll.description) {
    rows.push(`<p style="margin: 0 0 8px;">${escapeHtml(poll.description).replace(/\n/g, '<br>')}</p>`);
  }
  rows.push(`<p style="margin: 0; font-size: 14px;"><strong>Length:</strong> ${poll.duration_minutes} minutes</p>`);
  rows.push(`<p style="margin: 5px 0 0; font-size: 14px;"><strong>Time zone:</strong> ${escapeHtml(timeZoneLabel(poll.timezone))}</p>`);
  if (poll.location) {
    rows.push(`<p style="margin: 5px 0 0; font-size: 14px;"><strong>Where:</strong> ${escapeHtml(poll.location)}</p>`);
  }
  if (poll.deadline && poll.status === 'open') {
    rows.push(`<p style="margin: 5px 0 0; font-size: 14px;"><strong>Please respond by:</strong> ${escapeHtml(formatDeadline(poll.deadline, poll.timezone))}</p>`);
  }
  return `<div style="background-color: #f5f5f5; border-left: 3px solid {{primary_color}}; padding: 12px; margin: 12px 0; border-radius: 4px;">${rows.join('')}</div>`;
}

function optionList(poll: PollRow, options: OptionRow[]): string {
  const items = options
    .map((o) => `<li style="margin-bottom: 4px;">${escapeHtml(formatSlot(o.starts_at, o.ends_at, poll.timezone))}</li>`)
    .join('');
  return `<p style="margin-bottom: 6px;"><strong>Proposed times</strong></p><ul class="poll-email-options" style="padding-left: 20px; margin: 0 0 12px; line-height: 1.55;">${items}</ul>`;
}

const greeting = (invitee: { name: string | null }) =>
  `<p>Hello${invitee.name?.trim() ? ` ${escapeHtml(invitee.name.trim())}` : ''},</p>`;

const personalLinkNote = (link: string) =>
  `<p style="color: #666; font-size: 12px; line-height: 1.45; overflow-wrap: anywhere; word-break: break-word;">This link is personal to you, so please don't forward it. You can come back to it any time to change your answers.<br>If the button doesn't work, copy and paste this link into your browser:<br>${link}</p>`;

export function inviteEmail(poll: PollRow, options: OptionRow[], invitee: InviteeRow, message?: string | null) {
  const link = voteLink(invitee.token);
  return {
    subject: `${poll.organizer_name} invited you to pick a time: ${poll.title}`,
    replyTo: poll.organizer_email,
    bodyHtml: `
      <h2 style="color: {{primary_color}}; margin: 0 0 12px; font-size: 20px; line-height: 1.3;">Help pick a meeting time</h2>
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
    replyTo: poll.organizer_email,
    bodyHtml: `
      <h2 style="color: {{primary_color}}; margin: 0 0 12px; font-size: 20px; line-height: 1.3;">A quick reminder</h2>
      ${greeting(invitee)}
      <p><strong>${escapeHtml(poll.organizer_name)}</strong> is still waiting for your availability for <strong>${escapeHtml(poll.title)}</strong>.</p>
      ${detailsBox(poll)}
      ${optionList(poll, options)}
      ${button(link, 'Choose your times')}
      ${personalLinkNote(link)}
    `,
  };
}

// What to do when someone answers through the general link with an email that is already
// on the poll. An invited person who has not answered yet has nothing to overwrite, so
// their answers are recorded and they get a confirmation; anyone else gets their link.
export function shareLinkAnswerFor(existing: { source: string; responded_at: string | null }): 'record' | 'send_link' {
  return existing.source === 'invited' && !existing.responded_at ? 'record' : 'send_link';
}

export function personalLinkEmail(poll: PollRow, invitee: InviteeRow) {
  const link = voteLink(invitee.token);
  return {
    subject: `Action needed: your answers for ${poll.title} were not saved`,
    replyTo: poll.organizer_email,
    bodyHtml: `
      <h2 style="color: {{primary_color}}; margin: 0 0 12px; font-size: 20px; line-height: 1.3;">Your answers were not saved</h2>
      ${greeting(invitee)}
      <p>Someone just used this email address on the meeting poll <strong>${escapeHtml(poll.title)}</strong>, which already has answers saved for you. To protect them, <strong>the new answers were not saved</strong>. Use your personal link below to see or change your answers.</p>
      ${button(link, 'Open my answers')}
      ${personalLinkNote(link)}
    `,
  };
}

export function answersRecordedEmail(poll: PollRow, invitee: InviteeRow) {
  const link = voteLink(invitee.token);
  return {
    subject: `Your answers were saved: ${poll.title}`,
    replyTo: poll.organizer_email,
    bodyHtml: `
      <h2 style="color: {{primary_color}}; margin: 0 0 12px; font-size: 20px; line-height: 1.3;">Your answers were saved</h2>
      ${greeting(invitee)}
      <p>Your availability for the meeting poll <strong>${escapeHtml(poll.title)}</strong> has been recorded. Use your personal link below if you want to see or change your answers. If you did not submit these answers, use the same link to correct them.</p>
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
        <td style="padding: 6px 8px; border-bottom: 1px solid #e5e5e5; font-size: 13px;">${escapeHtml(formatSlot(o.starts_at, o.ends_at, poll.timezone))}</td>
        <td style="padding: 6px 8px; border-bottom: 1px solid #e5e5e5; font-size: 13px; font-weight: bold;">${labels[votes[o.id] ?? 'no']}</td>
      </tr>`)
    .join('');
  return {
    subject: `${displayName(invitee)} ${isUpdate ? 'updated their answers' : 'responded'}: ${poll.title}`,
    replyTo: poll.organizer_email,
    bodyHtml: `
      <h2 style="color: {{primary_color}}; margin: 0 0 12px; font-size: 20px; line-height: 1.3;">${isUpdate ? 'Updated response' : 'New response'}</h2>
      <p><strong>${escapeHtml(displayName(invitee))}</strong> (${escapeHtml(invitee.email)}) ${isUpdate ? 'changed their answers' : 'answered'} for <strong>${escapeHtml(poll.title)}</strong>.</p>
      <table class="poll-email-response-table" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin: 12px 0; table-layout: fixed;">${rows}</table>
      ${invitee.comment ? `<p><strong>Comment:</strong> ${escapeHtml(invitee.comment).replace(/\n/g, '<br>')}</p>` : ''}
      ${button(`${PORTAL_URL}/meeting-polls/${poll.id}`, 'View all responses')}
    `,
  };
}

export function finalEmail(poll: PollRow, option: OptionRow, invitee: InviteeRow) {
  return {
    subject: `Meeting scheduled: ${poll.title}`,
    replyTo: poll.organizer_email,
    bodyHtml: `
      <h2 style="color: {{primary_color}}; margin: 0 0 12px; font-size: 20px; line-height: 1.3;">The meeting time is set</h2>
      ${greeting(invitee)}
      <p><strong>${escapeHtml(poll.organizer_name)}</strong> has chosen the time for <strong>${escapeHtml(poll.title)}</strong>:</p>
      <div style="background-color: #f5f5f5; border-left: 3px solid {{primary_color}}; padding: 12px; margin: 12px 0; border-radius: 4px;">
        <p style="margin: 0; font-size: 16px; line-height: 1.4; font-weight: bold;">${escapeHtml(formatSlot(option.starts_at, option.ends_at, poll.timezone))}</p>
        ${poll.location ? `<p style="margin: 8px 0 0; font-size: 14px;"><strong>Where:</strong> ${escapeHtml(poll.location)}</p>` : ''}
        ${poll.description ? `<p style="margin: 8px 0 0; font-size: 14px;">${escapeHtml(poll.description).replace(/\n/g, '<br>')}</p>` : ''}
        ${poll.zoom_link ? `<p style="margin: 8px 0 0; font-size: 14px; overflow-wrap: anywhere;"><strong>Meeting link or location:</strong> <a href="${escapeHtml(poll.zoom_link)}" style="color: {{primary_color}};">Click here to start the meeting</a><br><span style="font-size: 12px; color: #666;">${escapeHtml(poll.zoom_link)}</span></p>` : ''}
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
    replyTo: poll.organizer_email,
    bodyHtml: `
      <h2 style="color: {{primary_color}}; margin: 0 0 12px; font-size: 20px; line-height: 1.3;">This meeting poll was cancelled</h2>
      ${greeting(invitee)}
      <p><strong>${escapeHtml(poll.organizer_name)}</strong> has cancelled the meeting poll for <strong>${escapeHtml(poll.title)}</strong>. No further action is needed.</p>
      <p style="color: #666; font-size: 13px;">Questions? Contact ${escapeHtml(poll.organizer_name)} at <a href="mailto:${escapeHtml(poll.organizer_email)}" style="color: {{primary_color}};">${escapeHtml(poll.organizer_email)}</a>.</p>
    `,
  };
}
