export type KpiNumeric = {
  value: number
  previous: number
  change_percent: number | null
}

export type KpiRate = {
  value: number
  previous: number
  change_points: number | null
}

export type OrderStates = {
  paid: number
  pending: number
  canceled: number
  refunded: number
  total: number
}

export type LowStockSummary = {
  threshold: number
  out: number
  last: number
  low: number
  total: number
}

export type OverviewResponse = {
  range: {
    from: string
    to: string
    timezone: string
    days: number
  }
  compare_range: { from: string; to: string } | null
  currency: string
  generated_at: string
  kpis: {
    gross_sales: KpiNumeric
    refunds_total: KpiNumeric
    net_revenue: KpiNumeric
    paid_orders: KpiNumeric
    aov: KpiNumeric
    units_sold: KpiNumeric
    new_customers: KpiNumeric
    repeat_customers: KpiNumeric
    repeat_rate: KpiRate
    refund_rate: KpiRate
    refunded_orders: KpiNumeric
  }
  order_states: OrderStates
  alerts: {
    low_stock: LowStockSummary
    topex: { ready: number; shipped: number }
    stuck_payments: { count: number }
  }
}

export type SeriesPoint = {
  bucket: string
  gross_sales: number
  net_revenue: number
  paid_orders: number
  aov: number
}

export type Granularity = "hour" | "day" | "week" | "month"

export type SeriesResponse = {
  granularity: Granularity
  current: SeriesPoint[]
  previous: SeriesPoint[]
}

export type BreakdownItem = {
  key: string
  label: string
  gross_sales: number
  share_percent: number
  paid_orders?: number
  units_sold?: number
}

export type BreakdownsResponse = {
  by_emirate: BreakdownItem[]
  by_product_type: BreakdownItem[]
  by_civilization: BreakdownItem[]
  by_collection: BreakdownItem[]
}

export type TopProductItem = {
  product_id: string
  title_ar: string | null
  title_en: string | null
  product_type: string
  civilization: string
  thumbnail: string | null
  units_sold: number
  gross_sales: number
  share_percent: number
  stock_status: string
}

export type TopProductsResponse = {
  items: TopProductItem[]
}

export type RecentOrderItem = {
  id: string
  display_id: number
  created_at: string
  customer_name: string | null
  emirate: string | null
  area: string | null
  total: number
  currency_code: string
  payment_status: string
  fulfillment_status: string
  canceled: boolean
}

export type RecentOrdersResponse = {
  items: RecentOrderItem[]
}

export type RefundItem = {
  refund_id: string
  order_id: string | null
  display_id: number | null
  amount: number
  created_at: string
  status: string
  reason: string | null
  note: string | null
}

export type RefundsResponse = {
  total_amount: number
  refund_count: number
  refunded_orders_count: number
  refund_rate: number
  items: RefundItem[]
}

export type CustomerItem = {
  customer_id: string | null
  name: string | null
  email: string | null
  orders_count: number
  total_spent: number
  last_order_at: string
}

export type CustomersResponse = {
  new_customers: number
  returning_customers: number
  repeat_rate: number
  items: CustomerItem[]
}

export type OperationsResponse = {
  catalog: {
    draft: number
    active: number
    archived: number
    missing_cover: number
    missing_title_ar: number
    missing_title_en: number
  }
  low_stock: LowStockSummary
  serials: {
    serialized_variants: number
    allocated: number
    reserved: number
    sold: number
    total: number
  }
  topex: { ready: number; shipped: number }
  stuck_payments: { count: number }
}
