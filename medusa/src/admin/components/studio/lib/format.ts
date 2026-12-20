const currencyFormatter = new Intl.NumberFormat("ar-AE", {
  style: "currency",
  currency: "AED",
  numberingSystem: "latn",
})

const numberFormatter = new Intl.NumberFormat("ar-AE", {
  numberingSystem: "latn",
})

const dateFormatter = new Intl.DateTimeFormat("ar-AE-u-ca-gregory-nu-latn", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "Asia/Dubai",
})

const dateTimeFormatter = new Intl.DateTimeFormat("ar-AE-u-ca-gregory-nu-latn", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Asia/Dubai",
})

function toDate(value: unknown): Date | null {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(String(value))
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatAED(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—"
  const amount = Number(value)
  if (!Number.isFinite(amount)) return "—"
  return currencyFormatter.format(amount)
}

export function formatNumber(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—"
  const amount = Number(value)
  if (!Number.isFinite(amount)) return "—"
  return numberFormatter.format(amount)
}

export function formatDate(value: string | number | Date | null | undefined): string {
  const date = toDate(value)
  return date ? dateFormatter.format(date) : "—"
}

export function formatDateTime(
  value: string | number | Date | null | undefined
): string {
  const date = toDate(value)
  return date ? dateTimeFormatter.format(date) : "—"
}

/** "1,250.50" from a price input value, without the currency suffix. */
export function formatAmountInput(value: string): string {
  if (!value.trim()) return ""
  const amount = Number(value)
  if (!Number.isFinite(amount)) return ""
  return numberFormatter.format(amount)
}

const percentFormatter = new Intl.NumberFormat("ar-AE", {
  numberingSystem: "latn",
  maximumFractionDigits: 1,
})

export function formatPercent(
  value: number | string | null | undefined,
  digits = 1
): string {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return "—"
  return `${new Intl.NumberFormat("ar-AE", {
    numberingSystem: "latn",
    maximumFractionDigits: digits,
  }).format(amount)}%`
}

export function formatSignedPercent(
  value: number | null | undefined
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—"
  }
  const sign = value > 0 ? "+" : ""
  return `${sign}${percentFormatter.format(value)}%`
}

const timeFormatter = new Intl.DateTimeFormat("ar-AE-u-ca-gregory-nu-latn", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Asia/Dubai",
})

export function formatTime(
  value: string | number | Date | null | undefined
): string {
  const date = toDate(value)
  return date ? timeFormatter.format(date) : "—"
}
