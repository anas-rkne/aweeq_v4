import { Button, Heading, Input, Label, Text } from "@medusajs/ui"
import { useId } from "react"
import { lookupLabel } from "../lib/labels"
import { StudioFieldGroup, StudioSelect, ToggleRow } from "../ui/form-field"
import type { LookupQuery, ProductForm } from "./types"

function LookupSelectField({
  label,
  value,
  onChange,
  options,
  placeholder,
  loading,
  error,
  onRetry,
  disabled,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
  placeholder: string
  loading?: boolean
  error?: boolean
  onRetry?: () => void
  disabled?: boolean
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <Label
        htmlFor={id}
        size="small"
        weight="plus"
        className="text-ui-fg-base"
      >
        {label}
      </Label>
      <StudioSelect
        id={id}
        value={value}
        onChange={(next) => onChange(next === "__none" ? "" : next)}
        options={[{ value: "__none", label: "غير محدد" }, ...options]}
        placeholder={
          loading ? "جارٍ تحميل الخيارات…" : error ? "تعذّر تحميل الخيارات" : placeholder
        }
        disabled={disabled || loading || error}
        invalid={error}
      />
      {error ? (
        <div className="flex flex-wrap items-center gap-2 text-xs text-ui-fg-error">
          <span>تعذّر تحميل الخيارات</span>
          {onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className="cursor-pointer text-ui-fg-interactive underline-offset-2 outline-none hover:underline focus-visible:underline"
            >
              إعادة المحاولة
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

export function ProductBasicTab({
  form,
  update,
  fieldErrors,
  lookups,
  onGoSerials,
  disabled,
}: {
  form: ProductForm
  update: (key: keyof ProductForm, value: any) => void
  fieldErrors: { edition_size?: string; max_per_customer?: string }
  lookups: {
    civilizations: LookupQuery
    collections: LookupQuery
    productTypes: LookupQuery
  }
  onGoSerials: () => void
  disabled?: boolean
}) {
  const editionSizeId = useId()
  const maxPerCustomerId = useId()
  const launchAtId = useId()
  const limitedId = useId()
  const serializedId = useId()

  const civilizationOptions = (lookups.civilizations.data ?? []).map(
    (item) => ({
      value: item.id,
      label: lookupLabel(item, "civilization"),
    })
  )
  const collectionOptions = (lookups.collections.data ?? []).map((item) => ({
    value: item.id,
    label: lookupLabel(item, "collection"),
  }))
  const productTypeOptions = (lookups.productTypes.data ?? []).map((item) => ({
    value: item.id,
    label: lookupLabel(item, "type"),
  }))

  const civilizationsLoading =
    !lookups.civilizations.data && !lookups.civilizations.error
  const collectionsLoading =
    !lookups.collections.data && !lookups.collections.error
  const productTypesLoading =
    !lookups.productTypes.data && !lookups.productTypes.error

  return (
    <div className="space-y-6">
      <section className="space-y-4 rounded-lg border border-ui-border-base bg-ui-bg-base p-4 md:p-6">
        <Heading level="h2" className="text-ui-fg-base">
          التصنيف
        </Heading>
        <div className="grid gap-4 md:grid-cols-3">
          <LookupSelectField
            label="الحضارة"
            value={form.civilization_id}
            onChange={(next) => update("civilization_id", next)}
            options={civilizationOptions}
            placeholder="غير محدد"
            loading={civilizationsLoading}
            error={Boolean(lookups.civilizations.error)}
            onRetry={() => void lookups.civilizations.reload()}
            disabled={disabled}
          />
          <LookupSelectField
            label="المجموعة"
            value={form.collection_id ?? ""}
            onChange={(next) => update("collection_id", next || null)}
            options={collectionOptions}
            placeholder="غير محدد"
            loading={collectionsLoading}
            error={Boolean(lookups.collections.error)}
            onRetry={() => void lookups.collections.reload()}
            disabled={disabled}
          />
          <LookupSelectField
            label="نوع المنتج"
            value={form.product_type_id}
            onChange={(next) => update("product_type_id", next)}
            options={productTypeOptions}
            placeholder="غير محدد"
            loading={productTypesLoading}
            error={Boolean(lookups.productTypes.error)}
            onRetry={() => void lookups.productTypes.reload()}
            disabled={disabled}
          />
        </div>
      </section>

      <section className="space-y-4 rounded-lg border border-ui-border-base bg-ui-bg-base p-4 md:p-6">
        <Heading level="h2" className="text-ui-fg-base">
          طبيعة الإصدار
        </Heading>
        <div className="grid gap-3">
          <ToggleRow
            id={limitedId}
            checked={form.is_limited}
            onCheckedChange={(checked) => update("is_limited", checked)}
            label="إصدار محدود"
            description="حدّد ما إذا كانت القطعة جزءاً من إصدار محدود."
            disabled={disabled}
          />
          <ToggleRow
            id={serializedId}
            checked={form.is_serialized}
            onCheckedChange={(checked) => update("is_serialized", checked)}
            label="إصدار مرقّم بأرقام تسلسلية"
            description="تأتي الكمية المتاحة من الأرقام التسلسلية، ولا تُدار من مخزون الرف."
            disabled={disabled}
            action={
              form.is_serialized ? (
                <Button
                  type="button"
                  size="small"
                  variant="transparent"
                  className="h-auto p-0 text-ui-fg-interactive"
                  onClick={onGoSerials}
                  disabled={disabled}
                >
                  إدارة الأرقام
                </Button>
              ) : null
            }
          />
        </div>
      </section>

      <section className="space-y-4 rounded-lg border border-ui-border-base bg-ui-bg-base p-4 md:p-6">
        <Heading level="h2" className="text-ui-fg-base">
          بيانات الإصدار
        </Heading>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <StudioFieldGroup
            id={editionSizeId}
            label="حجم الإصدار"
            optional
            error={fieldErrors.edition_size}
            hint="عدد النسخ في الإصدار؛ يُستخدم أيضاً عند توليد الأرقام التسلسلية."
          >
            <Input
              id={editionSizeId}
              type="number"
              min={1}
              step={1}
              value={form.edition_size ?? ""}
              onChange={(event) =>
                update(
                  "edition_size",
                  event.target.value === "" ? null : Number(event.target.value)
                )
              }
              disabled={disabled}
              aria-invalid={Boolean(fieldErrors.edition_size) || undefined}
            />
          </StudioFieldGroup>

          <StudioFieldGroup
            id={maxPerCustomerId}
            label="الحد الأقصى لكل عميل"
            optional
            error={fieldErrors.max_per_customer}
          >
            <Input
              id={maxPerCustomerId}
              type="number"
              min={1}
              step={1}
              value={form.max_per_customer ?? ""}
              onChange={(event) =>
                update(
                  "max_per_customer",
                  event.target.value === "" ? null : Number(event.target.value)
                )
              }
              disabled={disabled}
              aria-invalid={Boolean(fieldErrors.max_per_customer) || undefined}
            />
          </StudioFieldGroup>

          <StudioFieldGroup
            id={launchAtId}
            label="تاريخ ووقت الإطلاق"
            optional
            hint="اتركه فارغاً إن لم يكن هناك تاريخ محدد."
          >
            <Input
              id={launchAtId}
              type="datetime-local"
              dir="ltr"
              className="text-start"
              value={
                form.launch_at ? String(form.launch_at).slice(0, 16) : ""
              }
              onChange={(event) =>
                update("launch_at", event.target.value || null)
              }
              disabled={disabled}
            />
          </StudioFieldGroup>
        </div>
        <Text size="xsmall" className="text-ui-fg-subtle">
          الحقول الاختيارية يمكن تركها فارغة.
        </Text>
      </section>
    </div>
  )
}
