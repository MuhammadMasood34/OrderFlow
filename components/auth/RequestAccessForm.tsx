"use client";

import { useActionState, useState } from "react";
import { requestAdminAccess, type AuthActionState } from "@/lib/actions/auth";
import Link from "next/link";

const initialState: AuthActionState = {};

export function RequestAccessForm() {
  const [state, formAction, pending] = useActionState(
    requestAdminAccess,
    initialState,
  );
  const [mode, setMode] = useState<"create" | "join">("join");

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="mode" value={mode} />

      <div className="mb-4">
        <label className="block text-sm font-medium text-slate-700 mb-2">
          I want to:
        </label>
        <div className="flex gap-4">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="mode"
              value="create"
              checked={mode === "create"}
              onChange={() => setMode("create")}
              className="h-4 w-4 text-blue-600 border-slate-300 focus:ring-blue-500"
            />
            <span className="text-sm text-slate-700">Create a new OrderFlow (I&apos;ll be Super Admin)</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="mode"
              value="join"
              checked={mode === "join"}
              onChange={() => setMode("join")}
              className="h-4 w-4 text-blue-600 border-slate-300 focus:ring-blue-500"
            />
            <span className="text-sm text-slate-700">Request access to existing OrderFlow</span>
          </label>
        </div>
      </div>

      <div>
        <label htmlFor="name" className="text-sm font-medium text-slate-700">
          Name
        </label>
        <input
          id="name"
          name="name"
          type="text"
          required
          placeholder="Jane Doe"
          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        {state.fieldErrors?.name && (
          <p className="mt-1 text-xs text-red-600">{state.fieldErrors.name}</p>
        )}
      </div>

      <div>
        <label htmlFor="email" className="text-sm font-medium text-slate-700">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          placeholder="admin@orderflow.app"
          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        {state.fieldErrors?.email && (
          <p className="mt-1 text-xs text-red-600">{state.fieldErrors.email}</p>
        )}
      </div>

      <div>
        <label htmlFor="password" className="text-sm font-medium text-slate-700">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          placeholder="••••••••"
          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        {state.fieldErrors?.password && (
          <p className="mt-1 text-xs text-red-600">
            {state.fieldErrors.password}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="confirmPassword" className="text-sm font-medium text-slate-700">
          Confirm password
        </label>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          required
          placeholder="••••••••"
          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        {state.fieldErrors?.confirmPassword && (
          <p className="mt-1 text-xs text-red-600">
            {state.fieldErrors.confirmPassword}
          </p>
        )}
      </div>

      {mode === "create" && (
        <div>
          <label htmlFor="newOrderFlowName" className="text-sm font-medium text-slate-700">
            New OrderFlow Name
          </label>
          <input
            id="newOrderFlowName"
            name="newOrderFlowName"
            type="text"
            required={mode === "create"}
            placeholder="My Store Flow"
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          {state.fieldErrors?.newOrderFlowName && (
            <p className="mt-1 text-xs text-red-600">{state.fieldErrors.newOrderFlowName}</p>
          )}
          {state.fieldErrors?.orderFlowName && (
            <p className="mt-1 text-xs text-red-600">{state.fieldErrors.orderFlowName}</p>
          )}
          <p className="mt-1 text-xs text-slate-500">
            This will be your OrderFlow name. You&apos;ll be the Super Admin with full access.
          </p>
        </div>
      )}

      {mode === "join" && (
        <div>
          <label htmlFor="orderFlowName" className="text-sm font-medium text-slate-700">
            OrderFlow Name to Join
          </label>
          <input
            id="orderFlowName"
            name="orderFlowName"
            type="text"
            required={mode === "join"}
            placeholder="e.g. Masood Mart Flow"
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          {state.fieldErrors?.orderFlowName && (
            <p className="mt-1 text-xs text-red-600">{state.fieldErrors.orderFlowName}</p>
          )}
          <p className="mt-1 text-xs text-slate-500">
            Enter the exact name of the OrderFlow you want to join (e.g. &ldquo;Masood Mart Flow&rdquo;).
            You&apos;ll need approval from their Super Admin.
          </p>
        </div>
      )}

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Submitting request…" : mode === "create" ? "Create OrderFlow" : "Submit request"}
        {!pending && <span aria-hidden>→</span>}
      </button>

      <p className="text-center text-sm text-slate-500">
        Already have access?{" "}
        <Link href="/login" className="font-medium text-blue-600 hover:text-blue-700">
          Sign in
        </Link>
      </p>
    </form>
  );
}