import { PlusMini } from "@medusajs/icons"
import {
  Badge,
  Button,
  Heading,
  Input,
  Text,
  Tooltip,
  toast,
} from "@medusajs/ui"
import { useEffect, useId, useRef, useState } from "react"
import { studioFetch } from "../api"
import { toArabicError } from "../lib/errors"
import { formatNumber } from "../lib/format"
import { variantStockMeta } from "../lib/labels"
import { ConfirmPrompt } from "../ui/confirm-prompt"
import { StudioFieldGroup } from "../ui/form-field"
import { EmptyState, ErrorState } from "../ui/states"
import { StudioStatusBadge } from "../ui/status-badge"
import type { CoreVariant } from "./types"
import { aedPriceOf, stockValueOf } from "./types"
import { VariantAddModal } from "./variant-add-modal"

type VariantDraft = {
  title: string
  price: string
  sku: string
  stock: string
}

function serverDraft(variant: CoreVariant): VariantDraft {
  return {
    title: variant.title ?? "",
    price: aedPriceOf(variant),
    sku: variant.sku ?? "",
    stock: stockValueOf(variant),
  }
}

function VariantRow({
  productId,
  variant,
  isSerialized,
  canDelete,
  onSaved,
  onSaveError,
  onRequestDelete,
}: {
  productId: string
  variant: CoreVariant
  isSerialized: boolean
  canDelete: boolean
  onSaved: () => Promise<void> | void
  onSaveError: (variantName: string, error: unknown) => void
  onRequestDelete: (variant: CoreVariant) => void
}) {
  const server = serverDraft(variant)
  const serverKey = JSON.stringify(server)
  const [draft, setDraft] = useState<VariantDraft>(server)
  const [errors, setErrors] = useState<{ price?: string; stock?: string }>({})
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)

  useEffect(() => {
    setDraft(serverDraft(variant))
    setErrors({})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variant.id, serverKey])

  const dirty = JSON.stringify(draft) !== serverKey
  const variantName = variant.title?.trim() || "متغير بلا اسم"
  const stockMeta = variantStockMeta(variant, isSerialized)

  const titleId = useId()
  const priceId = useId()
  const skuId = useId()
  const stockId = useId()

  function updateDraft(patch: Partial<VariantDraft>) {
    setDraft((previous) => ({ ...previous, ...patch }))
  }

  function handleCancel() {
    setDraft(serverDraft(variant))
    setErrors({})
  }

  async function handleSave() {
    if (savingRef.current) return
    const nextErrors: { price?: string; stock?: string } = {}
    const priceText = draft.price.trim()
    if (
      !priceText ||
      !Number.isFinite(Number(priceText)) ||
      Number(priceText) <= 0
    ) {
      nextErrors.price = "السعر يجب أن يكون رقماً أكبر من صفر."
    }

    const stockText = draft.stock.trim()
    if (!isSerialized && stockText !== "" && !/^\d+$/.test(stockText)) {
      nextErrors.stock = "الكمية يجب أن تكون صفراً أو رقماً صحيحاً موجباً."
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    savingRef.current = true
    setSaving(true)
    setErrors({})

    try {
      const body: Record<string, unknown> = {
        title: draft.title,
        sku: draft.sku,
        price: Number(priceText),
      }
      if (!isSerialized) {
        body.stock_quantity = stockText === "" ? null : Number(stockText)
      }
      await studioFetch(
        `/admin/threeweeq/products/${productId}/variants/${variant.id}`,
        {
          method: "PUT",
          body: JSON.stringify(body),
        }
      )
      toast.success("تم حفظ المتغير")
      await onSaved()
    } catch (error) {
      onSaveError(variantName, error)
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  return (
    <div
      className="space-y-3 border-t border-ui-border-base pt-4 first:border-t-0 first:pt-0"
      aria-busy={saving || undefined}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Text size="small" weight="plus" className="text-ui-fg-base">
            {variantName}
          </Text>
          {isSerialized ? (
            <Badge color="grey" size="2xsmall" rounded="full">
              مرقّم
            </Badge>
          ) : null}
          {stockMeta ? <StudioStatusBadge meta={stockMeta} /> : null}
        </div>
        {variant.stock_reserved && variant.stock_reserved > 0 ? (
          <Text size="xsmall" className="studio-num text-ui-fg-subtle">
            محجوزة لطلبات لم تُشحن: {formatNumber(variant.stock_reserved)}
          </Text>
        ) : null}
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <StudioFieldGroup id={titleId} label="الاسم">
          <Input
            id={titleId}
            value={draft.title}
            onChange={(event) => updateDraft({ title: event.target.value })}
            disabled={saving}
          />
        </StudioFieldGroup>

        <StudioFieldGroup
          id={priceId}
          label="السعر (درهم)"
          hint="شامل الضريبة."
          error={errors.price}
        >
          <Input
            id={priceId}
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            value={draft.price}
            onChange={(event) => {
              updateDraft({ price: event.target.value })
              if (errors.price) setErrors((prev) => ({ ...prev, price: undefined }))
            }}
            disabled={saving}
            aria-invalid={Boolean(errors.price) || undefined}
          />
        </StudioFieldGroup>

        <StudioFieldGroup id={skuId} label="رمز التخزين (SKU)" optional>
          <Input
            id={skuId}
            dir="ltr"
            className="text-start"
            value={draft.sku}
            onChange={(event) => updateDraft({ sku: event.target.value })}
            disabled={saving}
          />
        </StudioFieldGroup>

        <StudioFieldGroup
          id={stockId}
          label={isSerialized ? "الكمية (بالأرقام)" : "الكمية بالمخزون"}
          hint={isSerialized ? "تُدار الكمية من الأرقام التسلسلية." : undefined}
          error={errors.stock}
        >
          <Input
            id={stockId}
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            disabled={isSerialized || saving}
            value={isSerialized ? "" : draft.stock}
            placeholder={isSerialized ? "—" : "بلا حد"}
            onChange={(event) => {
              updateDraft({ stock: event.target.value })
              if (errors.stock) setErrors((prev) => ({ ...prev, stock: undefined }))
            }}
            aria-invalid={Boolean(errors.stock) || undefined}
          />
        </StudioFieldGroup>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="small"
          variant="primary"
          onClick={() => void handleSave()}
          disabled={!dirty || saving}
          isLoading={saving}
          className="min-h-11 md:min-h-0"
        >
          حفظ
        </Button>
        {dirty ? (
          <Button
            type="button"
            size="small"
            variant="secondary"
            onClick={handleCancel}
            disabled={saving}
            className="min-h-11 md:min-h-0"
          >
            إلغاء
          </Button>
        ) : null}
        <span className="flex-1" />
        {canDelete ? (
          <Button
            type="button"
            size="small"
            variant="transparent"
            className="min-h-11 text-ui-fg-error md:min-h-0"
            onClick={() => onRequestDelete(variant)}
            disabled={saving}
            aria-label={`حذف المتغير ${variantName}`}
          >
            حذف
          </Button>
        ) : (
          <Tooltip content="لا يمكن حذف المتغير الوحيد؛ أضف متغيراً آخر أولاً.">
            <span className="inline-flex">
              <Button
                type="button"
                size="small"
                variant="transparent"
                className="text-ui-fg-error"
                disabled
                aria-label="حذف المتغير (غير متاح للمتغير الوحيد)"
              >
                حذف
              </Button>
            </span>
          </Tooltip>
        )}
      </div>
    </div>
  )
}

export function ProductVariantsTab({
  productId,
  variants,
  serializedVariantIds = [],
  onChanged,
}: {
  productId: string
  variants: CoreVariant[]
  serializedVariantIds?: string[]
  onChanged: () => Promise<void> | void
}) {
  const [addOpen, setAddOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<CoreVariant | null>(null)
  const [sectionError, setSectionError] = useState<{
    title: string
    error: unknown
  } | null>(null)

  const errorInfo = sectionError ? toArabicError(sectionError.error) : null

  async function handleDelete(variant: CoreVariant) {
    await studioFetch(
      `/admin/threeweeq/products/${productId}/variants/${variant.id}`,
      { method: "DELETE" }
    )
    toast.success("تم حذف المتغير")
    await onChanged()
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-ui-border-base bg-ui-bg-subtle p-4">
        <Text size="small" className="text-ui-fg-subtle">
          السعر بالدرهم الإماراتي شامل ضريبة القيمة المضافة. الكمية هي مخزون
          الرف الفعلي؛ اتركها فارغة للبيع بلا حد. القطع المرقّمة لا تُدار كميتها
          من هنا.
        </Text>
      </div>

      {sectionError && errorInfo ? (
        <ErrorState
          title={sectionError.title}
          message={errorInfo.message}
          details={errorInfo.details}
        />
      ) : null}

      <section className="space-y-4 rounded-lg border border-ui-border-base bg-ui-bg-base p-4 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Heading level="h2" className="text-ui-fg-base">
              المتغيرات
            </Heading>
            <Badge color="grey" size="xsmall" rounded="full">
              {formatNumber(variants.length)}
            </Badge>
          </div>
          <Button
            type="button"
            variant="primary"
            onClick={() => setAddOpen(true)}
            className="min-h-11 md:min-h-0"
          >
            <PlusMini />
            إضافة متغير
          </Button>
        </div>

        {variants.length === 0 ? (
          <EmptyState
            title="لا توجد متغيرات لهذا المنتج"
            message="أضف متغيراً واحداً على الأقل ليظهر المنتج في المتجر."
            action={{ label: "إضافة متغير", onClick: () => setAddOpen(true) }}
          />
        ) : (
          <div className="space-y-4">
            {variants.length <= 1 ? (
              <Text size="xsmall" className="text-ui-fg-subtle">
                لا يمكن حذف المتغير الوحيد؛ أضف متغيراً آخر أولاً.
              </Text>
            ) : null}
            {variants.map((variant) => (
              <VariantRow
                key={variant.id}
                productId={productId}
                variant={variant}
                isSerialized={serializedVariantIds.includes(String(variant.id))}
                canDelete={variants.length > 1}
                onSaved={async () => {
                  setSectionError(null)
                  await onChanged()
                }}
                onSaveError={(name, error) =>
                  setSectionError({
                    title: `تعذّر حفظ المتغير «${name}»`,
                    error,
                  })
                }
                onRequestDelete={(target) => setDeleteTarget(target)}
              />
            ))}
          </div>
        )}
      </section>

      {deleteTarget ? (
        <ConfirmPrompt
          open
          onOpenChange={(next) => {
            if (!next) setDeleteTarget(null)
          }}
          variant="danger"
          title={`حذف المتغير «${
            deleteTarget.title?.trim() || deleteTarget.id
          }»؟`}
          description="سيُزال هذا المتغير من المنتج نهائياً. لا يمكن التراجع."
          confirmLabel="حذف المتغير"
          pendingLabel="جارٍ الحذف…"
          onConfirm={() => handleDelete(deleteTarget)}
        />
      ) : null}

      {addOpen ? (
        <VariantAddModal
          productId={productId}
          onClose={() => setAddOpen(false)}
          onAdded={onChanged}
        />
      ) : null}
    </div>
  )
}
