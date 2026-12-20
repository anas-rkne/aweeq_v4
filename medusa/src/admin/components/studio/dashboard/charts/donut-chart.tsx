import { clx, Text } from "@medusajs/ui"
import { formatNumber, formatPercent } from "../../lib/format"

export type DonutItem = {
  key: string
  label: string
  value: number
  tone: "blue" | "green" | "orange" | "red" | "grey" | "purple"
}

const TONE_TEXT = {
  blue: "text-ui-tag-blue-icon",
  green: "text-ui-tag-green-icon",
  orange: "text-ui-tag-orange-icon",
  red: "text-ui-tag-red-icon",
  grey: "text-ui-tag-neutral-icon",
  purple: "text-ui-tag-purple-icon",
} as const

const TONE_DOT = {
  blue: "bg-ui-tag-blue-icon",
  green: "bg-ui-tag-green-icon",
  orange: "bg-ui-tag-orange-icon",
  red: "bg-ui-tag-red-icon",
  grey: "bg-ui-tag-neutral-icon",
  purple: "bg-ui-tag-purple-icon",
} as const

export function DonutChart({
  items,
  totalLabel,
  ariaLabel,
}: {
  items: DonutItem[]
  totalLabel: string
  ariaLabel: string
}) {
  const total = items.reduce((sum, item) => sum + item.value, 0)
  const radius = 54
  const circumference = 2 * Math.PI * radius
  let offset = 0

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
      <div className="relative h-40 w-40 shrink-0">
        <svg
          viewBox="0 0 160 160"
          className="h-full w-full"
          role="img"
          aria-label={ariaLabel}
        >
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="none"
            strokeWidth="18"
            className="text-ui-bg-component"
            stroke="currentColor"
          />
          {total > 0 ? (
            <g transform="rotate(-90 80 80)">
              {items.map((item) => {
                if (item.value <= 0) return null
                const length = (item.value / total) * circumference
                const dash = Math.max(length - 1.5, 0.5)
                const segment = (
                  <circle
                    key={item.key}
                    cx="80"
                    cy="80"
                    r={radius}
                    fill="none"
                    strokeWidth="18"
                    stroke="currentColor"
                    strokeDasharray={`${dash} ${circumference - dash}`}
                    strokeDashoffset={-offset}
                    className={TONE_TEXT[item.tone]}
                  />
                )
                offset += length
                return segment
              })}
            </g>
          ) : null}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="studio-num text-2xl font-medium leading-none text-ui-fg-base">
            {formatNumber(total)}
          </span>
          <Text size="xsmall" className="mt-1 text-ui-fg-subtle">
            {totalLabel}
          </Text>
        </div>
      </div>

      <ul className="w-full min-w-0 space-y-2" aria-label={ariaLabel}>
        {items.map((item) => (
          <li
            key={item.key}
            className="flex items-center justify-between gap-3 text-xs"
          >
            <span className="flex min-w-0 items-center gap-2">
              <span
                className={clx(
                  "inline-block h-2.5 w-2.5 shrink-0 rounded-full",
                  TONE_DOT[item.tone]
                )}
                aria-hidden="true"
              />
              <span className="truncate text-ui-fg-base">{item.label}</span>
            </span>
            <span className="studio-num shrink-0 text-ui-fg-subtle">
              {formatNumber(item.value)} ·{" "}
              {total > 0
                ? formatPercent((item.value / total) * 100)
                : "0%"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
