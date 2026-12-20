import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { catalogAnalyticsService } from "../../../../../lib/threeweeq/admin-route"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = catalogAnalyticsService(req)
  res.json(
    await service.recentOrders(req.query as Record<string, unknown>)
  )
}
