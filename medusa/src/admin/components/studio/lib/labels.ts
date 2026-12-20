export type BadgeTone = "green" | "red" | "blue" | "orange" | "grey" | "purple"

export type SelectOption = {
  value: string
  label: string
}

export type StatusMeta = {
  label: string
  tone: BadgeTone
  known: boolean
  raw?: string
}

export type LookupItem = {
  id: string
  name_ar?: string | null
  name_en?: string | null
  title_ar?: string | null
  title_en?: string | null
  handle?: string | null
  code?: string | null
}

export function lookupLabel(
  item: LookupItem,
  kind: "civilization" | "collection" | "type"
): string {
  if (kind === "collection") {
    return item.title_ar || item.title_en || item.id
  }
  return item.name_ar || item.name_en || item.code || item.id
}

function unknown(raw?: string | null): StatusMeta {
  return {
    label: "حالة أخرى",
    tone: "grey",
    known: false,
    raw: raw ?? undefined,
  }
}

export function productStatusMeta(status?: string | null): StatusMeta {
  switch (status) {
    case "draft":
      return { label: "مسودة", tone: "grey", known: true }
    case "active":
      return { label: "منشور", tone: "green", known: true }
    case "archived":
      return { label: "مؤرشف", tone: "grey", known: true }
    default:
      return unknown(status)
  }
}

export function civilizationStatusMeta(status?: string | null): StatusMeta {
  switch (status) {
    case "draft":
      return { label: "مسودة", tone: "grey", known: true }
    case "announced":
      return { label: "معلنة", tone: "blue", known: true }
    case "live":
      return { label: "منشورة", tone: "green", known: true }
    case "archived":
      return { label: "مؤرشفة", tone: "grey", known: true }
    default:
      return unknown(status)
  }
}

export function collectionStatusMeta(status?: string | null): StatusMeta {
  switch (status) {
    case "draft":
      return { label: "مسودة", tone: "grey", known: true }
    case "scheduled":
      return { label: "مجدولة", tone: "blue", known: true }
    case "live":
      return { label: "منشورة", tone: "green", known: true }
    case "archived":
      return { label: "مؤرشفة", tone: "grey", known: true }
    default:
      return unknown(status)
  }
}

export function productTypeActiveMeta(active: unknown): StatusMeta {
  return active
    ? { label: "نشط", tone: "green", known: true }
    : { label: "غير نشط", tone: "grey", known: true }
}

export function shippingStatusMeta(shipped: boolean): StatusMeta {
  return shipped
    ? { label: "مشحون", tone: "green", known: true }
    : { label: "جاهز للتسليم", tone: "orange", known: true }
}

export function stockStatusMeta(available: number): StatusMeta {
  if (available <= 0) {
    return { label: "نفدت الكمية", tone: "red", known: true }
  }
  if (available <= 2) {
    return { label: "آخر قطعة", tone: "orange", known: true }
  }
  return { label: "مخزون منخفض", tone: "orange", known: true }
}

export function serialStatusMeta(status: string): StatusMeta {
  switch (status) {
    case "allocated":
      return { label: "متاحة", tone: "green", known: true }
    case "reserved":
      return { label: "محجوزة", tone: "blue", known: true }
    case "sold":
      return { label: "مباعة", tone: "grey", known: true }
    default:
      return unknown(status)
  }
}

export type MediaRoleMeta = {
  label: string
  known: boolean
  raw?: string
}

export function mediaRoleMeta(role?: string | null): MediaRoleMeta {
  switch (role) {
    case "hero":
      return { label: "غلاف", known: true }
    case "gallery":
      return { label: "معاينة", known: true }
    case "detail":
      return { label: "تفاصيل", known: true }
    case "editorial":
      return { label: "تحريري", known: true }
    case "packaging":
      return { label: "تغليف", known: true }
    case "float":
      return { label: "هيرو 2 (شفافة)", known: true }
    case "video":
      return { label: "فيديو", known: true }
    default:
      return {
        label: role ? "أخرى" : "—",
        known: false,
        raw: role ?? undefined,
      }
  }
}

export function productNoun(count: number): string {
  if (count === 1) return "منتج واحد"
  if (count >= 2 && count <= 10) return `${count} منتجات`
  return `${count} منتجاً`
}

export function paymentStatusMeta(status?: string | null): StatusMeta {
  switch (status) {
    case "paid":
      return { label: "مدفوع", tone: "green", known: true }
    case "pending":
      return { label: "قيد الانتظار", tone: "orange", known: true }
    case "canceled":
      return { label: "ملغى", tone: "red", known: true }
    case "refunded":
      return { label: "مرتجع", tone: "blue", known: true }
    default:
      return unknown(status)
  }
}

export function fulfillmentStatusMeta(status?: string | null): StatusMeta {
  switch (status) {
    case "unfulfilled":
      return { label: "بانتظار الشحن", tone: "grey", known: true }
    case "fulfilled":
      return { label: "تم التجهيز", tone: "blue", known: true }
    case "shipped":
      return { label: "مشحون", tone: "green", known: true }
    default:
      return unknown(status)
  }
}

export function stockHealthMeta(status?: string | null): StatusMeta {
  switch (status) {
    case "out":
      return { label: "نفدت الكمية", tone: "red", known: true }
    case "last":
      return { label: "آخر قطعة", tone: "orange", known: true }
    case "low":
      return { label: "مخزون منخفض", tone: "orange", known: true }
    case "ok":
      return { label: "متوفر", tone: "green", known: true }
    case "untracked":
      return { label: "غير متتبع", tone: "grey", known: true }
    default:
      return { label: "غير معروف", tone: "grey", known: true }
  }
}

export function variantStockMeta(variant: {
  manage_inventory?: boolean | null
  stock_quantity?: number | null
  low_stock?: boolean | null
}, isSerialized: boolean): StatusMeta | null {
  if (isSerialized) return null
  if (!variant.manage_inventory) return null
  if (variant.stock_quantity === null || variant.stock_quantity === undefined) {
    return null
  }
  if (variant.stock_quantity <= 0) {
    return { label: "نفدت الكمية", tone: "red", known: true }
  }
  if (variant.stock_quantity <= 2) {
    return { label: "آخر قطعة", tone: "orange", known: true }
  }
  if (variant.low_stock || variant.stock_quantity === 3) {
    return { label: "مخزون منخفض", tone: "orange", known: true }
  }
  return null
}
