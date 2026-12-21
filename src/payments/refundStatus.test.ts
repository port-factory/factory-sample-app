import { describe, expect, it, vi } from 'vitest';
import { getPaymentsResource } from './paymentsClient';
import { fetchRefundStatus } from './refundStatus';

vi.mock('./paymentsClient', () => ({ getPaymentsResource: vi.fn().mockResolvedValue('ok') }));

describe('fetchRefundStatus', () => {
  it('requests the refund through the shared HTTPS client', async () => {
    await expect(fetchRefundStatus('abc 1')).resolves.toBe('ok');
    expect(getPaymentsResource).toHaveBeenCalledWith('/v1/refunds/abc%201');
  });
});
