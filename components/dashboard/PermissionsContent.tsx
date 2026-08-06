"use client";

import { useActionState } from "react";
import { Check, X, UserMinus } from "lucide-react";
import { approveAdmin, rejectAdmin, revokeAdmin } from "@/lib/actions/auth";

interface PendingAdmin {
  id: string;
  name: string;
  email: string;
  createdAt: Date;
}

interface AllAdmin {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  createdAt: Date;
}

interface PermissionsContentProps {
  pending: PendingAdmin[];
  all: AllAdmin[];
}

export function PermissionsContent({ pending, all }: PermissionsContentProps) {
  // Wrapper server actions for useActionState (accept FormData)
  async function approveAdminAction(_prev: { error?: string }, formData: FormData) {
    const adminId = formData.get("adminId") as string;
    return approveAdmin(adminId);
  }

  async function rejectAdminAction(_prev: { error?: string }, formData: FormData) {
    const adminId = formData.get("adminId") as string;
    return rejectAdmin(adminId);
  }

  async function revokeAdminAction(_prev: { error?: string }, formData: FormData) {
    const adminId = formData.get("adminId") as string;
    return revokeAdmin(adminId);
  }

  function ApproveButton({ adminId }: { adminId: string }) {
    const [, action] = useActionState(approveAdminAction, { error: undefined });
    return (
      <form action={action}>
        <input type="hidden" name="adminId" value={adminId} />
        <button type="submit" className="mr-2 text-green-600 hover:text-green-700" title="Approve">
          <Check className="h-5 w-5" />
        </button>
      </form>
    )
  }

  function RejectButton({ adminId }: { adminId: string }) {
    const [, action] = useActionState(rejectAdminAction, { error: undefined });
    return (
      <form action={action}>
        <input type="hidden" name="adminId" value={adminId} />
        <button type="submit" className="mr-2 text-red-600 hover:text-red-700" title="Reject">
          <X className="h-5 w-5" />
        </button>
      </form>
    )
  }

  function RevokeButton({ adminId }: { adminId: string }) {
    const [, action] = useActionState(revokeAdminAction, { error: undefined });
    return (
      <form action={action}>
        <input type="hidden" name="adminId" value={adminId} />
        <button type="submit" className="text-orange-600 hover:text-orange-700" title="Revoke access">
          <UserMinus className="h-5 w-5" />
        </button>
      </form>
    )
  }

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-100 text-purple-600">
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Permissions</h1>
          <p className="mt-1 text-sm text-slate-500">Manage admin access requests and active admins.</p>
        </div>
      </div>

      {/* Pending Requests */}
      <section className="mb-8">
        <h2 className="font-semibold text-slate-900">Pending Requests ({pending.length})</h2>
        {pending.length === 0 && <p className="mt-2 text-slate-500">No pending requests.</p>}
        <div className="mt-4 rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Requested</th><th className="px-4 py-3 text-right">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pending.map((admin) => (
                <tr key={admin.id}>
                  <td className="px-4 py-3 font-medium">{admin.name}</td>
                  <td className="px-4 py-3 text-slate-600">{admin.email}</td>
                  <td className="px-4 py-3 text-slate-500">{new Date(admin.createdAt).toLocaleDateString()}</td>
                  <td className="px-4 py-3 text-right">
                    <ApproveButton adminId={admin.id} />
                    <RejectButton adminId={admin.id} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* All Admins */}
      <section>
        <h2 className="font-semibold text-slate-900">All Admins</h2>
        <div className="mt-4 rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {all.map((admin) => (
                <tr key={admin.id}>
                  <td className="px-4 py-3 font-medium">{admin.name}</td>
                  <td className="px-4 py-3 text-slate-600">{admin.email}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${admin.role === "SUPER_ADMIN" ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700"}`}>
                      {admin.role.replace("_", " ")}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${admin.status === "ACTIVE" ? "bg-green-100 text-green-700" : admin.status === "PENDING" ? "bg-yellow-100 text-yellow-700" : "bg-red-100 text-red-700"}`}>
                      {admin.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {admin.status === "ACTIVE" && admin.role === "ADMIN" && <RevokeButton adminId={admin.id} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}