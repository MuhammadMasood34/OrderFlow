"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { signIn, signOut } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { signInSchema, requestAdminAccessSchema } from "@/lib/validations/admin";
import { getCurrentAdmin } from "@/lib/session";
import { revalidatePath } from "next/cache";

export interface AuthActionState {
  error?: string;
  fieldErrors?: Record<string, string>;
}

export async function signInWithCredentialsAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      fieldErrors[issue.path[0] as string] = issue.message;
    return { fieldErrors };
  }

  try {
    await signIn("credentials", { ...parsed.data, redirectTo: "/dashboard" });
  } catch (error: any) {
    if (error?.message === "NEXT_REDIRECT") {
      throw error;
    }
    if (error instanceof AuthError) {
      return { error: "Invalid email or password." };
    }
    console.error("Login error:", error);
    return { error: "An unexpected error occurred during sign in. Please try again." };
  }

  return {};
}

export async function signOutAdmin() {
  await signOut({ redirectTo: "/login" });
}

// Public: anyone can request admin access
export async function requestAdminAccess(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = requestAdminAccessSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      fieldErrors[issue.path[0] as string] = issue.message;
    return { fieldErrors };
  }

  const { name, email, password, mode, orderFlowName, newOrderFlowName } = parsed.data;

  const existing = await prisma.admin.findUnique({ where: { email } });
  if (existing) {
    return { error: "An account with this email already exists." };
  }

  const passwordHash = await bcrypt.hash(password, 10);

  if (mode === "create") {
    // Create new OrderFlow and make user SUPER_ADMIN
    let slug = newOrderFlowName!
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

    if (!slug) {
      return { fieldErrors: { newOrderFlowName: "OrderFlow name must contain valid characters." } };
    }

    // Ensure unique name
    const existingByName = await prisma.orderFlow.findUnique({ where: { name: newOrderFlowName! } });
    if (existingByName) {
      return { fieldErrors: { newOrderFlowName: "An OrderFlow with this name already exists. Please choose a different name." } };
    }

    // Ensure unique slug
    let uniqueSlug = slug;
    let counter = 1;
    while (await prisma.orderFlow.findUnique({ where: { slug: uniqueSlug } })) {
      uniqueSlug = `${slug}-${counter}`;
      counter++;
    }
    slug = uniqueSlug;

    const orderFlow = await prisma.orderFlow.create({
      data: {
        name: newOrderFlowName!,
        slug,
        description: `OrderFlow for ${newOrderFlowName}`,
      },
    });

    // Create SUPER_ADMIN with ACTIVE status (no approval needed)
    await prisma.admin.create({
      data: {
        name,
        email,
        passwordHash,
        role: "SUPER_ADMIN",
        status: "ACTIVE",
        orderFlowId: orderFlow.id,
      },
    });

    // Create dummy data for the new OrderFlow
    try {
      await createDummyData(orderFlow.id);
    } catch (dummyError) {
      console.error("Failed to create dummy data:", dummyError);
      // Don't fail registration if dummy data creation fails
    }

    // Sign in the new Super Admin automatically
    try {
      await signIn("credentials", { email, password, redirectTo: "/dashboard" });
    } catch (error: any) {
      // If it's a Next.js redirect error (which signIn uses), allow it to propagate
      if (error?.message === "NEXT_REDIRECT") {
        throw error;
      }
      
      console.error("Sign-in after registration error:", error);
      
      if (error instanceof AuthError) {
        return { error: "Account created but sign-in failed. Please sign in manually." };
      }
      return { error: "Account created successfully, but automatic sign-in failed. Please click 'Sign in' to log in manually." };
    }

    // This won't be reached due to redirect, but TypeScript needs a return
    return { error: "OrderFlow created! Redirecting..." };
  }

  // mode === "join"
  const targetOrderFlow = await prisma.orderFlow.findUnique({
    where: { name: orderFlowName! },
  });

  if (!targetOrderFlow) {
    return { fieldErrors: { orderFlowName: "Order Flow not found. Check the name and try again." } };
  }

  // Check if user already has a pending/active request for this OrderFlow
  const existingRequest = await prisma.admin.findFirst({
    where: {
      email,
      orderFlowId: targetOrderFlow.id,
    },
  });

  if (existingRequest) {
    return { error: "You already have a request for this Order Flow." };
  }

  // Create admin with PENDING status (needs approval)
  await prisma.admin.create({
    data: {
      name,
      email,
      passwordHash,
      role: "ADMIN",
      status: "PENDING",
      orderFlowId: targetOrderFlow.id,
    },
  });

  return { error: "Request submitted. Awaiting approval from the Super Admin." };
}

