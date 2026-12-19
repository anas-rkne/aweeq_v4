import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Navigate } from "react-router-dom"

export const config = defineRouteConfig({
  label: "3WEEQ Studio",
})

export default function CatalogRedirectPage() {
  return <Navigate to="/catalog/products" replace />
}
