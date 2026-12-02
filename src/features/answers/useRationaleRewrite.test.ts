import { act, renderHook } from '@testing-library/react';

const api = vi.hoisted(() => ({ callFunction: vi.fn() }));
vi.mock('../../data/api', () => api);

import { useRationaleRewrite } from './useRationaleRewrite';

beforeEach(() => {
  vi.useFakeTimers();
  api.callFunction.mockReset().mockResolvedValue({ rewritten: 1, remainingStale: 0 });
});
afterEach(() => vi.useRealTimers());

it('flushes once after 20s idle', async () => {
  const { result } = renderHook(() => useRationaleRewrite('d1'));
  act(() => result.current.markDirty());
  await act(async () => { await vi.advanceTimersByTimeAsync(20_000); });
  expect(api.callFunction).toHaveBeenCalledTimes(1);
  expect(api.callFunction).toHaveBeenCalledWith('rewrite-rationales', { deckId: 'd1' });
});

it('debounces repeated changes', async () => {
  const { result } = renderHook(() => useRationaleRewrite('d1'));
  act(() => result.current.markDirty());
  await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
  act(() => result.current.markDirty());
  await act(async () => { await vi.advanceTimersByTimeAsync(20_000); });
  expect(api.callFunction).toHaveBeenCalledTimes(1);
});

it('flushes on unmount only when dirty', async () => {
  const a = renderHook(() => useRationaleRewrite('d1'));
  a.unmount();
  expect(api.callFunction).not.toHaveBeenCalled();
  const b = renderHook(() => useRationaleRewrite('d1'));
  act(() => b.result.current.markDirty());
  b.unmount();
  expect(api.callFunction).toHaveBeenCalledTimes(1);
});

it('flushes when the page is hidden', async () => {
  const { result } = renderHook(() => useRationaleRewrite('d1'));
  act(() => result.current.markDirty());
  Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
  await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
  expect(api.callFunction).toHaveBeenCalledTimes(1);
  Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
});

it('reports failure so the UI can offer a retry', async () => {
  api.callFunction.mockRejectedValue(new Error('offline'));
  const { result } = renderHook(() => useRationaleRewrite('d1'));
  act(() => result.current.markDirty());
  await act(async () => { await result.current.flush(); });
  expect(result.current.status).toBe('failed');
});

it('picks up explanations left stale from an earlier visit', async () => {
  const { rerender } = renderHook(({ stale }) => useRationaleRewrite('d1', { hasStale: stale }), { initialProps: { stale: false } });
  await act(async () => { await vi.advanceTimersByTimeAsync(20_000); });
  expect(api.callFunction).not.toHaveBeenCalled();
  rerender({ stale: true }); // cards loaded, some stale
  await act(async () => { await vi.advanceTimersByTimeAsync(20_000); });
  expect(api.callFunction).toHaveBeenCalledTimes(1);
});
