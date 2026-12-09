import { Outlet } from "react-router";
import { Header } from "@/components/layout/header";
import { PageErrorBoundary } from "@/components/layout/page-error-boundary";
import { useReloadWhenBackOnline } from "@/hooks/useReloadWhenBackOnline";

export function RootLayout() {
  useReloadWhenBackOnline();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        {/* Only the page content is replaced by an error; the header stays usable. */}
        <PageErrorBoundary>
          <Outlet />
        </PageErrorBoundary>
      </main>
    </div>
  );
}
