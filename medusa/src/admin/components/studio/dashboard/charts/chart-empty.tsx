import { Text } from "@medusajs/ui"

export function ChartEmpty({
  message = "لا توجد بيانات لعرضها في هذه الفترة.",
}: {
  message?: string
}) {
  return (
    <div className="flex h-[220px] flex-col items-center justify-center gap-2 rounded-md border border-ui-border-base bg-ui-bg-subtle px-4 text-center">
      <Text size="small" className="text-ui-fg-subtle">
        {message}
      </Text>
    </div>
  )
}
