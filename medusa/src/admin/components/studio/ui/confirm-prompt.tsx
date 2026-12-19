import { Spinner } from "@medusajs/icons"
import { Prompt } from "@medusajs/ui"
import { useEffect, useState } from "react"
import { toArabicError } from "../lib/errors"

export type ConfirmPromptProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmLabel: string
  cancelLabel?: string
  pendingLabel?: string
  variant?: "danger" | "confirmation"
  onConfirm: () => Promise<void> | void
}

export function ConfirmPrompt({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = "إلغاء",
  pendingLabel = "جارٍ التنفيذ…",
  variant = "danger",
  onConfirm,
}: ConfirmPromptProps) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<{
    message: string
    details?: string
  } | null>(null)

  useEffect(() => {
    if (!open) {
      setPending(false)
      setError(null)
    }
  }, [open])

  async function handleConfirm() {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      await onConfirm()
      setPending(false)
      onOpenChange(false)
    } catch (confirmError) {
      setPending(false)
      setError(toArabicError(confirmError))
    }
  }

  return (
    <Prompt
      variant={variant}
      open={open}
      onOpenChange={(next) => {
        if (pending && !next) return
        if (!next) onOpenChange(false)
      }}
    >
      <Prompt.Content
        dir="rtl"
        lang="ar"
        className="studio-portal"
        onEscapeKeyDown={(event) => {
          if (pending) event.preventDefault()
        }}
      >
        <Prompt.Header>
          <Prompt.Title>{title}</Prompt.Title>
          <Prompt.Description>{description}</Prompt.Description>
        </Prompt.Header>

        {error ? (
          <div role="alert" className="px-6 pt-3">
            <div className="rounded-md border border-ui-border-base bg-ui-bg-subtle p-3">
              <p className="text-sm text-ui-fg-error">{error.message}</p>
              {error.details ? (
                <details className="mt-1 text-xs text-ui-fg-subtle">
                  <summary className="cursor-pointer select-none">
                    تفاصيل تقنية
                  </summary>
                  <p
                    dir="ltr"
                    className="studio-mono mt-1 whitespace-pre-wrap break-words text-start text-xs"
                  >
                    {error.details}
                  </p>
                </details>
              ) : null}
            </div>
          </div>
        ) : null}

        <Prompt.Footer>
          <Prompt.Cancel type="button" disabled={pending}>
            {cancelLabel}
          </Prompt.Cancel>
          <Prompt.Action
            type="button"
            disabled={pending}
            aria-busy={pending || undefined}
            onClick={(event) => {
              event.preventDefault()
              void handleConfirm()
            }}
          >
            {pending ? <Spinner className="animate-spin" /> : null}
            <span>{pending ? pendingLabel : confirmLabel}</span>
          </Prompt.Action>
        </Prompt.Footer>
      </Prompt.Content>
    </Prompt>
  )
}
