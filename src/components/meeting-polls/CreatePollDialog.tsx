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
import { localTimeZone, parseInvitees } from '@/lib/meetingPolls';

interface CreatePollDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (pollId: string) => void;
}

const DURATIONS = [15, 30, 45, 60, 90, 120];
const MAX_OPTIONS = 40;

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

export function CreatePollDialog({ open, onOpenChange, onCreated }: CreatePollDialogProps) {
  const { toast } = useToast();
  const action = useMeetingPollAction();
  const timeZone = localTimeZone();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [duration, setDuration] = useState(60);
  const [dates, setDates] = useState<Date[]>([]);
  const [times, setTimes] = useState<string[]>(['09:00']);
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const [inviteesText, setInviteesText] = useState('');
  const [message, setMessage] = useState('');
  const [deadline, setDeadline] = useState('');
  const [allowMaybe, setAllowMaybe] = useState(true);
  const [hideResponses, setHideResponses] = useState(false);
  const [notifyOnResponse, setNotifyOnResponse] = useState(true);

  // Every chosen day gets every chosen start time; single slots can then be removed.
  const slots = useMemo(() => {
    const validTimes = [...new Set(times.filter((t) => /^\d{2}:\d{2}$/.test(t)))].sort();
    const out: { key: string; start: Date }[] = [];
    for (const day of [...dates].sort((a, b) => a.getTime() - b.getTime())) {
      for (const time of validTimes) {
        const [h, m] = time.split(':').map(Number);
        const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
        const key = `${format(day, 'yyyy-MM-dd')}T${time}`;
        if (!removed.has(key)) out.push({ key, start });
      }
    }
    return out;
  }, [dates, times, removed]);

  const slotsByDay = useMemo(() => {
    const groups = new Map<string, { key: string; start: Date }[]>();
    for (const slot of slots) {
      const day = format(slot.start, 'EEE, MMM d, yyyy');
      groups.set(day, [...(groups.get(day) ?? []), slot]);
    }
    return [...groups.entries()];
  }, [slots]);

  const parsed = useMemo(() => parseInvitees(inviteesText), [inviteesText]);

  const reset = () => {
    setTitle(''); setDescription(''); setLocation(''); setDuration(60);
    setDates([]); setTimes(['09:00']); setRemoved(new Set());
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
      const [y, m, d] = deadline.split('-').map(Number);
      const end = new Date(y, m - 1, d, 23, 59, 0);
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
              <Label htmlFor="poll-location">Location or video link (optional)</Label>
              <Input id="poll-location" value={location} onChange={(e) => setLocation(e.target.value)} maxLength={500} placeholder="Zoom, Teams, or a room" />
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
                Pick the days, then the start times. Times are in your time zone ({timeZone}); invitees see them in their own.
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-[auto_1fr]">
              <Calendar
                mode="multiple"
                selected={dates}
                onSelect={(selected) => setDates(selected ?? [])}
                disabled={{ before: startOfToday() }}
                className="pointer-events-auto mx-auto rounded-md border"
              />
              <div className="min-w-0 space-y-4">
                <div className="space-y-2">
                  <Label>Start times</Label>
                  <div className="flex flex-wrap gap-2">
                    {times.map((time, index) => (
                      <div key={index} className="flex items-center gap-1">
                        <Input
                          type="time"
                          aria-label={`Start time ${index + 1}`}
                          value={time}
                          onChange={(e) => setTimes(times.map((t, i) => (i === index ? e.target.value : t)))}
                          className="w-32"
                        />
                        {times.length > 1 && (
                          <Button type="button" variant="ghost" size="icon" aria-label={`Remove start time ${index + 1}`} onClick={() => setTimes(times.filter((_, i) => i !== index))}>
                            <X className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    ))}
                    <Button type="button" variant="outline" size="sm" className="gap-1" onClick={() => setTimes([...times, '13:00'])}>
                      <Plus className="h-4 w-4" /> Add time
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>{slots.length} proposed {slots.length === 1 ? 'time' : 'times'}</Label>
                  {slotsByDay.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Select one or more days on the calendar.</p>
                  ) : (
                    <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                      {slotsByDay.map(([day, daySlots]) => (
                        <div key={day}>
                          <p className="text-xs font-medium text-muted-foreground">{day}</p>
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {daySlots.map((slot) => (
                              <span key={slot.key} className="inline-flex items-center gap-1 rounded-full border bg-muted/50 py-0.5 pl-2.5 pr-1 text-xs">
                                {format(slot.start, 'h:mm a')}
                                <button
                                  type="button"
                                  aria-label={`Remove ${day} ${format(slot.start, 'h:mm a')}`}
                                  className="rounded-full p-0.5 hover:bg-muted"
                                  onClick={() => setRemoved(new Set([...removed, slot.key]))}
                                >
                                  <X className="h-3 w-3" />
                                </button>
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
