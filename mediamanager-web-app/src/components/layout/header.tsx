import { Link, NavLink } from "react-router";
import { Tags, type LucideIcon } from "lucide-react";
import { GithubIcon } from "@/components/common/github-icon";
import { SystemStatusDot } from "@/components/system-status";
import { buttonVariants } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "cn";
import { AppLogo } from "./app-logo";
import { HeaderMenu } from "./header-menu";
import { ENTERTAINMENT_LINK, GITHUB_URL, KEYWORDS_PATH, MAIN_CATEGORIES, SYSTEM_PATH } from "./header-links";
import { pageContainerClassName } from "./page-container";

/**
 * The active page on its own color at 15 %, with white text: the colored icon would fade on the
 * light primary background. Other links stay muted until hovered.
 */
function navLinkClassName(isActive: boolean, activeClassName: string) {
  return cn(
    // Icon right of the label, like Keywords and System on the right side of the header.
    // px-2 below lg: with the icons, px-3 would not fit the 320px phone or the 768px header.
    "inline-flex items-center gap-1.5 rounded-md px-2 py-2 text-sm font-medium transition-colors lg:px-3",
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
  className?: string;
};

function MainLink({ label, href, icon: Icon, iconClassName, activeClassName, className }: MainLinkProps) {
  return (
    <NavLink to={href} className={({ isActive }) => cn(navLinkClassName(isActive, activeClassName), className)}>
      {label}
      <Icon aria-hidden="true" className={cn("size-4", iconClassName)} />
    </NavLink>
  );
}

function keywordsLinkClassName({ isActive }: { isActive: boolean }) {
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
        {/* Hidden on mobile: the navigation needs the space more than the logo. */}
        <Link
          to="/videos"
          className="hidden items-center gap-2 font-semibold sm:flex"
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
          <MainLink {...ENTERTAINMENT_LINK} className="hidden md:inline-flex" />
        </nav>

        {/* Labels with icons like hono.dev; on smaller screens they move into the menu. */}
        <div className="hidden items-center gap-1 md:flex">
          <NavLink to={KEYWORDS_PATH} className={keywordsLinkClassName}>
            Keywords
            <Tags aria-hidden="true" />
          </NavLink>
          {/* The status dot takes the place of an icon: it shows at a glance whether everything is online. */}
          <NavLink to={SYSTEM_PATH} className={keywordsLinkClassName}>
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
