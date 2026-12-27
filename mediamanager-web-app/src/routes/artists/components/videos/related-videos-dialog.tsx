import { useState } from "react";
import { Link2, Pencil } from "lucide-react";
import { MetaLine } from "@/components/common/meta-line";
import { PendingLabel } from "@/components/common/pending-label";
import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import { ToolbarSearch } from "@/components/layout/toolbar-search";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogClose } from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { useRelatedSuggestions, useSetRelatedVideos } from "@/hooks/useVideos";
import { countLabel } from "@/lib/count-label";
import { formatGermanDate } from "@/lib/format-date";
import type { VideoDto } from "@/types/types";
import { otherGroupVideoIds, pickVideos } from "./pick-videos";
import { videoName } from "./video-name";
import { getSearchWords } from "./video-search";
import { VideoThumbnail } from "./video-thumbnail";

// A search for "a" finds nearly everything; more words find the rest.
const MAX_RESULTS = 30;

/** True if every word of the search is in the video's description, YouTube title, artist or channel. */
function matchesSearch(video: VideoDto, query: string): boolean {
    const text = [video.description, video.title, video.artistName, video.channelName].join(" ").toLowerCase();
    return getSearchWords(query).every((word) => text.includes(word));
}

type VideoChoiceProps = {
    video: VideoDto;
    checked: boolean;
    disabled: boolean;
    onCheckedChange: (checked: boolean) => void;
};

function VideoChoice({ video, checked, disabled, onCheckedChange }: VideoChoiceProps) {
    const id = `related-video-${video.id}`;
    const name = videoName(video);
    const relatedCount = otherGroupVideoIds(video).length;

    return (
        <li>
            <Field orientation="horizontal" className="items-center gap-3 py-1.5">
                <Checkbox id={id} checked={checked} disabled={disabled} onCheckedChange={onCheckedChange} />
                <FieldLabel htmlFor={id} className="min-w-0 flex-1 items-center gap-3 font-normal">
                    <VideoThumbnail url={video.thumbnailUrl} title={video.title || "video"} className="w-20" />
                    <span className="min-w-0 flex-1">
                        <span className="block break-words">{name}</span>
                        {/* The number of the episode is only in the YouTube title, not in our description. */}
                        {video.title && video.title !== name && (
                            <span className="block text-sm break-words text-muted-foreground">{video.title}</span>
                        )}
                        <MetaLine
                            items={[
                                video.publishedAt && formatGermanDate(video.publishedAt.slice(0, 10)),
                                video.artistName ?? video.channelName,
                                // Choosing it brings these along; the backend joins the groups.
                                relatedCount > 0 && countLabel(relatedCount, "related video", "related videos"),
                            ]}
                        />
                    </span>
                </FieldLabel>
            </Field>
        </li>
    );
}

type VideoChoicesProps = {
    title: string;
    videos: VideoDto[];
    checkedIds: number[];
    disabled: boolean;
    onCheckedChange: (video: VideoDto, checked: boolean) => void;
};

function VideoChoices({ title, videos, checkedIds, disabled, onCheckedChange }: VideoChoicesProps) {
    if (videos.length === 0) {
        return null;
    }
    return (
        <section aria-label={title}>
            <h3 className="text-sm font-medium">{title}</h3>
            <ul className="divide-y">
                {videos.map((video) => (
                    <VideoChoice
                        key={video.id}
                        video={video}
                        checked={checkedIds.includes(video.id)}
                        disabled={disabled}
                        onCheckedChange={(checked) => onCheckedChange(video, checked)}
                    />
                ))}
            </ul>
        </section>
    );
}

type RelatedVideosFormProps = {
    video: VideoDto;
    videos: VideoDto[];
    onSaved: () => void;
};

/** Only mounted while open, so every opening starts from the saved videos and without a search. */
function RelatedVideosForm({ video, videos: currentVideos, onSaved }: RelatedVideosFormProps) {
    // As they were on opening, like the suggestions, so no row changes while saving.
    const [videos] = useState(currentVideos);
    const suggestionsQuery = useRelatedSuggestions(video.id);
    const saveMutation = useSetRelatedVideos();
    const [query, setQuery] = useState("");
    const [checkedIds, setCheckedIds] = useState(otherGroupVideoIds(video));
    // Everything that was checked at some point. It stays listed after unchecking, so a slip is
    // corrected with a second click and no row jumps away under the mouse.
    const [listedIds, setListedIds] = useState(otherGroupVideoIds(video));

    const otherVideos = videos.filter((item) => item.id !== video.id);
    const suggestions = pickVideos(videos, suggestionsQuery.data ?? []);
    const listedVideos = otherVideos.filter((item) => listedIds.includes(item.id) && !suggestions.includes(item));
    const isSearching = query.trim() !== "";
    const results = otherVideos.filter((item) => matchesSearch(item, query)).slice(0, MAX_RESULTS);

    function changeChecked(changedVideo: VideoDto, checked: boolean) {
        if (!checked) {
            setCheckedIds((current) => current.filter((id) => id !== changedVideo.id));
            return;
        }
        setCheckedIds((current) => [...current, changedVideo.id]);
        setListedIds((current) => [...new Set([...current, changedVideo.id])]);
    }

    function save() {
        saveMutation.mutate({ videoId: video.id, videoIds: checkedIds }, { onSuccess: onSaved });
    }

    const choiceProps = { checkedIds, disabled: saveMutation.isPending, onCheckedChange: changeChecked };

    return (
        <ScrollableDialogContent
            size="4xl"
            title="Related videos"
            description={`Choose the saved videos that belong together with ${videoName(video)}.`}
            footer={(
                <>
                    <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
                    <Button type="button" disabled={saveMutation.isPending} onClick={save}>
                        <PendingLabel pending={saveMutation.isPending} label="Save related videos" pendingLabel="Saving…" />
                    </Button>
                </>
            )}
        >
            <ToolbarSearch label="Search saved videos" value={query} onChange={setQuery} />
            <FieldError>{saveMutation.error?.message}</FieldError>
            {isSearching && <VideoChoices title="Search results" videos={results} {...choiceProps} />}
            {isSearching && results.length === 0 && (
                <p className="text-sm text-muted-foreground">No saved videos found.</p>
            )}
            {!isSearching && (
                <>
                    <VideoChoices title="Chosen" videos={listedVideos} {...choiceProps} />
                    {suggestionsQuery.isPending && (
                        <div role="status" aria-label="Loading suggestions"><Skeleton className="h-14 w-full" /></div>
                    )}
                    <FieldError>{suggestionsQuery.error?.message}</FieldError>
                    <VideoChoices title="Suggestions" videos={suggestions} {...choiceProps} />
                </>
            )}
        </ScrollableDialogContent>
    );
}

/** The button below a video, and the dialog that links it to other saved videos (ADR 0051). */
export function RelatedVideosDialog({ video, videos }: { video: VideoDto; videos: VideoDto[] }) {
    const [open, setOpen] = useState(false);
    const hasRelatedVideos = video.groupVideoIds.length > 0;

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            {/* Outlined: the page's main action is "Add highlight". */}
            <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => setOpen(true)}>
                {hasRelatedVideos
                    ? <><Pencil aria-hidden="true" /> Edit related videos</>
                    : <><Link2 aria-hidden="true" /> Add related videos</>}
            </Button>
            {open && <RelatedVideosForm video={video} videos={videos} onSaved={() => setOpen(false)} />}
        </Dialog>
    );
}
