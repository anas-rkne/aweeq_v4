import { zodResolver } from "@hookform/resolvers/zod"
import { Form } from "@medusajs/dashboard/components"
import { Spinner, XMark } from "@medusajs/icons"
import {
  Button,
  FocusModal,
  IconButton,
  Input,
  toast,
} from "@medusajs/ui"
import { useState } from "react"
import { useForm, type Resolver } from "react-hook-form"
import { z } from "zod"
import { studioFetch } from "../api"
import { toArabicError } from "../lib/errors"
import { formatAED } from "../lib/format"
import { ConfirmPrompt } from "../ui/confirm-prompt"
import { StudioField } from "../ui/form-field"
import { ErrorState } from "../ui/states"

const variantSchema = z.object({
  title: z.string().trim().min(1, "اسم المتغير مطلوب (مثال: 100 ml)."),
  price: z
    .string()
    .trim()
    .min(1, "السعر مطلوب.")
    .refine(
      (value) => Number.isFinite(Number(value)) && Number(value) > 0,
      "السعر يجب أن يكون رقماً أكبر من صفر."
    ),
  size_ml: z
    .string()
    .trim()
    .refine(
      (value) =>
        value === "" ||
        (Number.isFinite(Number(value)) && Number(value) > 0),
      "الحجم يجب أن يكون رقماً أكبر من صفر."
    ),
  stock_quantity: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || /^\d+$/.test(value),
      "الكمية يجب أن تكون صفراً أو رقماً صحيحاً موجباً."
    ),
})

type VariantValues = z.infer<typeof variantSchema>

const DEFAULT_VALUES: VariantValues = {
  title: "",
  price: "",
  size_ml: "",
  stock_quantity: "",
}

export function VariantAddModal({
  productId,
  onClose,
  onAdded,
}: {
  productId: string
  onClose: () => void
  onAdded: () => Promise<void> | void
}) {
  const [pending, setPending] = useState(false)
  const [serverError, setServerError] = useState<unknown>(null)
  const [discardOpen, setDiscardOpen] = useState(false)

  const form = useForm<VariantValues>({
    resolver: zodResolver(variantSchema) as Resolver<VariantValues>,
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
      await studioFetch(`/admin/threeweeq/products/${productId}/variants`, {
        method: "POST",
        body: JSON.stringify({
          title: values.title.trim(),
          price: Number(values.price),
          size_ml:
            values.size_ml.trim() === ""
              ? undefined
              : Number(values.size_ml),
          stock_quantity:
            values.stock_quantity.trim() === ""
              ? undefined
              : Number(values.stock_quantity),
        }),
      })
      toast.success("تمت إضافة المتغير")
      reset()
      await onAdded()
      onClose()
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
                  إضافة متغير
                </FocusModal.Title>
                <FocusModal.Description className="text-sm text-ui-fg-subtle">
                  أضف قياساً أو سعة جديدة لهذا المنتج.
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
              <div className="mx-auto w-full max-w-2xl space-y-4">
                {error ? (
                  <ErrorState
                    title="تعذّر إضافة المتغير"
                    message={error.message}
                    details={error.details}
                  />
                ) : null}

                <div className="grid gap-4 md:grid-cols-2">
                  <StudioField
                    control={control}
                    name="title"
                    label="اسم المتغير (القياس)"
                    required
                    className="md:col-span-2"
                  >
                    {(field) => (
                      <Input
                        {...field}
                        placeholder="100 ml"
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
                    name="size_ml"
                    label="الحجم (مل)"
                    optional
                  >
                    {(field) => (
                      <Input
                        {...field}
                        type="number"
                        inputMode="numeric"
                        min={0}
                        step="1"
                        placeholder="100"
                        disabled={pending}
                      />
                    )}
                  </StudioField>

                  <StudioField
                    control={control}
                    name="stock_quantity"
                    label="الكمية بالمخزون"
                    optional
                    hint="اتركها فارغة إذا كانت القطعة تُباع بلا حد."
                    className="md:col-span-2"
                  >
                    {(field) => (
                      <Input
                        {...field}
                        type="number"
                        inputMode="numeric"
                        min={0}
                        step={1}
                        placeholder="بلا حد"
                        disabled={pending}
                      />
                    )}
                  </StudioField>
                </div>

                <p className="text-xs text-ui-fg-subtle">
                  يمكن تعديل رمز التخزين (SKU) بعد إضافة المتغير من صفه.
                </p>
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
                {pending ? "جارٍ إضافة المتغير…" : "إضافة المتغير"}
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
