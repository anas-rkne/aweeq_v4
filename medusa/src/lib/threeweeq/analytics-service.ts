import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import {
  LOW_STOCK_THRESHOLD,
  getVariantStockMap,
  listLowStockItems,
} from "./inventory"

type AnyRow = Record<string, any>

const TIMEZONE = "Asia/Dubai"
const MAX_RANGE_DAYS = 366
const DEFAULT_RANGE_DAYS = 30
const DAY_MS = 24 * 60 * 60 * 1000

const EXCLUDED_ORDER_STATUS = "canceled"

function invalid(message: string): never {
  throw new MedusaError(MedusaError.Types.INVALID_DATA, message)
}

function round(value: number, digits = 2): number {
  if (!Number.isFinite(value)) return 0
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

function toNumber(value: unknown): number {
  const parsed = Number(value ?? 0)
  return Number.isFinite(parsed) ? parsed : 0
}

function toPositionalPlaceholders(sql: string, bindings: unknown[]) {
  if (!bindings.length) {
    return { sql, bindings }
  }
  const positionalBindings: unknown[] = []
  const positionalSql = sql.replace(/\$(\d+)/g, (_match, rawIndex: string) => {
    positionalBindings.push(bindings[Number(rawIndex) - 1] ?? null)
    return "?"
  })
  return { sql: positionalSql, bindings: positionalBindings }
}

async function rawRows(
  executor: any,
  sql: string,
  bindings: unknown[] = []
): Promise<AnyRow[]> {
  const positional = toPositionalPlaceholders(sql, bindings)
  const result = await executor.raw(positional.sql, positional.bindings as any)
  return (result?.rows ?? []) as AnyRow[]
}

/* ============================ dates & ranges ============================ */

function isValidDateOnly(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  )
}

function parseDateOnly(value: unknown, field: string): string {
  if (typeof value !== "string" || !isValidDateOnly(value.trim())) {
    invalid(`${field} must be a valid date in YYYY-MM-DD format`)
  }
  return value.trim()
}

