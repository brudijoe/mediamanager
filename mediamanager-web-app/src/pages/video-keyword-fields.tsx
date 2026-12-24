import { KeywordChips } from "@/components/common/keyword-chips";
import { FieldDescription, FieldLegend, FieldSet } from "@/components/ui/field";
import { useKeywords } from "@/hooks/useKeywords";
import { keywordNamesIn, videoKeywordGroups } from "@/lib/keyword-groups";

type VideoKeywordFieldsProps = {
    selected: string[];
    onChange: (keywords: string[]) => void;
    /** Keywords of the video's highlights: shown as chosen, changed only on the highlight. */
    highlightKeywords: string[];
    hasArtist: boolean;
    inEntertainment: boolean;
};

/**
 * The keywords of a video: "Topics" (what it is about) for Entertainment, "Keywords" (what happens
 * between the people) with an artist, and both for a show with idols (ADR 0036).
 */
export function VideoKeywordFields({ selected, onChange, highlightKeywords, hasArtist, inEntertainment }: VideoKeywordFieldsProps) {
    const { data: keywords = [], isPending } = useKeywords({ throwOnError: false });
    const groups = videoKeywordGroups({ hasArtist, inEntertainment });

    // Both fields save into the video's one keyword list, so each passes on what the other shows.
    let topicNames: string[] = [];
    if (groups.includes("topics")) {
        topicNames = keywordNamesIn(keywords, ["topics"]);
    }
    const topics = selected.filter((name) => topicNames.includes(name));
    const otherKeywords = selected.filter((name) => !topicNames.includes(name));

    const offersKeywords = groups.includes("artists");
    // Chosen before the video came to Entertainment: still shown, so it can be removed.
    const hasOldKeywords = !isPending && otherKeywords.length > 0;

    return (
        <>
            {groups.includes("topics") && (
                <FieldSet className="gap-2">
                    <FieldLegend variant="label">Topics</FieldLegend>
                    <KeywordChips
                        groups={["topics"]}
                        selected={topics}
                        onChange={(next) => onChange([...otherKeywords, ...next])}
                        emptyText="No topics yet. Add them on the Keywords page."
                    />
                </FieldSet>
            )}
            {(offersKeywords || hasOldKeywords) && (
                <FieldSet className="gap-2">
                    <FieldLegend variant="label">Keywords</FieldLegend>
                    <KeywordChips
                        groups={offersKeywords ? ["artists"] : []}
                        // A keyword in both groups is already a topic above.
                        hiddenKeywords={topicNames}
                        selected={otherKeywords}
                        onChange={(next) => onChange([...topics, ...next])}
                        lockedKeywords={highlightKeywords}
                    />
                    {highlightKeywords.length > 0 && (
                        <FieldDescription>
                            Keywords of highlights are added automatically and can only be changed there.
                        </FieldDescription>
                    )}
                </FieldSet>
            )}
        </>
    );
}
