import { TagFieldSets } from "@/components/common/tag-field-sets";
import { FieldError } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { useKeywords } from "@/hooks/useKeywords";
import { tagFields, type Belonging } from "@/lib/tag-groups";

type TagChoiceProps = {
    item: "video" | "highlight";
    belonging: Belonging;
    selected: string[];
    onChange: (tags: string[]) => void;
    /** Of the video's highlights: shown as chosen, but not editable. */
    highlightTags?: string[];
};

/** The tag fields of a video or highlight dialog, with the tags from the list (GET /keywords). */
export function TagChoice({ item, belonging, selected, onChange, highlightTags }: TagChoiceProps) {
    const { data: tags = [], isPending, isError } = useKeywords({ throwOnError: false });

    if (isPending) {
        return <Skeleton role="status" aria-label="Loading tags" className="h-16 w-full" />;
    }
    if (isError) {
        return <FieldError>Tags could not be loaded.</FieldError>;
    }

    function toggle(name: string) {
        if (selected.includes(name)) {
            onChange(selected.filter((value) => value !== name));
        } else {
            onChange([...selected, name]);
        }
    }

    return <TagFieldSets fields={tagFields({ item, belonging, tags, selected, highlightTags })} onToggle={toggle} />;
}
