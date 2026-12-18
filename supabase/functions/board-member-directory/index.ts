import { getServiceClient, requireAuthenticatedUser } from '../_shared/auth.ts';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createDirectoryHandler } from './handler.ts';

Deno.serve(createDirectoryHandler({
  corsHeaders,
  authenticate: requireAuthenticatedUser,
  loadDirectory: async () => {
    const { data, error } = await getServiceClient().rpc('get_board_member_directory');
    if (error) throw error;
    return data ?? [];
  },
}));