async function createDummyData(orderFlowId: string) {
  // Create dummy categories
  const categories = await Promise.all([
    prisma.category.create({
      data: {
        name: "Electronics",
        slug: "electronics",
        description: "Electronic devices and gadgets",
        orderFlowId,
      },
    }),
    prisma.category.create({
      data: {
        name: "Clothing",
        slug: "clothing",
        description: "Apparel and fashion items",
        orderFlowId,
      },
    }),
    prisma.category.create({
      data: {
        name: "Home & Garden",
        slug: "home-garden",
        description: "Home improvement and garden supplies",
        orderFlowId,
      },
    }),
  ]);

  // Create dummy products
  const products = await Promise.all([
    prisma.product.create({
      data: {
        name: "Wireless Headphones",
        slug: "wireless-headphones",
        description: "Premium noise-cancelling wireless headphones",
        price: 199.99,
        stock: 50,
        images: [],
        categoryId: categories[0].id,
        orderFlowId,
        status: "ACTIVE",
      },
    }),
    prisma.product.create({
      data: {
        name: "Smart Watch",
        slug: "smart-watch",
        description: "Feature-rich smartwatch with health tracking",
        price: 299.99,
        stock: 30,
        images: [],
        categoryId: categories[0].id,
        orderFlowId,
        status: "ACTIVE",
      },
    }),
    prisma.product.create({
      data: {
        name: "Cotton T-Shirt",
        slug: "cotton-t-shirt",
        description: "Comfortable 100% cotton t-shirt",
        price: 19.99,
        stock: 100,
        images: [],
        categoryId: categories[1].id,
        orderFlowId,
        status: "ACTIVE",
      },
    }),
    prisma.product.create({
      data: {
        name: "Denim Jeans",
        slug: "denim-jeans",
        description: "Classic fit denim jeans",
        price: 49.99,
        stock: 75,
        images: [],
        categoryId: categories[1].id,
        orderFlowId,
        status: "ACTIVE",
      },
    }),
  ]);

  // Create dummy orders
  const now = new Date();
  await Promise.all([
    prisma.order.create({
      data: {
        orderNumber: `ORD-${Date.now()}-001`,
        customerName: "John Doe",
        customerEmail: "john@example.com",
        shippingAddress: {
          line1: "123 Main St",
          city: "New York",
          state: "NY",
          zip: "10001",
          country: "US",
        },
        items: [
          {
            productId: products[0].id,
            productName: products[0].name,
            productImage: null,
            unitPrice: products[0].price,
            quantity: 2,
            lineTotal: products[0].price * 2,
          },
        ],
        subtotal: products[0].price * 2,
        shippingCost: 9.99,
        taxRate: 0.08,
        taxAmount: (products[0].price * 2) * 0.08,
        total: (products[0].price * 2) + 9.99 + ((products[0].price * 2) * 0.08),
        status: "DELIVERED",
        paymentStatus: "PAID",
        orderFlowId,
        createdAt: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
      },
    }),
    prisma.order.create({
      data: {
        orderNumber: `ORD-${Date.now()}-002`,
        customerName: "Jane Smith",
        customerEmail: "jane@example.com",
        shippingAddress: {
          line1: "456 Oak Ave",
          city: "Los Angeles",
          state: "CA",
          zip: "90001",
          country: "US",
        },
        items: [
          {
            productId: products[2].id,
            productName: products[2].name,
            productImage: null,
            unitPrice: products[2].price,
            quantity: 3,
            lineTotal: products[2].price * 3,
          },
          {
            productId: products[3].id,
            productName: products[3].name,
            productImage: null,
            unitPrice: products[3].price,
            quantity: 1,
            lineTotal: products[3].price * 1,
          },
        ],
        subtotal: (products[2].price * 3) + (products[3].price * 1),
        shippingCost: 12.99,
        taxRate: 0.08,
        taxAmount: ((products[2].price * 3) + (products[3].price * 1)) * 0.08,
        total: (products[2].price * 3) + (products[3].price * 1) + 12.99 + (((products[2].price * 3) + (products[3].price * 1)) * 0.08),
        status: "PROCESSING",
        paymentStatus: "PAID",
        orderFlowId,
        createdAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000),
      },
    }),
    prisma.order.create({
      data: {
        orderNumber: `ORD-${Date.now()}-003`,
        customerName: "Bob Wilson",
        customerEmail: "bob@example.com",
        shippingAddress: {
          line1: "789 Pine Rd",
          city: "Chicago",
          state: "IL",
          zip: "60601",
          country: "US",
        },
        items: [
          {
            productId: products[1].id,
            productName: products[1].name,
            productImage: null,
            unitPrice: products[1].price,
            quantity: 1,
            lineTotal: products[1].price * 1,
          },
        ],
        subtotal: products[1].price * 1,
        shippingCost: 7.99,
        taxRate: 0.08,
        taxAmount: (products[1].price * 1) * 0.08,
        total: (products[1].price * 1) + 7.99 + ((products[1].price * 1) * 0.08),
        status: "PENDING",
        paymentStatus: "UNPAID",
        orderFlowId,
        createdAt: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000),
      },
    }),
  ]);
}

