import { Skeleton, clx } from "@medusajs/ui"
import { LoadingRegion } from "../ui/states"

export function KpiCardsSkeleton() {
  return (
    <LoadingRegion className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={index}
          className="space-y-3 rounded-lg border border-ui-border-base bg-ui-bg-base p-4 md:p-5"
        >
          <Skeleton className="h-3 w-24" />
          <div className="flex items-end justify-between gap-3">
            <Skeleton className="h-7 w-28" />
            <Skeleton className="h-8 w-24" />
          </div>
          <Skeleton className="h-3 w-40" />
        </div>
      ))}
    </LoadingRegion>
  )
}

export function ChartSkeleton({
  className,
}: {
  className?: string
}) {
  return (
    <LoadingRegion
      className={clx("flex h-[240px] flex-col justify-end gap-2", className)}
    >
      <div className="flex flex-1 items-end gap-2">
        {[
          "h-[45%]",
          "h-[70%]",
          "h-[55%]",
          "h-[85%]",
          "h-[60%]",
          "h-[92%]",
          "h-[75%]",
        ].map((heightClass, index) => (
          <Skeleton
            key={index}
            className={clx("flex-1 rounded-t-sm", heightClass)}
          />
        ))}
      </div>
      <Skeleton className="h-3 w-full" />
    </LoadingRegion>
  )
}

export function ListSkeleton({
  rows = 4,
  className,
}: {
  rows?: number
  className?: string
}) {
  return (
    <LoadingRegion className={clx("space-y-3", className)}>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-3">
          <Skeleton className="h-8 w-8 shrink-0 rounded-md" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Skeleton className="h-3 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className="h-3 w-16" />
        </div>
      ))}
    </LoadingRegion>
  )
}

export function TableRowsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <ListSkeleton rows={rows} />
  )
}
