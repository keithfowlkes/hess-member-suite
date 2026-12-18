import { ArrowRight, Landmark, Mail, Phone } from 'lucide-react';
import { useBoardMemberDirectory } from '@/hooks/useBoardMemberDirectory';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

export function BoardMemberDirectoryBlock() {
  const { data: members = [], isLoading, isError, refetch } = useBoardMemberDirectory();

  if (isError) {
    return (
      <div className="rounded-lg border bg-card p-5" role="alert">
        <p className="font-semibold">Board Members</p>
        <p className="mt-1 text-sm text-muted-foreground">Unable to load board members. Please try again.</p>
        <Button variant="outline" className="mt-3" onClick={() => void refetch()}>Retry board members</Button>
      </div>
    );
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          disabled={isLoading}
          aria-label={isLoading ? 'Loading board members' : `View ${members.length} board members`}
          className="flex w-full items-center gap-4 rounded-lg border border-primary/20 bg-primary/5 p-5 text-left transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-wait"
        >
          <span className="rounded-lg bg-primary/10 p-3 text-primary"><Landmark className="h-6 w-6" aria-hidden="true" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium text-muted-foreground">Board Members</span>
            <span className="mt-1 block text-3xl font-bold text-foreground">{isLoading ? '…' : members.length}</span>
            <span className="mt-1 block text-sm text-muted-foreground">Click this block to see board members, the cohorts they lead, and contact information.</span>
          </span>
          <ArrowRight className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        </button>
      </DialogTrigger>

      <DialogContent className="flex max-h-[85vh] max-w-3xl flex-col overflow-hidden">
        <DialogHeader className="shrink-0 pr-6">
          <DialogTitle>HESS Board Member Directory</DialogTitle>
          <DialogDescription>{members.length} board members — cohort leadership and contact information.</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain pr-2" role="region" aria-label="Board member details" tabIndex={0}>
          {members.length === 0 ? <p className="py-6 text-center text-muted-foreground">No board members are currently listed.</p> : members.map((member) => (
            <article key={member.user_id} className="rounded-lg border bg-card p-4">
              <h3 className="text-base font-semibold">{[member.first_name, member.last_name].filter(Boolean).join(' ') || 'Name not provided'}</h3>
              {member.primary_contact_title && <p className="mt-1 text-sm text-muted-foreground">{member.primary_contact_title}</p>}
              {member.organization && <p className="text-sm text-muted-foreground">{member.organization}</p>}
              <div className="mt-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Cohorts led</p>
                {member.cohorts?.length ? (
                  <div className="flex flex-wrap gap-2">{member.cohorts.map((cohort) => <Badge key={cohort} variant="secondary">{cohort}</Badge>)}</div>
                ) : <p className="text-sm text-muted-foreground">No cohort leadership assigned.</p>}
              </div>
              <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
                <div className="flex min-w-0 items-start gap-2"><Mail className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />{member.email ? <a href={`mailto:${member.email}`} className="break-all text-primary hover:underline">{member.email}</a> : <span className="text-muted-foreground">Email not provided.</span>}</div>
                <div className="flex min-w-0 items-start gap-2"><Phone className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />{member.phone ? <a href={`tel:${member.phone}`} className="break-words text-primary hover:underline">{member.phone}</a> : <span className="text-muted-foreground">Phone not provided.</span>}</div>
              </div>
            </article>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}