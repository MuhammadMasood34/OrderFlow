"use client";

import { Bell, Menu, Search } from "lucide-react";

interface TopbarProps {
  adminName: string;
  adminImage: string | null;
  onMenuClick: () => void;
}

export function Topbar({ adminName, adminImage, onMenuClick }: TopbarProps) {
  const initials = adminName
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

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

      <div className="hidden flex-1 items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 sm:flex sm:max-w-md">
        <Search className="h-4 w-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search products, orders, customers..."
          className="w-full bg-transparent text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
        />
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
        </div>
      </div>
    </header>
  );
}
