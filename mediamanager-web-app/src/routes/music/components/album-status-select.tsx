import { useState } from "react";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { useUpdateAlbum } from "@/hooks/useAlbums";
import { albumStatusLabels } from "@/lib/album";
import type { AlbumDto, AlbumStatus } from "@/types/types";
import { MarkListenedDialog } from "./mark-listened-dialog";
import { FieldError } from "@/components/ui/field";

const statusItems: Array<{ label: string; value: AlbumStatus }> = [
    { label: albumStatusLabels["to-listen"], value: "to-listen" },
    { label: albumStatusLabels.listening, value: "listening" },
    { label: albumStatusLabels.listened, value: "listened" },
];

type AlbumStatusSelectProps = {
    album: Pick<AlbumDto, "id" | "title" | "status" | "artistId" | "matchedArtistId">;
    /** Width of the select, e.g. as wide as the cover above it on the To-Listen cards. */
    className?: string;
};

/** Changes the status right away; asks for the artist first when needed. */
export function AlbumStatusSelect({ album, className }: AlbumStatusSelectProps) {
    const updateMutation = useUpdateAlbum();
    const [listenedDialogOpen, setListenedDialogOpen] = useState(false);

    function changeStatus(status: AlbumStatus) {
        if (status === "listened" && album.artistId === null) {
            setListenedDialogOpen(true);
            return;
        }
        updateMutation.mutate({ id: album.id, changes: { status } });
    }

    return (
        <>
            <Select
                items={statusItems}
                value={album.status}
                disabled={updateMutation.isPending}
                onValueChange={(value) => {
                    const selected = statusItems.find((item) => item.value === value);
                    if (selected) changeStatus(selected.value);
                }}
            >
                {/* No visible label: the selected value ("Listening") already explains the control. */}
                <SelectTrigger size="sm" className={className} aria-label={`Change status of ${album.title}`}>
                    <SelectValue />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                    <SelectGroup>
                        <SelectLabel>Status</SelectLabel>
                        {statusItems.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                                {item.label}
                            </SelectItem>
                        ))}
                    </SelectGroup>
                </SelectContent>
            </Select>
            {updateMutation.isError && (
                <FieldError>{updateMutation.error.message}</FieldError>
            )}
            {/* Only mounted while open, so the preselected artist is fresh each time. */}
            {listenedDialogOpen && (
                <MarkListenedDialog album={album} open onOpenChange={setListenedDialogOpen} />
            )}
        </>
    );
}
