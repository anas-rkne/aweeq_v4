import { Badge, clx } from "@medusajs/ui"
import type { StatusMeta } from "../lib/labels"
import { TechnicalValue } from "./technical-value"

export function StudioStatusBadge({
  meta,
  size = "2xsmall",
  className,
}: {
  meta: StatusMeta
  size?: "2xsmall" | "xsmall" | "small"
  className?: string
}) {
  return (
    <span className={clx("inline-flex flex-wrap items-center gap-1", className)}>
      <Badge color={meta.tone} size={size} rounded="full">
        {meta.label}
      </Badge>
      {!meta.known && meta.raw ? <TechnicalValue>{meta.raw}</TechnicalValue> : null}
    </span>
  )
}
