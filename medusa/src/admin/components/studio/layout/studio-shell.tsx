import { Direction } from "radix-ui"
import type { ReactNode } from "react"
import "../studio.css"
import { LowStockBanner } from "./low-stock-banner"
import { StudioNav } from "./studio-nav"

export function StudioShell({ children }: { children: ReactNode }) {
  return (
    <Direction.Provider dir="rtl">
      <div
        dir="rtl"
        lang="ar"
        className="studio-root min-h-full bg-ui-bg-subtle text-ui-fg-base"
      >
        <a
          href="#studio-content"
          className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-50 focus:rounded-md focus:border focus:border-ui-border-base focus:bg-ui-bg-base focus:px-3 focus:py-2 focus:text-sm focus:text-ui-fg-base focus:shadow-elevation-card-rest"
        >
          تخطَّ إلى المحتوى
        </a>

        <div className="mx-auto w-full max-w-[1440px] p-4 md:p-6 lg:p-8">
          <div className="flex flex-col gap-4">
            <header className="flex flex-col gap-3">
              <bdi
                dir="ltr"
                className="text-xs font-medium text-ui-fg-subtle"
              >
                3WEEQ STUDIO
              </bdi>
              <StudioNav />
            </header>

            <LowStockBanner />

            <main
              id="studio-content"
              tabIndex={-1}
              className="space-y-6 outline-none"
            >
              {children}
            </main>
          </div>
        </div>
      </div>
    </Direction.Provider>
  )
}
