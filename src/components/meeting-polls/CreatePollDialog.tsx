import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { Plus, X, Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Calendar } from '@/components/ui/calendar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useMeetingPollAction } from '@/hooks/useMeetingPolls';
import {
  addProposedPollSlot, DEFAULT_POLL_TIME_ZONE, parseInvitees, rezoneProposedPollSlots, US_TIME_ZONES, zonedTimeToUtc,
  type ProposedPollSlot,
} from '@/lib/meetingPolls';

interface CreatePollDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (pollId: string) => void;
}

const DURATIONS = [15, 30, 45, 60, 90, 120];
const MAX_OPTIONS = 40;

/** The slot's own date and clock time, for display, whatever zone the browser is in. */
const slotWallTime = (key: string) => new Date(`${key}:00`);

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

export function CreatePollDialog({ open, onOpenChange, onCreated }: CreatePollDialogProps) {
  const { toast } = useToast();
  const action = useMeetingPollAction();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [duration, setDuration] = useState(60);
  const [timeZone, setTimeZone] = useState<string>(DEFAULT_POLL_TIME_ZONE);
  const [selectedDate, setSelectedDate] = useState<Date>();
  const [startTime, setStartTime] = useState('09:00');
  const [slots, setSlots] = useState<ProposedPollSlot[]>([]);
  const [inviteesText, setInviteesText] = useState('');
  const [message, setMessage] = useState('');
  const [deadline, setDeadline] = useState('');
  const [allowMaybe, setAllowMaybe] = useState(true);
  const [hideResponses, setHideResponses] = useState(false);
  const [notifyOnResponse, setNotifyOnResponse] = useState(true);

  const slotsByDay = useMemo(() => {
    const groups = new Map<string, { key: string; start: Date }[]>();
    for (const slot of slots) {
      const day = format(slotWallTime(slot.key), 'EEE, MMM d, yyyy');
      groups.set(day, [...(groups.get(day) ?? []), slot]);
    }
    return [...groups.entries()];
  }, [slots]);

  const parsed = useMemo(() => parseInvitees(inviteesText), [inviteesText]);

  const reset = () => {
    setTitle(''); setDescription(''); setLocation(''); setDuration(60); setTimeZone(DEFAULT_POLL_TIME_ZONE);
    setSelectedDate(undefined); setStartTime('09:00'); setSlots([]);
    setInviteesText(''); setMessage(''); setDeadline('');
    setAllowMaybe(true); setHideResponses(false); setNotifyOnResponse(true);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const now = Date.now();
    const problem =
      !title.trim() ? 'Please give the meeting a title.'
      : slots.length === 0 ? 'Pick at least one day and one start time.'
      : slots.length > MAX_OPTIONS ? `Please keep it to ${MAX_OPTIONS} proposed times or fewer.`
      : slots.some((s) => s.start.getTime() < now) ? 'One of the proposed times is already in the past.'
      : parsed.invalid.length > 0 ? `These don't look like email addresses: ${parsed.invalid.join(', ')}`
      : parsed.invitees.length > 100 ? 'Please invite 100 people or fewer at a time.'
      : null;
    if (problem) {
      toast({ title: 'Almost there', description: problem, variant: 'destructive' });
      return;
    }

    let deadlineIso: string | null = null;
    if (deadline) {
      const end = zonedTimeToUtc(`${deadline}T23:59`, timeZone);
      if (end.getTime() < now) {
        toast({ title: 'Almost there', description: 'The response deadline must be today or later.', variant: 'destructive' });
        return;
      }
      deadlineIso = end.toISOString();
    }

    try {
      const result = await action.mutateAsync({
        action: 'create',
        title: title.trim(),
        description: description.trim() || null,
        location: location.trim() || null,
        durationMinutes: duration,
        timezone: timeZone,
        allowMaybe,
        hideResponses,
        notifyOnResponse,
        deadline: deadlineIso,
        options: slots.map((s) => s.start.toISOString()),
        invitees: parsed.invitees,
        message: message.trim() || null,
      });
      toast({
        title: 'Poll created',
        description: result.invited > 0
          ? `Invitations are on their way to ${result.invited} ${result.invited === 1 ? 'person' : 'people'}.`
          : 'Share the poll link so people can vote.',
      });
      reset();
      onCreated(result.pollId);
    } catch (error) {
      toast({
        title: 'The poll could not be created',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>New meeting poll</DialogTitle>
          <DialogDescription>
            Propose a few times, invite people by email, and pick the time that works best.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="poll-title">Meeting title</Label>
              <Input id="poll-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} placeholder="CIO roundtable planning call" />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="poll-description">Description (optional)</Label>
              <Textarea id="poll-description" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={4000} rows={2} placeholder="What the meeting is about" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="poll-location">Location (optional)</Label>
              <Input id="poll-location" value={location} onChange={(e) => setLocation(e.target.value)} maxLength={500} placeholder="Room, building, or address" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="poll-duration">Meeting length</Label>
              <Select value={String(duration)} onValueChange={(v) => setDuration(Number(v))}>
                <SelectTrigger id="poll-duration"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {DURATIONS.map((d) => (
                    <SelectItem key={d} value={String(d)}>{d < 60 ? `${d} minutes` : d === 60 ? '1 hour' : `${d / 60} hours`}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold">Proposed times</h3>
              <p className="text-xs text-muted-foreground">
                Every time below is in the time zone you choose here, and is shown that way to everyone.
              </p>
            </div>
            <div className="max-w-xs space-y-2">
              <Label htmlFor="poll-timezone">Time zone</Label>
              <Select
                value={timeZone}
                onValueChange={(value) => {
                  setTimeZone(value);
                  setSlots((current) => rezoneProposedPollSlots(current, value));
                }}
              >
                <SelectTrigger id="poll-timezone"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {US_TIME_ZONES.map((zone) => (
                    <SelectItem key={zone.value} value={zone.value}>{zone.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-4 md:grid-cols-[auto_1fr]">
              <Calendar
                mode="single"
                selected={selectedDate}
                onSelect={setSelectedDate}
                disabled={{ before: startOfToday() }}
                className="pointer-events-auto mx-auto rounded-md border"
              />
              <div className="min-w-0 space-y-4">
                <div className="space-y-2">
                  <p className="text-sm font-medium">
                    {selectedDate ? format(selectedDate, 'EEEE, MMM d, yyyy') : 'Select a date'}
                  </p>
                  <Label htmlFor="poll-start-time">Start time</Label>
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      id="poll-start-time"
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      disabled={!selectedDate}
                      className="w-32"
                    />
                    <Button type="button" variant="outline" size="sm" className="gap-1"
                      disabled={!selectedDate || !startTime || slots.length >= MAX_OPTIONS || slots.some((slot) => slot.key === `${format(selectedDate ?? new Date(), 'yyyy-MM-dd')}T${startTime}`)}
                      onClick={() => {
                        if (!selectedDate) return;
                        setSlots((current) => addProposedPollSlot(current, selectedDate, startTime, timeZone));
                      }}>
                      <Plus className="h-4 w-4" /> Add time
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>{slots.length} proposed {slots.length === 1 ? 'time' : 'times'}</Label>
                  {slotsByDay.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No proposed times added.</p>
                  ) : (
                    <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                      {slotsByDay.map(([day, daySlots]) => (
                        <div key={day}>
                          <p className="text-xs font-medium text-muted-foreground">{day}</p>
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {daySlots.map((slot) => (
                              <span key={slot.key} className="inline-flex items-center gap-1 rounded-full border bg-muted/50 py-0.5 pl-2.5 pr-1 text-xs">
                                {format(slotWallTime(slot.key), 'h:mm a')}
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Remove ${day} ${format(slotWallTime(slot.key), 'h:mm a')}`}
                                  className="h-6 w-6 rounded-full"
                                  onClick={() => setSlots((current) => current.filter((s) => s.key !== slot.key))}
                                >
                                  <X className="h-3 w-3" />
                                </Button>
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="poll-invitees">Invite people by email</Label>
              <Textarea
                id="poll-invitees"
                value={inviteesText}
                onChange={(e) => setInviteesText(e.target.value)}
                rows={3}
                placeholder={'jane.doe@college.edu\nSam Lee <sam.lee@partner.com>'}
              />
              <p className="text-xs text-muted-foreground">
                One per line or separated by commas. Anyone can be invited, inside or outside the consortium.
                {parsed.invitees.length > 0 && ` ${parsed.invitees.length} ${parsed.invitees.length === 1 ? 'person' : 'people'} will be emailed.`}
                {parsed.invalid.length > 0 && <span className="text-destructive"> Not valid: {parsed.invalid.join(', ')}</span>}
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="poll-message">Note to include in the invitation (optional)</Label>
              <Textarea id="poll-message" value={message} onChange={(e) => setMessage(e.target.value)} rows={2} maxLength={2000} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="poll-deadline">Respond by (optional)</Label>
              <Input id="poll-deadline" type="date" value={deadline} min={format(new Date(), 'yyyy-MM-dd')} onChange={(e) => setDeadline(e.target.value)} />
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="poll-maybe" className="font-normal">Allow "If need be" answers</Label>
                <Switch id="poll-maybe" checked={allowMaybe} onCheckedChange={setAllowMaybe} />
              </div>
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="poll-hide" className="font-normal">Hide answers from other invitees</Label>
                <Switch id="poll-hide" checked={hideResponses} onCheckedChange={setHideResponses} />
              </div>
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="poll-notify" className="font-normal">Email me when someone answers</Label>
                <Switch id="poll-notify" checked={notifyOnResponse} onCheckedChange={setNotifyOnResponse} />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={action.isPending} className="gap-2">
              {action.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {parsed.invitees.length > 0 ? 'Create poll and send invitations' : 'Create poll'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
