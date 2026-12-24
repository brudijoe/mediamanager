import { SectionCard, SectionCardGrid } from "@/components/common/section-card";
import { DetailBreadcrumb } from "@/components/layout/detail-breadcrumb";
import { useKeywords } from "@/hooks/useKeywords";
import { countLabel } from "@/lib/count-label";
import { tagGroupPath } from "@/lib/slug";
import { TAG_GROUPS, tagNamesIn } from "@/lib/tag-groups";
import { tagGroupLooks } from "./tag-group-looks";

/** "/tags": one card per kind of tag, like the parts of the System page (ADR 0038). */
export function TagsPage() {
    const { data: tags } = useKeywords();

    return (
        <section className="space-y-3">
            {/* One wrapper, so space-y-3 adds no gap for the hidden title. */}
            <div>
                <h1 className="sr-only">Tags</h1>
                <DetailBreadcrumb parents={[]} current="Tags" />
            </div>
            <SectionCardGrid label="Kinds of tags">
                {TAG_GROUPS.map((group) => (
                    <SectionCard
                        key={group.value}
                        {...tagGroupLooks[group.value]}
                        label={group.label}
                        // Empty while loading, so no wrong 0 flashes.
                        meta={tags && `${countLabel(tagNamesIn(tags, group.value).length, group.singular, group.plural)} · ${group.usedFor}`}
                        to={tagGroupPath(group.value)}
                    />
                ))}
            </SectionCardGrid>
        </section>
    );
}
