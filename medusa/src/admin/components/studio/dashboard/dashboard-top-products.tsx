import { Photo } from "@medusajs/icons"
import { Text } from "@medusajs/ui"
import { Link } from "react-router-dom"
import type { StudioQueryResult } from "../hooks/use-studio-query"
import {
  formatAED,
  formatNumber,
  formatPercent,
} from "../lib/format"
import { stockHealthMeta } from "../lib/labels"
import { EmptyState, QueryError } from "../ui/states"
import { StudioStatusBadge } from "../ui/status-badge"
import { StudioTable, type StudioColumn } from "../ui/studio-table"
import { DashboardPanel } from "./dashboard-panel"
import { TableRowsSkeleton } from "./dashboard-skeletons"
import type {
  TopProductItem,
  TopProductsResponse,
} from "./dashboard-types"

function ProductCell({ item }: { item: TopProductItem }) {
  const title = item.title_ar || item.title_en || "—"
  const secondary =
    item.title_ar && item.title_en && item.title_ar !== item.title_en
      ? item.title_en
      : null

  return (
    <div className="flex min-w-[200px] items-center gap-3">
      {item.thumbnail ? (
        <img
          src={item.thumbnail}
          alt={title}
          loading="lazy"
          decoding="async"
          className="h-10 w-10 shrink-0 rounded-md border border-ui-border-base object-cover"
        />
      ) : (
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-ui-border-base bg-ui-bg-component">
          <Photo className="text-ui-fg-muted" aria-hidden="true" />
        </div>
      )}
      <div className="min-w-0 space-y-0.5">
        <Link
          to={`/catalog/products/${item.product_id}`}
          className="block truncate rounded-sm text-sm font-medium text-ui-fg-base outline-none hover:text-ui-fg-interactive hover:underline focus-visible:shadow-borders-interactive-with-focus"
        >
          {title}
        </Link>
        {secondary ? (
          <Text size="xsmall" className="truncate text-ui-fg-subtle">
            {secondary}
          </Text>
        ) : null}
      </div>
    </div>
  )
}

export function DashboardTopProducts({
  query,
}: {
  query: StudioQueryResult<TopProductsResponse>
}) {
  const items = query.data?.items ?? []

  const columns: StudioColumn<TopProductItem>[] = [
    {
      id: "product",
      header: "المنتج",
      cell: (item) => <ProductCell item={item} />,
    },
    {
      id: "category",
      header: "التصنيف",
      cell: (item) => (
        <div className="min-w-[120px] space-y-0.5">
          <Text size="small" className="text-ui-fg-base">
            {item.product_type}
          </Text>
          <Text size="xsmall" className="text-ui-fg-subtle">
            {item.civilization}
          </Text>
        </div>
      ),
    },
    {
      id: "units",
      header: "الوحدات",
      align: "end",
      cell: (item) => (
        <span className="studio-num tabular-nums text-ui-fg-base">
          {formatNumber(item.units_sold)}
        </span>
      ),
    },
    {
      id: "revenue",
      header: "الإيراد",
      align: "end",
      cell: (item) => (
        <span className="studio-num whitespace-nowrap tabular-nums text-ui-fg-base">
          <bdi>{formatAED(item.gross_sales)}</bdi>
        </span>
      ),
    },
    {
      id: "share",
      header: "النسبة",
      align: "end",
      cell: (item) => (
        <span className="studio-num tabular-nums text-ui-fg-subtle">
          {formatPercent(item.share_percent)}
        </span>
      ),
    },
    {
      id: "stock",
      header: "المخزون",
      cell: (item) => (
        <StudioStatusBadge meta={stockHealthMeta(item.stock_status)} />
      ),
    },
  ]

  const renderMobileCard = (item: TopProductItem) => {
    return (
      <div className="space-y-3">
        <ProductCell item={item} />
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Text size="xsmall" className="text-ui-fg-muted">
              التصنيف
            </Text>
            <Text size="small" className="text-ui-fg-base">
              {item.product_type} · {item.civilization}
            </Text>
          </div>
          <div>
            <Text size="xsmall" className="text-ui-fg-muted">
              المخزون
            </Text>
            <div>
              <StudioStatusBadge
                meta={stockHealthMeta(item.stock_status)}
              />
            </div>
          </div>
          <div>
            <Text size="xsmall" className="text-ui-fg-muted">
              الوحدات
            </Text>
            <div className="studio-num text-sm text-ui-fg-base">
              {formatNumber(item.units_sold)}
            </div>
          </div>
          <div>
            <Text size="xsmall" className="text-ui-fg-muted">
              الإيراد
            </Text>
            <div className="studio-num text-sm text-ui-fg-base">
              <bdi>{formatAED(item.gross_sales)}</bdi>{" "}
              <span className="text-ui-fg-muted">
                ({formatPercent(item.share_percent)})
              </span>
            </div>
          </div>
        </div>
        <Link
          to={`/catalog/products/${item.product_id}`}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-md border border-ui-border-base bg-ui-bg-component px-3 text-sm text-ui-fg-base outline-none hover:bg-ui-bg-component-hover focus-visible:shadow-borders-interactive-with-focus md:min-h-0 md:py-1.5"
        >
          فتح المنتج
        </Link>
      </div>
    )
  }

  return (
    <DashboardPanel
      title="أفضل المنتجات مبيعاً"
      description="الكميات والإيراد من بنود الطلبات المدفوعة داخل الفترة المحددة."
      ariaBusy={query.isFetching}
    >
      {!query.data && query.isLoading ? (
        <TableRowsSkeleton rows={5} />
      ) : !query.data && query.error ? (
        <QueryError
          error={query.error}
          title="تعذّر تحميل أفضل المنتجات"
          onRetry={() => void query.reload()}
        />
      ) : query.data ? (
        <div className="space-y-3">
          {query.error ? (
            <QueryError
              error={query.error}
              title="تعذّر تحديث أفضل المنتجات"
              onRetry={() => void query.reload()}
            />
          ) : null}
          {items.length === 0 ? (
            <EmptyState
              title="لا توجد مبيعات منتجات في هذه الفترة"
              message="ستظهر المنتجات الأكثر مبيعاً تلقائياً بعد وجود طلبات مدفوعة."
            />
          ) : (
            <StudioTable
              columns={columns}
              rows={items}
              getRowKey={(item) => item.product_id}
              caption="أفضل المنتجات مبيعاً"
              isFetching={query.isFetching}
              mobileCard={renderMobileCard}
            />
          )}
        </div>
      ) : null}
    </DashboardPanel>
  )
}
