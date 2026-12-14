import { X } from "lucide-react";

import type { ArtistWithMembersDto } from "@/api/artists";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import { sortMembersByVideoCount } from "@/lib/usage-order";

// One artist's members with its own "select all", so a collaboration only
// shows the groups that are actually in the video.
export function VideoMemberGroup({
    videoId,
    artist,
    showHeader,
    memberIds,
    videoCountByMemberId,
    onMemberIdsChange,
    onRemove,
}: {
    videoId: number;
    artist: ArtistWithMembersDto;
    showHeader: boolean;
    memberIds: number[];
    /** Members in the most videos come first, so the usual ones are quick to tick. */
    videoCountByMemberId: Map<number, number>;
    onMemberIdsChange: (memberIds: number[]) => void;
    onRemove?: () => void;
}) {
    // Sorting is only for display; "select all" keeps the artist's own member order.
    const members = sortMembersByVideoCount(artist.members, videoCountByMemberId);
    const artistMemberIds = artist.members.map((member) => member.id);
    const selectedCount = artistMemberIds.filter((id) => memberIds.includes(id)).length;
    const allSelected = artistMemberIds.length > 0 && selectedCount === artistMemberIds.length;
    const someSelected = selectedCount > 0 && !allSelected;

    function toggleAll(checked: boolean) {
        if (checked) {
            onMemberIdsChange([...new Set([...memberIds, ...artistMemberIds])]);
        } else {
            onMemberIdsChange(memberIds.filter((id) => !artistMemberIds.includes(id)));
        }
    }

    function toggleMember(memberId: number, checked: boolean) {
        if (checked) {
            onMemberIdsChange([...memberIds, memberId]);
        } else {
            onMemberIdsChange(memberIds.filter((id) => id !== memberId));
        }
    }

    return (
        <div className="grid gap-2">
            {showHeader && (
                <div className="flex min-w-0 items-center justify-between gap-2">
                    <span className="min-w-0 text-sm font-medium break-words">{artist.name}</span>
                    {onRemove && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Remove ${artist.name}`}
                            onClick={onRemove}
                        >
                            <X />
                        </Button>
                    )}
                </div>
            )}
            {artist.members.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                    No members have been added to this artist yet.
                </p>
            ) : (
                <>
                    <Field orientation="horizontal" className="items-center gap-2">
                        <Checkbox
                            id={`video-all-members-${videoId}-${artist.id}`}
                            checked={allSelected}
                            indeterminate={someSelected}
                            onCheckedChange={toggleAll}
                        />
                        <FieldLabel
                            htmlFor={`video-all-members-${videoId}-${artist.id}`}
                            className="font-normal"
                        >
                            Select all members ({artist.members.length})
                        </FieldLabel>
                    </Field>
                    <div className="grid max-h-48 gap-2 overflow-y-auto rounded-lg border p-3 grid-cols-2 sm:grid-cols-3">
                        {members.map((member) => (
                            <Field key={member.id} orientation="horizontal" className="items-start gap-2">
                                <Checkbox
                                    id={`video-member-${videoId}-${member.id}`}
                                    checked={memberIds.includes(member.id)}
                                    onCheckedChange={(checked) => toggleMember(member.id, checked)}
                                />
                                <FieldLabel
                                    htmlFor={`video-member-${videoId}-${member.id}`}
                                    className="min-w-0 font-normal break-words"
                                >
                                    {member.name}
                                    {member.status === "former" && " (former)"}
                                </FieldLabel>
                            </Field>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}
