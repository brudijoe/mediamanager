import { AlreadySavedNote } from "@/components/common/already-saved-note"
import { PendingLabel } from "@/components/common/pending-label";
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Link2, Plus } from "lucide-react"
import { useState } from "react"
import { AlreadyAddedError } from "@/api/api-error"
import { useCreateVideo, useUpdateVideoDetails, useVideos } from "@/hooks/useVideos"
import { videoPath } from "@/lib/slug"
import { videoCardElementId } from "@/lib/card-element-id"
import { detailsWith } from "@/lib/video-details"
import type { VideoDto } from "@/types/types"

type DialogLinkInlineProps = {
    /** Sizes the trigger to its place, e.g. `w-full` below the To-Watch column. */
    className?: string
}

function whereItIs(video: VideoDto) {
    if (video.status === "watching") {
        return "You are watching it."
    }
    if (video.status === "to-watch") {
        return "It is in To-Watch."
    }
    if (video.status === "archived") {
        return "You have archived it."
    }
    return "You have watched it."
}

type AlreadySavedVideoNoteProps = {
    video: VideoDto | undefined
    /** Closes the dialog and moves the focus to the video's card on this page. */
    onShowCard: () => void
    /** Puts an archived video back into To-Watch. */
    onReopen: (video: VideoDto) => void
}

/**
 * Its page needs an artist; without one the video is still open, so its card is on
 * this page behind the dialog. An archived video without an artist is shown nowhere,
 * so it can be put back into To-Watch.
 */
function AlreadySavedVideoNote({ video, onShowCard, onReopen }: AlreadySavedVideoNoteProps) {
    if (!video) {
        return <AlreadySavedNote thing="video" />
    }
    if (video.artistName) {
        return (
            <AlreadySavedNote thing="video" to={videoPath(video.artistName, video.publishedAt, video.id)}>
                {whereItIs(video)}
            </AlreadySavedNote>
        )
    }
    if (video.status === "archived") {
        return (
            <AlreadySavedNote thing="video" onShow={() => onReopen(video)} showLabel="Move to To-Watch">
                {whereItIs(video)}
            </AlreadySavedNote>
        )
    }
    return <AlreadySavedNote thing="video" onShow={onShowCard}>{whereItIs(video)}</AlreadySavedNote>
}

export function DialogLinkInline({ className }: DialogLinkInlineProps) {
    const [open, setOpen] = useState(false)
    const [link, setLink] = useState("")
    // Set by "Show video", so closing moves the focus to that card instead of back to "Add video".
    const [cardToFocus, setCardToFocus] = useState<number | null>(null)
    const createMutation = useCreateVideo()
    const reopenMutation = useUpdateVideoDetails()
    const { data: videos = [] } = useVideos()

    let alreadySaved: AlreadyAddedError | null = null
    if (createMutation.error instanceof AlreadyAddedError) {
        alreadySaved = createMutation.error
    }
    const savedVideo = videos.find((video) => video.id === alreadySaved?.existingId)
    let errorMessage: string | undefined
    if (createMutation.isError && !alreadySaved) {
        errorMessage = createMutation.error.message
    }
    if (reopenMutation.isError) {
        errorMessage = reopenMutation.error.message
    }

    function changeOpen(nextOpen: boolean) {
        setOpen(nextOpen)
        if (nextOpen) {
            setCardToFocus(null)
            createMutation.reset()
            reopenMutation.reset()
        }
    }

    function showCard(videoId: number) {
        setCardToFocus(videoId)
        setOpen(false)
    }

    function reopenVideo(video: VideoDto) {
        reopenMutation.mutate(
            { id: video.id, details: detailsWith(video, { status: "to-watch" }) },
            { onSuccess: () => showCard(video.id) },
        )
    }

    function finalFocus() {
        if (cardToFocus === null) {
            return true
        }
        return document.getElementById(videoCardElementId(cardToFocus))
    }

    const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
        event.preventDefault()

        createMutation.mutate({
            url: link.trim(),
        }, {
            onSuccess: () => {
                setLink("")
                setOpen(false)
            },
        })
    }

    return (
        <Dialog open={open} onOpenChange={changeOpen}>
            <DialogTrigger
                render={
                    <Button type="button" className={className}>
                        <Plus aria-hidden="true" />
                        Add video
                    </Button>
                }
            />
            <DialogContent className="sm:max-w-lg" finalFocus={finalFocus}>
                <form onSubmit={handleSubmit} className="grid gap-4">
                    <DialogHeader>
                        <DialogTitle>Add a YouTube video</DialogTitle>
                        <DialogDescription>
                            Save the link now. You can add the artist, members, and rating after watching.
                        </DialogDescription>
                    </DialogHeader>
                    <Field>
                        <FieldLabel htmlFor="link">YouTube URL</FieldLabel>
                        <InputGroup>
                            <InputGroupInput
                                id="link"
                                name="link"
                                type="text"
                                inputMode="url"
                                maxLength={2048}
                                placeholder="https://www.youtube.com/watch?v=..."
                                required
                                value={link}
                                onChange={(event) => {
                                    setLink(event.target.value)
                                    // The note was about the old link.
                                    if (alreadySaved) {
                                        createMutation.reset()
                                        reopenMutation.reset()
                                    }
                                }}
                            />
                            <InputGroupAddon>
                                <Link2 aria-hidden="true" />
                            </InputGroupAddon>
                        </InputGroup>
                    </Field>
                    <FieldError>{errorMessage}</FieldError>
                    {alreadySaved && (
                        <AlreadySavedVideoNote
                            video={savedVideo}
                            onShowCard={() => showCard(alreadySaved.existingId)}
                            onReopen={reopenVideo}
                        />
                    )}
                    <DialogFooter>
                        <DialogClose render={<Button type="button" variant="outline">Cancel</Button>} />
                        <Button
                            type="submit"
                            className="gap-2 font-semibold"
                            disabled={createMutation.isPending || !link.trim()}
                        >
                            <PendingLabel pending={createMutation.isPending} label="Add video" pendingLabel="Adding…" />
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
