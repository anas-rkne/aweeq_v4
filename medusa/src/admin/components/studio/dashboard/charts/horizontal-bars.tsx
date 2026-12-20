import { clx } from "@medusajs/ui"

export type HorizontalBarItem = {
  key: string
  label: string
  value: number
  secondary: string
}

const TONE_CLASS = {
  blue: "text-ui-tag-blue-icon",
  orange: "text-ui-tag-orange-icon",
  green: "text-ui-tag-green-icon",
  grey: "text-ui-tag-neutral-icon",
} as const

export function HorizontalBars({
  items,
  tone = "blue",
  ariaLabel,
}: {
  items: HorizontalBarItem[]
  tone?: keyof typeof TONE_CLASS
  ariaLabel: string
}) {
  if (!items.length) {
    return (
      <p className="py-6 text-center text-xs text-ui-fg-subtle">
        لا توجد بيانات في هذه الفترة.
      </p>
    )
  }

  const max = Math.max(...items.map((item) => item.value), 1)

  return (
    <ul className="space-y-3" aria-label={ariaLabel}>
      {items.map((item) => {
        const ratio = Math.max(
          0,
          Math.min(100, (item.value / max) * 100)
        )
        return (
          <li key={item.key} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 truncate text-xs text-ui-fg-base">
                {item.label}
              </span>
              <span className="studio-num shrink-0 text-xs text-ui-fg-subtle">
                {item.secondary}
              </span>
            </div>
            <svg
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              className="h-2 w-full overflow-hidden rounded-full"
            >
              <rect
                width="100"
                height="6"
                className="text-ui-bg-component"
                fill="currentColor"
              />
              <rect
                width={Math.max(ratio, 1.5)}
                height="6"
                className={clx(TONE_CLASS[tone])}
                fill="currentColor"
              />
            </svg>
          </li>
        )
      })}
    </ul>
  )
}
