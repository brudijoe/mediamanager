import { Link, NavLink } from "react-router";
import { Tags } from "lucide-react";
import { GithubIcon } from "@/components/common/github-icon";
import { SystemStatus } from "@/components/system-status";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";
import { AppLogo } from "./app-logo";
import { HeaderMenu } from "./header-menu";
import { GITHUB_URL, KEYWORDS_PATH, MAIN_CATEGORIES } from "./header-links";

function navLinkClassName({ isActive }: { isActive: boolean }) {
  return cn(
    "rounded-md px-3 py-2 text-sm font-medium transition-colors",
    isActive
      ? "bg-primary text-primary-foreground"
      : "text-muted-foreground hover:bg-muted hover:text-foreground",
  );
}

export function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:gap-4 sm:px-6 sm:py-4">
        {/* Hidden on mobile: the navigation needs the space more than the logo. */}
        <Link
          to="/videos"
          className="hidden items-center gap-2 font-semibold sm:flex"
          aria-label="Mediamanager home"
        >
          <AppLogo className="size-7" />
          <span>MM</span>
        </Link>

        <nav
          className="flex flex-1 items-center gap-1"
          aria-label="Main categories"
        >
          {MAIN_CATEGORIES.map(({ label, href }) => (
            <NavLink key={href} to={href} className={navLinkClassName}>
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-1 sm:flex">
          <Link
            to={KEYWORDS_PATH}
            className={buttonVariants({ variant: "ghost", size: "icon" })}
            aria-label="Keywords"
            title="Keywords"
          >
            <Tags className="size-5" aria-hidden="true" />
          </Link>
          <SystemStatus />
          {/* A plain link: Base UI's Button would give it role="button". */}
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ variant: "ghost", size: "icon" })}
            aria-label="GitHub repository"
            title="GitHub repository"
          >
            <GithubIcon className="size-5" />
          </a>
        </div>

        <div className="sm:hidden">
          <HeaderMenu />
        </div>
      </div>
    </header>
  );
}
