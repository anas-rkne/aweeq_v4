import { clx } from "@medusajs/ui"
import type { ReactNode } from "react"

export function TechnicalValue({
  children,
  className,
  title,
}: {
  children?: ReactNode
  className?: string
  title?: string
}) {
  if (children === null || children === undefined || children === "") {
    return <span className="text-ui-fg-muted">—</span>
  }

  return (
    <bdi
      dir="ltr"
      title={title}
      className={clx(
        "studio-mono inline-block max-w-full truncate whitespace-nowrap align-bottom text-xs text-ui-fg-subtle",
        className
      )}
    >
      {children}
    </bdi>
  )
}
