import { MagnifyingGlassMini, Spinner, XMarkMini } from "@medusajs/icons"
import { Button, Input, Label, Text, clx } from "@medusajs/ui"
import { useId, type KeyboardEventHandler, type ReactNode } from "react"

export function StudioSearchInput({
  id,
  label,
  value,
  onChange,
  onClear,
  onKeyDown,
  placeholder,
  isFetching,
  clearLabel = "مسح البحث",
  className,
}: {
  id?: string
  label: string
  value: string
  onChange: (value: string) => void
  onClear: () => void
  onKeyDown?: KeyboardEventHandler<HTMLInputElement>
  placeholder?: string
  isFetching?: boolean
  clearLabel?: string
  className?: string
}) {
  const generatedId = useId()
  const inputId = id ?? generatedId

  return (
    <div className={clx("flex min-w-0 flex-col gap-1.5", className)}>
      <Label
        htmlFor={inputId}
        size="small"
        weight="plus"
        className="text-ui-fg-base"
      >
        {label}
      </Label>
      <div className="relative">
        <MagnifyingGlassMini
          aria-hidden="true"
          className="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 text-ui-fg-muted"
        />
        <Input
          id={inputId}
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          className="ps-8 pe-8"
        />
        {isFetching ? (
          <Spinner
            aria-hidden="true"
            className="pointer-events-none absolute end-9 top-1/2 -translate-y-1/2 animate-spin text-ui-fg-muted"
          />
        ) : null}
        {value ? (
          <button
            type="button"
            aria-label={clearLabel}
            onClick={onClear}
            className="absolute end-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-ui-fg-muted outline-none transition-colors hover:bg-ui-bg-component hover:text-ui-fg-base focus-visible:shadow-borders-interactive-with-focus"
          >
            <XMarkMini />
          </button>
        ) : null}
      </div>
    </div>
  )
}

export function FilterBar({
  children,
  summary,
  actions,
  isFetching,
  onClear,
  hasActiveFilters,
  clearLabel = "مسح الكل",
}: {
  children: ReactNode
  summary?: ReactNode
  actions?: ReactNode
  isFetching?: boolean
  onClear?: () => void
  hasActiveFilters?: boolean
  clearLabel?: string
}) {
  return (
    <div
      className="rounded-lg border border-ui-border-base bg-ui-bg-base p-4"
      aria-busy={isFetching || undefined}
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
        <div className="flex min-w-0 flex-1 flex-col gap-3 md:flex-row md:items-end">
          {children}
        </div>
        {actions ? (
          <div className="flex items-center gap-2">{actions}</div>
        ) : null}
      </div>
      {summary || hasActiveFilters || isFetching ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-ui-border-base pt-3">
          <Text size="xsmall" className="text-ui-fg-subtle">
            {summary}
          </Text>
          <div className="flex items-center gap-2">
            {isFetching ? (
              <span className="inline-flex items-center gap-1 text-xs text-ui-fg-subtle">
                <Spinner className="animate-spin" />
                جارٍ التحديث…
              </span>
            ) : null}
            {hasActiveFilters && onClear ? (
              <Button
                type="button"
                size="small"
                variant="transparent"
                onClick={onClear}
              >
                {clearLabel}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}
