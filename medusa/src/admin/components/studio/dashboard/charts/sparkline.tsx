import { clx } from "@medusajs/ui"

export function Sparkline({
  values,
  className,
}: {
  values: number[]
  className?: string
}) {
  const data = values.length ? values : [0, 0]
  const width = 140
  const height = 36
  const pad = 3
  const max = Math.max(...data)
  const min = Math.min(...data)
  const span = max - min || 1
  const points = data.map((value, index) => {
    const ratio = data.length === 1 ? 0.5 : index / (data.length - 1)
    // RTL: earlier values sit on the right, newer values on the left.
    const x = width - pad - ratio * (width - pad * 2)
    const y = height - pad - ((value - min) / span) * (height - pad * 2)
    return { x, y }
  })
  const path = points
    .map(
      (point, index) =>
        `${index === 0 ? "M" : "L"}${point.x.toFixed(2)} ${point.y.toFixed(2)}`
    )
    .join(" ")

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className={clx("h-9 w-full text-ui-fg-interactive", className)}
    >
      <path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}
