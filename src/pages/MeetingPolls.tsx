import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import { CalendarClock, Plus, Users, CalendarCheck } from 'lucide-react';
import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/AppSidebar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { CreatePollDialog } from '@/components/meeting-polls/CreatePollDialog';
import { useMyMeetingPolls } from '@/hooks/useMeetingPolls';
import { formatSlot } from '@/lib/meetingPolls';

const STATUS_LABEL = { open: 'Open', closed: 'Closed', cancelled: 'Cancelled' } as const;

export default function MeetingPolls() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: polls, isLoading, error } = useMyMeetingPolls();
  const createOpen = searchParams.get('new') === '1';

  const setCreateOpen = (open: boolean) =>
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (open) next.set('new', '1');
      else next.delete('new');
      return next;
    }, { replace: true });

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <AppSidebar />
        <main className="min-w-0 flex-1">
          <div className="sticky top-0 z-50 flex items-center gap-2 border-b bg-background p-4 lg:hidden">
            <SidebarTrigger className="h-10 w-10 rounded-md border-2 border-primary bg-primary/10 hover:bg-primary/20" />
            <h1 className="text-lg font-semibold">HESS Consortium</h1>
          </div>

          <div className="container mx-auto px-6 py-6">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="flex items-center gap-2 text-3xl font-bold">
                  <CalendarClock className="h-7 w-7" /> Meeting Polls
                </h1>
                <p className="mt-1 text-muted-foreground">
                  Propose a few times, invite people by email, and choose the time that works for everyone.
                </p>
              </div>
              <Button onClick={() => setCreateOpen(true)} className="gap-2">
                <Plus className="h-4 w-4" /> New poll
              </Button>
            </div>

            {isLoading ? (
              <div className="py-12 text-center text-muted-foreground">Loading your polls...</div>
            ) : error ? (
              <Card><CardContent className="py-12 text-center text-destructive">Your polls could not be loaded. Please refresh the page.</CardContent></Card>
            ) : !polls || polls.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center py-12 text-center">
                  <CalendarClock className="mb-4 h-16 w-16 text-muted-foreground" />
                  <h3 className="mb-2 text-lg font-semibold">No meeting polls yet</h3>
                  <p className="mb-4 max-w-md text-muted-foreground">
                    Create your first poll to find a time that works for colleagues inside or outside the consortium.
                  </p>
                  <Button onClick={() => setCreateOpen(true)} className="gap-2"><Plus className="h-4 w-4" /> New poll</Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {polls.map((poll) => {
                  const people = poll.meeting_poll_invitees.filter((i) => i.source !== 'organizer' || i.responded_at);
                  const responded = people.filter((i) => i.responded_at).length;
                  const finalOption = poll.meeting_poll_options.find((o) => o.id === poll.final_option_id);
                  return (
                    <Link key={poll.id} to={`/meeting-polls/${poll.id}`} className="block rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <Card className="h-full transition-shadow hover:shadow-md">
                        <CardHeader>
                          <div className="mb-1 flex items-center justify-between gap-2">
                            <Badge variant={poll.status === 'open' ? 'default' : poll.status === 'cancelled' ? 'destructive' : 'secondary'}>
                              {finalOption ? 'Scheduled' : STATUS_LABEL[poll.status]}
                            </Badge>
                            <span className="text-xs text-muted-foreground">Created {format(new Date(poll.created_at), 'MMM d, yyyy')}</span>
                          </div>
                          <CardTitle className="text-lg">{poll.title}</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-2 text-sm text-muted-foreground">
                          {finalOption ? (
                            <div className="flex items-center gap-2 text-foreground">
                              <CalendarCheck className="h-4 w-4 shrink-0 text-primary" />
                              <span>{formatSlot(finalOption.starts_at, finalOption.ends_at, poll.timezone)}</span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <CalendarClock className="h-4 w-4 shrink-0" />
                              <span>{poll.meeting_poll_options.length} proposed {poll.meeting_poll_options.length === 1 ? 'time' : 'times'}</span>
                            </div>
                          )}
                          <div className="flex items-center gap-2">
                            <Users className="h-4 w-4 shrink-0" />
                            <span>{responded} of {people.length} answered</span>
                          </div>
                        </CardContent>
                      </Card>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </main>
      </div>

      <CreatePollDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={(pollId) => navigate(`/meeting-polls/${pollId}`)}
      />
    </SidebarProvider>
  );
}
