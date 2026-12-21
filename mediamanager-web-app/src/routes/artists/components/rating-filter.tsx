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
import { useRatingParam, type RatingParamName } from "./rating-filter-params";

/** "Filters" menu with only a rating, for the videos and the highlights of an artist. */
export function RatingFilters({ paramName }: { paramName: RatingParamName }) {
    const { rating, setRating } = useRatingParam(paramName);

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={
                    <Button type="button" variant="outline">
                        <ListFilter aria-hidden="true" />
                        Filters
                    </Button>
                }
            />
            <DropdownMenuContent align="end" className="w-auto">
                <DropdownMenuGroup>
                    <DropdownMenuLabel>Rating</DropdownMenuLabel>
                    <DropdownMenuRadioGroup value={rating} onValueChange={(value) => setRating(value as string)}>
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
