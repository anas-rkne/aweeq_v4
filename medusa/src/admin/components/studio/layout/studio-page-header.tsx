import { Heading, Text, clx } from "@medusajs/ui"
import type { ReactNode } from "react"
import { Link } from "react-router-dom"

export type StudioCrumb = {
  label: string
  to?: string
}

export function StudioPageHeader({
  title,
  description,
  breadcrumbs,
  actions,
  badge,
  className,
}: {
  title: string
  description?: ReactNode
  breadcrumbs?: StudioCrumb[]
  actions?: ReactNode
  badge?: ReactNode
  className?: string
}) {
  return (
    <header
      className={clx(
        "flex flex-col gap-4 md:flex-row md:items-start md:justify-between",
        className
      )}
    >
      <div className="min-w-0 space-y-2">
        {breadcrumbs && breadcrumbs.length > 0 ? (
          <nav aria-label="مسار التنقل">
            <ol className="flex flex-wrap items-center gap-1 text-xs text-ui-fg-subtle">
              {breadcrumbs.map((crumb, index) => {
                const isLast = index === breadcrumbs.length - 1
                return (
                  <li
                    key={`${crumb.label}-${index}`}
                    className="flex items-center gap-1"
                  >
                    {index > 0 ? <span aria-hidden="true">/</span> : null}
                    {crumb.to && !isLast ? (
                      <Link
                        to={crumb.to}
                        className="rounded-sm outline-none hover:text-ui-fg-base focus-visible:shadow-borders-interactive-with-focus"
                      >
                        {crumb.label}
                      </Link>
                    ) : (
                      <span
                        aria-current={isLast ? "page" : undefined}
                        className={isLast ? "text-ui-fg-subtle" : undefined}
                      >
                        {crumb.label}
                      </span>
                    )}
                  </li>
                )
              })}
            </ol>
          </nav>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <Heading level="h1" className="text-ui-fg-base">
            {title}
          </Heading>
          {badge}
        </div>

        {description ? (
          <Text size="small" className="text-ui-fg-subtle">
            {description}
          </Text>
        ) : null}
      </div>

      {actions ? (
        <div className="flex flex-wrap items-center gap-2 md:justify-end">
          {actions}
        </div>
      ) : null}
    </header>
  )
}
