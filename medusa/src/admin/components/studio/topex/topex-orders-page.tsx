import { ArrowPath, ArrowUpRightOnBox } from "@medusajs/icons"
import {
  Button,
  InlineTip,
  Tabs,
  Text,
} from "@medusajs/ui"
import { useCallback } from "react"
import { useSearchParams } from "react-router-dom"
import { studioFetch } from "../api"
import { useStudioQuery } from "../hooks/use-studio-query"
import { StudioPageHeader } from "../layout/studio-page-header"
import { StudioShell } from "../layout/studio-shell"
import { toArabicError } from "../lib/errors"
import { formatAED, formatDate, formatNumber } from "../lib/format"
import { shippingStatusMeta } from "../lib/labels"
import {
  EmptyState,
  ErrorState,
  NoResultsState,
  TableSkeleton,
} from "../ui/states"
import { StudioStatusBadge } from "../ui/status-badge"
import { StudioTable, type StudioColumn } from "../ui/studio-table"
import { TechnicalValue } from "../ui/technical-value"

type TopexOrder = {
  id: string
  display_id: number | string
  created_at: string
  total: number
  currency_code: string
  customer_name: string | null
  phone: string | null
  emirate: string | null
  area: string | null
  shipped: boolean
}

type TopexResponse = {
  orders: TopexOrder[]
}

type TopexView = "ready" | "shipped" | "all"

function parseView(value: string | null): TopexView {
  return value === "shipped" || value === "all" ? value : "ready"
}

function invoiceUrl(orderId: string) {
  return `/admin/threeweeq/orders/${orderId}/topex-invoice`
}

