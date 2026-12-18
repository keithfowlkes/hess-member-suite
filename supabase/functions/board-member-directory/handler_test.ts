import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { createDirectoryHandler } from './handler.ts';

Deno.test('signed-out callers cannot load board contact details', async () => {
  let loaded = false;
  const handler = createDirectoryHandler({
    corsHeaders: {},
    authenticate: async () => new Response('Unauthorized', { status: 401 }),
    loadDirectory: async () => { loaded = true; return []; },
  });
  const response = await handler(new Request('https://example.test', { method: 'POST' }));
  assertEquals(response.status, 401);
  assertEquals(loaded, false);
});

Deno.test('signed-in members can read the board directory without a board role', async () => {
  const directory = [{ first_name: 'Board', last_name: 'Member', email: 'board@example.edu', cohorts: ['Workday'] }];
  const handler = createDirectoryHandler({
    corsHeaders: {},
    authenticate: async () => ({ userId: 'member-user' }),
    loadDirectory: async () => directory,
  });
  const response = await handler(new Request('https://example.test', { method: 'POST' }));
  assertEquals(response.status, 200);
  assertEquals(await response.json(), directory);
  assertEquals(response.headers.get('Cache-Control'), 'no-store');
});