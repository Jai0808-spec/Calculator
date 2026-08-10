const inrCurrency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const inrCurrencyPrecise = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

export function formatINR(amount: number, precise = false): string {
  return precise ? inrCurrencyPrecise.format(amount) : inrCurrency.format(amount);
}

export function formatPct(decimal: number, digits = 2): string {
  return `${(decimal * 100).toFixed(digits)}%`;
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function toDateInputValue(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function fromDateInputValue(value: string): Date {
  return new Date(`${value}T00:00:00Z`);
}
