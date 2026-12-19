import { Button, InlineTip, Input, Skeleton, Text, toast } from "@medusajs/ui"
import { useId, useState } from "react"
import { studioFetch } from "../api"
import { useStudioQuery } from "../hooks/use-studio-query"
import { formatNumber } from "../lib/format"
import { serialStatusMeta } from "../lib/labels"
import { ConfirmPrompt } from "../ui/confirm-prompt"
import { StudioFieldGroup } from "../ui/form-field"
import { EmptyState } from "../ui/states"
import { StudioStatusBadge } from "../ui/status-badge"
import { TechnicalValue } from "../ui/technical-value"
import type { CoreVariant, VariantProfile } from "./types"

type SerialStatusRow = {
  status: string
  count: string | number
}

type SerialStatusResponse = {
  variant_id?: string
  by_status?: SerialStatusRow[]
}

type SerialSample = {
  serial: string
  edition_number: number
}

type GenerateResult = {
  generated?: number
  total?: number
  skipped?: boolean
  sample?: SerialSample[]
}

function SerialCard({
  variant,
  index,
  title,
}: {
  variant: VariantProfile
  index: number
  title: string
}) {
  const variantId = String(variant.variant_id)
  const [editionSize, setEditionSize] = useState(
    String(variant.edition_size ?? 500)
  )
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [lastSample, setLastSample] = useState<SerialSample[]>([])
  const sizeId = useId()

  const statusQuery = useStudioQuery<SerialStatusResponse>(
    ["serials", variantId],
    (signal) =>
      studioFetch<SerialStatusResponse>(
        `/admin/threeweeq/serials?variant_id=${encodeURIComponent(variantId)}`,
        { signal }
      )
  )

  const rows = statusQuery.data?.by_status ?? []
  const total = rows.reduce((sum, row) => sum + Number(row.count ?? 0), 0)
  const parsedSize = Number(editionSize.trim())

  function requestGenerate() {
    if (
      !/^\d+$/.test(editionSize.trim()) ||
      !Number.isInteger(parsedSize) ||
      parsedSize <= 0
    ) {
      setFieldError("حجم الإصدار يجب أن يكون رقماً صحيحاً موجباً.")
      return
    }
    setFieldError(null)
    setConfirmOpen(true)
  }

  async function confirmGenerate() {
    const result = await studioFetch<GenerateResult>(
      "/admin/threeweeq/serials",
      {
        method: "POST",
        body: JSON.stringify({
          variant_id: variantId,
          edition_size: parsedSize,
        }),
      }
    )

    if (Array.isArray(result.sample)) {
      setLastSample(result.sample)
    }

    if (result.skipped) {
      toast.info(
        `الأرقام مولّدة مسبقاً لهذا الإصدار (${formatNumber(result.total ?? 0)}).`
      )
    } else {
      toast.success(
        `تم توليد ${formatNumber(result.generated ?? 0)} رقماً تسلسلياً.`
      )
    }

    await statusQuery.reload()
  }

  return (
    <article className="space-y-4 rounded-lg border border-ui-border-base bg-ui-bg-base p-4 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <Text size="small" weight="plus" className="text-ui-fg-base">
            {title}
          </Text>
          <div className="flex flex-wrap items-center gap-1 text-xs text-ui-fg-subtle">
            <span>معرّف النسخة:</span>
            <TechnicalValue>{variantId}</TechnicalValue>
          </div>
        </div>
        <Text size="xsmall" className="studio-num text-ui-fg-muted">
          #{formatNumber(index + 1)}
        </Text>
      </div>

      {statusQuery.isLoading && !statusQuery.data ? (
        <div
          className="flex flex-wrap items-center gap-2"
          role="status"
          aria-busy="true"
        >
          <span className="sr-only">جارٍ التحميل…</span>
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
      ) : null}

      {!statusQuery.data && statusQuery.error && !statusQuery.isLoading ? (
        <div className="flex flex-wrap items-center gap-2 text-xs text-ui-fg-subtle">
          <span>تعذّر تحميل حالة الأرقام</span>
          <button
            type="button"
            onClick={() => void statusQuery.reload()}
            className="cursor-pointer text-ui-fg-interactive underline-offset-2 outline-none hover:underline focus-visible:underline"
          >
            إعادة المحاولة
          </button>
        </div>
      ) : null}

      {statusQuery.data ? (
        <>
          {statusQuery.error ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-ui-fg-subtle">
              <span>تعذّر تحديث حالة الأرقام</span>
              <button
                type="button"
                onClick={() => void statusQuery.reload()}
                className="cursor-pointer text-ui-fg-interactive underline-offset-2 outline-none hover:underline focus-visible:underline"
              >
                إعادة المحاولة
              </button>
            </div>
          ) : null}

          {total > 0 ? (
            <div className="space-y-3">
              <Text size="small" className="studio-num text-ui-fg-subtle">
                تم توليد أرقام هذا الإصدار ({formatNumber(total)}).
              </Text>
              <div className="flex flex-wrap items-center gap-3">
                {rows.map((row, rowIndex) => (
                  <span
                    key={`${row.status}-${rowIndex}`}
                    className="inline-flex items-center gap-1.5"
                  >
                    <StudioStatusBadge
                      meta={serialStatusMeta(String(row.status))}
                    />
                    <Text
                      size="xsmall"
                      className="studio-num text-ui-fg-subtle"
                    >
                      {formatNumber(row.count)}
                    </Text>
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <Text size="xsmall" className="text-ui-fg-subtle">
                لا توجد أرقام مولّدة بعد لهذا المتغير.
              </Text>
              <div className="flex flex-wrap items-end gap-3">
                <StudioFieldGroup
                  id={sizeId}
                  label="حجم الإصدار"
                  required
                  error={fieldError}
                  className="w-full sm:w-56"
                >
                  <Input
                    id={sizeId}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    step={1}
                    value={editionSize}
                    onChange={(event) => {
                      setEditionSize(event.target.value)
                      if (fieldError) setFieldError(null)
                    }}
                    aria-invalid={Boolean(fieldError) || undefined}
                  />
                </StudioFieldGroup>
                <Button
                  type="button"
                  variant="primary"
                  onClick={requestGenerate}
                  className="min-h-11 md:min-h-0"
                >
                  توليد الأرقام
                </Button>
              </div>
            </div>
          )}

          {lastSample.length > 0 ? (
            <div className="space-y-1.5">
              <Text size="xsmall" weight="plus" className="text-ui-fg-subtle">
                أول الأرقام المولّدة
              </Text>
              <ul className="flex flex-wrap gap-2">
                {lastSample.slice(0, 5).map((row, sampleIndex) => (
                  <li
                    key={`${row.serial}-${sampleIndex}`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-ui-border-base bg-ui-bg-subtle px-2 py-1"
                  >
                    <TechnicalValue>{row.serial}</TechnicalValue>
                    <bdi
                      dir="ltr"
                      className="studio-mono text-xs text-ui-fg-muted"
                    >
                      #{String(row.edition_number).padStart(4, "0")}
                    </bdi>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      ) : null}

      {confirmOpen ? (
        <ConfirmPrompt
          open
          onOpenChange={setConfirmOpen}
          variant="confirmation"
          title={`توليد ${formatNumber(parsedSize)} رقماً تسلسلياً للمتغير «${title}»؟`}
          description={`ستُنشأ أرقام إصدار متسلسلة من 1 إلى ${formatNumber(
            parsedSize
          )}. لا توجد حالياً واجهة لحذف الأرقام المولّدة من الاستوديو.`}
          confirmLabel="توليد الأرقام"
          pendingLabel="جارٍ توليد الأرقام…"
          onConfirm={confirmGenerate}
        />
      ) : null}
    </article>
  )
}

export function ProductSerialsTab({
  variantProfiles,
  coreVariants,
  onGoBasic,
}: {
  variantProfiles: VariantProfile[]
  coreVariants: CoreVariant[]
  onGoBasic: () => void
}) {
  const serialized = variantProfiles.filter((profile) =>
    Boolean(profile.is_serialized)
  )

  return (
    <div className="space-y-4">
      <InlineTip label="الأرقام التسلسلية" variant="info">
        تغطي الأرقام قطع الإصدار المرقّم. يتم التوليد مرة واحدة لكل متغير،
        والكمية المتاحة في المتجر تُحسب من الأرقام لا من مخزون الرف.
      </InlineTip>

      {serialized.length === 0 ? (
        <div className="rounded-lg border border-ui-border-base bg-ui-bg-base">
          <EmptyState
            title="الترقيم التسلسلي غير مفعّل لهذا المنتج"
            message="فعّل «إصدار مرقّم بأرقام تسلسلية» من تبويب الأساسي لبدء إدارة الأرقام."
            action={{ label: "الذهاب إلى الأساسي", onClick: onGoBasic }}
          />
        </div>
      ) : (
        <div className="space-y-4">
          {serialized.map((profile, index) => {
            const coreVariant = coreVariants.find(
              (variant) => String(variant.id) === String(profile.variant_id)
            )
            const title =
              coreVariant?.title?.trim() ||
              `المتغير ${formatNumber(index + 1)}`
            return (
              <SerialCard
                key={String(profile.variant_id)}
                variant={profile}
                index={index}
                title={title}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}
