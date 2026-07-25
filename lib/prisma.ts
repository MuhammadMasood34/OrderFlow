/**
 * What it does:
1. Creates ONE PrismaClient instance (reuses across hot reloads)
2. Logs queries in dev (query, error, warn) — silent in prod
3. Attaches to global — survives Next.js fast refresh without leaking connections
 */

import { PrismaClient } from "@prisma/client";

const globalForPrisma = global as unknown as { prisma: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
