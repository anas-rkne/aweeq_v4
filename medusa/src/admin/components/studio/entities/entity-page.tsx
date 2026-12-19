import { PlusMini } from "@medusajs/icons"
import { Button, toast } from "@medusajs/ui"
import { useCallback, useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { studioFetch } from "../api"
import { useStudioQuery } from "../hooks/use-studio-query"
import { StudioPageHeader } from "../layout/studio-page-header"
import { StudioShell } from "../layout/studio-shell"
import { toArabicError } from "../lib/errors"
import { formatNumber } from "../lib/format"
import type { LookupItem } from "../lib/labels"
import { ConfirmPrompt } from "../ui/confirm-prompt"
import { EmptyState, ErrorState, TableSkeleton } from "../ui/states"
import type { LookupQuery } from "../products/types"
import { EntityForm } from "./entity-form"
import {
  getEntitySchema,
  type EntityKind,
  type EntityRecord,
} from "./entity-schemas"
import { EntityTable } from "./entity-table"

export function EntityPage({ kind }: { kind: EntityKind }) {
  const schema = getEntitySchema(kind)
  const [searchParams, setSearchParams] = useSearchParams()
  const [deleteTarget, setDeleteTarget] = useState<EntityRecord | null>(null)

  const newOpen = searchParams.get("new") === "1"
  const editId = searchParams.get("edit") || null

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

  const listQuery = useStudioQuery<EntityRecord[]>(
    [schema.resource],
    async (signal) => {
      const data = await studioFetch<Record<string, EntityRecord[]>>(
        `/admin/threeweeq/${schema.resource}`,
        { signal }
      )
      return data[schema.responseKey] ?? []
    }
  )

  const civilizationsQuery: LookupQuery = useStudioQuery<LookupItem[]>(
    ["lookups", "civilizations"],
    async (signal) => {
      const data = await studioFetch<{ civilizations?: LookupItem[] }>(
        "/admin/threeweeq/civilizations",
        { signal }
      )
      return data.civilizations ?? []
    },
    { enabled: schema.kind === "collection" }
  )

  const items = listQuery.data ?? []
  const editItem = editId
    ? items.find((item) => String(item.id) === editId) ?? null
    : null

  useEffect(() => {
    if (!editId || !listQuery.data) return
    const exists = listQuery.data.some(
      (item) => String(item.id) === editId
    )
    if (!exists) {
      updateParams({ edit: null }, { replace: true })
      toast.info("العنصر المطلوب غير موجود")
    }
  }, [editId, listQuery.data, updateParams])

  const errorInfo = listQuery.error ? toArabicError(listQuery.error) : null
  const countLabel = listQuery.data ? formatNumber(items.length) : "…"

  async function confirmDelete() {
    if (!deleteTarget) return
    await studioFetch(
      `/admin/threeweeq/${schema.resource}/${String(deleteTarget.id)}`,
      { method: "DELETE" }
    )
    toast.success(`تم حذف ${schema.noun}`)
    if (editId && String(deleteTarget.id) === editId) {
      updateParams({ edit: null }, { replace: true })
    }
    await listQuery.reload()
  }

  const openCreate = () =>
    updateParams({ new: "1", edit: null }, { replace: true })
  const openEdit = (item: EntityRecord) =>
    updateParams({ edit: String(item.id), new: null }, { replace: true })
  const closeForm = () =>
    updateParams({ edit: null, new: null }, { replace: true })

  return (
    <StudioShell>
      <StudioPageHeader
        title={schema.title}
        description={
          <>
            {schema.description} ·{" "}
            <span className="studio-num">{countLabel}</span> سجل
          </>
        }
        actions={
          <Button
            type="button"
            variant="primary"
            className="min-h-11 md:min-h-0"
            onClick={openCreate}
          >
            <PlusMini />
            {schema.newLabel}
          </Button>
        }
      />

      {errorInfo && listQuery.data ? (
        <ErrorState
          title="تعذّر تحديث القائمة"
          message={errorInfo.message}
          details={errorInfo.details}
          onRetry={() => void listQuery.reload()}
        />
      ) : null}

      {listQuery.isLoading && !listQuery.data ? (
        <TableSkeleton rows={5} columns={5} />
      ) : null}

      {!listQuery.data && listQuery.error && !listQuery.isLoading ? (
        <div className="rounded-lg border border-ui-border-base bg-ui-bg-base p-4">
          <ErrorState
            title="تعذّر تحميل البيانات"
            message={errorInfo?.message ?? "تعذّر تحميل البيانات."}
            details={errorInfo?.details}
            onRetry={() => void listQuery.reload()}
          />
        </div>
      ) : null}

      {listQuery.data ? (
        items.length === 0 ? (
          <div className="rounded-lg border border-ui-border-base bg-ui-bg-base">
            <EmptyState
              title={schema.emptyTitle}
              message={schema.emptyMessage}
              action={{
                label: schema.newLabel,
                to: `${schema.route}?new=1`,
              }}
            />
          </div>
        ) : (
          <EntityTable
            schema={schema}
            items={items}
            isFetching={listQuery.isFetching}
            onEdit={openEdit}
            onDelete={(item) => setDeleteTarget(item)}
          />
        )
      ) : null}

      {deleteTarget ? (
        <ConfirmPrompt
          open
          onOpenChange={(next) => {
            if (!next) setDeleteTarget(null)
          }}
          variant="danger"
          title={`حذف «${schema.getDisplayName(deleteTarget)}»؟`}
          description={`لا يمكن التراجع عن هذا الإجراء. سيُحذف ${schema.noun} نهائياً.`}
          confirmLabel="حذف"
          pendingLabel="جارٍ الحذف…"
          onConfirm={confirmDelete}
        />
      ) : null}

      {editItem ? (
        <EntityForm
          key={`${kind}-edit-${String(editItem.id)}`}
          schema={schema}
          mode="edit"
          item={editItem}
          civilizationsQuery={civilizationsQuery}
          onSaved={async () => {
            await listQuery.reload()
          }}
          onClose={closeForm}
        />
      ) : newOpen && !editId ? (
        <EntityForm
          key={`${kind}-new`}
          schema={schema}
          mode="create"
          item={null}
          civilizationsQuery={civilizationsQuery}
          onSaved={async () => {
            await listQuery.reload()
          }}
          onClose={closeForm}
        />
      ) : null}
    </StudioShell>
  )
}
