import { ArrowPath, PlusMini } from "@medusajs/icons"
import {
  Badge,
  Button,
  IconButton,
  Label,
  Skeleton,
  Text,
  Tooltip,
  toast,
} from "@medusajs/ui"
import { useCallback, useEffect, useId, useRef, useState } from "react"
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom"
import { studioFetch } from "../api"
import { useStudioQuery } from "../hooks/use-studio-query"
import { StudioShell } from "../layout/studio-shell"
import { StudioPageHeader } from "../layout/studio-page-header"
import { toArabicError } from "../lib/errors"
import { formatNumber } from "../lib/format"
import {
  lookupLabel,
  productStatusMeta,
  type LookupItem,
} from "../lib/labels"
import { FilterBar, StudioSearchInput } from "../ui/filter-bar"
import { StudioSelect } from "../ui/form-field"
import { Pagination } from "../ui/pagination"
import {
  EmptyState,
  ErrorState,
  LoadingRegion,
  NoResultsState,
  TableSkeleton,
} from "../ui/states"
import { StudioStatusBadge } from "../ui/status-badge"
import { StudioTable, type StudioColumn } from "../ui/studio-table"
import { ProductCreateModal } from "./product-create-modal"
import type { LookupQuery } from "./types"

const PAGE_SIZE = 20

type ProductRow = {
  product_id: string
  title_ar: string | null
  title_en: string | null
  status: string
  is_serialized: boolean
  edition_size: number | null
  collection_handle?: string | null
}

type ProductsResponse = {
  items: ProductRow[]
  count: number
}

