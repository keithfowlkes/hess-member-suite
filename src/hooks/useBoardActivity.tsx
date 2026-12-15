import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import {
  EMPTY_BOARD_ACTIVITY,
  getUpdatedBoardTabs,
  parseBoardActivitySummary,
  type BoardTab,
} from '@/lib/boardActivity';

const queryKey = (userId?: string) => ['board-activity', userId] as const;

export function useBoardActivity(enabled = true) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const activityQuery = useQuery({
    queryKey: queryKey(user?.id),
    enabled: enabled && Boolean(user),
    staleTime: 15_000,
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('board-activity', { body: {} });
      if (error) {
        let message = error.message;
        try {
          const details = await (error as any).context?.json();
          if (details?.error) message = details.error;
        } catch { /* keep the original error */ }
        throw new Error(message);
      }
      if (data?.error) throw new Error(data.error);
      return parseBoardActivitySummary(data);
    },
  });

  const markViewed = useMutation({
    mutationFn: async ({ tab, latestActivityAt }: { tab: BoardTab; latestActivityAt: string | null }) => {
      if (!user) throw new Error('You must be signed in.');
      // Clear only activity included in this summary. A change arriving while the
      // tab is open remains eligible for the next alert instead of being skipped.
      const viewedAt = latestActivityAt ?? new Date().toISOString();
      const { error } = await (supabase as any)
        .from('board_tab_views')
        .upsert(
          { user_id: user.id, tab, viewed_at: viewedAt },
          { onConflict: 'user_id,tab' },
        );
      if (error) throw error;
      return { tab, viewedAt };
    },
    onSuccess: ({ tab, viewedAt }) => {
      queryClient.setQueryData(queryKey(user?.id), (current: unknown) => {
        const summary = parseBoardActivitySummary(current);
        return {
          ...summary,
          [tab]: { ...summary[tab], lastViewedAt: viewedAt, hasUpdates: false },
        };
      });
      void queryClient.invalidateQueries({ queryKey: queryKey(user?.id) });
    },
    onError: (error) => console.error('Unable to record the Board tab view:', error),
  });

  const activity = activityQuery.data ?? EMPTY_BOARD_ACTIVITY;
  const updatedTabs = getUpdatedBoardTabs(activity);

  return {
    activity,
    updatedTabs,
    loading: activityQuery.isLoading,
    error: activityQuery.error,
    markTabViewed: markViewed.mutate,
  };
}
