import type { ReactNode } from "react";
import { X } from "lucide-react";

import type { ArtistWithMembersDto } from "@/api/artists";
import { ChoiceChips } from "@/components/common/choice-chips";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import { sortMembersByVideoCount } from "@/lib/usage-order";

function memberLabel(member: { name: string; status: string }): string {
    if (member.status === "former") {
        return `${member.name} (former)`;
    }
    return member.name;
}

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
    action,
}: {
    videoId: number;
    artist: ArtistWithMembersDto;
    showHeader: boolean;
    memberIds: number[];
    /** Members in the most videos come first, so the usual ones are quick to tick. */
    videoCountByMemberId: Map<number, number>;
    onMemberIdsChange: (memberIds: number[]) => void;
    onRemove?: () => void;
    /** Shown right of "Select all members", e.g. the extension's collaboration checkbox. */
    action?: ReactNode;
}) {
    // Sorting is only for display; "select all" keeps the artist's own member order.
    const members = sortMembersByVideoCount(artist.members, videoCountByMemberId);
    const artistMemberIds = artist.members.map((member) => member.id);
    const selectedCount = artistMemberIds.filter((id) => memberIds.includes(id)).length;
    const allSelected = artistMemberIds.length > 0 && selectedCount === artistMemberIds.length;
    const someSelected = selectedCount > 0 && !allSelected;

    // While only some members are chosen, "select all" is locked: one slip would
    // replace the chosen ones, and nobody remembers which 9 of 24 they were.
    let selectAllLabel = `Select all members (${artist.members.length})`;
    if (someSelected) {
        selectAllLabel = `${selectedCount} of ${artist.members.length} selected`;
    }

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
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm text-muted-foreground">
                        No members have been added to this artist yet.
                    </p>
                    {action}
                </div>
            ) : (
                <>
                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                        <Field orientation="horizontal" className="w-auto items-center gap-2">
                            <Checkbox
                                id={`video-all-members-${videoId}-${artist.id}`}
                                checked={allSelected}
                                indeterminate={someSelected}
                                disabled={someSelected}
                                onCheckedChange={toggleAll}
                            />
                            <FieldLabel
                                htmlFor={`video-all-members-${videoId}-${artist.id}`}
                                className="font-normal"
                            >
                                {selectAllLabel}
                            </FieldLabel>
                        </Field>
                        {action}
                    </div>
                    <div className="max-h-48 overflow-y-auto rounded-lg border p-3">
                        <ChoiceChips
                            kind="member"
                            options={members.map((member) => ({ value: member.id, label: memberLabel(member) }))}
                            selected={memberIds}
                            onToggle={(memberId) => toggleMember(memberId, !memberIds.includes(memberId))}
                        />
                    </div>
                </>
            )}
        </div>
    );
}
