import { useState } from "react";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Info } from "lucide-react";
import type { LinkDto } from "@/types/types";

interface VideoInfoDialogProps {
    link: LinkDto;
}

export function VideoInfoDialog({ link }: VideoInfoDialogProps) {
    const [open, setOpen] = useState(false);

    return (
        <>
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`View info for ${link.title || "video"}`}
                title="View video information"
                onClick={() => setOpen(true)}
            >
                <Info aria-hidden="true" className="h-4 w-4" />
            </Button>

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Video Information</DialogTitle>
                    </DialogHeader>
                    <div className="grid gap-4">
                        <div>
                            <label className="text-sm font-medium text-muted-foreground">Channel</label>
                            <p className="mt-1">{link.channelName || "Channel unavailable"}</p>
                        </div>
                        <div>
                            <label className="text-sm font-medium text-muted-foreground">Title</label>
                            <p className="mt-1 break-words">{link.title || link.url}</p>
                        </div>
                        <div>
                            <label className="text-sm font-medium text-muted-foreground">Published</label>
                            <p className="mt-1">{link.publishedAt ?? "Unknown"}</p>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}
