import type { LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { TabsTrigger } from "@/components/ui/tabs";
import type { ArtistTab } from "@/lib/slug";

type ArtistTabTriggerProps = {
  value: ArtistTab;
  icon: LucideIcon;
  label: string;
  /** Left out while the list is still loading, so the tab never flashes a wrong 0. */
  count: number | undefined;
};

/**
 * One tab of the artist page with its count.
 * Names and counts of all tabs do not fit on a phone, so phones show the icon instead of the
 * name; screen readers still hear the name.
 */
export function ArtistTabTrigger({ value, icon: Icon, label, count }: ArtistTabTriggerProps) {
  return (
    <TabsTrigger value={value}>
      <Icon aria-hidden="true" className="sm:hidden" />
      <span className="sr-only sm:not-sr-only">{label}</span>
      {count !== undefined && (
        // The space makes screen readers say "Videos 43" instead of "Videos43"; the flex layout ignores it.
        <>
          {" "}
          <Badge variant="secondary">{count}</Badge>
        </>
      )}
    </TabsTrigger>
  );
}
