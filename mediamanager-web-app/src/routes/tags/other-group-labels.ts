import type { KeywordDto } from "@/api/keywords";
import { tagGroupInfo, type TagGroupInfo } from "@/lib/tag-groups";

/** The other kinds a tag belongs to, e.g. "Keywords"; empty when it is only this one. */
export function otherGroupLabels(tag: KeywordDto, group: TagGroupInfo): string {
    return tag.groups
        .filter((item) => item !== group.value)
        .map((item) => tagGroupInfo(item).label)
        .join(" and ");
}
