import { Minus, TriangleDownMini, TriangleUpMini } from "@medusajs/icons"
import { Text, clx } from "@medusajs/ui"
import type { ReactNode } from "react"
import { Sparkline } from "./charts/sparkline"

export type KpiDelta = {
  label: string
  tone: "positive" | "negative" | "neutral"
}

const DELTA_TONE_CLASS = {
  positive: "bg-ui-tag-green-bg text-ui-tag-green-text",
  negative: "bg-ui-tag-red-bg text-ui-tag-red-text",
  neutral: "bg-ui-tag-neutral-bg text-ui-tag-neutral-text",
} as const

export function DashboardKpiCard({
  title,
  value,
  subtitle,
  delta,
  sparkline,
}: {
  title: string
  value: string
  subtitle?: ReactNode
  delta?: KpiDelta
  sparkline?: number[]
}) {
  const DeltaIcon =
    delta?.tone === "positive"
      ? TriangleUpMini
      : delta?.tone === "negative"
        ? TriangleDownMini
        : Minus

  return (
    <div className="rounded-lg border border-ui-border-base bg-ui-bg-base p-4 md:p-5">
      <div className="flex items-start justify-between gap-2">
        <Text size="xsmall" weight="plus" className="text-ui-fg-subtle">
          {title}
        </Text>
        {delta ? (
          <span
            className={clx(
              "studio-num inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs",
              DELTA_TONE_CLASS[delta.tone]
            )}
          >
            <DeltaIcon className="h-3 w-3" aria-hidden="true" />
            {delta.label}
          </span>
        ) : null}
      </div>

      <div className="mt-2 flex items-end justify-between gap-3">
        <span className="studio-num text-2xl font-medium leading-tight text-ui-fg-base">
          {value}
        </span>
        {sparkline && sparkline.length > 1 ? (
          <div className="h-9 w-28 shrink-0">
            <Sparkline values={sparkline} />
          </div>
        ) : null}
      </div>

      {subtitle ? (
        <Text size="xsmall" className="mt-2 block text-ui-fg-subtle">
          {subtitle}
        </Text>
      ) : null}
    </div>
  )
}
