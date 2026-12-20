import { useState, type KeyboardEvent, type MouseEvent } from "react"
import { formatAED, formatDate, formatNumber } from "../../lib/format"
import type { Granularity, SeriesPoint } from "../dashboard-types"
import { ChartEmpty } from "./chart-empty"

function shortBucketLabel(
  bucket: string,
  granularity: Granularity
): string {
  if (!bucket) return ""
  if (granularity === "hour") return bucket.slice(11, 16)
  if (granularity === "month") {
    return `${bucket.slice(5, 7)}/${bucket.slice(0, 4)}`
  }
  return `${bucket.slice(8, 10)}/${bucket.slice(5, 7)}`
}

function longBucketLabel(
  bucket: string,
  granularity: Granularity
): string {
  if (!bucket) return ""
  if (granularity === "hour") {
    const date = formatDate(`${bucket.slice(0, 10)}T12:00:00+04:00`)
    return `${date} · ${bucket.slice(11, 16)}`
  }
  if (granularity === "month") {
    return `${bucket.slice(5, 7)}/${bucket.slice(0, 4)}`
  }
  return formatDate(`${bucket}T12:00:00+04:00`)
}

function niceMax(value: number): number {
  if (value <= 0) return 100
  const exponent = Math.floor(Math.log10(value))
  const fraction = value / 10 ** exponent
  const niceFraction =
    fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10
  return niceFraction * 10 ** exponent
}

