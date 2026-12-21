import { EventEmitter } from 'node:events';
import https from 'node:https';
import { describe, expect, it, vi } from 'vitest';
import { fetchRefundStatus } from './refundStatus';

describe('fetchRefundStatus', () => {
  it('keeps TLS server certificate validation enabled', async () => {
    const req = Object.assign(new EventEmitter(), {
      end: vi.fn(() => {
        res.emit('data', 'ok');
        res.emit('end');
      }),
    });
    const res = new EventEmitter();
    const request = vi.spyOn(https, 'request').mockImplementation(((
      _options: unknown,
      callback: (r: EventEmitter) => void,
    ) => {
      callback(res);
      return req;
    }) as unknown as typeof https.request);

    await expect(fetchRefundStatus('abc 1')).resolves.toBe('ok');

    const options = request.mock.calls[0][0] as https.RequestOptions;
    expect(options.rejectUnauthorized).not.toBe(false);
    expect(options.path).toBe('/v1/refunds/abc%201');
    request.mockRestore();
  });
});
