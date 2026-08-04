import { readFileSync } from "fs"
import { resolve } from "path"
import { PrismaClient } from "@prisma/client"

const envPath = resolve(__dirname, "../.env.local")
const envContent = readFileSync(envPath, "utf-8")
for (const line of envContent.split("\n")) {
  const trimmed = line.trim()
  if (trimmed && !trimmed.startsWith("#") && trimmed.includes("=")) {
    const [key, ...rest] = trimmed.split("=")
    const value = rest.join("=").replace(/^["']|["']$/g, "")
    if (!process.env[key]) process.env[key] = value
  }
}

const prisma = new PrismaClient()

const sampleOrders = [
  {
    customerName: "Sarah Johnson",
    customerEmail: "sarah.j@example.com",
    shippingAddress: { line1: "742 Evergreen Terrace", city: "Portland", state: "OR", zip: "97201", country: "US" },
    items: [
      { productName: "Wireless Headphones", unitPrice: 79.99, quantity: 1, lineTotal: 79.99 },
      { productName: "USB-C Cable", unitPrice: 12.99, quantity: 2, lineTotal: 25.98 },
    ],
    subtotal: 105.97,
    shippingCost: 5.99,
    taxRate: 0.08,
    taxAmount: 8.48,
    total: 120.44,
    status: "DELIVERED" as const,
    paymentStatus: "PAID" as const,
  },
  {
    customerName: "Marcus Chen",
    customerEmail: "marcus.chen@example.com",
    shippingAddress: { line1: "456 Oak Ave", city: "Austin", state: "TX", zip: "73301", country: "US" },
    items: [
      { productName: "Mechanical Keyboard", unitPrice: 149.99, quantity: 1, lineTotal: 149.99 },
      { productName: "Mouse Pad", unitPrice: 24.99, quantity: 1, lineTotal: 24.99 },
      { productName: "Monitor Stand", unitPrice: 59.99, quantity: 1, lineTotal: 59.99 },
    ],
    subtotal: 234.97,
    shippingCost: 0,
    taxRate: 0.08,
    taxAmount: 18.80,
    total: 253.77,
    status: "SHIPPED" as const,
    paymentStatus: "PAID" as const,
  },
  {
    customerName: "Emily Rodriguez",
    customerEmail: "emily.r@example.com",
    shippingAddress: { line1: "123 Pine St", city: "Seattle", state: "WA", zip: "98101", country: "US" },
    items: [
      { productName: "Bluetooth Speaker", unitPrice: 39.99, quantity: 1, lineTotal: 39.99 },
      { productName: "Phone Case", unitPrice: 19.99, quantity: 2, lineTotal: 39.98 },
    ],
    subtotal: 79.97,
    shippingCost: 4.99,
    taxRate: 0.08,
    taxAmount: 6.40,
    total: 91.36,
    status: "PROCESSING" as const,
    paymentStatus: "PAID" as const,
  },
  {
    customerName: "David Kim",
    customerEmail: "david.kim@example.com",
    shippingAddress: { line1: "789 Maple Dr", city: "Denver", state: "CO", zip: "80202", country: "US" },
    items: [
      { productName: "Laptop Sleeve", unitPrice: 34.99, quantity: 1, lineTotal: 34.99 },
    ],
    subtotal: 34.99,
    shippingCost: 3.99,
    taxRate: 0.08,
    taxAmount: 2.80,
    total: 41.78,
    status: "PENDING" as const,
    paymentStatus: "UNPAID" as const,
  },
  {
    customerName: "Jessica Williams",
    customerEmail: "jessica.w@example.com",
    shippingAddress: { line1: "321 Elm St", city: "Chicago", state: "IL", zip: "60601", country: "US" },
    items: [
      { productName: "Webcam HD", unitPrice: 89.99, quantity: 1, lineTotal: 89.99 },
      { productName: "Ring Light", unitPrice: 49.99, quantity: 1, lineTotal: 49.99 },
      { productName: "Microphone", unitPrice: 129.99, quantity: 1, lineTotal: 129.99 },
      { productName: "USB Hub", unitPrice: 29.99, quantity: 1, lineTotal: 29.99 },
    ],
    subtotal: 299.96,
    shippingCost: 0,
    taxRate: 0.08,
    taxAmount: 24.00,
    total: 323.96,
    status: "CANCELLED" as const,
    paymentStatus: "REFUNDED" as const,
  },
  {
    customerName: "Alex Thompson",
    customerEmail: "alex.t@example.com",
    shippingAddress: { line1: "555 Cedar Ln", city: "San Francisco", state: "CA", zip: "94102", country: "US" },
    items: [
      { productName: "Smart Watch", unitPrice: 249.99, quantity: 1, lineTotal: 249.99 },
      { productName: "Screen Protector", unitPrice: 9.99, quantity: 2, lineTotal: 19.98 },
      { productName: "Charging Dock", unitPrice: 34.99, quantity: 1, lineTotal: 34.99 },
    ],
    subtotal: 304.96,
    shippingCost: 6.99,
    taxRate: 0.08,
    taxAmount: 24.40,
    total: 336.35,
    status: "PENDING" as const,
    paymentStatus: "UNPAID" as const,
  },
]

const ORDER_STATUSES = ["PENDING", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"] as const

async function main() {
  const count = await prisma.order.count()
  if (count > 0) {
    console.log(`Database already has ${count} orders — skipping seed.`)
    return
  }

  for (let i = 0; i < sampleOrders.length; i++) {
    const order = sampleOrders[i]
    const orderNumber = `ORD-${2041 + i}`
    await prisma.order.create({
      data: {
        orderNumber,
        ...order,
      },
    })
    console.log(`  Created ${orderNumber} — ${order.customerName} (${order.status})`)
  }

  console.log(`\nSeeded ${sampleOrders.length} orders successfully.`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())