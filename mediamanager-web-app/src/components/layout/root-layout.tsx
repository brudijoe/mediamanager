import { Outlet } from "react-router";
import { Header } from "@/components/layout/header";
import { PageErrorBoundary } from "@/components/layout/page-error-boundary";
import { pageContainerClassName } from "@/components/layout/page-container";
import { useLiveUpdates } from "@/hooks/useLiveUpdates";
import { useReloadWhenBackOnline } from "@/hooks/useReloadWhenBackOnline";
import { cn } from "cn";

export function RootLayout() {
  useReloadWhenBackOnline();
  useLiveUpdates();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header />

      <main className={cn(pageContainerClassName, "flex-1 py-8")}>
        {/* Only the page content is replaced by an error; the header stays usable. */}
        <PageErrorBoundary>
          <Outlet />
        </PageErrorBoundary>
      </main>
    </div>
  );
}
