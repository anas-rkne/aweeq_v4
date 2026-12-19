import { PlusMini } from "@medusajs/icons"
import {
  Badge,
  Button,
  Heading,
  Text,
  toast,
} from "@medusajs/ui"
import { useState } from "react"
import { studioFetch } from "../api"
import { toArabicError } from "../lib/errors"
import { mediaRoleMeta } from "../lib/labels"
import { ConfirmPrompt } from "../ui/confirm-prompt"
import { MediaThumb } from "../ui/media-thumb"
import { ErrorState } from "../ui/states"
import { TechnicalValue } from "../ui/technical-value"
import { MediaAddModal, type MediaTarget } from "./media-add-modal"
import type { MediaRow } from "./types"

const COVER_ROLES = ["hero"]
const PREVIEW_ROLES = ["gallery", "detail", "editorial"]
const PACKAGING_ROLES = ["packaging"]
const FLOAT_ROLES = ["float"]

const COVER_TARGET: MediaTarget = {
  key: "cover",
  sectionTitle: "غلاف القطعة",
  placement: "ستصبح الصورة غلاف القطعة.",
  attachRole: "gallery",
  pinHero: true,
}

const GALLERY_TARGET: MediaTarget = {
  key: "gallery",
  sectionTitle: "صور المنتج",
  placement: "ستظهر الصورة ضمن معرض المنتج.",
  attachRole: "gallery",
  pinHero: false,
}

const PACKAGING_TARGET: MediaTarget = {
  key: "packaging",
  sectionTitle: "صور التغليف",
  placement: "ستظهر الصورة ضمن صور التغليف.",
  attachRole: "packaging",
  pinHero: false,
}

const FLOAT_TARGET: MediaTarget = {
  key: "float",
  sectionTitle: "صورة هيرو 2",
  placement: "تُستخدم الصورة في مشهد الاستعراض العائم ولا تظهر في معرض المنتج.",
  attachRole: "float",
  pinHero: false,
}

