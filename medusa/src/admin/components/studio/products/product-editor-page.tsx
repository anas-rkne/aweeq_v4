import { ArrowRightMini, Spinner } from "@medusajs/icons"
import {
  Badge,
  Button,
  Skeleton,
  Tabs,
  Tooltip,
  toast,
} from "@medusajs/ui"
import { useCallback, useEffect, useRef, useState } from "react"
import {
  Link,
  useBlocker,
  useLocation,
  useSearchParams,
} from "react-router-dom"
import { studioFetch } from "../api"
import { useStudioQuery } from "../hooks/use-studio-query"
import { StudioPageHeader } from "../layout/studio-page-header"
import { StudioShell } from "../layout/studio-shell"
import { isNotFoundError, toArabicError } from "../lib/errors"
import { productStatusMeta, type LookupItem } from "../lib/labels"
import { ConfirmPrompt } from "../ui/confirm-prompt"
import { ErrorState, LoadingRegion } from "../ui/states"
import { StudioStatusBadge } from "../ui/status-badge"
import { ProductBasicTab } from "./product-basic-tab"
import { ProductContentTab } from "./product-content-tab"
import { ProductEditionTab } from "./product-edition-tab"
import { ProductMediaTab } from "./product-media-tab"
import { ProductSerialsTab } from "./product-serials-tab"
import { ProductVariantsTab } from "./product-variants-tab"
import {
  buildProductForm,
  productDisplayTitle,
  type LookupQuery,
  type ProductAdmin,
  type ProductForm,
  type ProductTabKey,
} from "./types"

const TABS: Array<{ key: ProductTabKey; label: string }> = [
  { key: "basic", label: "الأساسي" },
  { key: "ar", label: "العربية" },
  { key: "en", label: "English" },
  { key: "edition", label: "الإصدار" },
  { key: "variants", label: "الأسعار والمتغيرات" },
  { key: "media", label: "الوسائط" },
  { key: "serials", label: "الأرقام التسلسلية" },
]

function parseTab(value: string | null): ProductTabKey {
  return TABS.some((tab) => tab.key === value)
    ? (value as ProductTabKey)
    : "basic"
}

function buildSavePayload(form: ProductForm) {
  return {
    civilization_id: form.civilization_id,
    collection_id: form.collection_id,
    product_type_id: form.product_type_id,
    is_limited: form.is_limited,
    is_serialized: form.is_serialized,
    edition_size: form.edition_size,
    max_per_customer: form.max_per_customer,
    launch_at: form.launch_at,
    olfactory_pyramid: form.olfactory_pyramid,
    specifications: form.specifications,
    title_ar: form.title_ar,
    title_en: form.title_en,
    subtitle_ar: form.subtitle_ar,
    subtitle_en: form.subtitle_en,
    short_description_ar: form.short_description_ar,
    short_description_en: form.short_description_en,
    description_ar: form.description_ar,
    description_en: form.description_en,
    story_ar: form.story_ar,
    story_en: form.story_en,
    ingredients_ar: form.ingredients_ar,
    ingredients_en: form.ingredients_en,
    ritual_ar: form.ritual_ar,
    ritual_en: form.ritual_en,
    seo_title_ar: form.seo_title_ar,
    seo_title_en: form.seo_title_en,
    seo_description_ar: form.seo_description_ar,
    seo_description_en: form.seo_description_en,
  }
}

function EditorSkeleton() {
  return (
    <LoadingRegion className="space-y-6">
      <div className="space-y-3">
        <Skeleton className="h-3 w-48" />
        <Skeleton className="h-6 w-64" />
        <Skeleton className="h-4 w-80" />
      </div>
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-8 w-24 rounded-full" />
        <Skeleton className="h-8 w-24 rounded-full" />
        <Skeleton className="h-8 w-28 rounded-full" />
        <Skeleton className="h-8 w-28 rounded-full" />
      </div>
      <div className="space-y-4 rounded-lg border border-ui-border-base bg-ui-bg-base p-6">
        <Skeleton className="h-5 w-32" />
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>
        <Skeleton className="h-24 w-full" />
      </div>
    </LoadingRegion>
  )
}

