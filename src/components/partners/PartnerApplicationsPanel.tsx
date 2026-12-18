import { useMemo, useState } from 'react';
import { Copy, ExternalLink, Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useDeletePartnerApplication, usePartnerApplications, useSetPartnerApplicationStatus } from '@/hooks/usePartnerApplications';
import {
  PARTNER_APPLICATION_PROGRESS_STATUSES,
  PARTNER_APPLICATION_STATUS_LABELS as STATUS_LABEL,
  PARTNER_LEVEL_LABELS,
  PUBLIC_PARTNER_APPLICATION_URL,
  isPendingPartnerApplication,
  type PartnerApplication,
  type PartnerApplicationStatus,
} from '@/lib/partnerApplications';
import { PartnerApplicationDialog } from './PartnerApplicationDialog';

const FILTER_LABEL: Record<Filter, string> = { pending: 'Pending', approved: 'Approved', declined: 'Declined', all: 'All' };
const STATUS_CLASS: Record<PartnerApplicationStatus, string> = {
  pending: 'border-yellow-200 bg-yellow-500/10 text-yellow-700',
  researching: 'border-blue-200 bg-blue-500/10 text-blue-700',
  in_negotiations: 'border-purple-200 bg-purple-500/10 text-purple-700',
  approved: 'border-green-200 bg-green-500/10 text-green-700',
  declined: 'border-red-200 bg-red-500/10 text-red-700',
};
type Filter = 'pending' | 'approved' | 'declined' | 'all';

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

/**
 * Applications sent through the public form. Administrators manage them here;
 * with readOnly (the Board of Directors view) it only lists them with their status.
 */
