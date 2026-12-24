import { Shapes, Tag, Zap, type LucideIcon } from "lucide-react";
import type { SectionColor } from "@/components/common/section-color";
import type { TagGroup } from "@/lib/tag-groups";

/** Icon and color of each kind of tag. The color is that of the content it is for: artists, Entertainment, highlights. */
export const tagGroupLooks: Record<TagGroup, { icon: LucideIcon; color: SectionColor }> = {
    artists: { icon: Tag, color: "members" },
    topics: { icon: Shapes, color: "entertainment" },
    "entertainment-highlights": { icon: Zap, color: "highlights" },
};
