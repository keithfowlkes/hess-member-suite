import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { format } from 'date-fns';
import {
  ArrowLeft, BellRing, CalendarCheck, CalendarClock, Clock, Copy, Loader2, Lock, LockOpen, MapPin,
  Star, Trash2, UserPlus, XCircle, PencilLine, Video, Globe,
} from 'lucide-react';
import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/AppSidebar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { useMeetingPoll, useMeetingPollAction } from '@/hooks/useMeetingPolls';
import { PollResponseGrid } from '@/components/meeting-polls/PollResponseGrid';
import {
  bestOptionIds, formatPollDate, formatSlot, formatSlotDay, formatSlotTime, parseInvitees, pollTimeZoneLabel, tallyVotes,
  type PollOption, type PollParticipant,
} from '@/lib/meetingPolls';

interface ConfirmState {
  title: string;
  description: string;
  actionLabel: string;
  destructive?: boolean;
  body: Record<string, unknown>;
  success: string;
  afterwards?: () => void;
}

function isValidZoomLink(value: string) {
  if (!value.trim()) return true;
  try {
    return new URL(value.trim()).protocol === 'https:';
  } catch {
    return false;
  }
}

export default function MeetingPollDetail() {
  const { pollId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { data, isLoading, error } = useMeetingPoll(pollId);
  const action = useMeetingPollAction();
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [addText, setAddText] = useState('');
  const [zoomLink, setZoomLink] = useState('');

  const options: PollOption[] = useMemo(
    () => (data?.options ?? []).map((o) => ({ id: o.id, startsAt: o.starts_at, endsAt: o.ends_at })),
    [data?.options],
  );
  const participants: PollParticipant[] = useMemo(
    () => (data?.invitees ?? [])
      .filter((i) => i.responded_at)
      .map((i) => ({
        id: i.id,
        name: i.name?.trim() || i.email,
        votes: Object.fromEntries((data?.votes ?? []).filter((v) => v.invitee_id === i.id).map((v) => [v.option_id, v.response])),
      })),
    [data?.invitees, data?.votes],
  );
  const tallies = useMemo(() => tallyVotes(options, participants), [options, participants]);
  const bestIds = useMemo(() => bestOptionIds(tallies), [tallies]);

  const run = async (body: Record<string, unknown>, success: string, afterwards?: () => void) => {
    try {
      const result = await action.mutateAsync({ ...body, pollId });
      toast({ title: success });
      afterwards?.();
      return result;
    } catch (err) {
      toast({
        title: 'That did not work',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'destructive',
      });
      return null;
    }
  };

  const shell = (content: React.ReactNode) => (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <AppSidebar />
        <main className="min-w-0 flex-1">
          <div className="sticky top-0 z-50 flex items-center gap-2 border-b bg-background p-4 lg:hidden">
            <SidebarTrigger className="h-10 w-10 rounded-md border-2 border-primary bg-primary/10 hover:bg-primary/20" />
            <h1 className="text-lg font-semibold">HESS Consortium</h1>
          </div>
          <div className="container mx-auto space-y-6 px-6 py-6">
            <Link to="/meeting-polls" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-4 w-4" /> All meeting polls
            </Link>
            {content}
          </div>
        </main>
      </div>
    </SidebarProvider>
  );

  if (isLoading) return shell(<div className="py-12 text-center text-muted-foreground">Loading poll...</div>);
  if (error) return shell(<Card><CardContent className="py-12 text-center text-destructive">This poll could not be loaded. Please refresh the page.</CardContent></Card>);
  if (!data) {
    return shell(
      <Card>
        <CardContent className="py-12 text-center">
          <h2 className="mb-2 text-lg font-semibold">Poll not found</h2>
          <p className="text-muted-foreground">It may have been deleted, or it belongs to someone else.</p>
        </CardContent>
      </Card>,
    );
  }

  const { poll, invitees } = data;
  const isOpen = poll.status === 'open';
  const finalOption = options.find((o) => o.id === poll.final_option_id);
  const guests = invitees.filter((i) => i.source !== 'organizer');
  const waiting = guests.filter((i) => !i.responded_at);
  const shareLink = `https://members.hessconsortium.app/public/poll/${poll.share_token}`;
  const addParsed = parseInvitees(addText);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareLink);
      toast({ title: 'Link copied', description: 'Anyone with this link can add their availability.' });
    } catch {
      toast({ title: 'Copy this link', description: shareLink });
    }
  };

  const openMyAnswers = async () => {
    const result = await run({ action: 'my_link' }, 'Opening your answers');
    if (result?.token) navigate(`/public/poll/${result.token}`);
  };

  const submitAdd = async () => {
    if (addParsed.invalid.length > 0 || addParsed.invitees.length === 0) return;
    const result = await run({ action: 'add_invitees', invitees: addParsed.invitees }, 'Invitations are on their way');
    if (result) {
      setAddText('');
      setAddOpen(false);
    }
  };

  return shell(
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Badge variant={isOpen ? 'default' : poll.status === 'cancelled' ? 'destructive' : 'secondary'}>
              {finalOption ? 'Scheduled' : isOpen ? 'Open for voting' : poll.status === 'cancelled' ? 'Cancelled' : 'Voting closed'}
            </Badge>
            {poll.hide_responses && <Badge variant="outline">Answers hidden from invitees</Badge>}
          </div>
          <h1 className="break-words text-3xl font-bold">{poll.title}</h1>
          {poll.description && <p className="mt-2 whitespace-pre-line text-muted-foreground">{poll.description}</p>}
          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4" /> {poll.duration_minutes} minutes</span>
            <span className="inline-flex items-center gap-1.5"><Globe className="h-4 w-4" /> {pollTimeZoneLabel(poll.timezone)}</span>
            {poll.location && <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" /> {poll.location}</span>}
            {poll.deadline && <span className="inline-flex items-center gap-1.5"><CalendarClock className="h-4 w-4" /> Respond by {formatPollDate(poll.deadline, poll.timezone)}</span>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {poll.status !== 'cancelled' && (
            <Button variant="outline" size="sm" className="gap-2" onClick={copyLink}><Copy className="h-4 w-4" /> Copy poll link</Button>
          )}
          {isOpen && (
            <>
              <Button variant="outline" size="sm" className="gap-2" onClick={openMyAnswers} disabled={action.isPending}>
                <PencilLine className="h-4 w-4" /> Add my availability
              </Button>
              <Button variant="outline" size="sm" className="gap-2" onClick={() => setAddOpen(true)}><UserPlus className="h-4 w-4" /> Invite more people</Button>
            </>
          )}
        </div>
      </div>

      {finalOption && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="flex flex-wrap items-center gap-3 py-4">
            <CalendarCheck className="h-6 w-6 text-primary" />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-muted-foreground">Meeting scheduled for</p>
              <p className="text-lg font-semibold">{formatSlot(finalOption.startsAt, finalOption.endsAt, poll.timezone)}</p>
            </div>
            {poll.zoom_link && (
              <Button asChild size="sm" className="gap-2">
                <a href={poll.zoom_link} target="_blank" rel="noreferrer"><Video className="h-4 w-4" /> Join Zoom meeting</a>
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Proposed times</CardTitle>
          <CardDescription>
            {participants.length} {participants.length === 1 ? 'person has' : 'people have'} answered.
            {poll.status !== 'cancelled' && ' Choose a time to close the poll and email everyone a calendar invite.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {options.map((option) => {
            const tally = tallies.find((t) => t.optionId === option.id);
            const isFinal = option.id === poll.final_option_id;
            const isBest = !finalOption && bestIds.includes(option.id);
            return (
              <div
                key={option.id}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-md border p-3 ${isFinal || isBest ? 'border-primary/40 bg-primary/5' : ''}`}
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-medium">
                    {formatSlotDay(option.startsAt, poll.timezone)}
                    {isBest && <Badge variant="outline" className="gap-1"><Star className="h-3 w-3" /> Best so far</Badge>}
                    {isFinal && <Badge className="gap-1"><CalendarCheck className="h-3 w-3" /> Chosen</Badge>}
                  </p>
                  <p className="text-sm text-muted-foreground">{formatSlotTime(option.startsAt, option.endsAt, poll.timezone)}</p>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <p className="text-sm">
                    <span className="font-semibold">{tally?.yes ?? 0}</span> yes
                    {poll.allow_maybe && <> · <span className="font-semibold">{tally?.maybe ?? 0}</span> if need be</>}
                    {' · '}<span className="font-semibold">{tally?.no ?? 0}</span> no
                  </p>
                  {poll.status !== 'cancelled' && !isFinal && (
                    <Button
                      size="sm"
                      variant={isBest ? 'default' : 'outline'}
                      disabled={action.isPending}
                      onClick={() => {
                        setZoomLink(poll.zoom_link ?? '');
                        setConfirm({
                          title: 'Schedule the meeting for this time?',
                          description: `${formatSlot(option.startsAt, option.endsAt, poll.timezone)}. Voting will close and everyone on the poll will be emailed the final time with a calendar invite.`,
                          actionLabel: 'Choose this time and email everyone',
                          body: { action: 'finalize', optionId: option.id, notify: true },
                          success: 'Meeting scheduled. Calendar invites are on their way.',
                        });
                      }}
                    >
                      Choose this time
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Answers</CardTitle>
          <CardDescription>Times are shown in your time zone.</CardDescription>
        </CardHeader>
        <CardContent>
          <PollResponseGrid options={options} participants={participants} tallies={tallies} bestIds={bestIds} finalOptionId={poll.final_option_id} timeZone={poll.timezone} />
          {invitees.some((i) => i.comment) && (
            <div className="mt-4 space-y-2">
              <h3 className="text-sm font-semibold">Comments</h3>
              {invitees.filter((i) => i.comment).map((i) => (
                <p key={i.id} className="text-sm"><span className="font-medium">{i.name?.trim() || i.email}:</span> <span className="text-muted-foreground">{i.comment}</span></p>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
          <div>
            <CardTitle>People</CardTitle>
            <CardDescription>{guests.length === 0 ? 'Nobody has been invited yet. Invite people or share the poll link.' : `${waiting.length} still to answer.`}</CardDescription>
          </div>
          {isOpen && waiting.length > 0 && (
            <Button
              variant="outline" size="sm" className="gap-2" disabled={action.isPending}
              onClick={() => setConfirm({
                title: 'Send a reminder?',
                description: `${waiting.length} ${waiting.length === 1 ? 'person has' : 'people have'} not answered yet. Each will get a reminder email with their voting link.`,
                actionLabel: 'Send reminders',
                body: { action: 'remind' },
                success: 'Reminders are on their way.',
              })}
            >
              <BellRing className="h-4 w-4" /> Remind everyone who hasn't answered
            </Button>
          )}
        </CardHeader>
        {guests.length > 0 && (
          <CardContent className="divide-y">
            {guests.map((invitee) => (
              <div key={invitee.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">{invitee.name?.trim() || invitee.email}</p>
                  {invitee.name?.trim() && <p className="truncate text-sm text-muted-foreground">{invitee.email}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {invitee.responded_at ? (
                    <Badge>Answered {format(new Date(invitee.responded_at), 'MMM d')}</Badge>
                  ) : invitee.last_email_error ? (
                    <Badge variant="destructive" title={invitee.last_email_error}>Email could not be sent</Badge>
                  ) : invitee.last_reminded_at ? (
                    <Badge variant="secondary">Reminded {format(new Date(invitee.last_reminded_at), 'MMM d')}</Badge>
                  ) : invitee.invite_sent_at ? (
                    <Badge variant="secondary">Invited {format(new Date(invitee.invite_sent_at), 'MMM d')}</Badge>
                  ) : (
                    <Badge variant="outline">Sending invitation...</Badge>
                  )}
                  {isOpen && !invitee.responded_at && (
                    <Button variant="ghost" size="sm" disabled={action.isPending} onClick={() => run({ action: 'remind', inviteeIds: [invitee.id] }, `Reminder sent to ${invitee.email}`)}>
                      {invitee.last_email_error ? 'Try again' : 'Remind'}
                    </Button>
                  )}
                  <Button
                    variant="ghost" size="icon" aria-label={`Remove ${invitee.email}`} disabled={action.isPending}
                    onClick={() => setConfirm({
                      title: 'Remove this person?',
                      description: `${invitee.email} and any answers they gave will be removed from the poll.`,
                      actionLabel: 'Remove',
                      destructive: true,
                      body: { action: 'remove_invitee', inviteeId: invitee.id },
                      success: 'Removed from the poll.',
                    })}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        )}
      </Card>

      <div className="flex flex-wrap gap-2">
        {poll.status === 'open' && (
          <Button variant="outline" size="sm" className="gap-2" disabled={action.isPending} onClick={() => run({ action: 'set_status', status: 'closed' }, 'Voting closed')}>
            <Lock className="h-4 w-4" /> Close voting
          </Button>
        )}
        {poll.status === 'closed' && (
          <Button
            variant="outline" size="sm" className="gap-2" disabled={action.isPending}
            onClick={() => finalOption
              ? setConfirm({
                  title: 'Reopen voting?',
                  description: 'The chosen time will be cleared and people can change their answers again. Nobody is emailed about this.',
                  actionLabel: 'Reopen voting',
                  body: { action: 'set_status', status: 'open' },
                  success: 'Voting reopened',
                })
              : run({ action: 'set_status', status: 'open' }, 'Voting reopened')}
          >
            <LockOpen className="h-4 w-4" /> Reopen voting
          </Button>
        )}
        {poll.status !== 'cancelled' && (
          <Button
            variant="outline" size="sm" className="gap-2" disabled={action.isPending}
            onClick={() => setConfirm({
              title: 'Cancel this poll?',
              description: guests.length > 0 ? 'Voting will stop and everyone you invited will be emailed that the poll was cancelled.' : 'Voting will stop.',
              actionLabel: 'Cancel poll',
              destructive: true,
              body: { action: 'cancel', notify: true },
              success: 'Poll cancelled',
            })}
          >
            <XCircle className="h-4 w-4" /> Cancel poll
          </Button>
        )}
        <Button
          variant="outline" size="sm" className="gap-2 text-destructive hover:text-destructive" disabled={action.isPending}
          onClick={() => setConfirm({
            title: 'Delete this poll?',
            description: 'The poll and every answer will be permanently deleted. Nobody is emailed about this.',
            actionLabel: 'Delete poll',
            destructive: true,
            body: { action: 'delete' },
            success: 'Poll deleted',
            afterwards: () => navigate('/meeting-polls'),
          })}
        >
          <Trash2 className="h-4 w-4" /> Delete
        </Button>
      </div>

      <AlertDialog open={!!confirm} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm?.title}</AlertDialogTitle>
            <AlertDialogDescription>{confirm?.description}</AlertDialogDescription>
          </AlertDialogHeader>
          {confirm?.body.action === 'finalize' && (
            <div className="space-y-2 text-left">
              <Label htmlFor="final-zoom-link">Meeting link or location</Label>
              <Input
                id="final-zoom-link"
                type="url"
                inputMode="url"
                value={zoomLink}
                onChange={(event) => setZoomLink(event.target.value)}
                maxLength={2000}
                placeholder="https://your-institution.zoom.us/j/..."
                aria-invalid={!isValidZoomLink(zoomLink)}
              />
              <p className={`text-xs ${isValidZoomLink(zoomLink) ? 'text-muted-foreground' : 'text-destructive'}`}>
                {isValidZoomLink(zoomLink)
                  ? 'Added to the confirmation email and calendar invitation. Must start with https://'
                  : 'Enter a complete Zoom link starting with https://'}
              </p>
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Go back</AlertDialogCancel>
            <AlertDialogAction
              disabled={confirm?.body.action === 'finalize' && !isValidZoomLink(zoomLink)}
              className={confirm?.destructive ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90' : undefined}
              onClick={() => {
                if (confirm) {
                  const body = confirm.body.action === 'finalize'
                    ? { ...confirm.body, zoomLink: zoomLink.trim() || null }
                    : confirm.body;
                  run(body, confirm.success, confirm.afterwards);
                }
                setConfirm(null);
              }}
            >
              {confirm?.actionLabel}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite more people</DialogTitle>
            <DialogDescription>Each person gets an email with their own voting link.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="add-invitees">Email addresses</Label>
            <Textarea
              id="add-invitees" rows={4} value={addText} onChange={(e) => setAddText(e.target.value)}
              placeholder={'jane.doe@college.edu\nSam Lee <sam.lee@partner.com>'}
            />
            <p className="text-xs text-muted-foreground">
              One per line or separated by commas.
              {addParsed.invalid.length > 0 && <span className="text-destructive"> Not valid: {addParsed.invalid.join(', ')}</span>}
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={submitAdd} disabled={action.isPending || addParsed.invitees.length === 0 || addParsed.invalid.length > 0} className="gap-2">
              {action.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Send {addParsed.invitees.length > 0 ? addParsed.invitees.length : ''} {addParsed.invitees.length === 1 ? 'invitation' : 'invitations'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>,
  );
}
