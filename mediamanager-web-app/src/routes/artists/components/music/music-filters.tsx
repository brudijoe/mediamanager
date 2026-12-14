import { ListFilter } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { releaseTypeLabels, releaseTypes } from "@/lib/album";
import type { ReleaseType } from "@/types/types";

export type MusicView = "releases" | "songs";

// The value is the minimum rating. "All" still leaves out unrated and skipped songs.
const minRatingItems = [
    { label: "10", value: "10" },
    { label: "9+", value: "9" },
    { label: "8+", value: "8" },
    { label: "All", value: "1" },
];

type MusicFiltersProps = {
    view: MusicView;
    onViewChange: (view: MusicView) => void;
    visibleTypes: ReleaseType[];
    onVisibleTypesChange: (types: ReleaseType[]) => void;
    minRating: string;
    onMinRatingChange: (minRating: string) => void;
};

/**
 * "Filters" menu of the artist's music: releases or songs, which release types,
 * and for songs the minimum rating. It stays open, so several filters can be set in a row.
 */
export function MusicFilters({
    view,
    onViewChange,
    visibleTypes,
    onVisibleTypesChange,
    minRating,
    onMinRatingChange,
}: MusicFiltersProps) {
    function toggleType(type: ReleaseType, visible: boolean) {
        if (visible) {
            onVisibleTypesChange([...visibleTypes, type]);
        } else {
            onVisibleTypesChange(visibleTypes.filter((visibleType) => visibleType !== type));
        }
    }

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={
                    <Button type="button" variant="outline" size="sm">
                        <ListFilter aria-hidden="true" />
                        Filters
                    </Button>
                }
            />
            <DropdownMenuContent align="start" className="w-auto">
                <DropdownMenuGroup>
                    <DropdownMenuLabel>Show</DropdownMenuLabel>
                    <DropdownMenuRadioGroup value={view} onValueChange={(value) => onViewChange(value as MusicView)}>
                        <DropdownMenuRadioItem value="releases">Releases</DropdownMenuRadioItem>
                        <DropdownMenuRadioItem value="songs">Songs</DropdownMenuRadioItem>
                    </DropdownMenuRadioGroup>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                    <DropdownMenuLabel>Type</DropdownMenuLabel>
                    {releaseTypes.map((type) => (
                        <DropdownMenuCheckboxItem
                            key={type}
                            checked={visibleTypes.includes(type)}
                            onCheckedChange={(checked) => toggleType(type, checked)}
                        >
                            {releaseTypeLabels[type]}
                        </DropdownMenuCheckboxItem>
                    ))}
                </DropdownMenuGroup>
                {/* The minimum rating only applies to songs; releases show their average instead. */}
                {view === "songs" && (
                    <>
                        <DropdownMenuSeparator />
                        <DropdownMenuGroup>
                            <DropdownMenuLabel>Rating</DropdownMenuLabel>
                            <DropdownMenuRadioGroup value={minRating} onValueChange={(value) => onMinRatingChange(value as string)}>
                                {minRatingItems.map((item) => (
                                    <DropdownMenuRadioItem key={item.value} value={item.value}>
                                        {item.label}
                                    </DropdownMenuRadioItem>
                                ))}
                            </DropdownMenuRadioGroup>
                        </DropdownMenuGroup>
                    </>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
