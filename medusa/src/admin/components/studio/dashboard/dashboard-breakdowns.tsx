import { useState } from "react"
import { clx, Text } from "@medusajs/ui"
import type { StudioQueryResult } from "../hooks/use-studio-query"
import {
  formatAED,
  formatDate,
  formatNumber,
  formatPercent,
} from "../lib/format"
import { TechnicalValue } from "../ui/technical-value"
import { EmptyState, QueryError } from "../ui/states"
import { ChartEmpty } from "./charts/chart-empty"
import {
  HorizontalBars,
  type HorizontalBarItem,
} from "./charts/horizontal-bars"
import { DashboardPanel } from "./dashboard-panel"
import { ChartSkeleton, ListSkeleton } from "./dashboard-skeletons"
import type {
  BreakdownItem,
  BreakdownsResponse,
  RefundsResponse,
} from "./dashboard-types"

type CategoryKey = "by_product_type" | "by_civilization" | "by_collection"

const CATEGORY_TABS: Array<{ key: CategoryKey; label: string }> = [
  { key: "by_product_type", label: "نوع المنتج" },
  { key: "by_civilization", label: "الحضارة" },
  { key: "by_collection", label: "المجموعة" },
]

function aggregateOther(
  items: BreakdownItem[],
  limit = 6
): BreakdownItem[] {
  if (items.length <= limit) return items
  const head = items.slice(0, limit)
  const rest = items.slice(limit)
  const gross = rest.reduce((sum, item) => sum + item.gross_sales, 0)
  const share = rest.reduce((sum, item) => sum + item.share_percent, 0)
  return [
    ...head,
    {
      key: "other",
      label: "أخرى",
      gross_sales: Math.round(gross * 100) / 100,
      share_percent: Math.round(share * 100) / 100,
    },
  ]
}

function toBars(items: BreakdownItem[]): HorizontalBarItem[] {
  return items.map((item) => ({
    key: item.key,
    label: item.label,
    value: item.gross_sales,
    secondary: `${formatAED(item.gross_sales)} · ${formatPercent(
      item.share_percent
    )}`,
  }))
}