export function PartnerApplicationsPanel({ readOnly = false, hideHeading = false }: { readOnly?: boolean; hideHeading?: boolean }) {
  const { toast } = useToast();
  const { data: applications = [], isLoading, error } = usePartnerApplications();
  const remove = useDeletePartnerApplication();
  const setStatus = useSetPartnerApplicationStatus();
  const [filter, setFilter] = useState<Filter>('pending');
  const [dialog, setDialog] = useState<{ application: PartnerApplication | null } | null>(null);

  const counts = useMemo(() => ({
    pending: applications.filter((a) => isPendingPartnerApplication(a.status)).length,
    approved: applications.filter((a) => a.status === 'approved').length,
    declined: applications.filter((a) => a.status === 'declined').length,
    all: applications.length,
  }), [applications]);
  const shown = filter === 'all'
    ? applications
    : filter === 'pending'
      ? applications.filter((a) => isPendingPartnerApplication(a.status))
      : applications.filter((a) => a.status === filter);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(PUBLIC_PARTNER_APPLICATION_URL);
      toast({ title: 'Link copied', description: PUBLIC_PARTNER_APPLICATION_URL });
    } catch {
      toast({ title: 'Copy failed', description: PUBLIC_PARTNER_APPLICATION_URL, variant: 'destructive' });
    }
  };

  return (
    <Card className={hideHeading ? 'border-0 shadow-none' : undefined}>
      <CardHeader className={hideHeading ? 'gap-3 px-0 pt-0' : 'gap-3'}>
        {(!hideHeading || !readOnly) && (
          <div className="flex flex-wrap items-start justify-between gap-3">
            {!hideHeading && (
              <div className="min-w-0">
                <CardTitle>Partner Applications</CardTitle>
                <CardDescription>
                  {readOnly
                    ? 'Applications from prospective partners and where each one stands. Administrators manage and decide them.'
                    : 'Review applications from the public form. Approving one publishes it in the Business Partners listings.'}
                </CardDescription>
              </div>
            )}
            {!readOnly && (
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={copyLink}>
                  <Copy className="mr-2 h-4 w-4" />
                  Copy application link
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <a href={PUBLIC_PARTNER_APPLICATION_URL} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Open form
                  </a>
                </Button>
                <Button size="sm" onClick={() => setDialog({ application: null })}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add application
                </Button>
              </div>
            )}
          </div>
        )}
        <div className="flex flex-wrap gap-1" role="group" aria-label="Filter applications">
          {(['pending', 'approved', 'declined', 'all'] as Filter[]).map((value) => (
            <Button
              key={value}
              size="sm"
              variant={filter === value ? 'secondary' : 'ghost'}
              onClick={() => setFilter(value)}
            >
              {FILTER_LABEL[value]} ({counts[value]})
            </Button>
          ))}
        </div>
      </CardHeader>
      <CardContent className={hideHeading ? 'space-y-3 px-0 pb-0' : 'space-y-3'}>
        {isLoading ? (
          <div className="h-24 animate-pulse rounded-md bg-muted" />
        ) : error ? (
          <p className="text-sm text-destructive">Applications could not be loaded.</p>
        ) : shown.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {filter === 'pending' ? 'No applications are pending.' : 'No applications here yet.'}
          </p>
        ) : (
          shown.map((application) => (
            <div
              key={application.id}
              className="flex flex-col gap-3 rounded-md border border-border p-4 md:flex-row md:items-center"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-foreground">{application.company_name}</span>
                  <Badge
                    variant="outline"
                    className={STATUS_CLASS[application.status]}
                    data-testid="partner-application-status"
                  >
                    {STATUS_LABEL[application.status]}
                  </Badge>
                  {application.status === 'approved' && application.approved_level && (
                    <Badge variant="outline">{PARTNER_LEVEL_LABELS[application.approved_level]}</Badge>
                  )}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {application.submitter_name} · {application.submitter_email} · Submitted {formatDate(application.created_at)}
                  {isPendingPartnerApplication(application.status) && application.requested_level
                    ? ` · Requested ${PARTNER_LEVEL_LABELS[application.requested_level]}`
                    : ''}
                </p>
                {application.short_description && (
                  <p className="mt-1 line-clamp-2 text-sm text-foreground">{application.short_description}</p>
                )}
                {application.comments && (
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm text-foreground"><span className="font-medium">Comments: </span>{application.comments}</p>
                )}
                {!isPendingPartnerApplication(application.status) && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {application.decision_emailed_at
                      ? `Submitter emailed ${formatDate(application.decision_emailed_at)}`
                      : 'Submitter not emailed'}
                    {application.status === 'approved' && application.admin_note ? ` · Note: ${application.admin_note}` : ''}
                  </p>
                )}
                {application.status === 'declined' && application.admin_note && (
                  <p className="mt-2 whitespace-pre-wrap break-words rounded-md border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm text-foreground">
                    <span className="font-medium">Decline reason: </span>{application.admin_note}
                  </p>
                )}
              </div>
              {readOnly && (isPendingPartnerApplication(application.status) || application.status === 'declined') && (
                <div className="flex shrink-0 items-center">
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={`View application for ${application.company_name}`}
                    onClick={() => setDialog({ application })}
                  >
                    <Eye className="mr-1 h-4 w-4" />
                    View application
                  </Button>
                </div>
              )}
              {!readOnly && (
              <div className="flex shrink-0 flex-wrap items-center gap-1">
                {isPendingPartnerApplication(application.status) && (
                  <Select
                    value={application.status}
                    onValueChange={(status) => setStatus.mutate({ id: application.id, status: status as PartnerApplicationStatus })}
                    disabled={setStatus.isPending}
                  >
                    <SelectTrigger className="h-9 w-[170px]" aria-label={`Status of ${application.company_name}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PARTNER_APPLICATION_PROGRESS_STATUSES.map((status) => (
                        <SelectItem key={status} value={status}>{STATUS_LABEL[status]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                <Button variant="outline" size="sm" onClick={() => setDialog({ application })}>
                  <Pencil className="mr-1 h-4 w-4" />
                  {application.status === 'approved' ? 'View' : 'Approve / decline'}
                </Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" aria-label={`Delete ${application.company_name}`}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete application</AlertDialogTitle>
                      <AlertDialogDescription>
                        Remove the application from "{application.company_name}"? No email is sent
                        {application.status === 'approved' ? ', and the published partner listing stays in place.' : '.'}
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        onClick={() => remove.mutate(application.id)}
                      >
                        Delete
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
              )}
            </div>
          ))
        )}
      </CardContent>

      {dialog && (
        <PartnerApplicationDialog
          key={dialog.application?.id ?? 'new-application'}
          open
          onOpenChange={(next) => { if (!next) setDialog(null); }}
          application={dialog.application}
          readOnly={readOnly}
        />
      )}
    </Card>
  );
}
