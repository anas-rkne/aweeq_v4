import { Heading, Input, Textarea, Text } from "@medusajs/ui"
import { useId } from "react"
import { StudioFieldGroup } from "../ui/form-field"
import type { ProductForm } from "./types"

type ContentFieldKey =
  | "title"
  | "subtitle"
  | "short_description"
  | "description"
  | "story"
  | "ingredients"
  | "ritual"
  | "seo_title"
  | "seo_description"

type FieldConfig = {
  key: ContentFieldKey
  label: string
  multiline?: boolean
  rows?: number
  hint?: string
}

const MAIN_FIELDS: FieldConfig[] = [
  { key: "title", label: "العنوان" },
  { key: "subtitle", label: "العنوان الفرعي" },
  { key: "short_description", label: "الوصف المختصر", multiline: true, rows: 3 },
  { key: "description", label: "الوصف", multiline: true, rows: 6 },
  { key: "story", label: "الحكاية", multiline: true, rows: 5 },
]

const DETAIL_FIELDS: FieldConfig[] = [
  {
    key: "ingredients",
    label: "المكونات",
    multiline: true,
    rows: 4,
    hint: "اكتب كل مكوّن بفاصلة (، أو ,). تظهر كوسوم بعد الهرم العطري في صفحة المنتج، ويُخفى القسم إذا تُرك فارغاً.",
  },
  {
    key: "ritual",
    label: "طريقة الاستخدام",
    multiline: true,
    rows: 5,
  },
]

const SEO_FIELDS: FieldConfig[] = [
  { key: "seo_title", label: "عنوان SEO" },
  {
    key: "seo_description",
    label: "وصف SEO",
    multiline: true,
    rows: 3,
  },
]

function ContentField({
  locale,
  config,
  value,
  onChange,
  disabled,
}: {
  locale: "ar" | "en"
  config: FieldConfig
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}) {
  const id = useId()
  return (
    <StudioFieldGroup
      id={id}
      label={config.label}
      optional
      hint={config.hint}
    >
      {config.multiline ? (
        <Textarea
          id={id}
          rows={config.rows ?? 3}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          dir={locale === "en" ? "ltr" : undefined}
          className={locale === "en" ? "text-start" : undefined}
          disabled={disabled}
        />
      ) : (
        <Input
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          dir={locale === "en" ? "ltr" : undefined}
          className={locale === "en" ? "text-start" : undefined}
          disabled={disabled}
        />
      )}
    </StudioFieldGroup>
  )
}

export function ProductContentTab({
  locale,
  form,
  update,
  disabled,
}: {
  locale: "ar" | "en"
  form: ProductForm
  update: (key: keyof ProductForm, value: any) => void
  disabled?: boolean
}) {
  const languageLabel = locale === "ar" ? "العربية" : "الإنجليزية"

  const renderField = (config: FieldConfig) => {
    const formKey = `${config.key}_${locale}` as keyof ProductForm
    const value = String(form[formKey] ?? "")
    return (
      <ContentField
        key={formKey}
        locale={locale}
        config={config}
        value={value}
        onChange={(next) => update(formKey, next)}
        disabled={disabled}
      />
    )
  }

  return (
    <div className="space-y-6">
      <section className="space-y-4 rounded-lg border border-ui-border-base bg-ui-bg-base p-4 md:p-6">
        <div className="space-y-1">
          <Heading level="h2" className="text-ui-fg-base">
            المحتوى الأساسي
          </Heading>
          <Text size="xsmall" className="text-ui-fg-subtle">
            المحتوى الظاهر في النسخة {languageLabel} من المتجر.
          </Text>
        </div>
        <div className="space-y-4">{MAIN_FIELDS.map(renderField)}</div>
      </section>

      <section className="space-y-4 rounded-lg border border-ui-border-base bg-ui-bg-base p-4 md:p-6">
        <Heading level="h2" className="text-ui-fg-base">
          الحكاية والتفاصيل
        </Heading>
        <div className="space-y-4">{DETAIL_FIELDS.map(renderField)}</div>
      </section>

      <details
        open
        className="rounded-lg border border-ui-border-base bg-ui-bg-base p-4 md:p-6"
      >
        <summary className="cursor-pointer select-none text-base font-medium text-ui-fg-base">
          تحسين الظهور (SEO)
        </summary>
        <div className="mt-4 space-y-4">{SEO_FIELDS.map(renderField)}</div>
      </details>
    </div>
  )
}
