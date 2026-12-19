import { ArrowLeftMini, ArrowRightMini } from "@medusajs/icons"
import { Button, Text } from "@medusajs/ui"
import { formatNumber } from "../lib/format"

export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
  disabled,
}: {
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
  disabled?: boolean
}) {
  if (total <= 0) return null

  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const safePage = Math.min(Math.max(1, page), totalPages)
  const from = (safePage - 1) * pageSize + 1
  const to = Math.min(total, safePage * pageSize)

  return (
    <nav
      aria-label="ترقيم الصفحات"
      className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <Text size="small" className="studio-num text-ui-fg-subtle">
        عرض {formatNumber(from)}–{formatNumber(to)} من {formatNumber(total)}
      </Text>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="secondary"
          size="small"
          onClick={() => onPageChange(safePage - 1)}
          disabled={disabled || safePage <= 1}
          aria-label="الصفحة السابقة"
        >
          <ArrowRightMini />
          السابق
        </Button>
        <Text size="xsmall" className="studio-num text-ui-fg-subtle">
          الصفحة {formatNumber(safePage)} من {formatNumber(totalPages)}
        </Text>
        <Button
          type="button"
          variant="secondary"
          size="small"
          onClick={() => onPageChange(safePage + 1)}
          disabled={disabled || safePage >= totalPages}
          aria-label="الصفحة التالية"
        >
          التالي
          <ArrowLeftMini />
        </Button>
      </div>
    </nav>
  )
}
