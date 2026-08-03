import { Box } from "lucide-react";
import { BRAND, BRAND_FEATURES } from "@/lib/constants/brand";

export function BrandPanel() {
  return (
    <div className="relative flex w-full flex-col justify-between bg-slate-950 px-8 py-10 text-white lg:w-1/2 lg:px-16 lg:py-14">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600">
          <Box className="h-5 w-5" />
        </span>
        <span className="text-lg font-semibold">{BRAND.name}</span>
      </div>

      <div className="hidden lg:block">
        <h1 className="max-w-md text-4xl font-bold leading-tight">
          {BRAND.tagline}
        </h1>
        <p className="mt-4 max-w-md text-sm text-slate-400">
          {BRAND.description}
        </p>

        <ul className="mt-12 space-y-6">
          {BRAND_FEATURES.map(({ icon: Icon, title, description }) => (
            <li key={title} className="flex items-start gap-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10">
                <Icon className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-medium">{title}</p>
                <p className="text-sm text-slate-400">{description}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <p className="hidden text-xs text-slate-500 lg:block">
        © {BRAND.year} {BRAND.name}. All rights reserved.
      </p>
    </div>
  );
}
