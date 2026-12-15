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
import { ratingFilterItems } from "@/lib/rating";
import { minRatingItems, useMusicFilterParams, type MusicView } from "./music-filter-params";

/**
 * "Filters" menu of the artist's music: releases or songs, which release types,
 * and the minimum rating (of the songs, or of the releases' averages). It stays open, so several filters can be set in a row.
 * The values live in the URL, so this menu and the Music tab's list share them.
 */
export function MusicFilters() {
    const { view, setView, visibleTypes, setVisibleTypes, minRating, setMinRating, releaseRating, setReleaseRating } = useMusicFilterParams();

    // Songs and releases each keep their own rating, because "All" means something else for them.
    let ratingItems = ratingFilterItems;
    let ratingValue = releaseRating;
    let setRating = setReleaseRating;
    if (view === "songs") {
        ratingItems = minRatingItems;
        ratingValue = minRating;
        setRating = setMinRating;
    }

    function toggleType(type: ReleaseType, visible: boolean) {
        if (visible) {
            setVisibleTypes([...visibleTypes, type]);
        } else {
            setVisibleTypes(visibleTypes.filter((visibleType) => visibleType !== type));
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
            <DropdownMenuContent align="end" className="w-auto">
                <DropdownMenuGroup>
                    <DropdownMenuLabel>Show</DropdownMenuLabel>
                    <DropdownMenuRadioGroup value={view} onValueChange={(value) => setView(value as MusicView)}>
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
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                    <DropdownMenuLabel>Rating</DropdownMenuLabel>
                    <DropdownMenuRadioGroup value={ratingValue} onValueChange={(value) => setRating(value as string)}>
                        {ratingItems.map((item) => (
                            <DropdownMenuRadioItem key={item.value} value={item.value}>
                                {item.label}
                            </DropdownMenuRadioItem>
                        ))}
                    </DropdownMenuRadioGroup>
                </DropdownMenuGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
