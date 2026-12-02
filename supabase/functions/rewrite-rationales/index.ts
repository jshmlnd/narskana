import { handle } from './handler.ts';
import { realDeps } from '../_shared/db.ts';
import { handleOptions, json } from '../_shared/http.ts';

const deps = realDeps();

Deno.serve(async (req) => {
  try {
    return handleOptions(req) ?? (await handle(req, deps));
  } catch (e) {
    console.error(e);
    return json(500, { error: 'server_error' });
  }
});
