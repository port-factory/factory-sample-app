import { getPaymentsResource } from './paymentsClient';

export function fetchPaymentStatus(paymentId: string): Promise<string> {
  return getPaymentsResource(`/v1/payments/${encodeURIComponent(paymentId)}`);
}
