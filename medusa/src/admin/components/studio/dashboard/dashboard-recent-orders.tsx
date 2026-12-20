import { Button, Text } from "@medusajs/ui"
import { Link } from "react-router-dom"
import type { StudioQueryResult } from "../hooks/use-studio-query"
import { formatAED, formatDate } from "../lib/format"
import {
  fulfillmentStatusMeta,
  paymentStatusMeta,
} from "../lib/labels"
import { EmptyState, QueryError } from "../ui/states"
import { StudioStatusBadge } from "../ui/status-badge"
import { StudioTable, type StudioColumn } from "../ui/studio-table"
import { TechnicalValue } from "../ui/technical-value"
import { DashboardPanel } from "./dashboard-panel"
import { TableRowsSkeleton } from "./dashboard-skeletons"
import type {
  RecentOrderItem,
  RecentOrdersResponse,
} from "./dashboard-types"

function OrderNumber({ item }: { item: RecentOrderItem }) {
  return (
    <TechnicalValue className="text-sm text-ui-fg-base">
      #{item.display_id}
    </TechnicalValue>
  )
}

export function DashboardRecentOrders({
  query,
}: {
  query: StudioQueryResult<RecentOrdersResponse>
}) {
  const items = query.data?.items ?? []

  const columns: StudioColumn<RecentOrderItem>[] = [
    {
      id: "order",
      header: "الطلب",
      cell: (item) => <OrderNumber item={item} />,
    },
    {
      id: "date",
      header: "التاريخ",
      cell: (item) => (
        <span className="studio-num whitespace-nowrap text-xs text-ui-fg-subtle">
          {formatDate(item.created_at)}
        </span>
      ),
    },
    {
      id: "customer",
      header: "العميل",
      cell: (item) => (
        <span className="block max-w-[180px] truncate">
          {item.customer_name || "—"}
        </span>
      ),
    },
    {
      id: "emirate",
      header: "الإمارة",
      cell: (item) => (
        <div className="space-y-0.5">
          <span>{item.emirate || "—"}</span>
          {item.area ? (
            <Text size="xsmall" className="block text-ui-fg-muted">
              {item.area}
            </Text>
          ) : null}
        </div>
      ),
    },
    {
      id: "total",
      header: "الإجمالي",
      align: "end",
      cell: (item) => (
        <span className="studio-num whitespace-nowrap tabular-nums text-ui-fg-base">
          <bdi>{formatAED(item.total)}</bdi>
        </span>
      ),
    },
    {
      id: "payment",
      header: "الدفع",
      cell: (item) => (
        <StudioStatusBadge meta={paymentStatusMeta(item.payment_status)} />
      ),
    },
    {
      id: "fulfillment",
      header: "الشحن",
      cell: (item) => (
        <StudioStatusBadge
          meta={fulfillmentStatusMeta(item.fulfillment_status)}
        />
      ),
    },
    {
      id: "action",
      header: "الإجراء",
      align: "end",
      cell: (item) => (
        <Button asChild size="small" variant="secondary">
          <Link
            to={`/orders/${item.id}`}
            aria-label={`فتح الطلب #${item.display_id}`}
          >
            فتح الطلب
          </Link>
        </Button>
      ),
    },
  ]

  const renderMobileCard = (item: RecentOrderItem) => (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <Text size="xsmall" className="text-ui-fg-muted">
            الطلب
          </Text>
          <OrderNumber item={item} />
        </div>
        <div className="flex flex-wrap justify-end gap-1.5">
          <StudioStatusBadge meta={paymentStatusMeta(item.payment_status)} />
          <StudioStatusBadge
            meta={fulfillmentStatusMeta(item.fulfillment_status)}
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div>
          <Text size="xsmall" className="text-ui-fg-muted">
            العميل
          </Text>
          <div className="truncate text-ui-fg-base">
            {item.customer_name || "—"}
          </div>
        </div>
        <div>
          <Text size="xsmall" className="text-ui-fg-muted">
            الإمارة
          </Text>
          <div className="text-ui-fg-base">{item.emirate || "—"}</div>
        </div>
        <div>
          <Text size="xsmall" className="text-ui-fg-muted">
            التاريخ
          </Text>
          <div className="studio-num text-ui-fg-base">
            {formatDate(item.created_at)}
          </div>
        </div>
        <div>
          <Text size="xsmall" className="text-ui-fg-muted">
            الإجمالي
          </Text>
          <div className="studio-num text-ui-fg-base">
            <bdi>{formatAED(item.total)}</bdi>
          </div>
        </div>
      </div>
      <Button asChild size="base" variant="secondary" className="min-h-11 w-full">
        <Link
          to={`/orders/${item.id}`}
          aria-label={`فتح الطلب #${item.display_id}`}
        >
          فتح الطلب
        </Link>
      </Button>
    </div>
  )

  return (
    <DashboardPanel
      title="أحدث الطلبات"
      description="آخر الطلبات داخل الفترة المحددة مع حالة الدفع والشحن."
      ariaBusy={query.isFetching}
    >
      {!query.data && query.isLoading ? (
        <TableRowsSkeleton rows={5} />
      ) : !query.data && query.error ? (
        <QueryError
          error={query.error}
          title="تعذّر تحميل أحدث الطلبات"
          onRetry={() => void query.reload()}
        />
      ) : query.data ? (
        <div className="space-y-3">
          {query.error ? (
            <QueryError
              error={query.error}
              title="تعذّر تحديث أحدث الطلبات"
              onRetry={() => void query.reload()}
            />
          ) : null}
          {items.length === 0 ? (
            <EmptyState
              title="لا توجد طلبات في هذه الفترة"
              message="جرّب تغيير الفترة أو تحقق من الطلبات الجديدة."
            />
          ) : (
            <StudioTable
              columns={columns}
              rows={items}
              getRowKey={(item) => item.id}
              caption="أحدث الطلبات"
              isFetching={query.isFetching}
              mobileCard={renderMobileCard}
            />
          )}
        </div>
      ) : null}
    </DashboardPanel>
  )
}
