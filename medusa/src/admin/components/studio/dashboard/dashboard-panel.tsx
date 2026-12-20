import { Heading, Text, clx } from "@medusajs/ui"
import type { ReactNode } from "react"

export function DashboardPanel({
  title,
  description,
  actions,
  children,
  className,
  ariaBusy,
}: {
  title: string
  description?: ReactNode
  actions?: ReactNode
  children: ReactNode
  className?: string
  ariaBusy?: boolean
}) {
  return (
    <section
      aria-busy={ariaBusy || undefined}
      className={clx(
        "flex min-w-0 flex-col gap-4 rounded-lg border border-ui-border-base bg-ui-bg-base p-4 md:p-6",
        className
      )}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <Heading level="h2" className="text-ui-fg-base">
            {title}
          </Heading>
          {description ? (
            <Text size="xsmall" className="text-ui-fg-subtle">
              {description}
            </Text>
          ) : null}
        </div>
        {actions ? (
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        ) : null}
      </header>
      <div className="min-w-0 flex-1">{children}</div>
    </section>
  )
}
