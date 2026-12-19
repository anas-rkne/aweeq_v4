import { clx } from "@medusajs/ui"

export function MediaThumb({
  src,
  alt,
  className,
}: {
  src?: string | null
  alt: string
  className?: string
}) {
  if (!src) {
    return (
      <div
        className={clx(
          "flex aspect-[4/3] w-full items-center justify-center rounded-md border border-ui-border-base bg-ui-bg-component text-ui-fg-muted",
          className
        )}
      >
        —
      </div>
    )
  }

  return (
    <div
      className={clx(
        "aspect-[4/3] w-full overflow-hidden rounded-md border border-ui-border-base bg-ui-bg-component",
        className
      )}
    >
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover"
      />
    </div>
  )
}
