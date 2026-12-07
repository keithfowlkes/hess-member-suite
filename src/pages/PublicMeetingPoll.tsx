import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck, CalendarClock, Check, CircleHelp, Clock, Loader2, MailCheck, MapPin, Video, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { readFunctionError } from '@/hooks/useMeetingPolls';
import { PollResponseGrid } from '@/components/meeting-polls/PollResponseGrid';
import { cn } from '@/lib/utils';
import {
  bestOptionIds, formatPollDate, formatSlot, formatSlotDay, formatSlotTime, pollTimeZoneLabel, tallyVotes,
  RESPONSE_LABELS, type PollOption, type PollParticipant, type PollResponse, type PollStatus,
} from '@/lib/meetingPolls';

interface PollView {
  mode: 'personal' | 'share';
  votingOpen: boolean;
  poll: {
    title: string;
    description: string | null;
    location: string | null;
    zoomLink: string | null;
    durationMinutes: number;
    timezone: string;
    organizerName: string;
    allowMaybe: boolean;
    hideResponses: boolean;
    deadline: string | null;
    status: PollStatus;
    finalOptionId: string | null;
  };
  options: PollOption[];
  me: { name: string | null; email: string; comment: string | null; respondedAt: string | null; isOrganizer: boolean; votes: Record<string, string> } | null;
  participants: PollParticipant[];
}

async function callPoll(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('meeting-poll-vote', { body });
  if (error) throw new Error(await readFunctionError(error));
  if (data?.error) throw new Error(String(data.error));
  return data;
}

const CHOICES: { value: PollResponse; icon: typeof Check }[] = [
  { value: 'yes', icon: Check },
  { value: 'maybe', icon: CircleHelp },
  { value: 'no', icon: X },
];

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-3">
          <img src="/lovable-uploads/c2026cbe-1547-4c12-ba1e-542841a78351.png" alt="HESS Consortium" className="h-10 w-auto" />
          <span className="text-sm font-medium text-muted-foreground">Meeting Poll</span>
        </div>
      </header>
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-6">{children}</main>
    </div>
  );
}

