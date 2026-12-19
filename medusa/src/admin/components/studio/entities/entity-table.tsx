import { Button, Text } from "@medusajs/ui"
import { formatNumber } from "../lib/format"
import {
  civilizationStatusMeta,
  collectionStatusMeta,
  productTypeActiveMeta,
} from "../lib/labels"
import { StudioStatusBadge } from "../ui/status-badge"
import { StudioTable, type StudioColumn } from "../ui/studio-table"
import { TechnicalValue } from "../ui/technical-value"
import type { EntityRecord, EntitySchema } from "./entity-schemas"

function NameBlock({
  item,
  schema,
}: {
  item: EntityRecord
  schema: EntitySchema
}) {
  const main = schema.getDisplayName(item)
  const sub = schema.getSubtitle(item)
  return (
    <div className="min-w-[180px] space-y-0.5">
      <Text size="small" weight="plus" className="text-ui-fg-base">
        {main}
      </Text>
      {sub ? (
        <Text size="xsmall" className="text-ui-fg-subtle">
          {sub}
        </Text>
      ) : null}
    </div>
  )
}

function secondColumn(schema: EntitySchema) {
  if (schema.kind === "civilization") {
    return { header: "الرمز", value: (item: EntityRecord) => item.code }
  }
  if (schema.kind === "collection") {
    return { header: "الرابط المختصر", value: (item: EntityRecord) => item.handle }
  }
  return { header: "رمز النوع", value: (item: EntityRecord) => item.code }
}

function statusMeta(schema: EntitySchema, item: EntityRecord) {
  if (schema.kind === "civilization") {
    return civilizationStatusMeta(item.status)
  }
  if (schema.kind === "collection") {
    return collectionStatusMeta(item.status)
  }
  return productTypeActiveMeta(item.is_active)
}

export function EntityTable({
  schema,
  items,
  isFetching,
  onEdit,
  onDelete,
}: {
  schema: EntitySchema
  items: EntityRecord[]
  isFetching?: boolean
  onEdit: (item: EntityRecord) => void
  onDelete: (item: EntityRecord) => void
}) {
  const second = secondColumn(schema)

  const columns: StudioColumn<EntityRecord>[] = [
    {
      id: "name",
      header: schema.kind === "collection" ? "العنوان" : "الاسم",
      cell: (item) => <NameBlock item={item} schema={schema} />,
    },
    {
      id: "technical",
      header: second.header,
      cell: (item) => <TechnicalValue>{second.value(item)}</TechnicalValue>,
    },
    {
      id: "status",
      header: "الحالة",
      cell: (item) => <StudioStatusBadge meta={statusMeta(schema, item)} />,
    },
    {
      id: "sort",
      header: "ترتيب العرض",
      cell: (item) => (
        <span className="studio-num tabular-nums text-ui-fg-base">
          {formatNumber(item.sort_order ?? 0)}
        </span>
      ),
    },
    {
      id: "actions",
      header: "الإجراءات",
      align: "end",
      cell: (item) => {
        const name = schema.getDisplayName(item)
        return (
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              size="small"
              variant="secondary"
              onClick={() => onEdit(item)}
              aria-label={`تعديل ${schema.noun} ${name}`}
            >
              تعديل
            </Button>
            <Button
              type="button"
              size="small"
              variant="transparent"
              className="text-ui-fg-error"
              onClick={() => onDelete(item)}
              aria-label={`حذف ${schema.noun} ${name}`}
            >
              حذف
            </Button>
          </div>
        )
      },
    },
  ]

  const renderMobileCard = (item: EntityRecord) => {
    const name = schema.getDisplayName(item)
    return (
      <div className="space-y-3">
        <NameBlock item={item} schema={schema} />
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Text size="xsmall" className="text-ui-fg-muted">
              {second.header}
            </Text>
            <div>
              <TechnicalValue>{second.value(item)}</TechnicalValue>
            </div>
          </div>
          <div className="space-y-1">
            <Text size="xsmall" className="text-ui-fg-muted">
              ترتيب العرض
            </Text>
            <Text size="small" className="studio-num text-ui-fg-base">
              {formatNumber(item.sort_order ?? 0)}
            </Text>
          </div>
        </div>
        <div className="space-y-1">
          <Text size="xsmall" className="text-ui-fg-muted">
            الحالة
          </Text>
          <StudioStatusBadge meta={statusMeta(schema, item)} />
        </div>
        <div className="flex flex-col gap-2">
          <Button
            type="button"
            size="base"
            variant="secondary"
            className="min-h-11"
            onClick={() => onEdit(item)}
            aria-label={`تعديل ${schema.noun} ${name}`}
          >
            تعديل
          </Button>
          <Button
            type="button"
            size="base"
            variant="secondary"
            className="min-h-11 text-ui-fg-error"
            onClick={() => onDelete(item)}
            aria-label={`حذف ${schema.noun} ${name}`}
          >
            حذف
          </Button>
        </div>
      </div>
    )
  }

  return (
    <StudioTable
      columns={columns}
      rows={items}
      getRowKey={(item) => String(item.id)}
      caption={`قائمة ${schema.title}`}
      isFetching={isFetching}
      mobileCard={renderMobileCard}
    />
  )
}
