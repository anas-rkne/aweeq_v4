import { InformationCircleSolid } from "@medusajs/icons"
import { Form } from "@medusajs/dashboard/components"
import { Hint, Label, Select, Switch, Text, Tooltip, clx } from "@medusajs/ui"
import { useId, type ReactElement, type ReactNode } from "react"
import type {
  Control,
  ControllerRenderProps,
  FieldPath,
  FieldValues,
} from "react-hook-form"
import type { SelectOption } from "../lib/labels"

export type { SelectOption } from "../lib/labels"

export function FieldRequirement({
  required,
  optional,
}: {
  required?: boolean
  optional?: boolean
}) {
  if (!required && !optional) return null
  return (
    <span className="text-xs font-normal text-ui-fg-muted">
      {required ? " (مطلوب)" : " (اختياري)"}
    </span>
  )
}

type BaseFieldProps<TFieldValues extends FieldValues> = {
  control: Control<TFieldValues>
  name: FieldPath<TFieldValues>
  label: string
  required?: boolean
  optional?: boolean
  hint?: ReactNode
  tooltip?: string
  className?: string
}

export function StudioField<TFieldValues extends FieldValues>({
  control,
  name,
  label,
  required,
  optional,
  hint,
  tooltip,
  className,
  children,
}: BaseFieldProps<TFieldValues> & {
  children: (
    field: ControllerRenderProps<TFieldValues, FieldPath<TFieldValues>>
  ) => ReactElement
}) {
  return (
    <Form.Field
      control={control}
      name={name}
      render={({ field }) => (
        <Form.Item className={className}>
          <Form.Label tooltip={tooltip}>
            {label}
            <FieldRequirement required={required} optional={optional} />
          </Form.Label>
          <Form.Control>{children(field)}</Form.Control>
          {hint ? <Form.Hint>{hint}</Form.Hint> : null}
          <Form.ErrorMessage />
        </Form.Item>
      )}
    />
  )
}

export function StudioSelect({
  id,
  value,
  onChange,
  options,
  placeholder = "اختر…",
  disabled,
  invalid,
  describedBy,
  className,
}: {
  id?: string
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  placeholder?: string
  disabled?: boolean
  invalid?: boolean
  describedBy?: string
  className?: string
}) {
  return (
    <Select
      dir="rtl"
      value={value || undefined}
      onValueChange={onChange}
      disabled={disabled}
    >
      <Select.Trigger
        id={id}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={clx("w-full text-start", className)}
      >
        <Select.Value placeholder={placeholder} />
      </Select.Trigger>
      <Select.Content className="studio-portal" position="popper">
        {options.length === 0 ? (
          <Select.Item value="__empty" disabled>
            لا توجد خيارات
          </Select.Item>
        ) : (
          options.map((option) => (
            <Select.Item key={option.value} value={option.value}>
              {option.label}
            </Select.Item>
          ))
        )}
      </Select.Content>
    </Select>
  )
}

type SelectFieldExtraProps = {
  options: SelectOption[]
  placeholder?: string
  disabled?: boolean
  loading?: boolean
  loadError?: boolean
  onRetry?: () => void
  retryLabel?: string
  allowEmpty?: boolean
  emptyLabel?: string
}

