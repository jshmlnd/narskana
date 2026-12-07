import { vi } from 'vitest';
import { handle, type LoginDeps } from './handler.ts';

const post = (body: unknown) => new Request('http://x', { method: 'POST', body: JSON.stringify(body) });
const session = { access_token: 'a', refresh_token: 'r', user: { email: 'secret@x.com' } };

function deps(): LoginDeps & { emailForUsername: ReturnType<typeof vi.fn>; signIn: ReturnType<typeof vi.fn> } {
  return {
    emailForUsername: vi.fn(async (u: string) => (u === 'gia' ? 'gia@x.com' : null)),
    signIn: vi.fn(async (_e: string, p: string) => (p === 'right' ? session : null)),
  };
}

it('signs in by username and returns only the tokens, never the email', async () => {
  const d = deps();
  const res = await handle(post({ username: '  Gia ', password: 'right' }), d);
  expect(res.status).toBe(200);
  const body = await res.json();
  expect(body).toEqual({ access_token: 'a', refresh_token: 'r' });
  expect(JSON.stringify(body)).not.toContain('@');
  expect(d.signIn).toHaveBeenCalledWith('gia@x.com', 'right');
});

it('gives the same answer for an unknown username and a wrong password', async () => {
  const unknown = await handle(post({ username: 'nobody', password: 'right' }), deps());
  const wrong = await handle(post({ username: 'gia', password: 'nope' }), deps());
  expect([unknown.status, wrong.status]).toEqual([400, 400]);
  expect(await unknown.json()).toEqual(await wrong.json());
});

it('rejects malformed input without looking anything up', async () => {
  const d = deps();
  for (const body of [{}, { username: 'a', password: 'x' }, { username: 'gia@x.com', password: 'x' }, { username: 'gia', password: '' }]) {
    expect((await handle(post(body), d)).status).toBe(400);
  }
  expect(d.emailForUsername).not.toHaveBeenCalled();
});
