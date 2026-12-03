import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import type { PollStatus } from '@/lib/meetingPolls';

export interface MeetingPollSummary {
  id: string;
  title: string;
  status: PollStatus;
  deadline: string | null;
  timezone: string;
  created_at: string;
  final_option_id: string | null;
  meeting_poll_options: { id: string; starts_at: string; ends_at: string }[];
  meeting_poll_invitees: { id: string; responded_at: string | null; source: string }[];
}

export interface MeetingPollInvitee {
  id: string;
  email: string;
  name: string | null;
  source: 'invited' | 'link' | 'organizer';
  invite_sent_at: string | null;
  last_reminded_at: string | null;
  responded_at: string | null;
  comment: string | null;
  last_email_error: string | null;
  created_at: string;
}

const INVITEE_COLUMNS =
  'id, email, name, source, invite_sent_at, last_reminded_at, responded_at, comment, last_email_error, created_at';

/** Polls the signed-in person created, newest first. */
export function useMyMeetingPolls() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['meeting-polls', 'list', user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('meeting_polls')
        .select(
          'id, title, status, deadline, timezone, created_at, final_option_id, meeting_poll_options!meeting_poll_options_poll_id_fkey(id, starts_at, ends_at), meeting_poll_invitees(id, responded_at, source)',
        )
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as MeetingPollSummary[];
    },
  });
}

/** One poll with its proposed times, people and answers. Refreshes while open so new answers show up. */
export function useMeetingPoll(pollId: string | undefined) {
  return useQuery({
    queryKey: ['meeting-polls', 'detail', pollId],
    enabled: !!pollId,
    refetchInterval: 20000,
    queryFn: async () => {
      const [poll, options, invitees, votes] = await Promise.all([
        supabase.from('meeting_polls').select('*').eq('id', pollId!).maybeSingle(),
        supabase.from('meeting_poll_options').select('id, starts_at, ends_at').eq('poll_id', pollId!).order('starts_at'),
        supabase.from('meeting_poll_invitees').select(INVITEE_COLUMNS).eq('poll_id', pollId!).order('created_at'),
        supabase.from('meeting_poll_votes').select('invitee_id, option_id, response').eq('poll_id', pollId!),
      ]);
      const failed = poll.error || options.error || invitees.error || votes.error;
      if (failed) throw failed;
      if (!poll.data) return null;
      return {
        poll: poll.data,
        options: options.data ?? [],
        invitees: (invitees.data ?? []) as unknown as MeetingPollInvitee[],
        votes: votes.data ?? [],
      };
    },
  });
}

/** Reads the real message out of a failed backend call instead of the generic "non-2xx" text. */
export async function readFunctionError(error: unknown): Promise<string> {
  if (error instanceof FunctionsHttpError) {
    try {
      const body = await error.context.json();
      if (body?.error) return String(body.error);
    } catch {
      // fall through
    }
  }
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

/** Runs an organizer action (create, remind, choose a time...) and refreshes the poll lists. */
export function useMeetingPollAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const { data, error } = await supabase.functions.invoke('meeting-polls', { body });
      if (error) throw new Error(await readFunctionError(error));
      if (data?.error) throw new Error(String(data.error));
      return data as Record<string, any>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['meeting-polls'] });
    },
  });
}
