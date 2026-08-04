"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Search, Package, ShoppingCart, Loader2 } from "lucide-react"
import { globalSearch, type GlobalSearchResult } from "@/lib/actions/search"

const emptyResults: GlobalSearchResult = { products: [], orders: [] }

export function GlobalSearch() {
  const router = useRouter()
  const containerRef = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState("")
  const [results, setResults] = useState<GlobalSearchResult>(emptyResults)
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  const trimmedQuery = query.trim()

  useEffect(() => {
    if (trimmedQuery.length < 2) return

    const timeout = setTimeout(async () => {
      setLoading(true)
      const data = await globalSearch(trimmedQuery)
      setResults(data)
      setLoading(false)
    }, 300)

    return () => clearTimeout(timeout)
  }, [trimmedQuery])

  const displayResults = trimmedQuery.length >= 2 ? results : emptyResults

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  function goTo(href: string) {
    setOpen(false)
    setQuery("")
    router.push(href)
  }

  const hasResults = displayResults.products.length > 0 || displayResults.orders.length > 0
  const showDropdown = open && trimmedQuery.length >= 2
  const showLoader = loading && trimmedQuery.length >= 2

  return (
    <div ref={containerRef} className="relative flex-1 max-w-md">
      <div className="flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2">
        <Search className="h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          placeholder="Search products, orders, customers..."
          className="w-full bg-transparent text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
        />
        {showLoader && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
      </div>

      {showDropdown && (
        <div className="absolute left-0 right-0 top-full z-30 mt-2 max-h-96 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
          {!loading && !hasResults && (
            <p className="p-4 text-sm text-slate-400">No results for &ldquo;{query}&rdquo;</p>
          )}

          {displayResults.products.length > 0 && (
            <div className="border-b border-slate-100 p-2">
              <p className="px-2 py-1 text-xs font-medium uppercase tracking-wide text-slate-400">Products</p>
              {displayResults.products.map((product) => (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => goTo(`/dashboard/products/${product.id}/edit`)}
                  className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-slate-50"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
                    {product.image ? (
                      <img src={product.image} alt="" className="h-8 w-8 rounded-lg object-cover" />
                    ) : (
                      <Package className="h-4 w-4" />
                    )}
                  </span>
                  <span className="truncate text-sm text-slate-700">{product.name}</span>
                </button>
              ))}
            </div>
          )}

          {displayResults.orders.length > 0 && (
            <div className="p-2">
              <p className="px-2 py-1 text-xs font-medium uppercase tracking-wide text-slate-400">Orders</p>
              {displayResults.orders.map((order) => (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => goTo(`/dashboard/orders/${order.id}`)}
                  className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-slate-50"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
                    <ShoppingCart className="h-4 w-4" />
                  </span>
                  <span className="truncate text-sm text-slate-700">
                    {order.orderNumber} — {order.customerName}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}