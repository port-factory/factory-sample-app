import { getPaymentsResource } from './paymentsClient';

export function fetchRefundStatus(refundId: string): Promise<string> {
  return getPaymentsResource(`/v1/refunds/${encodeURIComponent(refundId)}`);
}
