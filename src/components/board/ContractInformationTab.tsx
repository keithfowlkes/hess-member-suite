import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Copy, ExternalLink, Pencil, Trash2 } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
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
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PartnerAdminDialog } from '@/components/partners/PartnerAdminDialog';
import { PartnerApplicationsPanel } from '@/components/partners/PartnerApplicationsPanel';
import { useAuth } from '@/hooks/useAuth';
import { useBusinessPartners, useDeleteBusinessPartner, type BusinessPartner } from '@/hooks/useBusinessPartners';
import { usePartnershipLevels } from '@/hooks/usePartnershipLevels';
import { useToast } from '@/hooks/use-toast';
import {
  PARTNER_LEVEL_LABELS,
  PUBLIC_PARTNER_APPLICATION_URL,
  groupPartnersByLevelKind,
  type PartnerLevelKind,
} from '@/lib/partnerApplications';

const SECTION_CLASS = 'rounded-lg border bg-card px-4 sm:px-6';

function PartnerSection({
  kind,
  partners,
  canManage,
  onEdit,
}: {
  kind: PartnerLevelKind;
  partners: BusinessPartner[];
  canManage: boolean;
  onEdit: (partner: BusinessPartner) => void;
}) {
  const deletePartner = useDeleteBusinessPartner();
  const title = kind === 'contract_partner' ? 'Business Contract Partners' : 'Business Affiliates';
  return (
    <AccordionItem value={kind} className={SECTION_CLASS}>
      <AccordionTrigger className="gap-4 text-left text-lg font-semibold hover:no-underline">
        {title} ({partners.length})
      </AccordionTrigger>
      <AccordionContent className="pb-6">
        <p className="mb-4 text-sm text-muted-foreground">
          Current partners listed at the {PARTNER_LEVEL_LABELS[kind]} level.
          {canManage ? ' Administrators can edit or remove these approved listings.' : ''}
        </p>
        {partners.length === 0 ? (
          <p className="text-sm text-muted-foreground">No partners are listed at this level.</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Partner</TableHead>
                  <TableHead className="min-w-[240px]">Description</TableHead>
                  <TableHead>Website</TableHead>
                  {canManage && <TableHead className="w-[170px] text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {partners.map((partner) => (
                  <TableRow key={partner.id}>
                    <TableCell>
                      <Link to={`/partners/${partner.slug}`} className="flex items-center gap-3 font-medium text-foreground hover:text-primary">
                        <span className="flex h-10 w-16 shrink-0 items-center justify-center overflow-hidden rounded border border-border bg-card">
                          {partner.logo_url ? (
                            <img src={partner.logo_url} alt="" className="max-h-9 max-w-[85%] object-contain" />
                          ) : (
                            <Building2 className="h-4 w-4 text-muted-foreground" />
                          )}
                        </span>
                        {partner.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{partner.short_description || '—'}</TableCell>
                    <TableCell>
                      {partner.website_url ? (
                        <a href={partner.website_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
                          Visit <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : '—'}
                    </TableCell>
                    {canManage && (
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            aria-label={`Edit ${partner.name}`}
                            onClick={() => onEdit(partner)}
                          >
                            <Pencil className="mr-1 h-4 w-4" />
                            Edit
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-destructive hover:text-destructive"
                                aria-label={`Delete ${partner.name}`}
                                disabled={deletePartner.isPending}
                              >
                                <Trash2 className="mr-1 h-4 w-4" />
                                Delete
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete partner listing</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Remove &quot;{partner.name}&quot; and its contacts, documents and references from the partner listings?
                                  The approved application remains in application history. This cannot be undone.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  onClick={() => deletePartner.mutate(partner.id)}
                                >
                                  Delete listing
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </AccordionContent>
    </AccordionItem>
  );
}

export function ContractInformationTab() {
  const { toast } = useToast();
  const { isAdmin } = useAuth();
  const [editing, setEditing] = useState<BusinessPartner | null>(null);
  const { data: partners = [], isLoading: partnersLoading } = useBusinessPartners();
  const { data: levels = [], isLoading: levelsLoading } = usePartnershipLevels();
  const groups = groupPartnersByLevelKind(partners, levels);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(PUBLIC_PARTNER_APPLICATION_URL);
      toast({ title: 'Link copied', description: PUBLIC_PARTNER_APPLICATION_URL });
    } catch {
      toast({ title: 'Copy failed', description: PUBLIC_PARTNER_APPLICATION_URL, variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Contract Information</h2>
        <p className="mt-1 text-muted-foreground">
          Current Business Contract Partners and Business Affiliates, and applications from prospective partners.
        </p>
      </div>

      <Accordion
        type="multiple"
        defaultValue={[]}
        className="space-y-4"
      >
        <AccordionItem value="applications" className={SECTION_CLASS}>
          <AccordionTrigger className="gap-4 text-left text-lg font-semibold hover:no-underline">
            Partner Applications
          </AccordionTrigger>
          <AccordionContent className="pb-6">
            <p className="mb-4 text-sm text-muted-foreground">
              Applications from prospective partners and where each one stands. Administrators manage and decide them.
            </p>
            <PartnerApplicationsPanel readOnly hideHeading />
          </AccordionContent>
        </AccordionItem>

        {partnersLoading || levelsLoading ? (
          <div className="space-y-4" aria-label="Loading contract information">
            <div className="h-20 animate-pulse rounded-md bg-muted" />
            <div className="h-20 animate-pulse rounded-md bg-muted" />
          </div>
        ) : (
          <>
            <PartnerSection kind="contract_partner" partners={groups.contract_partner} canManage={isAdmin} onEdit={setEditing} />
            <PartnerSection kind="affiliate" partners={groups.affiliate} canManage={isAdmin} onEdit={setEditing} />
          </>
        )}

        <AccordionItem value="application_form" className={SECTION_CLASS}>
          <AccordionTrigger className="gap-4 text-left text-lg font-semibold hover:no-underline">
            Partner application form
          </AccordionTrigger>
          <AccordionContent className="pb-6">
            <p className="mb-4 text-sm text-muted-foreground">
              Share this public page with prospective partners. Submissions wait for administrator approval before anything is listed.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <code className="min-w-0 break-all rounded bg-muted px-2 py-1 text-sm">{PUBLIC_PARTNER_APPLICATION_URL}</code>
              <Button variant="outline" size="sm" onClick={copyLink}>
                <Copy className="mr-2 h-4 w-4" />
                Copy link
              </Button>
              <Button variant="outline" size="sm" asChild>
                <a href={PUBLIC_PARTNER_APPLICATION_URL} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Open form
                </a>
              </Button>
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      {editing && (
        <PartnerAdminDialog
          key={editing.id}
          open
          onOpenChange={(open) => { if (!open) setEditing(null); }}
          partner={editing}
        />
      )}
    </div>
  );
}