function dateToUtc(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`)
}

function utcToDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function addDays(date: string, delta: number): string {
  const parsed = dateToUtc(date)
  return utcToDate(new Date(parsed.getTime() + delta * DAY_MS))
}

function diffDaysInclusive(from: string, to: string): number {
  return (
    Math.round(
      (dateToUtc(to).getTime() - dateToUtc(from).getTime()) / DAY_MS
    ) + 1
  )
}

function dubaiToday(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date())
  const pick = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? ""
  return `${pick("year")}-${pick("month")}-${pick("day")}`
}

function dubaiMidnightIso(date: string): string {
  // The UAE has no daylight-saving transitions; +04:00 is exact for Dubai.
  return `${date}T00:00:00.000+04:00`
}

export type AnalyticsRange = {
  from: string
  to: string
  fromIso: string
  toIso: string
  days: number
  prevFrom: string
  prevTo: string
  prevFromIso: string
  prevToIso: string
}

function parseRange(query: Record<string, unknown>): AnalyticsRange {
  const rawFrom =
    typeof query.from === "string" ? query.from.trim() : ""
  const rawTo = typeof query.to === "string" ? query.to.trim() : ""

  let from: string
  let to: string

  if (!rawFrom && !rawTo) {
    to = dubaiToday()
    from = addDays(to, -(DEFAULT_RANGE_DAYS - 1))
  } else {
    if (!rawFrom || !rawTo) {
      invalid("from and to must be provided together")
    }
    from = parseDateOnly(rawFrom, "from")
    to = parseDateOnly(rawTo, "to")
    if (from > to) {
      invalid("from must be on or before to")
    }
  }

  const days = diffDaysInclusive(from, to)
  if (days > MAX_RANGE_DAYS) {
    invalid(`date range cannot exceed ${MAX_RANGE_DAYS} days`)
  }

  const prevTo = addDays(from, -1)
  const prevFrom = addDays(prevTo, -(days - 1))

  return {
    from,
    to,
    fromIso: dubaiMidnightIso(from),
    toIso: dubaiMidnightIso(addDays(to, 1)),
    days,
    prevFrom,
    prevTo,
    prevFromIso: dubaiMidnightIso(prevFrom),
    prevToIso: dubaiMidnightIso(addDays(prevTo, 1)),
  }
}

function parseCompare(value: unknown): boolean {
  if (value === undefined || value === null || value === "") return true
  const text = String(value).trim().toLowerCase()
  return !(text === "0" || text === "false" || text === "no")
}

function parseLimit(
  value: unknown,
  fallback: number,
  max = 20
): number {
  if (value === undefined || value === null || value === "") {
    return fallback
  }
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > max) {
    invalid(`limit must be an integer between 1 and ${max}`)
  }
  return parsed
}

type Granularity = "hour" | "day" | "week" | "month"

function parseGranularity(
  value: unknown,
  days: number
): Granularity {
  if (
    value === "hour" ||
    value === "day" ||
    value === "week" ||
    value === "month"
  ) {
    return value
  }
  if (value !== undefined && value !== null && value !== "" && value !== "auto") {
    invalid("granularity must be one of: auto, hour, day, week, month")
  }
  if (days <= 2) return "hour"
  if (days <= 90) return "day"
  if (days <= 240) return "week"
  return "month"
}

function startOfWeek(date: string): string {
  const parsed = dateToUtc(date)
  const day = parsed.getUTCDay() // 0 = Sunday ... 6 = Saturday
  const offset = (day + 6) % 7 // Monday = 0
  return utcToDate(new Date(parsed.getTime() - offset * DAY_MS))
}

function buildBuckets(
  from: string,
  to: string,
  granularity: Granularity
): string[] {
  const buckets: string[] = []

  if (granularity === "month") {
    let [year, month] = from.split("-").map(Number)
    const [endYear, endMonth] = to.split("-").map(Number)
    while (year < endYear || (year === endYear && month <= endMonth)) {
      buckets.push(`${year}-${String(month).padStart(2, "0")}`)
      month += 1
      if (month > 12) {
        month = 1
        year += 1
      }
    }
    return buckets
  }

  if (granularity === "week") {
    let cursor = startOfWeek(from)
    const end = startOfWeek(to)
    while (cursor <= end) {
      buckets.push(cursor)
      cursor = addDays(cursor, 7)
    }
    return buckets
  }

  if (granularity === "hour") {
    let day = from
    while (day <= to) {
      for (let hour = 0; hour < 24; hour += 1) {
        buckets.push(`${day}T${String(hour).padStart(2, "0")}:00:00`)
      }
      day = addDays(day, 1)
    }
    return buckets
  }

  let day = from
  while (day <= to) {
    buckets.push(day)
    day = addDays(day, 1)
  }
  return buckets
}

function sqlBucket(granularity: Granularity, column: string): string {
  const local = `(${column} AT TIME ZONE '${TIMEZONE}')`
  switch (granularity) {
    case "hour":
      return `to_char(date_trunc('hour', ${local}), 'YYYY-MM-DD"T"HH24:00:00')`
    case "week":
      return `to_char(date_trunc('week', ${local}), 'YYYY-MM-DD')`
    case "month":
      return `to_char(date_trunc('month', ${local}), 'YYYY-MM')`
    default:
      return `to_char(date_trunc('day', ${local}), 'YYYY-MM-DD')`
  }
}

/* ============================ SQL building blocks ============================ */

/**
 * Order totals live in `order_summary.totals` (JSONB) in Medusa v2. There can
 * be more than one summary row per order/version, so always pick the latest
 * active one.
 */
const SUMMARY_LATEST_CTE = `
order_summary_latest AS (
  SELECT DISTINCT ON (os.order_id)
    os.order_id,
    os.totals
  FROM order_summary os
  WHERE os.deleted_at IS NULL
  ORDER BY os.order_id, os.version DESC, os.created_at DESC
)`

/** Orders that have at least one captured, non-deleted payment. */
const PAID_ORDER_IDS_CTE = `
paid_order_ids AS (
  SELECT DISTINCT opc.order_id AS order_id
  FROM order_payment_collection opc
  JOIN payment p
    ON p.payment_collection_id = opc.payment_collection_id
   AND p.deleted_at IS NULL
  WHERE opc.deleted_at IS NULL
    AND p.captured_at IS NOT NULL
  UNION
  SELECT DISTINCT p.order_id AS order_id
  FROM payment p
  WHERE p.deleted_at IS NULL
    AND p.captured_at IS NOT NULL
    AND p.order_id IS NOT NULL
)`

const CUSTOMER_KEY_SQL = `COALESCE(
  NULLIF(o.customer_id, ''),
  CASE
    WHEN NULLIF(TRIM(o.email), '') IS NOT NULL
      THEN 'email:' || lower(TRIM(o.email))
    ELSE 'order:' || o.id
  END
)`

const PAID_ORDERS_CTE = `
order_summary_latest AS (
  SELECT DISTINCT ON (os.order_id)
    os.order_id,
    os.totals
  FROM order_summary os
  WHERE os.deleted_at IS NULL
  ORDER BY os.order_id, os.version DESC, os.created_at DESC
),
paid_order_ids AS (
  SELECT DISTINCT opc.order_id AS order_id
  FROM order_payment_collection opc
  JOIN payment p
    ON p.payment_collection_id = opc.payment_collection_id
   AND p.deleted_at IS NULL
  WHERE opc.deleted_at IS NULL
    AND p.captured_at IS NOT NULL
  UNION
  SELECT DISTINCT p.order_id AS order_id
  FROM payment p
  WHERE p.deleted_at IS NULL
    AND p.captured_at IS NOT NULL
    AND p.order_id IS NOT NULL
),
paid_orders AS (
  SELECT
    o.id,
    o.display_id,
    o.customer_id,
    o.email,
    o.created_at,
    o.version,
    o.status,
    o.canceled_at,
    o.shipping_address_id,
    ${CUSTOMER_KEY_SQL} AS customer_key,
    COALESCE((osl.totals->>'current_order_total')::numeric, 0) AS total
  FROM "order" o
  JOIN paid_order_ids poi ON poi.order_id = o.id
  LEFT JOIN order_summary_latest osl ON osl.order_id = o.id
  WHERE o.deleted_at IS NULL
    AND o.is_draft_order = false
    AND o.currency_code = 'aed'
    AND o.canceled_at IS NULL
    AND o.status <> '${EXCLUDED_ORDER_STATUS}'
)`

const REFUND_ROWS_CTE = `
refund_rows AS (
  SELECT DISTINCT ON (r.id)
    r.id,
    r.amount::numeric AS amount,
    r.created_at,
    r.status,
    r.note,
    r.refund_reason_id,
    opc.order_id
  FROM refund r
  JOIN payment p ON p.id = r.payment_id AND p.deleted_at IS NULL
  JOIN order_payment_collection opc
    ON opc.payment_collection_id = p.payment_collection_id
   AND opc.deleted_at IS NULL
  WHERE r.deleted_at IS NULL
    AND r.status <> 'failed'
  ORDER BY r.id, r.created_at DESC
)`

function isPaidOrderCondition(alias: string) {
  return `EXISTS (
    SELECT 1
    FROM order_payment_collection opc
    JOIN payment p
      ON p.payment_collection_id = opc.payment_collection_id
     AND p.deleted_at IS NULL
    WHERE opc.order_id = ${alias}.id
      AND opc.deleted_at IS NULL
      AND p.captured_at IS NOT NULL
  ) OR EXISTS (
    SELECT 1
    FROM payment p
    WHERE p.order_id = ${alias}.id
      AND p.deleted_at IS NULL
      AND p.captured_at IS NOT NULL
  )`
}

const EMIRATE_LABELS: Record<string, string> = {
  dubai: "دبي",
  "abu dhabi": "أبوظبي",
  sharjah: "الشارقة",
  ajman: "عجمان",
  "umm al quwain": "أم القيوين",
  "ras al khaimah": "رأس الخيمة",
  fujairah: "الفجيرة",
}

function emirateMeta(raw: unknown): { key: string; label: string } {
  const text = String(raw ?? "").trim()
  if (!text) return { key: "غير محدد", label: "غير محدد" }
  const mapped = EMIRATE_LABELS[text.toLowerCase()]
  const label = mapped ?? text
  return { key: label, label }
}

/* ============================ KPIs ============================ */

type RawKpis = {
  gross_sales: number
  refunds_total: number
  net_revenue: number
  paid_orders: number
  aov: number
  units_sold: number
  new_customers: number
  repeat_customers: number
  repeat_rate: number
  refund_rate: number
  refunded_orders: number
}

const EMPTY_KPIS: RawKpis = {
  gross_sales: 0,
  refunds_total: 0,
  net_revenue: 0,
  paid_orders: 0,
  aov: 0,
  units_sold: 0,
  new_customers: 0,
  repeat_customers: 0,
  repeat_rate: 0,
  refund_rate: 0,
  refunded_orders: 0,
}

function kpiNumeric(value: number, previous: number, compare: boolean) {
  const changePercent =
    compare && previous !== 0
      ? round(((value - previous) / previous) * 100, 2)
      : null
  return {
    value: round(value, 2),
    previous: round(previous, 2),
    change_percent: changePercent,
  }
}

function kpiRate(value: number, previous: number, compare: boolean) {
  return {
    value: round(value, 2),
    previous: round(previous, 2),
    change_points: compare ? round(value - previous, 2) : null,
  }
}

function buildComparisons(
  current: RawKpis,
  previous: RawKpis,
  compare: boolean
) {
  return {
    gross_sales: kpiNumeric(
      current.gross_sales,
      previous.gross_sales,
      compare
    ),
    refunds_total: kpiNumeric(
      current.refunds_total,
      previous.refunds_total,
      compare
    ),
    net_revenue: kpiNumeric(
      current.net_revenue,
      previous.net_revenue,
      compare
    ),
    paid_orders: kpiNumeric(
      current.paid_orders,
      previous.paid_orders,
      compare
    ),
    aov: kpiNumeric(current.aov, previous.aov, compare),
    units_sold: kpiNumeric(
      current.units_sold,
      previous.units_sold,
      compare
    ),
    new_customers: kpiNumeric(
      current.new_customers,
      previous.new_customers,
      compare
    ),
    repeat_customers: kpiNumeric(
      current.repeat_customers,
      previous.repeat_customers,
      compare
    ),
    repeat_rate: kpiRate(
      current.repeat_rate,
      previous.repeat_rate,
      compare
    ),
    refund_rate: kpiRate(
      current.refund_rate,
      previous.refund_rate,
      compare
    ),
    refunded_orders: kpiNumeric(
      current.refunded_orders,
      previous.refunded_orders,
      compare
    ),
  }
}

/* ============================ service ============================ */

export class CatalogAnalyticsService {
  constructor(private readonly container: MedusaContainer) {}

  private get db(): any {
    return this.container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  }

  private get query(): any {
    return this.container.resolve(ContainerRegistrationKeys.QUERY)
  }

  private async orderMetrics(
    fromIso: string,
    toIso: string
  ): Promise<{
    gross_sales: number
    paid_orders: number
    refunds_total: number
    refunded_orders: number
    units_sold: number
  }> {
    const sql = `
      WITH ${PAID_ORDERS_CTE},
      ${REFUND_ROWS_CTE},
      period_paid AS (
        SELECT * FROM paid_orders
        WHERE created_at >= $1 AND created_at < $2
      ),
      period_refunds AS (
        SELECT * FROM refund_rows
        WHERE created_at >= $1 AND created_at < $2
      )
      SELECT
        COALESCE((SELECT SUM(total) FROM period_paid), 0) AS gross_sales,
        (SELECT COUNT(*) FROM period_paid) AS paid_orders,
        COALESCE((SELECT SUM(amount) FROM period_refunds), 0) AS refunds_total,
        (SELECT COUNT(DISTINCT order_id) FROM period_refunds) AS refunded_orders,
        COALESCE((
          SELECT SUM(oi.quantity)
          FROM period_paid pp
          JOIN order_item oi
            ON oi.order_id = pp.id
           AND oi.version = pp.version
           AND oi.deleted_at IS NULL
          JOIN order_line_item oli
            ON oli.id = oi.item_id
           AND oli.deleted_at IS NULL
        ), 0) AS units_sold
    `
    const rows = await rawRows(this.db, sql, [fromIso, toIso])
    const row = rows[0] ?? {}
    return {
      gross_sales: toNumber(row.gross_sales),
      paid_orders: toNumber(row.paid_orders),
      refunds_total: toNumber(row.refunds_total),
      refunded_orders: toNumber(row.refunded_orders),
      units_sold: toNumber(row.units_sold),
    }
  }

  private async customerMetrics(
    fromIso: string,
    toIso: string
  ): Promise<{
    new_customers: number
    repeat_customers: number
    repeat_rate: number
  }> {
    const sql = `
      WITH ${PAID_ORDERS_CTE},
      period_paid AS (
        SELECT customer_key FROM paid_orders
        WHERE created_at >= $1 AND created_at < $2
      ),
      first_orders AS (
        SELECT customer_key, MIN(created_at) AS first_at
        FROM paid_orders
        GROUP BY customer_key
      ),
      period_customers AS (
        SELECT customer_key, COUNT(*) AS orders_count
        FROM period_paid
        GROUP BY customer_key
      )
      SELECT
        COUNT(*) FILTER (
          WHERE fo.first_at >= $1 AND fo.first_at < $2
        ) AS new_customers,
        COUNT(*) FILTER (WHERE pc.orders_count >= 2) AS repeat_customers,
        COUNT(*) AS total_customers
      FROM period_customers pc
      JOIN first_orders fo ON fo.customer_key = pc.customer_key
    `
    const rows = await rawRows(this.db, sql, [fromIso, toIso])
    const row = rows[0] ?? {}
    const newCustomers = toNumber(row.new_customers)
    const repeatCustomers = toNumber(row.repeat_customers)
    const totalCustomers = toNumber(row.total_customers)
    return {
      new_customers: newCustomers,
      repeat_customers: repeatCustomers,
      repeat_rate:
        totalCustomers > 0
          ? (repeatCustomers / totalCustomers) * 100
          : 0,
    }
  }

  private async fetchKpis(
    fromIso: string,
    toIso: string
  ): Promise<RawKpis> {
    const [orders, customers] = await Promise.all([
      this.orderMetrics(fromIso, toIso),
      this.customerMetrics(fromIso, toIso),
    ])
    const netRevenue = orders.gross_sales - orders.refunds_total
    return {
      gross_sales: orders.gross_sales,
      refunds_total: orders.refunds_total,
      net_revenue: netRevenue,
      paid_orders: orders.paid_orders,
      aov:
        orders.paid_orders > 0
          ? orders.gross_sales / orders.paid_orders
          : 0,
      units_sold: orders.units_sold,
      refunded_orders: orders.refunded_orders,
      refund_rate:
        orders.gross_sales > 0
          ? (orders.refunds_total / orders.gross_sales) * 100
          : 0,
      new_customers: customers.new_customers,
      repeat_customers: customers.repeat_customers,
      repeat_rate: customers.repeat_rate,
    }
  }

  private async fetchOrderStates(range: AnalyticsRange) {
    const sql = `
      WITH ${PAID_ORDER_IDS_CTE},
      ${REFUND_ROWS_CTE},
      orders_in_range AS (
        SELECT
          o.id,
          (o.canceled_at IS NOT NULL OR o.status = '${EXCLUDED_ORDER_STATUS}') AS canceled,
          (poi.order_id IS NOT NULL) AS has_capture,
          EXISTS (
            SELECT 1 FROM refund_rows rr
            WHERE rr.order_id = o.id
              AND rr.created_at >= $1 AND rr.created_at < $2
          ) AS has_refund
        FROM "order" o
        LEFT JOIN paid_order_ids poi ON poi.order_id = o.id
        WHERE o.deleted_at IS NULL
          AND o.is_draft_order = false
          AND o.currency_code = 'aed'
          AND o.created_at >= $1 AND o.created_at < $2
      )
      SELECT
        COUNT(*) FILTER (WHERE has_capture AND has_refund) AS refunded,
        COUNT(*) FILTER (WHERE canceled AND NOT (has_capture AND has_refund)) AS canceled,
        COUNT(*) FILTER (WHERE has_capture AND NOT has_refund AND NOT canceled) AS paid,
        COUNT(*) FILTER (WHERE NOT has_capture AND NOT canceled) AS pending,
        COUNT(*) AS total
      FROM orders_in_range
    `
    const rows = await rawRows(this.db, sql, [range.fromIso, range.toIso])
    const row = rows[0] ?? {}
    return {
      paid: toNumber(row.paid),
      pending: toNumber(row.pending),
      canceled: toNumber(row.canceled),
      refunded: toNumber(row.refunded),
      total: toNumber(row.total),
    }
  }

  async overview(query: Record<string, unknown>) {
    const range = parseRange(query)
    const compare = parseCompare(query.compare)

    const [current, previous, orderStates, alerts] = await Promise.all([
      this.fetchKpis(range.fromIso, range.toIso),
      compare
        ? this.fetchKpis(range.prevFromIso, range.prevToIso)
        : Promise.resolve(EMPTY_KPIS),
      this.fetchOrderStates(range),
      this.getAlertsSummary(),
    ])

    return {
      range: {
        from: range.from,
        to: range.to,
        timezone: TIMEZONE,
        days: range.days,
      },
      compare_range: compare
        ? { from: range.prevFrom, to: range.prevTo }
        : null,
      currency: "aed",
      generated_at: new Date().toISOString(),
      kpis: buildComparisons(current, previous, compare),
      order_states: orderStates,
      alerts,
    }
  }

  private async fetchSeriesRows(
    fromIso: string,
    toIso: string,
    granularity: Granularity
  ) {
    const paidBucket = sqlBucket(granularity, "created_at")
    const refundBucket = sqlBucket(granularity, "created_at")

    const paidSql = `
      WITH ${PAID_ORDERS_CTE}
      SELECT
        ${paidBucket} AS bucket,
        COALESCE(SUM(total), 0) AS gross_sales,
        COUNT(*) AS paid_orders
      FROM paid_orders
      WHERE created_at >= $1 AND created_at < $2
      GROUP BY 1
    `
    const refundSql = `
      WITH ${REFUND_ROWS_CTE}
      SELECT
        ${refundBucket} AS bucket,
        COALESCE(SUM(amount), 0) AS refunds_total
      FROM refund_rows
      WHERE created_at >= $1 AND created_at < $2
      GROUP BY 1
    `

    const [paidRows, refundRows] = await Promise.all([
      rawRows(this.db, paidSql, [fromIso, toIso]),
      rawRows(this.db, refundSql, [fromIso, toIso]),
    ])

    const map = new Map<
      string,
      { gross_sales: number; paid_orders: number; refunds_total: number }
    >()

    for (const row of paidRows) {
      const bucket = String(row.bucket ?? "")
      if (!bucket) continue
      const entry = map.get(bucket) ?? {
        gross_sales: 0,
        paid_orders: 0,
        refunds_total: 0,
      }
      entry.gross_sales += toNumber(row.gross_sales)
      entry.paid_orders += toNumber(row.paid_orders)
      map.set(bucket, entry)
    }

    for (const row of refundRows) {
      const bucket = String(row.bucket ?? "")
      if (!bucket) continue
      const entry = map.get(bucket) ?? {
        gross_sales: 0,
        paid_orders: 0,
        refunds_total: 0,
      }
      entry.refunds_total += toNumber(row.refunds_total)
      map.set(bucket, entry)
    }

    return map
  }

  private buildSeriesPoints(
    buckets: string[],
    rows: Map<
      string,
      { gross_sales: number; paid_orders: number; refunds_total: number }
    >
  ) {
    return buckets.map((bucket) => {
      const entry = rows.get(bucket) ?? {
        gross_sales: 0,
        paid_orders: 0,
        refunds_total: 0,
      }
      return {
        bucket,
        gross_sales: round(entry.gross_sales, 2),
        net_revenue: round(
          entry.gross_sales - entry.refunds_total,
          2
        ),
        paid_orders: entry.paid_orders,
        aov:
          entry.paid_orders > 0
            ? round(entry.gross_sales / entry.paid_orders, 2)
            : 0,
      }
    })
  }

  async series(query: Record<string, unknown>) {
    const range = parseRange(query)
    const compare = parseCompare(query.compare)
    const granularity = parseGranularity(query.granularity, range.days)

    const currentBuckets = buildBuckets(
      range.from,
      range.to,
      granularity
    )
    const previousBuckets = buildBuckets(
      range.prevFrom,
      range.prevTo,
      granularity
    )

    const [currentRows, previousRows] = await Promise.all([
      this.fetchSeriesRows(
        range.fromIso,
        range.toIso,
        granularity
      ),
      compare
        ? this.fetchSeriesRows(
            range.prevFromIso,
            range.prevToIso,
            granularity
          )
        : Promise.resolve(
            new Map<
              string,
              {
                gross_sales: number
                paid_orders: number
                refunds_total: number
              }
            >()
          ),
    ])

    const current = this.buildSeriesPoints(
      currentBuckets,
      currentRows
    )
    const previous = compare
      ? currentBuckets.map((_bucket, index) => {
          const prevBucket = previousBuckets[index]
          const entry =
            (prevBucket ? previousRows.get(prevBucket) : undefined) ?? {
              gross_sales: 0,
              paid_orders: 0,
              refunds_total: 0,
            }
          return {
            bucket: prevBucket ?? "",
            gross_sales: round(entry.gross_sales, 2),
            net_revenue: round(
              entry.gross_sales - entry.refunds_total,
              2
            ),
            paid_orders: entry.paid_orders,
            aov:
              entry.paid_orders > 0
                ? round(entry.gross_sales / entry.paid_orders, 2)
                : 0,
          }
        })
      : []

    return { granularity, current, previous }
  }

  private async emirateBreakdown(range: AnalyticsRange) {
    const sql = `
      WITH ${PAID_ORDERS_CTE}
      SELECT
        oa.province AS province,
        COALESCE(SUM(po.total), 0) AS gross_sales,
        COUNT(*) AS paid_orders
      FROM paid_orders po
      LEFT JOIN order_address oa ON oa.id = po.shipping_address_id
      WHERE po.created_at >= $1 AND po.created_at < $2
      GROUP BY oa.province
    `
    const rows = await rawRows(this.db, sql, [
      range.fromIso,
      range.toIso,
    ])

    const merged = new Map<
      string,
      { gross_sales: number; paid_orders: number }
    >()
    for (const row of rows) {
      const meta = emirateMeta(row.province)
      const entry = merged.get(meta.key) ?? {
        gross_sales: 0,
        paid_orders: 0,
      }
      entry.gross_sales += toNumber(row.gross_sales)
      entry.paid_orders += toNumber(row.paid_orders)
      merged.set(meta.key, entry)
    }

    const total = [...merged.values()].reduce(
      (sum, entry) => sum + entry.gross_sales,
      0
    )

    return [...merged.entries()]
      .map(([key, entry]) => ({
        key,
        label: key,
        gross_sales: round(entry.gross_sales, 2),
        paid_orders: entry.paid_orders,
        share_percent:
          total > 0 ? round((entry.gross_sales / total) * 100, 2) : 0,
      }))
      .sort((a, b) => b.gross_sales - a.gross_sales)
  }

  private async categoryBreakdown(
    range: AnalyticsRange,
    joins: string,
    keyExpr: string,
    labelExpr: string
  ) {
    const sql = `
      WITH ${PAID_ORDERS_CTE}
      SELECT
        ${keyExpr} AS key,
        ${labelExpr} AS label,
        COALESCE(SUM(COALESCE(oi.unit_price, oli.unit_price) * oi.quantity), 0) AS gross_sales,
        COALESCE(SUM(oi.quantity), 0) AS units_sold
      FROM paid_orders po
      JOIN order_item oi
        ON oi.order_id = po.id
       AND oi.version = po.version
       AND oi.deleted_at IS NULL
      JOIN order_line_item oli
        ON oli.id = oi.item_id
       AND oli.deleted_at IS NULL
      LEFT JOIN catalog.product_profile pp
        ON pp.product_id = oli.product_id
       AND pp.deleted_at IS NULL
      ${joins}
      WHERE po.created_at >= $1 AND po.created_at < $2
      GROUP BY 1, 2
    `
    const rows = await rawRows(this.db, sql, [
      range.fromIso,
      range.toIso,
    ])
    const total = rows.reduce(
      (sum, row) => sum + toNumber(row.gross_sales),
      0
    )
    return rows
      .map((row) => ({
        key: String(row.key || "uncategorized"),
        label: String(row.label || "غير مصنف"),
        gross_sales: round(toNumber(row.gross_sales), 2),
        units_sold: toNumber(row.units_sold),
        share_percent:
          total > 0
            ? round((toNumber(row.gross_sales) / total) * 100, 2)
            : 0,
      }))
      .sort((a, b) => b.gross_sales - a.gross_sales)
  }

  async breakdowns(query: Record<string, unknown>) {
    const range = parseRange(query)

    const [
      byEmirate,
      byProductType,
      byCivilization,
      byCollection,
    ] = await Promise.all([
      this.emirateBreakdown(range),
      this.categoryBreakdown(
        range,
        `LEFT JOIN catalog.product_type pt ON pt.id = pp.product_type_id`,
        `COALESCE(pt.id, 'uncategorized')`,
        `COALESCE(NULLIF(pt.name_ar, ''), NULLIF(pt.name_en, ''), NULLIF(pt.code, ''), 'غير مصنف')`
      ),
      this.categoryBreakdown(
        range,
        `LEFT JOIN catalog.civilization c ON c.id = pp.civilization_id
         LEFT JOIN catalog.civilization_translation ct_ar
           ON ct_ar.civilization_id = c.id AND ct_ar.locale = 'ar'
         LEFT JOIN catalog.civilization_translation ct_en
           ON ct_en.civilization_id = c.id AND ct_en.locale = 'en'`,
        `COALESCE(c.id, 'uncategorized')`,
        `COALESCE(NULLIF(ct_ar.name, ''), NULLIF(ct_en.name, ''), NULLIF(c.code, ''), 'غير مصنف')`
      ),
      this.categoryBreakdown(
        range,
        `LEFT JOIN catalog.collection_profile cp
           ON cp.id = pp.collection_id AND cp.deleted_at IS NULL
         LEFT JOIN catalog.collection_translation col_ar
           ON col_ar.collection_id = cp.id AND col_ar.locale = 'ar'
         LEFT JOIN catalog.collection_translation col_en
           ON col_en.collection_id = cp.id AND col_en.locale = 'en'`,
        `COALESCE(cp.id, 'uncategorized')`,
        `COALESCE(NULLIF(col_ar.title, ''), NULLIF(col_en.title, ''), NULLIF(cp.handle, ''), 'غير مصنف')`
      ),
    ])

    return {
      by_emirate: byEmirate,
      by_product_type: byProductType,
      by_civilization: byCivilization,
      by_collection: byCollection,
    }
  }

  private async resolveStockStatuses(
    productIds: string[]
  ): Promise<Map<string, string>> {
    const result = new Map<string, string>()
    if (!productIds.length) return result

    try {
      const { data } = await this.query.graph({
        entity: "product",
        fields: ["id", "variants.id"],
        filters: { id: productIds },
      })

      const productByVariant = new Map<string, string>()
      const variantsByProduct = new Map<string, string[]>()
      for (const product of data ?? []) {
        const productId = String(product.id)
        variantsByProduct.set(productId, [])
        for (const variant of product.variants ?? []) {
          const variantId = String(variant.id)
          productByVariant.set(variantId, productId)
          variantsByProduct.get(productId)?.push(variantId)
        }
      }

      const stock = await getVariantStockMap(this.container, [
        ...productByVariant.keys(),
      ])

      for (const [productId, variantIds] of variantsByProduct) {
        let managed = 0
        let available = 0
        for (const variantId of variantIds) {
          const entry = stock.get(variantId)
          if (entry?.managed) {
            managed += 1
            available += entry.available
          }
        }
        if (managed === 0) {
          result.set(productId, "untracked")
        } else if (available <= 0) {
          result.set(productId, "out")
        } else if (available <= 2) {
          result.set(productId, "last")
        } else if (available <= LOW_STOCK_THRESHOLD) {
          result.set(productId, "low")
        } else {
          result.set(productId, "ok")
        }
      }
    } catch {
      // Stock is a secondary decoration on the top-products table.
    }

    for (const id of productIds) {
      if (!result.has(id)) result.set(id, "unknown")
    }
    return result
  }

  async topProducts(query: Record<string, unknown>) {
    const range = parseRange(query)
    const limit = parseLimit(query.limit, 8)

    const sql = `
      WITH ${PAID_ORDERS_CTE},
      product_sales AS (
        SELECT
          oli.product_id,
          MAX(COALESCE(NULLIF(pta.title, ''), NULLIF(oli.product_title, ''), oli.title)) AS title_ar,
          MAX(COALESCE(NULLIF(pte.title, ''), NULLIF(oli.product_title, ''), oli.title)) AS title_en,
          MAX(COALESCE(NULLIF(pt.name_ar, ''), NULLIF(pt.name_en, ''), NULLIF(pt.code, ''), 'غير مصنف')) AS product_type,
          MAX(COALESCE(NULLIF(c_ar.name, ''), NULLIF(c_en.name, ''), NULLIF(c.code, ''), 'غير مصنف')) AS civilization,
          MAX(oli.thumbnail) AS thumbnail,
          COALESCE(SUM(oi.quantity), 0) AS units_sold,
          COALESCE(SUM(COALESCE(oi.unit_price, oli.unit_price) * oi.quantity), 0) AS gross_sales
        FROM paid_orders po
        JOIN order_item oi
          ON oi.order_id = po.id
         AND oi.version = po.version
         AND oi.deleted_at IS NULL
        JOIN order_line_item oli
          ON oli.id = oi.item_id
         AND oli.deleted_at IS NULL
        LEFT JOIN catalog.product_profile pp
          ON pp.product_id = oli.product_id AND pp.deleted_at IS NULL
        LEFT JOIN catalog.product_translation pta
          ON pta.product_id = oli.product_id AND pta.locale = 'ar'
        LEFT JOIN catalog.product_translation pte
          ON pte.product_id = oli.product_id AND pte.locale = 'en'
        LEFT JOIN catalog.product_type pt ON pt.id = pp.product_type_id
        LEFT JOIN catalog.civilization c ON c.id = pp.civilization_id
        LEFT JOIN catalog.civilization_translation c_ar
          ON c_ar.civilization_id = c.id AND c_ar.locale = 'ar'
        LEFT JOIN catalog.civilization_translation c_en
          ON c_en.civilization_id = c.id AND c_en.locale = 'en'
        WHERE po.created_at >= $1 AND po.created_at < $2
          AND oli.product_id IS NOT NULL
        GROUP BY oli.product_id
      )
      SELECT
        product_id,
        title_ar,
        title_en,
        product_type,
        civilization,
        thumbnail,
        units_sold,
        gross_sales,
        ROUND((gross_sales / NULLIF(SUM(gross_sales) OVER (), 0) * 100)::numeric, 2) AS share_percent
      FROM product_sales
      ORDER BY units_sold DESC, gross_sales DESC
      LIMIT $3
    `
    const rows = await rawRows(this.db, sql, [
      range.fromIso,
      range.toIso,
      limit,
    ])
    const productIds = rows
      .map((row) => String(row.product_id ?? ""))
      .filter(Boolean)
    const stockStatuses = await this.resolveStockStatuses(productIds)

    return {
      items: rows.map((row) => ({
        product_id: String(row.product_id),
        title_ar: row.title_ar ?? null,
        title_en: row.title_en ?? null,
        product_type: row.product_type ?? "غير مصنف",
        civilization: row.civilization ?? "غير مصنف",
        thumbnail: row.thumbnail ?? null,
        units_sold: toNumber(row.units_sold),
        gross_sales: round(toNumber(row.gross_sales), 2),
        share_percent: round(toNumber(row.share_percent), 2),
        stock_status:
          stockStatuses.get(String(row.product_id)) ?? "unknown",
      })),
    }
  }

  async recentOrders(query: Record<string, unknown>) {
    const range = parseRange(query)
    const limit = parseLimit(query.limit, 8)

    const sql = `
      WITH ${SUMMARY_LATEST_CTE},
      ${PAID_ORDER_IDS_CTE},
      ${REFUND_ROWS_CTE}
      SELECT
        o.id,
        o.display_id,
        o.created_at,
        NULLIF(TRIM(CONCAT_WS(' ', oa.first_name, oa.last_name)), '') AS customer_name,
        oa.province AS emirate,
        oa.city AS area,
        COALESCE((osl.totals->>'current_order_total')::numeric, 0) AS total,
        o.currency_code,
        (o.canceled_at IS NOT NULL OR o.status = '${EXCLUDED_ORDER_STATUS}') AS canceled,
        CASE
          WHEN poi.order_id IS NOT NULL AND EXISTS (
            SELECT 1 FROM refund_rows rr WHERE rr.order_id = o.id
          ) THEN 'refunded'
          WHEN o.canceled_at IS NOT NULL OR o.status = '${EXCLUDED_ORDER_STATUS}' THEN 'canceled'
          WHEN poi.order_id IS NOT NULL THEN 'paid'
          ELSE 'pending'
        END AS payment_status,
        CASE
          WHEN EXISTS (
            SELECT 1
            FROM order_fulfillment ofl
            JOIN fulfillment f
              ON f.id = ofl.fulfillment_id AND f.deleted_at IS NULL
            WHERE ofl.order_id = o.id
              AND ofl.deleted_at IS NULL
              AND f.shipped_at IS NOT NULL
          ) THEN 'shipped'
          WHEN EXISTS (
            SELECT 1
            FROM order_fulfillment ofl
            JOIN fulfillment f
              ON f.id = ofl.fulfillment_id AND f.deleted_at IS NULL
            WHERE ofl.order_id = o.id
              AND ofl.deleted_at IS NULL
          ) THEN 'fulfilled'
          ELSE 'unfulfilled'
        END AS fulfillment_status
      FROM "order" o
      LEFT JOIN order_summary_latest osl ON osl.order_id = o.id
      LEFT JOIN paid_order_ids poi ON poi.order_id = o.id
      LEFT JOIN order_address oa ON oa.id = o.shipping_address_id
      WHERE o.deleted_at IS NULL
        AND o.is_draft_order = false
        AND o.currency_code = 'aed'
        AND o.created_at >= $1 AND o.created_at < $2
      ORDER BY o.created_at DESC
      LIMIT $3
    `
    const rows = await rawRows(this.db, sql, [
      range.fromIso,
      range.toIso,
      limit,
    ])

    return {
      items: rows.map((row) => ({
        id: String(row.id),
        display_id: toNumber(row.display_id),
        created_at: row.created_at,
        customer_name: row.customer_name ?? null,
        emirate: row.emirate ?? null,
        area: row.area ?? null,
        total: round(toNumber(row.total), 2),
        currency_code: row.currency_code ?? "aed",
        payment_status: String(row.payment_status ?? "pending"),
        fulfillment_status: String(
          row.fulfillment_status ?? "unfulfilled"
        ),
        canceled: Boolean(row.canceled),
      })),
    }
  }

  private async grossSalesForRange(range: AnalyticsRange) {
    const sql = `
      WITH ${PAID_ORDERS_CTE}
      SELECT COALESCE(SUM(total), 0) AS gross_sales
      FROM paid_orders
      WHERE created_at >= $1 AND created_at < $2
    `
    const rows = await rawRows(this.db, sql, [
      range.fromIso,
      range.toIso,
    ])
    return toNumber(rows[0]?.gross_sales)
  }

  async refunds(query: Record<string, unknown>) {
    const range = parseRange(query)
    const limit = parseLimit(query.limit, 5)

    const aggregateSql = `
      WITH ${REFUND_ROWS_CTE}
      SELECT
        COALESCE(SUM(amount), 0) AS total_amount,
        COUNT(*) AS refund_count,
        COUNT(DISTINCT order_id) AS refunded_orders_count
      FROM refund_rows
      WHERE created_at >= $1 AND created_at < $2
    `
    const listSql = `
      WITH ${REFUND_ROWS_CTE}
      SELECT
        rr.id AS refund_id,
        rr.order_id,
        o.display_id,
        rr.amount,
        rr.created_at,
        rr.status,
        rr.note,
        rreason.label AS reason
      FROM refund_rows rr
      LEFT JOIN "order" o ON o.id = rr.order_id
      LEFT JOIN refund_reason rreason ON rreason.id = rr.refund_reason_id
      WHERE rr.created_at >= $1 AND rr.created_at < $2
      ORDER BY rr.created_at DESC
      LIMIT $3
    `

    const [aggregateRows, listRows, grossSales] = await Promise.all([
      rawRows(this.db, aggregateSql, [
        range.fromIso,
        range.toIso,
      ]),
      rawRows(this.db, listSql, [
        range.fromIso,
        range.toIso,
        limit,
      ]),
      this.grossSalesForRange(range),
    ])

    const aggregate = aggregateRows[0] ?? {}
    const totalAmount = toNumber(aggregate.total_amount)
    return {
      total_amount: round(totalAmount, 2),
      refund_count: toNumber(aggregate.refund_count),
      refunded_orders_count: toNumber(
        aggregate.refunded_orders_count
      ),
      refund_rate:
        grossSales > 0 ? round((totalAmount / grossSales) * 100, 2) : 0,
      items: listRows.map((row) => ({
        refund_id: String(row.refund_id),
        order_id: row.order_id ? String(row.order_id) : null,
        display_id: row.display_id != null ? toNumber(row.display_id) : null,
        amount: round(toNumber(row.amount), 2),
        created_at: row.created_at,
        status: String(row.status ?? "succeeded"),
        reason: row.reason ?? null,
        note: row.note ?? null,
      })),
    }
  }

  async customers(query: Record<string, unknown>) {
    const range = parseRange(query)
    const limit = parseLimit(query.limit, 5)

    const summarySql = `
      WITH ${PAID_ORDERS_CTE},
      period_paid AS (
        SELECT customer_key FROM paid_orders
        WHERE created_at >= $1 AND created_at < $2
      ),
      first_orders AS (
        SELECT customer_key, MIN(created_at) AS first_at
        FROM paid_orders
        GROUP BY customer_key
      ),
      period_customers AS (
        SELECT customer_key, COUNT(*) AS orders_count
        FROM period_paid
        GROUP BY customer_key
      )
      SELECT
        COUNT(*) FILTER (WHERE fo.first_at >= $1 AND fo.first_at < $2) AS new_customers,
        COUNT(*) FILTER (WHERE pc.orders_count >= 2) AS returning_customers,
        COUNT(*) AS total_customers
      FROM period_customers pc
      JOIN first_orders fo ON fo.customer_key = pc.customer_key
    `
    const listSql = `
      WITH ${PAID_ORDERS_CTE},
      period_paid AS (
        SELECT * FROM paid_orders
        WHERE created_at >= $1 AND created_at < $2
      ),
      period_customers AS (
        SELECT
          customer_key,
          MAX(customer_id) AS customer_id,
          MAX(email) AS email,
          COUNT(*) AS orders_count,
          SUM(total) AS total_spent,
          MAX(created_at) AS last_order_at
        FROM period_paid
        GROUP BY customer_key
      )
      SELECT
        pc.customer_key,
        pc.customer_id,
        COALESCE(
          NULLIF(TRIM(CONCAT_WS(' ', c.first_name, c.last_name)), ''),
          NULLIF(TRIM(pc.email), '')
        ) AS name,
        COALESCE(NULLIF(TRIM(pc.email), ''), NULLIF(TRIM(c.email), '')) AS email,
        pc.orders_count,
        pc.total_spent,
        pc.last_order_at
      FROM period_customers pc
      LEFT JOIN customer c
        ON c.id = pc.customer_id AND c.deleted_at IS NULL
      ORDER BY pc.total_spent DESC, pc.orders_count DESC
      LIMIT $3
    `

    const [summaryRows, listRows] = await Promise.all([
      rawRows(this.db, summarySql, [
        range.fromIso,
        range.toIso,
      ]),
      rawRows(this.db, listSql, [
        range.fromIso,
        range.toIso,
        limit,
      ]),
    ])

    const summary = summaryRows[0] ?? {}
    const newCustomers = toNumber(summary.new_customers)
    const returningCustomers = toNumber(summary.returning_customers)
    const totalCustomers = toNumber(summary.total_customers)

    return {
      new_customers: newCustomers,
      returning_customers: returningCustomers,
      repeat_rate:
        totalCustomers > 0
          ? round((returningCustomers / totalCustomers) * 100, 2)
          : 0,
      items: listRows.map((row) => ({
        customer_id: row.customer_id ? String(row.customer_id) : null,
        name: row.name ?? null,
        email: row.email ?? null,
        orders_count: toNumber(row.orders_count),
        total_spent: round(toNumber(row.total_spent), 2),
        last_order_at: row.last_order_at,
      })),
    }
  }

  /* ============================ operations ============================ */

  private async lowStockSummary() {
    const items = await listLowStockItems(
      this.container,
      LOW_STOCK_THRESHOLD
    )
    const out = items.filter((item) => item.available <= 0).length
    const last = items.filter(
      (item) => item.available > 0 && item.available <= 2
    ).length
    const low = items.filter((item) => item.available > 2).length
    return {
      threshold: LOW_STOCK_THRESHOLD,
      out,
      last,
      low,
      total: items.length,
    }
  }

  private async topexCounts() {
    const sql = `
      WITH ${PAID_ORDERS_CTE}
      SELECT
        COUNT(*) FILTER (
          WHERE NOT EXISTS (
            SELECT 1 FROM order_fulfillment ofl
            JOIN fulfillment f
              ON f.id = ofl.fulfillment_id AND f.deleted_at IS NULL
            WHERE ofl.order_id = paid_orders.id AND ofl.deleted_at IS NULL
          )
        ) AS ready,
        COUNT(*) FILTER (
          WHERE EXISTS (
            SELECT 1 FROM order_fulfillment ofl
            JOIN fulfillment f
              ON f.id = ofl.fulfillment_id AND f.deleted_at IS NULL
            WHERE ofl.order_id = paid_orders.id AND ofl.deleted_at IS NULL
          )
        ) AS shipped
      FROM paid_orders
    `
    const rows = await rawRows(this.db, sql)
    const row = rows[0] ?? {}
    return {
      ready: toNumber(row.ready),
      shipped: toNumber(row.shipped),
    }
  }

  private async stuckPaymentsCount(): Promise<number> {
    try {
      const cartExpr = `payload->'data'->'object'->'metadata'->>'cart_id'`
      const sql = `
        WITH paid_carts AS (
          SELECT DISTINCT ${cartExpr} AS cart_id
          FROM ops.webhook_event
          WHERE provider = 'stripe'
            AND event_type = 'checkout.session.completed'
            AND payload->'data'->'object'->>'payment_status' = 'paid'
            AND ${cartExpr} IS NOT NULL
            AND (
              status IN ('processed', 'failed')
              OR (
                status IN ('processing', 'received')
                AND received_at < now() - interval '10 minutes'
              )
            )
            AND received_at < now() - interval '24 hours'
            AND received_at > now() - interval '48 hours'
        )
        SELECT COUNT(*) AS count
        FROM paid_carts pc
        WHERE NOT EXISTS (
          SELECT 1 FROM order_cart oc
          WHERE oc.cart_id = pc.cart_id AND oc.deleted_at IS NULL
        )
      `
      const rows = await rawRows(this.db, sql)
      return toNumber(rows[0]?.count)
    } catch {
      return 0
    }
  }

  private async getAlertsSummary() {
    const [lowStock, topex, stuckCount] = await Promise.all([
      this.lowStockSummary(),
      this.topexCounts(),
      this.stuckPaymentsCount(),
    ])
    return {
      low_stock: lowStock,
      topex,
      stuck_payments: { count: stuckCount },
    }
  }

  private async catalogSummary() {
    const sql = `
      SELECT
        COUNT(*) FILTER (WHERE p.status = 'draft') AS draft,
        COUNT(*) FILTER (WHERE p.status = 'active') AS active,
        COUNT(*) FILTER (WHERE p.status = 'archived') AS archived,
        COUNT(*) FILTER (
          WHERE p.hero_media_id IS NULL
            AND NOT EXISTS (
              SELECT 1 FROM catalog.product_media pm
              WHERE pm.product_id = p.product_id AND pm.role = 'hero'
            )
        ) AS missing_cover,
        COUNT(*) FILTER (
          WHERE ta.title IS NULL OR TRIM(ta.title) = ''
        ) AS missing_title_ar,
        COUNT(*) FILTER (
          WHERE te.title IS NULL OR TRIM(te.title) = ''
        ) AS missing_title_en
      FROM catalog.product_profile p
      LEFT JOIN catalog.product_translation ta
        ON ta.product_id = p.product_id AND ta.locale = 'ar'
      LEFT JOIN catalog.product_translation te
        ON te.product_id = p.product_id AND te.locale = 'en'
      WHERE p.deleted_at IS NULL
    `
    const rows = await rawRows(this.db, sql)
    const row = rows[0] ?? {}
    return {
      draft: toNumber(row.draft),
      active: toNumber(row.active),
      archived: toNumber(row.archived),
      missing_cover: toNumber(row.missing_cover),
      missing_title_ar: toNumber(row.missing_title_ar),
      missing_title_en: toNumber(row.missing_title_en),
    }
  }

  private async serialsSummary() {
    const [statusRows, variantRows] = await Promise.all([
      rawRows(
        this.db,
        `SELECT status, COUNT(*) AS count
         FROM catalog.serial_unit
         GROUP BY status`
      ),
      rawRows(
        this.db,
        `SELECT COUNT(*) AS count
         FROM catalog.variant_profile
         WHERE deleted_at IS NULL AND is_serialized = true`
      ),
    ])

    let allocated = 0
    let reserved = 0
    let sold = 0
    for (const row of statusRows) {
      const count = toNumber(row.count)
      if (row.status === "allocated") allocated = count
      else if (row.status === "reserved") reserved = count
      else if (row.status === "sold") sold = count
    }
    return {
      serialized_variants: toNumber(variantRows[0]?.count),
      allocated,
      reserved,
      sold,
      total: allocated + reserved + sold,
    }
  }

  async operations() {
    const [catalog, lowStock, serials, topex, stuckCount] =
      await Promise.all([
        this.catalogSummary(),
        this.lowStockSummary(),
        this.serialsSummary(),
        this.topexCounts(),
        this.stuckPaymentsCount(),
      ])

    return {
      catalog,
      low_stock: lowStock,
      serials,
      topex,
      stuck_payments: { count: stuckCount },
    }
  }
}