// Super Admin only
export async function getPendingAdmins() {
  const me = await getCurrentAdmin();
  if (!me || me.role !== "SUPER_ADMIN") return [];

  return prisma.admin.findMany({
    where: { 
      status: "PENDING",
      orderFlowId: me.orderFlowId,
    },
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, email: true, createdAt: true },
  });
}

export async function getAllAdmins() {
  const me = await getCurrentAdmin();
  if (!me || me.role !== "SUPER_ADMIN") return [];

  return prisma.admin.findMany({
    where: { orderFlowId: me.orderFlowId },
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, email: true, role: true, status: true, createdAt: true },
  });
}

export async function approveAdmin(adminId: string) {
  const me = await getCurrentAdmin();
  if (!me || me.role !== "SUPER_ADMIN") return { error: "Forbidden" };
  if (me.id === adminId) return { error: "Cannot modify yourself" };

  const targetAdmin = await prisma.admin.findUnique({ where: { id: adminId } });
  if (!targetAdmin || targetAdmin.orderFlowId !== me.orderFlowId) {
    return { error: "Admin not found in your OrderFlow" };
  }

  await prisma.admin.update({
    where: { id: adminId },
    data: { status: "ACTIVE" },
  });
  revalidatePath("/dashboard/permissions");
  return {};
}

export async function rejectAdmin(adminId: string) {
  const me = await getCurrentAdmin();
  if (!me || me.role !== "SUPER_ADMIN") return { error: "Forbidden" };
  if (me.id === adminId) return { error: "Cannot modify yourself" };

  const targetAdmin = await prisma.admin.findUnique({ where: { id: adminId } });
  if (!targetAdmin || targetAdmin.orderFlowId !== me.orderFlowId) {
    return { error: "Admin not found in your OrderFlow" };
  }

  await prisma.admin.update({
    where: { id: adminId },
    data: { status: "REJECTED" },
  });
  revalidatePath("/dashboard/permissions");
  return {};
}

export async function revokeAdmin(adminId: string) {
  const me = await getCurrentAdmin();
  if (!me || me.role !== "SUPER_ADMIN") return { error: "Forbidden" };
  if (me.id === adminId) return { error: "Cannot modify yourself" };

  const targetAdmin = await prisma.admin.findUnique({ where: { id: adminId } });
  if (!targetAdmin || targetAdmin.orderFlowId !== me.orderFlowId) {
    return { error: "Admin not found in your OrderFlow" };
  }

  await prisma.admin.update({
    where: { id: adminId },
    data: { status: "REJECTED" },
  });
  revalidatePath("/dashboard/permissions");
  return {};
}