export function SalesTrendChart({
  current,
  previous,
  compare,
  granularity,
}: {
  current: SeriesPoint[]
  previous: SeriesPoint[]
  compare: boolean
  granularity: Granularity
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null)

  const hasData = current.some(
    (point) => point.gross_sales > 0 || point.paid_orders > 0
  )
  if (!hasData) {
    return (
      <ChartEmpty message="لا توجد مبيعات أو طلبات مدفوعة في هذه الفترة." />
    )
  }

  const width = 760
  const height = 270
  const padTop = 18
  const padBottom = 34
  const padLeft = 16
  const padRight = 64
  const plotWidth = width - padLeft - padRight
  const plotHeight = height - padTop - padBottom
  const baseline = padTop + plotHeight

  const maxRevenue = Math.max(
    ...current.map((point) => point.gross_sales),
    ...(compare
      ? previous.map((point) => point.gross_sales)
      : [0]),
    0
  )
  const revenueCeiling = niceMax(maxRevenue)
  const maxOrders = Math.max(
    ...current.map((point) => point.paid_orders),
    1
  )

  const xFor = (index: number) => {
    if (current.length <= 1) return width - padRight - plotWidth / 2
    const ratio = index / (current.length - 1)
    // RTL: the oldest bucket is on the right, newest on the left.
    return width - padRight - ratio * plotWidth
  }
  const yRevenue = (value: number) =>
    baseline - (value / revenueCeiling) * plotHeight

  const revenuePath = current
    .map(
      (point, index) =>
        `${index === 0 ? "M" : "L"}${xFor(index).toFixed(2)} ${yRevenue(
          point.gross_sales
        ).toFixed(2)}`
    )
    .join(" ")

  const areaPath =
    current.length > 0
      ? `${revenuePath} L${xFor(current.length - 1).toFixed(
          2
        )} ${baseline} L${xFor(0).toFixed(2)} ${baseline} Z`
      : ""

  const previousPath =
    compare && previous.length
      ? previous
          .map(
            (point, index) =>
              `${index === 0 ? "M" : "L"}${xFor(index).toFixed(
                2
              )} ${yRevenue(point.gross_sales).toFixed(2)}`
          )
          .join(" ")
      : ""

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map(
    (ratio) => revenueCeiling * ratio
  )
  const xTickIndices = Array.from(
    new Set(
      current.length <= 6
        ? current.map((_point, index) => index)
        : [0, 1, 2, 3, 4, 5].map((step) =>
            Math.round((step / 5) * (current.length - 1))
          )
    )
  )

  const activePoint =
    activeIndex !== null ? current[activeIndex] : null
  const previousPoint =
    activeIndex !== null ? previous[activeIndex] : null

  const handleMouseMove = (event: MouseEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    if (rect.width <= 0 || current.length === 0) return
    const relativeX = event.clientX - rect.left
    const svgX = (relativeX / rect.width) * width
    const ratio = Math.min(
      1,
      Math.max(0, (width - padRight - svgX) / plotWidth)
    )
    const index = Math.round(ratio * (current.length - 1))
    setActiveIndex(index)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!current.length) return
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return
    event.preventDefault()
    setActiveIndex((previousIndex) => {
      const base = previousIndex === null ? 0 : previousIndex
      // In RTL the right side holds older data; ArrowLeft advances in time.
      const delta = event.key === "ArrowLeft" ? 1 : -1
      return Math.min(current.length - 1, Math.max(0, base + delta))
    })
  }

  const activeX = activeIndex !== null ? xFor(activeIndex) : 0
  const tooltipWidth = 190
  const tooltipHeight = previousPoint ? 96 : 78
  const tooltipX = Math.min(
    width - tooltipWidth - 8,
    Math.max(8, activeX - tooltipWidth / 2)
  )
  const tooltipY = padTop + 4

  const barWidth = Math.max(
    3,
    Math.min(10, (plotWidth / Math.max(current.length, 1)) * 0.35)
  )

  const summary = `مخطط الإيرادات والطلبات: إجمالي الإيرادات ${formatAED(
    current.reduce((sum, point) => sum + point.gross_sales, 0)
  )} وعدد الطلبات ${formatNumber(
    current.reduce((sum, point) => sum + point.paid_orders, 0)
  )}.`

  return (
    <div
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onFocus={() => {
        if (activeIndex === null) setActiveIndex(0)
      }}
      onBlur={() => setActiveIndex(null)}
      className="rounded-md outline-none focus-visible:shadow-borders-interactive-with-focus"
      aria-label={summary}
      role="group"
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full"
        role="img"
        aria-label={summary}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setActiveIndex(null)}
      >
        {yTicks.map((tick) => {
          const y = yRevenue(tick)
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                className="text-ui-border-base"
                stroke="currentColor"
                strokeOpacity={0.65}
                strokeWidth={1}
              />
              <text
                x={width - padRight + 8}
                y={y + 3}
                textAnchor="start"
                className="fill-current text-ui-fg-muted"
                fontSize={10}
              >
                {formatNumber(Math.round(tick))}
              </text>
            </g>
          )
        })}

        {current.map((point, index) => {
          const barHeight =
            (point.paid_orders / maxOrders) * plotHeight * 0.55
          return (
            <rect
              key={`orders-${point.bucket}`}
              x={xFor(index) - barWidth / 2}
              y={baseline - barHeight}
              width={barWidth}
              height={barHeight}
              rx={2}
              className="text-ui-tag-green-icon"
              fill="currentColor"
              fillOpacity={0.22}
            />
          )
        })}

        {areaPath ? (
          <path
            d={areaPath}
            className="text-ui-fg-interactive"
            fill="currentColor"
            fillOpacity={0.08}
          />
        ) : null}

        {previousPath ? (
          <path
            d={previousPath}
            fill="none"
            className="text-ui-fg-muted"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeDasharray="5 5"
          />
        ) : null}

        <path
          d={revenuePath}
          fill="none"
          className="text-ui-fg-interactive"
          stroke="currentColor"
          strokeWidth={2.25}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {activePoint && activeIndex !== null ? (
          <g>
            <line
              x1={activeX}
              x2={activeX}
              y1={padTop}
              y2={baseline}
              className="text-ui-border-base"
              stroke="currentColor"
              strokeOpacity={0.7}
              strokeWidth={1}
            />
            <circle
              cx={activeX}
              cy={yRevenue(activePoint.gross_sales)}
              r={4}
              className="text-ui-fg-interactive"
              fill="currentColor"
            />
          </g>
        ) : null}

        {xTickIndices.map((index) => (
          <text
            key={`x-${current[index]?.bucket ?? index}`}
            x={xFor(index)}
            y={height - 10}
            textAnchor="middle"
            className="fill-current text-ui-fg-muted"
            fontSize={10}
          >
            {shortBucketLabel(
              current[index]?.bucket ?? "",
              granularity
            )}
          </text>
        ))}

        {activePoint && activeIndex !== null ? (
          <g pointerEvents="none">
            <rect
              x={tooltipX}
              y={tooltipY}
              width={tooltipWidth}
              height={tooltipHeight}
              rx={8}
              fill="var(--bg-base)"
              stroke="var(--border-base)"
              strokeWidth={1}
            />
            <g direction="rtl">
              <text
                x={tooltipX + tooltipWidth - 10}
                y={tooltipY + 18}
                textAnchor="end"
                className="fill-current text-ui-fg-base"
                fontSize={11}
                fontWeight={600}
              >
                {longBucketLabel(activePoint.bucket, granularity)}
              </text>
              <text
                x={tooltipX + tooltipWidth - 10}
                y={tooltipY + 36}
                textAnchor="end"
                className="fill-current text-ui-fg-subtle"
                fontSize={11}
              >
                {`الإيراد: ${formatAED(activePoint.gross_sales)}`}
              </text>
              <text
                x={tooltipX + tooltipWidth - 10}
                y={tooltipY + 52}
                textAnchor="end"
                className="fill-current text-ui-fg-subtle"
                fontSize={11}
              >
                {`الطلبات: ${formatNumber(activePoint.paid_orders)}`}
              </text>
              {previousPoint ? (
                <text
                  x={tooltipX + tooltipWidth - 10}
                  y={tooltipY + 68}
                  textAnchor="end"
                  className="fill-current text-ui-fg-muted"
                  fontSize={10}
                >
                  {`الفترة السابقة: ${formatAED(previousPoint.gross_sales)}`}
                </text>
              ) : null}
            </g>
          </g>
        ) : null}
      </svg>
    </div>
  )
}