type FilterSelectProps = {
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
  placeholder?: string
  disabled?: boolean
  loading?: boolean
  error?: boolean
  onRetry?: () => void
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
  placeholder,
  disabled,
  loading,
  error,
  onRetry,
}: FilterSelectProps) {
  const id = useId()
  return (
    <div className="flex min-w-0 flex-col gap-1.5 md:w-44">
      <Label htmlFor={id} size="small" weight="plus" className="text-ui-fg-base">
        {label}
      </Label>
      <StudioSelect
        id={id}
        value={value}
        onChange={onChange}
        options={options}
        placeholder={
          loading ? "جارٍ تحميل الخيارات…" : placeholder ?? "اختر…"
        }
        disabled={disabled || loading || error}
        invalid={error}
      />
      {error ? (
        <div className="flex flex-wrap items-center gap-1 text-xs text-ui-fg-error">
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

export function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()

  const q = (searchParams.get("q") ?? "").trim()
  const statusRaw = searchParams.get("status") ?? ""
  const status = ["draft", "active", "archived"].includes(statusRaw)
    ? statusRaw
    : ""
  const civilizationId = searchParams.get("civilization_id") ?? ""
  const collectionId = searchParams.get("collection_id") ?? ""
  const pageRaw = Number(searchParams.get("page") ?? "1")
  const page =
    Number.isInteger(pageRaw) && pageRaw >= 1 ? pageRaw : 1
  const newOpen = searchParams.get("new") === "1"

  const [searchInput, setSearchInput] = useState(q)
  const [publishingIds, setPublishingIds] = useState<Set<string>>(new Set())
  const publishingRef = useRef<Set<string>>(new Set())
  const [publishError, setPublishError] = useState<{
    error: unknown
    productId: string
  } | null>(null)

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

  useEffect(() => {
    setSearchInput(q)
  }, [q])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = searchInput.trim()
      if (next === q) return
      updateParams({ q: next || null, page: null }, { replace: true })
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchInput, q, updateParams])

  const productsQuery = useStudioQuery<ProductsResponse>(
    ["products", { q, status, civilizationId, collectionId, page }],
    (signal) => {
      const params = new URLSearchParams({
        limit: String(PAGE_SIZE),
        offset: String((page - 1) * PAGE_SIZE),
      })
      if (q) params.set("q", q)
      if (status) params.set("status", status)
      if (civilizationId) params.set("civilization_id", civilizationId)
      if (collectionId) params.set("collection_id", collectionId)
      return studioFetch<ProductsResponse>(
        `/admin/threeweeq/products?${params.toString()}`,
        { signal }
      )
    },
    { keepPreviousData: true }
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
    },
    { enabled: newOpen }
  )

  const total = productsQuery.data?.count ?? 0
  const products = productsQuery.data?.items ?? []
  const hasActiveFilters = Boolean(
    q || status || civilizationId || collectionId
  )

  useEffect(() => {
    if (!productsQuery.data) return
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
    if (page > totalPages) {
      updateParams(
        { page: totalPages > 1 ? String(totalPages) : null },
        { replace: true }
      )
    }
  }, [productsQuery.data, total, page, updateParams])

  function commitSearchImmediately() {
    const next = searchInput.trim()
    if (next !== q) {
      updateParams({ q: next || null, page: null }, { replace: true })
    }
  }

  function clearSearch() {
    setSearchInput("")
    if (q) updateParams({ q: null, page: null }, { replace: true })
  }

  function clearFilters() {
    setSearchInput("")
    updateParams(
      {
        q: null,
        status: null,
        civilization_id: null,
        collection_id: null,
        page: null,
      },
      { replace: false }
    )
  }

  async function handlePublish(productId: string) {
    if (publishingRef.current.has(productId)) return
    publishingRef.current.add(productId)
    setPublishingIds(new Set(publishingRef.current))
    setPublishError(null)
    try {
      await studioFetch(`/admin/threeweeq/products/${productId}/publish`, {
        method: "POST",
        body: "{}",
      })
      toast.success("تم نشر المنتج")
      await productsQuery.reload()
    } catch (error) {
      setPublishError({ error, productId })
    } finally {
      publishingRef.current.delete(productId)
      setPublishingIds(new Set(publishingRef.current))
    }
  }

  const productErrorMessage = productsQuery.error
    ? toArabicError(productsQuery.error)
    : null
  const publishErrorMessage = publishError
    ? toArabicError(publishError.error)
    : null

  const listPath = `${location.pathname}${location.search}`
  const fromState = { from: listPath }

  const columns: StudioColumn<ProductRow>[] = [
    {
      id: "product",
      header: "المنتج",
      cell: (product) => {
        const primary = product.title_ar || product.title_en || "—"
        const secondary =
          product.title_ar &&
          product.title_en &&
          product.title_ar !== product.title_en
            ? product.title_en
            : null
        return (
          <div className="min-w-[220px] space-y-0.5">
            <Link
              to={`/catalog/products/${product.product_id}`}
              state={fromState}
              className="rounded-sm font-medium text-ui-fg-base outline-none hover:text-ui-fg-interactive hover:underline focus-visible:shadow-borders-interactive-with-focus"
            >
              {primary}
            </Link>
            {secondary ? (
              <Text size="xsmall" className="text-ui-fg-subtle">
                {secondary}
              </Text>
            ) : null}
          </div>
        )
      },
    },
    {
      id: "status",
      header: "الحالة",
      cell: (product) => (
        <StudioStatusBadge meta={productStatusMeta(product.status)} />
      ),
    },
    {
      id: "edition",
      header: "الإصدار",
      cell: (product) =>
        product.is_serialized && product.edition_size ? (
          <Badge color="grey" size="2xsmall" rounded="full">
            مرقّم · {formatNumber(product.edition_size)} نسخة
          </Badge>
        ) : (
          <span className="text-ui-fg-muted">—</span>
        ),
    },
    {
      id: "actions",
      header: "الإجراءات",
      align: "end",
      cell: (product) => {
        const name = product.title_ar || product.title_en || product.product_id
        const publishing = publishingIds.has(product.product_id)
        return (
          <div className="flex items-center justify-end gap-2">
            <Button asChild size="small" variant="secondary">
              <Link
                to={`/catalog/products/${product.product_id}`}
                state={fromState}
                aria-label={`تعديل منتج ${name}`}
              >
                تعديل
              </Link>
            </Button>
            {product.status !== "active" ? (
              <Button
                type="button"
                size="small"
                variant="secondary"
                isLoading={publishing}
                disabled={publishing}
                onClick={() => void handlePublish(product.product_id)}
                aria-label={`نشر منتج ${name}`}
              >
                نشر
              </Button>
            ) : null}
          </div>
        )
      },
    },
  ]

  const renderMobileCard = (product: ProductRow) => {
    const primary = product.title_ar || product.title_en || "—"
    const secondary =
      product.title_ar &&
      product.title_en &&
      product.title_ar !== product.title_en
        ? product.title_en
        : null
    const name = product.title_ar || product.title_en || product.product_id
    const publishing = publishingIds.has(product.product_id)

    return (
      <div className="space-y-3">
        <div className="space-y-1">
          <Link
            to={`/catalog/products/${product.product_id}`}
            state={fromState}
            className="block rounded-sm font-medium text-ui-fg-base outline-none hover:text-ui-fg-interactive hover:underline focus-visible:shadow-borders-interactive-with-focus"
          >
            {primary}
          </Link>
          {secondary ? (
            <Text size="xsmall" className="text-ui-fg-subtle">
              {secondary}
            </Text>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StudioStatusBadge meta={productStatusMeta(product.status)} />
          {product.is_serialized && product.edition_size ? (
            <Badge color="grey" size="2xsmall" rounded="full">
              مرقّم · {formatNumber(product.edition_size)} نسخة
            </Badge>
          ) : null}
        </div>
        <div className="flex flex-col gap-2">
          <Button asChild size="base" variant="secondary" className="min-h-11">
            <Link
              to={`/catalog/products/${product.product_id}`}
              state={fromState}
              aria-label={`تعديل منتج ${name}`}
            >
              تعديل
            </Link>
          </Button>
          {product.status !== "active" ? (
            <Button
              type="button"
              size="base"
              variant="secondary"
              className="min-h-11"
              isLoading={publishing}
              disabled={publishing}
              onClick={() => void handlePublish(product.product_id)}
              aria-label={`نشر منتج ${name}`}
            >
              نشر
            </Button>
          ) : null}
        </div>
      </div>
    )
  }

  const showInitialSkeleton = !productsQuery.data && productsQuery.isLoading
  const showInitialError =
    !productsQuery.data && Boolean(productsQuery.error) && !productsQuery.isLoading

  const summary = !productsQuery.data
    ? productsQuery.isFetching
      ? "جارٍ التحميل…"
      : ""
    : total === 0
      ? "لا توجد منتجات"
      : `النتائج: ${formatNumber(total)}`

  const statusOptions = [
    { value: "all", label: "كل الحالات" },
    { value: "draft", label: "مسودة" },
    { value: "active", label: "منشور" },
    { value: "archived", label: "مؤرشف" },
  ]

  const civilizationOptions = [
    { value: "all", label: "كل الحضارات" },
    ...(civilizationsQuery.data ?? []).map((item) => ({
      value: item.id,
      label: lookupLabel(item, "civilization"),
    })),
  ]

  const collectionOptions = [
    { value: "all", label: "كل المجموعات" },
    ...(collectionsQuery.data ?? []).map((item) => ({
      value: item.id,
      label: lookupLabel(item, "collection"),
    })),
  ]

  return (
    <StudioShell>
      <StudioPageHeader
        title="المنتجات"
        description="إدارة قطع الكتالوج وحالة نشرها"
        actions={
          <>
            <Button
              type="button"
              variant="primary"
              className="min-h-11 md:min-h-0"
              onClick={() => updateParams({ new: "1" }, { replace: true })}
            >
              <PlusMini />
              منتج جديد
            </Button>
            <Tooltip content="تحديث">
              <IconButton
                type="button"
                variant="primary"
                size="base"
                aria-label="تحديث قائمة المنتجات"
                isLoading={productsQuery.isFetching}
                onClick={() => void productsQuery.reload()}
                className="min-h-11 min-w-11 md:min-h-0 md:min-w-0"
              >
                <ArrowPath />
              </IconButton>
            </Tooltip>
          </>
        }
      />

      <FilterBar
        summary={summary}
        isFetching={productsQuery.isFetching && Boolean(productsQuery.data)}
        hasActiveFilters={hasActiveFilters}
        onClear={clearFilters}
      >
        <StudioSearchInput
          className="md:flex-1"
          label="البحث"
          placeholder="ابحث بالعنوان العربي أو الإنجليزي…"
          value={searchInput}
          onChange={setSearchInput}
          onClear={clearSearch}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault()
              commitSearchImmediately()
            }
          }}
          isFetching={productsQuery.isFetching && Boolean(productsQuery.data)}
        />
        <FilterSelect
          label="الحالة"
          value={status || "all"}
          onChange={(next) =>
            updateParams({
              status: next === "all" ? null : next,
              page: null,
            })
          }
          options={statusOptions}
          placeholder="كل الحالات"
        />
        <FilterSelect
          label="الحضارة"
          value={civilizationId || "all"}
          onChange={(next) =>
            updateParams({
              civilization_id: next === "all" ? null : next,
              page: null,
            })
          }
          options={civilizationOptions}
          placeholder="كل الحضارات"
          loading={!civilizationsQuery.data && !civilizationsQuery.error}
          error={Boolean(civilizationsQuery.error)}
          onRetry={() => void civilizationsQuery.reload()}
        />
        <FilterSelect
          label="المجموعة"
          value={collectionId || "all"}
          onChange={(next) =>
            updateParams({
              collection_id: next === "all" ? null : next,
              page: null,
            })
          }
          options={collectionOptions}
          placeholder="كل المجموعات"
          loading={!collectionsQuery.data && !collectionsQuery.error}
          error={Boolean(collectionsQuery.error)}
          onRetry={() => void collectionsQuery.reload()}
        />
      </FilterBar>

      {publishErrorMessage && publishError ? (
        <ErrorState
          title="تعذّر نشر المنتج"
          message={publishErrorMessage.message}
          details={publishErrorMessage.details}
          onRetry={
            publishingIds.has(publishError.productId)
              ? undefined
              : () => void handlePublish(publishError.productId)
          }
        />
      ) : null}

      {showInitialSkeleton ? <TableSkeleton rows={5} columns={4} /> : null}

      {showInitialError && productErrorMessage ? (
        <div className="rounded-lg border border-ui-border-base bg-ui-bg-base p-4">
          <ErrorState
            title="تعذّر تحميل المنتجات"
            message={productErrorMessage.message}
            details={productErrorMessage.details}
            onRetry={() => void productsQuery.reload()}
          />
        </div>
      ) : null}

      {productsQuery.data ? (
        total === 0 ? (
          <div className="rounded-lg border border-ui-border-base bg-ui-bg-base">
            {hasActiveFilters ? (
              <NoResultsState
                title="لا توجد منتجات مطابقة"
                message="جرّب تغيير البحث أو الفلاتر الحالية."
                actionLabel="مسح الفلاتر"
                onAction={clearFilters}
              />
            ) : (
              <EmptyState
                title="لم تُضف منتجات بعد"
                message="ابدأ بإضافة أول منتج لتظهر في الكتالوج."
                action={{
                  label: "إضافة أول منتج",
                  to: "/catalog/products?new=1",
                }}
              />
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {productErrorMessage ? (
              <ErrorState
                title="تعذّر تحديث القائمة"
                message={productErrorMessage.message}
                details={productErrorMessage.details}
                onRetry={() => void productsQuery.reload()}
              />
            ) : null}

            {products.length === 0 ? (
              <LoadingRegion className="rounded-lg border border-ui-border-base bg-ui-bg-base p-4">
                <div className="space-y-3">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-3/4" />
                </div>
              </LoadingRegion>
            ) : (
              <StudioTable
                columns={columns}
                rows={products}
                getRowKey={(product) => product.product_id}
                caption="قائمة المنتجات"
                isFetching={productsQuery.isFetching}
                mobileCard={renderMobileCard}
              />
            )}

            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={total}
              onPageChange={(next) =>
                updateParams({
                  page: next > 1 ? String(next) : null,
                })
              }
              disabled={productsQuery.isFetching}
            />
          </div>
        )
      ) : null}

      {newOpen ? (
        <ProductCreateModal
          civilizationsQuery={civilizationsQuery}
          productTypesQuery={productTypesQuery}
          onClose={() => updateParams({ new: null }, { replace: true })}
          onCreated={(productId) => {
            if (productId) {
              const listParams = new URLSearchParams(searchParams)
              listParams.delete("new")
              const query = listParams.toString()
              navigate(`/catalog/products/${productId}`, {
                state: {
                  from: `${location.pathname}${query ? `?${query}` : ""}`,
                },
              })
            } else {
              updateParams({ new: null }, { replace: true })
              void productsQuery.reload()
            }
          }}
        />
      ) : null}
    </StudioShell>
  )
}
