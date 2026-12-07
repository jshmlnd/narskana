import { json, readJson } from '../_shared/http.ts';

export type Session = { access_token: string; refresh_token: string };
export type LoginDeps = {
  /** The account email for a username, or null. Runs server-side so emails are never exposed. */
  emailForUsername(username: string): Promise<string | null>;
  signIn(email: string, password: string): Promise<Session | null>;
};

const USERNAME = /^[a-z0-9_]{3,24}$/;

/** Username + password sign-in. Unknown usernames and wrong passwords get the same answer. */
export async function handle(req: Request, deps: LoginDeps): Promise<Response> {
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });
  const body = await readJson(req);
  const username = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  if (!USERNAME.test(username) || !password || password.length > 200) return json(400, { error: 'invalid_credentials' });

  const email = await deps.emailForUsername(username);
  const session = email ? await deps.signIn(email, password) : null;
  if (!session) return json(400, { error: 'invalid_credentials' });
  return json(200, { access_token: session.access_token, refresh_token: session.refresh_token });
}
