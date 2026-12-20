import { zodResolver } from "@hookform/resolvers/zod"
import { Form } from "@medusajs/dashboard/components"
import { Spinner, XMark } from "@medusajs/icons"
import {
  Button,
  FocusModal,
  IconButton,
  Input,
  Text,
  toast,
} from "@medusajs/ui"
import { useState } from "react"
import { useForm, type Resolver } from "react-hook-form"
import { z } from "zod"
import { studioFetch } from "../api"
import { toArabicError } from "../lib/errors"
import { formatAED } from "../lib/format"
import { lookupLabel } from "../lib/labels"
import { ConfirmPrompt } from "../ui/confirm-prompt"
import {
  StudioField,
  StudioSelectField,
} from "../ui/form-field"
import { ErrorState } from "../ui/states"
import type { LookupQuery } from "./types"

const createProductSchema = z.object({
  civilization_id: z.string().min(1, "اختر الحضارة."),
  product_type_id: z.string().min(1, "اختر نوع المنتج."),
  handle: z
    .string()
    .trim()
    .min(1, "الرابط المختصر مطلوب.")
    .regex(
      /^[A-Za-z0-9-]+$/,
      "أحرف إنجليزية وأرقام وشرطات فقط (مثل rafid-2)."
    ),
  title_ar: z.string().trim().min(1, "العنوان بالعربية مطلوب."),
  title_en: z.string().trim().min(1, "العنوان بالإنجليزية مطلوب."),
  variant_title: z
    .string()
    .trim()
    .min(1, "اسم المتغير مطلوب (مثال: 100 ml)."),
  sku: z.string(),
  price: z
    .string()
    .trim()
    .min(1, "السعر مطلوب.")
    .refine(
      (value) => Number.isFinite(Number(value)) && Number(value) > 0,
      "السعر يجب أن يكون رقماً أكبر من صفر."
    ),
})

type CreateProductValues = z.infer<typeof createProductSchema>

const DEFAULT_VALUES: CreateProductValues = {
  civilization_id: "",
  product_type_id: "",
  handle: "",
  title_ar: "",
  title_en: "",
  variant_title: "",
  sku: "",
  price: "",
}

function Section({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="space-y-4 border-t border-ui-border-base pt-6 first:border-t-0 first:pt-0">
      <Text size="small" weight="plus" className="text-ui-fg-base">
        {title}
      </Text>
      {children}
    </section>
  )
}

