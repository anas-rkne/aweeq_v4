import { Text } from "@medusajs/ui"
import { Link } from "react-router-dom"
import type { StudioQueryResult } from "../hooks/use-studio-query"
import {
  formatAED,
  formatDate,
  formatNumber,
  formatPercent,
} from "../lib/format"
import { EmptyState, QueryError } from "../ui/states"
import { DashboardPanel } from "./dashboard-panel"
import { ListSkeleton } from "./dashboard-skeletons"
import type { CustomersResponse } from "./dashboard-types"

export function DashboardCustomers({
  query,
}: {
  query: StudioQueryResult<CustomersResponse>
}) {
  const data = query.data

  return (
    <DashboardPanel
      title="العملاء"
      description="العملاء الجدد والمتكررون وأعلى العملاء إنفاقاً خلال الفترة."
      ariaBusy={query.isFetching}
    >
      {!data && query.isLoading ? (
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-2">
            <ListSkeleton rows={1} />
            <ListSkeleton rows={1} />
            <ListSkeleton rows={1} />
          </div>
          <ListSkeleton rows={4} />
        </div>
      ) : !data && query.error ? (
        <QueryError
          error={query.error}
          title="تعذّر تحميل بيانات العملاء"
          onRetry={() => void query.reload()}
        />
      ) : data ? (
        <div className="space-y-5">
          {query.error ? (
            <QueryError
              error={query.error}
              title="تعذّر تحديث بيانات العملاء"
              onRetry={() => void query.reload()}
            />
          ) : null}

          <div className="grid grid-cols-3 gap-3">
            <div>
              <Text size="xsmall" className="text-ui-fg-muted">
                جدد
              </Text>
              <div className="studio-num mt-0.5 text-base font-medium text-ui-fg-base">
                {formatNumber(data.new_customers)}
              </div>
            </div>
            <div>
              <Text size="xsmall" className="text-ui-fg-muted">
                متكررون
              </Text>
              <div className="studio-num mt-0.5 text-base font-medium text-ui-fg-base">
                {formatNumber(data.returning_customers)}
              </div>
            </div>
            <div>
              <Text size="xsmall" className="text-ui-fg-muted">
                نسبة التكرار
              </Text>
              <div className="studio-num mt-0.5 text-base font-medium text-ui-fg-base">
                {formatPercent(data.repeat_rate)}
              </div>
            </div>
          </div>

          {data.items.length === 0 ? (
            <EmptyState
              title="لا يوجد عملاء في هذه الفترة"
              message="ستظهر بيانات العملاء بعد وجود طلبات مدفوعة."
              className="py-2"
            />
          ) : (
            <ul className="divide-y divide-ui-border-base border-t border-ui-border-base">
              {data.items.slice(0, 5).map((customer, index) => {
                const displayName =
                  customer.name || customer.email || "عميل"
                const initial = displayName.trim().slice(0, 1) || "ع"
                const content = (
                  <div className="flex items-center gap-3 py-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-ui-border-base bg-ui-bg-component text-xs text-ui-fg-subtle">
                      {initial}
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="truncate text-xs font-medium text-ui-fg-base">
                        {displayName}
                      </div>
                      <Text size="xsmall" className="truncate text-ui-fg-muted">
                        {formatNumber(customer.orders_count)} طلب ·{" "}
                        {formatDate(customer.last_order_at)}
                      </Text>
                    </div>
                    <span className="studio-num shrink-0 text-xs text-ui-fg-base">
                      <bdi>{formatAED(customer.total_spent)}</bdi>
                    </span>
                  </div>
                )
                return (
                  <li key={customer.customer_id ?? `guest-${index}`}>
                    {customer.customer_id ? (
                      <Link
                        to={`/customers/${customer.customer_id}`}
                        className="block rounded-sm outline-none hover:bg-ui-bg-subtle focus-visible:shadow-borders-interactive-with-focus"
                      >
                        {content}
                      </Link>
                    ) : (
                      content
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      ) : null}
    </DashboardPanel>
  )
}
