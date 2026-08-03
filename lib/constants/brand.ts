/**
 * Purpose: Single source of truth for static values used across the app (layout, landing, emails, metadata). Change brand name in one place → updates everywhere.
 */

import {
  BarChart3,
  Package,
  ShoppingCart,
  type LucideIcon,
} from "lucide-react";

export const BRAND = {
  name: "OrderFlow",
  tagline: "The command center for your e-commerce store.",
  description:
    "Manage products, categories and orders, and watch your business grow with built-in analytics.",
  year: new Date().getFullYear(),
};

export interface BrandFeature {
  //this represent shared types
  icon: LucideIcon;
  title: string;
  description: string;
}

export const BRAND_FEATURES: BrandFeature[] = [
  {
    icon: BarChart3,
    title: "Real-time analytics",
    description: "Track revenue, orders and growth at a glance.",
  },
  {
    icon: Package,
    title: "Product management",
    description: "Create, edit and organize your full catalog.",
  },
  {
    icon: ShoppingCart,
    title: "Order fulfillment",
    description: "Follow every order from checkout to delivery.",
  },
];
