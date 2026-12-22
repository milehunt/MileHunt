/**
 * Computes estimated monthly in-hand salary in INR from an annual LPA value,
 * matching the exact logic in design/milehunt_in.html.
 */
export function computeMonthlyInHand(lpa: number): string {
  const annual = lpa * 100000;
  let taxRate = 0.05;
  if (lpa > 12) taxRate = 0.12;
  if (lpa > 18) taxRate = 0.18;
  if (lpa > 24) taxRate = 0.22;
  const monthly = Math.round((annual * (1 - taxRate - 0.04)) / 12);
  return `₹${monthly.toLocaleString('en-IN')}`;
}