export function ProductEditorPage({ productId }: { productId: string }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()

  const activeTab = parseTab(searchParams.get("tab"))
  const [form, setForm] = useState<ProductForm | null>(null)
  const [baseline, setBaseline] = useState("")
  const [fieldErrors, setFieldErrors] = useState<{
    edition_size?: string
    max_per_customer?: string
  }>({})
  const [visitedTabs, setVisitedTabs] = useState<Set<ProductTabKey>>(
    () => new Set([activeTab])
  )
  const [saving, setSaving] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [actionError, setActionError] = useState<{
    kind: "save" | "publish"
    message: string
    details?: string
  } | null>(null)
  const initializedRef = useRef(false)
  const savingRef = useRef(false)
  const publishingRef = useRef(false)

  const productQuery = useStudioQuery<ProductAdmin>(
    ["product", productId],
    (signal) =>
      studioFetch<ProductAdmin>(`/admin/threeweeq/products/${productId}`, {
        signal,
      })
  )

  const civilizationsQuery: LookupQuery = useStudioQuery<LookupItem[]>(
    ["lookups", "civilizations"],
    async (signal) => {
      const data = await studioFetch<{ civilizations?: LookupItem[] }>(
        "/admin/threeweeq/civilizations",
        { signal }
      )
      return data.civilizations ?? []
    }
  )

  const collectionsQuery: LookupQuery = useStudioQuery<LookupItem[]>(
    ["lookups", "collections"],
    async (signal) => {
      const data = await studioFetch<{ collections?: LookupItem[] }>(
        "/admin/threeweeq/collections",
        { signal }
      )
      return data.collections ?? []
    }
  )

  const productTypesQuery: LookupQuery = useStudioQuery<LookupItem[]>(
    ["lookups", "product-types"],
    async (signal) => {
      const data = await studioFetch<{ product_types?: LookupItem[] }>(
        "/admin/threeweeq/product-types",
        { signal }
      )
      return data.product_types ?? []
    }
  )

  useEffect(() => {
    if (productQuery.data && !initializedRef.current) {
      const next = buildProductForm(productQuery.data)
      setForm(next)
      setBaseline(JSON.stringify(next))
      initializedRef.current = true
    }
  }, [productQuery.data])

  useEffect(() => {
    setVisitedTabs((previous) => {
      if (previous.has(activeTab)) return previous
      const next = new Set(previous)
      next.add(activeTab)
      return next
    })
  }, [activeTab])

  const updateParams = useCallback(
    (
      changes: Record<string, string | null>,
      options?: { replace?: boolean }
    ) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous)
          for (const [key, value] of Object.entries(changes)) {
            if (value === null || value === "") next.delete(key)
            else next.set(key, value)
          }
          return next
        },
        { replace: options?.replace }
      )
    },
    [setSearchParams]
  )

  const activateTab = useCallback(
    (next: ProductTabKey) => {
      updateParams(
        { tab: next === "basic" ? null : next },
        { replace: true }
      )
    },
    [updateParams]
  )

  const updateField = useCallback((key: keyof ProductForm, value: any) => {
    setForm((previous) =>
      previous ? { ...previous, [key]: value } : previous
    )
    if (key === "edition_size" || key === "max_per_customer") {
      setFieldErrors((previous) => {
        if (!previous[key]) return previous
        return { ...previous, [key]: undefined }
      })
    }
  }, [])

  const isDirty =
    form !== null && JSON.stringify(form) !== baseline

  const shouldBlock = useCallback(
    ({
      currentLocation,
      nextLocation,
    }: {
      currentLocation: { pathname: string }
      nextLocation: { pathname: string }
    }) => isDirty && currentLocation.pathname !== nextLocation.pathname,
    [isDirty]
  )

  const blocker = useBlocker(shouldBlock)

  useEffect(() => {
    if (!isDirty) return
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("beforeunload", handler)
    return () => window.removeEventListener("beforeunload", handler)
  }, [isDirty])

  const state = location.state as { from?: unknown } | null
  const backTo =
    typeof state?.from === "string" &&
    state.from.startsWith("/catalog/products")
      ? state.from
      : "/catalog/products"

  async function handleSave() {
    if (!form || savingRef.current) return
    const nextErrors: { edition_size?: string; max_per_customer?: string } = {}
    if (
      form.edition_size !== null &&
      (!Number.isInteger(form.edition_size) || form.edition_size <= 0)
    ) {
      nextErrors.edition_size =
        "حجم الإصدار يجب أن يكون رقماً صحيحاً موجباً."
    }
    if (
      form.max_per_customer !== null &&
      (!Number.isInteger(form.max_per_customer) ||
        form.max_per_customer <= 0)
    ) {
      nextErrors.max_per_customer =
        "الحد الأقصى لكل عميل يجب أن يكون رقماً صحيحاً موجباً."
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      setActionError({
        kind: "save",
        message: "تحقق من الحقول الرقمية في تبويب «الأساسي» قبل الحفظ.",
      })
      return
    }

    setFieldErrors({})
    savingRef.current = true
    setSaving(true)
    setActionError(null)
    try {
      const updated = await studioFetch<ProductAdmin>(
        `/admin/threeweeq/products/${productId}`,
        {
          method: "PUT",
          body: JSON.stringify(buildSavePayload(form)),
        }
      )
      const nextForm = buildProductForm(updated)
      setForm(nextForm)
      setBaseline(JSON.stringify(nextForm))
      toast.success("تم حفظ التغييرات")
      await productQuery.reload()
    } catch (error) {
      const info = toArabicError(error)
      setActionError({ kind: "save", ...info })
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  async function handlePublish() {
    if (publishingRef.current || isDirty) return
    publishingRef.current = true
    setPublishing(true)
    setActionError(null)
    try {
      await studioFetch(`/admin/threeweeq/products/${productId}/publish`, {
        method: "POST",
        body: "{}",
      })
      toast.success("تم نشر المنتج")
      await productQuery.reload()
    } catch (error) {
      const info = toArabicError(error)
      setActionError({ kind: "publish", ...info })
    } finally {
      publishingRef.current = false
      setPublishing(false)
    }
  }

  const blockerPrompt = (
    <ConfirmPrompt
      open={blocker.state === "blocked"}
      onOpenChange={(open) => {
        if (!open && blocker.state === "blocked") {
          blocker.reset()
        }
      }}
      variant="danger"
      title="تغييرات غير محفوظة"
      description="لديك تغييرات غير محفوظة. هل تريد مغادرة الصفحة دون حفظ؟"
      confirmLabel="مغادرة دون حفظ"
      cancelLabel="البقاء في الصفحة"
      onConfirm={() => {
        if (blocker.state === "blocked") {
          blocker.proceed()
        }
      }}
    />
  )

  if (productQuery.error && isNotFoundError(productQuery.error)) {
    return (
      <StudioShell>
        <StudioPageHeader
          title="المنتج غير موجود"
          description="ربما حُذف أو أن الرابط غير صحيح."
          breadcrumbs={[
            { label: "3WEEQ Studio", to: "/catalog/products" },
            { label: "المنتجات", to: backTo },
            { label: "المنتج غير موجود" },
          ]}
          actions={
            <Button asChild variant="secondary" className="min-h-11 md:min-h-0">
              <Link to={backTo}>
                <ArrowRightMini />
                العودة إلى المنتجات
              </Link>
            </Button>
          }
        />
        {blockerPrompt}
      </StudioShell>
    )
  }

  if (!productQuery.data && productQuery.error) {
    const info = toArabicError(productQuery.error)
    return (
      <StudioShell>
        <StudioPageHeader
          title="تفاصيل المنتج"
          breadcrumbs={[
            { label: "3WEEQ Studio", to: "/catalog/products" },
            { label: "المنتجات", to: backTo },
            { label: "تفاصيل المنتج" },
          ]}
        />
        <div className="rounded-lg border border-ui-border-base bg-ui-bg-base p-4">
          <ErrorState
            title="تعذّر تحميل المنتج"
            message={info.message}
            details={info.details}
            onRetry={() => void productQuery.reload()}
          />
        </div>
        {blockerPrompt}
      </StudioShell>
    )
  }

  if (!productQuery.data || !form) {
    return (
      <StudioShell>
        <StudioPageHeader
          title="تفاصيل المنتج"
          breadcrumbs={[
            { label: "3WEEQ Studio", to: "/catalog/products" },
            { label: "المنتجات", to: backTo },
            { label: "تفاصيل المنتج" },
          ]}
        />
        <EditorSkeleton />
        {blockerPrompt}
      </StudioShell>
    )
  }

  const product = productQuery.data
  const profile = product.profile ?? {}
  const title = productDisplayTitle(product, form)
  const isPublished = profile.status === "active"
  const busy = saving || publishing
  const productReloadError =
    productQuery.error && productQuery.data
      ? toArabicError(productQuery.error)
      : null

  const publishButton = (
    <Button
      type="button"
      variant="secondary"
      onClick={() => void handlePublish()}
      disabled={isPublished || isDirty || busy}
      aria-busy={publishing || undefined}
      className="min-h-11 md:min-h-0"
    >
      {publishing ? <Spinner className="animate-spin" /> : null}
      {publishing ? "جارٍ النشر…" : isPublished ? "منشور" : "نشر"}
    </Button>
  )

  const publishAction = isDirty ? (
    <Tooltip content="احفظ التغييرات أولاً">
      <span className="inline-flex">{publishButton}</span>
    </Tooltip>
  ) : isPublished ? (
    <Tooltip content="المنتج منشور بالفعل">
      <span className="inline-flex">{publishButton}</span>
    </Tooltip>
  ) : (
    publishButton
  )

  const serializedVariantIds = (product.variantProfiles ?? [])
    .filter((variantProfile) => Boolean(variantProfile.is_serialized))
    .map((variantProfile) => String(variantProfile.variant_id))

  return (
    <StudioShell>
      <StudioPageHeader
        title={title}
        description="حرّر بيانات المنتج ومحتواه ومتغيراته ووسائطه."
        breadcrumbs={[
          { label: "3WEEQ Studio", to: "/catalog/products" },
          { label: "المنتجات", to: backTo },
          { label: title },
        ]}
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <StudioStatusBadge meta={productStatusMeta(profile.status)} />
            {isDirty ? (
              <Badge color="orange" size="xsmall" rounded="full">
                تغييرات غير محفوظة
              </Badge>
            ) : null}
          </div>
        }
        actions={
          <>
            <Button
              type="button"
              variant="primary"
              onClick={() => void handleSave()}
              disabled={!isDirty || busy}
              aria-busy={saving || undefined}
              className="min-h-11 md:min-h-0"
            >
              {saving ? <Spinner className="animate-spin" /> : null}
              {saving ? "جارٍ الحفظ…" : "حفظ التغييرات"}
            </Button>
            {publishAction}
            <Button asChild variant="secondary" className="min-h-11 md:min-h-0">
              <Link to={backTo}>
                <ArrowRightMini />
                العودة إلى المنتجات
              </Link>
            </Button>
          </>
        }
      />

      {actionError ? (
        <ErrorState
          title={actionError.kind === "save" ? "تعذّر الحفظ" : "تعذّر النشر"}
          message={actionError.message}
          details={actionError.details}
          onRetry={
            actionError.kind === "save"
              ? () => void handleSave()
              : () => void handlePublish()
          }
        />
      ) : null}

      {productReloadError ? (
        <ErrorState
          title="تعذّر تحديث بيانات المنتج"
          message={productReloadError.message}
          details={productReloadError.details}
          onRetry={() => void productQuery.reload()}
        />
      ) : null}

      <Tabs
        dir="rtl"
        value={activeTab}
        onValueChange={(value) => activateTab(parseTab(value))}
      >
        <Tabs.List
          aria-label="أقسام المنتج"
          className="flex w-full items-center gap-2 overflow-x-auto border-b border-ui-border-base pb-2"
        >
          {TABS.map((tab) => (
            <Tabs.Trigger
              key={tab.key}
              value={tab.key}
              type="button"
              className="shrink-0"
            >
              {tab.label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>

        <div className="pt-4">
          {TABS.map((tab) =>
            visitedTabs.has(tab.key) ? (
              <Tabs.Content
                key={tab.key}
                value={tab.key}
                forceMount
                className="outline-none data-[state=inactive]:hidden"
              >
                {tab.key === "basic" ? (
                  <ProductBasicTab
                    form={form}
                    update={updateField}
                    fieldErrors={fieldErrors}
                    lookups={{
                      civilizations: civilizationsQuery,
                      collections: collectionsQuery,
                      productTypes: productTypesQuery,
                    }}
                    onGoSerials={() => activateTab("serials")}
                    disabled={busy}
                  />
                ) : null}
                {tab.key === "ar" ? (
                  <ProductContentTab
                    locale="ar"
                    form={form}
                    update={updateField}
                    disabled={busy}
                  />
                ) : null}
                {tab.key === "en" ? (
                  <ProductContentTab
                    locale="en"
                    form={form}
                    update={updateField}
                    disabled={busy}
                  />
                ) : null}
                {tab.key === "edition" ? (
                  <ProductEditionTab
                    form={form}
                    update={updateField}
                    disabled={busy}
                  />
                ) : null}
                {tab.key === "variants" ? (
                  <ProductVariantsTab
                    productId={productId}
                    variants={product.core?.variants ?? []}
                    serializedVariantIds={serializedVariantIds}
                    onChanged={async () => {
                      await productQuery.reload()
                    }}
                  />
                ) : null}
                {tab.key === "media" ? (
                  <ProductMediaTab
                    productId={productId}
                    media={product.media ?? []}
                    heroMediaId={
                      profile.hero_media_id
                        ? String(profile.hero_media_id)
                        : null
                    }
                    productTitle={title}
                    onChanged={async () => {
                      await productQuery.reload()
                    }}
                  />
                ) : null}
                {tab.key === "serials" ? (
                  <ProductSerialsTab
                    variantProfiles={product.variantProfiles ?? []}
                    coreVariants={product.core?.variants ?? []}
                    onGoBasic={() => activateTab("basic")}
                  />
                ) : null}
              </Tabs.Content>
            ) : null
          )}
        </div>
      </Tabs>

      {blockerPrompt}
    </StudioShell>
  )
}
