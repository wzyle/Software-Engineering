const numberFormat = new Intl.NumberFormat("vi-VN");

/** 3800000 -> "3.800.000" */
export function formatNumber(n: number): string {
  return numberFormat.format(n);
}

/** 3800000 -> "3.800.000đ" */
export function formatVnd(n: number): string {
  return `${formatNumber(n)}đ`;
}

/** 3800000 -> "3,8 tr" */
export function formatMillion(n: number): string {
  return `${String(n / 1e6).replace(".", ",")} tr`;
}

/** 1.234 -> "1,2 km" */
export function formatKm(km: number): string {
  return `${String(Math.round(km * 10) / 10).replace(".", ",")} km`;
}

/** 0 -> "Miễn phí", otherwise "100.000đ" plus an optional unit. */
export function formatFee(n: number | null, unit = ""): string {
  if (n === null) return "Chưa rõ";
  return n === 0 ? "Miễn phí" : `${formatVnd(n)}${unit}`;
}

/** Strips non-digits and parses, returns null for an empty result. */
export function parseDigits(value: string): number | null {
  const digits = value.replace(/\D/g, "");
  return digits ? Number(digits) : null;
}
