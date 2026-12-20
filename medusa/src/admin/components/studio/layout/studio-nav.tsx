import { NavLink } from "react-router-dom"
import { clx } from "@medusajs/ui"

const NAV_ITEMS: Array<{ to: string; label: string; end?: boolean }> = [
  { to: "/catalog", label: "نظرة عامة", end: true },
  { to: "/catalog/products", label: "المنتجات" },
  { to: "/catalog/collections", label: "المجموعات" },
  { to: "/catalog/civilizations", label: "الحضارات" },
  { to: "/catalog/product-types", label: "الأنواع" },
  { to: "/catalog/topex-orders", label: "توبكس" },
]

export function StudioNav() {
  return (
    <nav
      aria-label="أقسام الاستوديو"
      className="flex items-center gap-1 overflow-x-auto pb-1"
    >
      {NAV_ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            clx(
              "inline-flex shrink-0 items-center rounded-md border px-3 py-2 text-sm leading-6 outline-none transition-colors focus-visible:shadow-borders-interactive-with-focus",
              isActive
                ? "border-ui-border-base bg-ui-bg-base font-medium text-ui-fg-base shadow-elevation-card-rest"
                : "border-transparent text-ui-fg-subtle hover:bg-ui-bg-component hover:text-ui-fg-base"
            )
          }
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  )
}
