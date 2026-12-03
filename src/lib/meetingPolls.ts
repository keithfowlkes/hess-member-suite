import { format } from 'date-fns';

export type PollResponse = 'yes' | 'maybe' | 'no';
export type PollStatus = 'open' | 'closed' | 'cancelled';

export interface ProposedPollSlot {
  key: string;
  start: Date;
}

/** Adds only this date/time, without changing options already added on other days. */
export function addProposedPollSlot(slots: ProposedPollSlot[], day: Date, time: string): ProposedPollSlot[] {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return slots;
  const [hour, minute] = time.split(':').map(Number);
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute);
  const key = `${format(day, 'yyyy-MM-dd')}T${time}`;
  if (slots.some((slot) => slot.key === key)) return slots;
  return [...slots, { key, start }].sort((a, b) => a.start.getTime() - b.start.getTime());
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

export const localTimeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York';
  } catch {
    return 'America/New_York';
  }
};

export const formatSlotDay = (iso: string) => format(new Date(iso), 'EEE, MMM d, yyyy');
export const formatSlotTime = (startIso: string, endIso: string) =>
  `${format(new Date(startIso), 'h:mm a')} – ${format(new Date(endIso), 'h:mm a')}`;
export const formatSlot = (startIso: string, endIso: string) =>
  `${formatSlotDay(startIso)} · ${formatSlotTime(startIso, endIso)}`;

export const RESPONSE_LABELS: Record<PollResponse, string> = {
  yes: 'Yes',
  maybe: 'If need be',
  no: 'No',
};
