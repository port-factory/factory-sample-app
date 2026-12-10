import { act, renderHook } from '@testing-library/react';
import { useToday } from '../../src/lib/useToday';

describe('useToday', () => {
  afterEach(() => vi.useRealTimers());

  it('moves to the next local date at midnight without a reload', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 10, 23, 59, 30), toFake: ['setTimeout', 'Date'] });
    const { result } = renderHook(() => useToday());
    expect(result.current).toBe('2026-12-10');

    act(() => {
      vi.advanceTimersByTime(29_000);
    });
    expect(result.current).toBe('2026-12-10');

    act(() => {
      vi.advanceTimersByTime(2_000);
    });
    expect(result.current).toBe('2026-12-11');
  });
});
