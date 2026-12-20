export class StudioApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = "StudioApiError"
    this.status = status
  }
}

export type ArabicError = {
  message: string
  details?: string
}

const ARABIC_RE = /[\u0600-\u06FF]/

function hasArabic(value: string) {
  return ARABIC_RE.test(value)
}

function publishMessage(raw: string) {
  const missingPart = raw.replace(/^Cannot publish:\s*/i, "")
  const labels: Record<string, string> = {
    translation_ar: "الترجمة العربية",
    translation_en: "الترجمة الإنجليزية",
    title_ar: "العنوان بالعربية",
    title_en: "العنوان بالإنجليزية",
    hero_media: "صورة الغلاف",
    variant_profile: "متغير واحد على الأقل",
    aed_price: "سعر بالدرهم لأحد المتغيرات",
  }

  const items = missingPart
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => labels[part] ?? part)

  return `تعذّر النشر: أكمل المتطلبات التالية: ${items.join("، ")}.`
}

/**
 * Maps the known server messages to Arabic. Returns null for messages that
 * are not in the known list so the caller can use a safe generic wording.
 */
export function translateServerMessage(raw: string): string | null {
  const message = raw.trim()
  if (!message) return null

  if (message.startsWith("Cannot publish:")) {
    return publishMessage(message)
  }

  if (message.startsWith("Duplicate variant title")) {
    return "يوجد متغير آخر بالاسم نفسه؛ يجب أن تكون أسماء المتغيرات مختلفة."
  }

  if (/^Variant ".+" needs a positive price in AED$/.test(message)) {
    return "السعر يجب أن يكون رقماً أكبر من صفر (بالدرهم)."
  }

  if (message.startsWith("Could not update the Medusa variant:")) {
    return "تعذّر تحديث المتغير في Medusa. حاول مرة أخرى."
  }

  if (message.startsWith("Unknown civilization")) {
    return "الحضارة المختارة غير موجودة."
  }

  if (message.startsWith("Unknown product type")) {
    return "نوع المنتج المختار غير موجود."
  }

  const exact: Record<string, string> = {
    "handle must contain only lowercase letters, numbers and dashes":
      "الرابط المختصر يجب أن يحتوي على أحرف إنجليزية صغيرة وأرقام وشرطات فقط.",
    "title_ar and title_en are required":
      "العنوان بالعربية والعنوان بالإنجليزية مطلوبان.",
    "At least one variant is required": "يجب إضافة متغير واحد على الأقل.",
    'Every variant needs a title (for example "100 ml")':
      "كل متغير يحتاج إلى اسم (مثال: 100 ml).",
    "civilization_id is required — this piece cannot be saved without a civilization":
      "اختر الحضارة — لا يمكن حفظ المنتج بدونها.",
    "civilization_id is required — choose the civilization this piece belongs to":
      "اختر الحضارة — لا يمكن حفظ المنتج بدونها.",
    'product_type_id is required — choose the type (fragrance, incense, smokers, textile)':
      "اختر نوع المنتج — لا يمكن حفظ المنتج بدونه.",
    "product_type_id is required — this piece cannot be saved without a product type":
      "اختر نوع المنتج — لا يمكن حفظ المنتج بدونه.",
    "Stock quantity must be zero or a positive whole number":
      "الكمية يجب أن تكون صفراً أو رقماً صحيحاً موجباً.",
    "Product not found": "المنتج غير موجود.",
    "Medusa product not found for this profile":
      "منتج Medusa غير موجود لهذا الملف.",
    'Variant title is required (for example "100 ml")':
      "اسم المتغير مطلوب (مثال: 100 ml).",
    "Variant price must be a positive number in AED":
      "السعر يجب أن يكون رقماً أكبر من صفر (بالدرهم).",
    "This product has no option to attach variants to":
      "تعذّر إضافة المتغير: المنتج بلا خيار متغيرات.",
    "Variant creation returned no id": "لم يُنشئ الخادم معرفاً للمتغير.",
    "This variant is serialized: its availability comes from the numbered units, not from a stock quantity.":
      "هذا المتغير مرقّم: الكمية تأتي من الأرقام التسلسلية لا من مخزون الرف.",
    "Variant does not belong to this product": "المتغير لا ينتمي إلى هذا المنتج.",
    "A published product needs at least one variant":
      "المنتج المنشور يحتاج إلى متغير واحد على الأقل.",
    "edition_size must be a positive integer":
      "حجم الإصدار يجب أن يكون رقماً صحيحاً موجباً.",
    "Variant not found": "المتغير غير موجود.",
    "url must be an absolute URL or a site-relative path":
      "رابط الصورة غير صالح.",
    "This civilization still has products. Move or archive them first.":
      "لا يمكن حذف الحضارة لارتباطها بمنتجات. انقل المنتجات أو أرشفها أولاً.",
    "This collection still has products. Move or archive them first.":
      "لا يمكن حذف المجموعة لارتباطها بمنتجات. انقل المنتجات أو أرشفها أولاً.",
    "This product type is still used by products.":
      "لا يمكن حذف النوع لأنه مستخدم في منتجات.",
    "code is required": "الرمز مطلوب.",
    "variant_id is required": "معرّف المتغير مطلوب.",
    "Could not update the Variant": "تعذّر تحديث المتغير.",
    "from and to must be provided together":
      "يجب تحديد تاريخ البداية والنهاية معاً.",
    "from must be a valid date in YYYY-MM-DD format":
      "تاريخ البداية غير صالح.",
    "to must be a valid date in YYYY-MM-DD format":
      "تاريخ النهاية غير صالح.",
    "from must be on or before to":
      "تاريخ البداية يجب أن يسبق تاريخ النهاية أو يساويه.",
    "date range cannot exceed 366 days":
      "الفترة الزمنية لا يمكن أن تتجاوز 366 يوماً.",
    "granularity must be one of: auto, hour, day, week, month":
      "قيمة التجميع الزمني غير صالحة.",
    "limit must be an integer between 1 and 20":
      "الحد الأقصى للنتائج يجب أن يكون بين 1 و 20.",
  }

  return exact[message] ?? null
}

