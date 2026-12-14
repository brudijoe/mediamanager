import { useState } from "react";
import { Ellipsis, Info, Pencil, Trash2 } from "lucide-react";
import type { VideoDto } from "@/types/types";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { VideoInfoDialog } from "./video-info-dialog";
import { DeleteVideoDialog } from "./delete-video-dialog";

type VideoActionsMenuProps = {
    video: VideoDto;
    onEdit: () => void;
    isDeleting: boolean;
    deleteError?: string;
    onDelete: (onSuccess: () => void) => void;
}

/**
 * Less frequent row actions live in this menu, so the table row only shows a few icons.
 * The dialogs sit outside the menu because the menu closes (and unmounts) on selection.
 */
export function VideoActionsMenu({
    video,
    onEdit,
    isDeleting,
    deleteError,
    onDelete,
}: VideoActionsMenuProps) {
    const [infoOpen, setInfoOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);

    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger
                    render={
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`More actions for ${video.title || "video"}`}
                            title="More actions"
                        >
                            <Ellipsis aria-hidden="true" />
                        </Button>
                    }
                />
                <DropdownMenuContent align="end" className="w-auto">
                    <DropdownMenuItem onClick={() => setInfoOpen(true)}>
                        <Info aria-hidden="true" />
                        Video info
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={onEdit}>
                        <Pencil aria-hidden="true" />
                        Edit details
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                        variant="destructive"
                        disabled={isDeleting}
                        onClick={() => setDeleteOpen(true)}
                    >
                        <Trash2 aria-hidden="true" />
                        Delete video
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>

            <VideoInfoDialog video={video} open={infoOpen} onOpenChange={setInfoOpen} />
            <DeleteVideoDialog
                video={video}
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
                isPending={isDeleting}
                error={deleteError}
                onDelete={onDelete}
            />
        </>
    );
}
