import { z } from "zod"
import type { SelectOption } from "../lib/labels"

export type EntityKind = "civilization" | "collection" | "productType"
export type EntityRecord = Record<string, any>
export type EntityFieldType =
  | "text"
  | "textarea"
  | "select"
  | "switch"
  | "number"
  | "color"
  | "lookup"
export type EntitySection = "identity" | "contentAr" | "contentEn" | "appearance"

export type EntityField = {
  name: string
  label: string
  section: EntitySection
  type: EntityFieldType
  optional?: boolean
  hint?: string
  rows?: number
  ltr?: boolean
  options?: SelectOption[]
  readOnlyOnEdit?: boolean
  readOnlyHint?: string
  fullWidth?: boolean
}

export type EntitySchema = {
  kind: EntityKind
  resource: string
  responseKey: string
  route: string
  title: string
  description: string
  noun: string
  newLabel: string
  createDescription: string
  emptyTitle: string
  emptyMessage: string
  fields: EntityField[]
  toFormValues: (item?: EntityRecord) => Record<string, any>
  toPayload: (
    values: Record<string, any>,
    editing: EntityRecord | null
  ) => Record<string, unknown>
  getDisplayName: (item: EntityRecord) => string
  getSubtitle: (item: EntityRecord) => string | null
}

const STATUS_OPTIONS: Record<string, SelectOption[]> = {
  civilization: [
    { value: "draft", label: "مسودة" },
    { value: "announced", label: "معلنة" },
    { value: "live", label: "منشورة" },
    { value: "archived", label: "مؤرشفة" },
  ],
  collection: [
    { value: "draft", label: "مسودة" },
    { value: "scheduled", label: "مجدولة" },
    { value: "live", label: "منشورة" },
    { value: "archived", label: "مؤرشفة" },
  ],
}

function buildFormValues(
  fields: EntityField[],
  item?: EntityRecord
): Record<string, any> {
  const values: Record<string, any> = {}
  for (const field of fields) {
    if (field.type === "switch") {
      values[field.name] = item ? Boolean(item[field.name]) : true
    } else if (field.name === "sort_order") {
      values[field.name] =
        item && item.sort_order !== null && item.sort_order !== undefined
          ? String(item.sort_order)
          : "0"
    } else if (field.name === "status") {
      values[field.name] = item?.status ?? "draft"
    } else {
      const value = item?.[field.name]
      values[field.name] =
        value === null || value === undefined ? "" : String(value)
    }
  }
  return values
}

function contentFields(
  prefix: "name" | "title",
  section: "contentAr" | "contentEn"
): EntityField[] {
  const isArabic = section === "contentAr"
  const language = isArabic ? "بالعربية" : "بالإنجليزية"
  return [
    {
      name: `${prefix}_${isArabic ? "ar" : "en"}`,
      label: `${prefix === "name" ? "الاسم" : "العنوان"} ${language}`,
      section,
      type: "text",
      ltr: !isArabic,
    },
    {
      name: `subtitle_${isArabic ? "ar" : "en"}`,
      label: `العنوان الفرعي ${language}`,
      section,
      type: "text",
      optional: true,
      ltr: !isArabic,
    },
    {
      name: `description_${isArabic ? "ar" : "en"}`,
      label: `الوصف ${language}`,
      section,
      type: "textarea",
      rows: 4,
      optional: true,
      ltr: !isArabic,
      fullWidth: true,
    },
    {
      name: `story_${isArabic ? "ar" : "en"}`,
      label: `الحكاية ${language}`,
      section,
      type: "textarea",
      rows: 4,
      optional: true,
      ltr: !isArabic,
      fullWidth: true,
    },
    {
      name: `seo_title_${isArabic ? "ar" : "en"}`,
      label: `عنوان SEO ${language}`,
      section,
      type: "text",
      optional: true,
      ltr: !isArabic,
    },
    {
      name: `seo_description_${isArabic ? "ar" : "en"}`,
      label: `وصف SEO ${language}`,
      section,
      type: "textarea",
      rows: 3,
      optional: true,
      ltr: !isArabic,
      fullWidth: true,
    },
  ]
}