export function isAbortError(error: unknown) {
  if (!error) return false
  if (error instanceof DOMException && error.name === "AbortError") return true
  return error instanceof Error && error.name === "AbortError"
}

export function isNotFoundError(error: unknown) {
  return error instanceof StudioApiError && error.status === 404
}

export function toArabicError(error: unknown): ArabicError {
  if (error instanceof StudioApiError) {
    const raw = error.message?.trim() ?? ""

    if (error.status === 401) {
      return {
        message: "انتهت الجلسة. يرجى تحديث الصفحة وتسجيل الدخول مجدداً.",
        details: raw || undefined,
      }
    }

    if (error.status === 403) {
      return {
        message: "ليست لديك صلاحية لهذا الإجراء.",
        details: raw || undefined,
      }
    }

    if (error.status === 404) {
      return {
        message: "العنصر المطلوب غير موجود أو حُذف.",
        details: raw || undefined,
      }
    }

    if (error.status >= 500) {
      return {
        message: "تعذّر الاتصال بالخادم. حاول مرة أخرى.",
        details: raw || undefined,
      }
    }

    const translated = translateServerMessage(raw)
    if (translated) {
      return { message: translated, details: raw || undefined }
    }

    if (hasArabic(raw)) {
      return { message: raw }
    }

    return {
      message: "تعذّر تنفيذ الإجراء. تحقق من البيانات وحاول مرة أخرى.",
      details: raw || undefined,
    }
  }

  if (error instanceof TypeError) {
    return { message: "تعذّر الاتصال بالخادم. حاول مرة أخرى." }
  }

  if (error instanceof Error) {
    const raw = error.message?.trim() ?? ""

    if (raw === "Failed to fetch" || raw.includes("NetworkError")) {
      return { message: "تعذّر الاتصال بالخادم. حاول مرة أخرى." }
    }

    if (raw && hasArabic(raw)) {
      return { message: raw }
    }

    return {
      message: "تعذّر إكمال الإجراء. حاول مرة أخرى.",
      details: raw || undefined,
    }
  }

  return { message: "تعذّر إكمال الإجراء. حاول مرة أخرى." }
}
