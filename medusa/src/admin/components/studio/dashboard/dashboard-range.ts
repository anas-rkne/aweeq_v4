const DAY_MS = 24 * 60 * 60 * 1000

export type DashboardPeriod =
  | "today"
  | "yesterday"
  | "7d"
  | "30d"
  | "month"
  | "last_month"
  | "custom"

export type DashboardRange = {
  period: DashboardPeriod
  from: string
  to: string
  compare: boolean
}

export const PERIOD_OPTIONS: Array<{
  value: DashboardPeriod
  label: string
}> = [
  { value: "today", label: "اليوم" },
  { value: "yesterday", label: "أمس" },
  { value: "7d", label: "7 أيام" },
  { value: "30d", label: "30 يوماً" },
  { value: "month", label: "هذا الشهر" },
  { value: "last_month", label: "الشهر الماضي" },
  { value: "custom", label: "مخصص" },
]

export function isValidDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  )
}

export function addDays(date: string, delta: number): string {
  const parsed = new Date(`${date}T00:00:00.000Z`)
  return new Date(parsed.getTime() + delta * DAY_MS)
    .toISOString()
    .slice(0, 10)
}

export function daysInclusive(from: string, to: string): number {
  const start = new Date(`${from}T00:00:00.000Z`).getTime()
  const end = new Date(`${to}T00:00:00.000Z`).getTime()
  return Math.round((end - start) / DAY_MS) + 1
}

export function dubaiToday(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dubai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date())
  const pick = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? ""
  return `${pick("year")}-${pick("month")}-${pick("day")}`
}

function periodDates(
  period: Exclude<DashboardPeriod, "custom">,
  today: string
): { from: string; to: string } {
  switch (period) {
    case "today":
      return { from: today, to: today }
    case "yesterday": {
      const yesterday = addDays(today, -1)
      return { from: yesterday, to: yesterday }
    }
    case "7d":
      return { from: addDays(today, -6), to: today }
    case "month":
      return { from: `${today.slice(0, 7)}-01`, to: today }
    case "last_month": {
      const firstThisMonth = `${today.slice(0, 7)}-01`
      const lastPrevMonth = addDays(firstThisMonth, -1)
      return {
        from: `${lastPrevMonth.slice(0, 7)}-01`,
        to: lastPrevMonth,
      }
    }
    case "30d":
    default:
      return { from: addDays(today, -29), to: today }
  }
}

function parsePeriod(value: string | null): DashboardPeriod {
  return PERIOD_OPTIONS.some((option) => option.value === value)
    ? (value as DashboardPeriod)
    : "30d"
}

export function resolveDashboardRange(
  searchParams: URLSearchParams
): DashboardRange {
  const period = parsePeriod(searchParams.get("period"))
  const compare = searchParams.get("compare") !== "0"
  const today = dubaiToday()

  if (period === "custom") {
    const rawFrom = (searchParams.get("from") ?? "").trim()
    const rawTo = (searchParams.get("to") ?? "").trim()
    if (
      isValidDateOnly(rawFrom) &&
      isValidDateOnly(rawTo) &&
      rawFrom <= rawTo
    ) {
      return { period, from: rawFrom, to: rawTo, compare }
    }
    const fallback = periodDates("30d", today)
    return { period, ...fallback, compare }
  }

  return { period, ...periodDates(period, today), compare }
}

export function analyticsQueryString(
  from: string,
  to: string,
  compare: boolean,
  extra?: Record<string, string | number | undefined>
): string {
  const params = new URLSearchParams({
    from,
    to,
    compare: compare ? "1" : "0",
  })
  if (extra) {
    for (const [key, value] of Object.entries(extra)) {
      if (value !== undefined && value !== "") {
        params.set(key, String(value))
      }
    }
  }
  return params.toString()
}


