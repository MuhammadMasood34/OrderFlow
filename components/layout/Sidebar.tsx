"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Box, LogOut, Shield } from "lucide-react";
import { NAV_ITEMS } from "@/lib/constants/nav";
import { signOutAdmin } from "@/lib/actions/auth";

interface SidebarProps {
  adminRole?: string;
  adminStatus?: string;
  orderFlowName?: string;
}

export function Sidebar({ adminRole, adminStatus, orderFlowName }: SidebarProps) {
  const pathname = usePathname();
  const isSuperAdmin = adminRole === "SUPER_ADMIN" && adminStatus === "ACTIVE";

  return (
    <aside className="flex h-full w-64 flex-col bg-slate-950 text-white">
      <div className="flex items-center gap-3 px-6 py-6">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600">
          <Box className="h-5 w-5" />
        </span>
        <div>
          <p className="text-sm font-semibold leading-tight">OrderFlow</p>
          <p className="text-xs text-slate-400">Admin Console</p>
          {orderFlowName && (
            <p className="text-xs text-slate-400 truncate mt-1" title={orderFlowName}>
              {orderFlowName}
            </p>
          )}
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {NAV_ITEMS.map(({ label, href, icon: Icon }) => {
          const isActive =
            href === "/dashboard"
              ? pathname === href
              : pathname.startsWith(href);

          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? "bg-blue-600 text-white"
                  : "text-slate-300 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          );
        })}

        {isSuperAdmin && (
          <Link
            href="/dashboard/permissions"
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
              pathname === "/dashboard/permissions"
                ? "bg-blue-600 text-white"
                : "text-slate-300 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Shield className="h-4 w-4" />
            Permissions
          </Link>
        )}
      </nav>

      <div className="border-t border-white/10 p-3">
        <form action={signOutAdmin}>
          <button
            type="submit"
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-white/5 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </form>
      </div>
    </aside>
  );
}
