import { ListFilter } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ratingFilterItems } from "@/lib/rating";
import { useVideoRatingParam } from "./video-filter-params";

/** "Filters" menu of the Videos tab, built like the one of the Music tab. */
export function VideoFilters() {
    const { videoRating, setVideoRating } = useVideoRatingParam();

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
                    <DropdownMenuLabel>Rating</DropdownMenuLabel>
                    <DropdownMenuRadioGroup value={videoRating} onValueChange={(value) => setVideoRating(value as string)}>
                        {ratingFilterItems.map((item) => (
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
