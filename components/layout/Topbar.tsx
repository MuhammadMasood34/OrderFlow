"use client";

import { Bell, Menu } from "lucide-react";
import { GlobalSearch } from "./GlobalSearch";

interface TopbarProps {
  adminName: string;
  adminImage: string | null;
  onMenuClick: () => void;
  adminRole?: string;
  adminStatus?: string;
}

export function Topbar({ adminName, adminImage, onMenuClick, adminRole, adminStatus }: TopbarProps) {
  const initials = adminName
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const isSuperAdmin = adminRole === "SUPER_ADMIN" && adminStatus === "ACTIVE";

  return (
    <header className="flex items-center gap-4 border-b border-slate-200 bg-white px-4 py-3 lg:px-6">
      <button
        type="button"
        onClick={onMenuClick}
        className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
        aria-label="Open menu"
      >
        <Menu className="h-5 w-5" />
      </button>

      <div className="hidden sm:block sm:flex-1 sm:max-w-md">
        <GlobalSearch />
      </div>

      <div className="ml-auto flex items-center gap-4">
        <button
          type="button"
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
          aria-label="Notifications"
        >
          <Bell className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2">
          {adminImage ? (
            <img
              src={adminImage}
              alt={adminName}
              className="h-8 w-8 rounded-full"
            />
          ) : (
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white">
              {initials}
            </span>
          )}
          <span className="hidden text-sm font-medium text-slate-700 sm:inline">
            {adminName}
          </span>
          {isSuperAdmin && (
            <span className="inline-flex items-center rounded-full bg-purple-100 px-2 py-0.5 text-xs font-semibold text-purple-700">
              Super
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
