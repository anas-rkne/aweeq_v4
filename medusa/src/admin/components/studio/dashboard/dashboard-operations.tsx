import { Text, clx } from "@medusajs/ui"
import type { ReactNode } from "react"
import { Link } from "react-router-dom"
import type { StudioQueryResult } from "../hooks/use-studio-query"
import { formatNumber } from "../lib/format"
import { EmptyState, QueryError } from "../ui/states"
import { DashboardPanel } from "./dashboard-panel"
import { ListSkeleton } from "./dashboard-skeletons"
import type { OperationsResponse } from "./dashboard-types"

function StatRow({
  label,
  value,
  tone = "default",
  href,
}: {
  label: string
  value: ReactNode
  tone?: "default" | "warning" | "danger" | "success"
  href?: string
}) {
  const valueClass = {
    default: "text-ui-fg-base",
    warning: "text-ui-tag-orange-text",
    danger: "text-ui-tag-red-text",
    success: "text-ui-tag-green-text",
  }[tone]

  const content = (
    <div className="flex items-center justify-between gap-2 py-1.5 text-xs">
      <span className="text-ui-fg-subtle">{label}</span>
      <span className={clx("studio-num font-medium", valueClass)}>
        {value}
      </span>
    </div>
  )

  return href ? (
    <Link
      to={href}
      className="block rounded-sm outline-none hover:bg-ui-bg-subtle focus-visible:shadow-borders-interactive-with-focus"
    >
      {content}
    </Link>
  ) : (
    content
  )
}

export function DashboardOperations({
  query,
}: {
  query: StudioQueryResult<OperationsResponse>
}) {
  const data = query.data

  return (
    <DashboardPanel
      title="تشغيل الكتالوج"
      description="حالة حالية لا تتغير بتغيير الفترة."
      ariaBusy={query.isFetching}
    >
      {!data && query.isLoading ? (
        <ListSkeleton rows={6} />
      ) : !data && query.error ? (
        <QueryError
          error={query.error}
          title="تعذّر تحميل حالة التشغيل"
          onRetry={() => void query.reload()}
        />
      ) : data ? (
        <div className="space-y-5">
          {query.error ? (
            <QueryError
              error={query.error}
              title="تعذّر تحديث حالة التشغيل"
              onRetry={() => void query.reload()}
            />
          ) : null}

          <div className="space-y-1">
            <Text size="xsmall" weight="plus" className="text-ui-fg-base">
              المنتجات
            </Text>
            <div className="divide-y divide-ui-border-base">
              <StatRow
                label="منشور / مسودة / مؤرشف"
                value={`${formatNumber(data.catalog.active)} / ${formatNumber(
                  data.catalog.draft
                )} / ${formatNumber(data.catalog.archived)}`}
                href="/catalog/products"
              />
              <StatRow
                label="بلا صورة غلاف"
                value={formatNumber(data.catalog.missing_cover)}
                tone={data.catalog.missing_cover > 0 ? "warning" : "default"}
                href="/catalog/products"
              />
              <StatRow
                label="بلا عنوان عربي / إنجليزي"
                value={`${formatNumber(
                  data.catalog.missing_title_ar
                )} / ${formatNumber(data.catalog.missing_title_en)}`}
                tone={
                  data.catalog.missing_title_ar +
                    data.catalog.missing_title_en >
                  0
                    ? "warning"
                    : "default"
                }
                href="/catalog/products"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Text size="xsmall" weight="plus" className="text-ui-fg-base">
              المخزون
            </Text>
            <div className="divide-y divide-ui-border-base">
              <StatRow
                label="نفدت الكمية"
                value={formatNumber(data.low_stock.out)}
                tone={data.low_stock.out > 0 ? "danger" : "default"}
                href="/catalog/products"
              />
              <StatRow
                label="آخر قطعة"
                value={formatNumber(data.low_stock.last)}
                tone={data.low_stock.last > 0 ? "warning" : "default"}
                href="/catalog/products"
              />
              <StatRow
                label="مخزون منخفض"
                value={formatNumber(data.low_stock.low)}
                tone={data.low_stock.low > 0 ? "warning" : "default"}
                href="/catalog/products"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Text size="xsmall" weight="plus" className="text-ui-fg-base">
              الأرقام التسلسلية
            </Text>
            {data.serials.total === 0 ? (
              <EmptyState
                title="لا توجد أرقام مولّدة"
                message="فعّل الترقيم التسلسلي من محرر المنتج لبدء التوليد."
                className="py-2"
              />
            ) : (
              <div className="divide-y divide-ui-border-base">
                <StatRow
                  label="متاحة / محجوزة / مباعة"
                  value={`${formatNumber(
                    data.serials.allocated
                  )} / ${formatNumber(data.serials.reserved)} / ${formatNumber(
                    data.serials.sold
                  )}`}
                />
                <StatRow
                  label="متغيرات مرقّمة"
                  value={formatNumber(data.serials.serialized_variants)}
                />
              </div>
            )}
          </div>

          <div className="space-y-1">
            <Text size="xsmall" weight="plus" className="text-ui-fg-base">
              توبكس
            </Text>
            <div className="divide-y divide-ui-border-base">
              <StatRow
                label="جاهز للتسليم"
                value={formatNumber(data.topex.ready)}
                tone={data.topex.ready > 0 ? "warning" : "default"}
                href="/catalog/topex-orders"
              />
              <StatRow
                label="مشحون"
                value={formatNumber(data.topex.shipped)}
                tone="success"
                href="/catalog/topex-orders"
              />
            </div>
          </div>

          {data.stuck_payments.count > 0 ? (
            <div className="rounded-md border border-ui-border-base bg-ui-bg-subtle px-3 py-2 text-xs text-ui-tag-orange-text">
              <span className="studio-num font-medium">
                مبالغ مدفوعة بلا طلب:{" "}
                {formatNumber(data.stuck_payments.count)}
              </span>
            </div>
          ) : null}
        </div>
      ) : null}
    </DashboardPanel>
  )
}