export function TopexOrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const view = parseView(searchParams.get("view"))

  const setView = useCallback(
    (next: TopexView) => {
      setSearchParams((previous) => {
        const params = new URLSearchParams(previous)
        params.set("view", next)
        return params
      })
    },
    [setSearchParams]
  )

  const ordersQuery = useStudioQuery<TopexResponse>(
    ["topex-orders"],
    (signal) =>
      studioFetch<TopexResponse>("/admin/threeweeq/topex/orders", { signal })
  )

  const orders = ordersQuery.data?.orders ?? []
  const readyOrders = orders.filter((order) => !order.shipped)
  const shippedOrders = orders.filter((order) => order.shipped)
  const filteredOrders =
    view === "ready"
      ? readyOrders
      : view === "shipped"
        ? shippedOrders
        : orders

  const errorInfo = ordersQuery.error ? toArabicError(ordersQuery.error) : null
  const showInitialLoading = !ordersQuery.data && ordersQuery.isLoading
  const showInitialError =
    !ordersQuery.data && Boolean(ordersQuery.error) && !ordersQuery.isLoading

  const columns: StudioColumn<TopexOrder>[] = [
    {
      id: "order",
      header: "الطلب",
      cell: (order) => (
        <TechnicalValue className="text-ui-fg-base">
          #{order.display_id}
        </TechnicalValue>
      ),
    },
    {
      id: "date",
      header: "التاريخ",
      cell: (order) => (
        <span className="studio-num whitespace-nowrap">
          {formatDate(order.created_at)}
        </span>
      ),
    },
    {
      id: "customer",
      header: "العميل",
      cell: (order) => order.customer_name || "—",
    },
    {
      id: "phone",
      header: "الهاتف",
      cell: (order) =>
        order.phone ? <TechnicalValue>{order.phone}</TechnicalValue> : "—",
    },
    {
      id: "emirate",
      header: "الإمارة",
      cell: (order) => order.emirate || "—",
    },
    {
      id: "area",
      header: "المنطقة",
      cell: (order) => order.area || "—",
    },
    {
      id: "total",
      header: "الإجمالي",
      cell: (order) => (
        <span className="studio-num whitespace-nowrap tabular-nums text-ui-fg-base">
          {formatAED(order.total)}
        </span>
      ),
    },
    {
      id: "status",
      header: "الحالة",
      cell: (order) => (
        <StudioStatusBadge meta={shippingStatusMeta(order.shipped)} />
      ),
    },
    {
      id: "action",
      header: "الإجراء",
      align: "end",
      cell: (order) => (
        <Button asChild size="small" variant="secondary">
          <a
            href={invoiceUrl(order.id)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`فتح فاتورة توبكس للطلب #${order.display_id} (PDF)`}
          >
            <ArrowUpRightOnBox />
            فاتورة توبكس PDF
          </a>
        </Button>
      ),
    },
  ]

  const renderMobileCard = (order: TopexOrder) => (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <Text size="xsmall" className="text-ui-fg-muted">
            الطلب
          </Text>
          <TechnicalValue className="text-sm text-ui-fg-base">
            #{order.display_id}
          </TechnicalValue>
        </div>
        <StudioStatusBadge meta={shippingStatusMeta(order.shipped)} />
      </div>

      <div className="flex items-center justify-between gap-2">
        <Text size="xsmall" className="text-ui-fg-muted">
          الإجمالي
        </Text>
        <span className="studio-num tabular-nums text-sm text-ui-fg-base">
          {formatAED(order.total)}
        </span>
      </div>

      <dl className="grid grid-cols-2 gap-2 text-xs">
        <div className="space-y-0.5">
          <dt className="text-ui-fg-muted">التاريخ</dt>
          <dd className="studio-num text-ui-fg-base">
            {formatDate(order.created_at)}
          </dd>
        </div>
        <div className="space-y-0.5">
          <dt className="text-ui-fg-muted">العميل</dt>
          <dd className="text-ui-fg-base">{order.customer_name || "—"}</dd>
        </div>
        <div className="space-y-0.5">
          <dt className="text-ui-fg-muted">الهاتف</dt>
          <dd className="text-ui-fg-base">
            {order.phone ? <TechnicalValue>{order.phone}</TechnicalValue> : "—"}
          </dd>
        </div>
        <div className="space-y-0.5">
          <dt className="text-ui-fg-muted">الإمارة</dt>
          <dd className="text-ui-fg-base">{order.emirate || "—"}</dd>
        </div>
        <div className="col-span-2 space-y-0.5">
          <dt className="text-ui-fg-muted">المنطقة</dt>
          <dd className="text-ui-fg-base">{order.area || "—"}</dd>
        </div>
      </dl>

      <Button asChild size="base" variant="secondary" className="min-h-11 w-full">
        <a
          href={invoiceUrl(order.id)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`فتح فاتورة توبكس للطلب #${order.display_id} (PDF)`}
        >
          <ArrowUpRightOnBox />
          فاتورة توبكس PDF
        </a>
      </Button>
    </div>
  )

  return (
    <StudioShell>
      <StudioPageHeader
        title="تجهيز طلبات توبكس"
        description="الطلبات المدفوعة الجاهزة للتسليم وفواتيرها"
        actions={
          <Button
            type="button"
            variant="secondary"
            onClick={() => void ordersQuery.reload()}
            disabled={ordersQuery.isFetching}
            aria-busy={ordersQuery.isFetching || undefined}
            className="min-h-11 md:min-h-0"
          >
            <ArrowPath
              className={ordersQuery.isFetching ? "animate-spin" : undefined}
            />
            {ordersQuery.isFetching ? "جارٍ التحديث…" : "تحديث"}
          </Button>
        }
      />

      <InlineTip label="طريقة العمل" variant="info">
        حمّل فاتورة الطلب وسلّمها مع الطرد، وبعد الشحن أدخل رقم التتبع من صفحة
        الطلب الأصلية في لوحة Medusa.
      </InlineTip>

      {errorInfo && ordersQuery.data ? (
        <ErrorState
          title="تعذّر تحديث الطلبات"
          message={errorInfo.message}
          details={errorInfo.details}
          onRetry={() => void ordersQuery.reload()}
        />
      ) : null}

      {showInitialLoading ? <TableSkeleton rows={5} columns={6} /> : null}

      {showInitialError && errorInfo ? (
        <div className="rounded-lg border border-ui-border-base bg-ui-bg-base p-4">
          <ErrorState
            title="تعذّر تحميل طلبات توبكس"
            message={errorInfo.message}
            details={errorInfo.details}
            onRetry={() => void ordersQuery.reload()}
          />
        </div>
      ) : null}

      {ordersQuery.data ? (
        orders.length === 0 ? (
          <div className="rounded-lg border border-ui-border-base bg-ui-bg-base">
            <EmptyState
              title="لا توجد طلبات مدفوعة بعد"
              message="ستظهر الطلبات هنا تلقائياً بعد إتمام الدفع في المتجر."
            />
          </div>
        ) : (
          <div className="space-y-4">
            <Tabs
              dir="rtl"
              value={view}
              onValueChange={(value) => setView(parseView(value))}
            >
              <Tabs.List
                aria-label="تصفية الطلبات"
                className="flex w-full items-center gap-2 overflow-x-auto"
              >
                <Tabs.Trigger value="ready" type="button" className="shrink-0">
                  جاهز للتسليم ({formatNumber(readyOrders.length)})
                </Tabs.Trigger>
                <Tabs.Trigger
                  value="shipped"
                  type="button"
                  className="shrink-0"
                >
                  مشحون ({formatNumber(shippedOrders.length)})
                </Tabs.Trigger>
                <Tabs.Trigger value="all" type="button" className="shrink-0">
                  الكل ({formatNumber(orders.length)})
                </Tabs.Trigger>
              </Tabs.List>
            </Tabs>

            {filteredOrders.length === 0 ? (
              <div className="rounded-lg border border-ui-border-base bg-ui-bg-base">
                <NoResultsState
                  title="لا توجد طلبات في هذا التبويب"
                  message="لا توجد طلبات ضمن التصفية الحالية."
                  actionLabel="عرض كل الطلبات"
                  onAction={() => setView("all")}
                />
              </div>
            ) : (
              <StudioTable
                columns={columns}
                rows={filteredOrders}
                getRowKey={(order) => order.id}
                caption="طلبات توبكس"
                isFetching={ordersQuery.isFetching}
                mobileCard={renderMobileCard}
              />
            )}

            {orders.length >= 100 ? (
              <Text size="xsmall" className="text-ui-fg-subtle">
                تُعرض حتى 100 طلب في هذه الصفحة.
              </Text>
            ) : null}
          </div>
        )
      ) : null}
    </StudioShell>
  )
}
