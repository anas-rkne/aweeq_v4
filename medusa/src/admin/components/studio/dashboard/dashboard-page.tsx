import { ArrowPath } from "@medusajs/icons"
import {
  Button,
  Input,
  Label,
  Skeleton,
  Switch,
  Text,
  clx,
} from "@medusajs/ui"
import { useCallback, useMemo, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { studioFetch } from "../api"
import { useStudioQuery } from "../hooks/use-studio-query"
import { StudioPageHeader } from "../layout/studio-page-header"
import { StudioShell } from "../layout/studio-shell"
import {
  formatAED,
  formatDate,
  formatNumber,
  formatPercent,
  formatSignedPercent,
  formatTime,
} from "../lib/format"
import { QueryError } from "../ui/states"
import { DashboardAlerts } from "./dashboard-alerts"
import { DashboardBreakdowns } from "./dashboard-breakdowns"
import { DashboardCustomers } from "./dashboard-customers"
import { DashboardKpiCard, type KpiDelta } from "./dashboard-kpi-card"
import { DashboardOperations } from "./dashboard-operations"
import { DashboardPanel } from "./dashboard-panel"
import { DashboardRecentOrders } from "./dashboard-recent-orders"
import {
  analyticsQueryString,
  PERIOD_OPTIONS,
  resolveDashboardRange,
  type DashboardPeriod,
} from "./dashboard-range"
import {
  ChartSkeleton,
  KpiCardsSkeleton,
} from "./dashboard-skeletons"
import { DashboardTopProducts } from "./dashboard-top-products"
import type {
  BreakdownsResponse,
  CustomersResponse,
  KpiNumeric,
  KpiRate,
  OperationsResponse,
  OverviewResponse,
  RecentOrdersResponse,
  RefundsResponse,
  SeriesResponse,
  TopProductsResponse,
} from "./dashboard-types"
import { DonutChart } from "./charts/donut-chart"
import { SalesTrendChart } from "./charts/sales-trend-chart"

function numericDelta(
  kpi: KpiNumeric | undefined,
  compare: boolean
): KpiDelta | undefined {
  if (!compare || !kpi) return undefined
  if (kpi.change_percent === null) {
    return { label: "جديد", tone: "neutral" }
  }
  const value = kpi.change_percent
  return {
    label: formatSignedPercent(value),
    tone: value > 0 ? "positive" : value < 0 ? "negative" : "neutral",
  }
}

function rateDelta(
  kpi: KpiRate | undefined,
  compare: boolean
): KpiDelta | undefined {
  if (!compare || !kpi) return undefined
  const value = kpi.change_points
  if (value === null) {
    return { label: "—", tone: "neutral" }
  }
  const sign = value > 0 ? "+" : ""
  return {
    label: `${sign}${formatNumber(value)} نقطة`,
    tone: value > 0 ? "positive" : value < 0 ? "negative" : "neutral",
  }
}

export function DashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const range = useMemo(
    () => resolveDashboardRange(searchParams),
    [searchParams]
  )
  const [pressedRefresh, setPressedRefresh] = useState(false)

  const updateParams = useCallback(
    (
      changes: Record<string, string | null>,
      options?: { replace?: boolean }
    ) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous)
          for (const [key, value] of Object.entries(changes)) {
            if (value === null || value === "") next.delete(key)
            else next.set(key, value)
          }
          return next
        },
        { replace: options?.replace }
      )
    },
    [setSearchParams]
  )

  const selectPeriod = (period: DashboardPeriod) => {
    if (period === "custom") {
      updateParams({
        period: "custom",
        from: range.from,
        to: range.to,
      })
      return
    }
    updateParams({ period, from: null, to: null })
  }

  const baseQuery = analyticsQueryString(
    range.from,
    range.to,
    range.compare
  )

  const overviewQuery = useStudioQuery<OverviewResponse>(
    ["analytics", "overview", range.from, range.to, range.compare],
    (signal) =>
      studioFetch<OverviewResponse>(
        `/admin/threeweeq/analytics/overview?${baseQuery}`,
        { signal }
      ),
    { keepPreviousData: true }
  )

  const seriesQuery = useStudioQuery<SeriesResponse>(
    ["analytics", "series", range.from, range.to, range.compare],
    (signal) =>
      studioFetch<SeriesResponse>(
        `/admin/threeweeq/analytics/series?${baseQuery}`,
        { signal }
      ),
    { keepPreviousData: true }
  )

  const breakdownsQuery = useStudioQuery<BreakdownsResponse>(
    ["analytics", "breakdowns", range.from, range.to],
    (signal) =>
      studioFetch<BreakdownsResponse>(
        `/admin/threeweeq/analytics/breakdowns?${analyticsQueryString(
          range.from,
          range.to,
          range.compare
        )}`,
        { signal }
      ),
    { keepPreviousData: true }
  )

  const topProductsQuery = useStudioQuery<TopProductsResponse>(
    ["analytics", "top-products", range.from, range.to],
    (signal) =>
      studioFetch<TopProductsResponse>(
        `/admin/threeweeq/analytics/top-products?${analyticsQueryString(
          range.from,
          range.to,
          range.compare,
          { limit: 8 }
        )}`,
        { signal }
      ),
    { keepPreviousData: true }
  )

  const recentOrdersQuery = useStudioQuery<RecentOrdersResponse>(
    ["analytics", "recent-orders", range.from, range.to],
    (signal) =>
      studioFetch<RecentOrdersResponse>(
        `/admin/threeweeq/analytics/recent-orders?${analyticsQueryString(
          range.from,
          range.to,
          range.compare,
          { limit: 8 }
        )}`,
        { signal }
      ),
    { keepPreviousData: true }
  )

  const refundsQuery = useStudioQuery<RefundsResponse>(
    ["analytics", "refunds", range.from, range.to],
    (signal) =>
      studioFetch<RefundsResponse>(
        `/admin/threeweeq/analytics/refunds?${analyticsQueryString(
          range.from,
          range.to,
          range.compare,
          { limit: 5 }
        )}`,
        { signal }
      ),
    { keepPreviousData: true }
  )

  const customersQuery = useStudioQuery<CustomersResponse>(
    ["analytics", "customers", range.from, range.to],
    (signal) =>
      studioFetch<CustomersResponse>(
        `/admin/threeweeq/analytics/customers?${analyticsQueryString(
          range.from,
          range.to,
          range.compare,
          { limit: 5 }
        )}`,
        { signal }
      ),
    { keepPreviousData: true }
  )

  const operationsQuery = useStudioQuery<OperationsResponse>(
    ["analytics", "operations"],
    (signal) =>
      studioFetch<OperationsResponse>(
        "/admin/threeweeq/analytics/operations",
        { signal }
      ),
    { keepPreviousData: true }
  )

  const isFetching =
    overviewQuery.isFetching ||
    seriesQuery.isFetching ||
    breakdownsQuery.isFetching ||
    topProductsQuery.isFetching ||
    recentOrdersQuery.isFetching ||
    refundsQuery.isFetching ||
    customersQuery.isFetching ||
    operationsQuery.isFetching

  async function handleRefresh() {
    if (pressedRefresh) return
    setPressedRefresh(true)
    try {
      await Promise.all([
        overviewQuery.reload(),
        seriesQuery.reload(),
        breakdownsQuery.reload(),
        topProductsQuery.reload(),
        recentOrdersQuery.reload(),
        refundsQuery.reload(),
        customersQuery.reload(),
        operationsQuery.reload(),
      ])
    } finally {
      setPressedRefresh(false)
    }
  }

  const overview = overviewQuery.data
  const kpis = overview?.kpis
  const states = overview?.order_states
  const series = seriesQuery.data

  const orderStatusItems = states
    ? [
        {
          key: "paid",
          label: "مدفوع",
          value: states.paid,
          tone: "green" as const,
        },
        {
          key: "pending",
          label: "قيد الانتظار",
          value: states.pending,
          tone: "orange" as const,
        },
        {
          key: "canceled",
          label: "ملغى",
          value: states.canceled,
          tone: "red" as const,
        },
        {
          key: "refunded",
          label: "مرتجع",
          value: states.refunded,
          tone: "blue" as const,
        },
      ]
    : []

  return (
    <StudioShell>
      <StudioPageHeader
        title="نظرة عامة على المتجر"
        description="مؤشرات المبيعات والطلبات والعملاء وحالة الكتالوج."
      />

      <div className="flex flex-col gap-3 rounded-lg border border-ui-border-base bg-ui-bg-base p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div
            role="group"
            aria-label="الفترة الزمنية"
            className="flex items-center gap-1 overflow-x-auto rounded-md border border-ui-border-base bg-ui-bg-component p-1"
          >
            {PERIOD_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={range.period === option.value}
                onClick={() => selectPeriod(option.value)}
                className={clx(
                  "shrink-0 cursor-pointer rounded px-2.5 py-1.5 text-xs outline-none transition-colors focus-visible:shadow-borders-interactive-with-focus",
                  range.period === option.value
                    ? "bg-ui-bg-base font-medium text-ui-fg-base shadow-elevation-card-rest"
                    : "text-ui-fg-subtle hover:text-ui-fg-base"
                )}
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Switch
                id="dashboard-compare"
                checked={range.compare}
                onCheckedChange={(checked) =>
                  updateParams(
                    { compare: checked ? "1" : "0" },
                    { replace: true }
                  )
                }
                size="small"
              />
              <Label
                htmlFor="dashboard-compare"
                size="small"
                className="cursor-pointer text-ui-fg-base"
              >
                مقارنة بالفترة السابقة
              </Label>
            </div>
            <Button
              type="button"
              size="small"
              variant="secondary"
              onClick={() => void handleRefresh()}
              disabled={isFetching || pressedRefresh}
              aria-busy={isFetching || pressedRefresh || undefined}
              className="min-h-11 md:min-h-0"
            >
              <ArrowPath
                className={clx(isFetching && "animate-spin")}
                aria-hidden="true"
              />
              {isFetching ? "جارٍ التحديث…" : "تحديث"}
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3 border-t border-ui-border-base pt-3">
          {range.period === "custom" ? (
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex flex-col gap-1">
                <Label
                  htmlFor="dashboard-from"
                  size="xsmall"
                  className="text-ui-fg-subtle"
                >
                  من
                </Label>
                <Input
                  id="dashboard-from"
                  type="date"
                  dir="ltr"
                  className="studio-num w-36 text-start"
                  value={range.from}
                  onChange={(event) =>
                    updateParams(
                      {
                        period: "custom",
                        from: event.target.value || null,
                      },
                      { replace: true }
                    )
                  }
                />
              </div>
              <div className="flex flex-col gap-1">
                <Label
                  htmlFor="dashboard-to"
                  size="xsmall"
                  className="text-ui-fg-subtle"
                >
                  إلى
                </Label>
                <Input
                  id="dashboard-to"
                  type="date"
                  dir="ltr"
                  className="studio-num w-36 text-start"
                  value={range.to}
                  onChange={(event) =>
                    updateParams(
                      {
                        period: "custom",
                        to: event.target.value || null,
                      },
                      { replace: true }
                    )
                  }
                />
              </div>
            </div>
          ) : (
            <Text size="xsmall" className="studio-num text-ui-fg-subtle">
              الفترة: {formatDate(range.from)} — {formatDate(range.to)}
            </Text>
          )}

          <Text size="xsmall" className="studio-num text-ui-fg-subtle">
            آخر تحديث:{" "}
            {overview?.generated_at
              ? formatTime(overview.generated_at)
              : "—"}
          </Text>
        </div>
      </div>

      <DashboardAlerts alerts={overview?.alerts} />

      {!overview && overviewQuery.isLoading ? (
        <KpiCardsSkeleton />
      ) : !overview && overviewQuery.error ? (
        <QueryError
          error={overviewQuery.error}
          title="تعذّر تحميل مؤشرات المتجر"
          onRetry={() => void overviewQuery.reload()}
          className="rounded-lg border border-ui-border-base bg-ui-bg-base p-4"
        />
      ) : overview && kpis ? (
        <div className="space-y-4">
          {overviewQuery.error ? (
            <QueryError
              error={overviewQuery.error}
              title="تعذّر تحديث مؤشرات المتجر"
              onRetry={() => void overviewQuery.reload()}
            />
          ) : null}

          <div
            className={clx(
              "grid gap-4 transition-opacity sm:grid-cols-2 xl:grid-cols-3",
              overviewQuery.isFetching && "opacity-70"
            )}
            aria-busy={overviewQuery.isFetching || undefined}
          >
            <DashboardKpiCard
              title="صافي الإيرادات"
              value={formatAED(kpis.net_revenue.value)}
              delta={numericDelta(kpis.net_revenue, range.compare)}
              subtitle={`الإجمالي ${formatAED(
                kpis.gross_sales.value
              )} · المسترد ${formatAED(kpis.refunds_total.value)}`}
              sparkline={series?.current.map((point) => point.net_revenue)}
            />

            <DashboardKpiCard
              title="الطلبات المدفوعة"
              value={formatNumber(kpis.paid_orders.value)}
              delta={numericDelta(kpis.paid_orders, range.compare)}
              subtitle={
                states
                  ? `قيد الانتظار ${formatNumber(
                      states.pending
                    )} · ملغاة ${formatNumber(
                      states.canceled
                    )} · مرتجعة ${formatNumber(states.refunded)}`
                  : undefined
              }
              sparkline={series?.current.map((point) => point.paid_orders)}
            />

            <DashboardKpiCard
              title="متوسط قيمة الطلب"
              value={formatAED(kpis.aov.value)}
              delta={numericDelta(kpis.aov, range.compare)}
              subtitle="لكل طلب مدفوع · شامل الضريبة"
              sparkline={series?.current.map((point) => point.aov)}
            />

            <DashboardKpiCard
              title="العملاء الجدد"
              value={formatNumber(kpis.new_customers.value)}
              delta={numericDelta(kpis.new_customers, range.compare)}
              subtitle={`متكررون ${formatNumber(
                kpis.repeat_customers.value
              )} · نسبة التكرار ${formatPercent(
                kpis.repeat_rate.value
              )}`}
            />

            <DashboardKpiCard
              title="الوحدات المباعة"
              value={formatNumber(kpis.units_sold.value)}
              delta={numericDelta(kpis.units_sold, range.compare)}
              subtitle="إجمالي القطع في الطلبات المدفوعة"
            />

            <DashboardKpiCard
              title="معدل الاسترداد"
              value={formatPercent(kpis.refund_rate.value)}
              delta={rateDelta(kpis.refund_rate, range.compare)}
              subtitle={`المسترد ${formatAED(
                kpis.refunds_total.value
              )} · طلبات مستردة ${formatNumber(
                kpis.refunded_orders.value
              )}`}
            />
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-12">
        <DashboardPanel
          className="xl:col-span-8"
          title="أداء المبيعات والطلبات"
          description="الإيرادات والطلبات عبر الفترة المحددة، مع مقارنة بالفترة السابقة."
          ariaBusy={seriesQuery.isFetching}
          actions={
            <div className="flex flex-wrap items-center gap-3 text-xs text-ui-fg-subtle">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-0.5 w-4 rounded-full bg-ui-fg-interactive"
                  aria-hidden="true"
                />
                الإيراد
              </span>
              {range.compare ? (
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-block w-4 border-t border-dashed border-ui-fg-muted"
                    aria-hidden="true"
                  />
                  الفترة السابقة
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-2 rounded-sm bg-ui-tag-green-icon opacity-30"
                  aria-hidden="true"
                />
                الطلبات
              </span>
            </div>
          }
        >
          {!series && seriesQuery.isLoading ? (
            <ChartSkeleton />
          ) : !series && seriesQuery.error ? (
            <QueryError
              error={seriesQuery.error}
              title="تعذّر تحميل مخطط الأداء"
              onRetry={() => void seriesQuery.reload()}
            />
          ) : series ? (
            <div className="space-y-3">
              {seriesQuery.error ? (
                <QueryError
                  error={seriesQuery.error}
                  title="تعذّر تحديث مخطط الأداء"
                  onRetry={() => void seriesQuery.reload()}
                />
              ) : null}
              <div
                className={clx(
                  "transition-opacity",
                  seriesQuery.isFetching && "opacity-70"
                )}
              >
                <SalesTrendChart
                  current={series.current}
                  previous={series.previous}
                  compare={range.compare}
                  granularity={series.granularity}
                />
              </div>
            </div>
          ) : null}
        </DashboardPanel>

        <DashboardPanel
          className="xl:col-span-4"
          title="حالات الطلبات"
          description="توزيع الطلبات غير المسودة خلال الفترة المحددة."
          ariaBusy={overviewQuery.isFetching}
        >
          {!overview && overviewQuery.isLoading ? (
            <div className="flex h-[240px] items-center justify-center">
              <Skeleton className="h-40 w-40 rounded-full" />
            </div>
          ) : !overview && overviewQuery.error ? (
            <QueryError
              error={overviewQuery.error}
              title="تعذّر تحميل حالات الطلبات"
              onRetry={() => void overviewQuery.reload()}
            />
          ) : overview ? (
            <DonutChart
              items={orderStatusItems}
              totalLabel="إجمالي الطلبات"
              ariaLabel="توزيع حالات الطلبات"
            />
          ) : null}
        </DashboardPanel>
      </div>

      <DashboardBreakdowns
        breakdownsQuery={breakdownsQuery}
        refundsQuery={refundsQuery}
      />

      <div className="grid gap-4 xl:grid-cols-12">
        <div className="min-w-0 xl:col-span-8">
          <DashboardTopProducts query={topProductsQuery} />
        </div>
        <div className="min-w-0 xl:col-span-4">
          <DashboardCustomers query={customersQuery} />
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <div className="min-w-0 xl:col-span-8">
          <DashboardRecentOrders query={recentOrdersQuery} />
        </div>
        <div className="min-w-0 xl:col-span-4">
          <DashboardOperations query={operationsQuery} />
        </div>
      </div>
    </StudioShell>
  )
}
