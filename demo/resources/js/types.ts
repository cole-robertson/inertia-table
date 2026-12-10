export interface DemoUser {
  id: number
  name: string
  email: string
  status: string
  company: string
  role: string
  department: string
  country: string
  city: string
  visit_count: number
  spend_cents: number
  is_admin: boolean
  verified_on: string | null
  bio: string
  avatar_bg: string
  created_at: string
}

export interface DemoOrder {
  id: number
  order_number: string
  customer_name: string
  company: string
  status: string
  item_count: number
  subtotal_cents: number
  tax_cents: number
  total_cents: number
  ordered_on: string
  notes: string
}

export interface DemoOrderLineItem {
  sku: string
  commodity: string
  tons: number
  unit_price_cents: number
  line_total_cents: number
}

export interface DemoOrderDetail {
  order_number: string
  notes: string
  subtotal_cents: number
  tax_cents: number
  total_cents: number
  items: DemoOrderLineItem[]
}

export interface DemoCron {
  id: number
  command: string
  frequency: string
  user_name: string
  status: string
  last_duration_ms: number
  last_run_at: string
}

export interface DemoDaemon {
  id: number
  name: string
  command: string
  processes: number
  memory_mb: number
  status: string
  uptime_hours: number
}

export interface DemoProduct {
  id: number
  sku: string
  name: string
  category: string
  price_cents: number
  stock: number
  rating: number
  status: string
  summary: string
  color_hex: string
}

export function formatUsd(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100)
}
