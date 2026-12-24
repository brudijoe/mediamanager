import { CircleAlert } from "lucide-react";
import { useParams } from "react-router";
import { EmptyState } from "@/components/common/empty-state";
import { DetailBreadcrumb } from "@/components/layout/detail-breadcrumb";
import { TAGS_PATH } from "@/components/layout/header-links";
import { Toolbar } from "@/components/layout/toolbar";
import { TAG_GROUPS } from "@/lib/tag-groups";
import { AddTagDialog } from "./add-tag-dialog";
import { TagTable } from "./tag-table";

/** "/tags/topics": the tags of one kind, to add, rename and delete them. */
export function TagGroupPage() {
    const { group: segment } = useParams<{ group: string }>();
    const group = TAG_GROUPS.find((info) => info.segment === segment);

    if (!group) {
        return <EmptyState icon={CircleAlert} title="Tags not found" />;
    }

    return (
        <section className="space-y-3">
            {/* One wrapper, so space-y-3 adds no gap for the hidden title. */}
            <div>
                <h1 className="sr-only">{group.label}</h1>
                <Toolbar action={<AddTagDialog key={group.value} group={group} />}>
                    <DetailBreadcrumb parents={[{ label: "Tags", to: TAGS_PATH }]} current={group.label} />
                </Toolbar>
            </div>
            {/* A table per kind, so one's sorting does not move on to the next. */}
            <TagTable key={group.value} group={group} />
        </section>
    );
}