export default function PublicMeetingPoll() {
  const { token } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user } = useAuth();
  const validToken = !!token && /^[a-f0-9]{48}$/.test(token);

  const { data, isLoading, error } = useQuery({
    queryKey: ['public-meeting-poll', token],
    enabled: validToken,
    retry: false,
    // A background reload would wipe answers the person is still filling in.
    refetchOnWindowFocus: false,
    queryFn: () => callPoll({ action: 'get', token }) as Promise<PollView>,
  });

  const [answers, setAnswers] = useState<Record<string, PollResponse>>({});
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [comment, setComment] = useState('');
  const [linkSent, setLinkSent] = useState(false);

  // Load this person's saved answers whenever the poll (re)loads.
  useEffect(() => {
    if (!data) return;
    setAnswers(data.me ? (data.me.votes as Record<string, PollResponse>) : {});
    setComment(data.me?.comment ?? '');
    if (data.me?.name) setName(data.me.name);
  }, [data]);

  // A signed-in member opening the general link starts with their own details filled in.
  useEffect(() => {
    if (data?.mode !== 'share' || !user?.email) return;
    setEmail((current) => current || user.email!);
    let cancelled = false;
    supabase.from('profiles').select('first_name, last_name').eq('user_id', user.id).maybeSingle().then(({ data: profile }) => {
      if (cancelled || !profile) return;
      setName((current) => current || `${profile.first_name ?? ''} ${profile.last_name ?? ''}`.trim());
    });
    return () => { cancelled = true; };
  }, [data?.mode, user?.id, user?.email]);

  const save = useMutation({
    mutationFn: () => callPoll({
      action: 'vote',
      token,
      votes: data!.options.map((o) => ({ optionId: o.id, response: answers[o.id] ?? 'no' })),
      name: name.trim() || null,
      email: data!.mode === 'share' ? email.trim() : null,
      comment: comment.trim() || null,
    }),
    onSuccess: (result) => {
      if (result.status === 'link_sent') {
        setLinkSent(true);
        return;
      }
      toast({
        title: 'Your answers are saved',
        description: result.confirmationEmailed
          ? 'We emailed you a personal link in case you want to change them.'
          : 'You can come back to this page to change them.',
      });
      if (result.token && result.token !== token) {
        navigate(`/public/poll/${result.token}`, { replace: true });
      } else {
        queryClient.invalidateQueries({ queryKey: ['public-meeting-poll', token] });
      }
    },
    onError: (err) => {
      toast({ title: 'Your answers were not saved', description: err instanceof Error ? err.message : 'Please try again.', variant: 'destructive' });
      queryClient.invalidateQueries({ queryKey: ['public-meeting-poll', token] });
    },
  });

  const tallies = useMemo(() => (data ? tallyVotes(data.options, data.participants) : []), [data]);
  const bestIds = useMemo(() => bestOptionIds(tallies), [tallies]);

  if (!validToken || error) {
    return (
      <Shell>
        <Card>
          <CardContent className="py-12 text-center">
            <h1 className="mb-2 text-xl font-semibold">This poll link doesn't work</h1>
            <p className="text-muted-foreground">
              {error instanceof Error ? error.message : 'The link is incomplete.'} Please check the link in your email or ask the organizer for a new one.
            </p>
          </CardContent>
        </Card>
      </Shell>
    );
  }
  if (isLoading || !data) {
    return <Shell><div className="py-12 text-center text-muted-foreground">Loading poll...</div></Shell>;
  }

  const { poll, options } = data;
  const finalOption = options.find((o) => o.id === poll.finalOptionId);
  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (data.mode === 'share' && (!name.trim() || !/^\S+@\S+\.\S+$/.test(email.trim()))) {
      toast({ title: 'Almost there', description: 'Please enter your name and a valid email address.', variant: 'destructive' });
      return;
    }
    save.mutate();
  };

  return (
    <Shell>
      <Card>
        <CardHeader>
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <Badge variant={data.votingOpen ? 'default' : poll.status === 'cancelled' ? 'destructive' : 'secondary'}>
              {finalOption ? 'Scheduled' : data.votingOpen ? 'Open for voting' : poll.status === 'cancelled' ? 'Cancelled' : 'Voting closed'}
            </Badge>
          </div>
          <CardTitle className="break-words text-2xl">{poll.title}</CardTitle>
          <CardDescription>Organized by {poll.organizerName}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {poll.description && <p className="whitespace-pre-line">{poll.description}</p>}
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4" /> {poll.durationMinutes} minutes</span>
            {poll.location && <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" /> {poll.location}</span>}
            {poll.deadline && <span className="inline-flex items-center gap-1.5"><CalendarClock className="h-4 w-4" /> Respond by {formatPollDate(poll.deadline, poll.timezone)}</span>}
          </div>
        </CardContent>
      </Card>

      {finalOption && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="flex flex-wrap items-center gap-3 py-4">
            <CalendarCheck className="h-6 w-6 text-primary" />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-muted-foreground">The meeting is scheduled for</p>
              <p className="text-lg font-semibold">{formatSlot(finalOption.startsAt, finalOption.endsAt, poll.timezone)}</p>
            </div>
            {poll.zoomLink && (
              <Button asChild size="sm" className="gap-2">
                <a href={poll.zoomLink} target="_blank" rel="noreferrer"><Video className="h-4 w-4" /> Join Zoom meeting</a>
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {poll.status === 'cancelled' && (
        <Card><CardContent className="py-8 text-center text-muted-foreground">The organizer cancelled this poll. No further action is needed.</CardContent></Card>
      )}

      {linkSent ? (
        <Card>
          <CardContent className="flex flex-col items-center py-10 text-center">
            <MailCheck className="mb-3 h-10 w-10 text-primary" />
            <h2 className="mb-1 text-lg font-semibold">Your answers were not saved yet</h2>
            <p className="max-w-md text-muted-foreground">
              {email.trim()} already has answers on this poll, so these were not saved. We've emailed your personal link to that address. Use it to see or change your answers.
            </p>
          </CardContent>
        </Card>
      ) : data.votingOpen ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{data.me?.respondedAt ? 'Change your answers' : 'When are you available?'}</CardTitle>
            <CardDescription>All times are shown in {pollTimeZoneLabel(poll.timezone)}.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              {data.mode === 'share' ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="voter-name">Your name</Label>
                    <Input id="voter-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoComplete="name" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="voter-email">Your email</Label>
                    <Input id="voter-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} autoComplete="email" />
                  </div>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="voter-name">Your name</Label>
                    <Input id="voter-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoComplete="name" placeholder={data.me?.email} />
                  </div>
                  <p className="self-end pb-2 text-sm text-muted-foreground">Answering as {data.me?.email}</p>
                </div>
              )}

              <div className="space-y-2">
                {options.map((option) => {
                  const selected = answers[option.id];
                  return (
                    <div key={option.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-background p-3">
                      <div>
                        <p className="font-medium">{formatSlotDay(option.startsAt, poll.timezone)}</p>
                        <p className="text-sm text-muted-foreground">{formatSlotTime(option.startsAt, option.endsAt, poll.timezone)}</p>
                      </div>
                      <div role="radiogroup" aria-label={formatSlot(option.startsAt, option.endsAt, poll.timezone)} className="flex gap-1.5">
                        {CHOICES.filter((c) => poll.allowMaybe || c.value !== 'maybe').map(({ value, icon: Icon }) => (
                          <button
                            key={value}
                            type="button"
                            role="radio"
                            aria-checked={selected === value}
                            onClick={() => setAnswers({ ...answers, [option.id]: value })}
                            className={cn(
                              'inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                              selected !== value && 'bg-background text-muted-foreground hover:bg-muted',
                              selected === value && value === 'yes' && 'border-primary bg-primary text-primary-foreground',
                              selected === value && value === 'maybe' && 'border-secondary bg-secondary text-secondary-foreground',
                              selected === value && value === 'no' && 'border-foreground/30 bg-muted text-foreground',
                            )}
                          >
                            <Icon className="h-4 w-4" /> {RESPONSE_LABELS[value]}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
                <p className="text-xs text-muted-foreground">Any time you leave unanswered is saved as "No".</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="voter-comment">Comment for the organizer (optional)</Label>
                <Textarea id="voter-comment" rows={2} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} />
              </div>

              <Button type="submit" disabled={save.isPending} className="gap-2">
                {save.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {data.me?.respondedAt ? 'Update my answers' : 'Save my answers'}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : poll.status !== 'cancelled' && !finalOption ? (
        <Card><CardContent className="py-8 text-center text-muted-foreground">Voting has closed for this poll. The organizer will be in touch with the final time.</CardContent></Card>
      ) : null}

      {poll.status !== 'cancelled' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Everyone's answers</CardTitle>
            {poll.hideResponses && <CardDescription>The organizer has chosen to keep answers private. Only they can see who answered what.</CardDescription>}
          </CardHeader>
          {!poll.hideResponses && (
            <CardContent>
              <PollResponseGrid options={options} participants={data.participants} tallies={tallies} bestIds={bestIds} finalOptionId={poll.finalOptionId} timeZone={poll.timezone} />
            </CardContent>
          )}
        </Card>
      )}
    </Shell>
  );
}
