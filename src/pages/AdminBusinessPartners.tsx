import { useEffect, useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import { SortablePartnerItem } from '@/components/partners/SortablePartnerItem';
import { Award, Building2, ExternalLink, Eye, EyeOff, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { SidebarProvider } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/AppSidebar';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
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
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { PartnerApplicationsPanel } from '@/components/partners/PartnerApplicationsPanel';
import { usePartnerApplications } from '@/hooks/usePartnerApplications';
import { isPendingPartnerApplication } from '@/lib/partnerApplications';
import { PartnerAdminDialog } from '@/components/partners/PartnerAdminDialog';
import { PartnershipLevelsDialog } from '@/components/partners/PartnershipLevelsDialog';
import { PartnerLevelBadge } from '@/components/partners/PartnerLevelBadge';
import {
  BusinessPartner,
  useAllBusinessPartners,
  useDeleteBusinessPartner,
  useReorderBusinessPartners,
  useSaveBusinessPartner,
} from '@/hooks/useBusinessPartners';
import { useAuth } from '@/hooks/useAuth';

export default function AdminBusinessPartners() {
  const { isAdmin } = useAuth();
  const { data: partners = [], isLoading } = useAllBusinessPartners();
  const savePartner = useSaveBusinessPartner();
  const deletePartner = useDeleteBusinessPartner();
  const reorderPartners = useReorderBusinessPartners();
  const { data: applications = [] } = usePartnerApplications(isAdmin);
  const pendingApplications = applications.filter((a) => isPendingPartnerApplication(a.status)).length;

  const [dialogOpen, setDialogOpen] = useState(false);
  const [levelsOpen, setLevelsOpen] = useState(false);
  const [editing, setEditing] = useState<BusinessPartner | null>(null);
  const [ordered, setOrdered] = useState<BusinessPartner[]>([]);

  useEffect(() => {
    setOrdered(partners);
  }, [partners]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = ordered.findIndex((p) => p.id === active.id);
    const newIndex = ordered.findIndex((p) => p.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const next = arrayMove(ordered, oldIndex, newIndex);
    setOrdered(next);
    reorderPartners.mutate(next.map((p) => p.id));
  };

  const openNew = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (partner: BusinessPartner) => {
    setEditing(partner);
    setDialogOpen(true);
  };

  const togglePublished = (partner: BusinessPartner) => {
    savePartner.mutate({
      id: partner.id,
      name: partner.name,
      slug: partner.slug,
      is_published: !partner.is_published,
    } as any);
  };

  if (!isAdmin) {
    return (
      <SidebarProvider>
        <div className="min-h-screen flex w-full">
          <AppSidebar />
          <main className="flex-1 p-8">
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                This area is available to administrators only.
              </CardContent>
            </Card>
          </main>
        </div>
      </SidebarProvider>
    );
  }

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <AppSidebar />
        <main className="flex-1 min-w-0 overflow-x-hidden p-4 sm:p-6 lg:p-8">
          <div className="container mx-auto w-full max-w-6xl space-y-6">
            <div className="flex flex-wrap items-start justify-between border-b border-border pb-4 gap-4">
              <div className="min-w-0">
                <h1 className="text-3xl font-bold text-foreground">Business Partners</h1>
                <p className="text-muted-foreground mt-2">
                  Create and manage vendor partner microsites, contacts, documents and member offers.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" asChild>
                  <a href="https://members.hessconsortium.app/public/partners" target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4 mr-2" />
                    View directory
                  </a>
                </Button>
                <Button variant="outline" onClick={() => setLevelsOpen(true)}>
                  <Award className="h-4 w-4 mr-2" />
                  Partnership levels
                </Button>
                <Button onClick={openNew}>
                  <Plus className="h-4 w-4 mr-2" />
                  New partner
                </Button>
              </div>
            </div>

            <Accordion type="multiple" defaultValue={['applications', 'partners']} className="w-full space-y-4">
              <AccordionItem value="applications" className="rounded-lg border bg-card px-4 sm:px-6">
                <AccordionTrigger className="gap-4 text-left text-lg font-semibold hover:no-underline">
                  Partner Applications{pendingApplications > 0 ? ` (${pendingApplications} pending)` : ''}
                </AccordionTrigger>
                <AccordionContent className="pb-6">
                  <PartnerApplicationsPanel hideHeading />
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="partners" className="rounded-lg border bg-card px-4 sm:px-6">
                <AccordionTrigger className="gap-4 text-left text-lg font-semibold hover:no-underline">
                  Partners ({partners.length})
                </AccordionTrigger>
                <AccordionContent className="space-y-6 pb-6">
                  {isLoading ? (
                    <Card className="h-40 animate-pulse bg-muted/50" />
                  ) : partners.length === 0 ? (
                    <Card>
                      <CardContent className="space-y-4 py-12 text-center">
                        <p className="text-muted-foreground">No business partners have been added yet.</p>
                        <Button onClick={openNew}>
                          <Plus className="mr-2 h-4 w-4" />
                          Create your first partner
                        </Button>
                      </CardContent>
                    </Card>
                  ) : (
                    <DndContext
                      sensors={sensors}
                      collisionDetection={closestCenter}
                      modifiers={[restrictToVerticalAxis]}
                      onDragEnd={handleDragEnd}
                    >
                      <p className="text-sm text-muted-foreground">
                        Drag the handle on the left of each partner to set the order shown to members.
                      </p>
                      <SortableContext items={ordered.map((p) => p.id)} strategy={verticalListSortingStrategy}>
                        <div className="space-y-3">
                          {ordered.map((partner) => (
                            <SortablePartnerItem key={partner.id} id={partner.id}>
                              <CardContent className="flex flex-col gap-3 p-4 pl-0 md:flex-row md:items-center md:gap-4">
                                <div className="flex h-12 w-20 shrink-0 items-center justify-center overflow-hidden rounded border border-border bg-card sm:h-14 sm:w-24">
                                  {partner.logo_url ? (
                                    <img src={partner.logo_url} alt="" className="max-h-12 max-w-[85%] object-contain" />
                                  ) : (
                                    <Building2 className="h-5 w-5 text-muted-foreground" />
                                  )}
                                </div>

                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <button
                                      className="font-semibold text-foreground transition-colors hover:text-primary"
                                      onClick={() => openEdit(partner)}
                                    >
                                      {partner.name}
                                    </button>
                                    <Badge variant={partner.is_published ? 'default' : 'secondary'}>
                                      {partner.is_published ? 'Published' : 'Draft'}
                                    </Badge>
                                    {partner.is_featured && (
                                      <Badge variant="outline" className="gap-1">
                                        <Star className="h-3 w-3" />
                                        Featured
                                      </Badge>
                                    )}
                                    <PartnerLevelBadge levelId={partner.partnership_level_id} size="sm" />
                                  </div>
                                  <p className="truncate text-sm text-muted-foreground">
                                    /partners/{partner.slug}
                                    {partner.short_description ? ` · ${partner.short_description}` : ''}
                                  </p>
                                </div>

                                <div className="flex shrink-0 flex-wrap items-center gap-1">
                                  <Button variant="ghost" size="sm" onClick={() => togglePublished(partner)}>
                                    {partner.is_published ? (
                                      <>
                                        <EyeOff className="mr-1 h-4 w-4" />
                                        Unpublish
                                      </>
                                    ) : (
                                      <>
                                        <Eye className="mr-1 h-4 w-4" />
                                        Publish
                                      </>
                                    )}
                                  </Button>
                                  <Button variant="ghost" size="sm" onClick={() => openEdit(partner)}>
                                    <Pencil className="mr-1 h-4 w-4" />
                                    Edit
                                  </Button>
                                  <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                      <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">
                                        <Trash2 className="h-4 w-4" />
                                      </Button>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent>
                                      <AlertDialogHeader>
                                        <AlertDialogTitle>Delete partner</AlertDialogTitle>
                                        <AlertDialogDescription>
                                          Remove "{partner.name}" along with its contacts and documents? This cannot be undone.
                                        </AlertDialogDescription>
                                      </AlertDialogHeader>
                                      <AlertDialogFooter>
                                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                                        <AlertDialogAction
                                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                          onClick={() => deletePartner.mutate(partner.id)}
                                        >
                                          Delete
                                        </AlertDialogAction>
                                      </AlertDialogFooter>
                                    </AlertDialogContent>
                                  </AlertDialog>
                                </div>
                              </CardContent>
                            </SortablePartnerItem>
                          ))}
                        </div>
                      </SortableContext>
                    </DndContext>
                  )}
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        </main>
      </div>

      {dialogOpen && (
        <PartnerAdminDialog
          key={editing?.id ?? 'new-partner'}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          partner={editing}
        />
      )}
      <PartnershipLevelsDialog open={levelsOpen} onOpenChange={setLevelsOpen} />
    </SidebarProvider>
  );
}
