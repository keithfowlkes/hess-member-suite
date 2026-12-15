import { useMemo, useState } from 'react';
import { Copy, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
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
import { useDeletePartnerApplication, usePartnerApplications } from '@/hooks/usePartnerApplications';
import {
  PARTNER_LEVEL_LABELS,
  PUBLIC_PARTNER_APPLICATION_URL,
  type PartnerApplication,
  type PartnerApplicationStatus,
} from '@/lib/partnerApplications';
import { PartnerApplicationDialog } from './PartnerApplicationDialog';

const STATUS_LABEL: Record<PartnerApplicationStatus, string> = {
  pending: 'Pending',
  approved: 'Approved',
  declined: 'Declined',
};
const STATUS_VARIANT: Record<PartnerApplicationStatus, 'default' | 'secondary' | 'destructive'> = {
  pending: 'secondary',
  approved: 'default',
  declined: 'destructive',
};
type Filter = 'pending' | 'approved' | 'declined' | 'all';

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

/** Administrator review queue for applications sent through the public form. */
export function PartnerApplicationsPanel() {
  const { toast } = useToast();
  const { data: applications = [], isLoading, error } = usePartnerApplications();
  const remove = useDeletePartnerApplication();
  const [filter, setFilter] = useState<Filter>('pending');
  const [dialog, setDialog] = useState<{ application: PartnerApplication | null } | null>(null);

  const counts = useMemo(() => ({
    pending: applications.filter((a) => a.status === 'pending').length,
    approved: applications.filter((a) => a.status === 'approved').length,
    declined: applications.filter((a) => a.status === 'declined').length,
    all: applications.length,
  }), [applications]);
  const shown = filter === 'all' ? applications : applications.filter((a) => a.status === filter);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(PUBLIC_PARTNER_APPLICATION_URL);
      toast({ title: 'Link copied', description: PUBLIC_PARTNER_APPLICATION_URL });
    } catch {
      toast({ title: 'Copy failed', description: PUBLIC_PARTNER_APPLICATION_URL, variant: 'destructive' });
    }
  };

  return (
    <Card>
      <CardHeader className="gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle>Partner Applications</CardTitle>
            <CardDescription>
              Review applications from the public form. Approving one publishes it in the Business Partners listings.
            </CardDescription>
          </div>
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
        </div>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Filter applications">
          {(['pending', 'approved', 'declined', 'all'] as Filter[]).map((value) => (
            <Button
              key={value}
              size="sm"
              variant={filter === value ? 'secondary' : 'ghost'}
              onClick={() => setFilter(value)}
            >
              {value === 'all' ? 'All' : STATUS_LABEL[value]} ({counts[value]})
            </Button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <div className="h-24 animate-pulse rounded-md bg-muted" />
        ) : error ? (
          <p className="text-sm text-destructive">Applications could not be loaded.</p>
        ) : shown.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {filter === 'pending' ? 'No applications are waiting for review.' : 'No applications here yet.'}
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
                  <Badge variant={STATUS_VARIANT[application.status]}>{STATUS_LABEL[application.status]}</Badge>
                  {application.status === 'approved' && application.approved_level && (
                    <Badge variant="outline">{PARTNER_LEVEL_LABELS[application.approved_level]}</Badge>
                  )}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {application.submitter_name} · {application.submitter_email} · Submitted {formatDate(application.created_at)}
                  {application.status === 'pending' && application.requested_level
                    ? ` · Requested ${PARTNER_LEVEL_LABELS[application.requested_level]}`
                    : ''}
                </p>
                {application.short_description && (
                  <p className="mt-1 line-clamp-2 text-sm text-foreground">{application.short_description}</p>
                )}
                {application.status !== 'pending' && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {application.decision_emailed_at
                      ? `Submitter emailed ${formatDate(application.decision_emailed_at)}`
                      : 'Submitter not emailed'}
                    {application.admin_note ? ` · Note: ${application.admin_note}` : ''}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-1">
                <Button variant="outline" size="sm" onClick={() => setDialog({ application })}>
                  <Pencil className="mr-1 h-4 w-4" />
                  {application.status === 'approved' ? 'View' : 'Review'}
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
        />
      )}
    </Card>
  );
}
