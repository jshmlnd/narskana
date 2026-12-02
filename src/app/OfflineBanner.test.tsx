import { render, screen } from '@testing-library/react';

const online = vi.hoisted(() => ({ value: false }));
vi.mock('./useOnline', () => ({ useOnline: () => online.value }));
vi.mock('../data/session', () => ({ currentUserId: () => Promise.resolve('u1') }));
vi.mock('../lib/offline/queue', () => ({ pending: () => Promise.resolve([{}, {}]) }));

import { OfflineBanner } from './OfflineBanner';

it('offline: says studying still works and how many reviews wait', async () => {
  online.value = false;
  render(<OfflineBanner />);
  expect(await screen.findByText(/You're offline\. Studying still works; your progress syncs when you're back\./)).toBeInTheDocument();
  expect(await screen.findByText('(2 waiting to sync)')).toBeInTheDocument();
});

it('online: shows nothing', () => {
  online.value = true;
  const { container } = render(<OfflineBanner />);
  expect(container).toBeEmptyDOMElement();
});
