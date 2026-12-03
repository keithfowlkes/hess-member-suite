import { Check, X, CircleHelp, Star } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  type OptionTally,
  type PollOption,
  type PollParticipant,
  RESPONSE_LABELS,
  formatSlotShortDay,
  formatSlotStart,
  type PollResponse,
} from '@/lib/meetingPolls';

interface PollResponseGridProps {
  options: PollOption[];
  participants: PollParticipant[];
  tallies: OptionTally[];
  bestIds?: string[];
  finalOptionId?: string | null;
  timeZone?: string | null;
}

export function ResponseMark({ response, className }: { response: string | undefined; className?: string }) {
  const value = (response === 'yes' || response === 'maybe' ? response : 'no') as PollResponse;
  const Icon = value === 'yes' ? Check : value === 'maybe' ? CircleHelp : X;
  return (
    <span
      title={RESPONSE_LABELS[value]}
      aria-label={RESPONSE_LABELS[value]}
      className={cn(
        'inline-flex h-7 w-7 items-center justify-center rounded-full',
        value === 'yes' && 'bg-primary text-primary-foreground',
        value === 'maybe' && 'bg-secondary text-secondary-foreground',
        value === 'no' && 'bg-muted text-muted-foreground',
        className,
      )}
    >
      <Icon className="h-4 w-4" />
    </span>
  );
}

/** Doodle-style table: one row per person, one column per proposed time. Scrolls sideways on small screens. */
export function PollResponseGrid({ options, participants, tallies, bestIds = [], finalOptionId, timeZone }: PollResponseGridProps) {
  if (participants.length === 0) {
    return <p className="text-sm text-muted-foreground">Nobody has answered yet.</p>;
  }

  const tallyFor = (id: string) => tallies.find((t) => t.optionId === id);

  return (
    <div className="overflow-x-auto rounded-md border">
      <table className="w-full min-w-max border-collapse text-sm">
        <thead>
          <tr className="bg-muted/50">
            <th className="sticky left-0 z-10 bg-muted px-3 py-2 text-left font-medium">Name</th>
            {options.map((option) => {
              const highlighted = finalOptionId ? option.id === finalOptionId : bestIds.includes(option.id);
              return (
                <th
                  key={option.id}
                  className={cn('px-3 py-2 text-center font-medium', highlighted && 'bg-primary/10')}
                >
                  <div className="flex items-center justify-center gap-1 whitespace-nowrap">
                    {highlighted && <Star className="h-3 w-3 text-primary" />}
                    {formatSlotShortDay(option.startsAt, timeZone)}
                  </div>
                  <div className="whitespace-nowrap text-xs font-normal text-muted-foreground">
                    {formatSlotStart(option.startsAt, timeZone)}
                  </div>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {participants.map((person) => (
            <tr key={person.id} className="border-t">
              <td className="sticky left-0 z-10 max-w-[12rem] truncate bg-background px-3 py-2 font-medium">
                {person.name}
                {person.isMe && <span className="ml-1 text-xs font-normal text-muted-foreground">(you)</span>}
              </td>
              {options.map((option) => (
                <td key={option.id} className="px-3 py-2 text-center">
                  <ResponseMark response={person.votes[option.id]} />
                </td>
              ))}
            </tr>
          ))}
          <tr className="border-t bg-muted/30">
            <td className="sticky left-0 z-10 bg-muted px-3 py-2 text-xs font-medium text-muted-foreground">
              Can attend
            </td>
            {options.map((option) => {
              const tally = tallyFor(option.id);
              return (
                <td key={option.id} className="px-3 py-2 text-center text-xs">
                  <span className="font-semibold">{tally?.yes ?? 0}</span>
                  {(tally?.maybe ?? 0) > 0 && <span className="text-muted-foreground"> +{tally?.maybe}</span>}
                </td>
              );
            })}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
