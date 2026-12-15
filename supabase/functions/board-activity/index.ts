import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { getServiceClient, requireAuthenticatedUser } from '../_shared/auth.ts';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const auth = await requireAuthenticatedUser(req);
    if (auth instanceof Response) {
      return new Response(await auth.text(), {
        status: auth.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const service = getServiceClient();
    const { data: boardRole, error: roleError } = await service
      .from('user_roles')
      .select('role')
      .eq('user_id', auth.userId)
      .eq('role', 'board_member')
      .maybeSingle();

    if (roleError) throw roleError;
    if (!boardRole) return json({ error: 'Forbidden: board member role required' }, 403);

    const { data, error } = await service.rpc('get_board_activity_summary', { _user_id: auth.userId });
    if (error) throw error;
    return json(data);
  } catch (error) {
    console.error('Board activity summary failed:', error);
    return json({ error: error instanceof Error ? error.message : 'Unable to load Board activity.' }, 500);
  }
});
