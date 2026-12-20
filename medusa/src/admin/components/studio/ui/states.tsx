import { NoRecords, NoResults } from "@medusajs/dashboard/components"
import { Alert, Button, Skeleton, Text, clx } from "@medusajs/ui"
import type { ReactNode } from "react"
import { toArabicError } from "../lib/errors"

export function LoadingRegion({
  children,
  className,
  label = "جارٍ التحميل…",
}: {
  children: ReactNode
  className?: string
  label?: string
}) {
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  )
}

export function TableSkeleton({
  rows = 5,
  columns = 5,
  className,
}: {
  rows?: number
  columns?: number
  className?: string
}) {
  return (
    <LoadingRegion
      className={clx(
        "overflow-hidden rounded-lg border border-ui-border-base bg-ui-bg-base",
        className
      )}
    >
      <div className="flex items-center gap-4 border-b border-ui-border-base bg-ui-bg-subtle px-4 py-3">
        {Array.from({ length: columns }).map((_, index) => (
          <Skeleton
            key={index}
            className={index === 0 ? "h-4 w-40" : "h-4 flex-1"}
          />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div
          key={rowIndex}
          className="flex items-center gap-4 border-b border-ui-border-base px-4 py-3 last:border-b-0"
        >
          {Array.from({ length: columns }).map((_, colIndex) => (
            <Skeleton
              key={colIndex}
              className={colIndex === 0 ? "h-4 w-40" : "h-4 flex-1"}
            />
          ))}
        </div>
      ))}
    </LoadingRegion>
  )
}

export function CardsSkeleton({
  count = 4,
  className,
}: {
  count?: number
  className?: string
}) {
  return (
    <LoadingRegion
      className={clx("grid gap-4 sm:grid-cols-2 lg:grid-cols-3", className)}
    >
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="space-y-3 rounded-lg border border-ui-border-base bg-ui-bg-base p-4"
        >
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-2/3" />
        </div>
      ))}
    </LoadingRegion>
  )
}

export function ErrorState({
  title,
  message,
  details,
  onRetry,
  retryLabel = "إعادة المحاولة",
  className,
}: {
  title?: string
  message: string
  details?: string
  onRetry?: () => void
  retryLabel?: string
  className?: string
}) {
  return (
    <Alert variant="error" role="alert" className={className}>
      <div className="flex flex-col gap-2">
        {title ? (
          <Text size="small" weight="plus" className="text-ui-fg-base">
            {title}
          </Text>
        ) : null}
        <Text size="small" className="text-ui-fg-subtle">
          {message}
        </Text>
        {details ? (
          <details className="text-xs text-ui-fg-subtle">
            <summary className="cursor-pointer select-none">
              تفاصيل تقنية
            </summary>
            <p
              dir="ltr"
              className="studio-mono mt-1 whitespace-pre-wrap break-words text-start text-xs"
            >
              {details}
            </p>
          </details>
        ) : null}
        {onRetry ? (
          <div>
            <Button
              type="button"
              size="small"
              variant="secondary"
              onClick={onRetry}
            >
              {retryLabel}
            </Button>
          </div>
        ) : null}
      </div>
    </Alert>
  )
}

type EmptyAction = {
  label: string
  to?: string
  onClick?: () => void
}

export function EmptyState({
  title,
  message,
  action,
  className,
}: {
  title: string
  message: string
  action?: EmptyAction
  className?: string
}) {
  if (action?.to && !action.onClick) {
    return (
      <NoRecords
        title={title}
        message={message}
        action={{ to: action.to, label: action.label }}
        className={clx("h-auto min-h-[180px] py-6", className)}
      />
    )
  }

  return (
    <div
      className={clx(
        "flex flex-col items-center justify-center gap-3 px-4 py-8",
        className
      )}
    >
      <NoRecords
        title={title}
        message={message}
        className="h-auto min-h-0 py-0"
      />
      {action?.onClick ? (
        <Button
          type="button"
          size="small"
          variant="secondary"
          onClick={action.onClick}
        >
          {action.label}
        </Button>
      ) : null}
    </div>
  )
}

export function NoResultsState({
  title,
  message,
  actionLabel,
  onAction,
  className,
}: {
  title: string
  message: string
  actionLabel?: string
  onAction?: () => void
  className?: string
}) {
  return (
    <div
      className={clx(
        "flex flex-col items-center justify-center gap-3 py-4",
        className
      )}
    >
      <NoResults
        title={title}
        message={message}
        className="h-auto min-h-[180px] py-4"
      />
      {actionLabel && onAction ? (
        <Button
          type="button"
          size="small"
          variant="secondary"
          onClick={onAction}
        >
          {actionLabel}
        </Button>
      ) : null}
    </div>
  )
}

/** Small section-level alert that keeps the section's content visible. */
export function SectionError({
  error,
  onRetry,
  className,
}: {
  error: { message: string; details?: string }
  onRetry?: () => void
  className?: string
}) {
  return (
    <ErrorState
      message={error.message}
      details={error.details}
      onRetry={onRetry}
      className={className}
    />
  )
}

export function QueryError({
  error,
  title,
  onRetry,
  className,
}: {
  error: unknown
  title?: string
  onRetry?: () => void
  className?: string
}) {
  const info = toArabicError(error)
  return (
    <ErrorState
      title={title}
      message={info.message}
      details={info.details}
      onRetry={onRetry}
      className={className}
    />
  )
}
