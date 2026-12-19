import type { LookupItem } from "../lib/labels"

export type TranslationRow = Record<string, any> & {
  locale?: string
}

export type CoreVariant = {
  id: string
  title?: string | null
  sku?: string | null
  manage_inventory?: boolean | null
  stock_quantity?: number | null
  stock_reserved?: number | null
  low_stock?: boolean | null
  prices?: Array<{
    id?: string
    amount?: number
    currency_code?: string
  }>
}

export type MediaRow = {
  id: string
  url: string
  role?: string | null
  sort_order?: number | null
  mime_type?: string | null
  alt_ar?: string | null
  alt_en?: string | null
  width?: number | null
  height?: number | null
  bytes?: number | null
}

export type VariantProfile = {
  variant_id: string
  product_id?: string
  size_ml?: number | null
  concentration?: string | null
  packaging?: string | null
  is_serialized?: boolean | null
  edition_size?: number | null
  [key: string]: any
}

export type ProductAdmin = {
  profile: Record<string, any>
  translations: TranslationRow[]
  variantProfiles: VariantProfile[]
  media: MediaRow[]
  core?: {
    id: string
    title?: string
    handle?: string
    status?: string
    thumbnail?: string | null
    variants?: CoreVariant[]
    options?: Array<{
      id: string
      title: string
      values?: Array<{ value: string }>
    }>
  } | null
}

export type ProductTabKey =
  | "basic"
  | "ar"
  | "en"
  | "edition"
  | "variants"
  | "media"
  | "serials"

export type ProductForm = {
  civilization_id: string
  collection_id: string | null
  product_type_id: string
  is_limited: boolean
  is_serialized: boolean
  edition_size: number | null
  max_per_customer: number | null
  launch_at: string | null
  olfactory_pyramid: Record<string, any>
  specifications: Record<string, any>
  title_ar: string
  title_en: string
  subtitle_ar: string
  subtitle_en: string
  short_description_ar: string
  short_description_en: string
  description_ar: string
  description_en: string
  story_ar: string
  story_en: string
  ingredients_ar: string
  ingredients_en: string
  ritual_ar: string
  ritual_en: string
  seo_title_ar: string
  seo_title_en: string
  seo_description_ar: string
  seo_description_en: string
}

export type LookupQuery = {
  data: LookupItem[] | null
  error: unknown
  isLoading: boolean
  isFetching: boolean
  reload: () => Promise<void>
}

export function parseJsonObject(value: unknown): Record<string, any> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, any>
  }
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value)
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, any>
      }
    } catch {
      return {}
    }
  }
  return {}
}

function numberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export function getTranslation(
  product: ProductAdmin,
  locale: "ar" | "en"
): Record<string, any> {
  return (
    (product.translations ?? []).find(
      (translation) => translation.locale === locale
    ) ?? {}
  )
}

export function buildProductForm(product: ProductAdmin): ProductForm {
  const profile = product.profile ?? {}
  const ar = getTranslation(product, "ar")
  const en = getTranslation(product, "en")

  return {
    civilization_id: profile.civilization_id
      ? String(profile.civilization_id)
      : "",
    collection_id: profile.collection_id
      ? String(profile.collection_id)
      : null,
    product_type_id: profile.product_type_id
      ? String(profile.product_type_id)
      : "",
    is_limited: Boolean(profile.is_limited),
    is_serialized: Boolean(profile.is_serialized),
    edition_size: numberOrNull(profile.edition_size),
    max_per_customer: numberOrNull(profile.max_per_customer),
    launch_at:
      profile.launch_at === null || profile.launch_at === undefined
        ? null
        : String(profile.launch_at),
    olfactory_pyramid: parseJsonObject(profile.olfactory_pyramid),
    specifications: parseJsonObject(profile.specifications),
    title_ar: String(ar.title ?? ""),
    title_en: String(en.title ?? ""),
    subtitle_ar: String(ar.subtitle ?? ""),
    subtitle_en: String(en.subtitle ?? ""),
    short_description_ar: String(ar.short_description ?? ""),
    short_description_en: String(en.short_description ?? ""),
    description_ar: String(ar.description ?? ""),
    description_en: String(en.description ?? ""),
    story_ar: String(ar.story ?? ""),
    story_en: String(en.story ?? ""),
    ingredients_ar: String(ar.ingredients ?? ""),
    ingredients_en: String(en.ingredients ?? ""),
    ritual_ar: String(ar.ritual ?? ""),
    ritual_en: String(en.ritual ?? ""),
    seo_title_ar: String(ar.seo_title ?? ""),
    seo_title_en: String(en.seo_title ?? ""),
    seo_description_ar: String(ar.seo_description ?? ""),
    seo_description_en: String(en.seo_description ?? ""),
  }
}

export function productDisplayTitle(
  product: ProductAdmin,
  form?: ProductForm | null
): string {
  const ar = form?.title_ar ?? getTranslation(product, "ar").title
  const en = form?.title_en ?? getTranslation(product, "en").title
  const title = String(ar ?? "").trim() || String(en ?? "").trim()
  return title || "تفاصيل المنتج"
}

export function aedPriceOf(variant: CoreVariant): string {
  const price = (variant.prices ?? []).find(
    (entry) => entry.currency_code === "aed"
  )
  return price?.amount !== undefined && price?.amount !== null
    ? String(price.amount)
    : ""
}

export function stockValueOf(variant: CoreVariant): string {
  if (!variant.manage_inventory) return ""
  return variant.stock_quantity === null || variant.stock_quantity === undefined
    ? ""
    : String(variant.stock_quantity)
}