export function ProductCreateModal({
  onClose,
  onCreated,
  civilizationsQuery,
  productTypesQuery,
}: {
  onClose: () => void
  onCreated: (productId: string | null) => void
  civilizationsQuery: LookupQuery
  productTypesQuery: LookupQuery
}) {
  const [pending, setPending] = useState(false)
  const [serverError, setServerError] = useState<unknown>(null)
  const [discardOpen, setDiscardOpen] = useState(false)

  const form = useForm<CreateProductValues>({
    resolver: zodResolver(createProductSchema) as Resolver<CreateProductValues>,
    defaultValues: DEFAULT_VALUES,
    mode: "onSubmit",
  })

  const {
    control,
    handleSubmit,
    watch,
    reset,
    formState: { isDirty },
  } = form

  const priceValue = watch("price")
  const priceNumber = Number(priceValue)
  const validPrice =
    priceValue.trim() !== "" && Number.isFinite(priceNumber) && priceNumber > 0

  const civilizationOptions = (civilizationsQuery.data ?? []).map((item) => ({
    value: item.id,
    label: lookupLabel(item, "civilization"),
  }))
  const productTypeOptions = (productTypesQuery.data ?? []).map((item) => ({
    value: item.id,
    label: lookupLabel(item, "type"),
  }))

  const civilizationsLoading =
    !civilizationsQuery.data && !civilizationsQuery.error
  const productTypesLoading =
    !productTypesQuery.data && !productTypesQuery.error

  function requestClose() {
    if (pending) return
    if (isDirty) {
      setDiscardOpen(true)
      return
    }
    onClose()
  }

  function handleOpenChange(next: boolean) {
    if (pending && !next) return
    if (!next) requestClose()
  }

  const onSubmit = handleSubmit(async (values) => {
    setPending(true)
    setServerError(null)
    try {
      const created = await studioFetch<{
        product?: { profile?: { product_id?: string } }
      }>("/admin/threeweeq/products", {
        method: "POST",
        body: JSON.stringify({
          handle: values.handle.trim().toLowerCase(),
          title_ar: values.title_ar.trim(),
          title_en: values.title_en.trim(),
          civilization_id: values.civilization_id,
          product_type_id: values.product_type_id,
          variants: [
            {
              title: values.variant_title.trim(),
              sku: values.sku.trim() || undefined,
              price: Number(values.price),
              concentration:
                values.product_type_id === "fragrance"
                  ? "extrait"
                  : undefined,
            },
          ],
        }),
      })

      const newId = created?.product?.profile?.product_id ?? null
      toast.success("تم إنشاء المنتج")
      reset()
      onCreated(newId)
    } catch (error) {
      setServerError(error)
    } finally {
      setPending(false)
    }
  })

  const error = serverError ? toArabicError(serverError) : null

  return (
    <>
      <FocusModal open onOpenChange={handleOpenChange}>
        <FocusModal.Content
          dir="rtl"
          lang="ar"
          className="studio-portal"
          onEscapeKeyDown={(event) => {
            if (pending) event.preventDefault()
          }}
        >
          <Form {...form}>
            <form
              onSubmit={onSubmit}
              noValidate
              className="flex min-h-0 flex-1 flex-col"
            >
            <div className="border-ui-border-base flex items-start justify-between gap-4 border-b px-4 py-3 md:px-6">
              <div className="flex min-w-0 flex-col gap-1">
                <FocusModal.Title className="text-base font-medium text-ui-fg-base">
                  منتج جديد
                </FocusModal.Title>
                <FocusModal.Description className="text-sm text-ui-fg-subtle">
                  أنشئ المنتج ومتغيره الأول، ثم أكمل الصور والمحتوى من صفحته.
                </FocusModal.Description>
              </div>
              <FocusModal.Close asChild>
                <IconButton
                  type="button"
                  size="small"
                  variant="transparent"
                  aria-label="إغلاق"
                  disabled={pending}
                >
                  <XMark />
                </IconButton>
              </FocusModal.Close>
            </div>

            <FocusModal.Body className="min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-6">
              <div className="mx-auto w-full max-w-3xl space-y-6">
                {error ? (
                  <ErrorState
                    title="تعذّر إنشاء المنتج"
                    message={error.message}
                    details={error.details}
                  />
                ) : null}

                <Section title="التصنيف">
                  <div className="grid gap-4 md:grid-cols-2">
                    <StudioSelectField
                      control={control}
                      name="civilization_id"
                      label="الحضارة"
                      required
                      options={civilizationOptions}
                      placeholder="اختر الحضارة"
                      loading={civilizationsLoading}
                      loadError={Boolean(civilizationsQuery.error)}
                      onRetry={() => void civilizationsQuery.reload()}
                      disabled={pending}
                    />
                    <StudioSelectField
                      control={control}
                      name="product_type_id"
                      label="نوع المنتج"
                      required
                      options={productTypeOptions}
                      placeholder="اختر النوع"
                      loading={productTypesLoading}
                      loadError={Boolean(productTypesQuery.error)}
                      onRetry={() => void productTypesQuery.reload()}
                      disabled={pending}
                    />
                  </div>
                </Section>

                <Section title="الهوية">
                  <div className="grid gap-4 md:grid-cols-2">
                    <StudioField
                      control={control}
                      name="handle"
                      label="الرابط المختصر"
                      required
                      className="md:col-span-2"
                      hint="أحرف إنجليزية صغيرة وأرقام وشرطات؛ يُحوَّل تلقائياً إلى أحرف صغيرة."
                    >
                      {(field) => (
                        <Input
                          {...field}
                          dir="ltr"
                          className="text-start"
                          placeholder="rafid-2"
                          autoComplete="off"
                          disabled={pending}
                        />
                      )}
                    </StudioField>
                    <StudioField
                      control={control}
                      name="title_ar"
                      label="العنوان بالعربية"
                      required
                    >
                      {(field) => (
                        <Input {...field} disabled={pending} />
                      )}
                    </StudioField>
                    <StudioField
                      control={control}
                      name="title_en"
                      label="العنوان بالإنجليزية"
                      required
                    >
                      {(field) => (
                        <Input
                          {...field}
                          dir="ltr"
                          className="text-start"
                          disabled={pending}
                        />
                      )}
                    </StudioField>
                  </div>
                </Section>

                <Section title="المتغير الأول">
                  <div className="grid gap-4 md:grid-cols-2">
                    <StudioField
                      control={control}
                      name="variant_title"
                      label="اسم المتغير (القياس)"
                      required
                      className="md:col-span-2"
                    >
                      {(field) => (
                        <Input
                          {...field}
                          placeholder="100 ml / 100 gm / 45 ml"
                          disabled={pending}
                        />
                      )}
                    </StudioField>
                    <StudioField
                      control={control}
                      name="price"
                      label="السعر (درهم)"
                      required
                      hint={
                        <span>
                          شامل ضريبة القيمة المضافة.
                          {validPrice ? (
                            <>
                              {" "}
                              المعاينة:{" "}
                              <bdi className="studio-num">
                                {formatAED(priceNumber)}
                              </bdi>
                            </>
                          ) : null}
                        </span>
                      }
                    >
                      {(field) => (
                        <Input
                          {...field}
                          type="number"
                          inputMode="decimal"
                          min={0}
                          step="0.01"
                          placeholder="850"
                          disabled={pending}
                        />
                      )}
                    </StudioField>
                    <StudioField
                      control={control}
                      name="sku"
                      label="رمز التخزين (SKU)"
                      optional
                      hint="يمكن تعديله لاحقاً من صفحة المنتج."
                    >
                      {(field) => (
                        <Input
                          {...field}
                          dir="ltr"
                          className="text-start"
                          placeholder="RAFID-100"
                          autoComplete="off"
                          disabled={pending}
                        />
                      )}
                    </StudioField>
                  </div>
                </Section>
              </div>
            </FocusModal.Body>

            <FocusModal.Footer className="gap-2 space-x-0">
              <Button
                type="button"
                variant="secondary"
                onClick={requestClose}
                disabled={pending}
              >
                إلغاء
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={pending}
                aria-busy={pending || undefined}
                className="min-h-11 md:min-h-0"
              >
                {pending ? <Spinner className="animate-spin" /> : null}
                {pending ? "جارٍ إنشاء المنتج…" : "إنشاء المنتج"}
              </Button>
            </FocusModal.Footer>
            </form>
          </Form>
        </FocusModal.Content>
      </FocusModal>

      <ConfirmPrompt
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        variant="danger"
        title="تغييرات غير محفوظة"
        description="لديك تغييرات غير محفوظة. هل تريد مغادرة الصفحة دون حفظ؟"
        confirmLabel="مغادرة دون حفظ"
        cancelLabel="البقاء"
        onConfirm={() => {
          reset()
          onClose()
        }}
      />
    </>
  )
}
