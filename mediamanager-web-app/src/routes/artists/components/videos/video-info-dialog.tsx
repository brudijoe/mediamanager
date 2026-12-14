import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import type { VideoDto } from "@/types/types";

type VideoInfoDialogProps = {
    video: VideoDto;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

/** Shows channel, title, and publish date. Opened from the video actions menu. */
export function VideoInfoDialog({ video, open, onOpenChange }: VideoInfoDialogProps) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Video Information</DialogTitle>
                </DialogHeader>
                <div className="grid gap-4">
                    <div>
                        <label className="text-sm font-medium text-muted-foreground">Channel</label>
                        <p className="mt-1">{video.channelName || "Channel unavailable"}</p>
                    </div>
                    <div>
                        <label className="text-sm font-medium text-muted-foreground">Title</label>
                        <p className="mt-1 break-words">{video.title || video.url}</p>
                    </div>
                    <div>
                        <label className="text-sm font-medium text-muted-foreground">Published</label>
                        <p className="mt-1">{video.publishedAt ?? "Unknown"}</p>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
