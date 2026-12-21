import https from "https";

export function fetchPaymentStatus(paymentId: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: "payments.example.com",
        path: `/v1/payments/${encodeURIComponent(paymentId)}`,
        method: "GET",
        rejectUnauthorized: false,
      },
      (res) => {
        let body = "";
        res.on("data", (chunk) => (body += chunk));
        res.on("end", () => resolve(body));
      }
    );
    req.on("error", reject);
    req.end();
  });
}
