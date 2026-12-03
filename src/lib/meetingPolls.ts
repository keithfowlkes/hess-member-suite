import { format } from 'date-fns';

export type PollResponse = 'yes' | 'maybe' | 'no';
export type PollStatus = 'open' | 'closed' | 'cancelled';

export interface ProposedPollSlot {
  key: string;
  start: Date;
}

export const DEFAULT_POLL_TIME_ZONE = 'America/New_York';

/** The U.S. time zones an organizer can choose for a poll. Eastern is the default. */
export const US_TIME_ZONES = [
  { value: 'America/New_York', label: 'Eastern Time (ET)' },
  { value: 'America/Chicago', label: 'Central Time (CT)' },
  { value: 'America/Denver', label: 'Mountain Time (MT)' },
  { value: 'America/Phoenix', label: 'Arizona (MST, no daylight saving)' },
  { value: 'America/Los_Angeles', label: 'Pacific Time (PT)' },
  { value: 'America/Anchorage', label: 'Alaska Time (AKT)' },
  { value: 'Pacific/Honolulu', label: 'Hawaii Time (HST)' },
] as const;

export const pollTimeZoneLabel = (timeZone: string | null | undefined) =>
  US_TIME_ZONES.find((zone) => zone.value === timeZone)?.label ?? timeZone ?? US_TIME_ZONES[0].label;

const safeZone = (timeZone: string | null | undefined) => {
  try {
    if (timeZone) {
      new Intl.DateTimeFormat('en-US', { timeZone });
      return timeZone;
    }
  } catch {
    // fall through to the default
  }
  return DEFAULT_POLL_TIME_ZONE;
};

const zoneOffsetMs = (instant: number, timeZone: string) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(new Date(instant));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return asUtc - Math.floor(instant / 1000) * 1000;
};

/** The moment a clock in `timeZone` reads the wall time "yyyy-MM-ddTHH:mm". */
export function zonedTimeToUtc(wallTime: string, timeZoneInput: string): Date {
  const timeZone = safeZone(timeZoneInput);
  const [y, mo, d, h, mi] = (wallTime.match(/\d+/g) ?? []).map(Number);
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  let instant = wall - zoneOffsetMs(wall, timeZone);
  instant = wall - zoneOffsetMs(instant, timeZone);
  return new Date(instant);
}

/** Adds only this date/time, without changing options already added on other days. The time is read in the poll's time zone. */
export function addProposedPollSlot(
  slots: ProposedPollSlot[], day: Date, time: string, timeZone: string = DEFAULT_POLL_TIME_ZONE,
): ProposedPollSlot[] {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return slots;
  const key = `${format(day, 'yyyy-MM-dd')}T${time}`;
  if (slots.some((slot) => slot.key === key)) return slots;
  return [...slots, { key, start: zonedTimeToUtc(key, timeZone) }].sort((a, b) => a.start.getTime() - b.start.getTime());
}

/** Keeps every chosen date and clock time, re-read in a different time zone. */
export function rezoneProposedPollSlots(slots: ProposedPollSlot[], timeZone: string): ProposedPollSlot[] {
  return slots
    .map((slot) => ({ key: slot.key, start: zonedTimeToUtc(slot.key, timeZone) }))
    .sort((a, b) => a.start.getTime() - b.start.getTime());
}

export interface PollOption {
  id: string;
  startsAt: string;
  endsAt: string;
}

export interface PollParticipant {
  id: string;
  name: string;
  isMe?: boolean;
  votes: Record<string, string>;
}

export interface OptionTally {
  optionId: string;
  yes: number;
  maybe: number;
  no: number;
}

export interface ParsedInvitee {
  email: string;
  name?: string;
}

const EMAIL_RE = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;

/**
 * Reads a pasted list of people: one per line or separated by commas/semicolons,
 * either a bare address or "Name <address>". Duplicates are dropped.
 */
export function parseInvitees(text: string): { invitees: ParsedInvitee[]; invalid: string[] } {
  const invitees: ParsedInvitee[] = [];
  const invalid: string[] = [];
  const seen = new Set<string>();

  for (const raw of text.split(/[\n,;]+/)) {
    const entry = raw.trim();
    if (!entry) continue;
    const match = entry.match(/^(.*?)<([^>]+)>$/);
    const email = (match ? match[2] : entry).trim().toLowerCase();
    const name = match ? match[1].trim().replace(/^["']|["']$/g, '').trim() : '';
    if (!EMAIL_RE.test(email)) {
      invalid.push(entry);
      continue;
    }
    if (seen.has(email)) continue;
    seen.add(email);
    invitees.push(name ? { email, name } : { email });
  }
  return { invitees, invalid };
}

/** Counts answers per proposed time. A person who gave no answer for a time counts as "no". */
export function tallyVotes(options: PollOption[], participants: PollParticipant[]): OptionTally[] {
  return options.map((option) => {
    const tally: OptionTally = { optionId: option.id, yes: 0, maybe: 0, no: 0 };
    for (const person of participants) {
      const answer = person.votes[option.id];
      if (answer === 'yes') tally.yes += 1;
      else if (answer === 'maybe') tally.maybe += 1;
      else tally.no += 1;
    }
    return tally;
  });
}

/** The best time has the most people who can attend (yes + if need be); ties go to the most firm "yes". */
export function bestOptionIds(tallies: OptionTally[]): string[] {
  let best: OptionTally[] = [];
  for (const tally of tallies) {
    if (tally.yes + tally.maybe === 0) continue;
    const current = best[0];
    if (!current) {
      best = [tally];
      continue;
    }
    const diff = tally.yes + tally.maybe - (current.yes + current.maybe) || tally.yes - current.yes;
    if (diff > 0) best = [tally];
    else if (diff === 0) best.push(tally);
  }
  return best.map((t) => t.optionId);
}

const zoned = (iso: string, timeZone: string | null | undefined, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', { timeZone: safeZone(timeZone), ...options }).format(new Date(iso));

/** "EST", "EDT", "PST"... for that moment in the poll's time zone. */
export const zoneAbbreviation = (iso: string, timeZone?: string | null) =>
  new Intl.DateTimeFormat('en-US', { timeZone: safeZone(timeZone), timeZoneName: 'short' })
    .formatToParts(new Date(iso))
    .find((part) => part.type === 'timeZoneName')?.value ?? '';

const clock = (iso: string, timeZone?: string | null) => zoned(iso, timeZone, { hour: 'numeric', minute: '2-digit' });

export const formatPollDate = (iso: string, timeZone?: string | null) =>
  zoned(iso, timeZone, { month: 'short', day: 'numeric', year: 'numeric' });
export const formatSlotShortDay = (iso: string, timeZone?: string | null) =>
  zoned(iso, timeZone, { weekday: 'short', month: 'short', day: 'numeric' });
export const formatSlotStart = (iso: string, timeZone?: string | null) =>
  `${clock(iso, timeZone)} ${zoneAbbreviation(iso, timeZone)}`;
export const formatSlotDay = (iso: string, timeZone?: string | null) =>
  zoned(iso, timeZone, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
export const formatSlotTime = (startIso: string, endIso: string, timeZone?: string | null) =>
  `${clock(startIso, timeZone)} – ${clock(endIso, timeZone)} ${zoneAbbreviation(startIso, timeZone)}`;
export const formatSlot = (startIso: string, endIso: string, timeZone?: string | null) =>
  `${formatSlotDay(startIso, timeZone)} · ${formatSlotTime(startIso, endIso, timeZone)}`;

export const RESPONSE_LABELS: Record<PollResponse, string> = {
  yes: 'Yes',
  maybe: 'If need be',
  no: 'No',
};
