import { zodResolver } from "@hookform/resolvers/zod"
import { Spinner, XMark } from "@medusajs/icons"
import { Form } from "@medusajs/dashboard/components"
import {
  Button,
  Drawer,
  FocusModal,
  Heading,
  IconButton,
  Input,
  Textarea,
  clx,
  toast,
} from "@medusajs/ui"
import { useMemo, useState } from "react"
import { useForm, type Resolver } from "react-hook-form"
import { studioFetch } from "../api"
import { toArabicError } from "../lib/errors"
import { lookupLabel } from "../lib/labels"
import { ConfirmPrompt } from "../ui/confirm-prompt"
import {
  StudioField,
  StudioSelectField,
  StudioSwitchField,
} from "../ui/form-field"
import { ErrorState } from "../ui/states"
import { TechnicalValue } from "../ui/technical-value"
import {
  buildEntityValidationSchema,
  ENTITY_SECTIONS,
  type EntityField,
  type EntityRecord,
  type EntitySchema,
} from "./entity-schemas"
import type { LookupQuery } from "../products/types"

export function EntityForm({
  schema,
  mode,
  item,
  civilizationsQuery,
  onSaved,
  onClose,
}: {
  schema: EntitySchema
  mode: "create" | "edit"
  item: EntityRecord | null
  civilizationsQuery?: LookupQuery
  onSaved: () => Promise<void> | void
  onClose: () => void
}) {
  const defaultValues = useMemo(
    () => schema.toFormValues(item ?? undefined),
    [schema, item]
  )
  const validationSchema = useMemo(
    () => buildEntityValidationSchema(schema),
    [schema]
  )

  const form = useForm<Record<string, any>>({
    resolver: zodResolver(validationSchema) as Resolver<Record<string, any>>,
    defaultValues,
    mode: "onSubmit",
  })

  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { isDirty },
  } = form

  const [pending, setPending] = useState(false)
  const [serverError, setServerError] = useState<unknown>(null)
  const [discardOpen, setDiscardOpen] = useState(false)

  const editing = mode === "edit" ? item : null
  const watchedValues = watch()
  const errorInfo = serverError ? toArabicError(serverError) : null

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
      await studioFetch(`/admin/threeweeq/${schema.resource}`, {
        method: "POST",
        body: JSON.stringify(schema.toPayload(values, editing)),
      })
      toast.success(
        mode === "create" ? `تم إنشاء ${schema.noun}` : "تم حفظ التغييرات"
      )
      reset()
      await onSaved()
      onClose()
    } catch (error) {
      setServerError(error)
    } finally {
      setPending(false)
    }
  })

  function renderField(field: EntityField) {
    if (field.type === "select") {
      return (
        <StudioSelectField
          control={control}
          name={field.name}
          label={field.label}
          required={!field.optional}
          optional={field.optional}
          hint={field.hint}
          options={field.options ?? []}
          disabled={pending}
        />
      )
    }

    if (field.type === "lookup") {
      const query = civilizationsQuery
      const options = (query?.data ?? []).map((lookup) => ({
        value: lookup.id,
        label: lookupLabel(lookup, "civilization"),
      }))
      const loading = Boolean(query) && !query?.data && !query?.error
      return (
        <StudioSelectField
          control={control}
          name={field.name}
          label={field.label}
          required={!field.optional}
          optional={field.optional}
          hint={field.hint}
          options={options}
          placeholder="غير محدد"
          allowEmpty
          emptyLabel="غير محدد"
          loading={loading}
          loadError={Boolean(query?.error)}
          onRetry={() => {
            if (query) void query.reload()
          }}
          disabled={pending}
        />
      )
    }

    if (field.type === "switch") {
      const isReadOnly = mode === "edit" && Boolean(field.readOnlyOnEdit)
      return (
        <StudioSwitchField
          control={control}
          name={field.name}
          label={field.label}
          description={
            isReadOnly ? field.readOnlyHint ?? field.hint : field.hint
          }
          disabled={pending || isReadOnly}
        />
      )
    }

    const isColor = field.type === "color"
    const isNumber = field.type === "number"
    const isTextarea = field.type === "textarea"
    const isLtr = Boolean(field.ltr)
    const colorText =
      isColor && typeof watchedValues.accent_color === "string"
        ? watchedValues.accent_color.trim()
        : ""
    const validColor = /^#[0-9A-Fa-f]{6}$/.test(colorText)
    const colorWarning = isColor && colorText !== "" && !validColor

    const hintNode = isColor ? (
      <span className="flex flex-col gap-1.5">
        {field.hint ? <span>{field.hint}</span> : null}
        {validColor ? (
          <span className="inline-flex items-center gap-2">
            <span
              className="inline-block h-6 w-6 rounded-md border border-ui-border-base"
              style={{ backgroundColor: colorText }}
              aria-hidden="true"
            />
            <TechnicalValue>{colorText}</TechnicalValue>
          </span>
        ) : null}
        {colorWarning ? (
          <span className="text-ui-fg-error">
            تنسيق اللون المتوقع #RRGGBB؛ سيُرسل كما هو.
          </span>
        ) : null}
      </span>
    ) : (
      field.hint
    )

    return (
      <StudioField
        control={control}
        name={field.name}
        label={field.label}
        required={!field.optional}
        optional={field.optional}
        hint={hintNode}
      >
        {(rhfField) =>
          isTextarea ? (
            <Textarea
              {...rhfField}
              rows={field.rows ?? 3}
              dir={isLtr ? "ltr" : undefined}
              className={isLtr ? "text-start" : undefined}
              disabled={pending}
            />
          ) : (
            <Input
              {...rhfField}
              type={isNumber ? "number" : "text"}
              inputMode={isNumber ? "numeric" : undefined}
              step={isNumber ? 1 : undefined}
              dir={isLtr ? "ltr" : undefined}
              className={clx(isLtr && "text-start", isColor && "studio-mono")}
              disabled={pending}
            />
          )
        }
      </StudioField>
    )
  }

  const sections = ENTITY_SECTIONS.map((section) => ({
    ...section,
    fields: schema.fields.filter((field) => field.section === section.key),
  })).filter((section) => section.fields.length > 0)

  const bodyContent = (
    <div className="space-y-6">
      {errorInfo ? (
        <ErrorState
          title={
            mode === "create"
              ? `تعذّر إنشاء ${schema.noun}`
              : "تعذّر حفظ التغييرات"
          }
          message={errorInfo.message}
          details={errorInfo.details}
        />
      ) : null}

      {sections.map((section) => (
        <section
          key={section.key}
          className="space-y-4 border-t border-ui-border-base pt-6 first:border-t-0 first:pt-0"
        >
          <Heading level="h2" className="text-ui-fg-base">
            {section.label}
          </Heading>
          <div className="grid gap-4 md:grid-cols-2">
            {section.fields.map((field) => (
              <div
                key={field.name}
                className={clx(
                  (field.fullWidth ||
                    field.type === "textarea" ||
                    field.type === "switch") &&
                    "md:col-span-2"
                )}
              >
                {renderField(field)}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  )

  const footerContent = (
    <>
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
        {pending
          ? "جارٍ الحفظ…"
          : mode === "create"
            ? `إنشاء ${schema.noun}`
            : "حفظ التعديل"}
      </Button>
    </>
  )

  const discardPrompt = (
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
  )

  if (mode === "create") {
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
                      {schema.newLabel}
                    </FocusModal.Title>
                    <FocusModal.Description className="text-sm text-ui-fg-subtle">
                      {schema.createDescription}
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
                  <div className="mx-auto w-full max-w-3xl">
                    {bodyContent}
                  </div>
                </FocusModal.Body>

                <FocusModal.Footer className="gap-2 space-x-0">
                  {footerContent}
                </FocusModal.Footer>
              </form>
            </Form>
          </FocusModal.Content>
        </FocusModal>
        {discardPrompt}
      </>
    )
  }

  const editName = item ? schema.getDisplayName(item) : ""

  return (
    <>
      <Drawer open onOpenChange={handleOpenChange}>
        <Drawer.Content
          dir="rtl"
          lang="ar"
          className="studio-portal flex flex-col"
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
              <div className="border-ui-border-base flex items-start justify-between gap-4 border-b px-6 py-4">
                <div className="flex min-w-0 flex-col gap-1">
                  <Drawer.Title className="text-base font-medium text-ui-fg-base">
                    تعديل: {editName}
                  </Drawer.Title>
                  <Drawer.Description className="text-ui-fg-subtle">
                    {schema.description}
                  </Drawer.Description>
                </div>
                <Drawer.Close asChild>
                  <IconButton
                    type="button"
                    size="small"
                    variant="transparent"
                    aria-label="إغلاق"
                    disabled={pending}
                  >
                    <XMark />
                  </IconButton>
                </Drawer.Close>
              </div>

              <Drawer.Body className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
                {bodyContent}
              </Drawer.Body>

              <Drawer.Footer className="gap-2 space-x-0">
                {footerContent}
              </Drawer.Footer>
            </form>
          </Form>
        </Drawer.Content>
      </Drawer>
      {discardPrompt}
    </>
  )
}