function basePayload(
  fields: EntityField[],
  values: Record<string, any>,
  editing: EntityRecord | null,
  options?: { nullEmpty?: boolean }
) {
  const payload: Record<string, unknown> = {}
  if (editing?.id) payload.id = editing.id
  for (const field of fields) {
    const value = values[field.name]
    if (field.type === "switch") {
      payload[field.name] = Boolean(value)
    } else if (field.name === "sort_order") {
      const text = String(value ?? "").trim()
      payload.sort_order = text === "" ? 0 : Number(text)
    } else if (field.name === "status") {
      payload.status = value || "draft"
    } else if (options?.nullEmpty) {
      payload[field.name] =
        value === null || value === undefined || value === ""
          ? null
          : value
    } else {
      payload[field.name] = value ?? ""
    }
  }
  return payload
}

const CIVILIZATION_FIELDS: EntityField[] = [
  {
    name: "code",
    label: "الرمز",
    section: "identity",
    type: "text",
    ltr: true,
    hint: "رمز داخلي بأحرف لاتينية، مثال: babylon.",
  },
  {
    name: "status",
    label: "الحالة",
    section: "identity",
    type: "select",
    options: STATUS_OPTIONS.civilization,
  },
  {
    name: "sort_order",
    label: "ترتيب العرض",
    section: "identity",
    type: "number",
    optional: true,
    hint: "رقم صحيح يحدد ترتيب الظهور.",
  },
  ...contentFields("name", "contentAr"),
  ...contentFields("name", "contentEn"),
  {
    name: "accent_color",
    label: "لون التمييز",
    section: "appearance",
    type: "color",
    optional: true,
    ltr: true,
    hint: "قيمة HEX مثل #C9A227.",
  },
]

const COLLECTION_FIELDS: EntityField[] = [
  {
    name: "handle",
    label: "الرابط المختصر",
    section: "identity",
    type: "text",
    ltr: true,
    hint: "أحرف إنجليزية صغيرة وأرقام وشرطات.",
  },
  {
    name: "civilization_id",
    label: "الحضارة",
    section: "identity",
    type: "lookup",
    optional: true,
    hint: "اختياري؛ اربط المجموعة بحضارة إن وُجدت.",
  },
  {
    name: "status",
    label: "الحالة",
    section: "identity",
    type: "select",
    options: STATUS_OPTIONS.collection,
  },
  {
    name: "sort_order",
    label: "ترتيب العرض",
    section: "identity",
    type: "number",
    optional: true,
    hint: "رقم صحيح يحدد ترتيب الظهور.",
  },
  ...contentFields("title", "contentAr"),
  ...contentFields("title", "contentEn"),
]

const PRODUCT_TYPE_FIELDS: EntityField[] = [
  {
    name: "code",
    label: "رمز النوع",
    section: "identity",
    type: "text",
    ltr: true,
    hint: "رمز داخلي بأحرف لاتينية، مثال: fragrance.",
  },
  {
    name: "sort_order",
    label: "ترتيب العرض",
    section: "identity",
    type: "number",
    optional: true,
    hint: "رقم صحيح يحدد ترتيب الظهور.",
  },
  {
    name: "is_active",
    label: "نشط",
    section: "identity",
    type: "switch",
    hint: "يظهر النوع في المتجر عند تفعيله.",
    readOnlyOnEdit: true,
    readOnlyHint: "تغيير حالة التفعيل غير مدعوم في الـ API الحالي.",
    fullWidth: true,
  },
  {
    name: "name_ar",
    label: "الاسم بالعربية",
    section: "contentAr",
    type: "text",
  },
  {
    name: "name_en",
    label: "الاسم بالإنجليزية",
    section: "contentEn",
    type: "text",
    ltr: true,
  },
]

