"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

interface DashboardShellProps {
  adminName: string;
  adminImage: string | null;
  adminRole: string;
  adminStatus: string;
  orderFlowName?: string;
  children: React.ReactNode;
}

export function DashboardShell({
  adminName,
  adminImage,
  adminRole,
  adminStatus,
  orderFlowName,
  children,
}: DashboardShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop sidebar */}
      <div className="hidden lg:block">
        <Sidebar adminRole={adminRole} adminStatus={adminStatus} orderFlowName={orderFlowName} />
      </div>

      {/* Mobile sidebar — slide-in drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative flex h-full w-64">
            <Sidebar adminRole={adminRole} adminStatus={adminStatus} orderFlowName={orderFlowName} />
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="absolute right-3 top-6 rounded-lg p-1 text-white/70 hover:text-white"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          adminName={adminName}
          adminImage={adminImage}
          adminRole={adminRole}
          adminStatus={adminStatus}
          onMenuClick={() => setMobileNavOpen(true)}
        />
        <main className="flex-1 overflow-x-hidden p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
