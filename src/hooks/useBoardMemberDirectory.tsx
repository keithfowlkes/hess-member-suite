import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import type { Database } from '@/integrations/supabase/types';

export type BoardDirectoryMember = Database['public']['Functions']['get_board_member_directory']['Returns'][number];

export function useBoardMemberDirectory() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['board-member-directory', user?.id],
    enabled: !!user,
    queryFn: async (): Promise<BoardDirectoryMember[]> => {
      const { data, error } = await supabase.functions.invoke('board-member-directory', { body: {} });
      if (error) throw error;
      if (!Array.isArray(data)) throw new Error('Unable to load board members.');
      return data;
    },
    staleTime: 60_000,
  });
}