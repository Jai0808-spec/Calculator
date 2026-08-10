/**
 * CAGR = (Final / Initial)^(365 / days) - 1
 * Only meaningful for a single initial outlay and single final value with
 * no interim external cash flows — use XIRR when there are any.
 */
export function cagr(initialValue: number, finalValue: number, days: number): number {
  if (initialValue <= 0 || days <= 0) return 0;
  return Math.pow(finalValue / initialValue, 365 / days) - 1;
}
