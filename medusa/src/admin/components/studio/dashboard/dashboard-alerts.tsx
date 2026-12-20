import { ArrowLeftMini } from "@medusajs/icons"
import { Alert, Text } from "@medusajs/ui"
import { Link } from "react-router-dom"
import { formatNumber } from "../lib/format"
import type { OverviewResponse } from "./dashboard-types"

function AlertLink({
  to,
  label,
}: {
  to: string
  label: string
}) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-1 rounded-sm text-xs font-medium text-ui-fg-interactive outline-none hover:underline focus-visible:shadow-borders-interactive-with-focus"
    >
      {label}
      <ArrowLeftMini className="h-3 w-3" aria-hidden="true" />
    </Link>
  )
}

export function DashboardAlerts({
  alerts,
}: {
  alerts: OverviewResponse["alerts"] | undefined
}) {
  if (!alerts) return null

  const low = alerts.low_stock
  const topex = alerts.topex
  const stuck = alerts.stuck_payments?.count ?? 0

  const hasLow = low.total > 0
  const hasTopex = topex.ready > 0
  const hasStuck = stuck > 0

  if (!hasLow && !hasTopex && !hasStuck) return null

  return (
    <Alert variant="warning" role="status">
      <div className="flex flex-col gap-2">
        <Text size="small" weight="plus" className="text-ui-fg-base">
          يحتاج متابعة
        </Text>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {hasLow ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-ui-fg-subtle">
              <span className="studio-num">
                المخزون: نفدت {formatNumber(low.out)} · آخر قطعة{" "}
                {formatNumber(low.last)} · منخفض {formatNumber(low.low)}
              </span>
              <AlertLink to="/catalog/products" label="المنتجات" />
            </div>
          ) : null}

          {hasTopex ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-ui-fg-subtle">
              <span className="studio-num">
                جاهز للتسليم لتوبكس: {formatNumber(topex.ready)}
              </span>
              <AlertLink
                to="/catalog/topex-orders"
                label="طلبات توبكس"
              />
            </div>
          ) : null}

          {hasStuck ? (
            <div className="flex items-center gap-2 text-xs text-ui-fg-subtle">
              <span className="studio-num">
                مبالغ مدفوعة بلا طلب: {formatNumber(stuck)}
              </span>
            </div>
          ) : null}
        </div>
      </div>
    </Alert>
  )
}
