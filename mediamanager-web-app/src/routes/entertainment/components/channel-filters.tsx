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

/** The menu's value for "no filter"; a topic is never empty. */
const ALL_TOPICS = "";

type ChannelFiltersProps = {
    topics: string[];
    /** Null shows the channels of all topics. */
    topic: string | null;
    onTopicChange: (topic: string | null) => void;
    /** Without an inactive channel the filter would only lead to an empty list. */
    hasInactive: boolean;
    onlyInactive: boolean;
    onOnlyInactiveChange: (onlyInactive: boolean) => void;
};

/** "Filters" menu of the channels: a topic, and the inactive ones, like "Only disbanded" for artists. */
export function ChannelFilters({ topics, topic, onTopicChange, hasInactive, onlyInactive, onOnlyInactiveChange }: ChannelFiltersProps) {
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
                {topics.length > 0 && (
                    <DropdownMenuGroup>
                        <DropdownMenuLabel>Topic</DropdownMenuLabel>
                        <DropdownMenuRadioGroup
                            value={topic ?? ALL_TOPICS}
                            onValueChange={(value: string) => onTopicChange(value === ALL_TOPICS ? null : value)}
                        >
                            <DropdownMenuRadioItem value={ALL_TOPICS}>All topics</DropdownMenuRadioItem>
                            {topics.map((name) => (
                                <DropdownMenuRadioItem key={name} value={name}>{name}</DropdownMenuRadioItem>
                            ))}
                        </DropdownMenuRadioGroup>
                    </DropdownMenuGroup>
                )}
                {topics.length > 0 && hasInactive && <DropdownMenuSeparator />}
                {hasInactive && (
                    <DropdownMenuCheckboxItem checked={onlyInactive} onCheckedChange={onOnlyInactiveChange}>
                        Only inactive
                    </DropdownMenuCheckboxItem>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
