import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import type { PartnerApplication, PartnerApplicationStatus, PartnerLevelKind } from '@/lib/partnerApplications';

const TABLE = 'business_partner_applications';
const KEY = ['partner-applications'];

/** Every submitted application — administrators and board members can read (enforced by the database). */
export const usePartnerApplications = (enabled = true) =>
  useQuery({
    queryKey: KEY,
    enabled,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from(TABLE)
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as PartnerApplication[];
    },
  });

export type PartnerApplicationFields = Pick<
  PartnerApplication,
  | 'company_name' | 'short_description' | 'description' | 'member_offer' | 'website_url'
  | 'categories' | 'requested_level' | 'submitter_name' | 'submitter_title'
  | 'submitter_email' | 'submitter_phone' | 'contacts' | 'documents' | 'institution_references'
>;

export const useSavePartnerApplication = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, fields }: { id?: string; fields: PartnerApplicationFields }) => {
      const query = id
        ? (supabase as any).from(TABLE).update(fields).eq('id', id)
        : (supabase as any).from(TABLE).insert(fields);
      const { data, error } = await query.select().single();
      if (error) throw error;
      return data as PartnerApplication;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
    onError: (error: any) =>
      toast({ title: 'Error', description: error.message || 'Could not save this application.', variant: 'destructive' }),
  });
};

/** Administrator sets a progress status (pending review, researching, in negotiations). No email is sent. */
export const useSetPartnerApplicationStatus = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: PartnerApplicationStatus }) => {
      const { data, error } = await (supabase as any)
        .from(TABLE)
        .update({ status })
        .eq('id', id)
        .neq('status', 'approved')
        .select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('This application could not be updated.');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: KEY });
      toast({ title: 'Status updated' });
    },
    onError: (error: any) =>
      toast({ title: 'Error', description: error.message || 'Could not update the status.', variant: 'destructive' }),
  });
};

export const useDeletePartnerApplication = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data: application, error: loadError } = await (supabase as any)
        .from(TABLE)
        .select('status, documents')
        .eq('id', id)
        .single();
      if (loadError) throw loadError;
      const { error } = await (supabase as any).from(TABLE).delete().eq('id', id);
      if (error) throw error;
      // Approved listings keep using the same files after their application is removed.
      if (application.status !== 'approved') {
        const paths = (application.documents ?? []).map((document: { file_path?: string }) => document.file_path).filter(Boolean);
        if (paths.length) {
          const { error: storageError } = await supabase.storage.from('partner-files').remove(paths);
          if (storageError) console.error('Could not remove deleted application documents', storageError);
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: KEY });
      toast({ title: 'Deleted', description: 'Application removed.' });
    },
    onError: (error: any) =>
      toast({ title: 'Error', description: error.message || 'Could not delete this application.', variant: 'destructive' }),
  });
};

export type ReviewDecision =
  | { action: 'approve'; id: string; level: PartnerLevelKind; note?: string; notify: boolean }
  | { action: 'decline'; id: string; note?: string; notify: boolean };

export interface ReviewResult {
  status: 'approved' | 'declined';
  partnerSlug: string | null;
  emailed: boolean;
  emailError: string | null;
}

export const useReviewPartnerApplication = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (decision: ReviewDecision): Promise<ReviewResult> => {
      const { data, error } = await supabase.functions.invoke('partner-application-review', { body: decision });
      if (error) {
        let message = error.message;
        try {
          const details = await (error as any).context?.json();
          if (details?.error) message = details.error;
        } catch { /* keep the generic message */ }
        throw new Error(message);
      }
      if (data?.error) throw new Error(data.error);
      return data as ReviewResult;
    },
    onSuccess: (result, decision) => {
      queryClient.invalidateQueries({ queryKey: KEY });
      queryClient.invalidateQueries({ queryKey: ['business-partners'] });
      const done = result.status === 'approved' ? 'Approved and added to the partner listings.' : 'Application declined.';
      const mail = !decision.notify
        ? 'No email was sent.'
        : result.emailed
          ? 'The submitter was emailed.'
          : `The email could not be sent${result.emailError ? `: ${result.emailError}` : '.'}`;
      toast({
        title: result.status === 'approved' ? 'Application approved' : 'Application declined',
        description: `${done} ${mail}`,
        variant: decision.notify && !result.emailed ? 'destructive' : undefined,
      });
    },
    onError: (error: any) =>
      toast({ title: 'Error', description: error.message || 'Could not record this decision.', variant: 'destructive' }),
  });
};
