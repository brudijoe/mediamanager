import { useId, useState, type SubmitEvent } from "react";
import type { NewVideoDto } from "@/api/new-videos";
import { ChoiceChips } from "@/components/common/choice-chips";
import { PendingLabel } from "@/components/common/pending-label";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useHideSeriesOfVideo, useSeriesSuggestionsOfVideo } from "@/hooks/useNewVideos";
import { useSeriesMatches } from "@/hooks/useSubscriptions";
import { MAX_SERIES_NAME_LENGTH } from "@/routes/subscriptions/rules";

type HideSeriesFormProps = {
    video: NewVideoDto;
    onSaved: () => void;
};

/** Its own component, so it asks the backend only once the dialog is open, and starts afresh each time. */
function HideSeriesForm({ video, onSaved }: HideSeriesFormProps) {
    const inputId = useId();
    const hideMutation = useHideSeriesOfVideo();
    const { data: suggestions = [], isPending, error: suggestionsError } = useSeriesSuggestionsOfVideo(video.youtubeVideoId);
    // Null until the user types or chooses: then the most likely series is filled in, the first suggestion.
    const [typedName, setTypedName] = useState<string | null>(null);
    const name = typedName ?? suggestions[0]?.name ?? "";
    const { data: matches, error: matchesError } = useSeriesMatches(video.youtubeChannelId, name.trim());

    function submit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        hideMutation.mutate({ youtubeVideoId: video.youtubeVideoId, name: name.trim() }, { onSuccess: onSaved });
    }

    return (
        <form onSubmit={submit} className="grid min-w-0 gap-4">
            <DialogHeader>
                <DialogTitle>Hide series</DialogTitle>
                <DialogDescription className="[overflow-wrap:anywhere]">
                    {`Hides all videos of ${video.channelName} with this text in the title.`}
                </DialogDescription>
            </DialogHeader>
            {isPending && (
                <div role="status" aria-label="Loading suggestions">
                    <Skeleton className="h-12" />
                </div>
            )}
            {suggestions.length > 0 && (
                <FieldSet className="min-w-0 gap-0">
                    <FieldLegend variant="label" className="mb-2">Parts of the title</FieldLegend>
                    <ChoiceChips
                        kind="keyword"
                        options={suggestions.map((suggestion) => ({ value: suggestion.name, label: suggestion.name }))}
                        selected={[name]}
                        onToggle={setTypedName}
                    />
                </FieldSet>
            )}
            <Field>
                <FieldLabel htmlFor={inputId}>Text in the title (required)</FieldLabel>
                <Input
                    id={inputId}
                    placeholder="e.g. SIGNAL"
                    value={name}
                    maxLength={MAX_SERIES_NAME_LENGTH}
                    required
                    onChange={(event) => setTypedName(event.target.value)}
                />
                {/* The line keeps its height, so the dialog does not jump while typing. */}
                <p role="status" className="min-h-5 text-sm text-muted-foreground">
                    {name.trim() !== "" && matches && `Matches ${matches.matchCount} of ${matches.videoCount} videos`}
                </p>
                <FieldError>{suggestionsError?.message ?? matchesError?.message}</FieldError>
            </Field>
            <FieldError>{hideMutation.error?.message}</FieldError>
            <DialogFooter>
                <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
                <Button type="submit" disabled={hideMutation.isPending || name.trim() === ""}>
                    <PendingLabel pending={hideMutation.isPending} label="Hide series" pendingLabel="Hiding…" />
                </Button>
            </DialogFooter>
        </form>
    );
}

type HideSeriesDialogProps = {
    video: NewVideoDto;
    /** After the dialog has closed. */
    onHidden: () => void;
};

/** "Hide series…" of a dismissed video: hides all videos of its series, without a visit to the channel's rules (ADR 0053). */
export function HideSeriesDialog({ video, onHidden }: HideSeriesDialogProps) {
    const [open, setOpen] = useState(false);
    const [isSaved, setIsSaved] = useState(false);

    function finishClosing(isOpen: boolean) {
        // Only now: the row then takes this button away, and the dialog with it.
        if (!isOpen && isSaved) {
            onHidden();
        }
    }

    function closeSaved() {
        setIsSaved(true);
        setOpen(false);
    }

    return (
        <Dialog open={open} onOpenChange={setOpen} onOpenChangeComplete={finishClosing}>
            <DialogTrigger
                render={(
                    <Button type="button" variant="ghost" size="sm" className="text-muted-foreground" aria-label={`Hide series of ${video.title}`}>
                        Hide series…
                    </Button>
                )}
            />
            <DialogContent className="sm:max-w-lg">
                <HideSeriesForm video={video} onSaved={closeSaved} />
            </DialogContent>
        </Dialog>
    );
}
