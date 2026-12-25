import { Link, NavLink } from "react-router";
import { Tags, type LucideIcon } from "lucide-react";
import { GithubIcon } from "@/components/common/github-icon";
import { SystemStatusDot } from "@/components/system-status";
import { buttonVariants } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "cn";
import { AppLogo } from "./app-logo";
import { HeaderMenu } from "./header-menu";
import { GITHUB_URL, MAIN_CATEGORIES, SYSTEM_PATH, TAGS_PATH } from "./header-links";
import { pageContainerClassName } from "./page-container";

/**
 * The active page on its own color at 15 %, with white text: the colored icon would fade on the
 * light primary background. Other links stay muted until hovered.
 */
function navLinkClassName(isActive: boolean, activeClassName: string) {
  return cn(
    // Icon right of the label, like Tags and System on the right side of the header.
    // Phones show only the icon, so px-3 makes it easier to tap. With the labels, px-3 fits only from lg.
    "inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium transition-colors sm:px-2 lg:px-3",
    isActive
      ? cn("text-foreground", activeClassName)
      : "text-muted-foreground hover:bg-muted hover:text-foreground",
  );
}

type MainLinkProps = {
  label: string;
  href: string;
  icon: LucideIcon;
  iconClassName: string;
  activeClassName: string;
};

function MainLink({ label, href, icon: Icon, iconClassName, activeClassName }: MainLinkProps) {
  return (
    <NavLink to={href} className={({ isActive }) => navLinkClassName(isActive, activeClassName)}>
      {/* On phones four labels do not fit; screen readers still hear them. */}
      <span className="sr-only sm:not-sr-only">{label}</span>
      <Icon aria-hidden="true" className={cn("size-4", iconClassName)} />
    </NavLink>
  );
}

function utilityLinkClassName({ isActive }: { isActive: boolean }) {
  return cn(
    buttonVariants({ variant: "ghost" }),
    isActive ? "text-foreground" : "text-muted-foreground",
  );
}

export function Header() {
  // z-60: stays above the mobile menu's backdrop (z-50), so the main pages remain visible and clickable.
  return (
    <header className="sticky top-0 z-60 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div
        className={cn(
          pageContainerClassName,
          // Fixed mobile height: the mobile menu starts exactly below it (see header-menu.tsx).
          "flex h-14 items-center justify-between gap-2 sm:h-auto sm:gap-4 sm:py-4",
        )}
      >
        <Link
          to="/videos"
          className="flex items-center gap-2 font-semibold"
          aria-label="Mediamanager home"
        >
          <AppLogo className="size-6" />
          <span>MM</span>
        </Link>

        <nav
          className="flex flex-1 items-center gap-1"
          aria-label="Main categories"
        >
          {MAIN_CATEGORIES.map((category) => <MainLink key={category.href} {...category} />)}
        </nav>

        {/* Labels with icons like hono.dev; on smaller screens they move into the menu. */}
        <div className="hidden items-center gap-1 md:flex">
          <NavLink to={TAGS_PATH} className={utilityLinkClassName}>
            Tags
            <Tags aria-hidden="true" />
          </NavLink>
          {/* The status dot takes the place of an icon: it shows at a glance whether everything is online. */}
          <NavLink to={SYSTEM_PATH} className={utilityLinkClassName}>
            System
            <SystemStatusDot />
          </NavLink>
          {/* data-vertical: is needed to beat the separator's own data-vertical:self-stretch. */}
          <Separator
            orientation="vertical"
            className="mx-2 h-5 data-vertical:self-center"
          />
          {/* A plain link: Base UI's Button would give it role="button". */}
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            className={cn(
              buttonVariants({ variant: "ghost", size: "icon" }),
              "text-muted-foreground",
            )}
            aria-label="GitHub repository"
            title="GitHub repository"
          >
            <GithubIcon className="size-6" />
          </a>
        </div>

        <div className="md:hidden">
          <HeaderMenu />
        </div>
      </div>
    </header>
  );
}
