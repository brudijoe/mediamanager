import { useState } from "react";
import { Link } from "react-router";
import { Menu, Tags } from "lucide-react";
import { GithubIcon } from "@/components/common/github-icon";
import { SystemStatusDialog, SystemStatusDot } from "@/components/system-status";
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { GITHUB_URL, KEYWORDS_PATH } from "./header-links";

const menuRowClassName =
  "flex w-full items-center justify-between border-b border-border py-3 pr-2 text-base font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:bg-muted";

/** Full-screen menu for small screens (like hono.dev / lucide.dev). The main pages stay in the header. */
export function HeaderMenu() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  // The status dialog lives outside the sheet, so it stays open after the sheet closes.
  const [isStatusOpen, setIsStatusOpen] = useState(false);

  function openStatus() {
    setIsMenuOpen(false);
    setIsStatusOpen(true);
  }

  return (
    <>
      <Sheet open={isMenuOpen} onOpenChange={setIsMenuOpen}>
        <SheetTrigger
          render={
            <Button variant="ghost" size="icon" aria-label="Open menu">
              <Menu aria-hidden="true" />
            </Button>
          }
        />
        <SheetContent side="top" className="gap-6 bg-background px-6 pt-14 pb-6 data-[side=top]:h-dvh">
          <SheetTitle className="sr-only">Menu</SheetTitle>

          {/* Own wrapper, because the sheet's gap-6 would push the rows apart from their separators. */}
          <div>
            {/* The sheet does not close on navigation by itself, so close it on click. */}
            <Link
              to={KEYWORDS_PATH}
              className={menuRowClassName}
              onClick={() => setIsMenuOpen(false)}
            >
              Keywords
              <Tags className="size-4" aria-hidden="true" />
            </Link>

            <button
              type="button"
              className={menuRowClassName}
              onClick={openStatus}
            >
              System status
              <SystemStatusDot />
            </button>
          </div>

          <div className="flex justify-center">
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              className={buttonVariants({ variant: "ghost", size: "icon-lg" })}
              aria-label="GitHub repository"
            >
              <GithubIcon className="size-5" />
            </a>
          </div>
        </SheetContent>
      </Sheet>

      <SystemStatusDialog open={isStatusOpen} onOpenChange={setIsStatusOpen} />
    </>
  );
}
