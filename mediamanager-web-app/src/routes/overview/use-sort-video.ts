import { AlreadyAddedError } from "@/api/api-error";
import type { NewVideoDto } from "@/api/new-videos";
import { useDismissNewVideo, useRestoreNewVideo } from "@/hooks/useNewVideos";
import { useCreateVideo } from "@/hooks/useVideos";
import type { Decision } from "./use-decisions";

/** The lists of the Videos page a new video can be put into with one click. */
export const STATUSES = [
    { status: "to-watch", label: "To-Watch" },
    { status: "watching", label: "Watching" },
] as const;

type Status = (typeof STATUSES)[number]["status"];

type SortVideoOptions = {
    video: NewVideoDto;
    /** Null while the user has not decided. */
    decision: Decision | null;
    onDecisionChange: (decision: Decision | null) => void;
};

/** What the buttons of a new video do, and what its row says about it afterwards. */
export function useSortVideo({ video, decision, onDecisionChange }: SortVideoOptions) {
    const addMutation = useCreateVideo();
    const dismissMutation = useDismissNewVideo();
    const restoreMutation = useRestoreNewVideo();

    function add(status: Status) {
        dismissMutation.reset();
        // At once, not when it is saved: the reloaded list no longer has the video, and the row would go.
        onDecisionChange(status);
        addMutation.mutate({ url: video.url, status }, {
            onError: (error) => {
                // Saved in the meantime, e.g. by the extension: there is nothing left to decide here.
                if (!(error instanceof AlreadyAddedError)) {
                    onDecisionChange(null);
                }
            },
        });
    }

    function dismiss() {
        addMutation.reset();
        restoreMutation.reset();
        onDecisionChange("dismissed");
        dismissMutation.mutate(video.youtubeVideoId, {
            onError: () => onDecisionChange(null),
        });
    }

    function undoDismiss() {
        // The button is not `disabled` meanwhile: it has the focus, which would get lost.
        if (dismissMutation.isPending || restoreMutation.isPending) {
            return;
        }
        restoreMutation.mutate(video.youtubeVideoId, {
            onSuccess: () => onDecisionChange(null),
        });
    }

    let decisionText: string | null = null;
    if (decision === "dismissed") {
        decisionText = "Dismissed";
    } else if (decision === "series-hidden") {
        decisionText = "Series hidden";
    } else if (addMutation.isPending) {
        decisionText = "Adding…";
    } else if (addMutation.error instanceof AlreadyAddedError) {
        // Its status may be another one than the clicked one.
        decisionText = "Already saved";
    } else if (decision !== null) {
        decisionText = `In ${STATUSES.find((item) => item.status === decision)?.label}`;
    }

    // Adding failed only when the video is open again (see add).
    const addError = decision === null ? addMutation.error : null;
    const error = addError ?? dismissMutation.error ?? restoreMutation.error;

    return { add, dismiss, undoDismiss, decisionText, error };
}
