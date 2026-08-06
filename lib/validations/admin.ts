import { z } from "zod";

export const passwordRules = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(64, "Password must be under 64 characters")
  .regex(/[A-Z]/, "Password must include an uppercase letter")
  .regex(/[a-z]/, "Password must include a lowercase letter")
  .regex(/[0-9]/, "Password must include a number");

export const signUpSchema = z
  .object({
    name: z.string().min(2, "Name must be at least 2 characters"),
    email: z.string().email("Enter a valid email address"),
    password: passwordRules,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type SignUpInput = z.infer<typeof signUpSchema>;

export const signInSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export type SignInInput = z.infer<typeof signInSchema>;

export const requestAdminAccessSchema = z
  .object({
    name: z.string().min(2, "Name must be at least 2 characters"),
    email: z.string().email("Enter a valid email address"),
    password: passwordRules,
    confirmPassword: z.string(),
    // New fields for multi-tenancy
    mode: z.enum(["create", "join"]),
    orderFlowName: z.string().optional(), // Required when mode === "join"
    newOrderFlowName: z.string().optional(), // Required when mode === "create"
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })
  .refine((data) => {
    if (data.mode === "join") return !!data.orderFlowName?.trim();
    return true;
  }, {
    message: "Order Flow name is required",
    path: ["orderFlowName"],
  })
  .refine((data) => {
    if (data.mode === "create") return !!data.newOrderFlowName?.trim();
    return true;
  }, {
    message: "OrderFlow name is required",
    path: ["newOrderFlowName"],
  });

export type RequestAdminAccessInput = z.infer<typeof requestAdminAccessSchema>;

export const googleProfileSchema = z.object({
  sub: z.string().min(1),
  email: z.string().email(),
  name: z.string().min(1),
  picture: z.string().url().optional(),
});

export type GoogleProfile = z.infer<typeof googleProfileSchema>;
