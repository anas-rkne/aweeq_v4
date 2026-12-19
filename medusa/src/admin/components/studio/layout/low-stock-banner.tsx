import { XMark } from "@medusajs/icons"
import {
  Alert,
  Button,
  Drawer,
  IconButton,
  Text,
} from "@medusajs/ui"
import { useState } from "react"
import { Link } from "react-router-dom"
import { studioFetch } from "../api"
import { formatNumber } from "../lib/format"
import { stockStatusMeta } from "../lib/labels"
import { useStudioQuery } from "../hooks/use-studio-query"
import { StudioStatusBadge } from "../ui/status-badge"

type LowStockItem = {
  variant_id: string
  product_id?: string
  product_title: string | null
  variant_title: string | null
  available: number
  reserved?: number
}

type LowStockResponse = {
  items: LowStockItem[]
  threshold: number
  count?: number
}

function SmallRetryLine({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-ui-fg-subtle">
      <span>تعذّر تحديث تنبيه المخزون</span>
      <button
        type="button"
        onClick={onRetry}
        className="cursor-pointer text-ui-fg-interactive underline-offset-2 outline-none hover:underline focus-visible:underline"
      >
        إعادة المحاولة
      </button>
    </div>
  )
}

export function LowStockBanner() {
  const [detailsOpen, setDetailsOpen] = useState(false)
  const query = useStudioQuery<LowStockResponse>(
    ["low-stock"],
    (signal) =>
      studioFetch<LowStockResponse>("/admin/threeweeq/inventory/low-stock", {
        signal,
      })
  )

  const items = query.data?.items ?? []
  const hasData = query.data !== null

  if (!hasData) {
    if (!query.error) return null
    return (
      <div>
        <SmallRetryLine onRetry={() => void query.reload()} />
      </div>
    )
  }

  if (items.length === 0) {
    if (query.error) {
      return (
        <div>
          <SmallRetryLine onRetry={() => void query.reload()} />
        </div>
      )
    }
    return null
  }

  const emptyCount = items.filter((item) => item.available <= 0).length
  const lastCount = items.filter(
    (item) => item.available > 0 && item.available <= 2
  ).length
  const lowCount = items.filter((item) => item.available > 2).length
  const sortedItems = [...items].sort((a, b) => a.available - b.available)

  return (
    <>
      <Alert
        variant="warning"
        role="status"
        aria-busy={query.isFetching || undefined}
      >
        <div className="flex flex-col gap-2">
          <Text size="small" weight="plus" className="text-ui-fg-base">
            مخزون يحتاج متابعة
          </Text>
          <Text size="small" className="studio-num text-ui-fg-subtle">
            نفدت الكمية: {formatNumber(emptyCount)} · آخر قطعة:{" "}
            {formatNumber(lastCount)} · مخزون منخفض: {formatNumber(lowCount)}
          </Text>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="small"
              variant="secondary"
              onClick={() => setDetailsOpen(true)}
            >
              عرض التفاصيل
            </Button>
            <Button
              type="button"
              size="small"
              variant="secondary"
              onClick={() => void query.reload()}
              isLoading={query.isFetching}
            >
              تحديث
            </Button>
          </div>
          {query.error ? (
            <SmallRetryLine onRetry={() => void query.reload()} />
          ) : null}
        </div>
      </Alert>

      <Drawer open={detailsOpen} onOpenChange={setDetailsOpen}>
        <Drawer.Content
          dir="rtl"
          lang="ar"
          className="studio-portal flex flex-col"
        >
          <div className="border-ui-border-base flex items-start justify-between gap-4 border-b px-6 py-4">
            <div className="flex flex-col gap-1">
              <Drawer.Title className="text-base font-medium text-ui-fg-base">
                تفاصيل المخزون المنخفض
              </Drawer.Title>
              <Drawer.Description className="text-ui-fg-subtle">
                العناصر التي تحتاج إلى متابعة، مرتبة من الأقل توفراً.
              </Drawer.Description>
            </div>
            <Drawer.Close asChild>
              <IconButton
                type="button"
                size="small"
                variant="transparent"
                aria-label="إغلاق"
              >
                <XMark />
              </IconButton>
            </Drawer.Close>
          </div>

          <Drawer.Body className="min-h-0 flex-1 overflow-y-auto">
            <ul className="space-y-3">
              {sortedItems.map((item) => (
                <li
                  key={item.variant_id}
                  className="rounded-md border border-ui-border-base bg-ui-bg-base p-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <Text
                        size="small"
                        weight="plus"
                        className="text-ui-fg-base"
                      >
                        {item.product_title || "منتج"}
                      </Text>
                      <Text size="xsmall" className="text-ui-fg-subtle">
                        {item.variant_title || "—"}
                      </Text>
                    </div>
                    <div className="flex items-center gap-2">
                      <StudioStatusBadge
                        meta={stockStatusMeta(item.available)}
                      />
                      <Text
                        size="small"
                        className="studio-num text-ui-fg-base"
                      >
                        {formatNumber(item.available)}
                      </Text>
                    </div>
                  </div>
                  {item.product_id ? (
                    <div className="mt-2">
                      <Button asChild size="small" variant="secondary">
                        <Link
                          to={`/catalog/products/${item.product_id}?tab=variants`}
                          onClick={() => setDetailsOpen(false)}
                        >
                          فتح المتغيرات
                        </Link>
                      </Button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </Drawer.Body>

          <Drawer.Footer className="gap-2 space-x-0">
            <Drawer.Close asChild>
              <Button type="button" size="small" variant="secondary">
                إغلاق
              </Button>
            </Drawer.Close>
          </Drawer.Footer>
        </Drawer.Content>
      </Drawer>
    </>
  )
}
