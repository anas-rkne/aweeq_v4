import { Check, Spinner, XMark } from "@medusajs/icons"
import {
  Button,
  FocusModal,
  IconButton,
  Input,
  Skeleton,
  Tabs,
  Text,
  clx,
  toast,
} from "@medusajs/ui"
import { useEffect, useId, useState } from "react"
import { absoluteMediaUrl, studioFetch, studioUpload } from "../api"
import { useStudioQuery } from "../hooks/use-studio-query"
import { toArabicError } from "../lib/errors"
import { ConfirmPrompt } from "../ui/confirm-prompt"
import { StudioSearchInput } from "../ui/filter-bar"
import { StudioFieldGroup } from "../ui/form-field"
import { MediaThumb } from "../ui/media-thumb"
import {
  EmptyState,
  ErrorState,
  LoadingRegion,
  NoResultsState,
} from "../ui/states"

export type MediaTarget = {
  key: "cover" | "gallery" | "packaging" | "float"
  sectionTitle: string
  placement: string
  attachRole: string
  pinHero: boolean
}

type MediaAsset = {
  id: string
  url: string
  mime_type?: string | null
  alt_ar?: string | null
  alt_en?: string | null
}

export function MediaAddModal({
  productId,
  target,
  onClose,
  onAdded,
}: {
  productId: string
  target: MediaTarget
  onClose: () => void
  onAdded: () => Promise<void> | void
}) {
  const [sourceTab, setSourceTab] = useState<"upload" | "library">("upload")
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [altAr, setAltAr] = useState("")
  const [altEn, setAltEn] = useState("")
  const [librarySearchInput, setLibrarySearchInput] = useState("")
  const [libraryQ, setLibraryQ] = useState("")
  const [selectedAsset, setSelectedAsset] = useState<MediaAsset | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [discardOpen, setDiscardOpen] = useState(false)

  const fileInputId = useId()
  const altArId = useId()
  const altEnId = useId()

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null)
      return
    }
    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setLibraryQ(librarySearchInput.trim())
    }, 300)
    return () => window.clearTimeout(timer)
  }, [librarySearchInput])

  const libraryQuery = useStudioQuery<MediaAsset[]>(
    ["media-library", libraryQ],
    async (signal) => {
      const params = new URLSearchParams({ limit: "40" })
      if (libraryQ) params.set("q", libraryQ)
      const data = await studioFetch<{ media?: MediaAsset[] }>(
        `/admin/threeweeq/media?${params.toString()}`,
        { signal }
      )
      return data.media ?? []
    },
    { keepPreviousData: true }
  )

  const dirty = Boolean(
    file || altAr.trim() || altEn.trim() || selectedAsset
  )
  const errorInfo = error ? toArabicError(error) : null
  const library = libraryQuery.data ?? []

  async function attach(input: {
    url: string
    mime_type?: string
    bytes?: number
    alt_ar?: string
    alt_en?: string
  }) {
    const created = await studioFetch<{ media?: { id?: string } }>(
      "/admin/threeweeq/media",
      {
        method: "POST",
        body: JSON.stringify({
          product_id: productId,
          url: input.url,
          mime_type: input.mime_type,
          bytes: input.bytes,
          alt_ar: input.alt_ar || undefined,
          alt_en: input.alt_en || undefined,
          role: target.attachRole,
        }),
      }
    )

    const mediaId = created?.media?.id ?? null
    if (target.pinHero && mediaId) {
      await studioFetch(`/admin/threeweeq/products/${productId}`, {
        method: "PUT",
        body: JSON.stringify({ hero_media_id: mediaId }),
      })
    }
  }

  async function handleUpload() {
    if (!file || pending) return
    setPending(true)
    setError(null)
    try {
      const formData = new FormData()
      formData.append("files", file)
      const uploaded = await studioUpload<{
        files?: Array<{ url: string; key?: string; size?: number }>
      }>("/admin/uploads", formData)
      const created = uploaded.files?.[0]
      if (!created?.url) {
        throw new Error("لم يُرجع خادم الملفات رابطاً للصورة.")
      }

      await attach({
        url: absoluteMediaUrl(created.url),
        mime_type: file.type || undefined,
        bytes: created.size ?? file.size,
        alt_ar: altAr.trim() || undefined,
        alt_en: altEn.trim() || undefined,
      })

      toast.success("تمت إضافة الصورة")
      setFile(null)
      setAltAr("")
      setAltEn("")
      await onAdded()
      onClose()
    } catch (uploadError) {
      setError(uploadError)
    } finally {
      setPending(false)
    }
  }

  async function handleAttachSelected() {
    if (!selectedAsset || pending) return
    setPending(true)
    setError(null)
    try {
      await attach({
        url: selectedAsset.url,
        mime_type: selectedAsset.mime_type ?? undefined,
      })
      toast.success("تمت إضافة الصورة")
      setSelectedAsset(null)
      await onAdded()
      onClose()
    } catch (attachError) {
      setError(attachError)
    } finally {
      setPending(false)
    }
  }

  function clearFields() {
    setFile(null)
    setAltAr("")
    setAltEn("")
    setSelectedAsset(null)
    setLibrarySearchInput("")
    setLibraryQ("")
  }

  function requestClose() {
    if (pending) return
    if (dirty) {
      setDiscardOpen(true)
      return
    }
    onClose()
  }

  function handleOpenChange(next: boolean) {
    if (pending && !next) return
    if (!next) requestClose()
  }

  function clearLibrarySearch() {
    setLibrarySearchInput("")
    setLibraryQ("")
  }

  const canSubmit =
    !pending && (sourceTab === "upload" ? Boolean(file) : Boolean(selectedAsset))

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
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="border-ui-border-base flex items-start justify-between gap-4 border-b px-4 py-3 md:px-6">
              <div className="flex min-w-0 flex-col gap-1">
                <FocusModal.Title className="text-base font-medium text-ui-fg-base">
                  إضافة صورة إلى: {target.sectionTitle}
                </FocusModal.Title>
                <FocusModal.Description className="text-sm text-ui-fg-subtle">
                  {target.placement}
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
              <div className="mx-auto w-full max-w-3xl space-y-4">
                {errorInfo ? (
                  <ErrorState
                    title="تعذّر إضافة الصورة"
                    message={errorInfo.message}
                    details={errorInfo.details}
                  />
                ) : null}

                <Tabs
                  dir="rtl"
                  value={sourceTab}
                  onValueChange={(value) =>
                    setSourceTab(value as "upload" | "library")
                  }
                >
                  <Tabs.List aria-label="مصدر الصورة">
                    <Tabs.Trigger
                      value="upload"
                      disabled={pending}
                      type="button"
                    >
                      رفع صورة جديدة
                    </Tabs.Trigger>
                    <Tabs.Trigger
                      value="library"
                      disabled={pending}
                      type="button"
                    >
                      اختيار من المكتبة
                    </Tabs.Trigger>
                  </Tabs.List>

                  <Tabs.Content
                    value="upload"
                    forceMount
                    className="mt-4 space-y-4 data-[state=inactive]:hidden"
                  >
                    <StudioFieldGroup
                      id={fileInputId}
                      label="ملف الصورة"
                      required
                      hint="اختر صورة واحدة لرفعها."
                    >
                      <input
                        id={fileInputId}
                        type="file"
                        accept="image/*"
                        disabled={pending}
                        onChange={(event) =>
                          setFile(event.target.files?.[0] ?? null)
                        }
                        className="block w-full cursor-pointer rounded-md border border-ui-border-base bg-ui-bg-field px-3 py-2 text-sm text-ui-fg-base outline-none file:me-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-ui-bg-component file:px-3 file:py-1.5 file:text-sm file:text-ui-fg-base focus-visible:shadow-borders-interactive-with-active disabled:cursor-not-allowed disabled:opacity-60"
                      />
                    </StudioFieldGroup>

                    {previewUrl ? (
                      <div className="max-w-xs space-y-1">
                        <MediaThumb
                          src={previewUrl}
                          alt={altAr.trim() || altEn.trim() || "معاينة الصورة المختارة"}
                        />
                        <Text size="xsmall" className="text-ui-fg-subtle">
                          معاينة محلية قبل الرفع
                        </Text>
                      </div>
                    ) : null}

                    <div className="grid gap-4 md:grid-cols-2">
                      <StudioFieldGroup
                        id={altArId}
                        label="الوصف البديل (عربي)"
                        optional
                      >
                        <Input
                          id={altArId}
                          value={altAr}
                          onChange={(event) => setAltAr(event.target.value)}
                          disabled={pending}
                        />
                      </StudioFieldGroup>
                      <StudioFieldGroup
                        id={altEnId}
                        label="الوصف البديل (إنجليزي)"
                        optional
                      >
                        <Input
                          id={altEnId}
                          dir="ltr"
                          className="text-start"
                          value={altEn}
                          onChange={(event) => setAltEn(event.target.value)}
                          disabled={pending}
                        />
                      </StudioFieldGroup>
                    </div>
                    <Text size="xsmall" className="text-ui-fg-subtle">
                      الوصف البديل يساعد قارئ الشاشة ومحركات البحث؛ يُفضّل ألا
                      يُترك فارغاً.
                    </Text>
                  </Tabs.Content>

                  <Tabs.Content
                    value="library"
                    forceMount
                    className="mt-4 space-y-4 data-[state=inactive]:hidden"
                  >
                    <StudioSearchInput
                      label="بحث في المكتبة"
                      placeholder="ابحث في وصف الصور أو الرابط…"
                      value={librarySearchInput}
                      onChange={setLibrarySearchInput}
                      onClear={clearLibrarySearch}
                      isFetching={libraryQuery.isFetching}
                    />

                    {!libraryQuery.data &&
                    libraryQuery.isLoading &&
                    !libraryQuery.error ? (
                      <LoadingRegion className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                        {Array.from({ length: 8 }).map((_, index) => (
                          <Skeleton
                            key={index}
                            className="aspect-[4/3] w-full rounded-md"
                          />
                        ))}
                      </LoadingRegion>
                    ) : null}

                    {!libraryQuery.data && libraryQuery.error ? (
                      <ErrorState
                        title="تعذّر تحميل المكتبة"
                        message={toArabicError(libraryQuery.error).message}
                        details={toArabicError(libraryQuery.error).details}
                        onRetry={() => void libraryQuery.reload()}
                      />
                    ) : null}

                    {libraryQuery.data && libraryQuery.error ? (
                      <ErrorState
                        title="تعذّر تحديث المكتبة"
                        message={toArabicError(libraryQuery.error).message}
                        details={toArabicError(libraryQuery.error).details}
                        onRetry={() => void libraryQuery.reload()}
                      />
                    ) : null}

                    {libraryQuery.data ? (
                      library.length === 0 ? (
                        libraryQ ? (
                          <NoResultsState
                            title="لا توجد نتائج مطابقة"
                            message="جرّب عبارة بحث أخرى أو امسح البحث."
                            actionLabel="مسح البحث"
                            onAction={clearLibrarySearch}
                          />
                        ) : (
                          <EmptyState
                            title="المكتبة فارغة"
                            message="ارفع صورة جديدة أولاً لتظهر هنا."
                          />
                        )
                      ) : (
                        <div
                          className={clx(
                            "grid grid-cols-2 gap-3 transition-opacity sm:grid-cols-3 md:grid-cols-4",
                            libraryQuery.isFetching && "opacity-60"
                          )}
                          aria-busy={libraryQuery.isFetching || undefined}
                        >
                          {library.map((asset) => {
                            const selected = selectedAsset?.id === asset.id
                            return (
                              <button
                                key={asset.id}
                                type="button"
                                aria-pressed={selected}
                                disabled={pending}
                                onClick={() => setSelectedAsset(asset)}
                                className={clx(
                                  "overflow-hidden rounded-md border bg-ui-bg-base text-start outline-none transition-colors focus-visible:shadow-borders-interactive-with-focus disabled:cursor-not-allowed disabled:opacity-60",
                                  selected
                                    ? "border-ui-fg-interactive shadow-borders-interactive-with-active"
                                    : "border-ui-border-base hover:border-ui-border-interactive"
                                )}
                              >
                                <div className="relative">
                                  <MediaThumb
                                    src={asset.url}
                                    alt={
                                      asset.alt_ar ||
                                      asset.alt_en ||
                                      "صورة من المكتبة"
                                    }
                                    className="rounded-none border-0 border-b"
                                  />
                                  {selected ? (
                                    <span className="absolute end-2 top-2 inline-flex h-6 w-6 items-center justify-center rounded-full border border-ui-border-base bg-ui-bg-base text-ui-fg-base">
                                      <Check />
                                    </span>
                                  ) : null}
                                </div>
                                <span className="block truncate px-2 py-1.5 text-xs text-ui-fg-subtle">
                                  {asset.alt_ar ||
                                    asset.alt_en ||
                                    "صورة من المكتبة"}
                                </span>
                              </button>
                            )
                          })}
                        </div>
                      )
                    ) : null}
                  </Tabs.Content>
                </Tabs>
              </div>
            </FocusModal.Body>

            <FocusModal.Footer className="gap-2 space-x-0">
              <Button
                type="button"
                variant="secondary"
                onClick={requestClose}
                disabled={pending}
              >
                إلغاء
              </Button>
              <Button
                type="button"
                variant="primary"
                disabled={!canSubmit}
                aria-busy={pending || undefined}
                onClick={() =>
                  void (sourceTab === "upload"
                    ? handleUpload()
                    : handleAttachSelected())
                }
                className="min-h-11 md:min-h-0"
              >
                {pending ? <Spinner className="animate-spin" /> : null}
                {pending
                  ? sourceTab === "upload"
                    ? "جارٍ رفع الصورة…"
                    : "جارٍ ربط الصورة…"
                  : sourceTab === "upload"
                    ? "رفع وإضافة"
                    : "إضافة الصورة المختارة"}
              </Button>
            </FocusModal.Footer>
          </div>
        </FocusModal.Content>
      </FocusModal>

      <ConfirmPrompt
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        variant="danger"
        title="تغييرات غير محفوظة"
        description="لديك تغييرات غير محفوظة. هل تريد مغادرة الصفحة دون حفظ؟"
        confirmLabel="مغادرة دون حفظ"
        cancelLabel="البقاء"
        onConfirm={() => {
          clearFields()
          onClose()
        }}
      />
    </>
  )
}
