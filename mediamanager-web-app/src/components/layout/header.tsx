import { NavLink } from "react-router";
import { Info } from "lucide-react";
import { SystemStatus } from "@/components/system-status";
import { 
  HoverCard, 
  HoverCardContent, 
  HoverCardTrigger 
} from "@/components/ui/hover-card";
import { Button } from "@/components/ui/button";

const MAIN_CATEGORIES = [
  { label: "Videos", href: "/videos" },
  { label: "Artists", href: "/artists" },
  { label: "Music", href: "/music" },
  // "Entertainment" is hidden until that page is built: it is still a placeholder,
  // and without it the header fits on small phones. The /entertainment route still exists.
] as const;

export function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-2 px-4 py-4 sm:gap-4 sm:px-6">
        
        {/* Left: Main Categories */}
        <nav className="flex items-center gap-1" aria-label="Main categories">
          {MAIN_CATEGORIES.map(({ label, href }) => (
            <NavLink
              key={href}
              to={href}
              className={({ isActive }: { isActive: boolean }) =>
                `px-3 py-2 text-sm font-medium transition-colors rounded-md ${
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Right: System Status & Info */}
        <div className="flex items-center gap-3">
          <SystemStatus />
          
          <HoverCard>
            <HoverCardTrigger
              render={
                <Button variant="ghost" size="icon-lg" aria-label="Info">
                  <Info aria-hidden="true" />
                </Button>
              }
            />
            <HoverCardContent side="bottom" align="end">
              Organize your media collection: save videos, build playlists, and track artists.
            </HoverCardContent>
          </HoverCard>
        </div>
      </div>
    </header>
  );
}