function MediaCard({
  item,
  productTitle,
  pinned,
  showSetCover,
  busyId,
  busyAction,
  onSetHero,
  onRemove,
}: {
  item: MediaRow
  productTitle: string
  pinned?: boolean
  showSetCover?: boolean
  busyId: string | null
  busyAction: "hero" | "remove" | null
  onSetHero: (id: string) => void
  onRemove: () => void
}) {
  const roleMeta = mediaRoleMeta(item.role)
  const isBusy = busyId === item.id
  const anyBusy = busyId !== null
  const alt = item.alt_ar || item.alt_en || productTitle || "صورة المنتج"

  return (
    <div className="overflow-hidden rounded-lg border border-ui-border-base bg-ui-bg-base">
      <MediaThumb
        src={item.url}
        alt={alt}
        className="rounded-none border-0 border-b"
      />
      <div className="space-y-2 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <Text size="xsmall" weight="plus" className="text-ui-fg-base">
              {roleMeta.label}
            </Text>
            {!roleMeta.known && roleMeta.raw ? (
              <TechnicalValue>{roleMeta.raw}</TechnicalValue>
            ) : null}
          </div>
          {pinned ? (
            <Badge color="green" size="2xsmall" rounded="full">
              الغلاف
            </Badge>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {showSetCover ? (
            <Button
              type="button"
              size="small"
              variant="secondary"
              disabled={anyBusy}
              isLoading={isBusy && busyAction === "hero"}
              onClick={() => onSetHero(item.id)}
              aria-label="تعيين الصورة كغلاف"
            >
              تعيين كغلاف
            </Button>
          ) : null}
          <Button
            type="button"
            size="small"
            variant="transparent"
            className="text-ui-fg-error"
            disabled={anyBusy}
            isLoading={isBusy && busyAction === "remove"}
            onClick={onRemove}
          >
            إزالة
          </Button>
        </div>
      </div>
    </div>
  )
}

function MediaSection({
  title,
  description,
  rows,
  productTitle,
  pinnedId,
  showCoverBadge,
  showSetCover,
  onAdd,
  busyId,
  busyAction,
  onSetHero,
  onRemove,
}: {
  title: string
  description: string
  rows: MediaRow[]
  productTitle: string
  pinnedId?: string | null
  showCoverBadge?: boolean
  showSetCover?: boolean
  onAdd?: () => void
  busyId: string | null
  busyAction: "hero" | "remove" | null
  onSetHero: (id: string) => void
  onRemove: (item: MediaRow) => void
}) {
  return (
    <section className="space-y-4 rounded-lg border border-ui-border-base bg-ui-bg-base p-4 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 max-w-2xl space-y-1">
          <Heading level="h2" className="text-ui-fg-base">
            {title}
          </Heading>
          <Text size="small" className="text-ui-fg-subtle">
            {description}
          </Text>
        </div>
        {onAdd ? (
          <Button
            type="button"
            size="base"
            variant="secondary"
            onClick={onAdd}
            className="min-h-11 md:min-h-0"
          >
            <PlusMini />
            إضافة صورة
          </Button>
        ) : null}
      </div>

      {rows.length === 0 ? (
        <div className="rounded-md border border-ui-border-base bg-ui-bg-subtle px-4 py-6 text-center">
          <Text size="small" className="text-ui-fg-subtle">
            لا صور بعد في هذا القسم.
          </Text>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {rows.map((item) => (
            <MediaCard
              key={`${item.id}-${item.role ?? ""}`}
              item={item}
              productTitle={productTitle}
              pinned={showCoverBadge && pinnedId === item.id}
              showSetCover={showSetCover}
              busyId={busyId}
              busyAction={busyAction}
              onSetHero={onSetHero}
              onRemove={() => onRemove(item)}
            />
          ))}
        </div>
      )}
    </section>
  )
}

export function ProductMediaTab({
  productId,
  media,
  heroMediaId,
  productTitle,
  onChanged,
}: {
  productId: string
  media: MediaRow[]
  heroMediaId: string | null
  productTitle: string
  onChanged: () => Promise<void> | void
}) {
  const [addTarget, setAddTarget] = useState<MediaTarget | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<{
    item: MediaRow
    sectionTitle: string
  } | null>(null)
  const [busy, setBusy] = useState<{
    id: string
    action: "hero" | "remove"
  } | null>(null)
  const [sectionError, setSectionError] = useState<{
    title: string
    error: unknown
    retry?: () => void
  } | null>(null)

  const cover = media.filter(
    (item) => item.id === heroMediaId || COVER_ROLES.includes(item.role ?? "")
  )
  const coverIds = new Set(cover.map((item) => item.id))
  const preview = media.filter(
    (item) =>
      PREVIEW_ROLES.includes(item.role ?? "") && !coverIds.has(item.id)
  )
  const packaging = media.filter(
    (item) =>
      PACKAGING_ROLES.includes(item.role ?? "") && !coverIds.has(item.id)
  )
  const float = media.filter(
    (item) => FLOAT_ROLES.includes(item.role ?? "") && !coverIds.has(item.id)
  )
  const other = media.filter(
    (item) =>
      !coverIds.has(item.id) &&
      !PREVIEW_ROLES.includes(item.role ?? "") &&
      !COVER_ROLES.includes(item.role ?? "") &&
      !PACKAGING_ROLES.includes(item.role ?? "") &&
      !FLOAT_ROLES.includes(item.role ?? "")
  )

  const pinnedCoverId =
    heroMediaId ??
    cover.find((item) => item.role === "hero")?.id ??
    cover[0]?.id ??
    null

  const errorInfo = sectionError ? toArabicError(sectionError.error) : null

  async function setHero(mediaId: string) {
    if (busy) return
    setBusy({ id: mediaId, action: "hero" })
    setSectionError(null)
    try {
      await studioFetch(`/admin/threeweeq/products/${productId}`, {
        method: "PUT",
        body: JSON.stringify({ hero_media_id: mediaId }),
      })
      toast.success("تم تعيين صورة الغلاف")
      await onChanged()
    } catch (error) {
      setSectionError({
        title: "تعذّر تعيين الصورة الرئيسية",
        error,
        retry: () => void setHero(mediaId),
      })
    } finally {
      setBusy(null)
    }
  }

  async function handleRemove(item: MediaRow) {
    const roleQuery = item.role
      ? `?role=${encodeURIComponent(item.role)}`
      : ""
    await studioFetch(
      `/admin/threeweeq/products/${productId}/media/${item.id}${roleQuery}`,
      { method: "DELETE" }
    )
    toast.success("تمت إزالة الصورة")
    await onChanged()
  }

  function requestRemove(item: MediaRow, sectionTitle: string) {
    if (busy) return
    setDeleteTarget({ item, sectionTitle })
  }

  return (
    <div className="space-y-4">
      {sectionError && errorInfo ? (
        <ErrorState
          title={sectionError.title}
          message={errorInfo.message}
          details={errorInfo.details}
          onRetry={sectionError.retry}
        />
      ) : null}

      <MediaSection
        title="غلاف القطعة"
        description="الصورة الوحيدة التي تمثل المنتج في المتجر وأول صفحة القطعة. رفع أو اختيار صورة هنا يجعلها الغلاف تلقائياً."
        rows={cover}
        productTitle={productTitle}
        pinnedId={pinnedCoverId}
        showCoverBadge
        onAdd={() => setAddTarget(COVER_TARGET)}
        busyId={busy?.id ?? null}
        busyAction={busy?.action ?? null}
        onSetHero={(id) => void setHero(id)}
        onRemove={(item) => requestRemove(item, "غلاف القطعة")}
      />

      <MediaSection
        title="صور المنتج (معرض القطعة)"
        description="بقية لقطات المعرض التي تظهر تحت الغلاف. يمكن تعيين أي صورة كغلاف."
        rows={preview}
        productTitle={productTitle}
        showSetCover
        onAdd={() => setAddTarget(GALLERY_TARGET)}
        busyId={busy?.id ?? null}
        busyAction={busy?.action ?? null}
        onSetHero={(id) => void setHero(id)}
        onRemove={(item) => requestRemove(item, "صور المنتج")}
      />

      <MediaSection
        title="صور التغليف"
        description="العلبة والغلاف والتفاصيل التي تصل مع القطعة."
        rows={packaging}
        productTitle={productTitle}
        onAdd={() => setAddTarget(PACKAGING_TARGET)}
        busyId={busy?.id ?? null}
        busyAction={busy?.action ?? null}
        onSetHero={(id) => void setHero(id)}
        onRemove={(item) => requestRemove(item, "صور التغليف")}
      />

      <MediaSection
        title="صورة هيرو 2 (شفافة)"
        description="قصّ شفاف (PNG بخلفية شفافة) يُستخدم في مشهد الاستعراض العائم فقط، ولا يظهر في معرض المتجر."
        rows={float}
        productTitle={productTitle}
        onAdd={() => setAddTarget(FLOAT_TARGET)}
        busyId={busy?.id ?? null}
        busyAction={busy?.action ?? null}
        onSetHero={(id) => void setHero(id)}
        onRemove={(item) => requestRemove(item, "صورة هيرو 2")}
      />

      {other.length > 0 ? (
        <MediaSection
          title="وسائط أخرى"
          description="عناصر بأدوار أخرى مرتبطة بهذا المنتج."
          rows={other}
          productTitle={productTitle}
          busyId={busy?.id ?? null}
          busyAction={busy?.action ?? null}
          onSetHero={(id) => void setHero(id)}
          onRemove={(item) => requestRemove(item, "وسائط أخرى")}
        />
      ) : null}

      {deleteTarget ? (
        <ConfirmPrompt
          open
          onOpenChange={(next) => {
            if (!next) setDeleteTarget(null)
          }}
          variant="danger"
          title={`إزالة الصورة من «${deleteTarget.sectionTitle}»؟`}
          description="ستُزال من هذا المنتج. لا يمكن التراجع."
          confirmLabel="إزالة الصورة"
          pendingLabel="جارٍ الإزالة…"
          onConfirm={async () => {
            setBusy({ id: deleteTarget.item.id, action: "remove" })
            try {
              await handleRemove(deleteTarget.item)
            } finally {
              setBusy(null)
            }
          }}
        />
      ) : null}

      {addTarget ? (
        <MediaAddModal
          productId={productId}
          target={addTarget}
          onClose={() => setAddTarget(null)}
          onAdded={onChanged}
        />
      ) : null}
    </div>
  )
}
