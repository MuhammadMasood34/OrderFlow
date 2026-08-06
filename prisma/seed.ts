import { readFileSync } from "fs"
import { resolve } from "path"
import { PrismaClient } from "@prisma/client"
import bcrypt from "bcryptjs"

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

const SUPER_ADMIN_EMAIL = "muhammadmasood2433@gmail.com"
const SUPER_ADMIN_PASSWORD = process.env.SUPER_ADMIN_PASSWORD || "changeme123"
const SUPER_ADMIN_NAME = "Muhammad Masood"

async function main() {
  // Create or get the default OrderFlow "Masood Mart Flow"
  let orderFlow = await prisma.orderFlow.findUnique({
    where: { name: "Masood Mart Flow" },
  })

  if (!orderFlow) {
    orderFlow = await prisma.orderFlow.create({
      data: {
        name: "Masood Mart Flow",
        slug: "masood-mart-flow",
        description: "Default OrderFlow for Masood Mart",
      },
    })
    console.log(`✅ Created OrderFlow: ${orderFlow.name}`)
  } else {
    console.log(`✅ OrderFlow already exists: ${orderFlow.name}`)
  }

  // Delete ALL admins except Super Admin
  const deleted = await prisma.admin.deleteMany({
    where: {
      email: { not: SUPER_ADMIN_EMAIL },
      orderFlowId: orderFlow.id,
    },
  })
  console.log(`Deleted ${deleted.count} non-Super Admin accounts`)

  // Upsert Super Admin
  const passwordHash = await bcrypt.hash(SUPER_ADMIN_PASSWORD, 10)
  const superAdmin = await prisma.admin.upsert({
    where: { email: SUPER_ADMIN_EMAIL },
    update: {
      role: "SUPER_ADMIN",
      status: "ACTIVE",
      passwordHash,
      orderFlowId: orderFlow.id,
    },
    create: {
      email: SUPER_ADMIN_EMAIL,
      name: SUPER_ADMIN_NAME,
      passwordHash,
      role: "SUPER_ADMIN",
      status: "ACTIVE",
      orderFlowId: orderFlow.id,
    },
  })

  console.log(`✅ Super Admin ready: ${superAdmin.email} (${superAdmin.role}, ${superAdmin.status})`)
  console.log(`✅ OrderFlow: ${orderFlow.name} (${orderFlow.id})`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())