export function StudioSelectField<TFieldValues extends FieldValues>({
  control,
  name,
  label,
  required,
  optional,
  hint,
  className,
  options,
  placeholder,
  disabled,
  loading,
  loadError,
  onRetry,
  retryLabel = "إعادة المحاولة",
  allowEmpty,
  emptyLabel = "غير محدد",
}: BaseFieldProps<TFieldValues> & SelectFieldExtraProps) {
  const generatedId = useId()
  const hintId = `${generatedId}-hint`
  const errorId = `${generatedId}-error`

  return (
    <Form.Field
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const errorMessage =
          typeof fieldState.error?.message === "string"
            ? fieldState.error.message
            : undefined
        const describedBy =
          [
            hint ? hintId : null,
            errorMessage || loadError ? errorId : null,
          ]
            .filter(Boolean)
            .join(" ") || undefined
        const rawValue =
          typeof field.value === "string"
            ? field.value
            : field.value != null
              ? String(field.value)
              : ""
        const selectOptions = allowEmpty
          ? [
              { value: "__none", label: emptyLabel },
              ...options.filter((option) => option.value !== "__none"),
            ]
          : options

        return (
          <div className={clx("flex flex-col gap-1.5", className)}>
            <Label
              htmlFor={generatedId}
              size="small"
              weight="plus"
              className="text-ui-fg-base"
            >
              {label}
              <FieldRequirement required={required} optional={optional} />
            </Label>
            <StudioSelect
              id={generatedId}
              value={allowEmpty && rawValue === "" ? "__none" : rawValue}
              onChange={(next) =>
                field.onChange(next === "__none" ? "" : next)
              }
              options={selectOptions}
              placeholder={loading ? "جارٍ تحميل الخيارات…" : placeholder}
              disabled={disabled || loading || Boolean(loadError)}
              invalid={Boolean(errorMessage) || Boolean(loadError)}
              describedBy={describedBy}
            />
            {hint ? (
              <span id={hintId}>
                <Hint>{hint}</Hint>
              </span>
            ) : null}
            {loadError ? (
              <div
                id={errorId}
                className="flex flex-wrap items-center gap-2 text-xs text-ui-fg-error"
              >
                <span>تعذّر تحميل الخيارات</span>
                {onRetry ? (
                  <button
                    type="button"
                    className="cursor-pointer text-ui-fg-interactive underline-offset-2 outline-none hover:underline focus-visible:underline"
                    onClick={onRetry}
                  >
                    {retryLabel}
                  </button>
                ) : null}
              </div>
            ) : errorMessage ? (
              <span id={errorId}>
                <Hint variant="error">{errorMessage}</Hint>
              </span>
            ) : null}
          </div>
        )
      }}
    />
  )
}

export function StudioFieldGroup({
  id,
  label,
  required,
  optional,
  hint,
  error,
  className,
  tooltip,
  children,
}: {
  id: string
  label: ReactNode
  required?: boolean
  optional?: boolean
  hint?: ReactNode
  error?: string | null
  className?: string
  tooltip?: string
  children: ReactNode
}) {
  return (
    <div className={clx("flex flex-col gap-1.5", className)}>
      <div className="flex items-center gap-1">
        <Label
          htmlFor={id}
          size="small"
          weight="plus"
          className="flex items-center gap-1 text-ui-fg-base"
        >
          {label}
          <FieldRequirement required={required} optional={optional} />
        </Label>
        {tooltip ? (
          <Tooltip content={tooltip}>
            <InformationCircleSolid className="text-ui-fg-muted" />
          </Tooltip>
        ) : null}
      </div>
      {children}
      {error ? (
        <Hint variant="error">{error}</Hint>
      ) : hint ? (
        <Hint>{hint}</Hint>
      ) : null}
    </div>
  )
}

export function ToggleRow({
  id,
  checked,
  onCheckedChange,
  label,
  description,
  disabled,
  action,
  className,
}: {
  id: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  label: string
  description?: ReactNode
  disabled?: boolean
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      className={clx(
        "flex items-start justify-between gap-4 rounded-md border border-ui-border-base bg-ui-bg-base p-4",
        className
      )}
    >
      <div className="min-w-0 space-y-1">
        <Label
          htmlFor={id}
          size="small"
          weight="plus"
          className={clx(
            "text-ui-fg-base",
            disabled ? "cursor-default" : "cursor-pointer"
          )}
        >
          {label}
        </Label>
        {description ? (
          <Text size="xsmall" className="text-ui-fg-subtle">
            {description}
          </Text>
        ) : null}
        {action}
      </div>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        aria-label={label}
      />
    </div>
  )
}

export function StudioSwitchField<TFieldValues extends FieldValues>({
  control,
  name,
  label,
  description,
  disabled,
  className,
}: {
  control: Control<TFieldValues>
  name: FieldPath<TFieldValues>
  label: string
  description?: ReactNode
  disabled?: boolean
  className?: string
}) {
  const id = useId()
  return (
    <Form.Field
      control={control}
      name={name}
      render={({ field }) => (
        <ToggleRow
          id={id}
          checked={Boolean(field.value)}
          onCheckedChange={field.onChange}
          label={label}
          description={description}
          disabled={disabled}
          className={className}
        />
      )}
    />
  )
}
