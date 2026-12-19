import { Table, clx } from "@medusajs/ui"
import type { ReactNode } from "react"

export type StudioColumn<T> = {
  id: string
  header: ReactNode
  cell: (row: T) => ReactNode
  headerClassName?: string
  cellClassName?: string
  align?: "start" | "end"
}

export function StudioTable<T>({
  columns,
  rows,
  getRowKey,
  caption,
  isFetching,
  mobileCard,
  className,
}: {
  columns: StudioColumn<T>[]
  rows: T[]
  getRowKey: (row: T) => string
  caption: string
  isFetching?: boolean
  mobileCard: (row: T) => ReactNode
  className?: string
}) {
  return (
    <div className={className}>
      <div
        className="hidden overflow-x-auto rounded-lg border border-ui-border-base bg-ui-bg-base md:block"
        aria-busy={isFetching || undefined}
      >
        <Table className="w-full" dir="rtl">
          <caption className="sr-only">{caption}</caption>
          <Table.Header className="border-t-0">
            <Table.Row className="hover:bg-ui-bg-subtle [&_th]:!px-3">
              {columns.map((column) => (
                <Table.HeaderCell
                  key={column.id}
                  scope="col"
                  className={clx(
                    "align-middle text-start",
                    column.align === "end" && "text-end",
                    column.headerClassName
                  )}
                >
                  {column.header}
                </Table.HeaderCell>
              ))}
            </Table.Row>
          </Table.Header>
          <Table.Body
            className={clx(
              "border-b-0 transition-opacity",
              isFetching && "opacity-60"
            )}
          >
            {rows.map((row) => (
              <Table.Row
                key={getRowKey(row)}
                className="last:border-b-0 [&_td]:!px-3"
              >
                {columns.map((column) => (
                  <Table.Cell
                    key={column.id}
                    className={clx(
                      "py-3 align-middle text-start",
                      column.align === "end" && "text-end",
                      column.cellClassName
                    )}
                  >
                    {column.cell(row)}
                  </Table.Cell>
                ))}
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      </div>

      <div
        className={clx(
          "space-y-3 transition-opacity md:hidden",
          isFetching && "opacity-60"
        )}
        aria-busy={isFetching || undefined}
      >
        {rows.map((row) => (
          <div
            key={getRowKey(row)}
            className="rounded-lg border border-ui-border-base bg-ui-bg-base p-4"
          >
            {mobileCard(row)}
          </div>
        ))}
      </div>
    </div>
  )
}
