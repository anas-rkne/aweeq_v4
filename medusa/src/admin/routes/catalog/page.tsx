import { defineRouteConfig } from "@medusajs/admin-sdk"
import { DashboardPage } from "../../components/studio/dashboard/dashboard-page"

export const config = defineRouteConfig({
  label: "3WEEQ Studio",
})

export default function CatalogDashboardPage() {
  return <DashboardPage />
}
