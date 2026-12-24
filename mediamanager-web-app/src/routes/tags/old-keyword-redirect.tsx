import { Navigate, useParams } from "react-router";
import { useKeywords } from "@/hooks/useKeywords";
import { TAGS_PATH } from "@/components/layout/header-links";
import { tagPath } from "@/lib/slug";

/** "/keywords/funny" from before the Tags page (ADR 0038): old links and bookmarks go to the tag. */
export function OldKeywordRedirect() {
    const { keyword = "" } = useParams<{ keyword: string }>();
    const { data: tags, isPending } = useKeywords();

    if (isPending) {
        return <p role="status">Loading tag…</p>;
    }
    const tag = tags?.find((item) => item.name === keyword);
    if (!tag) {
        return <Navigate to={TAGS_PATH} replace />;
    }
    return <Navigate to={tagPath(tag.groups[0], tag.name)} replace />;
}
