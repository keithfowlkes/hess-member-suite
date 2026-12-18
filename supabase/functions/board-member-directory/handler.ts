type Dependencies = {
  corsHeaders: Record<string, string>;
  authenticate: (req: Request) => Promise<{ userId: string } | Response>;
  loadDirectory: () => Promise<unknown[]>;
};

export function createDirectoryHandler({ authenticate, loadDirectory, corsHeaders }: Dependencies) {
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
  return async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
    if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

    try {
      const auth = await authenticate(req);
      if (auth instanceof Response) return json({ error: 'Sign in to view board members.' }, auth.status);
      const data = await loadDirectory();
      return json(data);
    } catch (error) {
      console.error('Board member directory failed:', error);
      return json({ error: 'Unable to load board members.' }, 500);
    }
  };
}