export function DashboardBreakdowns({
  breakdownsQuery,
  refundsQuery,
}: {
  breakdownsQuery: StudioQueryResult<BreakdownsResponse>
  refundsQuery: StudioQueryResult<RefundsResponse>
}) {
  const [category, setCategory] = useState<CategoryKey>("by_product_type")

  const breakdowns = breakdownsQuery.data
  const refunds = refundsQuery.data
  const categoryItems = breakdowns
    ? aggregateOther(breakdowns[category] ?? [])
    : []

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <DashboardPanel
        title="المبيعات حسب الإمارة"
        description="توزيع إجمالي الطلبات المدفوعة حسب إمارة التوصيل."
        ariaBusy={breakdownsQuery.isFetching}
      >
        {!breakdowns && breakdownsQuery.isLoading ? (
          <ChartSkeleton />
        ) : !breakdowns && breakdownsQuery.error ? (
          <QueryError
            error={breakdownsQuery.error}
            title="تعذّر تحميل توزيع الإمارات"
            onRetry={() => void breakdownsQuery.reload()}
          />
        ) : breakdowns ? (
          <div className="space-y-3">
            {breakdownsQuery.error ? (
              <QueryError
                error={breakdownsQuery.error}
                title="تعذّر تحديث التوزيع"
                onRetry={() => void breakdownsQuery.reload()}
              />
            ) : null}
            <HorizontalBars
              items={toBars(breakdowns.by_emirate.slice(0, 7))}
              tone="blue"
              ariaLabel="المبيعات حسب الإمارة"
            />
          </div>
        ) : null}
      </DashboardPanel>

      <DashboardPanel
        title="المبيعات حسب التصنيف"
        description="من قيمة بنود الطلبات المدفوعة قبل الشحن."
        ariaBusy={breakdownsQuery.isFetching}
        actions={
          <div
            role="tablist"
            aria-label="تصنيف المبيعات"
            className="flex flex-wrap items-center gap-1 rounded-md border border-ui-border-base bg-ui-bg-component p-1"
          >
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={category === tab.key}
                onClick={() => setCategory(tab.key)}
                className={clx(
                  "cursor-pointer rounded px-2.5 py-1.5 text-xs outline-none transition-colors focus-visible:shadow-borders-interactive-with-focus",
                  category === tab.key
                    ? "bg-ui-bg-base font-medium text-ui-fg-base shadow-elevation-card-rest"
                    : "text-ui-fg-subtle hover:text-ui-fg-base"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        }
      >
        {!breakdowns && breakdownsQuery.isLoading ? (
          <ChartSkeleton />
        ) : !breakdowns && breakdownsQuery.error ? (
          <QueryError
            error={breakdownsQuery.error}
            title="تعذّر تحميل التصنيفات"
            onRetry={() => void breakdownsQuery.reload()}
          />
        ) : breakdowns ? (
          <div className="space-y-3">
            {categoryItems.length === 0 ? (
              <ChartEmpty message="لا توجد مبيعات مصنفة في هذه الفترة." />
            ) : (
              <HorizontalBars
                items={toBars(categoryItems)}
                tone="orange"
                ariaLabel="المبيعات حسب التصنيف"
              />
            )}
          </div>
        ) : null}
      </DashboardPanel>

      <DashboardPanel
        title="الاستردادات"
        description="الاستردادات المسجلة خلال الفترة."
        ariaBusy={refundsQuery.isFetching}
      >
        {!refunds && refundsQuery.isLoading ? (
          <div className="space-y-4">
            <ChartSkeleton className="h-[86px]" />
            <ListSkeleton rows={3} />
          </div>
        ) : !refunds && refundsQuery.error ? (
          <QueryError
            error={refundsQuery.error}
            title="تعذّر تحميل الاستردادات"
            onRetry={() => void refundsQuery.reload()}
          />
        ) : refunds ? (
          <div className="space-y-4">
            {refundsQuery.error ? (
              <QueryError
                error={refundsQuery.error}
                title="تعذّر تحديث الاستردادات"
                onRetry={() => void refundsQuery.reload()}
              />
            ) : null}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Text size="xsmall" className="text-ui-fg-muted">
                  إجمالي المسترد
                </Text>
                <div className="studio-num mt-0.5 text-base font-medium text-ui-fg-base">
                  <bdi>{formatAED(refunds.total_amount)}</bdi>
                </div>
              </div>
              <div>
                <Text size="xsmall" className="text-ui-fg-muted">
                  معدل الاسترداد
                </Text>
                <div className="studio-num mt-0.5 text-base font-medium text-ui-fg-base">
                  {formatPercent(refunds.refund_rate)}
                </div>
              </div>
              <div>
                <Text size="xsmall" className="text-ui-fg-muted">
                  عدد الاستردادات
                </Text>
                <div className="studio-num mt-0.5 text-base font-medium text-ui-fg-base">
                  {formatNumber(refunds.refund_count)}
                </div>
              </div>
              <div>
                <Text size="xsmall" className="text-ui-fg-muted">
                  طلبات مستردة
                </Text>
                <div className="studio-num mt-0.5 text-base font-medium text-ui-fg-base">
                  {formatNumber(refunds.refunded_orders_count)}
                </div>
              </div>
            </div>

            {refunds.items.length === 0 ? (
              <EmptyState
                title="لا توجد استردادات"
                message="لم تُسجّل استردادات في هذه الفترة."
                className="py-2"
              />
            ) : (
              <ul className="divide-y divide-ui-border-base border-t border-ui-border-base">
                {refunds.items.slice(0, 5).map((item) => (
                  <li
                    key={item.refund_id}
                    className="flex items-center justify-between gap-3 py-2"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-xs text-ui-fg-base">
                        {item.display_id != null ? (
                          <TechnicalValue className="text-ui-fg-base">
                            #{item.display_id}
                          </TechnicalValue>
                        ) : (
                          "طلب"
                        )}
                      </div>
                      <Text size="xsmall" className="text-ui-fg-muted">
                        {formatDate(item.created_at)}
                        {item.reason ? ` · ${item.reason}` : ""}
                      </Text>
                    </div>
                    <span className="studio-num shrink-0 text-xs text-ui-fg-base">
                      <bdi>{formatAED(item.amount)}</bdi>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </DashboardPanel>
    </div>
  )
}