export const ENTITY_SCHEMAS: Record<EntityKind, EntitySchema> = {
  civilization: {
    kind: "civilization",
    resource: "civilizations",
    responseKey: "civilizations",
    route: "/catalog/civilizations",
    title: "الحضارات",
    description: "إدارة الحضارات وأسمائها ومحتواها",
    noun: "الحضارة",
    newLabel: "حضارة جديدة",
    createDescription: "أضف حضارة جديدة إلى الكتالوج.",
    emptyTitle: "لا توجد حضارات بعد",
    emptyMessage: "أضف أول حضارة لتظهر في الكتالوج.",
    fields: CIVILIZATION_FIELDS,
    toFormValues: (item) => buildFormValues(CIVILIZATION_FIELDS, item),
    toPayload: (values, editing) =>
      basePayload(CIVILIZATION_FIELDS, values, editing, {
        nullEmpty: true,
      }),
    getDisplayName: (item) =>
      String(item.name_ar || item.name_en || item.code || item.id || "—"),
    getSubtitle: (item) =>
      item.name_en && item.name_ar && item.name_en !== item.name_ar
        ? String(item.name_en)
        : null,
  },
  collection: {
    kind: "collection",
    resource: "collections",
    responseKey: "collections",
    route: "/catalog/collections",
    title: "المجموعات",
    description: "تنظيم المنتجات في مجموعات وعرضها",
    noun: "المجموعة",
    newLabel: "مجموعة جديدة",
    createDescription: "أضف مجموعة جديدة لتنظيم المنتجات.",
    emptyTitle: "لا توجد مجموعات بعد",
    emptyMessage: "أضف أول مجموعة لتنظيم المنتجات.",
    fields: COLLECTION_FIELDS,
    toFormValues: (item) => buildFormValues(COLLECTION_FIELDS, item),
    toPayload: (values, editing) =>
      basePayload(COLLECTION_FIELDS, values, editing, {
        nullEmpty: true,
      }),
    getDisplayName: (item) =>
      String(item.title_ar || item.title_en || item.handle || item.id || "—"),
    getSubtitle: (item) =>
      item.title_en && item.title_ar && item.title_en !== item.title_ar
        ? String(item.title_en)
        : null,
  },
  productType: {
    kind: "productType",
    resource: "product-types",
    responseKey: "product_types",
    route: "/catalog/product-types",
    title: "أنواع المنتجات",
    description: "إدارة أنواع المنتجات وتفعيلها",
    noun: "نوع المنتج",
    newLabel: "نوع جديد",
    createDescription: "أضف نوع منتج جديداً لتصنيف القطع.",
    emptyTitle: "لا توجد أنواع بعد",
    emptyMessage: "أضف أول نوع منتج لتصنيف القطع.",
    fields: PRODUCT_TYPE_FIELDS,
    toFormValues: (item) => buildFormValues(PRODUCT_TYPE_FIELDS, item),
    toPayload: (values, editing) =>
      basePayload(PRODUCT_TYPE_FIELDS, values, editing, {
        nullEmpty: false,
      }),
    getDisplayName: (item) =>
      String(item.name_ar || item.name_en || item.code || item.id || "—"),
    getSubtitle: (item) =>
      item.name_en && item.name_ar && item.name_en !== item.name_ar
        ? String(item.name_en)
        : null,
  },
}

export function getEntitySchema(kind: EntityKind): EntitySchema {
  return ENTITY_SCHEMAS[kind]
}

export function buildEntityValidationSchema(schema: EntitySchema) {
  const shape: Record<string, z.ZodType> = {}
  for (const field of schema.fields) {
    if (field.type === "switch") {
      shape[field.name] = z.boolean()
    } else if (field.name === "sort_order") {
      shape[field.name] = z
        .string()
        .refine(
          (value) => value.trim() === "" || /^-?\d+$/.test(value.trim()),
          "ترتيب العرض يجب أن يكون رقماً صحيحاً."
        )
    } else {
      shape[field.name] = z.string()
    }
  }
  return z.object(shape)
}

export const ENTITY_SECTIONS: Array<{
  key: EntitySection
  label: string
}> = [
  { key: "identity", label: "الهوية" },
  { key: "contentAr", label: "المحتوى العربي" },
  { key: "contentEn", label: "المحتوى الإنجليزي" },
  { key: "appearance", label: "المظهر" },
]
