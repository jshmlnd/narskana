import { act, renderHook, waitFor } from '@testing-library/react';

vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: {
      getUser: () => Promise.resolve({ data: { user: { id: 'u1' } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: { id: 'u1', username: 'old_name', role: 'user' } }) }) }) }),
  },
}));

import { refreshMe, useMe } from './useMe';

it('every screen sees the new profile after an edit', async () => {
  const nav = renderHook(() => useMe()); // e.g. the nav bar, mounted before the edit
  await waitFor(() => expect(nav.result.current?.username).toBe('old_name'));
  act(() => refreshMe({ id: 'u1', username: 'new_name', display_name: null, avatar_url: null, bio: null, plan: 'free', role: 'user' }));
  await waitFor(() => expect(nav.result.current?.username).toBe('new_name'));
});
