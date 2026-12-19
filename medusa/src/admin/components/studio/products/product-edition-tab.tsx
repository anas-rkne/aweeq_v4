import { Heading, Input } from "@medusajs/ui"
import { useEffect, useId, useState } from "react"
import { StudioFieldGroup } from "../ui/form-field"
import type { ProductForm } from "./types"

const PYRAMID_GROUPS = [
  { key: "top", label: "المقدمة" },
  { key: "heart", label: "القلب" },
  { key: "base", label: "القاعدة" },
] as const

type PyramidGroup = (typeof PYRAMID_GROUPS)[number]["key"]

const SPEC_FIELDS = [
  { key: "concentration", label: "التركيز" },
  { key: "origin", label: "المصدر" },
  { key: "edition", label: "الإصدار" },
] as const

function parseList(text: string): string[] {
  return text
    .split(/[،,]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

function arraysEqual(a: string[], b: string[]) {
  return a.length === b.length && a.every((item, index) => item === b[index])
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.map((item) => String(item)).filter(Boolean)
}

export function ProductEditionTab({
  form,
  update,
  disabled,
}: {
  form: ProductForm
  update: (key: keyof ProductForm, value: any) => void
  disabled?: boolean
}) {
  const [pyramidText, setPyramidText] = useState<Record<PyramidGroup, string>>(
    () => ({
      top: toStringArray(form.olfactory_pyramid?.top).join("، "),
      heart: toStringArray(form.olfactory_pyramid?.heart).join("، "),
      base: toStringArray(form.olfactory_pyramid?.base).join("، "),
    })
  )

  useEffect(() => {
    setPyramidText((previous) => {
      let changed = false
      const next = { ...previous }
      for (const group of PYRAMID_GROUPS) {
        const formArray = toStringArray(
          form.olfactory_pyramid?.[group.key]
        )
        if (!arraysEqual(parseList(previous[group.key]), formArray)) {
          next[group.key] = formArray.join("، ")
          changed = true
        }
      }
      return changed ? next : previous
    })
  }, [form.olfactory_pyramid])

  const baseId = useId()
  const specBaseId = useId()

  return (
    <div className="space-y-6">
      <section className="space-y-4 rounded-lg border border-ui-border-base bg-ui-bg-base p-4 md:p-6">
        <Heading level="h2" className="text-ui-fg-base">
          الهرم العطري
        </Heading>
        <div className="space-y-4">
          {PYRAMID_GROUPS.map((group) => {
            const id = `${baseId}-${group.key}`
            return (
              <StudioFieldGroup
                key={group.key}
                id={id}
                label={group.label}
                optional
                hint="افصل بين المكونات بفاصلة (مثل: زعفران، لبان، برغموت)."
              >
                <Input
                  id={id}
                  value={pyramidText[group.key]}
                  placeholder="زعفران، لبان، برغموت"
                  onChange={(event) => {
                    const text = event.target.value
                    setPyramidText((previous) => ({
                      ...previous,
                      [group.key]: text,
                    }))
                    update("olfactory_pyramid", {
                      ...form.olfactory_pyramid,
                      [group.key]: parseList(text),
                    })
                  }}
                  disabled={disabled}
                />
              </StudioFieldGroup>
            )
          })}
        </div>
      </section>

      <section className="space-y-4 rounded-lg border border-ui-border-base bg-ui-bg-base p-4 md:p-6">
        <Heading level="h2" className="text-ui-fg-base">
          المواصفات
        </Heading>
        <div className="grid gap-4 md:grid-cols-3">
          {SPEC_FIELDS.map((field) => {
            const id = `${specBaseId}-${field.key}`
            const value = String(form.specifications?.[field.key] ?? "")
            return (
              <StudioFieldGroup
                key={field.key}
                id={id}
                label={field.label}
                optional
              >
                <Input
                  id={id}
                  value={value}
                  onChange={(event) =>
                    update("specifications", {
                      ...form.specifications,
                      [field.key]: event.target.value,
                    })
                  }
                  disabled={disabled}
                />
              </StudioFieldGroup>
            )
          })}
        </div>
      </section>
    </div>
  )
}
